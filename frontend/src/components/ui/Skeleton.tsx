import React from 'react';

export const Skeleton: React.FC<{
  width?: string | number;
  height?: string | number;
  borderRadius?: string | number;
  className?: string;
  style?: React.CSSProperties;
}> = ({ width = '100%', height = 20, borderRadius, className = '', style }) => {
  return (
    <div
      className={`skeleton ${className}`.trim()}
      style={{
        width,
        height,
        borderRadius: borderRadius ?? 'var(--radius-sm)',
        ...style,
      }}
      aria-hidden="true"
    />
  );
};

export const ProductCardSkeleton: React.FC = () => {
  return (
    <div className="card" style={{ padding: 12 }}>
      <Skeleton height={180} borderRadius="var(--radius-md)" style={{ marginBottom: 12 }} />
      <Skeleton height={18} width="85%" style={{ marginBottom: 8 }} />
      <Skeleton height={16} width="50%" style={{ marginBottom: 12 }} />
      <Skeleton height={20} width="65%" />
    </div>
  );
};

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => {
  return (
    <div className="card" style={{ padding: 'var(--space-4)' }}>
      <div className="stack-sm">
        <Skeleton height={36} />
        {Array.from({ length: rows }).map((_, idx) => (
          <Skeleton key={idx} height={44} />
        ))}
      </div>
    </div>
  );
};

export const StatCardSkeleton: React.FC = () => (
  <div className="card" style={{ padding: 'var(--space-4)' }}>
    <Skeleton height={14} width="45%" style={{ marginBottom: 10 }} />
    <Skeleton height={28} width="70%" />
  </div>
);
