import { createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { PrismaClient } from '@prisma/client';

export interface PortfolioSeedEnvironment {
  ALLOW_PORTFOLIO_SEED?: string;
  PORTFOLIO_SEED_ENVIRONMENT?: string;
  PORTFOLIO_DEMO_EMAIL?: string;
  PORTFOLIO_DEMO_PASSWORD?: string;
  NODE_ENV?: string;
  DATABASE_URL?: string;
  API_URL?: string;
  WEB_URL?: string;
}

export interface PortfolioSeedConfig {
  environment: 'local-demo' | 'staging';
  email: string;
  password: string;
}

export interface PortfolioSeedSummary {
  userId: string;
  environment: PortfolioSeedConfig['environment'];
  accounts: number;
  categories: number;
  transactions: number;
  budgets: number;
  goals: number;
  notifications: number;
}

const PRODUCTION_HOSTS = new Set(['finvault.mrdanlee.dev', 'api.finvault.mrdanlee.dev']);

const EXPECTED_HOSTS: Record<
  PortfolioSeedConfig['environment'],
  { api: Set<string>; web: Set<string>; database: Set<string> }
> = {
  'local-demo': {
    api: new Set(['localhost', '127.0.0.1']),
    web: new Set(['localhost', '127.0.0.1']),
    database: new Set(['localhost', '127.0.0.1']),
  },
  staging: {
    api: new Set(['api.staging.finvault.mrdanlee.dev']),
    web: new Set(['staging.finvault.mrdanlee.dev']),
    database: new Set(['postgres']),
  },
};

function required(env: PortfolioSeedEnvironment, key: keyof PortfolioSeedEnvironment): string {
  const value = env[key]?.trim();
  if (!value) throw new Error(`${key} is required for the portfolio fixture`);
  return value;
}

function parseSafeUrl(raw: string, key: 'API_URL' | 'WEB_URL' | 'DATABASE_URL'): URL {
  try {
    return new URL(raw);
  } catch {
    throw new Error(`${key} must be a valid absolute URL`);
  }
}

export function validatePortfolioSeedEnvironment(
  env: PortfolioSeedEnvironment,
): PortfolioSeedConfig {
  if (env.ALLOW_PORTFOLIO_SEED !== 'true') {
    throw new Error('Portfolio fixture denied: ALLOW_PORTFOLIO_SEED must equal true');
  }
  if (env.NODE_ENV?.trim().toLowerCase() === 'production') {
    throw new Error('Portfolio fixture denied: NODE_ENV=production');
  }

  const selected = required(env, 'PORTFOLIO_SEED_ENVIRONMENT');
  if (selected !== 'local-demo' && selected !== 'staging') {
    throw new Error('PORTFOLIO_SEED_ENVIRONMENT must be local-demo or staging');
  }

  const apiUrl = parseSafeUrl(required(env, 'API_URL'), 'API_URL');
  const webUrl = parseSafeUrl(required(env, 'WEB_URL'), 'WEB_URL');
  for (const url of [apiUrl, webUrl]) {
    if (PRODUCTION_HOSTS.has(url.hostname)) {
      throw new Error(`Portfolio fixture denied for production host ${url.hostname}`);
    }
  }
  if (!EXPECTED_HOSTS[selected].api.has(apiUrl.hostname)) {
    throw new Error(`Portfolio fixture cannot prove API host ${apiUrl.hostname} is ${selected}`);
  }
  if (!EXPECTED_HOSTS[selected].web.has(webUrl.hostname)) {
    throw new Error(`Portfolio fixture cannot prove web host ${webUrl.hostname} is ${selected}`);
  }

  const databaseUrl = parseSafeUrl(required(env, 'DATABASE_URL'), 'DATABASE_URL');
  if (databaseUrl.protocol !== 'postgresql:' && databaseUrl.protocol !== 'postgres:') {
    throw new Error('DATABASE_URL must use PostgreSQL');
  }
  if (!EXPECTED_HOSTS[selected].database.has(databaseUrl.hostname)) {
    throw new Error(
      `Portfolio fixture cannot prove database host ${databaseUrl.hostname} is ${selected}`,
    );
  }

  const email = required(env, 'PORTFOLIO_DEMO_EMAIL').toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    throw new Error('PORTFOLIO_DEMO_EMAIL must be a valid email address');
  }
  const password = required(env, 'PORTFOLIO_DEMO_PASSWORD');
  if (password.length < 12) {
    throw new Error('PORTFOLIO_DEMO_PASSWORD must contain at least 12 characters');
  }

  return { environment: selected, email, password };
}

