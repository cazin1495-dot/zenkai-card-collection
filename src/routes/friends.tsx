import { createFileRoute } from "@tanstack/react-router";
import { FriendsPage } from "./-friends-page";

export const Route = createFileRoute("/friends")({
  head: () => ({ meta: [
    { title: "Amis — ZENKAI" },
    { name: "description", content: "Ajoute des joueurs, accepte tes demandes d’amis et retrouve ta communauté ZENKAI." },
    { property: "og:title", content: "Amis — ZENKAI" },
    { property: "og:description", content: "Tes amis et demandes reçues ou envoyées sur ZENKAI." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: FriendsPage,
});
