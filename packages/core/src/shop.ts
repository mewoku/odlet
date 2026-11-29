/**
 * Port of Ronriku.Domain.Shop.ShopCatalogue (C#): six figures rotate every UTC day and everyone sees
 * the same shelf.
 *   daySeed = Mix(DailyCalendar.Seed(day), 0x53484F50)          ("SHOP")
 *   item i  = FigureGenerator.Generate((ulong)Mix(daySeed, i), [3,3,4,4,5,5][i]) before FORGE_FIRST_DAY,
 *             from that day on (rules version 2) sizes [3, 4, 6, 6, 6, 6], where 6 = ForgeGenerator.Generate(seed),
 *             a forged 5x5 character
 *   id      = "fig-{seed as ulong decimal}-{size}", price by rarity
 */
import { dailySeed, mix } from "./daily/index.js";
import { figurePrice } from "./economy.js";
import type { Figure } from "./figures/figure.js";
import { FORGE_TIER, generateForgeFigure, type ForgeFigure } from "./figures/forge.js";
import { generateFigure } from "./figures/generator.js";
import { u64 } from "./rng.js";

export const SHOP_RULES_VERSION = 2;
/** First UTC day with forged characters on the shelf (2026-11-29). Same constant as ShopCatalogue.ForgeFirstDay. */
export const FORGE_FIRST_DAY = 90;
export const SHELF_SIZE = 6;
const SHELF_SIZES = [3, 3, 4, 4, 5, 5];
const FORGE_SIZES = [3, 4, FORGE_TIER, FORGE_TIER, FORGE_TIER, FORGE_TIER];

export interface ShopShelfItem {
  id: string;
  /** Unsigned 64-bit generator seed. */
  seed: bigint;
  size: number;
  figure: Figure | ForgeFigure;
  /** Shard price. */
  priceShards: number;
}

export function shopItem(seed: bigint, size: number): ShopShelfItem {
  const s = u64(seed);
  const figure = size === FORGE_TIER ? generateForgeFigure(s) : generateFigure(s, size);
  return { id: `fig-${s}-${size}`, seed: s, size, figure, priceShards: figurePrice(figure.rarity) };
}

export function shopShelf(day: number): ShopShelfItem[] {
  const daySeed = mix(dailySeed(day), 0x53484f50n);
  return (day >= FORGE_FIRST_DAY ? FORGE_SIZES : SHELF_SIZES).map((size, i) => shopItem(mix(daySeed, BigInt(i)), size));
}
