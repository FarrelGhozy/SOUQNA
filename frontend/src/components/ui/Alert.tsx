import React from 'react';
import { XIcon } from './Icons.js';

export interface AlertProps {
  variant?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  className?: string;
  onDismiss?: () => void;
  children: React.ReactNode;
}

export const Alert: React.FC<AlertProps> = ({
  variant = 'info',
  title,
  className = '',
  onDismiss,
  children,
}) => {
  return (
    <div className={`alert alert-${variant} ${className}`.trim()} role="alert">
      <div style={{ flex: 1 }}>
        {title && <strong style={{ display: 'block', marginBottom: 4 }}>{title}</strong>}
        {children}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="modal-close-btn"
          aria-label="Tutup peringatan"
        >
          <XIcon size={16} />
        </button>
      )}
    </div>
  );
};
