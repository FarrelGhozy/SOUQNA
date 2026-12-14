import React from 'react';

export interface BadgeProps {
  variant?: 'warning' | 'info' | 'success' | 'danger' | 'gold' | 'muted';
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

export const Badge: React.FC<BadgeProps> = ({
  variant = 'muted',
  className = '',
  style,
  children,
}) => {
  return (
    <span className={`badge badge-${variant} ${className}`.trim()} style={style}>
      {children}
    </span>
  );
};

export { OrderStatusBadge, PaymentBadge, DeliveryBadge } from '../common/StatusBadges.js';
