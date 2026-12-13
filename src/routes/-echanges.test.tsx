import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { Route } from './echanges';

const fixtures = vi.hoisted(() => ({ offers: ['pending', 'accepted', 'cancelled', 'declined', 'expired'].map(status => ({ id: status, status, sender_id: 'friend', receiver_id: 'player', sender_username: status, receiver_username: 'Player', offered_cards: [], requested_cards: [], offered_coins: 100, requested_coins: 0 })) }));
vi.mock('@tanstack/react-router', () => ({ createFileRoute: () => (options: unknown) => options, Link: () => null }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}), useQuery: (options: { queryKey?: unknown[] }) => ({ data: options.queryKey?.[0] === 'trade-offers' ? fixtures.offers : [], refetch: vi.fn() }) }));
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ session: { user: { id: 'player' } } }) }));
vi.mock('@/lib/market-locked-copies', () => ({ useMarketLockedCopies: () => ({ isSuccess: true, data: new Set() }) }));
vi.mock('@/lib/market-quotes', () => ({ useMarketQuoteIndex: () => ({}) }));
vi.mock('@/lib/queries', () => ({ cardsQuery: { queryKey: ['cards'] } }));
vi.mock('@/lib/game', () => ({ gameQuery: () => ({ queryKey: ['game'] }) }));
vi.mock('@/lib/friendships', () => ({ friendshipsQuery: () => ({ queryKey: ['friends'] }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/lib/trades.beta2', () => ({ readBeta2TradeOffers: vi.fn(), readBeta2FriendCopies: vi.fn(), sendBeta2Trade: vi.fn(), acceptBeta2Trade: vi.fn(), cancelBeta2Trade: vi.fn() }));
vi.mock('@/lib/player-data.beta2', () => ({ readBeta2Collection: vi.fn() }));

it('affiche uniquement les propositions en attente', () => {
  const Page = (Route as unknown as { component: React.ComponentType }).component;
  render(<Page />);
  expect(screen.getByText('De pending')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Accepter' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Refuser' })).toBeInTheDocument();
  for (const status of ['accepted', 'cancelled', 'declined', 'expired']) {
    expect(screen.queryByText('De ' + status)).not.toBeInTheDocument();
  }
  expect(fixtures.offers).toHaveLength(5);
});
