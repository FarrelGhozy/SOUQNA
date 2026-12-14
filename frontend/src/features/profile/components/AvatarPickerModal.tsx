import { useRef, useState } from 'react';
import { Avatar } from '../../../components/ui/Avatar.js';
import { Button } from '../../../components/ui/Button.js';
import { CheckIcon } from '../../../components/ui/Icons.js';
import { Modal } from '../../../components/ui/Modal.js';
import { useToast } from '../../../stores/useUIStore.js';

export const CIVITAS_AVATARS = [
  { id: 'student-m1', label: 'Mahasiswa Jas Navy & Peci', url: '/images/avatars/avatar-student-m1.svg' },
  { id: 'student-f1', label: 'Mahasiswi Hijab Navy', url: '/images/avatars/avatar-student-f1.svg' },
  { id: 'student-m2', label: 'Mahasiswa Kemeja Biru', url: '/images/avatars/avatar-student-m2.svg' },
  { id: 'student-f2', label: 'Mahasiswi Hijab Gold', url: '/images/avatars/avatar-student-f2.svg' },
  { id: 'lecturer-m', label: 'Dosen / Ustadz', url: '/images/avatars/avatar-lecturer-m.svg' },
  { id: 'staff-f', label: 'Staf Administrasi', url: '/images/avatars/avatar-staff-f.svg' },
] as const;

interface AvatarPickerModalProps {
  isOpen: boolean;
  initialUrl: string;
  userName: string;
  saving: boolean;
  onClose: () => void;
  onApply: (avatarUrl: string) => Promise<void>;
}

export function AvatarPickerModal({
  isOpen,
  initialUrl,
  userName,
  saving,
  onClose,
  onApply,
}: AvatarPickerModalProps) {
  const [selectedAvatar, setSelectedAvatar] = useState(
    initialUrl || CIVITAS_AVATARS[0].url
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('File harus berupa format gambar (JPEG, PNG, WebP, SVG).');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error('Ukuran gambar maksimal 2 MB.');
      return;
    }

    const reader = new FileReader();
    reader.addEventListener('load', () => {
      if (typeof reader.result === 'string') {
        setSelectedAvatar(reader.result);
      }
    });
    reader.addEventListener('error', () => {
      toast.error('Gagal membaca file gambar.');
    });
    reader.readAsDataURL(file);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Pilih atau Ganti Foto Profil"
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, width: '100%' }}>
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Batal
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            loading={saving}
            onClick={() => void onApply(selectedAvatar)}
          >
            Terapkan Foto
          </Button>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            padding: 'var(--space-3)',
            background: 'var(--surface-muted)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border)',
          }}
        >
          <Avatar
            key={selectedAvatar || 'preview-initial'}
            src={selectedAvatar}
            name={userName}
            size={64}
            className="profile-avatar-ring"
          />
          <div>
            <strong style={{ fontSize: '14px', color: 'var(--unida-navy)' }}>
              Pratinjau Foto Profil
            </strong>
            <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--muted)' }}>
              Foto ini akan terlihat pada bilah navigasi dan interaksi akun Anda.
            </p>
          </div>
        </div>

        <div>
          <h4 style={{ fontSize: '14px', margin: '0 0 var(--space-2) 0', color: 'var(--unida-navy)' }}>
            Koleksi Avatar Civitas Akademika UNIDA
          </h4>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(95px, 1fr))',
              gap: 12,
            }}
          >
            {CIVITAS_AVATARS.map((av) => {
              const isSelected = selectedAvatar === av.url;
              return (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => setSelectedAvatar(av.url)}
                  className={`avatar-option-btn${isSelected ? ' is-selected' : ''}`}
                  aria-label={`Pilih ${av.label}`}
                >
                  <img
                    src={av.url}
                    alt={av.label}
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: '50%',
                      border: isSelected ? '2px solid var(--unida-navy)' : '1px solid var(--border)',
                    }}
                  />
                  <span
                    style={{
                      fontSize: '11px',
                      textAlign: 'center',
                      color: 'var(--unida-navy)',
                      fontWeight: isSelected ? 700 : 500,
                      lineHeight: 1.2,
                    }}
                  >
                    {av.label}
                  </span>
                  {isSelected && (
                    <div className="avatar-selected-badge">
                      <CheckIcon size={12} />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 'var(--space-3)' }}>
          <h4 style={{ fontSize: '14px', margin: '0 0 var(--space-2) 0', color: 'var(--unida-navy)' }}>
            Atau Unggah Foto dari Perangkat
          </h4>
          <input
            type="file"
            ref={fileInputRef}
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handleFileUpload}
          />
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              Pilih File Gambar...
            </Button>
            <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
              Maksimal 2 MB (PNG, JPG, SVG)
            </span>
          </div>
        </div>
      </div>
    </Modal>
  );
}
