import React, { useEffect, useId } from 'react';
import { XIcon } from './Icons.js';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  size = 'md',
  children,
  footer,
}) => {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop">
      <button
        type="button"
        className="backdrop-dismiss"
        tabIndex={-1}
        aria-label="Tutup modal"
        onClick={onClose}
      />
      <dialog
        open
        className={`modal-dialog modal-${size}`}
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ border: 'none', padding: 0, margin: 0, color: 'var(--unida-text)' }}
      >
        <div className="card-header">
          <h3 id={titleId} style={{ fontSize: '18px', margin: 0 }}>
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="modal-close-btn"
            aria-label="Tutup modal"
          >
            <XIcon size={18} />
          </button>
        </div>
        <div className="card-body modal-body-scroll">{children}</div>
        {footer && (
          <div className="card-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            {footer}
          </div>
        )}
      </dialog>
    </div>
  );
};
