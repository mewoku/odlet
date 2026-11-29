import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FORGE_CATALOGUE_VERSION, FORGE_FIRST_DAY, FORGE_PARTS, FORGE_TIER, Figure, ForgeFigure, generateForgeFigure, shopShelf } from "../src/index.js";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures");
interface Row { seed?: string; name: string; rarity: string; recipe: string; encoding: string }
const fixtures = JSON.parse(readFileSync(join(dir, "forge.json"), "utf8")) as {
  catalogue: number;
  figures: Row[];
  legends: Row[];
  shelves: { day: number; items: { id: string; price: number; encoding: string }[] }[];
};

function expectRow(figure: ForgeFigure, row: Row) {
  expect(figure.recipe).toBe(row.recipe);
  expect(figure.encode()).toBe(row.encoding);
  expect(figure.name).toBe(row.name);
  expect(figure.rarity).toBe(row.rarity);
}

describe("forge.json (C# is the source of truth)", () => {
  it("was exported from this catalogue", () => expect(fixtures.catalogue).toBe(FORGE_CATALOGUE_VERSION));

  it("generates the same characters", () => {
    expect(fixtures.figures.length).toBe(400);
    for (const row of fixtures.figures) expectRow(generateForgeFigure(BigInt(row.seed!)), row);
  });

  it("assembles every legend the same way", () => {
    for (const row of fixtures.legends) {
      const [, traits, parts] = row.recipe.split(".");
      const figure = new ForgeFigure(traits.split("-").map(Number), parts.split("-").map(Number), row.name);
      expect(figure.isLegend).toBe(true);
      expectRow(figure, row);
    }
  });

  it("sells the same shelves on both sides of the switch", () => {
    for (const { day, items } of fixtures.shelves) {
      const shelf = shopShelf(day);
      expect(shelf.map((i) => ({ id: i.id, price: i.priceShards, encoding: i.figure.encode() }))).toEqual(items);
      expect(shelf.some((i) => i.size === FORGE_TIER)).toBe(day >= FORGE_FIRST_DAY);
    }
  });
});

describe("forged characters", () => {
  it("are ordinary 5x5 figures and reach every part", () => {
    const seen = new Set<number>();
    for (let seed = 1n; seed <= 4000n; seed++) {
      const f = generateForgeFigure(seed * 104729n);
      for (const id of f.parts) seen.add(id);
      if (seed <= 50n) expect(Figure.decode(f.encode()).size).toBe(5);
    }
    for (const part of FORGE_PARTS) expect(seen.has(part.id), part.name).toBe(true);
  });
});
