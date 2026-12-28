
import { useEffect, useRef, useState } from "react";
import { Crown, Flame, Layers, Coins, Package, Sparkles } from "lucide-react";

export type RenaissanceReceipt = {
  userId: string;
  rank: number;
  title: string;
  copies: number;
  zen: number;
  deferred: number;
  boosters: number;
};

const COLORS = ["#a855f7", "#818cf8", "#22d3ee", "#f472b6", "#fbbf24"];
const ROMANS = ["I", "II", "III", "IV", "V"];
const fmt = (n: number) => n.toLocaleString("fr-FR");

export function RenaissanceCinematic({
  receipt,
  onClose,
}: {
  receipt: RenaissanceReceipt;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const color = COLORS[receipt.rank - 1] ?? COLORS[0]!;
  const roman = ROMANS[receipt.rank - 1];

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (reduced) {
      setPhase(3);
      return () => { if (element?.open) element.close(); };
    }

    const timers = [
      window.setTimeout(() => setPhase(current => Math.max(current, 1)), 2000),
      window.setTimeout(() => setPhase(current => Math.max(current, 2)), 4000),
      window.setTimeout(() => setPhase(current => Math.max(current, 3)), 6000),
    ];

    return () => {
      timers.forEach(timer => window.clearTimeout(timer));
      if (element?.open) element.close();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label="Renaissance accomplie"
      onCancel={event => {
        event.preventDefault();
        setPhase(3);
      }}
      className="fixed inset-0 m-0 h-[100dvh] max-h-none w-screen max-w-none overflow-y-auto border-0 bg-[#080510] p-0 text-white"
    >
      <style>{`
        @keyframes zk-orbit {
          to { transform: rotate(360deg); }
        }
        @keyframes zk-particle {
          0% { opacity: 0; transform: translateY(60px) scale(.3); }
          40% { opacity: .9; }
          100% { opacity: 0; transform: translateY(-160px) scale(1.4); }
        }
        @keyframes zk-reveal {
          from { opacity: 0; transform: scale(.75); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes zk-pulse {
          0%, 100% { opacity: .45; transform: scale(.9); }
          50% { opacity: .9; transform: scale(1.1); }
        }
        @keyframes zk-sacrifice {
          0% { opacity: 1; transform: translateY(0) scale(1); }
          100% { opacity: 0; transform: translateY(-100px) scale(.2) rotate(25deg); }
        }
        @media (prefers-reduced-motion: reduce) {
          .zk-motion { animation: none !important; }
        }
      `}</style>

      <div
        className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden px-5 py-16 text-center"
        style={{
          background: `radial-gradient(ellipse at center, ${color}26, #080510 70%)`,
        }}
      >
        <div aria-hidden className="pointer-events-none absolute inset-0">
          {Array.from({ length: 48 }, (_, i) => (
            <span
              key={i}
              className="zk-motion absolute rounded-full"
              style={{
                left: `${(i * 37) % 100}%`,
                top: `${(i * 23) % 100}%`,
                width: 2 + i % 4,
                height: 2 + i % 4,
                background: color,
                boxShadow: `0 0 12px ${color}`,
                animation: `zk-particle ${2 + i % 4}s ${(i % 9) * .2}s infinite`,
              }}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => setPhase(3)}
          className="absolute right-5 top-5 z-20 rounded-full border border-white/20 px-4 py-2 text-xs text-white/70 hover:bg-white/10"
        >
          Passer l'animation
        </button>

        <div
          className="relative z-10 mb-8 grid size-40 place-items-center sm:size-56"
          style={{ color }}
        >
          <div
            aria-hidden
            className="zk-motion absolute inset-0 rounded-full border"
            style={{
              borderColor: color,
              boxShadow: `0 0 70px ${color}66`,
              animation: "zk-pulse 2s infinite",
            }}
          />
          <div
            aria-hidden
            className="zk-motion absolute inset-3 rounded-3xl border border-current"
            style={{ animation: "zk-orbit 8s linear infinite" }}
          />

          {phase === 0 ? (
            <div className="zk-motion flex gap-2"
              style={{ animation: "zk-sacrifice 2s forwards" }}>
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i}
                  className="grid h-20 w-12 place-items-center rounded-lg border border-current bg-black/50">
                  <Layers className="size-6" />
                </div>
              ))}
            </div>
          ) : phase === 1 ? (
            <Flame className="zk-motion size-24"
              style={{
                filter: `drop-shadow(0 0 25px ${color})`,
                animation: "zk-pulse 1s infinite",
              }}
            />
          ) : (
            <div className="zk-motion"
              style={{ animation: "zk-reveal 1s both" }}>
              <Crown className="mx-auto size-16 sm:size-20"
                style={{ filter: `drop-shadow(0 0 20px ${color})` }}
              />
              <p className="mt-2 text-5xl font-black">{roman}</p>
            </div>
          )}
        </div>

        <div key={phase} className="zk-motion relative z-10 w-full max-w-xl"
          style={{ animation: "zk-reveal .7s both" }}>
          <p className="mb-3 text-xs font-bold uppercase tracking-[.35em]"
            style={{ color }}>
            Zenkai · Ascension {roman}
          </p>

          <h2 className="font-display text-3xl font-black uppercase sm:text-5xl">
            {[
              "Le sacrifice",
              "Une nouvelle puissance",
              "Renaissance accomplie",
              "Renaissance accomplie",
            ][phase]}
          </h2>

          <p className="mt-4 text-sm text-violet-200 sm:text-base">
            {phase === 0
              ? `${fmt(receipt.copies)} cartes sacrifiées`
              : phase === 1
                ? "La fin d'une collection. Le début d'une légende."
                : receipt.title}
          </p>

          {phase === 3 && (
            <>
              <div className="mt-7 grid grid-cols-2 gap-3">
                {[
                  { icon: Coins, label: "Zen crédités", value: fmt(receipt.zen) },
                  { icon: Package, label: "Boosters bonus", value: fmt(receipt.boosters) },
                  { icon: Layers, label: "Cartes sacrifiées", value: fmt(receipt.copies) },
                  { icon: Sparkles, label: "Nouveau niveau", value: "1" },
                ].map(item => (
                  <div key={item.label}
                    className="rounded-2xl border border-white/15 bg-white/5 p-4">
                    <item.icon className="mx-auto mb-2 size-6" style={{ color }} />
                    <p className="text-xl font-black sm:text-2xl">{item.value}</p>
                    <p className="mt-1 text-xs text-white/60">{item.label}</p>
                  </div>
                ))}
              </div>

              {receipt.deferred > 0 && (
                <p className="mt-3 text-sm text-amber-300">
                  {fmt(receipt.deferred)} Zen différés
                </p>
              )}

              <button
                type="button"
                onClick={onClose}
                className="mt-7 w-full rounded-xl border border-white/30 bg-gradient-to-r from-violet-700 to-fuchsia-600 px-6 py-4 font-bold shadow-[0_0_30px_#a855f750] hover:brightness-125"
              >
                Commencer ma nouvelle ère
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
