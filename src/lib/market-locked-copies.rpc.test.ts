import { beforeEach, expect, it, vi } from 'vitest';
import { readMyLockedMarketCopyIds } from './market-locked-copies';

const mocks = vi.hoisted(() => ({ getSession: vi.fn(), rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client.beta2', () => ({ getBeta2Client: () => ({ auth: { getSession: mocks.getSession }, rpc: mocks.rpc }) }));
const first = '00000000-0000-4000-8000-000000000001';
const second = '00000000-0000-4000-8000-000000000002';

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getSession.mockResolvedValue({ data: { session: { user: { id: 'player' } } }, error: null });
});

it('reads active copy IDs in one RPC', async () => {
  mocks.rpc.mockResolvedValue({ data: [first, second, first], error: null });
  expect([...await readMyLockedMarketCopyIds('player')]).toEqual([first, second]);
  expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith('list_my_locked_market_copy_ids');
});
it('accepts an empty active market', async () => {
  mocks.rpc.mockResolvedValue({ data: [], error: null });
  expect((await readMyLockedMarketCopyIds('player')).size).toBe(0);
});
it('rejects a different session', async () => {
  await expect(readMyLockedMarketCopyIds('other')).rejects.toThrow('Session indisponible');
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it('rejects a missing session', async () => {
  mocks.getSession.mockResolvedValue({ data: { session: null }, error: null });
  await expect(readMyLockedMarketCopyIds('player')).rejects.toThrow('Session indisponible');
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it('propagates server errors', async () => {
  mocks.rpc.mockResolvedValue({ data: null, error: new Error('RPC unavailable') });
  await expect(readMyLockedMarketCopyIds('player')).rejects.toThrow('RPC unavailable');
});
it.each([null, ['invalid-id'], {}])('rejects malformed responses', async (data) => {
  mocks.rpc.mockResolvedValue({ data, error: null });
  await expect(readMyLockedMarketCopyIds('player')).rejects.toThrow();
});
