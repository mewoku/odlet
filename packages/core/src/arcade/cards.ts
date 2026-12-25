/**
 * Port of Ronriku.Domain.Arcade.CardsState (C#): Rune Hand, a 36-card deck (1-9 × four signs). A card id is
 * suit * 9 + value - 1. Hints and balance bots stay in C#; only the rules needed to replay a run are here.
 */
import { mix } from "../daily/index.js";
import { DeterministicRandom } from "../rng.js";
import { popCount } from "./challenges.js";

export const CARD_VALUES = 9;
const FIRE = 0, WAVE = 1, LEAF = 2, BOLT = 3;

export const Combo = { High: 0, Pair: 1, TwoPair: 2, Three: 3, Straight: 4, Flush: 5, FullHouse: 6, Four: 7, StraightFlush: 8 } as const;
export type Combo = (typeof Combo)[keyof typeof Combo];

/** C# CharmId order; the proof stores these numbers. */
export const Charm = {
  EmberHeart: 0, Tide: 1, Sprout: 2, Storm: 3, Twins: 4, Ladder: 5, Painter: 6, Miser: 7, Oddball: 8, EvenKeel: 9, LastStand: 10, Hoarder: 11,
} as const;
export const CHARM_COUNT = 12;

const BASE: readonly (readonly [number, number])[] = [[5, 1], [10, 2], [20, 2], [30, 3], [30, 4], [35, 4], [40, 4], [60, 7], [100, 8]];

export interface Card { id: number; value: number; suit: number }
const cardFromId = (id: number): Card => ({ id, value: id % CARD_VALUES + 1, suit: Math.floor(id / CARD_VALUES) });

/** Best combo of 1-5 played cards and which of them score (bit i = played[i]). */
export function evaluateHand(played: readonly Card[]): { combo: Combo; scoring: number } {
  const n = played.length;
  if (n === 0) throw new RangeError("no cards");
  const all = (1 << n) - 1;
  const flush = n === 5 && played.every((c) => c.suit === played[0].suit);
  let straight = false;
  if (n === 5) {
    const values = played.map((c) => c.value).sort((a, b) => a - b);
    straight = new Set(values).size === 5 && values[4] - values[0] === 4;
  }
  if (straight && flush) return { combo: Combo.StraightFlush, scoring: all };

  const byValue = new Map<number, { value: number; mask: number; count: number }>();
  played.forEach((c, i) => {
    const g = byValue.get(c.value) ?? { value: c.value, mask: 0, count: 0 };
    g.mask |= 1 << i;
    g.count++;
    byValue.set(c.value, g);
  });
  const groups = [...byValue.values()].sort((a, b) => b.count - a.count || b.value - a.value);

  if (groups[0].count === 4) return { combo: Combo.Four, scoring: groups[0].mask };
  if (groups[0].count === 3 && groups.length > 1 && groups[1].count >= 2) return { combo: Combo.FullHouse, scoring: groups[0].mask | groups[1].mask };
  if (flush) return { combo: Combo.Flush, scoring: all };
  if (straight) return { combo: Combo.Straight, scoring: all };
  if (groups[0].count === 3) return { combo: Combo.Three, scoring: groups[0].mask };
  if (groups[0].count === 2 && groups.length > 1 && groups[1].count === 2) return { combo: Combo.TwoPair, scoring: groups[0].mask | groups[1].mask };
  if (groups[0].count === 2) return { combo: Combo.Pair, scoring: groups[0].mask };
  let high = 0;
  for (let i = 1; i < n; i++) if (played[i].value > played[high].value) high = i;
  return { combo: Combo.High, scoring: 1 << high };
}

/** Deterministic offer of distinct charms. */
export function charmOffer(seed: bigint, count: number): number[] {
  const rng = new DeterministicRandom(seed);
  const pool = Array.from({ length: CHARM_COUNT }, (_, i) => i);
  const offer: number[] = [];
  for (let i = 0; i < count; i++) {
    const k = rng.nextInt(pool.length);
    offer.push(pool[k]);
    pool.splice(k, 1);
  }
  return offer;
}

