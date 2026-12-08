import { useId } from 'react';

interface LoopSpringLogoProps {
  className?: string;
  gradient?: boolean;
}

/** Clean vector infinity symbol (∞) representing LoopSpring across light and dark themes. */
export function LoopSpringLogo({ className = 'w-5 h-5', gradient = false }: LoopSpringLogoProps) {
  const gradientId = useId();
  return (
    <svg
      data-testid="loopspring-infinity-logo"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {gradient && <defs><linearGradient id={gradientId} x1="5" y1="16" x2="27" y2="16" gradientUnits="userSpaceOnUse"><stop stopColor="#6D2FCD" /><stop offset="1" stopColor="#C33EC3" /></linearGradient></defs>}
      <path
        d="M11.1 10.5C7.6 10.5 5 13 5 16C5 19 7.6 21.5 11.1 21.5C13.8 21.5 15.2 19.6 16 16C16.8 12.4 18.2 10.5 20.9 10.5C24.4 10.5 27 13 27 16C27 19 24.4 21.5 20.9 21.5C18.2 21.5 16.8 19.6 16 16C15.2 12.4 13.8 10.5 11.1 10.5Z"
        stroke={gradient ? `url(#${gradientId})` : 'currentColor'}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
