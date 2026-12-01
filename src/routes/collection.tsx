import { createFileRoute } from "@tanstack/react-router";
import { CollectionPage } from "./-collection-page";

export const Route = createFileRoute("/collection")({
  head: () => ({
    meta: [
      { title: "Ma Collection — Zenkai" },
      { name: "description", content: "Tes classeurs de cartes anime par saga, avec ta progression." },
      { property: "og:title", content: "Ma Collection — Zenkai" },
      { property: "og:description", content: "Tes classeurs de cartes anime par saga, avec ta progression." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CollectionPage,
});
