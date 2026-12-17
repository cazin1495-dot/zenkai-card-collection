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
import { Wishlist } from "./Wishlist";
import { wishlistKey } from "@/lib/wishlist.beta2";
import type { Card } from "@/lib/cards";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  getSession: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@/integrations/supabase/client.beta2", () => ({
  getBeta2Client: () => ({
    rpc: mocks.rpc,
    auth: {
      getSession: mocks.getSession,
    },
  }),
}));

vi.mock("sonner", () => ({
  toast: {
    success: mocks.success,
    error: mocks.error,
  },
}));

vi.mock("@/components/AnimeCard", () => ({
  displayRarity: (card: Card) => card.rarity,
  resolveCardIllustration: (card: Card) => card.image_url,
}));

const USER = "11111111-1111-4111-8111-111111111111";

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

let stored: Set<string>;
let client: QueryClient | undefined;

function defaultRpc(
  name: string,
  args?: {
    _card_id: string;
    _wanted: boolean;
  }
) {
  if (name === "list_card_wishlist") {
    return {
      data: [...stored],
      error: null,
    };
  }

  if (name === "set_card_wishlist" && args) {
    if (args._wanted) {
      stored.add(args._card_id);
    } else {
      stored.delete(args._card_id);
    }

    return {
      data: args._wanted,
      error: null,
    };
  }

  throw new Error(`RPC inattendue : ${name}`);
}

beforeEach(() => {
  vi.resetAllMocks();

  stored = new Set();

  mocks.getSession.mockResolvedValue({
    data: {
      session: {
        user: { id: USER },
      },
    },
    error: null,
  });

  mocks.rpc.mockImplementation(defaultRpc);
});

afterEach(() => {
  cleanup();
  client?.clear();
  client = undefined;
});

function showWishlist() {
  client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={client}>
      <Wishlist
        userId={USER}
        catalog={catalog}
      />
    </QueryClientProvider>
  );
}

async function openAdding() {
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Ajouter une carte",
    })
  );
}

async function openList() {
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Voir ma liste",
    })
  );
}

function writeCalls() {
  return mocks.rpc.mock.calls.filter(
    call => call[0] === "set_card_wishlist"
  );
}

