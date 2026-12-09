import { existsSync } from 'node:fs';
import { formatDateInZone } from '../src/common/dates';
import { createSqliteClient } from '../src/database/sqlite-client';
import { seedDatabase } from '../src/seed/seed-database';

if (existsSync('.env')) process.loadEnvFile('.env');

const prisma = createSqliteClient(process.env.DATABASE_URL ?? 'file:./data/leave.db');
const timeZone = process.env.TZ ?? 'Asia/Dhaka';

seedDatabase(prisma, {
  today: formatDateInZone(new Date(), timeZone),
  includeDemoRequests: true,
})
  .then(() => console.log('Seed finished'))
  .catch((error: unknown) => {
    console.error('Seed failed', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
