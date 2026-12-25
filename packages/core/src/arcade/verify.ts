/**
 * Replays an arcade proof against the rules and recomputes its stars.
 *
 * What this proves: the moves are legal, small-card answers are right, and the claimed stars follow from the input.
 * What it cannot prove, because the client reports these and the proof carries no evidence of them:
 *   - big cards (Pattern/Shadow/Link/Checkmate): "1" just says solved
 *   - Battle swings and Crawl beats: real-time events, a client can leave them out
 *   - think times, which drive Battle's speed bonus
 *   - heat: the adaptive level lives on the device, so any value in -2..+2 is accepted
 * A forged proof that keeps within these limits still verifies. `verified` means consistent, not honest.
 */
import { LEVELS_PER_WORLD, WORLD_COUNT, levelDef, type LevelDef } from "../levels/index.js";
import { BattleState, type BattleConfig } from "./battle.js";
import { CHARM_COUNT, CardsState } from "./cards.js";
import { CrawlState } from "./crawl.js";
import { DashState } from "./dash.js";
import { ARCADE_RULES_VERSION, FIRST_PROOF_RULES_VERSION, HEAT_MAX, HEAT_MIN, LEVEL_LAYOUT, arcadeBattle, arcadeCards, arcadeCharmOffer, arcadeCrawl, arcadeDash } from "./levelModes.js";

export type ProofVerdict =
  /** Replayed to a win and the claimed stars are not above what the replay earned. */
  | { status: "verified"; stars: number; heat: number; flags: string[] }
  /** Contradicts the rules. */
  | { status: "rejected"; reason: string; stars?: number; heat?: number }
  /**
   * Cannot be judged: no input to replay (pre-proof "legacy" clears, the first format without heat), or played under
   * other rules. Builds before 2026-12-24 wrote no version and drew Battle cards from a different pool, so an honest
   * old win may not replay today. Leaving the version out therefore avoids a rejection, but never earns "verified".
   */
  | { status: "unverifiable"; reason: string };

class ProofError extends Error {}
const reject = (reason: string): never => { throw new ProofError(reason); };

const INT_MAX = 2147483647;

function parseInteger(text: string, what: string): number {
  if (!/^-?\d{1,10}$/.test(text)) reject(`bad_${what}`);
  const n = Number(text);
  if (Math.abs(n) > INT_MAX) reject(`bad_${what}`);
  return n;
}

/** Splits `v<rules>h<heat>|rest` or the older `h<heat>|rest`; undefined when the proof predates heat. */
function splitHeat(body: string): { rules: number | undefined; heat: number; rest: string } | undefined {
  const m = /^(?:v(\d+))?h(-?\d+)\|(.*)$/s.exec(body);
  if (!m) return undefined;
  const heat = parseInteger(m[2], "heat");
  if (heat < HEAT_MIN || heat > HEAT_MAX) reject("bad_heat");
  const rules = m[1] === undefined ? undefined : parseInteger(m[1], "rules");
  if (rules !== undefined && (rules < FIRST_PROOF_RULES_VERSION || rules > ARCADE_RULES_VERSION)) reject("unknown_rules");
  return { rules, heat, rest: m[3] };
}

const otherRules = (rules: number | undefined) => rules !== undefined && rules !== ARCADE_RULES_VERSION;

const list = (text: string) => text.split(",").filter((part) => part.length > 0);

/** `<answer>@<ms>,...|s<index>,...` — swings land just before the answer at their index. */
function replayBattle(config: BattleConfig, rest: string): BattleState {
  const parts = rest.split("|");
  if (parts.length > 2) reject("bad_battle_format");
  const swings = list(parts[1] ?? "").map((s) => {
    if (s[0] !== "s") reject("bad_swing");
    const at = parseInteger(s.slice(1), "swing");
    if (at < 0) reject("bad_swing");
    return at;
  });
  if (swings.some((at, i) => i > 0 && at < swings[i - 1])) reject("bad_swing");

  const state = new BattleState(config);
  let next = 0;
  for (const entry of list(parts[0])) {
    while (next < swings.length && swings[next] <= state.index) { state.monsterSwing(); next++; }
    if (state.over) reject("input_after_end");
    const am = entry.split("@");
    if (am.length !== 2) reject("bad_answer");
    const ms = parseInteger(am[1], "think_ms");
    if (ms < 0) reject("bad_think_ms");
    state.answer(parseInteger(am[0], "answer"), ms);
  }
  for (; next < swings.length; next++) {
    if (state.over) reject("input_after_end");
    state.monsterSwing();
  }
  return state;
}

/** `<charm>,...|P<mask>,D<mask>,...` */
function replayCards(def: LevelDef, heat: number, rest: string, maxCharms: number): CardsState {
  const parts = rest.split("|");
  if (parts.length !== 2) reject("bad_cards_format");
  const charms = list(parts[0]).map((c) => parseInteger(c, "charm"));
  const offer = arcadeCharmOffer(def);
  if (charms.length > maxCharms || new Set(charms).size !== charms.length) reject("bad_charms");
  if (charms.some((c) => c < 0 || c >= CHARM_COUNT || !offer.includes(c))) reject("charm_not_offered");

  const state = new CardsState(arcadeCards(def, heat, charms));
  for (const action of list(parts[1])) {
    if (state.over) reject("input_after_end");
    const mask = parseInteger(action.slice(1), "mask");
    const ok = action[0] === "P" ? state.play(mask) !== null : action[0] === "D" ? state.discard(mask) : reject("bad_action");
    if (!ok) reject("illegal_action");
  }
  return state;
}

