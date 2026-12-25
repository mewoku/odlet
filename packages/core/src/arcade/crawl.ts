/** Port of Ronriku.Domain.Arcade.CrawlLevel / CrawlState (C#): beat crawl, every monster acts on the beat. */
import { DeterministicRandom } from "../rng.js";
import { DIRECTIONS } from "./challenges.js";

export const CRAWL_WIDTH = 7;
export const CRAWL_HEIGHT = 9;
const SLIME = 0, BAT = 1, SKELETON = 2;
const MAX_HEARTS = 3;

export interface Enemy { kind: number; pos: number; hp: number; dir: number }

export interface CrawlLevel {
  seed: bigint;
  walls: boolean[];
  start: number;
  stairs: number;
  enemies: Enemy[];
}

/** Neighbouring cell in a direction (0 up, 1 right, 2 down, 3 left) or -1 off the board. */
export function crawlStep(cell: number, dir: number): number {
  const [dx, dy] = DIRECTIONS[dir];
  const x = cell % CRAWL_WIDTH + dx, y = Math.floor(cell / CRAWL_WIDTH) + dy;
  if (x < 0 || y < 0 || x >= CRAWL_WIDTH || y >= CRAWL_HEIGHT) return -1;
  return x + CRAWL_WIDTH * y;
}

const distance = (a: number, b: number) =>
  Math.abs(a % CRAWL_WIDTH - b % CRAWL_WIDTH) + Math.abs(Math.floor(a / CRAWL_WIDTH) - Math.floor(b / CRAWL_WIDTH));

function connected(walls: boolean[], from: number): boolean {
  const seen = new Array<boolean>(walls.length).fill(false);
  const stack = [from];
  seen[from] = true;
  let reached = 1;
  while (stack.length > 0) {
    const c = stack.pop()!;
    for (let d = 0; d < 4; d++) {
      const n = crawlStep(c, d);
      if (n < 0 || walls[n] || seen[n]) continue;
      seen[n] = true;
      reached++;
      stack.push(n);
    }
  }
  return reached === walls.filter((w) => !w).length;
}

export function generateCrawl(seed: bigint, tier: number): CrawlLevel {
  const rng = new DeterministicRandom(seed);
  const enemyCount = tier > 0 ? 5 : 3;
  for (let attempt = 0; attempt < 500; attempt++) {
    const walls = new Array<boolean>(CRAWL_WIDTH * CRAWL_HEIGHT).fill(false);
    const pillars = 6 + rng.nextInt(6);
    for (let i = 0; i < pillars; i++) {
      const x = 1 + rng.nextInt(CRAWL_WIDTH - 2), y = 1 + rng.nextInt(CRAWL_HEIGHT - 3);
      walls[x + CRAWL_WIDTH * y] = true;
    }
    const start = 1 + rng.nextInt(CRAWL_WIDTH - 2) + CRAWL_WIDTH * (CRAWL_HEIGHT - 1);
    const stairs = 1 + rng.nextInt(CRAWL_WIDTH - 2);
    if (walls[start] || walls[stairs]) continue;
    if (!connected(walls, start)) continue;

    const enemies: Enemy[] = [];
    let guard = 0;
    while (enemies.length < enemyCount && guard++ < 200) {
      const cell = rng.nextInt(walls.length);
      if (walls[cell] || cell === start || cell === stairs || distance(cell, start) < 4) continue;
      if (enemies.some((e) => e.pos === cell)) continue;
      const kind = enemies.length % 3;
      enemies.push({ kind, pos: cell, hp: kind === SKELETON && tier > 0 ? 2 : 1, dir: kind === BAT ? rng.nextInt(4) : 0 });
    }
    if (enemies.length < enemyCount) continue;
    return { seed, walls, start, stairs, enemies };
  }
  throw new Error("crawl generator exhausted");
}

export class CrawlState {
  hero: number;
  hearts = MAX_HEARTS;
  beat = 0;
  coins = 0;
  moves = 0;
  won = false;
  enemies: Enemy[];

  constructor(readonly level: CrawlLevel) {
    this.hero = level.start;
    this.enemies = level.enemies.map((e) => ({ ...e }));
  }

  get lost() { return this.hearts <= 0; }
  get stairsOpen() { return this.enemies.length === 0; }
  get stars() { return !this.won ? 0 : Math.max(1, this.hearts); }

  private blocked(cell: number) { return cell < 0 || this.level.walls[cell]; }
  private enemyAt(cell: number) { return this.enemies.find((e) => e.pos === cell); }

  act(dir: number): void {
    if (this.won || this.lost) return;
    const target = crawlStep(this.hero, dir);
    if (this.blocked(target)) return;
    const enemy = this.enemyAt(target);
    if (enemy) {
      enemy.hp--;
      if (enemy.hp > 0) return;
      this.enemies.splice(this.enemies.indexOf(enemy), 1);
      this.coins++;
      return;
    }
    this.hero = target;
    this.moves++;
    if (this.stairsOpen && this.hero === this.level.stairs) this.won = true;
  }

  private intent(e: Enemy, beat: number): number {
    if (e.kind === SLIME) return beat % 2 === 0 ? e.dir : -1;
    if (e.kind === BAT) return e.dir;
    if (beat % 2 === 0) return -1;
    const hx = this.hero % CRAWL_WIDTH, hy = Math.floor(this.hero / CRAWL_WIDTH);
    const ex = e.pos % CRAWL_WIDTH, ey = Math.floor(e.pos / CRAWL_WIDTH);
    const horizontal = hx > ex ? 1 : hx < ex ? 3 : -1;
    const vertical = hy > ey ? 2 : hy < ey ? 0 : -1;
    const first = Math.abs(hx - ex) >= Math.abs(hy - ey) ? horizontal : vertical;
    const second = first === horizontal ? vertical : horizontal;
    const free = (dir: number) => {
      const cell = crawlStep(e.pos, dir);
      return !this.blocked(cell) && this.enemyAt(cell) === undefined;
    };
    if (first >= 0 && free(first)) return first;
    if (second >= 0 && free(second)) return second;
    return first;
  }

  /** Advances one beat: every monster acts. */
  tick(): void {
    if (this.won || this.lost) return;
    this.beat++;
    for (const e of this.enemies) {
      const dir = this.intent(e, this.beat);
      if (dir < 0) continue;
      const target = crawlStep(e.pos, dir);
      if (target === this.hero) {
        this.hearts--;
        continue;
      }
      if (this.blocked(target) || this.enemyAt(target)) {
        if (e.kind === SLIME) e.dir = e.dir === 0 ? 2 : 0;
        else if (e.kind === BAT) e.dir = (e.dir + 1) % 4;
        continue;
      }
      e.pos = target;
    }
  }
}
