export const narutoBorutoReleaseAt = Date.parse("2026-12-16T23:00:00Z");

export const narutoBorutoReleaseIds = [
  "al-126069",
  "al-7571",
  "al-22893",
  "al-23424",
  "al-197843",
  "al-269851",
  "al-165868",
  "al-3178",
  "al-56691",
  "al-20894",
  "al-23222",
  "al-23478",
  "al-16973",
  "al-23220",
  "al-15362",
  "al-23221",
  "al-23223",
  "al-809",
  "al-57871",
  "al-57873",
  "al-57877",
  "al-57879",
  "al-57875",
  "al-57881",
  "al-55293",
  "al-8497",
  "al-8495",
  "al-22923",
  "al-10791",
  "al-19253",
  "al-127027",
  "al-189948",
  "al-121445",
  "al-220447",
  "al-189949",
  "al-271653",
  "al-130421",
  "al-130415",
  "al-127028",
  "al-127029",
  "al-122209",
  "al-126154",
  "al-180513",
  "al-187172",
  "al-121442",
  "al-121441",
  "al-121443",
  "al-130423",
  "al-131422",
  "al-130417",
  "al-23420",
  "al-21590",
  "al-23186",
  "al-187173",
  "al-34365",
  "al-144709",
  "al-237843",
  "al-27517"
] as const;

export function catalogueReleaseRefreshMs(releaseAt: number): number {
  return Date.now() < releaseAt + 3_600_000 ? 15_000 : 900_000;
}

export function narutoBorutoPending(data: unknown): boolean {
  if (import.meta.env.MODE !== "beta2") return false;
  if (Date.now() < narutoBorutoReleaseAt) return false;
  if (!Array.isArray(data)) return true;
  const ids = new Set(data.map(card => card.id));
  return narutoBorutoReleaseIds.some(id => !ids.has(id));
}
