import { createFileRoute } from "@tanstack/react-router";
import { cardsQuery } from "@/lib/queries";
import { BoostersPage } from "./-index-page";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Boosters — Zenkai" },
      { name: "description", content: "Ouvre des boosters de 5 cartes anime : Shonen, Seinen, Shojo, Sport, Antagonistes et Protagonistes." },
      { property: "og:title", content: "Boosters — Zenkai" },
      { property: "og:description", content: "Ouvre des boosters de 5 cartes anime : Shonen, Seinen, Shojo, Sport, Antagonistes et Protagonistes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => { if (typeof window !== 'undefined') void context.queryClient.prefetchQuery(cardsQuery); },
  component: BoostersPage,
});
