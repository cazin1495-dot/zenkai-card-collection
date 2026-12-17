import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { FriendWishlist } from "./FriendWishlist";
import { friendWishlistKey } from "@/lib/wishlist.beta2";
import type { Card } from "@/lib/cards";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  getSession: vi.fn(),
}));

vi.mock("@/integrations/supabase/client.beta2", () => ({
  getBeta2Client: () => ({
    rpc: mocks.rpc,
    auth: {
      getSession: mocks.getSession,
    },
  }),
}));

vi.mock("@/components/AnimeCard", () => ({
  displayRarity: (card: Card) => card.rarity,
  resolveCardIllustration: (card: Card) => card.image_url,
}));

const USER = "11111111-1111-4111-8111-111111111111";
const FRIEND = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";

const naruto = {
  id: "test-naruto",
  name: "Naruto Uzumaki",
  series: "Naruto",
  rarity: "mythique",
  title: "",
  image_url: "https://example.invalid/naruto.webp",
} as Card;

const sasuke = {
  id: "test-sasuke",
  name: "Sasuke Uchiha",
  series: "Naruto",
  rarity: "legendaire",
  title: "",
  image_url: "https://example.invalid/sasuke.webp",
} as Card;

const duo = {
  id: "test-duo",
  name: "Naruto et Sasuke",
  series: "Naruto",
  rarity: "duo",
  title: "",
  image_url: "https://example.invalid/duo.webp",
} as Card;

const catalog = [naruto, sasuke, duo];

const denied = {
  data: null,
  error: {
    code: "42501",
    message: "Liste indisponible",
  },
};

let client: QueryClient | undefined;

beforeEach(() => {
  vi.resetAllMocks();

  mocks.getSession.mockResolvedValue({
    data: {
      session: {
        user: { id: USER },
      },
    },
    error: null,
  });

  mocks.rpc.mockImplementation(
    (name: string, args?: { _friend_id: string }) => {
      if (name !== "get_friend_wishlist") {
        throw new Error(`RPC inattendue : ${name}`);
      }

      if (args?._friend_id !== FRIEND) {
        return denied;
      }

      return {
        data: [naruto.id, duo.id],
        error: null,
      };
    }
  );
});

afterEach(() => {
  cleanup();
  client?.clear();
  client = undefined;
});

function showWishlist(
  viewerId = USER,
  friendId = FRIEND
) {
  const cache = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  client = cache;

  const view = render(
    <QueryClientProvider client={cache}>
      <FriendWishlist
        viewerId={viewerId}
        friendId={friendId}
        catalog={catalog}
      />
    </QueryClientProvider>
  );

  return {
    ...view,
    cache,
  };
}

