import React, { useEffect, useId } from 'react';
import { XIcon } from './Icons.js';

export interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  side?: 'left' | 'right';
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const Drawer: React.FC<DrawerProps> = ({
  isOpen,
  onClose,
  title,
  side = 'right',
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
    <div className={`drawer-backdrop ${side === 'left' ? 'drawer-left' : ''}`.trim()}>
      <button
        type="button"
        className="backdrop-dismiss"
        tabIndex={-1}
        aria-label="Tutup panel"
        onClick={onClose}
      />
      <dialog
        open
        className="drawer-panel"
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
            aria-label="Tutup panel"
          >
            <XIcon size={18} />
          </button>
        </div>
        <div className="drawer-body">{children}</div>
        {footer && <div className="card-footer">{footer}</div>}
      </dialog>
    </div>
  );
};
