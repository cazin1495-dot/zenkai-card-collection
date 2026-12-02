import { useId } from "react";

export function DuoFrame() {
  const id = useId();

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="pointer-events-none absolute inset-0 z-30 size-full"
      viewBox="0 0 250 350"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={`${id}-metal`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e0ffe8" />
          <stop offset="15%" stopColor="#39ff74" />
          <stop offset="35%" stopColor="#06482a" />
          <stop offset="55%" stopColor="#10b981" />
          <stop offset="80%" stopColor="#032718" />
          <stop offset="100%" stopColor="#9bffc1" />
        </linearGradient>

        <linearGradient id={`${id}-prism`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#00ff88" />
          <stop offset="30%" stopColor="#d7ffec" />
          <stop offset="48%" stopColor="#c4b5fd" />
          <stop offset="65%" stopColor="#67e8f9" />
          <stop offset="85%" stopColor="#ecfccb" />
          <stop offset="100%" stopColor="#16a34a" />
        </linearGradient>
      </defs>

      <rect x="3" y="3" width="244" height="344" rx="13"
        fill="none" stroke="#22ff77" strokeWidth="5" opacity=".35" />

      <rect x="4" y="4" width="242" height="342" rx="12"
        fill="none" stroke={`url(#${id}-metal)`} strokeWidth="7" />

      <rect x="2" y="2" width="246" height="346" rx="14"
        fill="none" stroke="#baffcc" strokeWidth="1.2" />

      <path
        d="M22 13 H91 L125 35 L159 13 H228 L238 25 V325 L225 337 H155 L125 315 L95 337 H25 L12 325 V25 Z"
        fill="none" stroke="#062e1b" strokeWidth="7"
      />

      <path
        d="M22 13 H91 L125 35 L159 13 H228 L238 25 V325 L225 337 H155 L125 315 L95 337 H25 L12 325 V25 Z"
        fill="none" stroke="#d8c98b" strokeWidth="1.4"
      />

      <g fill={`url(#${id}-prism)`} stroke="#baffdb" strokeWidth=".7">
        <path d="M8 32 L32 8 H55 L26 19 Z" />
        <path d="M242 32 L218 8 H195 L224 19 Z" />
        <path d="M8 318 L32 342 H55 L26 331 Z" />
        <path d="M242 318 L218 342 H195 L224 331 Z" />
      </g>

      <g>
        <path d="M125 2 L161 17 L125 43 L89 17 Z"
          fill="#03291a" stroke="#4dff88" strokeWidth="2" />
        <path d="M125 7 L151 18 L125 36 L99 18 Z"
          fill="#064e2b" stroke="#b9ffd0" strokeWidth=".8" />
        <path d="M109 13 H141 L119 26 H135 L110 33 L126 19 H109 Z"
          fill="#d2ffe0" />
      </g>

      <g>
        <path d="M125 316 L143 331 L125 348 L107 331 Z"
          fill="#087b38" stroke="#83ffac" strokeWidth="1.8" />
        <path d="M125 316 L125 331 L107 331 Z" fill="#caffd8" />
        <path d="M125 331 L143 331 L125 348 Z" fill="#4ade80" />
        <path d="M125 316 L143 331 L125 331 Z" fill="#16a34a" />
      </g>
    </svg>
  );
}
