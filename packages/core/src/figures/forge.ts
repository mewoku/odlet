/**
 * Port of Ronriku.Domain.Figures ForgeFigure + ForgeGenerator (generator version 2): characters assembled from drawn
 * catalogue parts into an ordinary 5 x 5 x 10 figure with the generator's palette. Same tables, same RNG call order,
 * same paint order as the C# source of truth.
 */
import { DeterministicRandom, u64 } from "../rng.js";
import { FORGE_DATA } from "./forgeCatalog.data.js";
import { Figure, fromBase64Url, type FigureRarity } from "./figure.js";
import { Outfits, Skins, Syllables, Slot, buildPalette } from "./generator.js";

export interface ForgeCatalogData {
  version: number;
  parts: [number, number, string, number, number, string][];
  themeOutfits: number[];
  legends: [string, number[], number[]][];
  exclusions: number[];
}

/** Slot order is part of the recipe. */
export const ForgeSlot = { Legs: 0, Torso: 1, Arms: 2, Face: 3, Hair: 4, Headwear: 5, Back: 6 } as const;
export const ForgeSet = { Lab: 0, Prism: 1, Ember: 2, Grove: 3, Frost: 4, Legend: 5 } as const;
export const FORGE_SET_NAMES = ["Lab", "Prism", "Ember", "Grove", "Frost", "Legend"] as const;

export const FORGE_GENERATOR_VERSION = 2;
/** Stored as the figure's tier next to the 3-5 of generator version 1. The figure itself is 5 x 5. */
export const FORGE_TIER = 6;
export const FORGE_SIZE = 5;
export const FORGE_CATALOGUE_VERSION = FORGE_DATA.version;

const SLOT_COUNT = 7;
const RARE_POINTS = 3;
const EPIC_POINTS = 4;
const LEGEND_CHANCE = 4;
const THEMED_CHANCE = 40;
const FROM_THEME_CHANCE = 70;
const S = ForgeSlot;
const PAINT_ORDER = [S.Legs, S.Torso, S.Arms, S.Back, S.Face, S.Hair, S.Headwear];
const PICK_ORDER = [S.Face, S.Hair, S.Headwear, S.Torso, S.Arms, S.Legs, S.Back];
const PRESENCE = [40, 100, 100, 100, 75, 45, 35];

export interface ForgePart {
  id: number;
  slot: number;
  name: string;
  set: number;
  tier: number;
  /** (x, y, z, palette slot) quadruples. */
  voxels: Uint8Array;
}

const fromBase64 = (text: string) => fromBase64Url(text.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""));
export const FORGE_PARTS: readonly ForgePart[] = FORGE_DATA.parts.map(([id, slot, name, set, tier, packed]) => ({
  id, slot, name, set, tier, voxels: fromBase64(packed),
}));
const BY_ID = new Map(FORGE_PARTS.map((p) => [p.id, p]));

/** The generator's 5x5 figure before any trait: legs, torso with sleeves and hands, head. */
function baseFigure(): Uint8Array {
  const s = FORGE_SIZE;
  const v = new Uint8Array(s * s * s * 2);
  for (let z = 0; z < 2 * s; z++)
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const corner = (x === 0 || x === s - 1) && (y === 0 || y === s - 1);
        let value = 0;
        if (z < s - 2) value = y >= 1 && y <= s - 2 && x !== s >> 1 ? (z === 0 ? Slot.Shoes : Slot.Pants) : 0;
        else if (z < 2 * s - 3) {
          const side = x === 0 || x === s - 1;
          value = corner ? 0 : side ? (z === s - 2 ? Slot.Skin : Slot.OutfitShade) : Slot.Outfit;
        } else if (!(z === 2 * s - 1 && corner)) value = Slot.Skin;
        v[x + s * (y + s * z)] = value;
      }
  return v;
}

function excluded(a: number, b: number): boolean {
  const pairs = FORGE_DATA.exclusions;
  for (let i = 0; i < pairs.length; i += 2)
    if ((pairs[i] === a && pairs[i + 1] === b) || (pairs[i] === b && pairs[i + 1] === a)) return true;
  return false;
}

function legendOf(traits: readonly number[], parts: readonly number[]) {
  return FORGE_DATA.legends.find(([, t, p]) => p.every((id, i) => id === parts[i]) && t.every((v, i) => v === traits[i]));
}

function largestSet(parts: readonly number[]): { set: number; count: number } {
  const counts = [0, 0, 0, 0, 0];
  for (const id of parts) {
    const part = BY_ID.get(id);
    if (part && part.set !== ForgeSet.Legend) counts[part.set]++;
  }
  let best = 0;
  for (let i = 1; i < counts.length; i++) if (counts[i] > counts[best]) best = i;
  return { set: best, count: counts[best] };
}

