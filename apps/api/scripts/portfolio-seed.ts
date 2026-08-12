import { PrismaClient } from '@prisma/client';
import {
  seedPortfolioDataset,
  validatePortfolioSeedEnvironment,
} from '../src/services/portfolio-seed.js';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const config = validatePortfolioSeedEnvironment(process.env);
  const summary = await seedPortfolioDataset(prisma, config);
  console.warn(JSON.stringify(summary, null, 2));
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Portfolio fixture failed');
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
