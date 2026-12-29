import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { BoosterPack } from "./BoosterPack";
import { CARD_BACK_BY_PACK, PACK_ARTWORK, PACK_ARTWORK_BY_PACK } from "@/lib/cards";

describe("BoosterPack tearing animation", () => {
  it("accepts a horizontal pointer gesture or keyboard activation while opening", () => {
    const onTear = vi.fn();
    const { rerender } = render(<BoosterPack state="opening" onTear={onTear} />);
    const pack = screen.getByRole("button", { name: "Déchirer le booster" });
    fireEvent(pack, new MouseEvent("pointerdown", { bubbles: true, clientX: 100 }));
    fireEvent(pack, new MouseEvent("pointermove", { bubbles: true, clientX: 70 }));
    expect(onTear).not.toHaveBeenCalled();
    fireEvent(pack, new MouseEvent("pointermove", { bubbles: true, clientX: 40 }));
    fireEvent(pack, new MouseEvent("pointermove", { bubbles: true, clientX: 20 }));
    expect(onTear).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(pack, { key: "Enter" });
    expect(onTear).toHaveBeenCalledTimes(2);
    rerender(<BoosterPack state="tearing" onTear={onTear} />);
    expect(screen.queryByRole("button", { name: "Déchirer le booster" })).toBeNull();
  });

  it("tears on a tap without firing twice after a swipe", () => {
    const onTear = vi.fn();
    render(<BoosterPack state="opening" onTear={onTear} />);
    const pack = screen.getByRole("button", { name: "Déchirer le booster" });
    fireEvent.click(pack);
    expect(onTear).toHaveBeenCalledTimes(1);
    fireEvent(pack, new MouseEvent("pointerdown", { bubbles: true, clientX: 10 }));
    fireEvent(pack, new MouseEvent("pointermove", { bubbles: true, clientX: 90 }));
    fireEvent.click(pack);
    expect(onTear).toHaveBeenCalledTimes(2);
  });

  it("uses the original public booster image", () => {
    expect(PACK_ARTWORK).toBe("/image_c1811ac7.jpg");
  });

  it("uses a horizontal tear and reveals the card back behind the pack", () => {
    const { container } = render(<BoosterPack state="tearing" />);

    expect(container.querySelector(".pack-card-stack, .pack-stack-card")).toBeNull();
    const sleeve = container.querySelector<HTMLElement>(".pack-sleeve");
    const cap = container.querySelector<HTMLElement>(".pack-cap-peel");
    expect(sleeve?.style.clipPath).toMatch(/^polygon/);
    expect(cap?.style.clipPath).toMatch(/^polygon/);

    const sleeveEdge = sleeve!.style.clipPath
      .replace(/^polygon\(/, "")
      .replace(/\)$/, "")
      .split(", ")
      .slice(0, -2);

    const capEdge = cap!.style.clipPath
      .replace(/^polygon\(/, "")
      .replace(/\)$/, "")
      .split(", ")
      .slice(2)
      .reverse();

    expect(sleeveEdge.length).toBeGreaterThan(10);
    expect(sleeveEdge).toEqual(capEdge);
    expect(sleeveEdge).toContain("0% 15%");
    expect(sleeveEdge).toContain("100% 15%");
    const revealedCard = container.querySelector(".pack-first-card");
    const cardBack = container.querySelector(".pack-first-card img");
    expect(revealedCard).toHaveClass(
      "w-48",
      "h-[268px]",
      "overflow-hidden",
      "rounded-xl",
      "bg-transparent",
    );
    expect(cardBack).toHaveAttribute("src", "/image_39f4fe98.jpg");
    expect(cardBack).toHaveClass("h-full", "w-full", "object-cover", "scale-[1.12]");
    expect(container.querySelector(".pack-art-glint, .pack-god-ray, .pack-seam-ray, .pack-opening-shard")).toBeNull();

    const packImages = container.querySelectorAll(".pack-art-image");
    expect(packImages).toHaveLength(2);
    for (const image of packImages) {
      expect(image).toHaveAttribute("src", PACK_ARTWORK);
      expect(image).toHaveClass(
        "object-cover",
        "object-center",
        "rounded-xl",
        "drop-shadow-[0_15px_35px_rgba(168,85,247,0.35)]",
      );
    }
    expect(container.querySelector(".pack-art-css")).toHaveClass("absolute", "inset-0",
      "overflow-hidden",
      "rounded-xl",
      "w-full",
      "h-full",
    );
    expect(container.querySelector(".pack-body")?.className).not.toMatch(/\b(?:bg-|border|shadow-)/);
    expect(container.querySelector(".pack-category-badge")).toHaveTextContent("ZENKAI");
  });

  it("uses the cropped Shojo artwork on both torn halves and its exclusive card back", () => {
    const { container } = render(
      <BoosterPack state="tearing" artwork={PACK_ARTWORK_BY_PACK.shojo} backImage={CARD_BACK_BY_PACK.shojo} />,
    );
    const images = container.querySelectorAll(".pack-art-image");
    expect(images).toHaveLength(2);
    images.forEach((image) => {
      expect(image).toHaveAttribute("src", "/pack-shojo-aligned.png");
      expect(image).toHaveClass("h-full", "w-full", "object-cover", "object-center");
      expect(image.closest(".pack-art")).toHaveClass("overflow-hidden");
    });
    const back = container.querySelector(".pack-first-card img");
    expect(back).toHaveAttribute("src", "/card-back-shojo.png");
    expect(back).toHaveClass("h-full", "w-full", "rounded-[inherit]", "object-center", "scale-[1.22]");
    expect(back?.parentElement).toHaveClass("overflow-hidden", "rounded-xl", "w-48", "h-[268px]");
  });

  it("uses the Protagoniste artwork on both aligned torn halves", () => {
    const { container } = render(<BoosterPack state="tearing" artwork={PACK_ARTWORK_BY_PACK.protagoniste} />);
    const images = container.querySelectorAll(".pack-art-image");
    expect(images).toHaveLength(2);
    images.forEach((image) => {
      expect(image).toHaveAttribute("src", "/pack-protagoniste-v2.webp");
      expect(image).toHaveClass("h-full", "w-full", "object-cover", "object-center");
      expect(image.closest(".pack-art")).toHaveClass("absolute", "inset-0", "overflow-hidden", "w-full", "h-full");
    });
  });

  it.each(Object.entries(PACK_ARTWORK_BY_PACK))("uses the same opening template for %s", (_pack, artwork) => {
    const { container } = render(<BoosterPack state="tearing" artwork={artwork} />);
    const images = container.querySelectorAll(".pack-art-image");
    expect(images).toHaveLength(2);
    images.forEach((image) => {
      expect(image).toHaveAttribute("src", artwork);
      expect(image).toHaveClass("h-full", "w-full", "object-cover", "object-center");
      expect(image.className).not.toMatch(/scale-/);
      expect(image.closest(".pack-art")).toHaveClass("absolute", "inset-0", "w-full", "h-full", "overflow-hidden", "rounded-xl");
    });
  });

   it("uses a valid WebP artwork for Protagoniste", () => {
     const image = readFileSync(`public${PACK_ARTWORK_BY_PACK.protagoniste}`);

     expect(PACK_ARTWORK_BY_PACK.protagoniste).toBe("/pack-protagoniste-v2.webp");
     expect(image.toString("ascii", 0, 4)).toBe("RIFF");
     expect(image.toString("ascii", 8, 12)).toBe("WEBP");
     expect(image.readUInt32LE(4) + 8).toBe(image.length);
   });

   it("preserves tear without permanent booster effects", () => {
     const { container, rerender } = render(
       <BoosterPack state="opening" showEffects={false} ultimate />
     );

     expect(container.querySelector(".pack-dynamic-aura")).toBeNull();
     expect(container.querySelector(".celestial-energy")).toBeNull();
     expect(container.querySelector(".pack-body")).not.toBeNull();

     rerender(
       <BoosterPack state="tearing" showEffects={false} ultimate />
     );

     for (const effect of [

       ".celestial-energy",
       ".pack-reflection",
       ".pack-seal-light",
       ".pack-seam-effects",
     ]) {
       expect(container.querySelector(effect)).toBeNull();
     }

     expect(container.querySelector(".pack-dynamic-aura")).toBeNull();
    expect(container.querySelector(".pack-tear-flash")).toBeNull();
    expect(container.querySelector(".pack-rarity-beam")).not.toBeNull();
    expect(container.querySelector(".pack-cap")).not.toBeNull();
     expect(container.querySelector(".pack-sleeve")).not.toBeNull();
     expect(container.querySelector(".pack-first-card")).not.toBeNull();

     rerender(<BoosterPack state="opening" showEffects ultimate />);

     expect(container.querySelector(".pack-dynamic-aura")).not.toBeNull();
     expect(container.querySelector(".celestial-energy")).not.toBeNull();
   });

   it("keeps the aligned artwork canvases at the Shonen reference dimensions", () => {
    for (const pack of ["seinen", "shojo", "sport", "antagoniste"] as const) {
      const image = readFileSync(`public${PACK_ARTWORK_BY_PACK[pack]}`);
      expect(image.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
      expect(image.readUInt32BE(16)).toBe(720);
      expect(image.readUInt32BE(20)).toBe(952);
    }
  });
});

describe("Manga opening effects", () => {
  it.each([true,false])("replaces the old beam with the Manga page (effects=%s)", (showEffects) => {
    const {container, rerender} = render(<BoosterPack state="opening" beam="manga" showEffects={showEffects} ultimate />);
    expect(container.querySelector(".manga-opening-page")).toBeNull();
    rerender(<BoosterPack state="tearing" beam="manga" showEffects={showEffects} ultimate />);
    expect(container.querySelector("[data-opening-beam=manga]")).not.toBeNull();
    expect(container.querySelector("canvas.manga-opening-page")).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector(".pack-rarity-beam, .pack-rarity-mouth, .pack-seal-light, .pack-seam-effects, .pack-foil-debris, .pack-tear-flash, .pack-reflection, .pack-dynamic-aura, .celestial-energy")).toBeNull();
    expect(container.querySelector(".pack-first-card img")).not.toBeNull();
    rerender(<BoosterPack state="idle" beam="manga" showEffects={showEffects} />);
    expect(container.querySelector(".manga-opening-page")).toBeNull();
  });
  it.each(Object.entries(PACK_ARTWORK_BY_PACK))("keeps the original art for %s", (_pack, artwork) => {
    const {container} = render(<BoosterPack state="tearing" beam="manga" artwork={artwork} />);
    expect(container.querySelectorAll(".pack-art-image")).toHaveLength(2);
    expect(container.querySelector(".pack-sleeve .pack-art-image")).toHaveAttribute("src", artwork);
    expect(container.querySelector(".pack-cap .pack-art-image")).toHaveAttribute("src", artwork);
  });
  it.each(["commune","non_commune","rare","epique","legendaire","mythique","transcendance","secrete","duo","duo_secrete"])("preserves the classic %s beam", beam => {
    const {container} = render(<BoosterPack state="tearing" beam={beam} showEffects={false}/>);
    expect(container.querySelector(".manga-opening-page")).toBeNull();
    expect(container.querySelector("[data-opening-beam=manga]")).toBeNull();
    expect(container.querySelector(".pack-rarity-beam")).not.toBeNull();
  });
});
