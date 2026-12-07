import { expect, it, vi } from "vitest";
import { MARKET_PAGE_SIZE } from "./market.beta2";
import { readLockedMarketCopyIds } from "./market-locked-copies";

it("exclut uniquement les exemplaires personnels en annonce active", async () => {
  const result = await readLockedMarketCopyIds(
    "player",
    async () => [
      {
        id: "1",
        copy_id: "active-copy",
        seller_id: "player",
        status: "active",
      },
      {
        id: "2",
        copy_id: "sold-copy",
        seller_id: "player",
        status: "sold",
      },
      {
        id: "3",
        copy_id: "cancelled-copy",
        seller_id: "player",
        status: "cancelled",
      },
      {
        id: "4",
        copy_id: "other-player-copy",
        seller_id: "other",
        status: "active",
      },
    ]
  );

  expect([...result]).toEqual(["active-copy"]);
});

it("recupere aussi les exemplaires des pages suivantes", async () => {
  const first = Array.from(
    { length: MARKET_PAGE_SIZE },
    (_, i) => ({
      id: String(i),
      copy_id: "old-" + i,
      seller_id: "player",
      status: "sold" as const,
    })
  );

  const readPage = vi.fn(async (page: number) =>
    page === 0 ? first : [{
      id: "next",
      copy_id: "locked",
      seller_id: "player",
      status: "active" as const,
    }]
  );

  const result = await readLockedMarketCopyIds(
    "player", readPage
  );

  expect([...result]).toEqual(["locked"]);
  expect(readPage).toHaveBeenCalledTimes(2);
});

it("signale un historique inaccessible", async () => {
  await expect(readLockedMarketCopyIds(
    "player",
    async () => { throw new Error("Indisponible"); }
  )).rejects.toThrow("Indisponible");
});

it("detecte une pagination instable", async () => {
  const rows = Array.from(
    { length: MARKET_PAGE_SIZE },
    (_, i) => ({
      id: String(i),
      copy_id: "copy-" + i,
      seller_id: "player",
      status: "active" as const,
    })
  );

  await expect(readLockedMarketCopyIds(
    "player", async () => rows
  )).rejects.toThrow("Historique du marche instable");
});
