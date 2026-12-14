import React from 'react';
import { Button } from './Button.js';
import { OrdersIcon } from './Icons.js';

export interface EmptyStateProps {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}) => {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">{icon || <OrdersIcon size={24} />}</div>
      <h3 className="empty-state-title">{title}</h3>
      {description && (
        <p
          className="empty-state-desc"
          style={{ marginBottom: actionLabel ? 'var(--space-4)' : 0 }}
        >
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <Button variant="primary" size="md" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
};
