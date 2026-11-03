/**
 * Port of Ronriku.Domain.Arcade.Challenges (C#), the source of truth: micro-challenges thrown at the
 * hero during battles. The call order on the generator is part of the contract, so keep it line for line.
 */
import { DeterministicRandom } from "../rng.js";

export const ChallengeKind = {
  Next: 0, Sum: 2, Memory: 3, Mirror: 4, Arrows: 5, Scales: 6, Classic: 7, Lines: 8,
} as const;
export type ChallengeKind = (typeof ChallengeKind)[keyof typeof ChallengeKind];

const CIRCLE_TO_DIAMOND = 4; // Token.ShapeCount - 1: arrows only appear when rotation varies
const ARROW = 4;
const SHAPE_COUNT = 5;
const COLOR_COUNT = 5;
export const ARROW_SIZE = 4;
export const MEMORY_SIZE = 4;
/** Challenge.Items[0] of a BIG CARD that plays the checkmate puzzle. */
export const MATE_TRIAL = 3;

/** C# Challenges.Directions: 0 up, 1 right, 2 down, 3 left. */
export const DIRECTIONS: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export const makeToken = (shape: number, color: number, count = 1, rotation = 0) =>
  shape | (color << 3) | ((count - 1) << 6) | ((rotation & 3) << 8);
const tokenShape = (t: number) => t & 7;
const tokenColor = (t: number) => (t >> 3) & 7;
const tokenCount = (t: number) => ((t >> 6) & 3) + 1;
const tokenRotation = (t: number) => (t >> 8) & 3;

export interface Challenge {
  kind: ChallengeKind;
  seed: bigint;
  tier: number;
  items: number[];
  options: number[];
  answer: number;
  target: number;
  pick: number;
  groups: number[][];
}

const challenge = (kind: ChallengeKind, seed: bigint, tier: number, items: number[], options: number[], answer: number,
  target = 0, pick = 0, groups: number[][] = []): Challenge => ({ kind, seed, tier, items, options, answer, target, pick, groups });

export function popCount(v: number): number {
  let c = 0;
  while (v !== 0) { v &= v - 1; c++; }
  return c;
}

export function generateChallenge(kind: ChallengeKind, seed: bigint, tier: number): Challenge {
  const rng = new DeterministicRandom(seed);
  switch (kind) {
    case ChallengeKind.Next: return next(rng, seed, tier);
    case ChallengeKind.Sum: return sum(rng, seed, tier);
    case ChallengeKind.Memory: return memory(rng, seed, tier);
    case ChallengeKind.Mirror: return mirror(rng, seed, tier);
    case ChallengeKind.Arrows: return arrows(rng, seed, tier);
    case ChallengeKind.Classic: return challenge(ChallengeKind.Classic, seed, tier, [rng.nextInt(3)], [], 1);
    case ChallengeKind.Lines: return lines(rng, seed, tier);
    default: return scales(rng, seed, tier);
  }
}

/**
 * BIG CARD · CHECKMATE. Which bank game it deals is cosmetic to the rules (like every big card it is judged by
 * answer 1 = solved), so the chess engine stays in C# and Items[1] is not filled in here.
 */
export const generateMate = (seed: bigint, tier: number, choices: boolean): Challenge =>
  challenge(ChallengeKind.Classic, seed, tier, [MATE_TRIAL, 0, choices ? 1 : 0], [], 1);

export const isChallengeCorrect = (c: Challenge, answer: number) =>
  c.kind === ChallengeKind.Sum ? checkSum(c, answer) : answer === c.answer;

function cycle(rng: DeterministicRandom, range: number, start: number): number[] {
  const length = 2 + rng.nextInt(2);
  const out = new Array<number>(length).fill(0);
  out[0] = start;
  for (let i = 1; i < length; i++) {
    let v: number;
    do v = rng.nextInt(range); while (out.slice(0, i).includes(v));
    out[i] = v;
  }
  return out;
}