export interface CardsConfig {
  seed: bigint;
  target: number;
  hands: number;
  discards: number;
  handSize: number;
  charms: number[];
  heat: number;
}

export const MAX_PLAY = 5;

export class CardsState {
  score = 0;
  handsLeft: number;
  discardsLeft: number;
  readonly handSize: number;
  hand: Card[] = [];
  private readonly deck: Card[];
  private draw = 0;

  constructor(readonly config: CardsConfig) {
    this.handsLeft = config.hands;
    this.discardsLeft = config.discards;
    this.handSize = config.handSize + (this.has(Charm.Hoarder) ? 1 : 0);
    this.deck = Array.from({ length: 4 * CARD_VALUES }, (_, id) => cardFromId(id));
    const rng = new DeterministicRandom(mix(config.seed, 77n));
    for (let i = this.deck.length - 1; i > 0; i--) {
      const j = rng.nextInt(i + 1);
      [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
    }
    this.refill();
  }

  get won() { return this.score >= this.config.target; }
  get lost() { return !this.won && this.handsLeft <= 0; }
  get over() { return this.won || this.lost; }
  /** Hands left over after the killing blow: 2+ → 3, 1 → 2, 0 → 1. */
  get stars() { return !this.won ? 0 : this.handsLeft >= 2 ? 3 : this.handsLeft === 1 ? 2 : 1; }

  has(charm: number) { return this.config.charms.includes(charm); }

  private refill() {
    while (this.hand.length < this.handSize && this.draw < this.deck.length) this.hand.push(this.deck[this.draw++]);
    this.hand.sort((a, b) => a.value - b.value || a.suit - b.suit);
  }

  private validMask(mask: number) {
    return mask !== 0 && mask >> this.hand.length === 0 && popCount(mask) <= MAX_PLAY;
  }

  private removeMask(mask: number) {
    this.hand = this.hand.filter((_, i) => (mask & (1 << i)) === 0);
    this.refill();
  }

  /** The hand's total, or null when the play is not legal (C# returns null and logs nothing). */
  play(mask: number): number | null {
    if (this.over || !this.validMask(mask)) return null;
    const total = this.scoreOf(this.hand.filter((_, i) => mask & (1 << i)), this.handsLeft === 1);
    this.score += total;
    this.handsLeft--;
    this.removeMask(mask);
    return total;
  }

  discard(mask: number): boolean {
    if (this.over || this.discardsLeft <= 0 || !this.validMask(mask)) return false;
    this.discardsLeft--;
    this.removeMask(mask);
    return true;
  }

  private scoreOf(played: Card[], lastHand: boolean): number {
    const { combo, scoring } = evaluateHand(played);
    let [chips, mult] = BASE[combo];
    let leafScored = false;
    played.forEach((card, i) => {
      if ((scoring & (1 << i)) === 0) return;
      chips += card.value;
      if (card.suit === FIRE && this.has(Charm.EmberHeart)) mult += 2;
      if (card.suit === WAVE && this.has(Charm.Tide)) chips += 20;
      if (card.suit === BOLT && this.has(Charm.Storm)) mult += 2;
      if (card.suit === LEAF) leafScored = true;
      if (card.value % 2 === 1 && this.has(Charm.Oddball)) mult += 1;
      if (card.value % 2 === 0 && this.has(Charm.EvenKeel)) chips += 12;
    });
    const pairs = combo === Combo.Pair || combo === Combo.TwoPair || combo === Combo.FullHouse;
    const ladder = combo === Combo.Straight || combo === Combo.StraightFlush;
    const sameSign = combo === Combo.Flush || combo === Combo.StraightFlush;
    if (pairs && this.has(Charm.Twins)) mult += 4;
    if (ladder && this.has(Charm.Ladder)) { chips += 40; mult += 4; }
    if (this.has(Charm.Miser) && this.discardsLeft > 0) mult += this.discardsLeft;
    if (leafScored && this.has(Charm.Sprout)) mult += 3;
    if (sameSign && this.has(Charm.Painter)) mult *= 3;
    if (lastHand && this.has(Charm.LastStand)) mult *= 3;
    return chips * Math.max(1, mult);
  }
}
