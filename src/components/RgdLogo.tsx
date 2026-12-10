import React, { useId } from 'react';

interface RgdLogoProps {
  compact?: boolean;
  variant?: 'dark' | 'light';
}

export function RgdLogo({ compact = false, variant = 'dark' }: RgdLogoProps) {
  const isLight = variant === 'light';
  const uid = useId().replace(/:/g, '');
  const bgId = `rgd-bg-${uid}`;
  const borderId = `rgd-border-${uid}`;
  const ambientId = `rgd-ambient-${uid}`;
  const swooshId = `rgd-swoosh-${uid}`;
  const metalId = `rgd-metal-${uid}`;
  const cobaltId = `rgd-cobalt-${uid}`;
  const starGlowId = `rgd-starglow-${uid}`;

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width="38"
        height="38"
        viewBox="0 0 120 120"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_3px_10px_rgba(37,87,244,0.28)]"
      >
        <defs>
          <linearGradient id={bgId} x1="12" y1="8" x2="108" y2="114" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#070B18" />
            <stop offset="65%" stopColor="#050814" />
            <stop offset="100%" stopColor="#0A132C" />
          </linearGradient>

          <linearGradient id={borderId} x1="10" y1="8" x2="110" y2="112" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7C9BFF" />
            <stop offset="45%" stopColor="#2557F4" />
            <stop offset="100%" stopColor="#60A5FA" />
          </linearGradient>

          <radialGradient id={ambientId} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(92 26) scale(52)">
            <stop offset="0%" stopColor="#3B68F5" stopOpacity="0.45" />
            <stop offset="65%" stopColor="#2557F4" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#070B18" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={swooshId} x1="14" y1="82" x2="102" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="48%" stopColor="#2557F4" />
            <stop offset="82%" stopColor="#3B68F5" />
            <stop offset="100%" stopColor="#9CB9FF" />
          </linearGradient>

          <linearGradient id={metalId} x1="60" y1="40" x2="60" y2="74" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="58%" stopColor="#EEF4FF" />
            <stop offset="100%" stopColor="#BDCEFA" />
          </linearGradient>

          <linearGradient id={cobaltId} x1="20" y1="78" x2="100" y2="100" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2557F4" />
            <stop offset="50%" stopColor="#3B68F5" />
            <stop offset="100%" stopColor="#7C9BFF" />
          </linearGradient>

          <radialGradient id={starGlowId} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(93 25) scale(16)">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="35%" stopColor="#7C9BFF" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#2557F4" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Squircle Badge Base + Cobalt Border */}
        <rect
          x="4"
          y="4"
          width="112"
          height="112"
          rx="28"
          fill={`url(#${bgId})`}
          stroke={`url(#${borderId})`}
          strokeWidth="3.5"
        />
        <rect x="6" y="6" width="108" height="108" rx="26" fill={`url(#${ambientId})`} />

        {/* Orbital Swoosh Behind & Around Letters */}
        <path
          d="M 30 34 C 52 21, 83 18, 97 27 C 107 34, 108 48, 98 61 C 99 45, 95 33, 84 28 C 68 22, 46 26, 30 34 Z"
          fill={`url(#${swooshId})`}
        />
        <path
          d="M 19 56 C 12 67, 13 79, 25 83 C 42 89, 64 83, 76 74 C 60 80, 41 82, 29 77 C 20 73, 18 65, 21 56 Z"
          fill={`url(#${swooshId})`}
        />

        {/* Metallic White RGD Wordmark */}
        <g stroke="#060B1A" strokeWidth="1.2" strokeLinejoin="round">
          {/* R */}
          <path
            d="M 11 43 H 31 C 36.8 43 39.8 45.8 39.8 50.2 C 39.8 53.7 37.6 56.1 33.8 57 L 40.8 72 H 32.1 L 25.8 58 H 19.6 V 52.3 H 29.4 C 31.4 52.3 32.6 51.4 32.6 50.1 C 32.6 48.7 31.4 47.9 29.4 47.9 H 18.8 L 11 43 Z"
            fill={`url(#${metalId})`}
          />
          {/* Blue Triangle Wedge under R stem */}
          <path d="M 18.5 58 L 18.5 72 L 28.5 72 Z" fill={`url(#${cobaltId})`} stroke="none" />

          {/* G */}
          <path
            d="M 70.2 49.4 C 67.3 44.8 62.6 42.5 56.3 42.5 C 46.8 42.5 41 48.8 41 57.5 C 41 66.3 46.8 72.5 56.3 72.5 C 63.9 72.5 69.8 68.5 71.8 61.9 L 72.5 55.5 H 55.8 V 61.1 H 64.5 C 63 64.5 60.1 66.5 56.3 66.5 C 50.7 66.5 47.7 62.8 47.7 57.5 C 47.7 52.1 50.8 48.4 56.3 48.4 C 60.1 48.4 62.7 50 64.1 52.4 L 70.2 49.4 Z"
            fill={`url(#${metalId})`}
          />

          {/* D */}
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M 74.8 43 H 91.8 C 100.8 43 106.5 48.8 106.5 57.5 C 106.5 66.3 100.8 72 91.8 72 H 74.8 V 43 Z M 82.1 48.9 V 66.1 H 91.2 C 96.3 66.1 99.1 62.9 99.1 57.5 C 99.1 52.1 96.3 48.9 91.2 48.9 H 82.1 Z"
            fill={`url(#${metalId})`}
          />
        </g>

        {/* Orbit Star Flare (Top Right) */}
        <circle cx="93" cy="25" r="15" fill={`url(#${starGlowId})`} />
        <path
          d="M 93 12 L 95.8 22.2 L 106 25 L 95.8 27.8 L 93 38 L 90.2 27.8 L 80 25 L 90.2 22.2 Z"
          fill="#FFFFFF"
        />

        {/* Cobalt "AI" + Symmetrical Tapered Horizontal Bars */}
        <path d="M 15 91 L 43 89.4 L 43 92.6 Z" fill={`url(#${cobaltId})`} />
        <path d="M 105 91 L 77 89.4 L 77 92.6 Z" fill={`url(#${cobaltId})`} />
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M 46.8 98.5 L 53.6 82.5 H 57.8 L 64.6 98.5 H 59.9 L 58.6 95.1 H 52.8 L 51.5 98.5 H 46.8 Z M 53.9 91.9 H 57.5 L 55.7 87.2 Z"
          fill={`url(#${cobaltId})`}
        />
        <rect x="67.5" y="82.5" width="4.8" height="16" rx="0.8" fill={`url(#${cobaltId})`} />
      </svg>

      {!compact && (
        <span
          className={`font-display text-lg font-bold tracking-tight ${
            isLight ? 'text-[#0B1021]' : 'text-white'
          }`}
        >
          RGD AI
        </span>
      )}
    </span>
  );
}

