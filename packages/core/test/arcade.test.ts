import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  BattleState, CardsState, ChallengeKind, CrawlState, DashState, LEVEL_LAYOUT, MATE_TRIAL, arcadeBattle, arcadeCards, arcadeCharmOffer,
  arcadeCrawl, arcadeDash, crawlStep, generateChallenge, levelDef, roundHalfEven, verifyArcadeProof, type ChallengeKind as Kind,
} from "../src/index.js";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "fixtures");
const fixture = JSON.parse(readFileSync(join(dir, "arcade.json"), "utf8"));

interface Run { world: number; level: number; heat: number; proof: string; won: boolean; stars: number }

const after = (proof: string, skip = 1) => proof.split("|").slice(skip).join("|");

/** First step of a shortest walk to the nearest monster, or to the stairs once the room is clear. */
function stepToward(state: CrawlState): number {
  const goals = new Set(state.enemies.map((e) => e.pos));
  if (goals.size === 0) goals.add(state.level.stairs);
  const seen = new Set([state.hero]);
  const queue: [number, number][] = [[state.hero, -1]];
  for (let head = 0; head < queue.length; head++) {
    const [cell, first] = queue[head];
    for (let dir = 0; dir < 4; dir++) {
      const next = crawlStep(cell, dir);
      if (next < 0 || state.level.walls[next] || seen.has(next)) continue;
      seen.add(next);
      const step = first < 0 ? dir : first;
      if (goals.has(next)) return step;
      queue.push([next, step]);
    }
  }
  throw new Error("no route");
}

describe("arcade.json challenges", () => {
  it("has rows", () => expect(fixture.challenges.length).toBe(400));
  it("every card matches C#", () => {
    for (const row of fixture.challenges) {
      const c = generateChallenge(row.kind as Kind, BigInt(row.seed), row.tier);
      expect({ ...c, seed: String(c.seed) }).toEqual(row);
    }
  });
});

describe("arcade.json levels", () => {
  it.each(fixture.levels as { world: number; level: number; mode: string; seed: string; offer: number[] }[])("w$world l$level", (row) => {
    const def = levelDef(row.world, row.level);
    expect(String(def.seed)).toBe(row.seed);
    expect(LEVEL_LAYOUT[row.level]).toBe(row.mode);
    expect(arcadeCharmOffer(def)).toEqual(row.offer);
  });
});

describe("arcade.json dash", () => {
  it("covers wins and losses", () => {
    expect(fixture.dash.length).toBe(50);
    expect(new Set(fixture.dash.map((r: Run) => r.won)).size).toBe(2);
  });
  it("levels and runs match C#", () => {
    for (const row of fixture.dash) {
      const level = arcadeDash(levelDef(row.world, row.level), row.heat);
      expect({ tiles: level.tiles, start: level.start, exit: level.exit, gems: level.gems, par: level.par })
        .toEqual({ tiles: row.tiles, start: row.start, exit: row.exit, gems: row.gems, par: row.par });
      const state = new DashState(level);
      for (const c of after(row.proof)) {
        if (c === "r") state.restart();
        else state.move(Number(c));
      }
      expect({ pos: state.pos, gemMask: state.gems, moves: state.moves, deaths: state.deaths, won: state.won, stars: state.stars })
        .toEqual({ pos: row.pos, gemMask: row.gemMask, moves: row.moves, deaths: row.deaths, won: row.won, stars: row.stars });
    }
  });
});

describe("arcade.json crawl", () => {
  it("levels and runs match C#", () => {
    expect(fixture.crawl.length).toBe(50);
    expect(new Set(fixture.crawl.map((r: Run) => r.won)).size).toBe(2);
    for (const row of fixture.crawl) {
      const level = arcadeCrawl(levelDef(row.world, row.level), row.heat);
      expect({ walls: level.walls.map(Number), start: level.start, stairs: level.stairs, enemies: level.enemies.map((e) => [e.kind, e.pos, e.hp, e.dir]) })
        .toEqual({ walls: row.walls, start: row.start, stairs: row.stairs, enemies: row.startEnemies });
      const state = new CrawlState(level);
      for (const token of after(row.proof).match(/[0-3][+-]|\|/g) ?? []) {
        if (token === "|") state.tick();
        else state.act(Number(token[0]));
      }
      expect({ hero: state.hero, hearts: state.hearts, beat: state.beat, coins: state.coins, moves: state.moves, won: state.won, stars: state.stars, enemies: state.enemies.map((e) => [e.kind, e.pos, e.hp, e.dir]) })
        .toEqual({ hero: row.hero, hearts: row.hearts, beat: row.beat, coins: row.coins, moves: row.moves, won: row.won, stars: row.stars, enemies: row.enemies });
    }
  });
});

