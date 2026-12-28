import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { BoosterPreviewDialog } from "./BoosterPreviewDialog";
import { MANGA_METADATA } from "@/lib/manga-metadata";
import type { MangaCatalogue } from "@/lib/manga.beta2";
import type { PackId } from "@/lib/cards";
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ session: { user: { id: "player-test" } }, guest: false }) }));
vi.mock("@/lib/manga-preview", () => ({ mangaPreviewEnabled: true }));
const data: MangaCatalogue = { enabled: true, rank: 1, cards: [{ card: MANGA_METADATA[6]!, issued: 0, serial: null, packs: ["shonen"] }] };
function preview(rank = 1, pack: PackId = "shonen") { return render(<BoosterPreviewDialog cards={[]} pack={pack} packLabel="Test" open={true} onOpenChange={vi.fn()} ownedCardIds={new Set()} officialCatalogue mangaData={{...data, rank}}/>); }
describe("Integration du filtre Manga", () => {
it("affiche les Manga apres la Renaissance", () => { preview(); expect(screen.getByRole("button", {name:"Manga"})).toBeVisible(); expect(screen.getByText("Roronoa Zoro")).toBeVisible(); });
it("masque le filtre avant la Renaissance", () => { preview(0); expect(screen.queryByRole("button", {name:"Manga"})).toBeNull(); });
it("masque les Manga dans Duo", () => { preview(1,"duo"); expect(screen.queryByRole("button", {name:"Manga"})).toBeNull(); });
it("permet de selectionner le filtre Manga", () => { preview(); const button=screen.getByRole("button", {name:"Manga"}); fireEvent.click(button); expect(button).toHaveAttribute("aria-pressed","true"); expect(screen.getByText("Roronoa Zoro")).toBeVisible(); });
it("desactive les favoris en selectionnant Manga", () => { preview(); const favorites=screen.getByRole("button", {name:/favori/i}); fireEvent.click(favorites); expect(favorites).toHaveAttribute("aria-pressed","true"); fireEvent.click(screen.getByRole("button", {name:"Manga"})); expect(favorites).toHaveAttribute("aria-pressed","false"); expect(screen.getByText("Roronoa Zoro")).toBeVisible(); });
it("quitte le filtre Manga en activant les favoris", () => { preview(); const manga=screen.getByRole("button", {name:"Manga"}); fireEvent.click(manga); fireEvent.click(screen.getByRole("button", {name:/favori/i})); expect(manga).toHaveAttribute("aria-pressed","false"); expect(screen.queryByText("Roronoa Zoro")).toBeNull(); });
});