function next(rng: DeterministicRandom, seed: bigint, tier: number): Challenge {
  const shape = rng.nextInt(CIRCLE_TO_DIAMOND);
  const color = rng.nextInt(COLOR_COUNT);
  let shapeCycle = [shape];
  let colorCycle = [color];
  let countCycle = [1];
  let rotationStep = 0;

  const first = rng.nextInt(4);
  const second = tier > 0 ? (first + 1 + rng.nextInt(3)) % 4 : -1;
  for (const attribute of [first, second]) {
    switch (attribute) {
      case 0: colorCycle = cycle(rng, COLOR_COUNT, color); break;
      case 1: shapeCycle = cycle(rng, CIRCLE_TO_DIAMOND, shape); break;
      case 2: countCycle = rng.nextInt(2) === 0 ? [1, 2, 3] : [1, 2]; break;
      case 3: rotationStep = 1; break;
    }
  }
  if (rotationStep !== 0) shapeCycle = [ARROW];

  const shown = 5;
  const startRotation = rng.nextInt(4);
  const tokenAt = (i: number) => makeToken(shapeCycle[i % shapeCycle.length], colorCycle[i % colorCycle.length],
    countCycle[i % countCycle.length], startRotation + rotationStep * i);

  const items = Array.from({ length: shown }, (_, i) => tokenAt(i));
  const correct = tokenAt(shown);

  const options = [correct];
  let guard = 0;
  while (options.length < 3 && guard++ < 64) {
    let s = tokenShape(correct), c = tokenColor(correct), n = tokenCount(correct), r = tokenRotation(correct);
    switch (rng.nextInt(4)) {
      case 0: c = (c + 1 + rng.nextInt(COLOR_COUNT - 1)) % COLOR_COUNT; break;
      case 1: if (s !== ARROW) s = (s + 1 + rng.nextInt(SHAPE_COUNT - 2)) % (SHAPE_COUNT - 1); else r = (r + 2) % 4; break;
      case 2: n = n % 3 + 1; break;
      case 3: if (s === ARROW) r = (r + 1 + rng.nextInt(3)) % 4; else n = (n + 1) % 3 + 1; break;
    }
    const candidate = makeToken(s, c, n, r);
    if (!options.includes(candidate)) options.push(candidate);
  }
  return shuffled(ChallengeKind.Next, seed, tier, items, options, rng);
}

const sumOf = (tiles: number[], mask: number) => tiles.reduce((total, t, i) => (mask & (1 << i) ? total + t : total), 0);

/** Sum answers are judged by value, not identity: any selection of the right size and total counts. */
export const checkSum = (c: Challenge, mask: number) => popCount(mask) === c.pick && sumOf(c.items, mask) === c.target;

function countSubsets(items: number[], pick: number, target: number): number {
  let count = 0;
  for (let mask = 0; mask < 1 << items.length; mask++)
    if (popCount(mask) === pick && sumOf(items, mask) === target) count++;
  return count;
}

function sum(rng: DeterministicRandom, seed: bigint, tier: number): Challenge {
  const tiles = tier > 0 ? 6 : 5;
  const pick = tier > 0 ? 3 : 2;
  for (let attempt = 0; attempt < 200; attempt++) {
    const items = Array.from({ length: tiles }, () => 1 + rng.nextInt(9));
    let answer = 0;
    while (popCount(answer) < pick) answer |= 1 << rng.nextInt(tiles);
    const target = sumOf(items, answer);
    if (countSubsets(items, pick, target) === 1)
      return challenge(ChallengeKind.Sum, seed, tier, items, [], answer, target, pick);
  }
  const fallback = tier > 0 ? [1, 2, 4, 8, 3, 5] : [1, 2, 4, 8, 3];
  const mask = 1 | (1 << 3) | (tier > 0 ? 1 << 1 : 0);
  return challenge(ChallengeKind.Sum, seed, tier, fallback, [], mask, sumOf(fallback, mask), pick);
}

function memory(rng: DeterministicRandom, seed: bigint, tier: number): Challenge {
  const lit = tier > 0 ? 5 : 4;
  let mask = 0;
  while (popCount(mask) < lit) mask |= 1 << rng.nextInt(MEMORY_SIZE * MEMORY_SIZE);
  return challenge(ChallengeKind.Memory, seed, tier, [], [], mask, 0, lit);
}

export function mirrorHalf(half: number): number {
  let result = 0;
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 2; x++)
      if (half & (1 << (x + 2 * y))) result |= 1 << ((1 - x) + 2 * y);
  return result;
}

function mirror(rng: DeterministicRandom, seed: bigint, tier: number): Challenge {
  let left: number;
  do left = rng.nextInt(256); while (popCount(left) < 3 || popCount(left) > 6 || mirrorHalf(left) === left);
  const correct = mirrorHalf(left);
  const options = [correct, left];
  let guard = 0;
  while (options.length < 3 && guard++ < 64) {
    let flipped = correct ^ (1 << rng.nextInt(8));
    if (tier > 0) flipped ^= 1 << rng.nextInt(8);
    if (flipped !== 0 && !options.includes(flipped)) options.push(flipped);
  }
  return shuffled(ChallengeKind.Mirror, seed, tier, [left], options, rng);
}

function pointsOut(dirs: number[], cell: number): boolean {
  const [dx, dy] = DIRECTIONS[dirs[cell]];
  const x = cell % ARROW_SIZE + dx, y = Math.floor(cell / ARROW_SIZE) + dy;
  return x < 0 || y < 0 || x >= ARROW_SIZE || y >= ARROW_SIZE;
}

function isEdge(cell: number): boolean {
  const x = cell % ARROW_SIZE, y = Math.floor(cell / ARROW_SIZE);
  return x === 0 || y === 0 || x === ARROW_SIZE - 1 || y === ARROW_SIZE - 1;
}

