import React, { useState } from 'react';

export interface AvatarProps {
  src?: string;
  name: string;
  size?: number;
  className?: string;
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  name,
  size = 36,
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);
  const initial = (name.trim().charAt(0) || 'S').toUpperCase();
  const showImage = Boolean(src && !imgError);

  return (
    <span
      className={`avatar ${className}`.trim()}
      style={{ width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.4)) }}
      aria-label={name}
    >
      {showImage ? (
        <img src={src} alt={name} onError={() => setImgError(true)} />
      ) : (
        <span aria-hidden="true">{initial}</span>
      )}
    </span>
  );
};
