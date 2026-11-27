import { useState } from 'react';

interface SafeImageProps {
  src?: string;
  alt: string;
  fallbackText: string;
  className?: string;
  fallbackClassName?: string;
}

export function SafeImage({
  src,
  alt,
  fallbackText,
  className = 'w-full h-full object-cover',
  fallbackClassName = 'w-full h-full flex items-center justify-center bg-primary-container text-on-primary font-display font-bold',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const initials = fallbackText
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
    return (
      <div className={fallbackClassName} role="img" aria-label={alt}>
        <span>{initials || 'TE'}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
