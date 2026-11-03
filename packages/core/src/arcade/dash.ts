/** Port of Ronriku.Domain.Arcade.DashLevel / DashState (C#): ice dash, solved by BFS so every level has a par. */
import { DeterministicRandom } from "../rng.js";
import { DIRECTIONS } from "./challenges.js";

export const DASH_WIDTH = 7;
export const DASH_HEIGHT = 9;
const FLOOR = 0, WALL = 1, SPIKE = 2;

export interface DashLevel {
  seed: bigint;
  tiles: number[];
  start: number;
  exit: number;
  gems: number[];
  par: number;
}

export interface DashSlide { length: number; end: number; gems: number; dead: boolean; won: boolean }

const allGems = (level: DashLevel) => (1 << level.gems.length) - 1;

export function dashSlide(level: DashLevel, from: number, gems: number, dir: number): DashSlide {
  const slide: DashSlide = { length: 0, end: from, gems, dead: false, won: false };
  const [dx, dy] = DIRECTIONS[dir];
  let x = from % DASH_WIDTH, y = Math.floor(from / DASH_WIDTH);
  for (;;) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= DASH_WIDTH || ny >= DASH_HEIGHT) break;
    const next = nx + DASH_WIDTH * ny;
    if (level.tiles[next] === WALL) break;
    x = nx;
    y = ny;
    slide.length++;
    slide.end = next;
    if (level.tiles[next] === SPIKE) {
      slide.dead = true;
      break;
    }
    const gem = level.gems.indexOf(next);
    if (gem >= 0) slide.gems |= 1 << gem;
    if (next === level.exit && slide.gems === allGems(level)) {
      slide.won = true;
      break;
    }
  }
  return slide;
}

/** Minimum moves to win, or -1. */
export function solveDash(level: DashLevel): number {
  const seen = new Set<number>([level.start * 64]);
  const queue: [number, number, number][] = [[level.start, 0, 0]];
  for (let head = 0; head < queue.length; head++) {
    const [pos, gems, depth] = queue[head];
    for (let dir = 0; dir < 4; dir++) {
      const slide = dashSlide(level, pos, gems, dir);
      if (slide.length === 0 || slide.dead) continue;
      if (slide.won) return depth + 1;
      const key = slide.end * 64 + slide.gems;
      if (!seen.has(key)) {
        seen.add(key);
        queue.push([slide.end, slide.gems, depth + 1]);
      }
    }
    if (depth > 20) break;
  }
  return -1;
}

function freeCell(rng: DeterministicRandom, tiles: number[], avoid: number): number {
  for (;;) {
    const c = rng.nextInt(tiles.length);
    if (tiles[c] === FLOOR && c !== avoid) return c;
  }
}

export function generateDash(seed: bigint, tier: number): DashLevel {
  const rng = new DeterministicRandom(seed);
  const gemCount = tier > 0 ? 3 : 2;
  const minPar = tier > 0 ? 6 : 4;
  const maxPar = tier > 0 ? 12 : 9;
  for (let attempt = 0; attempt < 2000; attempt++) {
    const tiles = new Array<number>(DASH_WIDTH * DASH_HEIGHT).fill(FLOOR);
    const walls = 9 + rng.nextInt(6);
    for (let i = 0; i < walls; i++) tiles[rng.nextInt(tiles.length)] = WALL;
    const spikes = tier > 0 ? 2 + rng.nextInt(3) : rng.nextInt(2);
    for (let i = 0; i < spikes; i++) {
      const s = rng.nextInt(tiles.length);
      if (tiles[s] === FLOOR) tiles[s] = SPIKE;
    }
    const start = freeCell(rng, tiles, -1);
    const exit = freeCell(rng, tiles, start);
    const gems: number[] = [];
    let ok = true;
    for (let g = 0; g < gemCount && ok; g++) {
      const cell = freeCell(rng, tiles, start);
      if (cell === exit || gems.includes(cell)) ok = false;
      gems.push(cell);
    }
    if (!ok) continue;
    const level: DashLevel = { seed, tiles, start, exit, gems, par: 0 };
    const par = solveDash(level);
    if (par < minPar || par > maxPar) continue;
    return { ...level, par };
  }
  throw new Error(`dash generator exhausted for seed ${seed}`);
}

export class DashState {
  pos: number;
  gems = 0;
  moves = 0;
  deaths = 0;
  won = false;

  constructor(readonly level: DashLevel) {
    this.pos = level.start;
  }

  /** False when the slide goes nowhere, which the client never logs. */
  move(dir: number): boolean {
    if (this.won) return false;
    const slide = dashSlide(this.level, this.pos, this.gems, dir);
    if (slide.length === 0) return false;
    this.moves++;
    if (slide.dead) {
      this.deaths++;
      this.pos = this.level.start;
      this.gems = 0;
      return true;
    }
    this.pos = slide.end;
    this.gems = slide.gems;
    this.won = slide.won;
    return true;
  }

  restart(): void {
    this.pos = this.level.start;
    this.gems = 0;
    this.moves = 0;
  }

  /** Par → 3, par+3 → 2, else 1 (RESTART zeroes the count; spikes keep it). */
  get stars() { return !this.won ? 0 : this.moves <= this.level.par ? 3 : this.moves <= this.level.par + 3 ? 2 : 1; }
}
