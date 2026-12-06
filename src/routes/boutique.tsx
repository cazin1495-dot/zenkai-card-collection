import { isChristmasShopEnabled } from "@/lib/christmas-availability";
import { createFileRoute } from "@tanstack/react-router";
import { Beta2Shop } from "@/components/Beta2Shop";
import { ShopComingSoon } from "./-boutique-page";
import { ChristmasShopPage } from "./-christmas-shop";

export const Route = createFileRoute("/boutique")({
  head: () => ({ meta: [
    { title: "Boutique — ZENKAI" }, { name: "description", content: "La Boutique Zenkai ouvrira prochainement." },
    { property: "og:title", content: "Boutique — ZENKAI" }, { property: "og:description", content: "La Boutique Zenkai ouvrira prochainement." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }), component: import.meta.env.MODE === "beta2" ? Beta2Shop : isChristmasShopEnabled() ? ChristmasShopPage : ShopComingSoon,
});
