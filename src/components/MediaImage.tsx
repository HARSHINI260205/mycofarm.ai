import React, { useState } from 'react';

interface MediaImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export const MediaImage: React.FC<MediaImageProps> = ({
  src,
  alt,
  className = '',
  fallbackTitle = 'MYCOFORM Architectural Visualization',
}) => {
  const [errored, setErrored] = useState(false);

  if (errored) {
    return (
      <div
        className={`relative overflow-hidden bg-[#0F0F0F] flex items-center justify-center p-6 text-[#FFFFFF] border border-[#2C2C2C] ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg
          className="absolute inset-0 w-full h-full opacity-20"
          viewBox="0 0 200 200"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0,40 Q50,10 100,40 T200,40 M0,100 Q50,70 100,100 T200,100 M0,160 Q50,130 100,160 T200,160"
            fill="none"
            stroke="#D4FF38"
            strokeWidth="1.2"
          />
        </svg>
        <span className="relative font-mono text-xs tracking-wide text-center opacity-90">
          {fallbackTitle}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={className}
    />
  );
};
