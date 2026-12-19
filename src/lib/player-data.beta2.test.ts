import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readBeta2Collection } from './player-data.beta2';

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
