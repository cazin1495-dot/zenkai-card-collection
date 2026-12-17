import { afterEach, describe, expect, it, vi } from 'vitest';
import { narutoBorutoPending, narutoBorutoReleaseAt, narutoBorutoReleaseIds } from './catalogue-release.beta2';
import historicalCards from './static-catalogue/part-16';

const cards = historicalCards.filter(c => c.id !== 'al-8760');

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('Naruto Boruto release', () => {
  it('matches all 58 catalogue identifiers', () => {
    expect(narutoBorutoReleaseIds).toHaveLength(58);
    expect(new Set(narutoBorutoReleaseIds).size).toBe(58);
    expect([...narutoBorutoReleaseIds].sort()).toEqual(cards.map(c => c.id).sort());
  });
  it('does not activate before release', () => {
    vi.stubEnv('MODE', 'beta2');
    vi.useFakeTimers();
    vi.setSystemTime(narutoBorutoReleaseAt - 1);
    expect(narutoBorutoPending([])).toBe(false);
  });
  it('detects missing catalogue data', () => {
    vi.stubEnv('MODE', 'beta2');
    vi.useFakeTimers();
    vi.setSystemTime(narutoBorutoReleaseAt);
    expect(narutoBorutoPending(undefined)).toBe(true);
    expect(narutoBorutoPending([])).toBe(true);
  });
  it('detects every individually missing card', () => {
    vi.stubEnv('MODE', 'beta2');
    vi.useFakeTimers();
    vi.setSystemTime(narutoBorutoReleaseAt);
    for (const id of narutoBorutoReleaseIds) {
      expect(narutoBorutoPending(cards.filter(c => c.id !== id))).toBe(true);
    }
  });
  it('stops when all cards are present', () => {
    vi.stubEnv('MODE', 'beta2');
    vi.useFakeTimers();
    vi.setSystemTime(narutoBorutoReleaseAt);
    expect(narutoBorutoPending(cards)).toBe(false);
  });
  it('does not affect legacy mode', () => {
    vi.stubEnv('MODE', 'production');
    vi.useFakeTimers();
    vi.setSystemTime(narutoBorutoReleaseAt);
    expect(narutoBorutoPending([])).toBe(false);
  });
});
