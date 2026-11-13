import { checkDatabaseConnection } from './config/db.js';

console.log('🚀 SOUQNA Backend initializing...');

const isDbReady = await checkDatabaseConnection();
if (isDbReady) {
  console.log('✅ Database connected successfully via Prisma');
} else {
  console.error('❌ Failed to connect to database');
}
