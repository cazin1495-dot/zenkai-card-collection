/**
 * Normalisation reservee a la recherche.
 * Ne modifie jamais les donnees officielles des cartes.
 */
export function searchKey(value: string): string {
  return value
    .replace(/['’‘ʼ`´]/g, "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("fr")
    .replace(/\s+/g, " ")
    .trim();
}

const SERIES_ALIASES = new Map<string, readonly string[]>([
  ["lattaque des titans", [
    "SNK",
    "AOT",
    "Attack on Titan",
    "Shingeki no Kyojin",
  ]],
  ["hells paradise", [
    "Jigokuraku",
  ]],
]);

export function seriesSearchKeys(series: string): string[] {
  const key = searchKey(series);

  return [
    key,
    ...(SERIES_ALIASES.get(key) ?? []).map(searchKey),
  ];
}
