import { useId } from "react";
import { characterProfileAura } from "@/lib/profile-character-auras";

// Decorative only: the caller remains responsible for unlock and saved equipment.
const AURAS = {
  aura_profil: { primary: "#a78bfa", secondary: "#7c3aed", light: "#ede9fe", tier: 1 },
  aura_cosmique: { primary: "#e879f9", secondary: "#8b5cf6", light: "#f5d0fe", tier: 2 },
  aura_astrale: { primary: "#818cf8", secondary: "#38bdf8", light: "#e0f2fe", tier: 3 },
  aura_divine: { primary: "#fbbf24", secondary: "#f97316", light: "#fff7cc", tier: 4 },
  aura_ultime: { primary: "#f472b6", secondary: "#22d3ee", light: "#fff5b5", tier: 5 },
} as const;

const STARS = [
  [0, 55], [31, 57], [65, 53], [99, 58], [127, 55], [160, 57],
  [190, 54], [220, 57], [250, 54], [280, 58], [309, 54], [339, 57],
] as const;

export function ProfileAvatarAura({ auraId }: { auraId: string }) {
  const uid = useId();
  const character = characterProfileAura(auraId);
  if (character) {
    return (
      <div aria-hidden="true" className={`profile-progression-aura profile-character-aura profile-aura-${auraId}`}>
        <picture className="profile-character-aura-art">
          <source media="(prefers-reduced-motion: reduce)" srcSet={character.staticAsset} />
          <img src={character.asset} alt="" draggable={false} decoding="async" />
        </picture>
      </div>
    );
  }
  if (!Object.prototype.hasOwnProperty.call(AURAS, auraId)) return null;
  const { primary, secondary, light, tier } = AURAS[auraId as keyof typeof AURAS];
  const ringId = `${uid}-ring`;
  const mistId = `${uid}-mist`;
  const stars = tier === 1 ? [] : STARS.slice(0, tier === 2 ? 8 : 12);

  return (
    <div aria-hidden="true" className={`profile-progression-aura profile-aura-${auraId}`}>
      <svg className="profile-aura-art" viewBox="0 0 124 124" fill="none" focusable="false">
        <defs>
          <linearGradient id={ringId} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor={light} />
            <stop offset=".28" stopColor={primary} />
            <stop offset=".58" stopColor={secondary} />
            <stop offset=".82" stopColor={tier === 5 ? "#a78bfa" : light} />
            <stop offset="1" stopColor={primary} />
          </linearGradient>
          <radialGradient id={mistId}>
            <stop offset="65%" stopColor={primary} stopOpacity="0" />
            <stop offset="76%" stopColor={primary} stopOpacity=".42" />
            <stop offset="84%" stopColor={secondary} stopOpacity=".35" />
            <stop offset="100%" stopColor={primary} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle className="profile-aura-mist" cx="62" cy="62" r="62" fill={`url(#${mistId})`} />
        <g className="profile-aura-rim">
          <circle cx="62" cy="62" r="49" stroke={primary} strokeWidth="5" opacity=".28" />
          <circle cx="62" cy="62" r="49" stroke={`url(#${ringId})`} strokeWidth={tier === 1 ? 2 : 2.5} />
          <circle cx="62" cy="62" r="50.8" stroke={light} strokeWidth=".6" opacity=".7" />
        </g>
        {tier > 1 && (
          <g className="profile-aura-orbit" data-aura-layer="orbit">
            <circle cx="62" cy="62" r="54" stroke={secondary} strokeWidth="1.7" strokeDasharray={tier === 2 ? "36 20 7 28" : "75 20 15 28"} opacity=".85" strokeLinecap="round" />
            {tier >= 3 && <circle cx="62" cy="62" r="56.5" stroke={light} strokeWidth=".9" strokeDasharray="24 65 9 44" opacity=".8" strokeLinecap="round" />}
          </g>
        )}
        {tier === 3 && (
          <g className="profile-aura-astral" data-aura-layer="astral">
            <path d="M 9 68 A 53 53 0 0 1 98 22 M 115 56 A 53 53 0 0 1 26 102" stroke={light} strokeWidth="2" strokeLinecap="round" />
            <path d="M 26 17 A 57 57 0 0 1 112 36 M 98 107 A 57 57 0 0 1 12 88" stroke={secondary} strokeWidth="1.2" strokeLinecap="round" />
          </g>
        )}
        {tier === 4 && (
          <g className="profile-aura-rays" data-aura-layer="rays" strokeLinecap="round">
            {Array.from({ length: 12 }, (_, i) => (
              <path key={i} transform={`rotate(${i * 30} 62 62)`}
                d={i % 2 === 0 ? "M 62 10 L 62 3" : "M 62 10 L 62 6"}
                stroke={i % 2 === 0 ? light : primary} strokeWidth={i % 2 === 0 ? 1.8 : 1} />
            ))}
          </g>
        )}
        {tier === 5 && (
          <g className="profile-aura-lightning" data-aura-layer="lightning" strokeLinecap="round" strokeLinejoin="round">
            {[0, 90, 180, 270].map((angle, i) => (
              <path key={angle} transform={`rotate(${angle} 62 62)`}
                d="M 50 11 L 55 5 L 62 10 L 69 2 L 74 9 L 81 8"
                stroke={i % 2 === 0 ? light : secondary} strokeWidth="1.8" />
            ))}
          </g>
        )}
        {stars.length > 0 && (
          <g className="profile-aura-stars" data-aura-layer="stars">
            {stars.map(([angle, radius], i) => (
              <g key={angle} transform={`rotate(${angle} 62 62)`}>
                {i % 3 === 0 ? (
                  <path d={`M 62 ${62-radius-2.5} L 62.8 ${62-radius-.8} L 64.5 ${62-radius} L 62.8 ${62-radius+.8} L 62 ${62-radius+2.5} L 61.2 ${62-radius+.8} L 59.5 ${62-radius} L 61.2 ${62-radius-.8} Z`} fill={light} />
                ) : <circle cx="62" cy={62-radius} r={i % 2 === 0 ? 1.1 : .7} fill={i % 2 === 0 ? light : primary} />}
              </g>
            ))}
          </g>
        )}
      </svg>
    </div>
  );
}
