import { z } from "zod";
import {
  readBeta2RecycleQuote,
  recycleBeta2Copies,
} from "./economy.beta2";

const amount = z.number().int().nonnegative()
  .max(Number.MAX_SAFE_INTEGER);

const rarity = z.enum([
  "commune", "non_commune", "rare", "epique",
  "legendaire", "mythique", "transcendance", "duo",
]);

const quoteSchema = z.object({
  subscription_tier: z.literal("free"),
  bonus_percent: z.literal(0),
  count: amount,
  base: amount,
  bonus: z.literal(0),
  total: amount,
  groups: z.array(z.object({
    rarity,
    count: amount,
    base: amount,
    bonus: z.literal(0),
    gain: amount,
    copies: z.array(z.object({
      copy_id: z.string().uuid(),
      card_id: z.string().min(1),
      base_value: amount,
    })),
  })),
});

export function parseBeta2RecycleQuote(value: unknown) {
  const quote = quoteSchema.parse(value);
  const ids = new Set<string>();
  const rarities = new Set<string>();
  let total = 0;

  for (const group of quote.groups) {
    if (
      rarities.has(group.rarity) ||
      group.count !== group.copies.length ||
      group.gain !== group.base ||
      group.base !== group.copies.reduce(
        (sum, copy) => sum + copy.base_value, 0
      )
    ) {
      throw new Error("Devis de recyclage incoherent.");
    }

    rarities.add(group.rarity);

    for (const copy of group.copies) {
      if (ids.has(copy.copy_id)) {
        throw new Error("Copie dupliquee dans le devis.");
      }

      ids.add(copy.copy_id);
    }

    total += group.gain;
  }

  if (
    !Number.isSafeInteger(total) ||
    ids.size !== quote.count ||
    total !== quote.total ||
    total !== quote.base
  ) {
    throw new Error("Total du recyclage incoherent.");
  }

  return quote;
}

export type Beta2RecycleQuote =
  ReturnType<typeof parseBeta2RecycleQuote>;

export async function getBeta2RecycleQuote() {
  return parseBeta2RecycleQuote(await readBeta2RecycleQuote());
}

export async function recycleBeta2Selection(
  quote: Beta2RecycleQuote,
  selectedIds: readonly string[],
) {
  const selected = new Set(selectedIds);

  if (!selected.size || selected.size !== selectedIds.length) {
    throw new Error("Selection invalide.");
  }

  const copies = quote.groups.flatMap(group => group.copies)
    .filter(copy => selected.has(copy.copy_id));

  if (copies.length !== selected.size) {
    throw new Error("Actualise le devis de recyclage.");
  }

  const total = copies.reduce(
    (sum, copy) => sum + copy.base_value, 0
  );

  if (!Number.isSafeInteger(total)) {
    throw new Error("Gain de recyclage invalide.");
  }

  return recycleBeta2Copies({
    _copy_ids: copies.map(copy => copy.copy_id),
    _expected_total: total,
  });
}
