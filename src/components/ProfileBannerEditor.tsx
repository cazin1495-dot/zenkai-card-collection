import type { CSSProperties } from "react";
import { Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  BANNER_PALETTE,
  DEFAULT_CUSTOM_BANNER,
  customBannerGradient,
  type CustomBanner,
} from "@/lib/profile-banner";

type Props = {
  value: CustomBanner;
  onChange: (value: CustomBanner) => void;
};

export function ProfileBannerEditor({
  value,
  onChange,
}: Props) {
  return (
    <section
      aria-label="Éditeur de bannière"
      className="space-y-4 rounded-2xl border border-violet-400/30 bg-violet-950/20 p-4"
    >
      <div>
        <h3 className="flex items-center gap-2 text-lg font-bold text-violet-200">
          <Palette className="size-5" />
          Éditeur de bannière
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Récompense exclusive du niveau 105.
        </p>
      </div>

      <div
        aria-label="Aperçu de la bannière personnalisée"
        className="profile-custom-banner relative flex min-h-28 items-center justify-center overflow-hidden rounded-xl border border-white/20"
        style={{
          "--profile-banner-gradient": customBannerGradient(value),
        } as CSSProperties}
      >
        <span
          aria-hidden="true"
          className={`profile-banner-pattern profile-banner-pattern-${value.pattern}`}
        />
        <strong className="relative z-10 text-lg tracking-widest text-white">
          ZENKAI
        </strong>
      </div>

      {(["primary", "secondary"] as const).map(field => (
        <fieldset key={field} className="space-y-2">
          <legend className="text-sm font-semibold">
            {field === "primary"
              ? "Couleur principale"
              : "Couleur secondaire"}
          </legend>

          <div className="flex flex-wrap gap-2">
            {BANNER_PALETTE.map(color => (
              <button
                key={color}
                type="button"
                aria-label={`${field === "primary" ? "Couleur principale" : "Couleur secondaire"} ${color}`}
                aria-pressed={value[field] === color}
                className={`size-9 rounded-full border-2 ${
                  value[field] === color
                    ? "border-white ring-2 ring-violet-400"
                    : "border-white/20"
                }`}
                style={{ backgroundColor: color }}
                onClick={() => onChange({
                  ...value,
                  [field]: color,
                })}
              />
            ))}
          </div>
        </fieldset>
      ))}

      <label className="block space-y-2 text-sm font-semibold">
        Direction du dégradé
        <select
          aria-label="Direction du dégradé"
          className="min-h-11 w-full rounded-md border border-input bg-background px-3"
          value={value.angle}
          onChange={event => {
            const angle = Number(event.target.value);

            if (
              angle === 90 ||
              angle === 135 ||
              angle === 180
            ) {
              onChange({ ...value, angle });
            }
          }}
        >
          <option value={90}>Horizontal</option>
          <option value={135}>Diagonal</option>
          <option value={180}>Vertical</option>
        </select>
      </label>

      <label className="block space-y-2 text-sm font-semibold">
        Motif décoratif
        <select
          aria-label="Motif décoratif"
          className="min-h-11 w-full rounded-md border border-input bg-background px-3"
          value={value.pattern}
          onChange={event => {
            const pattern = event.target.value;

            if (
              pattern === "none" ||
              pattern === "stars" ||
              pattern === "energy" ||
              pattern === "geometry"
            ) {
              onChange({ ...value, pattern });
            }
          }}
        >
          <option value="none">Aucun</option>
          <option value="stars">Étoiles</option>
          <option value="energy">Énergie</option>
          <option value="geometry">Géométrique</option>
        </select>
      </label>

      <Button
        type="button"
        variant="glass"
        className="w-full"
        onClick={() => onChange({
          ...DEFAULT_CUSTOM_BANNER,
        })}
      >
        Réinitialiser la bannière
      </Button>
    </section>
  );
}
