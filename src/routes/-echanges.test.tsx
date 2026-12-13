import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { expect, it, vi, afterEach } from 'vitest';
import { Route } from './echanges';

const fixtures = vi.hoisted(() => ({ search: {} as { friendId?: string }, friends: [] as { status: string; requester_id: string; addressee_id: string; addressee_username: string }[], offers: ['pending', 'accepted', 'cancelled', 'declined', 'expired'].map(status => ({ id: status, status, sender_id: 'friend', receiver_id: 'player', sender_username: status, receiver_username: 'Player', offered_cards: [], requested_cards: [], offered_coins: 100, requested_coins: 0 })) }));
vi.mock('@tanstack/react-router', () => ({ createFileRoute: () => (options: object) => ({ ...options, useSearch: () => fixtures.search }), Link: () => null }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}), useQuery: (options: { queryKey?: unknown[] }) => ({ data: options.queryKey?.[0] === 'trade-offers' ? fixtures.offers : options.queryKey?.[0] === 'friends' ? fixtures.friends : [], refetch: vi.fn() }) }));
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


afterEach(() => { cleanup(); fixtures.search = {}; fixtures.friends = []; });

function renderTrade(friendId?: string) {
  fixtures.search = friendId === undefined ? {} : { friendId };
  fixtures.friends = ['alice', 'bob'].map(id => ({ status: 'accepted', requester_id: 'player', addressee_id: id, addressee_username: id }));
  const Page = (Route as unknown as { component: React.ComponentType }).component;
  return render(<Page />);
}

it('preselectionne le destinataire demande depuis son profil', () => {
  renderTrade('bob');
  expect(screen.getByRole('combobox', { name: 'Destinataire' })).toHaveValue('bob');
});

it('ne selectionne pas un autre ami si le destinataire est indisponible', () => {
  renderTrade('unknown');
  expect(screen.getByRole('combobox', { name: 'Destinataire' })).toHaveValue('');
});

it('conserve la selection manuelle du destinataire', () => {
  renderTrade('bob');
  fireEvent.change(screen.getByRole('combobox', { name: 'Destinataire' }), { target: { value: 'alice' } });
  expect(screen.getByRole('combobox', { name: 'Destinataire' })).toHaveValue('alice');
});

it('conserve la selection par defaut sans destinataire demande', () => {
  renderTrade();
  expect(screen.getByRole('combobox', { name: 'Destinataire' })).toHaveValue('alice');
});
