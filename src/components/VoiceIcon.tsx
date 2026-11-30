interface VoiceIconProps {
  isListening?: boolean;
  size?: number;
  className?: string;
}

/**
 * Expressive voice symbol:
 * - Idle: Bold microphone capsule with acoustic soundwave arcs (never a muted/crossed icon).
 * - Listening: Live pulsing voice equalizer bars indicating active speech capture.
 */
export function VoiceIcon({
  isListening = false,
  size = 28,
  className = '',
}: VoiceIconProps) {
  if (isListening) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <rect
          x="3"
          y="10"
          width="3"
          height="8"
          rx="1.5"
          fill="currentColor"
          className="voice-bar voice-bar-1"
        />
        <rect
          x="8"
          y="6"
          width="3"
          height="16"
          rx="1.5"
          fill="currentColor"
          className="voice-bar voice-bar-2"
        />
        <rect
          x="13"
          y="3"
          width="3"
          height="22"
          rx="1.5"
          fill="currentColor"
          className="voice-bar voice-bar-3"
        />
        <rect
          x="18"
          y="7"
          width="3"
          height="14"
          rx="1.5"
          fill="currentColor"
          className="voice-bar voice-bar-4"
        />
        <rect
          x="23"
          y="10"
          width="3"
          height="8"
          rx="1.5"
          fill="currentColor"
          className="voice-bar voice-bar-5"
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Central microphone capsule */}
      <rect x="10.5" y="4" width="7" height="12" rx="3.5" fill="currentColor" />
      {/* Cradle & stand */}
      <path
        d="M7.5 13C7.5 16.59 10.41 19.5 14 19.5C17.59 19.5 20.5 16.59 20.5 13"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M14 19.5V23.5M10.5 23.5H17.5"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      {/* Acoustic voice waves */}
      <path
        d="M5 10.5C3.9 11.9 3.9 14.1 5 15.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        opacity="0.85"
      />
      <path
        d="M23 10.5C24.1 11.9 24.1 14.1 23 15.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  );
}