describe("Wishlist des amis Beta 2", () => {
  it("affiche les cartes recherchees par un ami", async () => {
    showWishlist();

    expect(
      await screen.findByText("Naruto Uzumaki")
    ).toBeVisible();

    expect(
      screen.getByText("Naruto et Sasuke")
    ).toBeVisible();

    expect(
      screen.queryByText("Sasuke Uchiha")
    ).toBeNull();

    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith(
      "get_friend_wishlist",
      { _friend_id: FRIEND }
    );
  });

  it("affiche une liste vide sans erreur", async () => {
    mocks.rpc.mockResolvedValue({
      data: [],
      error: null,
    });

    showWishlist();

    expect(
      await screen.findByText(
        "Aucune carte recherchée pour le moment."
      )
    ).toBeVisible();

    expect(
      screen.queryByRole("alert")
    ).toBeNull();
  });

  it("interdit toute modification de la liste d'un ami", async () => {
    showWishlist();

    await screen.findByText("Naruto Uzumaki");

    expect(
      screen.queryByRole("button", {
        name: /ajouter|retirer|modifier|enregistrer/i,
      })
    ).toBeNull();

    expect(
      mocks.rpc.mock.calls.every(
        call => call[0] === "get_friend_wishlist"
      )
    ).toBe(true);
  });

  it("permet de rechercher une carte chez un ami", async () => {
    showWishlist();

    await screen.findByText("Naruto Uzumaki");

    fireEvent.change(
      screen.getByRole("textbox", {
        name: "Rechercher une carte",
      }),
      {
        target: {
          value: "Uzumaki",
        },
      }
    );

    expect(
      screen.getByText("Naruto Uzumaki")
    ).toBeVisible();

    expect(
      screen.queryByText("Naruto et Sasuke")
    ).toBeNull();

    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });

  it("permet de filtrer les cartes Duo", async () => {
    showWishlist();

    await screen.findByText("Naruto Uzumaki");

    fireEvent.change(
      screen.getByRole("combobox", {
        name: "Filtrer par rareté",
      }),
      {
        target: {
          value: "duo",
        },
      }
    );

    expect(
      screen.getByText("Naruto et Sasuke")
    ).toBeVisible();

    expect(
      screen.queryByText("Naruto Uzumaki")
    ).toBeNull();
  });

  it("masque la liste lorsque Supabase refuse son acces", async () => {
    mocks.rpc.mockResolvedValue(denied);

    showWishlist();

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent(
      "Cette liste d'envies est indisponible."
    );

    expect(
      screen.queryByText("Naruto Uzumaki")
    ).toBeNull();

    expect(
      screen.queryByRole("textbox")
    ).toBeNull();
  });

  it("masque les cartes deja chargees si les droits sont retires", async () => {
    const { cache } = showWishlist();

    expect(
      await screen.findByText("Naruto Uzumaki")
    ).toBeVisible();

    expect(
      cache.getQueryData(
        friendWishlistKey(USER, FRIEND)
      )
    ).toEqual([naruto.id, duo.id]);

    mocks.rpc.mockResolvedValue(denied);

    await act(async () => {
      await cache.invalidateQueries({
        queryKey: friendWishlistKey(USER, FRIEND),
        exact: true,
      });
    });

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent(
      "Cette liste d'envies est indisponible."
    );

    expect(
      screen.queryByText("Naruto Uzumaki")
    ).toBeNull();

    expect(
      screen.queryByText("Naruto et Sasuke")
    ).toBeNull();

    expect(
      screen.queryByRole("textbox")
    ).toBeNull();
  });

  it("actualise les cartes recherchees par un ami", async () => {
    const { cache } = showWishlist();

    await screen.findByText("Naruto Uzumaki");

    mocks.rpc.mockResolvedValue({
      data: [sasuke.id],
      error: null,
    });

    await act(async () => {
      await cache.invalidateQueries({
        queryKey: friendWishlistKey(USER, FRIEND),
        exact: true,
      });
    });

    expect(
      await screen.findByText("Sasuke Uchiha")
    ).toBeVisible();

    expect(
      screen.queryByText("Naruto Uzumaki")
    ).toBeNull();

    expect(
      screen.queryByText("Naruto et Sasuke")
    ).toBeNull();
  });

  it("permet de reessayer apres une erreur", async () => {
    mocks.rpc.mockResolvedValueOnce(denied);

    showWishlist();

    await screen.findByRole("alert");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Réessayer",
      })
    );

    expect(
      await screen.findByText("Naruto Uzumaki")
    ).toBeVisible();

    expect(
      screen.queryByRole("alert")
    ).toBeNull();
  });

  it("refuse une session appartenant a un autre joueur", async () => {
    mocks.getSession.mockResolvedValue({
      data: {
        session: {
          user: { id: OTHER },
        },
      },
      error: null,
    });

    showWishlist();

    expect(
      await screen.findByRole("alert")
    ).toBeVisible();

    expect(
      screen.queryByText("Naruto Uzumaki")
    ).toBeNull();

    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("ne transmet pas les cartes entre deux profils", async () => {
    const { cache, rerender } = showWishlist();

    await screen.findByText("Naruto Uzumaki");

    rerender(
      <QueryClientProvider client={cache}>
        <FriendWishlist
          viewerId={USER}
          friendId={OTHER}
          catalog={catalog}
        />
      </QueryClientProvider>
    );

    expect(
      screen.queryByText("Naruto Uzumaki")
    ).toBeNull();

    expect(
      screen.queryByText("Naruto et Sasuke")
    ).toBeNull();

    expect(
      await screen.findByRole("alert")
    ).toBeVisible();

    expect(mocks.rpc).toHaveBeenCalledWith(
      "get_friend_wishlist",
      { _friend_id: OTHER }
    );
  });

  it("supprime le cache apres fermeture de la liste", async () => {
    const { cache, unmount } = showWishlist();

    await screen.findByText("Naruto Uzumaki");

    const key = friendWishlistKey(USER, FRIEND);

    expect(
      cache.getQueryData(key)
    ).toEqual([naruto.id, duo.id]);

    unmount();

    await waitFor(() => {
      expect(
        cache.getQueryData(key)
      ).toBeUndefined();
    });
  });
});