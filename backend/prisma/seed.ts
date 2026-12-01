import '../src/config/env.js';
import { PrismaClient } from '@prisma/client';
import { clearAllTables, upsertAdminFromEnv } from './seed-admin.js';

const prisma = new PrismaClient();

async function main() {
  const isReset = process.argv.includes('--reset');

  if (isReset) {
    console.log('🧹 Membersihkan seluruh tabel database...');
    await clearAllTables(prisma);
  }

  console.log('🌱 Menjalankan seed Admin dari backend/.env...');
  await upsertAdminFromEnv(prisma);
  console.log('✅ Seed Admin selesai!');
}

main()
  .catch((e) => {
    console.error('❌ Seed Admin gagal:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
