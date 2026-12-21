export type ImagePreset = 'avatar' | 'storeLogo' | 'product';

export interface ImagePresetConfig {
  maxSide: number;
  squareCrop: boolean;
  targetMaxBytes: number;
  qualities: readonly number[];
}

export const MAX_RAW_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
export const ALLOWED_INPUT_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const IMAGE_PRESETS: Record<ImagePreset, ImagePresetConfig> = {
  avatar: {
    maxSide: 512,
    squareCrop: true,
    targetMaxBytes: 150 * 1024, // 150 KB
    qualities: [0.82, 0.72, 0.62, 0.55],
  },
  storeLogo: {
    maxSide: 512,
    squareCrop: true,
    targetMaxBytes: 150 * 1024, // 150 KB
    qualities: [0.82, 0.72, 0.62, 0.55],
  },
  product: {
    maxSide: 1200,
    squareCrop: false,
    targetMaxBytes: 300 * 1024, // 300 KB
    qualities: [0.82, 0.72, 0.62, 0.55],
  },
};

export interface CropAndSize {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dw: number;
  dh: number;
}

export interface CompressedImageResult {
  file: File;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
}

/** Hitung area sumber (crop) dan ukuran tujuan (resize) tanpa upscale. */
export function calculateCropAndTargetSize(
  srcWidth: number,
  srcHeight: number,
  maxSide: number,
  squareCrop: boolean
): CropAndSize {
  if (srcWidth <= 0 || srcHeight <= 0) {
    throw new Error('Dimensi gambar tidak valid.');
  }

  if (squareCrop) {
    const side = Math.min(srcWidth, srcHeight);
    const sx = Math.floor((srcWidth - side) / 2);
    const sy = Math.floor((srcHeight - side) / 2);
    const target = Math.min(side, maxSide);
    return { sx, sy, sw: side, sh: side, dw: target, dh: target };
  }

  const longest = Math.max(srcWidth, srcHeight);
  const scale = longest > maxSide ? maxSide / longest : 1;
  return {
    sx: 0,
    sy: 0,
    sw: srcWidth,
    sh: srcHeight,
    dw: Math.max(1, Math.round(srcWidth * scale)),
    dh: Math.max(1, Math.round(srcHeight * scale)),
  };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function buildWebpFilename(originalName: string): string {
  const base = originalName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '-');
  return `${base || 'gambar'}.webp`;
}

function canvasToWebpBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Gagal mengonversi gambar ke format WebP.'));
          return;
        }
        resolve(blob);
      },
      'image/webp',
      quality
    );
  });
}

async function decodeImage(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback ke HTMLImageElement jika browser menolak opsi createImageBitmap.
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.addEventListener('load', () => resolve(el));
      el.addEventListener('error', () => reject(new Error('Berkas gambar tidak dapat dibaca.')));
      el.src = objectUrl;
    });
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export async function compressImageToWebp(
  file: File,
  preset: ImagePreset
): Promise<CompressedImageResult> {
  if (!ALLOWED_INPUT_IMAGE_TYPES.has(file.type)) {
    throw new Error('Format gambar harus JPEG, PNG, atau WebP.');
  }
  if (file.size <= 0) {
    throw new Error('Berkas gambar kosong.');
  }
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    throw new Error('Ukuran gambar awal maksimal 15 MB sebelum kompresi.');
  }

  const cfg = IMAGE_PRESETS[preset];
  const decoded = await decodeImage(file);

  try {
    const crop = calculateCropAndTargetSize(
      decoded.width,
      decoded.height,
      cfg.maxSide,
      cfg.squareCrop
    );

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung kanvas untuk kompresi gambar.');
    }

    const renderAndCompress = async (
      dw: number,
      dh: number,
      qualities: readonly number[]
    ): Promise<Blob> => {
      canvas.width = dw;
      canvas.height = dh;
      ctx.clearRect(0, 0, dw, dh);
      ctx.drawImage(decoded.source, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, dw, dh);

      let latest: Blob | null = null;
      for (const q of qualities) {
        const blob = await canvasToWebpBlob(canvas, q);
        if (blob.type !== 'image/webp') {
          throw new Error('Browser ini tidak mendukung ekspor WebP.');
        }
        latest = blob;
        if (blob.size <= cfg.targetMaxBytes) {
          return blob;
        }
      }
      return latest!;
    };

    let finalWidth = crop.dw;
    let finalHeight = crop.dh;
    let blob = await renderAndCompress(finalWidth, finalHeight, cfg.qualities);

    if (blob.size > cfg.targetMaxBytes && Math.max(finalWidth, finalHeight) > 320) {
      finalWidth = Math.max(1, Math.round(finalWidth * 0.8));
      finalHeight = Math.max(1, Math.round(finalHeight * 0.8));
      blob = await renderAndCompress(finalWidth, finalHeight, [0.72, 0.58]);
    }

    const compressedFile = new File([blob], buildWebpFilename(file.name), {
      type: 'image/webp',
      lastModified: Date.now(),
    });

    return {
      file: compressedFile,
      originalSize: file.size,
      compressedSize: compressedFile.size,
      width: finalWidth,
      height: finalHeight,
    };
  } finally {
    decoded.cleanup();
  }
}
