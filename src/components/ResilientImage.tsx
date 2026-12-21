import { useState } from 'react';
import { Utensils } from 'lucide-react';

interface ResilientImageProps {
  src: string | null;
  alt: string;
  className?: string;
  fallbackLabel: string;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackLabel,
}: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-[#f3f1ec] text-[#57534e] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Utensils className="h-7 w-7 text-[#9a4306]" aria-hidden="true" />
        <span className="text-sm font-medium text-[#1c1917]">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
