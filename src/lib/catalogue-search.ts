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

const SERIES_ALIASES = new Map<string, readonly string[]>();

for (const group of [
  ["L'Attaque des Titans", "Attaque des Titans", "SNK", "AOT", "Attack on Titan", "Shingeki no Kyojin"],
  ["Hell's Paradise", "Jigokuraku"],
  ["Kingdom Hearts", "KH"],
  ["Black Butler", "Kuroshitsuji"],
  ["Touken Ranbu", "Tōken Ranbu", "Touken Ranbu Online", "刀剣乱舞"],
  ["Professeur Layton", "Professor Layton", "Layton"],
]) {
  const keys = group.map(searchKey);
  for (const key of keys) SERIES_ALIASES.set(key, keys);
}

export function seriesSearchKeys(series: string): string[] {
  const key = searchKey(series);
  return [key, ...(SERIES_ALIASES.get(key) ?? []).filter(alias => alias !== key)];
}

export function createCatalogueSearch(query: string, series: Iterable<string>) {
  const term = searchKey(query);
  const exactSeries = !!term && (
    SERIES_ALIASES.has(term) ||
    Array.from(series).some(value => seriesSearchKeys(value).includes(term))
  );

  return (series: string, ...names: string[]): boolean => {
    if (!term) return true;
    const keys = seriesSearchKeys(series);
    if (exactSeries) return keys.includes(term);
    const wordStart = (key: string) =>
      key.startsWith(term) || key.includes(" " + term);

    return keys.some(wordStart) ||
      wordStart(searchKey(series.replace(/['’‘ʼ`´]/g, " "))) ||
      names.some(name => searchKey(name).includes(term));
  };
}
