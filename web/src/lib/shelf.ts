import { dayNumber, shopShelf, SHELF_SIZE, type ShopShelfItem } from "@ronriku/core";
import type { Rarity, Tier } from "./types";

/** The daily shelf as the website shows it. The rules live in @ronriku/core (`shopShelf`). */
export { SHELF_SIZE };

export interface ShelfItem {
  id: string; // fig-{seed}-{size}, same as the Unity client
  slot: number;
  day: number;
  /** Unsigned 64-bit seed as decimal string. */
  seed: string;
  tier: Tier;
  name: string;
  rarity: Rarity;
  encoding: string;
  priceShards: number;
}

export function shelfFigure(day: number, slot: number): { seed: bigint; tier: Tier; figure: ShopShelfItem["figure"] } {
  if (!Number.isInteger(slot) || slot < 0 || slot >= SHELF_SIZE) throw new RangeError("slot out of range");
  const item = shopShelf(day)[slot]!;
  return { seed: item.seed, tier: item.size as Tier, figure: item.figure };
}

export function shelfForDay(day: number = dayNumber()): ShelfItem[] {
  return shopShelf(day).map((item, slot) => ({
    id: item.id,
    slot,
    day,
    seed: item.seed.toString(),
    tier: item.size as Tier,
    name: item.figure.name,
    rarity: item.figure.rarity,
    encoding: item.figure.encode(),
    priceShards: item.priceShards,
  }));
}

export { dayNumber };