function stablePrefix(email: string): string {
  return createHash('sha256').update(`finvault-portfolio:${email}`).digest('hex').slice(0, 16);
}

function utcMonthStart(now: Date, offset: number): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1, 12));
}

function utcDay(now: Date, offset: number, day: number): Date {
  const month = utcMonthStart(now, offset);
  const lastDay = new Date(
    Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const safeDay = Math.min(day, lastDay, offset === 0 ? now.getUTCDate() : lastDay);
  return new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), safeDay, 12));
}

interface SeedTransaction {
  id: string;
  userId: string;
  accountId: string;
  categoryId: string | null;
  type: 'INCOME' | 'EXPENSE';
  amountCents: number;
  currency: string;
  description: string;
  date: Date;
  transferId?: string;
}

function buildTransactions(
  prefix: string,
  userId: string,
  accountIds: { checking: string; savings: string; investment: string },
  categoryIds: Record<string, string>,
  now: Date,
): SeedTransaction[] {
  const rows: SeedTransaction[] = [];
  let sequence = 0;
  const add = (
    month: number,
    day: number,
    accountId: string,
    category: string | null,
    type: 'INCOME' | 'EXPENSE',
    amountCents: number,
    description: string,
    transferId?: string,
  ): void => {
    sequence += 1;
    rows.push({
      id: `${prefix}-tx-${String(sequence).padStart(3, '0')}`,
      userId,
      accountId,
      categoryId: category ? categoryIds[category]! : null,
      type,
      amountCents,
      currency: 'USD',
      description,
      date: utcDay(now, month, day),
      ...(transferId ? { transferId } : {}),
    });
  };

  for (let month = -11; month <= 0; month += 1) {
    const index = month + 11;
    add(
      month,
      1,
      accountIds.checking,
      'salary',
      'INCOME',
      420_000 + index * 5_000,
      'Monthly salary',
    );
    add(month, 3, accountIds.checking, 'housing', 'EXPENSE', 145_000, 'Apartment rent');
    add(
      month,
      6,
      accountIds.checking,
      'groceries',
      'EXPENSE',
      15_000 + (index % 3) * 1_200,
      'Weekly groceries',
    );
    add(
      month,
      14,
      accountIds.checking,
      'groceries',
      'EXPENSE',
      12_000 + (index % 2) * 900,
      'Fresh market',
    );
    add(
      month,
      9,
      accountIds.checking,
      'transportation',
      'EXPENSE',
      18_000 + index * 500,
      'Transit and rides',
    );
    add(month, 11, accountIds.checking, 'subscriptions', 'EXPENSE', 3_900, 'Digital subscriptions');
    add(
      month,
      18,
      accountIds.checking,
      'entertainment',
      'EXPENSE',
      18_000 + (index % 4) * 3_000,
      'Leisure and dining',
    );

    const transferId = `${prefix}-transfer-${String(index + 1).padStart(2, '0')}`;
    const saving = 45_000 + index * 5_000;
    add(month, 22, accountIds.checking, null, 'EXPENSE', saving, 'Transfer to savings', transferId);
    add(
      month,
      22,
      accountIds.savings,
      null,
      'INCOME',
      saving,
      'Transfer from checking',
      transferId,
    );

    if (month === -7) {
      add(month, 20, accountIds.checking, 'travel', 'EXPENSE', 165_000, 'Summer trip');
    }
    if (month === -3) {
      add(
        month,
        16,
        accountIds.checking,
        'education',
        'EXPENSE',
        118_000,
        'Professional equipment',
      );
    }
    if (month === -5 || month === -1) {
      add(month, 25, accountIds.investment, 'investments', 'INCOME', 32_000, 'Investment return');
    }
  }

  // Current-month values intentionally map to ~45%, 70%, 90% and 111% budgets.
  const currentOverrides: Array<[string, number]> = [
    ['groceries', 27_000],
    ['transportation', 24_500],
    ['entertainment', 27_000],
    ['subscriptions', 3_900],
  ];
  for (const [category, total] of currentOverrides) {
    const matches = rows.filter(
      (row) => row.categoryId === categoryIds[category] && row.date >= utcMonthStart(now, 0),
    );
    if (matches.length === 1) matches[0]!.amountCents = total;
    if (matches.length === 2) {
      matches[0]!.amountCents = Math.floor(total * 0.56);
      matches[1]!.amountCents = total - matches[0]!.amountCents;
    }
  }

  return rows;
}

