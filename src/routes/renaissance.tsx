import { createFileRoute, redirect } from "@tanstack/react-router";
import { renaissancePreviewEnabled } from "@/lib/renaissance-preview";
import { RenaissancePage } from "./-renaissance-page";

export const Route = createFileRoute("/renaissance")({
  beforeLoad: () => {
    if (!renaissancePreviewEnabled) throw redirect({ to: "/", replace: true });
  },
  head: () => ({ meta: [
    { title: "Renaissance — ZENKAI" },
    { name: "description", content: "Découvre les cinq rangs d’Ascension et la collection Ascension Manga." },
  ] }),
  component: RenaissancePage,
});
