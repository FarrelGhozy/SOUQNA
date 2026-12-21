import { useRef, useState } from 'react';
import { uploadService, type UploadFolder } from '../../services/upload.service.js';
import {
  ALLOWED_INPUT_IMAGE_TYPES,
  IMAGE_PRESETS,
  compressImageToWebp,
  formatFileSize,
  type ImagePreset,
} from '../../utils/image-compressor.js';
import { SafeImage } from './SafeImage.js';
import { Alert } from '../ui/Alert.js';
import { Button } from '../ui/Button.js';

type UploadStage = 'idle' | 'compressing' | 'uploading';

export interface ImageUploadFieldProps {
  label: string;
  helperText?: string;
  value: string;
  preset: ImagePreset;
  folder: UploadFolder;
  previewShape?: 'square' | 'circle';
  previewSize?: number;
  disabled?: boolean;
  onChange: (nextUrl: string) => void;
  onBusyChange?: (busy: boolean) => void;
}

export function ImageUploadField({
  label,
  helperText,
  value,
  preset,
  folder,
  previewShape = 'square',
  previewSize = 84,
  disabled = false,
  onChange,
  onBusyChange,
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<UploadStage>('idle');
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<string | null>(null);

  const busy = stage !== 'idle';
  const presetCfg = IMAGE_PRESETS[preset];
  const defaultHint = `Otomatis dikompres ke WebP (maks ${presetCfg.maxSide}px, target <= ${formatFileSize(presetCfg.targetMaxBytes)}) sebelum diunggah.`;

  const setBusyStage = (next: UploadStage) => {
    setStage(next);
    onBusyChange?.(next !== 'idle');
  };

  const handleSelectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_INPUT_IMAGE_TYPES.has(file.type)) {
      setError('Format gambar harus JPEG, PNG, atau WebP.');
      return;
    }

    setError(null);
    setStats(null);
    setBusyStage('compressing');
    try {
      const compressed = await compressImageToWebp(file, preset);
      setBusyStage('uploading');
      const uploaded = await uploadService.uploadMedia(compressed.file, folder);
      onChange(uploaded.url);
      setStats(
        `${formatFileSize(compressed.originalSize)} -> ${formatFileSize(compressed.compressedSize)} · WebP (${compressed.width}x${compressed.height})`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses atau mengunggah gambar.');
    } finally {
      setBusyStage('idle');
    }
  };

  const handleRemove = () => {
    setError(null);
    setStats(null);
    onChange('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <span style={{ fontWeight: 600, fontSize: '14px', color: 'var(--unida-text)' }}>{label}</span>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        style={{ display: 'none' }}
        onChange={(e) => void handleSelectFile(e)}
        disabled={disabled || busy}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        <div
          style={{
            width: previewSize,
            height: previewSize,
            borderRadius: previewShape === 'circle' ? '50%' : 'var(--radius-md)',
            overflow: 'hidden',
            background: 'var(--surface-muted)',
            border: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            color: 'var(--muted)',
            fontSize: '12px',
          }}
        >
          {value.trim() ? (
            <SafeImage
              key={value}
              src={value}
              alt={label}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <span>Kosong</span>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minWidth: 200 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={busy}
              disabled={disabled || busy}
              onClick={() => inputRef.current?.click()}
            >
              {stage === 'compressing'
                ? 'Mengompres ke WebP...'
                : stage === 'uploading'
                  ? 'Mengunggah...'
                  : value.trim()
                    ? 'Ganti Gambar'
                    : 'Pilih & Unggah Gambar'}
            </Button>

            {value.trim() && !busy && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={handleRemove}
                style={{ color: 'var(--danger)' }}
              >
                Hapus
              </Button>
            )}
          </div>

          <span style={{ fontSize: '12px', color: 'var(--muted)' }}>{helperText || defaultHint}</span>

          {stats && (
            <span style={{ fontSize: '12px', color: 'var(--success)', fontWeight: 600 }}>
              Terkompresi &amp; terunggah: {stats}
            </span>
          )}
        </div>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}
    </div>
  );
}
