// @vitest-environment jsdom

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import { RewardBoosters } from "./RewardBoosters";

describe("Inventaire des boosters Beta 2", () => {
  beforeEach(() => {
    vi.stubEnv("MODE", "beta2");
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  it.each([1, 4, 5, 9, 10, 25])(
    "respecte un stock de %s boosters",
    stock => {
      const onOpen = vi.fn();

      render(
        <RewardBoosters
          serverInventory={{ rare: stock }}
          onOpen={onOpen}
        />
      );

      for (const count of [1, 5, 10]) {
        const button = screen.getByRole("button", {
          name: `Ouvrir ×${count} Booster Rare`,
        });

        expect(button).toHaveProperty(
          "disabled",
          stock < count
        );

        fireEvent.click(button);
      }

      expect(onOpen.mock.calls).toEqual(
        [1, 5, 10]
          .filter(count => stock >= count)
          .map(count => ["rare", count])
      );
    }
  );

  it.each([
    ["classique", "Booster classique"],
    ["rare", "Booster Rare"],
    ["epique", "Booster Épique"],
    ["legendaire", "Booster Légendaire"],
    ["divin_1", "Booster Divin I"],
    ["divin_2", "Booster Divin II"],
    ["divin_3", "Booster Divin III"],
    ["divin_ultime", "Booster Divin Ultime"],
  ])(
    "transmet les quantites pour %s",
    (id, label) => {
      const onOpen = vi.fn();

      render(
        <RewardBoosters
          serverInventory={{ [id]: 20 }}
          onOpen={onOpen}
        />
      );

      for (const count of [1, 5, 10]) {
        fireEvent.click(
          screen.getByRole("button", {
            name: `Ouvrir ×${count} ${label}`,
          })
        );
      }

      expect(onOpen.mock.calls).toEqual([
        [id, 1],
        [id, 5],
        [id, 10],
      ]);
    }
  );

  it("actualise les boutons apres consommation", () => {
    const onOpen = vi.fn();

    const { rerender } = render(
      <RewardBoosters
        serverInventory={{ rare: 10 }}
        onOpen={onOpen}
      />
    );

    rerender(
      <RewardBoosters
        serverInventory={{ rare: 5 }}
        onOpen={onOpen}
      />
    );

    expect(screen.getByRole("button", {
      name: "Ouvrir ×10 Booster Rare",
    })).toHaveProperty("disabled", true);

    expect(screen.getByRole("button", {
      name: "Ouvrir ×5 Booster Rare",
    })).toHaveProperty("disabled", false);
  });

  it("bloque les ouvertures pendant une transaction", () => {
    const onOpen = vi.fn();

    render(
      <RewardBoosters
        disabled
        serverInventory={{ rare: 20 }}
        onOpen={onOpen}
      />
    );

    for (const button of screen.getAllByRole("button")) {
      expect(button).toHaveProperty("disabled", true);
      fireEvent.click(button);
    }

    expect(onOpen).not.toHaveBeenCalled();
  });

  it("conserve le Sceau Mythique individuel", () => {
    const onOpen = vi.fn();

    render(
      <RewardBoosters
        serverInventory={{ sceau_mythique: 20 }}
        onOpen={onOpen}
      />
    );

    expect(screen.getAllByRole("button")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", {
      name: "Activer le Sceau Mythique",
    }));

    expect(onOpen).toHaveBeenCalledExactlyOnceWith(
      "sceau_mythique", 1
    );
  });

  it.each([
    ["sceau_mythique", "Sceau Mythique"],
    ["sceau_transcendance", "Sceau Transcendance"],
  ])("affiche les cinq cartes garanties : %s", (id, label) => {
    const onOpen = vi.fn();

    render(
      <RewardBoosters
        serverInventory={{ [id]: 20 }}
        onOpen={onOpen}
      />
    );

    expect(screen.getByText(
      "5 cartes garanties · 0 Zen"
    )).toBeTruthy();

    expect(screen.getByText(
      "Commune · Peu commune · Rare · Épique"
    )).toBeTruthy();

    expect(screen.getAllByRole("button")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", {
      name: `Activer le ${label}`,
    }));

    expect(onOpen).toHaveBeenCalledExactlyOnceWith(id, 1);
  });

  it("affiche les deux sceaux simultanement", () => {
    render(
      <RewardBoosters
        serverInventory={{
          sceau_mythique: 1,
          sceau_transcendance: 1,
        }}
        onOpen={vi.fn()}
      />
    );

    expect(screen.getAllByRole("button")).toHaveLength(2);

    expect(screen.getByRole("button", {
      name: "Activer le Sceau Mythique",
    })).toBeTruthy();

    expect(screen.getByRole("button", {
      name: "Activer le Sceau Transcendance",
    })).toBeTruthy();
  });

  it("bloque les deux sceaux pendant une ouverture", () => {
    const onOpen = vi.fn();

    render(
      <RewardBoosters
        disabled
        serverInventory={{
          sceau_mythique: 1,
          sceau_transcendance: 1,
        }}
        onOpen={onOpen}
      />
    );

    for (const button of screen.getAllByRole("button")) {
      expect(button).toHaveProperty("disabled", true);
      fireEvent.click(button);
    }

    expect(onOpen).not.toHaveBeenCalled();
  });

  it("retire le sceau apres consommation du dernier exemplaire", () => {
    const onOpen = vi.fn();

    const { rerender } = render(
      <RewardBoosters
        serverInventory={{ sceau_transcendance: 1 }}
        onOpen={onOpen}
      />
    );

    rerender(
      <RewardBoosters
        serverInventory={{ sceau_transcendance: 0 }}
        onOpen={onOpen}
      />
    );

    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("affiche le premier visuel officiel et active un seul Sceau Secret", () => {
    const onOpen = vi.fn();
    const { rerender } = render(<RewardBoosters serverInventory={{ sceau_secret: 2 }} onOpen={onOpen} />);
    expect(screen.getByRole("img", { name: "Relique du Sceau Secret" }).getAttribute("src")).toBe("/seals/secret.webp");
    expect(screen.getByText("5 cartes garanties · 0 Zen")).toBeTruthy();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Activer le Sceau Secret" }));
    expect(onOpen).toHaveBeenCalledExactlyOnceWith("sceau_secret", 1);
    rerender(<RewardBoosters serverInventory={{ sceau_secret: 0 }} onOpen={onOpen} />);
    expect(screen.queryByRole("button", { name: "Activer le Sceau Secret" })).toBeNull();
  });

  it("bloque le Sceau Secret pendant une transaction", () => {
    const onOpen = vi.fn();
    render(<RewardBoosters disabled serverInventory={{ sceau_secret: 1 }} onOpen={onOpen} />);
    const button = screen.getByRole("button", { name: "Activer le Sceau Secret" });
    expect(button).toHaveProperty("disabled", true);
    fireEvent.click(button);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("masque les recompenses epuisees", () => {
    render(
      <RewardBoosters
        serverInventory={{ rare: 0 }}
        onOpen={vi.fn()}
      />
    );

    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("bloque les ouvertures si le serveur est indisponible", () => {
    render(
      <RewardBoosters
        serverError
        serverInventory={{ rare: 20 }}
        onOpen={vi.fn()}
      />
    );

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
});
