import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';
import { gameQuery } from '@/lib/game';
import { useBeta2Missions } from './use-beta2-missions';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), getSession: vi.fn() }));
vi.mock('@/integrations/supabase/client.beta2', () => ({ getBeta2Client: () => ({ rpc: mocks.rpc, auth: { getSession: mocks.getSession } }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(() => { throw new Error('Legacy RPC forbidden'); }) } }));

const mission = (id: string, daily: boolean, progress = 3) => ({ id, label: id, target: 3, progress, reward: 100, xp: 10, claimed: false, daily });
const player = () => ({ username: 'Joueur A', coins: 500, xp: 20, level: 1, bonus_boosters: 0, boosters_stored: 5, stock_updated_at: '2026-12-20T00:00:00Z', mission_started_at: '2026-12-20T00:00:00Z', mission_opened: 3, mission_recycled: 0, mission_claims: [], reward_packs: {}, cosmetics: {}, daily_missions: [mission('daily', true)], daily_login: { claimed: false } });

let client: QueryClient;
function Wrapper({ children }: { children: ReactNode }) {
  return createElement(QueryClientProvider, { client }, children);
}

beforeEach(() => {
  vi.stubEnv('MODE', 'beta2');
  vi.resetAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity, refetchOnWindowFocus: false } } });
  mocks.getSession.mockResolvedValue({ data: { session: { user: { id: 'player-a' }, access_token: 'token-a' } }, error: null });
  mocks.rpc.mockImplementation(async (name: string) => {
    if (name === 'game_state') return { data: player(), error: null };
    if (name === 'achievement_state') return { data: [mission('achievement', false)], error: null };
    throw new Error('Unexpected RPC: ' + name);
  });
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.unstubAllEnvs();
});

describe('Beta2 shared mission cache', () => {
  it('shares one game RPC and one achievement RPC across consumers', async () => {
    const { result } = renderHook(() => ({ game: useQuery(gameQuery('player-a')), header: useBeta2Missions('player-a', true, true), home: useBeta2Missions('player-a', true), missions: useBeta2Missions('player-a', true) }), { wrapper: Wrapper });
    await waitFor(() => {
      expect(result.current.game.data?.coins).toBe(500);
      expect(result.current.header.data?.ready).toBe(2);
      expect(result.current.home.data?.ready).toBe(2);
      expect(result.current.missions.data?.ready).toBe(2);
    });
    expect(result.current.header.data?.game).toBe(result.current.game.data);
    expect(result.current.home.data?.game).toBe(result.current.game.data);
    expect(result.current.missions.data?.game).toBe(result.current.game.data);
    expect(mocks.rpc.mock.calls.filter(call => call[0] === 'game_state')).toHaveLength(1);
    expect(mocks.rpc.mock.calls.filter(call => call[0] === 'achievement_state')).toHaveLength(1);
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
  });
});

it('refreshes all consumers after transaction invalidation', async () => {
  const { result } = renderHook(() => ({ game: useQuery(gameQuery('player-a')), header: useBeta2Missions('player-a', true), home: useBeta2Missions('player-a', true) }), { wrapper: Wrapper });
  await waitFor(() => expect(result.current.header.data?.ready).toBe(2));
  mocks.rpc.mockClear();
  mocks.rpc.mockImplementation(async (name: string) => {
    if (name === 'game_state') return { data: { ...player(), coins: 750, xp: 40, daily_missions: [{ ...mission('daily', true), claimed: true }], daily_login: { claimed: true } }, error: null };
    if (name === 'achievement_state') return { data: [{ ...mission('achievement', false), claimed: true }], error: null };
    throw new Error('Unexpected RPC: ' + name);
  });
  await act(async () => {
    await Promise.all([client.invalidateQueries({ queryKey: ['game', 'player-a'] }), client.invalidateQueries({ queryKey: ['beta2-missions', 'player-a'] })]);
  });
  await waitFor(() => {
    expect(result.current.game.data?.coins).toBe(750);
    expect(result.current.game.data?.xp).toBe(40);
    for (const state of [result.current.header, result.current.home]) {
      expect(state.data?.game.coins).toBe(750);
      expect(state.data?.game.xp).toBe(40);
      expect(state.data?.ready).toBe(0);
      expect(state.data?.login['claimed']).toBe(true);
      expect(state.data?.missions.every(m => m.claimed)).toBe(true);
    }
  });
  expect(mocks.rpc.mock.calls.filter(call => call[0] === 'game_state')).toHaveLength(1);
  expect(mocks.rpc.mock.calls.filter(call => call[0] === 'achievement_state')).toHaveLength(1);
  expect(mocks.rpc).toHaveBeenCalledTimes(2);
});

