type Props = { staticEffects?: boolean; className?: string };

export function SukunaCard({ staticEffects = false, className = "" }: Props) {
  const style = { width: "100%", height: "100%", objectFit: "contain" as const };
  return staticEffects ? (
    <img className={className} style={style} src="/secrets/sukuna/card-static.png?v=84ac48f" alt="Carte Secrete" draggable={false} />
  ) : (
    <video className={className} style={style} src="/secrets/sukuna/card.mp4?v=84ac48f" poster="/secrets/sukuna/card-static.png?v=84ac48f" autoPlay muted loop playsInline aria-label="Carte Secrete animee" />
  );
}
