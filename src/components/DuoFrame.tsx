import { useId } from "react";

export function DuoFrame({ innerGlow = false }: { innerGlow?: boolean }) {
  const id = useId();

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="pointer-events-none absolute inset-0 z-30 size-full"
      data-duo-frame="true"
      width="100%"
      height="100%"
      viewBox="0 0 250 350"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={`${id}-metal`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#dff8ff" />
          <stop offset="15%" stopColor="#4de3ff" />
          <stop offset="35%" stopColor="#2a2163" />
          <stop offset="55%" stopColor="#ff4fd8" />
          <stop offset="80%" stopColor="#3b1457" />
          <stop offset="100%" stopColor="#ffe6fb" />
        </linearGradient>

        <linearGradient id={`${id}-prism`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#67e8f9" />
          <stop offset="30%" stopColor="#dbeafe" />
          <stop offset="48%" stopColor="#c084fc" />
          <stop offset="65%" stopColor="#f472b6" />
          <stop offset="85%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#7dd3fc" />
        </linearGradient>
        <linearGradient id={id + "-inner-energy"} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="250" y2="0">
          <stop offset="0%" stopColor="#00bcff" />
          <stop offset="48%" stopColor="#326cff" />
          <stop offset="52%" stopColor="#ad36ff" />
          <stop offset="100%" stopColor="#ff16b7" />
        </linearGradient>
        <filter id={id + "-inner-blur"} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3.5" />
        </filter>
      </defs>

      <rect x="3" y="3" width="244" height="344" rx="13"
        fill="none" stroke="#7dd3fc" strokeWidth="5" opacity=".35" />

      <rect x="4" y="4" width="242" height="342" rx="12"
        fill="none" stroke={`url(#${id}-metal)`} strokeWidth="7" />

      <rect x="2" y="2" width="246" height="346" rx="14"
        fill="none" stroke="#f5d0fe" strokeWidth="1.2" />

      <path
        d="M22 13 H91 L125 35 L159 13 H228 L238 25 V325 L225 337 H155 L125 315 L95 337 H25 L12 325 V25 Z"
        fill="none" stroke="#2a1747" strokeWidth="7"
      />

      <path
        d="M22 13 H91 L125 35 L159 13 H228 L238 25 V325 L225 337 H155 L125 315 L95 337 H25 L12 325 V25 Z"
        fill="none" stroke="#f9e2ff" strokeWidth="1.4"
      />

      {innerGlow && (
        <g fill="none" stroke={"url(#" + id + "-inner-energy)"} strokeLinejoin="round" strokeLinecap="round">
          <path d="M22 13 H91 L125 35 L159 13 H228 L238 25 V325 L225 337 H155 L125 315 L95 337 H25 L12 325 V25 Z" strokeWidth="14" filter={"url(#" + id + "-inner-blur)"} className="duo-inner-energy-halo" />
          <path d="M22 13 H91 L125 35 L159 13 H228 L238 25 V325 L225 337 H155 L125 315 L95 337 H25 L12 325 V25 Z" strokeWidth="3" className="duo-inner-energy-line" />
          <path d="M22 13 H91 L125 35 L159 13 H228 L238 25 V325 L225 337 H155 L125 315 L95 337 H25 L12 325 V25 Z" strokeWidth="4" strokeDasharray="24 62" className="duo-inner-energy-flow" />
        </g>
      )}

      <g fill={`url(#${id}-prism)`} stroke="#f5d0fe" strokeWidth=".7">
        <path d="M8 32 L32 8 H55 L26 19 Z" />
        <path d="M242 32 L218 8 H195 L224 19 Z" />
        <path d="M8 318 L32 342 H55 L26 331 Z" />
        <path d="M242 318 L218 342 H195 L224 331 Z" />
      </g>

      <g>
        <path d="M125 2 L161 17 L125 43 L89 17 Z"
          fill="#1e1b4b" stroke="#7dd3fc" strokeWidth="2" />
        <path d="M125 7 L151 18 L125 36 L99 18 Z"
          fill="#312e81" stroke="#f5d0fe" strokeWidth=".8" />
        <path d="M109 13 H141 L119 26 H135 L110 33 L126 19 H109 Z"
          fill="#fff7cc" />
      </g>

      <g>
        <path d="M125 316 L143 331 L125 348 L107 331 Z"
          fill="#7c3aed" stroke="#f9a8d4" strokeWidth="1.8" />
        <path d="M125 316 L125 331 L107 331 Z" fill="#fde68a" />
        <path d="M125 331 L143 331 L125 348 Z" fill="#f472b6" />
        <path d="M125 316 L143 331 L125 331 Z" fill="#38bdf8" />
      </g>
    </svg>
  );
}
