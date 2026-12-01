import { createFileRoute } from "@tanstack/react-router";
import { ShopComingSoon } from "./-boutique-page";

export const Route = createFileRoute("/boutique")({
  head: () => ({ meta: [
    { title: "Boutique — ZENKAI" }, { name: "description", content: "La Boutique Zenkai ouvrira prochainement." },
    { property: "og:title", content: "Boutique — ZENKAI" }, { property: "og:description", content: "La Boutique Zenkai ouvrira prochainement." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }), component: ShopComingSoon,
});
