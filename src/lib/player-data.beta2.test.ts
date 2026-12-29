import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { readBeta2Collection, refreshBeta2CollectionAfterOpening } from './player-data.beta2';

const { from } = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('@/integrations/supabase/client.beta2', () => ({ getBeta2Client: () => ({ from }) }));

const userId = 'test-player';
const makeRows = (count: number) => Array.from({ length: count }, (_, i) => ({ id: String(i).padStart(8, '0'), card_id: 'same-card', obtained_at: '2026-12-19T12:00:00Z', transcended: i % 2 === 0, awaken_attempted: false }));

function mockPages(count: number, cap = 1000, failAt = -1) {
  const rows = makeRows(count);
  const cursors: string[] = [];
  let calls = 0;
  from.mockImplementation(() => {
    let cursor = '';
    const query = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn((size: number) => { expect(size).toBe(1000); return query; }),
      gt: vi.fn((column: string, value: string) => { expect(column).toBe('id'); cursor = value; return query; }),
      then: (resolve: (value: unknown) => void) => {
        cursors.push(cursor);
        const error = calls++ === failAt ? new Error('Supabase unavailable') : null;
        resolve({ data: error ? null : rows.filter(row => row.id > cursor).slice(0, cap), error });
      },
    };
    return query;
  });
  return { rows, cursors };
}

describe('Beta2 collection opening delta', () => {
  const key = ['collection', userId];
  beforeEach(() => from.mockReset());
  it('merges authoritative rows without duplicates or extending freshness', async () => {
    const client = new QueryClient();
    const rows = makeRows(3);
    const updatedAt = Date.now() - 1000;
    client.setQueryData(key, rows.slice(0, 2), { updatedAt });
    const query = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), in: vi.fn().mockResolvedValue({ data: rows.slice(1), error: null }) };
    from.mockReturnValue(query);
    await refreshBeta2CollectionAfterOpening(client, userId, [rows[1]!.id, rows[2]!.id], () => true);
    expect(query.eq).toHaveBeenCalledWith('user_id', userId);
    expect(query.in).toHaveBeenCalledWith('id', [rows[1]!.id, rows[2]!.id]);
    expect(client.getQueryData(key)).toEqual(rows);
    expect(client.getQueryState(key)?.dataUpdatedAt).toBe(updatedAt);
    client.clear();
  });
  it.each(['missing', 'error', 'stale', 'invalidated', 'changed', 'account'])('handles %s safely', async scenario => {
    const client = new QueryClient();
    const rows = makeRows(3);
    client.setQueryData(key, rows.slice(0, 1), { updatedAt: Date.now() - (scenario === 'stale' ? 61_000 : 1000) });
    if (scenario === 'invalidated') await client.invalidateQueries({ queryKey: key });
    let current = true;
    from.mockReturnValue({ select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), in: vi.fn().mockImplementation(async () => {
      if (scenario === 'changed') client.setQueryData(key, []);
      if (scenario === 'account') { current = false; client.clear(); }
      return { data: scenario === 'missing' ? [] : rows.slice(1), error: scenario === 'error' ? new Error('offline') : null };
    }) });
    await refreshBeta2CollectionAfterOpening(client, userId, rows.slice(1).map(row => row.id), () => current);
    if (scenario === 'account') expect(client.getQueryData(key)).toBeUndefined();
    else expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    if (scenario === 'stale' || scenario === 'invalidated') expect(from).not.toHaveBeenCalled();
    client.clear();
  });
});

describe('Beta2 collection pagination', () => {
  beforeEach(() => from.mockReset());
  it.each([[0, 1000, 1], [250, 1000, 2], [1000, 1000, 2], [2501, 1000, 4], [1251, 500, 4]])('loads %i copies with server cap %i in %i requests', async (count, cap, requests) => {
    const { rows, cursors } = mockPages(count, cap);
    expect(await readBeta2Collection(userId)).toEqual(rows);
    expect(from).toHaveBeenCalledTimes(requests);
    expect(from).toHaveBeenCalledWith('user_cards');
    expect(new Set(cursors).size).toBe(requests);
  });
  it('rejects a failed intermediate page instead of returning a partial collection', async () => {
    mockPages(2501, 1000, 1);
    await expect(readBeta2Collection(userId)).rejects.toThrow('Supabase unavailable');
    expect(from).toHaveBeenCalledTimes(2);
  });
});
