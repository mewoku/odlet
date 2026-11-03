/** Port of Ronriku.Domain.Arcade.BattleState (C#): pure battle rules, replayable from a proof. */
import { mix } from "../daily/index.js";
import { DeterministicRandom } from "../rng.js";
import { ChallengeKind, generateChallenge, generateMate, isChallengeCorrect, type Challenge } from "./challenges.js";

export interface BattleConfig {
  seed: bigint;
  monsterHp: number;
  attackMs: number;
  hearts: number;
  tier: number;
  pool: ChallengeKind[];
  /** The first big card is CHECKMATE (C# MatePuzzle >= 0). */
  mate: boolean;
  mateChoices: boolean;
  heat: number;
}

export const BATTLE_BASE_CHIPS = 10;
const MAX_SPEED_BONUS = 10;
const FAST_MS = 2500;
const SLOW_MS = 9000;
const MAX_MULT = 6;
const HEAT_COMBO = 3;
const HARD_BONUS = 5;
const BIG_CARD_EVERY = 4;
const BIG_CARD_CHIPS = 30;

/** C# Math.Round: midpoints go to the even neighbour, unlike JS Math.round. */
export function roundHalfEven(x: number): number {
  return Math.abs(x % 1) === 0.5 ? 2 * Math.round(x / 2) : Math.round(x);
}

/** World pools grow one kind per world. */
export function battlePool(world: number): ChallengeKind[] {
  const pool: ChallengeKind[] = [ChallengeKind.Next, ChallengeKind.Sum, ChallengeKind.Memory];
  if (world >= 1) pool.push(ChallengeKind.Mirror);
  if (world >= 2) pool.push(ChallengeKind.Arrows);
  if (world >= 3) pool.push(ChallengeKind.Scales);
  if (world >= 4) pool.push(ChallengeKind.Lines);
  return pool;
}

export function speedBonus(ms: number): number {
  if (ms <= FAST_MS) return MAX_SPEED_BONUS;
  if (ms >= SLOW_MS) return 0;
  return roundHalfEven((MAX_SPEED_BONUS * (SLOW_MS - ms)) / (SLOW_MS - FAST_MS));
}

export class BattleState {
  hp: number;
  hearts: number;
  combo = 0;
  bestCombo = 0;
  index = 0;
  monsterSwings = 0;
  currentHard = false;
  current: Challenge;
  private lastKind = -1;

  constructor(readonly config: BattleConfig) {
    this.hp = config.monsterHp;
    this.hearts = config.hearts;
    this.current = this.make(0);
  }

  get won() { return this.hp <= 0; }
  get lost() { return this.hearts <= 0 && this.hp > 0; }
  get over() { return this.won || this.lost; }
  get stars() { return this.won ? Math.max(1, Math.min(3, this.hearts)) : 0; }

  private make(index: number): Challenge {
    const { seed, pool, tier, mate, mateChoices } = this.config;
    const rng = new DeterministicRandom(mix(seed, BigInt(2000 + index)));
    let pick = rng.nextInt(pool.length);
    if (pool.length > 1 && pick === this.lastKind) pick = (pick + 1 + rng.nextInt(pool.length - 1)) % pool.length;
    this.lastKind = pick;
    if (index % BIG_CARD_EVERY === BIG_CARD_EVERY - 1) {
      this.currentHard = false;
      const bigSeed = mix(seed, BigInt(1000 + index));
      if (mate && index === BIG_CARD_EVERY - 1) return generateMate(bigSeed, tier, mateChoices);
      return generateChallenge(ChallengeKind.Classic, bigSeed, tier);
    }
    this.currentHard = this.combo >= HEAT_COMBO;
    return generateChallenge(pool[pick], mix(seed, BigInt(1000 + index)), this.currentHard ? 1 : tier);
  }

  answer(answer: number, thinkMs: number): void {
    if (this.over) throw new Error("battle over");
    const big = this.current.kind === ChallengeKind.Classic;
    if (isChallengeCorrect(this.current, answer)) {
      const chips = (big ? BIG_CARD_CHIPS : BATTLE_BASE_CHIPS + (this.currentHard ? HARD_BONUS : 0)) + speedBonus(thinkMs);
      const mult = Math.min(MAX_MULT, 1 + this.combo);
      this.hp = Math.max(0, this.hp - chips * mult);
      this.combo++;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
    } else {
      // A missed BIG CARD only breaks the combo; small cards also cost a heart.
      this.combo = 0;
      if (!big) this.hearts--;
    }
    this.index++;
    if (!this.over) this.current = this.make(this.index);
  }

  monsterSwing(): void {
    if (this.over) return;
    this.monsterSwings++;
    this.hearts--;
    this.combo = 0;
  }
}
