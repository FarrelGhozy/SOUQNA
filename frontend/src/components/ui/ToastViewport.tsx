import React from 'react';
import { useUIStore } from '../../stores/useUIStore.js';
import { XIcon } from './Icons.js';

export const ToastViewport: React.FC = () => {
  const toasts = useUIStore((s) => s.toasts);
  const removeToast = useUIStore((s) => s.removeToast);

  return (
    <section className="toast-container" aria-live="polite" aria-label="Notifikasi">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.type}`}>
          <span>{t.message}</span>
          <button
            type="button"
            className="toast-close-btn"
            onClick={() => removeToast(t.id)}
            aria-label="Tutup notifikasi"
          >
            <XIcon size={14} />
          </button>
        </div>
      ))}
    </section>
  );
};
