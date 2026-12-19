import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render as testingRender,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { GameNotification } from "@/lib/notifications";

const mocks = vi.hoisted(() => ({
  read: vi.fn(),
  change: vi.fn(),
  respond: vi.fn(),
}));

vi.mock("@/lib/notifications.beta2", () => ({
  readBeta2Notifications: mocks.read,
  changeBeta2Notification: mocks.change,
  respondBeta2FriendRequest: mocks.respond,
}));

let client: QueryClient;
function render(ui: ReactElement) {
  return testingRender(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}
let NotificationBell:
  typeof import("./NotificationBell").NotificationBell;

const USER = "00000000-0000-4000-8000-000000000001";
const REQUEST = "00000000-0000-4000-8000-000000000002";

const pending: GameNotification = {
  id: "00000000-0000-4000-8000-000000000003",
  category: "social",
  message: "Akira souhaite t’ajouter à ses amis.",
  createdAt: Date.now(),
  read: false,
  destination: "/friends",
  friendshipId: REQUEST,
  friendshipStatus: "pending",
  requesterName: "Akira",
  requesterAvatarUrl: "https://example.invalid/avatar.webp",
};

const market: GameNotification = {
  id: "00000000-0000-4000-8000-000000000004",
  category: "marche",
  message: "Carte favorite disponible",
  createdAt: Date.now(),
  read: false,
  destination: "/market",
};

let rows: GameNotification[];

function processed(
  status: "accepted" | "unavailable",
): GameNotification {
  const item: GameNotification = {
    ...pending,
    read: true,
    friendshipStatus: status,
  };

  delete item.friendshipId;

  return item;
}

beforeAll(async () => {
  vi.stubEnv("MODE", "beta2");
  NotificationBell =
    (await import("./NotificationBell")).NotificationBell;
});

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  vi.resetAllMocks();

  rows = [{ ...pending }];

  mocks.read.mockImplementation(async () => rows);
  mocks.change.mockResolvedValue(undefined);

  mocks.respond.mockImplementation(
    async (_user: string, _request: string, accept: boolean) => {
      rows = [processed(accept ? "accepted" : "unavailable")];
    },
  );
});

afterEach(() => {
  cleanup();
});

afterAll(() => {
  vi.unstubAllEnvs();
});

async function openBell() {
  render(<NotificationBell scope={`account:${USER}`} />);

  fireEvent.click(screen.getByLabelText("Notifications"));

  await screen.findByText(pending.message);
}

