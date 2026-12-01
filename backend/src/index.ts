import { app } from './app.js';
import { checkDatabaseConnection } from './config/db.js';
import { env } from './config/env.js';
import { extraService } from './modules/extra/extra.service.js';

console.log('🚀 SOUQNA Backend initializing...');

const isDbReady = await checkDatabaseConnection();
if (!isDbReady) {
  console.error('❌ Failed to connect to database. Please ensure MySQL Docker container is running.');
  process.exit(1);
}

console.log('✅ Database connected successfully via Prisma');

// Periodic purge job for chat messages > 7 days (runs every hour)
const ONE_HOUR_MS = 60 * 60 * 1000;
setInterval(async () => {
  try {
    const deletedCount = await extraService.purgeOldMessages();
    if (deletedCount > 0) {
      console.log(`🧹 [Chat Purge Job] Purged ${deletedCount} chat messages older than 7 days.`);
    }
  } catch (err) {
    console.error('❌ [Chat Purge Job Error]:', err);
  }
}, ONE_HOUR_MS);

app.listen(env.PORT, () => {
  console.log(`🌟 SOUQNA Backend running at http://localhost:${env.PORT}`);
  console.log(`📖 Swagger API Docs available at http://localhost:${env.PORT}/swagger`);
  console.log(`🪣 S3 Storage active: bucket=${env.S3_BUCKET} endpoint=${env.S3_ENDPOINT || 'AWS S3'}`);
});