export async function seedPortfolioDataset(
  prisma: PrismaClient,
  config: PortfolioSeedConfig,
  now = new Date(),
): Promise<PortfolioSeedSummary> {
  const prefix = stablePrefix(config.email);
  const existing = await prisma.user.findUnique({
    where: { email: config.email },
    include: { oauthAccounts: true, subscriptions: true, paymentMethods: true, payments: true },
  });
  if (
    existing &&
    (existing.stripeCustomerId ||
      existing.oauthAccounts.length > 0 ||
      existing.subscriptions.length > 0 ||
      existing.paymentMethods.length > 0 ||
      existing.payments.length > 0)
  ) {
    throw new Error(
      'Portfolio demo identity is linked to external or billing data; refusing reset',
    );
  }

  const passwordHash = await bcrypt.hash(config.password, 10);
  const user = await prisma.user.upsert({
    where: { email: config.email },
    update: { name: 'FinVault Portfolio', passwordHash, emailVerified: true },
    create: {
      id: `${prefix}-user`,
      email: config.email,
      name: 'FinVault Portfolio',
      passwordHash,
      emailVerified: true,
    },
  });

  await prisma.$transaction(async (tx) => {
    await tx.refreshToken.deleteMany({ where: { userId: user.id } });
    await tx.verificationToken.deleteMany({ where: { userId: user.id } });
    await tx.notification.deleteMany({ where: { userId: user.id } });
    await tx.alertRule.deleteMany({ where: { userId: user.id } });
    await tx.budget.deleteMany({ where: { userId: user.id } });
    await tx.savingsGoal.deleteMany({ where: { userId: user.id } });
    await tx.recurringTransaction.deleteMany({ where: { userId: user.id } });
    await tx.transaction.deleteMany({ where: { userId: user.id } });
    await tx.card.deleteMany({ where: { account: { userId: user.id } } });
    await tx.account.deleteMany({ where: { userId: user.id } });
    await tx.tag.deleteMany({ where: { userId: user.id } });
    await tx.category.deleteMany({ where: { userId: user.id } });
  });

  const categories = [
    ['salary', 'Salary', 'INCOME', '#22c55e'],
    ['investments', 'Investments', 'INCOME', '#10b981'],
    ['housing', 'Housing', 'EXPENSE', '#eab308'],
    ['groceries', 'Groceries', 'EXPENSE', '#f97316'],
    ['transportation', 'Transportation', 'EXPENSE', '#3b82f6'],
    ['subscriptions', 'Subscriptions', 'EXPENSE', '#6366f1'],
    ['entertainment', 'Entertainment', 'EXPENSE', '#a855f7'],
    ['travel', 'Travel', 'EXPENSE', '#06b6d4'],
    ['education', 'Education', 'EXPENSE', '#ef4444'],
  ] as const;
  const categoryIds = Object.fromEntries(
    categories.map(([key]) => [key, `${prefix}-category-${key}`]),
  );

  const accountIds = {
    checking: `${prefix}-account-checking`,
    savings: `${prefix}-account-savings`,
    investment: `${prefix}-account-investment`,
  };
  const transactions = buildTransactions(prefix, user.id, accountIds, categoryIds, now);

  await prisma.$transaction(async (tx) => {
    await tx.category.createMany({
      data: categories.map(([key, name, type, color]) => ({
        id: categoryIds[key]!,
        userId: user.id,
        name,
        type,
        color,
      })),
    });
    await tx.account.createMany({
      data: [
        {
          id: accountIds.checking,
          userId: user.id,
          name: 'Everyday Checking',
          type: 'CHECKING',
          balanceCents: 438_500,
        },
        {
          id: accountIds.savings,
          userId: user.id,
          name: 'Growth Savings',
          type: 'SAVINGS',
          balanceCents: 1_865_000,
        },
        {
          id: accountIds.investment,
          userId: user.id,
          name: 'Long-term Portfolio',
          type: 'INVESTMENT',
          balanceCents: 2_740_000,
        },
      ],
    });
    await tx.transaction.createMany({ data: transactions });
    await tx.budget.createMany({
      data: [
        {
          id: `${prefix}-budget-groceries`,
          userId: user.id,
          categoryId: categoryIds.groceries!,
          limitCents: 60_000,
          period: 'MONTHLY',
          startDate: utcMonthStart(now, 0),
        },
        {
          id: `${prefix}-budget-transportation`,
          userId: user.id,
          categoryId: categoryIds.transportation!,
          limitCents: 35_000,
          period: 'MONTHLY',
          startDate: utcMonthStart(now, 0),
        },
        {
          id: `${prefix}-budget-entertainment`,
          userId: user.id,
          categoryId: categoryIds.entertainment!,
          limitCents: 30_000,
          period: 'MONTHLY',
          startDate: utcMonthStart(now, 0),
        },
        {
          id: `${prefix}-budget-subscriptions`,
          userId: user.id,
          categoryId: categoryIds.subscriptions!,
          limitCents: 3_500,
          period: 'MONTHLY',
          startDate: utcMonthStart(now, 0),
        },
      ],
    });
    await tx.savingsGoal.createMany({
      data: [
        {
          id: `${prefix}-goal-emergency`,
          userId: user.id,
          name: 'Emergency fund',
          targetCents: 1_500_000,
          currentCents: 1_020_000,
          targetDate: utcDay(now, 8, 1),
        },
        {
          id: `${prefix}-goal-travel`,
          userId: user.id,
          name: 'Japan trip',
          targetCents: 600_000,
          currentCents: 252_000,
          targetDate: utcDay(now, 5, 1),
        },
        {
          id: `${prefix}-goal-education`,
          userId: user.id,
          name: 'Advanced engineering course',
          targetCents: 350_000,
          currentCents: 301_000,
          targetDate: utcDay(now, 3, 1),
        },
      ],
    });
    await tx.notification.createMany({
      data: [
        {
          id: `${prefix}-notification-budget`,
          userId: user.id,
          type: 'BUDGET_ALERT',
          priority: 'HIGH',
          title: 'Budget needs attention',
          message: 'Subscriptions are slightly above the monthly target.',
          link: '/budgets',
          read: false,
          createdAt: utcDay(now, 0, 10),
        },
        {
          id: `${prefix}-notification-goal`,
          userId: user.id,
          type: 'GOAL_REACHED',
          priority: 'NORMAL',
          title: 'Goal progress',
          message: 'Your education goal is 86% complete.',
          link: '/goals',
          read: false,
          createdAt: utcDay(now, 0, 7),
        },
        {
          id: `${prefix}-notification-summary`,
          userId: user.id,
          type: 'SYSTEM',
          priority: 'LOW',
          title: 'Monthly summary ready',
          message: 'Your latest financial summary is available.',
          link: '/stats',
          read: true,
          createdAt: utcDay(now, 0, 2),
        },
      ],
    });
  });

  return {
    userId: user.id,
    environment: config.environment,
    accounts: 3,
    categories: categories.length,
    transactions: transactions.length,
    budgets: 4,
    goals: 3,
    notifications: 3,
  };
}

export async function portfolioDatasetSnapshot(
  prisma: PrismaClient,
  userId: string,
): Promise<Record<string, unknown>> {
  const [accounts, categories, transactions, budgets, goals, notifications] = await Promise.all([
    prisma.account.findMany({ where: { userId }, orderBy: { id: 'asc' } }),
    prisma.category.findMany({ where: { userId }, orderBy: { id: 'asc' } }),
    prisma.transaction.findMany({ where: { userId }, orderBy: { id: 'asc' } }),
    prisma.budget.findMany({ where: { userId }, orderBy: { id: 'asc' } }),
    prisma.savingsGoal.findMany({ where: { userId }, orderBy: { id: 'asc' } }),
    prisma.notification.findMany({ where: { userId }, orderBy: { id: 'asc' } }),
  ]);
  const normalize = (value: unknown): unknown =>
    JSON.parse(
      JSON.stringify(value, (key, item: unknown) => {
        if (key === 'createdAt' || key === 'updatedAt') return undefined;
        return item instanceof Date ? item.toISOString() : item;
      }),
    );
  return normalize({ accounts, categories, transactions, budgets, goals, notifications }) as Record<
    string,
    unknown
  >;
}