/** One char per input: a direction digit, or r for RESTART. */
function replayDash(def: LevelDef, heat: number, rest: string): DashState {
  if (!/^[0-3r]*$/.test(rest)) reject("bad_dash_format");
  const state = new DashState(arcadeDash(def, heat));
  for (const c of rest) {
    if (state.won) reject("input_after_end");
    if (c === "r") state.restart();
    else if (!state.move(Number(c))) reject("illegal_move");
  }
  return state;
}

/**
 * The client takes at most one action per beat, and the first beats are grace beats with no tick. A stuttering
 * device can skip beats, so more actions than this is a flag and not a rejection.
 */
const CRAWL_FREE_ACTIONS = 3;

/** `<dir><+|->` per action, `|` per beat. Input may trail the win: the screen finishes after a 70 ms hop. */
function replayCrawl(def: LevelDef, heat: number, rest: string): { state: CrawlState; flags: string[] } {
  if (!/^(?:[0-3][+-]|\|)*$/.test(rest)) reject("bad_crawl_format");
  const state = new CrawlState(arcadeCrawl(def, heat));
  let actions = 0, beats = 0;
  for (const token of rest.match(/[0-3][+-]|\|/g) ?? []) {
    if (state.lost) reject("input_after_end");
    if (token === "|") { beats++; state.tick(); }
    else { actions++; state.act(Number(token[0])); }
  }
  return { state, flags: actions > beats + CRAWL_FREE_ACTIONS ? ["crawl_few_beats"] : [] };
}

const WINNING_PREFIX = { battle: "B1:", cards: "C1:", dash: "D1:", crawl: "R1:", boss: "B1:" } as const;
const BOSS_SPLIT = "||C1:";

export function verifyArcadeProof(world: number, level: number, claimedStars: number, proof: string): ProofVerdict {
  if (!Number.isInteger(world) || world < 0 || world >= WORLD_COUNT) return { status: "rejected", reason: "bad_world" };
  if (!Number.isInteger(level) || level < 0 || level >= LEVELS_PER_WORLD) return { status: "rejected", reason: "bad_level" };
  const mode = LEVEL_LAYOUT[level];
  const prefix = WINNING_PREFIX[mode];
  if (!proof.startsWith(prefix)) return { status: "rejected", reason: "wrong_prefix" };
  const def = levelDef(world, level);
  let heat: number | undefined;
  let flags: string[] = [];
  /** A Battle without a rules version: a failed replay may just mean the card pool changed since. */
  let oldBattle = false;
  const failed = (reason: string, stars?: number): ProofVerdict =>
    oldBattle ? { status: "unverifiable", reason: "no_rules_version" } : { status: "rejected", reason, stars, heat };

  try {
    let stars: number;
    let won: boolean;
    if (mode === "boss") {
      const split = proof.indexOf(BOSS_SPLIT);
      if (split < 0) return { status: "rejected", reason: "bad_boss_format" };
      const first = splitHeat(proof.slice(prefix.length, split));
      const second = splitHeat(proof.slice(split + BOSS_SPLIT.length));
      if (!first || !second) return { status: "unverifiable", reason: "no_heat" };
      if (first.heat !== second.heat) reject("heat_changed");
      if (first.rules !== second.rules) reject("rules_changed");
      if (otherRules(first.rules)) return { status: "unverifiable", reason: "other_rules" };
      heat = first.heat;
      oldBattle = first.rules === undefined;
      const battle = replayBattle(arcadeBattle(def, heat), first.rest);
      const cards = replayCards(def, heat, second.rest, 2);
      won = battle.won && cards.won;
      stars = Math.min(battle.stars, cards.stars);
    } else {
      const body = splitHeat(proof.slice(prefix.length));
      if (!body) return { status: "unverifiable", reason: "no_heat" };
      if (otherRules(body.rules)) return { status: "unverifiable", reason: "other_rules" };
      heat = body.heat;
      if (mode === "battle") {
        oldBattle = body.rules === undefined;
        const state = replayBattle(arcadeBattle(def, heat), body.rest);
        won = state.won;
        stars = state.stars;
      } else if (mode === "cards") {
        const state = replayCards(def, heat, body.rest, 1);
        won = state.won;
        stars = state.stars;
      } else if (mode === "dash") {
        const state = replayDash(def, heat, body.rest);
        won = state.won;
        stars = state.stars;
      } else {
        const crawl = replayCrawl(def, heat, body.rest);
        won = crawl.state.won;
        stars = crawl.state.stars;
        flags = crawl.flags;
      }
    }
    if (!won) return failed("not_won", 0);
    if (claimedStars > stars) return failed("stars_inflated", stars);
    return { status: "verified", stars, heat, flags };
  } catch (e) {
    if (e instanceof ProofError) return failed(e.message);
    throw e;
  }
}