it('isolates player caches when switching accounts', async () => {
  const { result, rerender } = renderHook(({ userId }) => useBeta2Missions(userId, true), { wrapper: Wrapper, initialProps: { userId: 'player-a' } });
  await waitFor(() => expect(result.current.data?.game.coins).toBe(500));
  mocks.getSession.mockResolvedValue({ data: { session: { user: { id: 'player-b' }, access_token: 'token-b' } }, error: null });
  mocks.rpc.mockClear();
  mocks.rpc.mockImplementation(async (name: string) => {
    if (name === 'game_state') return { data: { ...player(), username: 'Joueur B', coins: 9000, xp: 80, daily_missions: [mission('daily-b', true, 0)] }, error: null };
    if (name === 'achievement_state') return { data: [mission('achievement-b', false, 0)], error: null };
    throw new Error('Unexpected RPC: ' + name);
  });
  rerender({ userId: 'player-b' });
  expect(result.current.data).toBeUndefined();
  await waitFor(() => {
    expect(result.current.data?.game.username).toBe('Joueur B');
    expect(result.current.data?.game.coins).toBe(9000);
    expect(result.current.data?.game.xp).toBe(80);
    expect(result.current.data?.ready).toBe(0);
    expect(result.current.data?.missions.map(m => m.id)).toEqual(['daily-b', 'achievement-b']);
  });
  expect(client.getQueryData(['game', 'player-a'])).toMatchObject({ username: 'Joueur A', coins: 500, xp: 20 });
  expect(client.getQueryData(['game', 'player-b'])).toMatchObject({ username: 'Joueur B', coins: 9000, xp: 80 });
  expect(mocks.rpc).toHaveBeenCalledTimes(2);
});

it('rejects mismatched session before any RPC', async () => {
  const { result } = renderHook(() => useBeta2Missions('player-b', true), { wrapper: Wrapper });
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(result.current.data).toBeUndefined();
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it('rejects duplicate mission identifiers', async () => {
  mocks.rpc.mockImplementation(async (name: string) => ({ data: name === 'game_state' ? player() : [mission('daily', false)], error: null }));
  const { result } = renderHook(() => useBeta2Missions('player-a', true), { wrapper: Wrapper });
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(result.current.data).toBeUndefined();
});

it('rejects malformed mission data', async () => {
  mocks.rpc.mockImplementation(async (name: string) => ({ data: name === 'game_state' ? player() : [mission('achievement', false, -1)], error: null }));
  const { result } = renderHook(() => useBeta2Missions('player-a', true), { wrapper: Wrapper });
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(result.current.data).toBeUndefined();
});

it('recovers after temporary server failure', async () => {
  mocks.rpc.mockResolvedValue({ data: null, error: new Error('Temporary server failure') });
  const { result } = renderHook(() => useBeta2Missions('player-a', true), { wrapper: Wrapper });
  await waitFor(() => {
    expect(result.current.isError).toBe(true);
    expect(client.getQueryState(['game', 'player-a'])?.status).toBe('error');
    expect(client.getQueryState(['beta2-missions', 'player-a'])?.status).toBe('error');
  });
  expect(result.current.data).toBeUndefined();
  mocks.rpc.mockClear();
  mocks.rpc.mockImplementation(async (name: string) => ({ data: name === 'game_state' ? player() : [mission('achievement', false)], error: null }));
  await act(async () => { await result.current.refetch(); });
  await waitFor(() => {
    expect(result.current.isError).toBe(false);
    expect(result.current.data?.game.coins).toBe(500);
    expect(result.current.data?.ready).toBe(2);
  });
  expect(mocks.rpc).toHaveBeenCalledTimes(2);
});

it('preserves polling frequencies without duplicate RPCs', async () => {
  vi.useFakeTimers();
  try {
    const { result } = renderHook(() => ({ game: useQuery({ ...gameQuery('player-a'), refetchInterval: 120000 }), header: useBeta2Missions('player-a', true, true), home: useBeta2Missions('player-a', true), missions: useBeta2Missions('player-a', true) }), { wrapper: Wrapper });
    await act(async () => { await vi.advanceTimersByTimeAsync(100); });
    expect(result.current.header.data?.ready).toBe(2);
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
    const count = (name: string) => mocks.rpc.mock.calls.filter(call => call[0] === name).length;
    await act(async () => { await vi.advanceTimersByTimeAsync(60000); });
    expect(count('game_state')).toBe(1);
    expect(count('achievement_state')).toBe(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(60000); });
    expect(count('game_state')).toBe(2);
    expect(count('achievement_state')).toBe(2);
    await act(async () => { await vi.advanceTimersByTimeAsync(120000); });
    expect(count('game_state')).toBe(3);
    expect(count('achievement_state')).toBe(3);
    expect(mocks.rpc).toHaveBeenCalledTimes(6);
  } finally {
    cleanup();
    client.clear();
    vi.useRealTimers();
  }
});