describe("arcade.json cards", () => {
  it("runs match C#, wins and losses both covered", () => {
    expect(new Set(fixture.cards.map((r: Run) => r.won)).size).toBe(2);
    for (const row of fixture.cards) {
      const config = arcadeCards(levelDef(row.world, row.level), row.heat, row.charms);
      expect(config.target).toBe(row.target);
      const state = new CardsState(config);
      expect(state.hand.map((c) => c.id)).toEqual(row.openingHand);
      for (const action of (row.proof as string).split("|")[2].split(",").filter(Boolean)) {
        const mask = Number(action.slice(1));
        const ok = action[0] === "P" ? state.play(mask) !== null : state.discard(mask);
        expect(ok).toBe(true);
      }
      expect({ score: state.score, handsLeft: state.handsLeft, discardsLeft: state.discardsLeft, hand: state.hand.map((c) => c.id), won: state.won, stars: state.stars })
        .toEqual({ score: row.score, handsLeft: row.handsLeft, discardsLeft: row.discardsLeft, hand: row.hand, won: row.won, stars: row.stars });
    }
  });
});

describe("arcade.json battles", () => {
  it("configs, card sequences and runs match C#", () => {
    expect(new Set(fixture.battles.map((r: Run) => r.won)).size).toBe(2);
    for (const row of fixture.battles) {
      const config = arcadeBattle(levelDef(row.world, row.level), row.heat);
      expect({ monsterHp: config.monsterHp, attackMs: config.attackMs, tier: config.tier })
        .toEqual({ monsterHp: row.monsterHp, attackMs: row.attackMs, tier: row.tier });
      const state = new BattleState(config);
      const seen: unknown[] = [];
      const [answers, swingText] = [(row.proof as string).split("|")[1], (row.proof as string).split("|")[2]];
      const swings = swingText.split(",").filter(Boolean).map((s) => Number(s.slice(1)));
      const record = () => {
        const c = state.current;
        const mate = c.kind === ChallengeKind.Classic && c.items[0] === MATE_TRIAL;
        seen.push([c.kind, mate ? null : c.items, c.answer, state.currentHard ? 1 : 0]);
      };
      let next = 0;
      for (const entry of answers.split(",").filter(Boolean)) {
        record();
        while (next < swings.length && swings[next] <= state.index) { state.monsterSwing(); next++; }
        const [a, ms] = entry.split("@").map(Number);
        state.answer(a, ms);
      }
      if (next < swings.length) record();
      while (next < swings.length) { state.monsterSwing(); next++; }
      const expected = row.cards.map((c: [number, number[], number, number]) => [c[0], c[0] === ChallengeKind.Classic && c[1][0] === MATE_TRIAL ? null : c[1], c[2], c[3]]);
      expect(seen).toEqual(expected);
      expect({ hp: state.hp, hearts: state.hearts, combo: state.combo, bestCombo: state.bestCombo, index: state.index, swings: state.monsterSwings, won: state.won, stars: state.stars })
        .toEqual({ hp: row.hp, hearts: row.hearts, combo: row.combo, bestCombo: row.bestCombo, index: row.index, swings: row.swings, won: row.won, stars: row.stars });
    }
  });
});

