import '../src/config/env.js';
import { prisma } from '../src/config/db.js';
import { env } from '../src/config/env.js';

const DEFAULT_OLD_PREFIX = 'http://sr-farrel-myserver.mesh-net.unida.gontor.ac.id:9000/souqna-media';

const isDryRun = process.argv.includes('--dry-run');
const oldPrefix = (process.env.OLD_MEDIA_PREFIX || DEFAULT_OLD_PREFIX).replace(/\/$/, '');
const newPrefix = (
  process.env.NEW_MEDIA_PREFIX ||
  env.S3_PUBLIC_URL_PREFIX ||
  `${env.BETTER_AUTH_URL}/api/v1/media`
).replace(/\/$/, '');

async function rewriteTable() {
  console.log(`Mode: ${isDryRun ? 'DRY RUN (tidak mengubah DB)' : 'UPDATE'}`);
  console.log(`Old prefix: ${oldPrefix}`);
  console.log(`New prefix: ${newPrefix}`);

  const [images, profiles, stores] = await Promise.all([
    prisma.productImage.findMany({
      where: { imageUrl: { startsWith: oldPrefix } },
      select: { id: true, imageUrl: true },
    }),
    prisma.profile.findMany({
      where: { avatarUrl: { startsWith: oldPrefix } },
      select: { userId: true, avatarUrl: true },
    }),
    prisma.store.findMany({
      where: { logoUrl: { startsWith: oldPrefix } },
      select: { id: true, logoUrl: true },
    }),
  ]);

  console.log(
    `Ditemukan: product_images=${images.length}, profiles=${profiles.length}, stores=${stores.length}`
  );

  if (isDryRun) {
    return;
  }

  await prisma.$transaction([
    ...images.map((img) =>
      prisma.productImage.update({
        where: { id: img.id },
        data: { imageUrl: img.imageUrl.replace(oldPrefix, newPrefix) },
      })
    ),
    ...profiles.map((prof) =>
      prisma.profile.update({
        where: { userId: prof.userId },
        data: { avatarUrl: prof.avatarUrl!.replace(oldPrefix, newPrefix) },
      })
    ),
    ...stores.map((store) =>
      prisma.store.update({
        where: { id: store.id },
        data: { logoUrl: store.logoUrl!.replace(oldPrefix, newPrefix) },
      })
    ),
  ]);

  console.log('Selesai memperbarui URL media ke proxy backend.');
}

try {
  await rewriteTable();
} finally {
  await prisma.$disconnect();
}
