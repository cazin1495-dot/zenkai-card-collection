import { useId } from "react";

type Props = {
  staticEffects?: boolean | undefined;
};

export function ChristmasFrame({ staticEffects }: Props) {
  const id = useId();

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-christmas-frame="2026"
      data-static={staticEffects ? "true" : "false"}
      className="zenkai-christmas-frame pointer-events-none absolute inset-0 z-30 size-full"
      viewBox="0 0 250 350"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={`${id}-metal`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff4c2" />
          <stop offset="12%" stopColor="#d4af37" />
          <stop offset="25%" stopColor="#b91c32" />
          <stop offset="38%" stopColor="#ef5261" />
          <stop offset="50%" stopColor="#087443" />
          <stop offset="65%" stopColor="#45c77c" />
          <stop offset="80%" stopColor="#a80f2d" />
          <stop offset="100%" stopColor="#ffe5a0" />
        </linearGradient>

        <linearGradient id={`${id}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff9db" />
          <stop offset="30%" stopColor="#e9c66c" />
          <stop offset="55%" stopColor="#a87820" />
          <stop offset="80%" stopColor="#f9de8d" />
          <stop offset="100%" stopColor="#fff5c4" />
        </linearGradient>

        <linearGradient id={`${id}-ruby`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#c82d44" />
          <stop offset="100%" stopColor="#630b1d" />
        </linearGradient>
      </defs>

      {/* Cadre metallique */}
      <rect
        x="4" y="4" width="242" height="342" rx="13"
        fill="none"
        stroke={`url(#${id}-metal)`}
        strokeWidth="8"
      />

      <rect
        x="2" y="2" width="246" height="346" rx="14"
        fill="none"
        stroke="#fff1bf"
        strokeWidth="1.3"
      />

      <rect
        x="9" y="9" width="232" height="332" rx="10"
        fill="none"
        stroke="#073b29"
        strokeWidth="3"
      />

      <rect
        x="11" y="11" width="228" height="328" rx="9"
        fill="none"
        stroke={`url(#${id}-gold)`}
        strokeWidth="1.5"
      />

      {/* Reflet dore anime */}
      <rect
        className="zenkai-christmas-gold-pulse"
        x="4" y="4" width="242" height="342" rx="13"
        fill="none"
        stroke="#ffe8a3"
        strokeWidth="2"
      />

      {/* Decorations de houx */}
      {([
        [15, 43, 0],
        [235, 43, 90],
        [240, 340, 180],
        [10, 340, 270],
      ] as const).map(([x, y, angle]) => (
        <g
          key={`${x}-${y}`}
          transform={`translate(${x} ${y}) rotate(${angle}) scale(${y > 300 ? .45 : .75})`}
        >
          <path
            d="M0 0 Q-18 -3 -12 -16 Q0 -17 0 0 Q4 -18 16 -12 Q17 1 0 0 Q16 4 10 16 Q-4 14 0 0"
            fill="#147346"
            stroke={`url(#${id}-gold)`}
            strokeWidth=".9"
          />

          <path
            d="M0 0 L-10 -12 M0 0 L12 -9 M0 0 L7 12"
            fill="none"
            stroke="#76dba0"
            strokeWidth=".8"
          />

          <circle cx="-4" cy="-1" r="3.6" fill="#b91c32" stroke="#fbc06d" strokeWidth=".6" />
          <circle cx="3" cy="-3" r="3.8" fill="#e63c50" stroke="#fbc06d" strokeWidth=".6" />
          <circle cx="1" cy="4" r="3.7" fill="#d5253d" stroke="#fbc06d" strokeWidth=".6" />
          <circle cx="2" cy="-4" r="1.2" fill="#fff1db" />
        </g>
      ))}

      {/* Neige : principalement sur les bords */}
      {Array.from({ length: 28 }, (_, i) => {
        const x = i % 2 === 0
          ? 14 + (i * 13) % 38
          : 198 + (i * 11) % 38;

        const y = 35 + (i * 31) % 276;
        const size = 1 + (i % 4) * .55;

        return (
          <circle
            key={`snow-${i}`}
            className="zenkai-christmas-snow"
            cx={x}
            cy={y}
            r={size}
            fill={i % 3 === 0 ? "#dff7ff" : "#ffffff"}
            style={{
              animationDuration: `${4 + (i % 7) * .65}s`,
              animationDelay: `${-i * .53}s`,
            }}
          />
        );
      })}

      {/* Flocons cristallins */}
      {([
        [27, 68, 6],
        [223, 115, 5],
        [31, 220, 5],
        [221, 267, 7],
      ] as const).map(([x, y, size], i) => (
        <g key={`flake-${i}`} transform={`translate(${x} ${y})`}>
          <g
            className="zenkai-christmas-twinkle"
            stroke="#e0f7ff"
            strokeWidth="1"
            strokeLinecap="round"
            style={{ animationDelay: `${-i * .8}s` }}
          >
            {[0, 60, 120].map(angle => (
              <path
                key={angle}
                transform={`rotate(${angle})`}
                d={`M${-size} 0 H${size} M${-size + 1} -2 L${-size + 3} 0 L${-size + 1} 2 M${size - 1} -2 L${size - 3} 0 L${size - 1} 2`}
                fill="none"
              />
            ))}
          </g>
        </g>
      ))}

      {/* Scintillements dores */}
      {Array.from({ length: 16 }, (_, i) => {
        const x = i % 2 === 0
          ? 8 + (i * 7) % 24
          : 218 + (i * 11) % 24;

        const y = 35 + (i * 37) % 280;

        return (
          <g key={`gold-${i}`} transform={`translate(${x} ${y})`}>
            <path
              className="zenkai-christmas-twinkle"
              d="M0 -4 Q1 -1 4 0 Q1 1 0 4 Q-1 1 -4 0 Q-1 -1 0 -4Z"
              fill="#fff0b0"
              style={{
                animationDuration: `${2.4 + (i % 5) * .4}s`,
                animationDelay: `${-i * .41}s`,
              }}
            />
          </g>
        );
      })}

      {/* Badge exclusif de Noel */}
      <g>
        <path
          d="M113 9 H229 L235 18 L229 27 H113 L107 18 Z"
          fill={`url(#${id}-ruby)`}
          stroke={`url(#${id}-gold)`}
          strokeWidth="1.7"
        />

        <text
          x="171"
          y="21"
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="800"
          letterSpacing="1"
          fill="#fff1c4"
        >
          NOËL 2026
        </text>
      </g>
    </svg>
  );
}
