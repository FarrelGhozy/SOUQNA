import React from 'react';

export interface SpinnerProps {
  size?: number;
  tone?: 'brand' | 'current';
  className?: string;
}

export const Spinner: React.FC<SpinnerProps> = ({
  size = 18,
  tone = 'brand',
  className = '',
}) => {
  return (
    <span
      className={`spinner ${tone === 'current' ? 'spinner-current' : ''} ${className}`.trim()}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
};