describe("verifyArcadeProof", () => {
  const single = (runs: Run[]) => runs.filter((r) => LEVEL_LAYOUT[r.level] !== "boss");
  const wins = (runs: Run[]) => single(runs).filter((r) => r.won);
  const losses = (runs: Run[]) => single(runs).filter((r) => !r.won);
  const all = (): Run[] => [...fixture.dash, ...fixture.crawl, ...fixture.cards, ...fixture.battles];

  it("verifies every real win at its own stars", () => {
    expect(wins(all()).length).toBeGreaterThan(0);
    for (const r of wins(all())) {
      const v = verifyArcadeProof(r.world, r.level, r.stars, r.proof);
      expect(v.status, `${r.world}/${r.level} ${r.proof} ${JSON.stringify(v)}`).toBe("verified");
      if (v.status === "verified") expect(v.stars).toBe(r.stars);
    }
  });

  it("rejects losses claimed as wins", () => {
    for (const r of losses(all())) expect(verifyArcadeProof(r.world, r.level, 1, r.proof)).toMatchObject({ status: "rejected" });
  });

  it("verifies a boss run across both phases and takes the weaker stars", () => {
    const pairs = (fixture.battles as Run[]).filter((b) => LEVEL_LAYOUT[b.level] === "boss" && b.won).flatMap((b) => {
      const c = (fixture.cards as Run[]).find((x) => x.world === b.world && x.level === b.level && x.heat === b.heat && x.won);
      return c ? [{ b, c }] : [];
    });
    expect(pairs.length).toBeGreaterThan(0);
    for (const { b, c } of pairs) {
      const stars = Math.min(b.stars, c.stars);
      expect(verifyArcadeProof(b.world, b.level, stars, `${b.proof}||${c.proof}`)).toMatchObject({ status: "verified", stars });
      if (stars < 3) expect(verifyArcadeProof(b.world, b.level, 3, `${b.proof}||${c.proof}`)).toMatchObject({ reason: "stars_inflated" });
    }
  });

  it("rejects inflated stars", () => {
    const r = wins(all()).find((x) => x.stars < 3)!;
    expect(verifyArcadeProof(r.world, r.level, 3, r.proof)).toMatchObject({ status: "rejected", reason: "stars_inflated", stars: r.stars });
  });

  it("rejects tampered input and impossible values", () => {
    const dash = wins(fixture.dash)[0];
    expect(verifyArcadeProof(dash.world, dash.level, 1, dash.proof + "0")).toMatchObject({ status: "rejected" });
    expect(verifyArcadeProof(dash.world, dash.level, 1, "D1:h9|0")).toMatchObject({ reason: "bad_heat" });
    expect(verifyArcadeProof(dash.world, dash.level, 1, "D1:h0|x")).toMatchObject({ reason: "bad_dash_format" });
    expect(verifyArcadeProof(dash.world, dash.level, 1, "C1:h0||")).toMatchObject({ reason: "wrong_prefix" });
    expect(verifyArcadeProof(9, 0, 1, "B1:h0||")).toMatchObject({ reason: "bad_world" });

    const cards = wins(fixture.cards)[0];
    const offer = arcadeCharmOffer(levelDef(cards.world, cards.level));
    const notOffered = Array.from({ length: 12 }, (_, i) => i).find((i) => !offer.includes(i))!;
    expect(verifyArcadeProof(cards.world, cards.level, 1, `C1:h0|${notOffered}|P1`)).toMatchObject({ reason: "charm_not_offered" });
    expect(verifyArcadeProof(cards.world, cards.level, 1, `C1:h0|${offer[0]},${offer[1]}|P1`)).toMatchObject({ reason: "bad_charms" });
    expect(verifyArcadeProof(cards.world, cards.level, 1, `C1:h0|${offer[0]}|P99999`)).toMatchObject({ reason: "illegal_action" });
    expect(verifyArcadeProof(cards.world, cards.level, 1, `C1:h0|${offer[0]}|X1`)).toMatchObject({ reason: "bad_action" });
  });

  it("wrong small-card answers cost hearts, so a forged Battle of wrong answers does not win", () => {
    const answers = Array.from({ length: 12 }, () => "-999@500,").join("");
    expect(verifyArcadeProof(0, 0, 1, `B1:v2h0|${answers}|`)).toMatchObject({ status: "rejected" });
  });

  it("does not call an old Battle forged: its card pool differed, and the proof carries no version", () => {
    const wrong = "-999@500,-999@500,-999@500,";
    expect(verifyArcadeProof(0, 0, 3, `B1:h0|${wrong}|`)).toEqual({ status: "unverifiable", reason: "no_rules_version" });
    expect(verifyArcadeProof(0, 11, 3, `B1:h0|${wrong}|||C1:h0||P1`)).toEqual({ status: "unverifiable", reason: "no_rules_version" });
    const win = wins(fixture.battles)[0];
    expect(verifyArcadeProof(win.world, win.level, win.stars, win.proof.replace(/v\d+h/, "h"))).toMatchObject({ status: "verified" });
    expect(verifyArcadeProof(win.world, win.level, win.stars, win.proof.replace(/v\d+h/, "v99h"))).toMatchObject({ status: "rejected", reason: "unknown_rules" });
    expect(verifyArcadeProof(0, 2, 3, "D1:v1h0|x")).toMatchObject({ status: "rejected", reason: "unknown_rules" });
  });

  it("marks clears with no input as unverifiable, not cheating", () => {
    for (const [level, proof] of [[0, "B1:legacy"], [3, "C1:legacy"], [2, "D1:legacy"], [5, "R1:legacy"], [11, "B1:legacy||C1:legacy"], [2, "D1:0123"]] as const)
      expect(verifyArcadeProof(0, level, 1, proof)).toMatchObject({ status: "unverifiable" });
  });

  it("flags a Crawl with almost no beats but does not reject it for that alone", () => {
    // The known forgery: with no beats the monsters never move, so a bot walks up and kills them for 3 stars.
    const r = wins(fixture.crawl)[0];
    const state = new CrawlState(arcadeCrawl(levelDef(r.world, r.level), 0));
    let forged = "R1:h0|";
    for (let guard = 0; guard < 300 && !state.won; guard++) {
      const dir = stepToward(state);
      state.act(dir);
      forged += `${dir}+`;
    }
    expect(state.won).toBe(true);
    const v = verifyArcadeProof(r.world, r.level, 3, forged);
    expect(v).toMatchObject({ status: "verified", stars: 3 });
    if (v.status === "verified") expect(v.flags).toContain("crawl_few_beats");
    expect(verifyArcadeProof(r.world, r.level, r.stars, r.proof)).toMatchObject({ status: "verified", flags: [] });
  });

  it("does not need the first big card's chess game: answer 1 is solved", () => {
    const state = new BattleState(arcadeBattle(levelDef(0, 0), 0));
    for (let i = 0; i < 3 && !state.over; i++) state.answer(state.current.answer, 100);
    expect(state.current.kind).toBe(ChallengeKind.Classic);
  });
});

describe("roundHalfEven", () => {
  it("rounds midpoints like C# Math.Round", () => {
    expect([0.5, 1.5, 2.5, 3.5, -0.5, -1.5, -2.5, 2.4, 2.6].map(roundHalfEven)).toEqual([0, 2, 2, 4, -0, -2, -2, 2, 3]);
  });
});
