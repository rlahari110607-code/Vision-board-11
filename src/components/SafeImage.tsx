import { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { isSafeImageUrl } from '../lib/validation';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  fallbackGradient?: string;
  crossOrigin?: 'anonymous' | 'use-credentials';
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  fallbackGradient = 'linear-gradient(135deg, #EDE9FE 0%, #FFF9F0 55%, #FFEDE0 100%)',
  crossOrigin,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed || !isSafeImageUrl(src)) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 text-stone-600 dark:text-stone-300 ${className}`}
        style={{ background: fallbackGradient }}
        role="img"
        aria-label={alt}
      >
        <ImageIcon className="w-6 h-6 opacity-60" strokeWidth={1.5} />
        {fallbackLabel && (
          <span className="text-xs font-medium px-3 text-center opacity-80 line-clamp-2">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      crossOrigin={crossOrigin}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
