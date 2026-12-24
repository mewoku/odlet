/**
 * Port of Ronriku.Domain.Arcade.LevelModes + Adaptive (C#): what each map level plays as, derived from
 * LevelDef.Seed. Heat is -2..+2 and scales HP, swing speed, card targets and board tier.
 */
import { mix } from "../daily/index.js";
import { WORLD_COUNT, levelDef, type LevelDef } from "../levels/index.js";
import { battlePool, roundHalfEven, type BattleConfig } from "./battle.js";
import { charmOffer, type CardsConfig } from "./cards.js";
import { generateCrawl, type CrawlLevel } from "./crawl.js";
import { generateDash, type DashLevel } from "./dash.js";

export type LevelMode = "battle" | "cards" | "dash" | "crawl" | "boss";
/** LevelModes.RulesVersion in C#: raise both with any change that makes the same input replay differently. */
export const ARCADE_RULES_VERSION = 2;
/** The first version clients wrote into proofs. Anything below it, or above the current one, was made up. */
export const FIRST_PROOF_RULES_VERSION = 2;
export const HEAT_MIN = -2;
export const HEAT_MAX = 2;

export const LEVEL_LAYOUT: readonly LevelMode[] = [
  "battle", "battle", "dash", "cards", "battle", "crawl", "cards", "dash", "battle", "crawl", "cards", "boss",
];

const levelTier = (world: number, index: number) => (world === 0 && index < 6 ? 0 : 1);
const tierFor = (baseTier: number, heat: number) => (heat >= 1 ? 1 : heat <= -1 ? 0 : baseTier);
const mateChoices = (world: number) => world < WORLD_COUNT - 1;

function applyBattleHeat(c: BattleConfig, heat: number): BattleConfig {
  return {
    ...c,
    monsterHp: roundHalfEven(c.monsterHp * (1.0 + 0.12 * heat)),
    attackMs: Math.max(5000, c.attackMs - 700 * heat),
    tier: tierFor(c.tier, heat),
    heat,
  };
}

function applyCardsHeat(c: CardsConfig, heat: number): CardsConfig {
  return { ...c, target: roundHalfEven((c.target * (1.0 + 0.11 * heat)) / 10.0) * 10, heat };
}

export function arcadeBattle(def: LevelDef, heat: number): BattleConfig {
  const boss = def.isBoss;
  return applyBattleHeat({
    seed: mix(def.seed, 11n),
    monsterHp: boss ? 360 + 40 * def.world : 180 + 20 * def.world + 4 * def.index,
    attackMs: boss ? Math.max(7500, 10500 - 500 * def.world) : Math.max(8000, 12000 - 500 * def.world),
    hearts: 3,
    tier: boss ? 1 : levelTier(def.world, def.index),
    pool: battlePool(def.world),
    mate: true,
    mateChoices: mateChoices(def.world),
    heat: 0,
  }, heat);
}

export function arcadeCards(def: LevelDef, heat: number, charms: number[]): CardsConfig {
  return applyCardsHeat({
    seed: mix(def.seed, 22n),
    target: def.isBoss ? 820 + 15 * def.world : 540 + 10 * def.world + 6 * def.index,
    hands: 4,
    discards: 3,
    handSize: 7,
    charms,
    heat: 0,
  }, heat);
}

export const arcadeCharmOffer = (def: LevelDef) => charmOffer(mix(def.seed, 55n), 3);

export const arcadeDash = (def: LevelDef, heat: number): DashLevel =>
  generateDash(mix(def.seed, 33n), tierFor(levelTier(def.world, def.index), heat));

export const arcadeCrawl = (def: LevelDef, heat: number): CrawlLevel =>
  generateCrawl(mix(def.seed, 44n), tierFor(levelTier(def.world, def.index), heat));

export const arcadeLevel = (world: number, index: number) => ({ def: levelDef(world, index), mode: LEVEL_LAYOUT[index] });
