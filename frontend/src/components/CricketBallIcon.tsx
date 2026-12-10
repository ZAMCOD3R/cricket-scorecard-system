import React from 'react';

interface CricketBallIconProps {
  className?: string;
  size?: number;
}

export function CricketBallIcon({ className = 'w-6 h-6', size = 24 }: CricketBallIconProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="16" cy="16" r="10.5" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M10 7.5c4 4.5 4 12.5 0 17M22 7.5c-4 4.5-4 12.5 0 17"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M8.8 10.5l2 1.1m-2.7 2.8l2.1.7m-2.1 3.8l2.1-.7m.1 4l1.8-1.2M23.2 10.5l-2 1.1m2.7 2.8l-2.1.7m2.1 3.8l-2.1-.7m-.1 4l-1.8-1.2"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default CricketBallIcon;
