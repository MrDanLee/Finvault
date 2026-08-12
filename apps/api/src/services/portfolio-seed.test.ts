import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  portfolioDatasetSnapshot,
  seedPortfolioDataset,
  validatePortfolioSeedEnvironment,
} from './portfolio-seed.js';

const SAFE_ENV = {
  ALLOW_PORTFOLIO_SEED: 'true',
  PORTFOLIO_SEED_ENVIRONMENT: 'local-demo',
  PORTFOLIO_DEMO_EMAIL: 'portfolio@example.test',
  PORTFOLIO_DEMO_PASSWORD: 'synthetic-password-only',
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://portfolio:synthetic@127.0.0.1:15439/portfolio_test',
  API_URL: 'http://localhost:3001',
  WEB_URL: 'http://localhost:3000',
};

describe('portfolio fixture safety gate', () => {
  it('denies execution unless explicitly allowed', () => {
    const { ALLOW_PORTFOLIO_SEED: _allow, ...deniedEnvironment } = SAFE_ENV;
    expect(() => validatePortfolioSeedEnvironment(deniedEnvironment)).toThrow(
      /ALLOW_PORTFOLIO_SEED/,
    );
  });

  it('denies NODE_ENV=production', () => {
    expect(() => validatePortfolioSeedEnvironment({ ...SAFE_ENV, NODE_ENV: 'production' })).toThrow(
      /NODE_ENV=production/,
    );
  });

  it('denies production URLs even when the allow flag is present', () => {
    expect(() =>
      validatePortfolioSeedEnvironment({
        ...SAFE_ENV,
        PORTFOLIO_SEED_ENVIRONMENT: 'staging',
        WEB_URL: 'https://finvault.mrdanlee.dev',
        API_URL: 'https://api.finvault.mrdanlee.dev',
      }),
    ).toThrow(/production host/);
  });

  it('denies a host that cannot be proven to match the selected environment', () => {
    expect(() =>
      validatePortfolioSeedEnvironment({ ...SAFE_ENV, API_URL: 'https://example.test' }),
    ).toThrow(/cannot prove/);
  });

  it('accepts only the exact staging web, API and internal database hosts', () => {
    expect(
      validatePortfolioSeedEnvironment({
        ...SAFE_ENV,
        PORTFOLIO_SEED_ENVIRONMENT: 'staging',
        API_URL: 'https://api.staging.finvault.mrdanlee.dev',
        WEB_URL: 'https://staging.finvault.mrdanlee.dev',
        DATABASE_URL: 'postgresql://user:password@postgres:5432/finvault',
      }),
    ).toMatchObject({ environment: 'staging' });
  });
});

const integrationUrl = process.env.PORTFOLIO_TEST_DATABASE_URL;
const describeDatabase = integrationUrl ? describe : describe.skip;

describeDatabase('portfolio fixture against isolated PostgreSQL', () => {
  const prisma = new PrismaClient({
    datasources: { db: { url: integrationUrl ?? 'postgresql://unused:unused@localhost/unused' } },
  });
  const now = new Date('2026-08-12T15:00:00.000Z');
  const config = validatePortfolioSeedEnvironment(SAFE_ENV);
  const otherEmail = 'unrelated@example.test';
  let demoUserId = '';
  let otherUserId = '';

  beforeAll(async () => {
    await prisma.$connect();
    await prisma.user.deleteMany({ where: { email: { in: [config.email, otherEmail] } } });
    const other = await prisma.user.create({
      data: {
        email: otherEmail,
        name: 'Unrelated Test User',
        passwordHash: 'untouched-hash',
        accounts: {
          create: { name: 'Untouched Account', type: 'CASH', balanceCents: 12_345 },
        },
        notifications: {
          create: { type: 'SYSTEM', title: 'Untouched', message: 'Must survive portfolio seed' },
        },
      },
    });
    otherUserId = other.id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { in: [config.email, otherEmail] } } });
    await prisma.$disconnect();
  });

  it('creates the exact visual dataset on the first run', async () => {
    const summary = await seedPortfolioDataset(prisma, config, now);
    demoUserId = summary.userId;
    expect(summary).toMatchObject({
      environment: 'local-demo',
      accounts: 3,
      categories: 9,
      transactions: 112,
      budgets: 4,
      goals: 3,
      notifications: 3,
    });
  });

  it('is logically identical after a second run', async () => {
    const before = await portfolioDatasetSnapshot(prisma, demoUserId);
    const summary = await seedPortfolioDataset(prisma, config, now);
    const after = await portfolioDatasetSnapshot(prisma, summary.userId);
    expect(after).toEqual(before);
  });

  it('removes stale data owned by the demo user during reconciliation', async () => {
    await prisma.notification.create({
      data: {
        id: 'stale-demo-notification',
        userId: demoUserId,
        type: 'SYSTEM',
        title: 'Stale',
        message: 'This record must be reset',
      },
    });
    await seedPortfolioDataset(prisma, config, now);
    expect(
      await prisma.notification.findUnique({ where: { id: 'stale-demo-notification' } }),
    ).toBeNull();
    expect(await prisma.notification.count({ where: { userId: demoUserId } })).toBe(3);
  });

  it('leaves another user and all of their owned data intact', async () => {
    const other = await prisma.user.findUniqueOrThrow({
      where: { id: otherUserId },
      include: { accounts: true, notifications: true },
    });
    expect(other.passwordHash).toBe('untouched-hash');
    expect(other.accounts).toHaveLength(1);
    expect(other.accounts[0]).toMatchObject({ name: 'Untouched Account', balanceCents: 12_345 });
    expect(other.notifications).toHaveLength(1);
  });

  it('preserves referential integrity and intended budget percentages', async () => {
    const orphanTransactions = await prisma.$queryRaw<Array<{ count: bigint }>>`
      SELECT COUNT(*)::bigint AS count
      FROM transactions t
      LEFT JOIN accounts a ON a.id = t."accountId"
      LEFT JOIN users u ON u.id = t."userId"
      WHERE t."userId" = ${demoUserId} AND (a.id IS NULL OR u.id IS NULL)
    `;
    expect(orphanTransactions[0]?.count).toBe(0n);

    const budgets = await prisma.budget.findMany({
      where: { userId: demoUserId },
      include: { category: true },
    });
    const percentages = new Map<string, number>();
    for (const budget of budgets) {
      const spent = await prisma.transaction.aggregate({
        where: {
          userId: demoUserId,
          categoryId: budget.categoryId,
          type: 'EXPENSE',
          date: {
            gte: new Date('2026-08-01T00:00:00.000Z'),
            lte: new Date('2026-08-31T23:59:59.999Z'),
          },
        },
        _sum: { amountCents: true },
      });
      percentages.set(
        budget.category.name,
        Math.round(((spent._sum.amountCents ?? 0) / budget.limitCents) * 100),
      );
    }
    expect(Object.fromEntries(percentages)).toEqual({
      Groceries: 45,
      Transportation: 70,
      Entertainment: 90,
      Subscriptions: 111,
    });
  });
});
