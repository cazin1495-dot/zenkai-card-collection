import { createFileRoute } from "@tanstack/react-router";
import { MissionsPage } from "./-eveil-page";

export const Route = createFileRoute("/eveil")({
  head: () => ({ meta: [
    { title: "Missions & Niveaux — ZENKAI" },
    { name: "description", content: "Réclame tes missions et succès, gagne des Zen locaux et progresse en XP." },
    { property: "og:title", content: "Missions & Niveaux — ZENKAI" },
    { property: "og:description", content: "Tes récompenses quotidiennes et les dix paliers de progression ZENKAI." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }), component: MissionsPage,
});
