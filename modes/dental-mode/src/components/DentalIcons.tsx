import React from 'react';

interface IconProps {
  className?: string;
  size?: number;
}

export function SunIcon({ className = '', size = 16 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

export function MoonIcon({ className = '', size = 16 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

export function ToothIcon({ className = '', size = 16 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M9 2C7.5 2 6 3 5.5 4.5 5 6 5 7.5 5.5 9 4.5 9.5 4 10.5 4 11.5c0 2 1 3.5 1.5 5.5.5 2 .5 3.5 1.5 4.5.5.5 1 .5 1.5 0 .5-.5 1-2 1.5-3.5.5-1.5 1-2.5 2-2.5s1.5 1 2 2.5c.5 1.5 1 3 1.5 3.5.5.5 1 .5 1.5 0 1-1 1-2.5 1.5-4.5.5-2 1.5-3.5 1.5-5.5 0-1-.5-2-1.5-2.5.5-1.5.5-3 0-4.5C18 3 16.5 2 15 2c-1.5 0-2.5.5-3 .5S10.5 2 9 2z" />
      <line x1="12" y1="2.5" x2="12" y2="8" />
    </svg>
  );
}
