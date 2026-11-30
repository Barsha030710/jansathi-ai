interface JanSathiLogoProps {
  size?: number;
  className?: string;
}

export function JanSathiLogo({ size = 36, className = '' }: JanSathiLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10" fill="#0F294A" />
      {/* Subtle tricolor arc motif inspired by Indian civic trust */}
      <path
        d="M8.5 13.5C11.4 9.6 15.9 7.5 20 7.5C24.1 7.5 28.6 9.6 31.5 13.5"
        stroke="#F97316"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M8.5 26.5C11.4 30.4 15.9 32.5 20 32.5C24.1 32.5 28.6 30.4 31.5 26.5"
        stroke="#16A34A"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Central guide emblem / Chakra-inspired spoke ring */}
      <circle cx="20" cy="20" r="6.5" stroke="#FFFFFF" strokeWidth="1.8" />
      <circle cx="20" cy="20" r="2" fill="#FFFFFF" />
      <path
        d="M20 13.5V16.2M20 23.8V26.5M13.5 20H16.2M23.8 20H26.5"
        stroke="#93C5FD"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
