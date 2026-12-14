import React, { useState } from 'react';

export interface SafeImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackSrc?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  fallbackSrc = '/placeholder.svg',
  onError,
  ...props
}) => {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = !src || failed ? fallbackSrc : src;

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      onError={(e) => {
        if (!failed) {
          setFailed(true);
        }
        onError?.(e);
      }}
      {...props}
    />
  );
};
