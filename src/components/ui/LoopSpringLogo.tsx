interface LoopSpringLogoProps {
  className?: string;
}

/** Clean vector infinity symbol (∞) representing LoopSpring across light and dark themes. */
export function LoopSpringLogo({ className = 'w-5 h-5' }: LoopSpringLogoProps) {
  return (
    <svg
      data-testid="loopspring-infinity-logo"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M11.1 10.5C7.6 10.5 5 13 5 16C5 19 7.6 21.5 11.1 21.5C13.8 21.5 15.2 19.6 16 16C16.8 12.4 18.2 10.5 20.9 10.5C24.4 10.5 27 13 27 16C27 19 24.4 21.5 20.9 21.5C18.2 21.5 16.8 19.6 16 16C15.2 12.4 13.8 10.5 11.1 10.5Z"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