/** The last cell inside the board before the ball leaves (-1 on a loop) and the steps taken. */
function followArrows(dirs: number[], start: number): { exit: number; steps: number } {
  let cell = start, steps = 0;
  const seen = new Array<boolean>(dirs.length).fill(false);
  for (;;) {
    if (seen[cell]) return { exit: -1, steps };
    seen[cell] = true;
    const [dx, dy] = DIRECTIONS[dirs[cell]];
    const x = cell % ARROW_SIZE + dx, y = Math.floor(cell / ARROW_SIZE) + dy;
    if (x < 0 || y < 0 || x >= ARROW_SIZE || y >= ARROW_SIZE) return { exit: cell, steps };
    cell = x + ARROW_SIZE * y;
    steps++;
  }
}

function arrows(rng: DeterministicRandom, seed: bigint, tier: number): Challenge {
  const minSteps = tier > 0 ? 6 : 4;
  for (let attempt = 0; attempt < 3000; attempt++) {
    const dirs = Array.from({ length: ARROW_SIZE * ARROW_SIZE }, () => rng.nextInt(4));
    const start = rng.nextInt(dirs.length);
    const { exit, steps } = followArrows(dirs, start);
    if (exit < 0 || steps < minSteps || steps > minSteps + 5) continue;

    const options = [exit];
    const exits: number[] = [];
    for (let cell = 0; cell < dirs.length; cell++)
      if (cell !== exit && cell !== start && pointsOut(dirs, cell)) exits.push(cell);
    while (options.length < 3 && exits.length > 0) {
      const k = rng.nextInt(exits.length);
      options.push(exits[k]);
      exits.splice(k, 1);
    }
    let guard = 0;
    while (options.length < 3 && guard++ < 64) {
      const cell = rng.nextInt(dirs.length);
      if (!options.includes(cell) && cell !== start && isEdge(cell)) options.push(cell);
    }
    options.sort((a, b) => a - b);
    return challenge(ChallengeKind.Arrows, seed, tier, dirs, options, options.indexOf(exit), start);
  }
  return challenge(ChallengeKind.Arrows, seed, tier, new Array<number>(ARROW_SIZE * ARROW_SIZE).fill(1), [3, 7, 11], 0, 0);
}

function scales(rng: DeterministicRandom, seed: bigint, tier: number): Challenge {
  const b = 2 + rng.nextInt(2);
  const c = b + 1 + rng.nextInt(2);
  const clues = [[1, ...new Array<number>(b).fill(0)]];
  let question: number[];
  if (tier === 0) {
    question = rng.nextInt(2) === 0 ? [1, 1] : [1, 0];
  } else {
    clues.push([2, 1, ...new Array<number>(c - b).fill(0)]);
    question = rng.nextInt(2) === 0 ? [2, 1] : [2, 0];
  }
  const answer = question.reduce((total, shape) => total + (shape === 0 ? 1 : shape === 1 ? b : c), 0);
  const options = [answer, answer + 1, answer - 1];
  if (rng.nextInt(2) === 0) options[2] = answer + 2;
  options.sort((x, y) => x - y);
  return challenge(ChallengeKind.Scales, seed, tier, question, options, options.indexOf(answer), 0, clues.length, clues);
}

function lineEnd(masks: number[], count: number, start: number): { slot: number; crossings: number } {
  let slot = start, crossings = 0;
  for (const mask of masks) {
    if (slot < count - 1 && mask & (1 << slot)) { slot++; crossings++; }
    else if (slot > 0 && mask & (1 << (slot - 1))) { slot--; crossings++; }
  }
  return { slot, crossings };
}

function lines(rng: DeterministicRandom, seed: bigint, tier: number): Challenge {
  const n = tier > 0 ? 4 : 3;
  const steps = tier > 0 ? 5 : 4;
  const minCrossings = tier > 0 ? 3 : 2;
  for (let attempt = 0; attempt < 500; attempt++) {
    const masks = new Array<number>(steps).fill(0);
    for (let s = 0; s < steps; s++) {
      let mask = 0;
      for (let i = 0; i < n - 1; i++)
        if (rng.nextInt(2) === 0) { mask |= 1 << i; i++; }
      if (mask === 0) mask = 1 << rng.nextInt(n - 1);
      masks[s] = mask;
    }
    const star = rng.nextInt(n);
    let answer = -1;
    for (let start = 0; start < n; start++)
      if (lineEnd(masks, n, start).slot === star) answer = start;
    if (answer === star || lineEnd(masks, n, answer).crossings < minCrossings) continue;
    return challenge(ChallengeKind.Lines, seed, tier, masks, Array.from({ length: n }, (_, i) => i), answer, star, n);
  }
  return challenge(ChallengeKind.Lines, seed, tier, [1, 2, 1, 2], [0, 1, 2], 0, 1, 3);
}

function shuffled(kind: ChallengeKind, seed: bigint, tier: number, items: number[], options: number[], rng: DeterministicRandom): Challenge {
  const correct = options[0];
  for (let i = options.length - 1; i > 0; i--) {
    const j = rng.nextInt(i + 1);
    [options[i], options[j]] = [options[j], options[i]];
  }
  return challenge(kind, seed, tier, items, options, options.indexOf(correct));
}