function rarityOf(traits: readonly number[], parts: readonly number[]): FigureRarity {
  if (legendOf(traits, parts)) return "Legendary";
  let points = 0;
  for (const id of parts) points += BY_ID.get(id)?.tier ?? 0;
  const same = largestSet(parts).count;
  points += same >= 6 ? 3 : same >= 4 ? 1 : 0;
  return points >= EPIC_POINTS ? "Epic" : points >= RARE_POINTS ? "Rare" : "Common";
}

export class ForgeFigure {
  readonly traits: readonly number[];
  readonly parts: readonly number[];
  readonly name: string;
  readonly rarity: FigureRarity;
  private cache?: Figure;

  /** traits: skin, outfit, accent, hair, pants, shoes, glow colour (indices into the generator tables). */
  constructor(traits: readonly number[], parts: readonly number[], name = "") {
    if (traits.length !== 7 || parts.length !== SLOT_COUNT) throw new Error("Bad recipe.");
    this.traits = [...traits];
    this.parts = [...parts];
    this.name = name;
    this.rarity = rarityOf(traits, parts);
  }

  part(slot: number): ForgePart | undefined {
    return BY_ID.get(this.parts[slot]);
  }

  get isLegend(): boolean {
    return legendOf(this.traits, this.parts) !== undefined;
  }

  /** The themed set with at least four parts on this character, if any. */
  get set(): number | null {
    const { set, count } = largestSet(this.parts);
    return count >= 4 ? set : null;
  }

  get recipe(): string {
    return `F${FORGE_CATALOGUE_VERSION}.${this.traits.join("-")}.${this.parts.join("-")}`;
  }

  /** The assembled 5 x 5 x 10 figure. */
  get body(): Figure {
    if (this.cache) return this.cache;
    const s = FORGE_SIZE, t = this.traits;
    const palette = buildPalette(Skins[t[0]], Outfits[t[1]], t[2], t[3], t[4], t[5], false, t[6]);
    const voxels = baseFigure();
    for (const slot of PAINT_ORDER) {
      const data = this.part(slot)?.voxels;
      if (!data) continue;
      for (let i = 0; i < data.length; i += 4) voxels[data[i] + s * (data[i + 1] + s * data[i + 2])] = data[i + 3];
    }
    return (this.cache = new Figure(s, palette, voxels, this.name, this.rarity));
  }

  get filledCount(): number {
    return this.body.filledCount;
  }

  get height(): number {
    return this.body.height;
  }

  get glows(): boolean {
    return this.body.voxels.includes(Slot.Glow);
  }

  /** RF1, like every other figure. */
  encode(): string {
    return this.body.encode();
  }
}

export function generateForgeFigure(seed: bigint): ForgeFigure {
  const r = new DeterministicRandom(u64(u64(seed) * 31n + BigInt(FORGE_TIER) + 2000n));
  if (r.nextInt(100) < LEGEND_CHANCE) {
    const [name, traits, parts] = FORGE_DATA.legends[r.nextInt(FORGE_DATA.legends.length)];
    return new ForgeFigure(traits, parts, name);
  }

  const traits = [r.nextInt(8), r.nextInt(16), r.nextInt(12), r.nextInt(10), r.nextInt(6), r.nextInt(3), r.nextInt(4)];
  const themed = r.nextInt(100) < THEMED_CHANCE;
  const theme = r.nextInt(ForgeSet.Legend);
  if (themed) traits[1] = FORGE_DATA.themeOutfits[theme];

  const parts = new Array<number>(SLOT_COUNT).fill(0);
  for (const slot of PICK_ORDER) {
    const presence = r.nextInt(100), fromTheme = r.nextInt(100), pick = r.nextInt(1000);
    if (presence >= PRESENCE[slot]) continue;
    let pool = themed && fromTheme < FROM_THEME_CHANCE ? FORGE_PARTS.filter((p) => p.slot === slot && p.set === theme) : [];
    if (pool.length === 0) pool = FORGE_PARTS.filter((p) => p.slot === slot && p.set !== ForgeSet.Legend);
    if (pool.length === 0) continue;
    const part = pool[pick % pool.length];
    if (!parts.some((other) => other !== 0 && excluded(part.id, other))) parts[slot] = part.id;
  }

  const name = Syllables[r.nextInt(16)] + Syllables[r.nextInt(16)] + Syllables[r.nextInt(16)];
  return new ForgeFigure(traits, parts, name);
}
