import { BeachShopPreview, BeachShopShell, BeachShopLinks } from "@/components/BeachShopPreview";

// Keep the historical export name for the legacy route, not its purchase UI.
export function ChristmasShopPage() {
  return (
    <BeachShopShell>
      <BeachShopPreview />
      <BeachShopLinks />
    </BeachShopShell>
  );
}
