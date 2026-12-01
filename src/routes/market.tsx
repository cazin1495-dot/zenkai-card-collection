import { createFileRoute } from "@tanstack/react-router";
import { MarketPage } from "./-market-page";

export const Route = createFileRoute("/market")({
  head: () => ({
    meta: [
      { title: "Marché — Zenkai" },
      { name: "description", content: "Achète et vends des cartes sur le marché local Zenkai." },
    ],
  }),
  component: MarketPage,
});
