import React, { useId } from 'react';

export function PeriwinkleBackdrop() {
  const uid = useId().replace(/:/g, '');
  const leftBodyId = `leftCylBody-${uid}`;
  const leftCapId = `leftCylCap-${uid}`;
  const leftRimId = `leftCylRim-${uid}`;
  const rightBodyId = `rightCylBody-${uid}`;
  const rightCapId = `rightCylCap-${uid}`;
  const rightRimId = `rightCylRim-${uid}`;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#F8FAFF]">
      {/* Luminous white-to-periwinkle sky aura matching the reference */}
      <div
        className="absolute inset-x-0 top-0 h-[860px]"
        style={{
          background:
            'radial-gradient(125% 75% at 50% 4%, #FFFFFF 0%, #F4F7FF 24%, #DCE7FF 48%, #9EB8FF 70%, #83A1FF 81%, #F5F8FF 95%, #F8FAFF 100%)',
        }}
      />
      {/* Gentle ambient cobalt bloom across lower hero horizon */}
      <div
        className="absolute inset-x-0 top-[260px] h-[520px] opacity-85"
        style={{
          background:
            'radial-gradient(70% 55% at 50% 52%, rgba(92, 124, 250, 0.34) 0%, rgba(141, 170, 255, 0.16) 52%, transparent 100%)',
        }}
      />
      {/* Subtle lower-page ambient periwinkle wash so scrolled sections keep the same sky mood */}
      <div
        className="absolute inset-x-0 bottom-0 h-[420px] opacity-55"
        style={{
          background:
            'radial-gradient(90% 80% at 50% 100%, rgba(158, 184, 255, 0.35) 0%, rgba(220, 231, 255, 0.2) 50%, transparent 100%)',
        }}
      />
      {/* Subtle halftone matrix texture inside upper-right horizon */}
      <div
        className="hidden md:block absolute right-10 top-24 w-[480px] h-[340px] bg-dot-matrix opacity-45"
        style={{
          maskImage: 'radial-gradient(ellipse at center, black 25%, transparent 72%)',
          WebkitMaskImage: 'radial-gradient(ellipse at center, black 25%, transparent 72%)',
        }}
      />

      {/* Left 3D Glossy Periwinkle Cylinder */}
      <svg
        viewBox="0 0 540 660"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute -left-48 sm:-left-32 md:-left-20 -top-16 w-[300px] sm:w-[400px] lg:w-[480px] h-auto opacity-90 select-none"
        style={{
          maskImage: 'linear-gradient(to bottom, black 38%, rgba(0,0,0,0.45) 68%, transparent 92%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 38%, rgba(0,0,0,0.45) 68%, transparent 92%)',
        }}
      >
        <defs>
          <linearGradient id={leftBodyId} x1="212" y1="600" x2="212" y2="210" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#9AB7FF" stopOpacity="0" />
            <stop offset="40%" stopColor="#6D8EFF" stopOpacity="0.82" />
            <stop offset="78%" stopColor="#5D7CF6" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#A9C6FF" />
          </linearGradient>
          <linearGradient id={leftCapId} x1="80" y1="60" x2="360" y2="380" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#DCEBFF" />
            <stop offset="52%" stopColor="#94B8FF" />
            <stop offset="100%" stopColor="#698BF9" />
          </linearGradient>
          <linearGradient id={leftRimId} x1="90" y1="30" x2="380" y2="390" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
            <stop offset="55%" stopColor="#3B5BE8" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#E0EBFF" stopOpacity="0.82" />
          </linearGradient>
        </defs>
        <g transform="rotate(-32 190 250)">
          <path d="M36 220 L36 520 A176 90 0 0 0 388 520 L388 220 Z" fill={`url(#${leftBodyId})`} />
          <path d="M74 250 L146 250 L146 530 L74 530 Z" fill="#FFFFFF" opacity="0.15" />
          <ellipse cx="212" cy="220" rx="176" ry="126" fill={`url(#${leftCapId})`} />
          <ellipse cx="212" cy="220" rx="175" ry="125" stroke={`url(#${leftRimId})`} strokeWidth="2.5" />
        </g>
      </svg>

      {/* Right 3D Glossy Periwinkle Cylinder */}
      <svg
        viewBox="0 0 460 560"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute -right-36 sm:-right-20 md:-right-10 top-[210px] sm:top-[200px] w-[240px] sm:w-[320px] lg:w-[400px] h-auto opacity-90 select-none"
        style={{
          maskImage: 'linear-gradient(to bottom, black 42%, rgba(0,0,0,0.45) 72%, transparent 94%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 42%, rgba(0,0,0,0.45) 72%, transparent 94%)',
        }}
      >
        <defs>
          <linearGradient id={rightBodyId} x1="240" y1="150" x2="240" y2="520" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#5D7FF8" />
            <stop offset="50%" stopColor="#779BFF" stopOpacity="0.9" />
            <stop offset="85%" stopColor="#B8CFFF" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#F5F8FF" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={rightCapId} x1="80" y1="60" x2="320" y2="250" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#DCEAFF" />
            <stop offset="48%" stopColor="#99BFFF" />
            <stop offset="100%" stopColor="#6588F8" />
          </linearGradient>
          <linearGradient id={rightRimId} x1="90" y1="80" x2="310" y2="240" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
            <stop offset="65%" stopColor="#3552DC" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#BFD7FF" stopOpacity="0.72" />
          </linearGradient>
        </defs>
        <g transform="rotate(26 240 240)">
          <path d="M84 150 L84 460 A156 80 0 0 0 396 460 L396 150 Z" fill={`url(#${rightBodyId})`} />
          <ellipse cx="240" cy="150" rx="156" ry="96" fill={`url(#${rightCapId})`} />
          <ellipse cx="240" cy="150" rx="155" ry="95" stroke={`url(#${rightRimId})`} strokeWidth="2.2" />
        </g>
      </svg>
    </div>
  );
}
