export type Rarity = "Common" | "Rare" | "Epic" | "Legendary";
/** 3-5: generated voxel figures (size S, 2S tall). 6: a forged character, which is a 5x5 figure too. */
export type Tier = 3 | 4 | 5 | 6;
export type Currency = "shards" | "sol";

export const RARITIES: readonly Rarity[] = ["Common", "Rare", "Epic", "Legendary"] as const;
/** Sizes offered as filters: forged characters (6) are 5x5 figures, so 5 covers both. */
export const SIZE_TIERS: readonly Tier[] = [3, 4, 5] as const;

export function tierLabel(tier: number): string {
  return tier === 6 ? "5×5" : `${tier}×${tier}`;
}

/** Shape of packages/core/fixtures/figures.json entries (used for demo data). */
export interface FigureFixture {
  seed: string;
  tier: number;
  monster: boolean;
  name: string;
  rarity: string;
  encoding: string;
}

/** `figures` row (PLAN §7). */
export interface FigureRecord {
  id: string;
  seed: string;
  tier: Tier;
  encoding: string;
  rarity: Rarity;
  name: string;
  ownerId: string | null;
  mintAddress: string | null;
  createdAt: string | null;
}

/** `profiles` row (PLAN §7) — public subset. */
export interface Profile {
  id: string;
  handle: string;
  displayName: string | null;
  avatarFigureId: string | null;
  avatarEncoding: string | null;
  rating: number;
  shards: number;
  streak: number;
  bestStreak: number;
  /** Lifetime completed Dailies (public column). */
  completedDailies: number;
  walletAddress: string | null;
  createdAt: string | null;
}

export interface Listing {
  id: string;
  figure: FigureRecord;
  sellerHandle: string;
  priceShards: number | null;
  priceLamports: number | null;
  status: string;
  createdAt: string | null;
}

export type LeaderboardScope = "global" | "daily" | "friends" | "boss";

export interface LeaderboardRow {
  /** Server rank — ties share a rank. */
  rank: number;
  userId: string;
  handle: string;
  score: number;
  /** Boss scope: fastest winning time (lower is better). */
  elapsedMs: number | null;
  avatarEncoding: string | null;
}

export interface FriendRow {
  userId: string;
  handle: string;
  rating: number;
  status: "pending_in" | "pending_out" | "accepted";
  avatarEncoding: string | null;
}

export type DataSource = "live" | "demo";

export interface Sourced<T> {
  data: T;
  source: DataSource;
  /** Why demo data is shown (backend unreachable, not configured, ...). */
  reason?: string;
}