describe("Notifications Beta 2 - demandes d'amis", () => {
  it("affiche la demande, le pseudo et les deux actions", async () => {
    await openBell();

    expect(screen.getByText("Akira")).toBeVisible();

    expect(screen.getByRole("button", {
      name: "Accepter",
    })).toBeVisible();

    expect(screen.getByRole("button", {
      name: "Refuser",
    })).toBeVisible();

    expect(screen.getByLabelText(
      "1 notification non lue",
    )).toHaveTextContent("1");
  });

  it("affiche le portrait du demandeur", async () => {
    await openBell();

    const images = document.querySelectorAll("img");

    expect(Array.from(images).some(image =>
      image.getAttribute("src") === pending.requesterAvatarUrl
    )).toBe(true);
  });

  it("accepte la demande et retire les boutons", async () => {
    await openBell();

    fireEvent.click(screen.getByRole("button", {
      name: "Accepter",
    }));

    await screen.findByText("Demande acceptée");

    expect(mocks.respond).toHaveBeenCalledWith(
      USER, REQUEST, true,
    );

    expect(screen.queryByRole("button", {
      name: "Refuser",
    })).not.toBeInTheDocument();

    expect(screen.queryByLabelText(
      "1 notification non lue",
    )).not.toBeInTheDocument();
  });

  it("refuse la demande sans accepter une amitie", async () => {
    await openBell();

    fireEvent.click(screen.getByRole("button", {
      name: "Refuser",
    }));

    await screen.findByText("Demande traitée ou annulée");

    expect(mocks.respond).toHaveBeenCalledWith(
      USER, REQUEST, false,
    );

    expect(screen.queryByRole("button", {
      name: "Accepter",
    })).not.toBeInTheDocument();
  });

  it("interdit une seconde action pendant le traitement", async () => {
    let finish!: () => void;

    mocks.respond.mockImplementationOnce(() =>
      new Promise<void>(resolve => {
        finish = resolve;
      })
    );

    await openBell();

    fireEvent.click(screen.getByRole("button", {
      name: "Accepter",
    }));

    const refuse = screen.getByRole("button", {
      name: "Refuser",
    });

    expect(refuse).toBeDisabled();

    fireEvent.click(refuse);

    expect(mocks.respond).toHaveBeenCalledTimes(1);

    rows = [processed("accepted")];

    await act(async () => {
      finish();
    });

    await screen.findByText("Demande acceptée");
  });

  it("actualise une demande traitee sur un autre appareil", async () => {
    await openBell();

    rows = [processed("accepted")];

    fireEvent(window, new Event("focus"));

    await screen.findByText("Demande acceptée");

    expect(screen.queryByRole("button", {
      name: "Refuser",
    })).not.toBeInTheDocument();

    expect(mocks.respond).not.toHaveBeenCalled();
  });

  it("actualise la cloche apres une action sur la page Amis", async () => {
    await openBell();

    rows = [processed("unavailable")];

    fireEvent(window, new Event(
      "zenkai:friendships-updated",
    ));

    await screen.findByText("Demande traitée ou annulée");

    expect(screen.queryByRole("button", {
      name: "Accepter",
    })).not.toBeInTheDocument();
  });

  it("affiche une erreur serveur sans simuler une acceptation", async () => {
    mocks.respond.mockImplementationOnce(async () => {
      rows = [processed("unavailable")];
      throw new Error("Cette demande n’est plus disponible.");
    });

    await openBell();

    fireEvent.click(screen.getByRole("button", {
      name: "Accepter",
    }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Cette demande n’est plus disponible.",
    );

    await screen.findByText("Demande traitée ou annulée");

    expect(screen.queryByText(
      "Demande acceptée",
    )).not.toBeInTheDocument();
  });

  it("conserve les notifications du marche", async () => {
    rows = [{ ...pending }, { ...market }];

    await openBell();

    expect(screen.getByText(market.message)).toBeVisible();

    expect(screen.getByLabelText(
      "2 notifications non lues",
    )).toHaveTextContent("2");
  });

  it("conserve une demande apres sa lecture", async () => {
    mocks.change.mockImplementation(async () => {
      rows = [{ ...pending, read: true }];
    });

    await openBell();

    fireEvent.click(screen.getByRole("button", {
      name: "Tout lire",
    }));

    await waitFor(() => {
      expect(screen.queryByLabelText(
        "1 notification non lue",
      )).not.toBeInTheDocument();
    });

    expect(screen.getByRole("button", {
      name: "Accepter",
    })).toBeVisible();

    expect(mocks.respond).not.toHaveBeenCalled();
  });

  it("utilise des boutons adaptes aux ecrans tactiles", async () => {
    await openBell();

    expect(screen.getByRole("button", {
      name: "Accepter",
    })).toHaveClass("min-h-11");

    expect(screen.getByRole("button", {
      name: "Refuser",
    })).toHaveClass("min-h-11");
  });
});


describe("Transparence des avatars", () => {
  function avatarImage() {
    return document.querySelector(
      'img[src="https://example.invalid/avatar.webp"]'
    );
  }

  it("ne superpose aucune initiale sous une image", async () => {
    await openBell();

    const image = avatarImage();

    expect(image).not.toBeNull();
    expect(image?.parentElement?.textContent?.trim()).toBe("");
  });

  it("affiche une initiale sans image disponible", async () => {
    const item = { ...pending };

    delete item.requesterAvatarUrl;

    rows = [item];

    await openBell();

    expect(avatarImage()).toBeNull();

    const name = screen.getByText("Akira");
    const avatar = name.previousElementSibling;

    expect(avatar?.textContent?.trim()).toBe("A");
    expect(avatar?.querySelector("img")).toBeNull();
  });

  it("remplace une image cassee par une initiale", async () => {
    await openBell();

    const image = avatarImage();

    if (!image) throw new Error("Avatar absent");

    const avatar = image.parentElement;

    fireEvent.error(image);

    expect(avatarImage()).toBeNull();
    expect(avatar?.textContent?.trim()).toBe("A");
  });

  it("affiche le nouvel avatar apres une erreur precedente", async () => {
    await openBell();

    const image = avatarImage();

    if (!image) throw new Error("Avatar absent");

    fireEvent.error(image);

    const newUrl = "https://example.invalid/new-avatar.webp";

    rows = [{
      ...pending,
      requesterAvatarUrl: newUrl,
    }];

    fireEvent(window, new Event("focus"));

    await waitFor(() => {
      const updated = document.querySelector(
        `img[src="${newUrl}"]`
      );

      expect(updated).not.toBeNull();
      expect(updated?.parentElement?.textContent?.trim()).toBe("");
    });
  });
});


describe("Notification navigation Beta 2", () => {
  const gift: GameNotification = {
    ...market, category: "social", message: "Cadeau Transcendance", destination: "/#recompenses",
  };
  it("marks a gift read before navigating from its message", async () => {
    rows = [gift];
    const navigate = vi.fn();
    let finish!: () => void;
    mocks.change.mockImplementationOnce(() => new Promise<void>(resolve => { finish = resolve; }));
    render(<NotificationBell scope={`account:${USER}`} onNavigate={navigate} />);
    fireEvent.click(screen.getByLabelText("Notifications"));
    fireEvent.click(await screen.findByText(gift.message));
    expect(mocks.change).toHaveBeenCalledWith(USER, "read", gift.id);
    expect(navigate).not.toHaveBeenCalled();
    rows = [{ ...gift, read: true }];
    await act(async () => { finish(); });
    expect(navigate).toHaveBeenCalledWith("/#recompenses");
    expect(screen.getByLabelText("Notifications").closest("details")).not.toHaveAttribute("open");
  });
  it("does not navigate on a failed read", async () => {
    rows = [gift];
    const navigate = vi.fn();
    mocks.change.mockRejectedValueOnce(new Error("Offline"));
    render(<NotificationBell scope={`account:${USER}`} onNavigate={navigate} />);
    fireEvent.click(screen.getByLabelText("Notifications"));
    fireEvent.click(await screen.findByText(gift.message));
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(navigate).not.toHaveBeenCalled();
  });
});

it("actualise les notifications a ouverture de la cloche", async () => {
  render(<NotificationBell scope={`account:${USER}`} />);
  await waitFor(() => expect(client.getQueryState(["beta2-notifications", USER])?.status).toBe("success"));
  expect(mocks.read).toHaveBeenCalledTimes(1);
  rows = [{ ...pending }, { ...market }];
  const element = screen.getByLabelText("Notifications").closest("details");
  if (!element) throw new Error("Cloche absente");
  element.open = true;
  fireEvent(element, new Event("toggle"));
  await screen.findByText(market.message);
  expect(mocks.read.mock.calls.length).toBeGreaterThan(1);
});

// Release the shared query cache after each test.
afterEach(() => { client?.clear(); });