describe("Wishlist personnelle Beta 2", () => {
  it("charge une liste vide depuis Supabase", async () => {
    showWishlist();

    expect(
      await screen.findByText(
        "Aucune carte recherchée pour le moment."
      )
    ).toBeVisible();

    expect(mocks.rpc).toHaveBeenCalledWith(
      "list_card_wishlist"
    );

    expect(writeCalls()).toHaveLength(0);
  });

  it("charge les cartes deja enregistrees", async () => {
    stored.add(naruto.id);
    stored.add(duo.id);

    showWishlist();

    expect(
      await screen.findByRole("button", {
        name: "Retirer Naruto Uzumaki",
      })
    ).toBeVisible();

    expect(
      screen.getByRole("button", {
        name: "Retirer Naruto et Sasuke",
      })
    ).toBeVisible();

    expect(
      screen.queryByRole("button", {
        name: "Retirer Sasuke Uchiha",
      })
    ).toBeNull();
  });

  it("ajoute une carte et synchronise le cache", async () => {
    showWishlist();

    await openAdding();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Ajouter Naruto Uzumaki",
      })
    );

    await waitFor(() => {
      expect(stored.has(naruto.id)).toBe(true);

      expect(
        client?.getQueryData(wishlistKey(USER))
      ).toEqual([naruto.id]);

      expect(
        screen.getByRole("button", {
          name: "Voir ma liste",
        })
      ).toBeEnabled();
    });

    expect(writeCalls()).toEqual([
      [
        "set_card_wishlist",
        {
          _card_id: naruto.id,
          _wanted: true,
        },
      ],
    ]);

    expect(mocks.success).toHaveBeenCalledTimes(1);

    await openList();

    expect(
      screen.getByRole("button", {
        name: "Retirer Naruto Uzumaki",
      })
    ).toBeVisible();
  });

  it("retire une carte et synchronise le cache", async () => {
    stored.add(naruto.id);
    stored.add(sasuke.id);

    showWishlist();

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Retirer Naruto Uzumaki",
      })
    );

    await waitFor(() => {
      expect(stored.has(naruto.id)).toBe(false);

      expect(
        client?.getQueryData(wishlistKey(USER))
      ).toEqual([sasuke.id]);

      expect(
        screen.queryByRole("button", {
          name: "Retirer Naruto Uzumaki",
        })
      ).toBeNull();
    });

    expect(writeCalls()).toEqual([
      [
        "set_card_wishlist",
        {
          _card_id: naruto.id,
          _wanted: false,
        },
      ],
    ]);

    expect(
      screen.getByRole("button", {
        name: "Retirer Sasuke Uchiha",
      })
    ).toBeVisible();
  });

  it("retrouve une carte apres fermeture et reouverture", async () => {
    const first = showWishlist();

    await openAdding();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Ajouter Naruto et Sasuke",
      })
    );

    await waitFor(() => {
      expect(stored.has(duo.id)).toBe(true);

      expect(
        screen.getByRole("button", {
          name: "Voir ma liste",
        })
      ).toBeEnabled();
    });

    first.unmount();
    client?.clear();

    showWishlist();

    expect(
      await screen.findByRole("button", {
        name: "Retirer Naruto et Sasuke",
      })
    ).toBeVisible();

    expect(writeCalls()).toHaveLength(1);
  });

  it("exclut les cartes deja ajoutees", async () => {
    stored.add(naruto.id);

    showWishlist();

    await openAdding();

    expect(
      screen.queryByRole("button", {
        name: "Ajouter Naruto Uzumaki",
      })
    ).toBeNull();

    expect(
      screen.getByRole("button", {
        name: "Ajouter Sasuke Uchiha",
      })
    ).toBeVisible();
  });

  it("conserve la liste si un ajout echoue", async () => {
    stored.add(sasuke.id);

    mocks.rpc.mockImplementation(
      (name: string, args?: {
        _card_id: string;
        _wanted: boolean;
      }) => {
        if (name === "set_card_wishlist") {
          return {
            data: null,
            error: new Error("Write failed"),
          };
        }

        return defaultRpc(name, args);
      }
    );

    showWishlist();

    await openAdding();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Ajouter Naruto Uzumaki",
      })
    );

    await waitFor(() => {
      expect(mocks.error).toHaveBeenCalledTimes(1);

      expect(
        screen.getByRole("button", {
          name: "Ajouter Naruto Uzumaki",
        })
      ).toBeEnabled();
    });

    expect([...stored]).toEqual([sasuke.id]);

    expect(
      client?.getQueryData(wishlistKey(USER))
    ).toEqual([sasuke.id]);

    expect(mocks.success).not.toHaveBeenCalled();
  });

  it("conserve une carte si son retrait echoue", async () => {
    stored.add(naruto.id);

    mocks.rpc.mockImplementation(
      (name: string, args?: {
        _card_id: string;
        _wanted: boolean;
      }) => {
        if (name === "set_card_wishlist") {
          return {
            data: null,
            error: new Error("Write failed"),
          };
        }

        return defaultRpc(name, args);
      }
    );

    showWishlist();

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Retirer Naruto Uzumaki",
      })
    );

    await waitFor(() => {
      expect(mocks.error).toHaveBeenCalledTimes(1);

      expect(
        screen.getByRole("button", {
          name: "Retirer Naruto Uzumaki",
        })
      ).toBeEnabled();
    });

    expect(stored.has(naruto.id)).toBe(true);

    expect(mocks.success).not.toHaveBeenCalled();
  });

  it("masque les actions lorsque la lecture echoue", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: new Error("Read failed"),
    });

    showWishlist();

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent(
      "Ta liste d'envies est momentanément indisponible."
    );

    expect(
      screen.queryByRole("button", {
        name: "Ajouter une carte",
      })
    ).toBeNull();

    expect(writeCalls()).toHaveLength(0);
  });

  it("permet de relancer une lecture echouee", async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: null,
      error: new Error("Read failed"),
    });

    showWishlist();

    await screen.findByRole("alert");

    stored.add(naruto.id);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Réessayer",
      })
    );

    expect(
      await screen.findByRole("button", {
        name: "Retirer Naruto Uzumaki",
      })
    ).toBeVisible();

    expect(
      screen.queryByRole("alert")
    ).toBeNull();
  });

  it("bloque les modifications simultanees", async () => {
    let finishWrite: (() => void) | undefined;

    mocks.rpc.mockImplementation(
      (name: string, args?: {
        _card_id: string;
        _wanted: boolean;
      }) => {
        if (name === "set_card_wishlist") {
          return new Promise(resolve => {
            finishWrite = () => {
              resolve(defaultRpc(name, args));
            };
          });
        }

        return defaultRpc(name, args);
      }
    );

    showWishlist();

    await openAdding();

    const first = screen.getByRole("button", {
      name: "Ajouter Naruto Uzumaki",
    });

    const second = screen.getByRole("button", {
      name: "Ajouter Sasuke Uchiha",
    });

    fireEvent.click(first);

    await waitFor(() => {
      expect(finishWrite).toBeDefined();
      expect(first).toBeDisabled();
      expect(second).toBeDisabled();
    });

    expect(
      screen.getByRole("button", {
        name: "Voir ma liste",
      })
    ).toBeDisabled();

    expect(
      screen.getByRole("status")
    ).toHaveTextContent("Enregistrement...");

    fireEvent.click(first);
    fireEvent.click(second);

    expect(writeCalls()).toHaveLength(1);

    await act(async () => {
      finishWrite?.();
    });

    await waitFor(() => {
      expect(stored.has(naruto.id)).toBe(true);

      expect(
        screen.getByRole("button", {
          name: "Ajouter Sasuke Uchiha",
        })
      ).toBeEnabled();
    });

    expect(stored.has(sasuke.id)).toBe(false);
    expect(writeCalls()).toHaveLength(1);
  });
});