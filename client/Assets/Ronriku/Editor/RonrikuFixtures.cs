using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Text;
using Ronriku.Domain;
using Ronriku.Domain.Adventure;
using Ronriku.Domain.Arcade;
using Ronriku.Domain.Daily;
using Ronriku.Domain.Figures;
using Ronriku.Domain.Puzzles;
using Ronriku.Domain.Shop;
using UnityEditor;
using UnityEngine;

namespace Ronriku.Editor
{
    /// <summary>
    /// Exports golden fixtures from the C# domain (the source of truth) to packages/core/fixtures.
    /// The TypeScript port must reproduce every value exactly.
    /// </summary>
    public static class RonrikuFixtures
    {
        [MenuItem("RONRIKU/Export Core Fixtures")]
        public static void Export()
        {
            string dir = Path.GetFullPath(Path.Combine(Application.dataPath, "../../packages/core/fixtures"));
            Directory.CreateDirectory(dir);

            var rng = new StringBuilder("{\n  \"cases\": [\n");
            ulong[] seeds = { 0, 1, 42, 0x524F4E52494B55, ulong.MaxValue };
            int[] maxes = { 2, 7, 24, 100, 1000003 };
            for (int s = 0; s < seeds.Length; s++)
            {
                var r = new DeterministicRandom(seeds[s]);
                var values = new List<string>();
                for (int i = 0; i < 40; i++) values.Add(r.NextInt(maxes[i % maxes.Length]).ToString(CultureInfo.InvariantCulture));
                rng.Append($"    {{ \"seed\": \"{seeds[s]}\", \"maxes\": [{string.Join(", ", maxes)}], \"values\": [{string.Join(", ", values)}] }}");
                rng.Append(s < seeds.Length - 1 ? ",\n" : "\n");
            }
            rng.Append("  ]\n}\n");
            File.WriteAllText(Path.Combine(dir, "rng.json"), rng.ToString());

            var figures = new StringBuilder($"{{\n  \"generatorVersion\": {FigureGenerator.Version},\n  \"figures\": [\n");
            var rows = new List<string>();
            for (ulong seed = 1; seed <= 30; seed++)
            for (int size = 3; size <= 5; size++)
            foreach (bool monster in new[] { false, true })
            {
                Figure f = FigureGenerator.Generate(seed, size, monster);
                rows.Add($"    {{ \"seed\": \"{seed}\", \"size\": {size}, \"monster\": {(monster ? "true" : "false")}, " +
                         $"\"name\": \"{f.Name}\", \"rarity\": \"{f.Rarity}\", \"filled\": {f.FilledCount}, \"encoding\": \"{f.Encode()}\" }}");
            }
            figures.Append(string.Join(",\n", rows)).Append("\n  ]\n}\n");
            File.WriteAllText(Path.Combine(dir, "figures.json"), figures.ToString());

            var daily = new StringBuilder("{\n  \"rulesVersion\": " + DailyCalendar.RulesVersion + ",\n  \"days\": [\n");
            rows.Clear();
            for (int day = 1; day <= 40; day++)
            {
                DailyPlan plan = DailyPlan.For(day);
                var trials = new List<string>();
                foreach (TrialSpec t in plan.Trials)
                    trials.Add($"{{ \"kind\": \"{t.Kind}\", \"difficulty\": \"{t.Difficulty}\", \"seed\": \"{t.Seed}\" }}");
                rows.Add($"    {{ \"day\": {day}, \"challengeId\": \"{plan.ChallengeId}\", \"seed\": \"{plan.Seed}\", \"trials\": [{string.Join(", ", trials)}] }}");
            }
            daily.Append(string.Join(",\n", rows)).Append("\n  ]\n}\n");
            File.WriteAllText(Path.Combine(dir, "daily.json"), daily.ToString());

            var puzzles = new StringBuilder("{\n");
            rows.Clear();
            foreach (PuzzleDifficulty d in Enum.GetValues(typeof(PuzzleDifficulty)))
            for (long seed = 1; seed <= 12; seed++)
            {
                SpatialPuzzleData sp = new SpatialPuzzleGenerator().Generate(seed, d, 0);
                var cubes = new List<string>();
                foreach (GridPoint c in sp.Cubes) cubes.Add($"[{c.X},{c.Y},{c.Z}]");
                rows.Add($"    {{ \"seed\": \"{seed}\", \"difficulty\": \"{d}\", \"hash\": \"{sp.Metadata.ContentHash}\", \"cubes\": [{string.Join(",", cubes)}], " +
                         $"\"start\": {sp.StartOrientation}, \"targetShadow\": {sp.TargetShadow}, \"par\": {sp.Par}, " +
                         $"\"solution\": [{string.Join(",", Moves(SpatialPuzzleSolver.Solve(sp)))}] }}");
            }
            puzzles.Append("  \"spatial\": [\n").Append(string.Join(",\n", rows)).Append("\n  ],\n");
            rows.Clear();
            foreach (PuzzleDifficulty d in Enum.GetValues(typeof(PuzzleDifficulty)))
            for (long seed = 1; seed <= 12; seed++)
            {
                PatternPuzzleData p = new PatternPuzzleGenerator().Generate(seed, d, 0);
                var ex = new List<string>();
                foreach (var (i, o) in p.Examples) ex.Add($"[{i},{o}]");
                rows.Add($"    {{ \"seed\": \"{seed}\", \"difficulty\": \"{d}\", \"hash\": \"{p.Metadata.ContentHash}\", \"examples\": [{string.Join(",", ex)}], " +
                         $"\"test\": {p.TestInput}, \"options\": [{string.Join(",", p.Options)}], \"correct\": {p.CorrectOption} }}");
            }
            puzzles.Append("  \"pattern\": [\n").Append(string.Join(",\n", rows)).Append("\n  ],\n");
            rows.Clear();
            foreach (PuzzleDifficulty d in Enum.GetValues(typeof(PuzzleDifficulty)))
            for (long seed = 1; seed <= 8; seed++)
            {
                LogicPuzzleData l = new LogicPuzzleGenerator().Generate(seed, d, 0);
                rows.Add($"    {{ \"seed\": \"{seed}\", \"difficulty\": \"{d}\", \"hash\": \"{l.Metadata.ContentHash}\", \"size\": {l.Size}, " +
                         $"\"checkpoints\": [{string.Join(",", l.Checkpoints)}], \"walls\": [{string.Join(",", l.Walls)}], " +
                         $"\"solution\": [{string.Join(",", LogicPuzzleSolver.Solve(l))}] }}");
            }
            puzzles.Append("  \"logic\": [\n").Append(string.Join(",\n", rows)).Append("\n  ]\n}\n");
            File.WriteAllText(Path.Combine(dir, "puzzles.json"), puzzles.ToString());

            ExportForge(dir);

            string voxDir = Path.Combine(dir, "vox");
            Directory.CreateDirectory(voxDir);
            for (ulong seed = 1; seed <= 6; seed++)
            for (int size = 3; size <= 5; size++)
                File.WriteAllBytes(Path.Combine(voxDir, $"figure-{seed}-{size}.vox"), FigureGenerator.Generate(seed, size).ToVox());

            File.WriteAllText(Path.Combine(dir, "arcade.json"), Arcade());

            Debug.Log($"RONRIKU_FIXTURES_OK {dir}");
        }

        /// <summary>Generator version 2: 400 random characters, every Legendary and the shelves around the switch.</summary>
        private static void ExportForge(string dir)
        {
            var json = new StringBuilder($"{{\n  \"generatorVersion\": {ForgeGenerator.Version},\n  \"catalogue\": {ForgeCatalog.Version},\n  \"figures\": [\n");
            var rows = new List<string>();
            for (ulong seed = 1; seed <= 400; seed++)
                rows.Add($"    {{ \"seed\": \"{seed * 7919UL}\", {Describe(ForgeGenerator.Generate(seed * 7919UL))} }}");
            json.Append(string.Join(",\n", rows)).Append("\n  ],\n  \"legends\": [\n");
            rows.Clear();
            foreach (ForgeLegend l in ForgeCatalog.Legends) rows.Add($"    {{ {Describe(new ForgeFigure(l.Traits, l.Parts, l.Name))} }}");
            json.Append(string.Join(",\n", rows)).Append("\n  ],\n  \"shelves\": [\n");
            rows.Clear();
            for (int day = ShopCatalogue.ForgeFirstDay - 2; day <= ShopCatalogue.ForgeFirstDay + 3; day++)
            {
                var items = new List<string>();
                foreach (ShopItem item in ShopCatalogue.ForDay(day))
                    items.Add($"{{ \"id\": \"{item.Id}\", \"price\": {item.PriceShards}, \"encoding\": \"{item.Figure.Encode()}\" }}");
                rows.Add($"    {{ \"day\": {day}, \"items\": [{string.Join(", ", items)}] }}");
            }
            json.Append(string.Join(",\n", rows)).Append("\n  ]\n}\n");
            File.WriteAllText(Path.Combine(dir, "forge.json"), json.ToString());
        }

        private static string Describe(ForgeFigure f) =>
            $"\"name\": \"{f.Name}\", \"rarity\": \"{f.Rarity}\", \"recipe\": \"{f.Recipe}\", \"encoding\": \"{f.Encode()}\"";

        private static string Ints(IEnumerable<int> values) => "[" + string.Join(",", values) + "]";

        /// <summary>Levels, cards and scripted runs with their proofs, in the formats the arcade screens write.</summary>
        private static string Arcade()
        {
            var challenges = new List<string>();
            ChallengeKind[] kinds =
            {
                ChallengeKind.Next, ChallengeKind.Sum, ChallengeKind.Memory, ChallengeKind.Mirror,
                ChallengeKind.Arrows, ChallengeKind.Scales, ChallengeKind.Classic, ChallengeKind.Lines
            };
            foreach (ChallengeKind kind in kinds)
            for (int tier = 0; tier <= 1; tier++)
            for (long seed = 1; seed <= 25; seed++)
                challenges.Add("    " + ChallengeJson(Challenges.Generate(kind, seed * 7919, tier)));

            var configs = new List<string>();
            var dash = new List<string>();
            var crawl = new List<string>();
            var battles = new List<string>();
            var cards = new List<string>();
            for (int world = 0; world < LevelDef.WorldCount; world++)
            for (int index = 0; index < LevelDef.LevelsPerWorld; index++)
            {
                LevelDef def = LevelDef.For(world, index);
                LevelMode mode = LevelModes.For(index);
                configs.Add($"    {{ \"world\": {world}, \"level\": {index}, \"mode\": \"{mode.ToString().ToLowerInvariant()}\", \"seed\": \"{def.Seed}\", \"offer\": {Ints(CharmInts(LevelModes.CharmOffer(def)))} }}");
                for (int heat = Adaptive.Min; heat <= Adaptive.Max; heat++)
                {
                    var rng = new DeterministicRandom(unchecked((ulong)DailyPlan.Mix(def.Seed, 900 + heat)));
                    switch (mode)
                    {
                        case LevelMode.Dash:
                            dash.Add("    " + DashRun(def, world, index, heat, ref rng));
                            break;
                        case LevelMode.Crawl:
                            crawl.Add("    " + CrawlRun(def, world, index, heat, ref rng));
                            break;
                        case LevelMode.Cards:
                            cards.Add("    " + CardsRun(Adaptive.Apply(LevelModes.Cards(def, LevelModes.CharmOffer(def)[0]), heat), world, index, ref rng));
                            break;
                        case LevelMode.Battle:
                            battles.Add("    " + BattleRun(Adaptive.Apply(LevelModes.Battle(def), heat), world, index, ref rng));
                            break;
                        default:
                            battles.Add("    " + BattleRun(Adaptive.Apply(LevelModes.BossBattle(def), heat), world, index, ref rng));
                            CharmId[] offer = LevelModes.CharmOffer(def);
                            cards.Add("    " + CardsRun(Adaptive.Apply(LevelModes.BossCards(def, offer[0], offer[1]), heat), world, index, ref rng));
                            break;
                    }
                }
            }
            return "{\n" +
                   "  \"challenges\": [\n" + string.Join(",\n", challenges) + "\n  ],\n" +
                   "  \"levels\": [\n" + string.Join(",\n", configs) + "\n  ],\n" +
                   "  \"dash\": [\n" + string.Join(",\n", dash) + "\n  ],\n" +
                   "  \"crawl\": [\n" + string.Join(",\n", crawl) + "\n  ],\n" +
                   "  \"cards\": [\n" + string.Join(",\n", cards) + "\n  ],\n" +
                   "  \"battles\": [\n" + string.Join(",\n", battles) + "\n  ]\n}\n";
        }

        private static IEnumerable<int> CharmInts(IEnumerable<CharmId> charms)
        {
            foreach (CharmId c in charms) yield return (int)c;
        }

        private static string ChallengeJson(Challenge c)
        {
            var groups = new List<string>();
            foreach (int[] g in c.Groups) groups.Add(Ints(g));
            return $"{{ \"kind\": {(int)c.Kind}, \"seed\": \"{c.Seed}\", \"tier\": {c.Tier}, \"items\": {Ints(c.Items)}, \"options\": {Ints(c.Options)}, " +
                   $"\"answer\": {c.Answer}, \"target\": {c.Target}, \"pick\": {c.Pick}, \"groups\": [{string.Join(",", groups)}] }}";
        }

        private static string DashRun(LevelDef def, int world, int index, int heat, ref DeterministicRandom rng)
        {
            DashLevel level = DashLevel.Generate(DailyPlan.Mix(def.Seed, 33), Adaptive.TierFor(LevelModes.Tier(world, index), heat));
            var state = new DashState(level);
            for (int i = 0; i < 12 && !state.Won; i++)
            {
                if (rng.NextInt(12) == 0) state.Restart();
                else state.Move(rng.NextInt(4));
            }
            // Most runs then finish on the shortest path, so the fixtures hold wins at every star count.
            if (heat != Adaptive.Max && !state.Won)
            {
                if (heat == 0) state.Restart();
                foreach (int dir in DashPath(level, state.Pos, state.Gems)) state.Move(dir);
            }
            var proof = new StringBuilder(LevelModes.ProofHead("D1", heat));
            foreach (int d in state.Log) proof.Append(d < 0 ? 'r' : (char)('0' + d));
            var tiles = new List<int>();
            foreach (DashTile t in level.Tiles) tiles.Add((int)t);
            return $"{{ \"world\": {world}, \"level\": {index}, \"heat\": {heat}, \"tiles\": {Ints(tiles)}, \"start\": {level.Start}, \"exit\": {level.Exit}, \"gems\": {Ints(level.Gems)}, \"par\": {level.Par}, " +
                   $"\"proof\": \"{proof}\", \"pos\": {state.Pos}, \"gemMask\": {state.Gems}, \"moves\": {state.Moves}, \"deaths\": {state.Deaths}, \"won\": {Bool(state.Won)}, \"stars\": {state.Stars} }}";
        }

        /// <summary>Shortest winning moves from (pos, gems); empty when there is none.</summary>
        private static List<int> DashPath(DashLevel level, int pos, int gems)
        {
            var seen = new HashSet<int> { pos * 64 + gems };
            var queue = new Queue<(int pos, int gems, List<int> path)>();
            queue.Enqueue((pos, gems, new List<int>()));
            while (queue.Count > 0)
            {
                var (p, g, path) = queue.Dequeue();
                for (int dir = 0; dir < 4; dir++)
                {
                    DashSlide slide = DashState.Slide(level, p, g, dir);
                    if (slide.Path.Count == 0 || slide.Dead) continue;
                    var next = new List<int>(path) { dir };
                    if (slide.Won) return next;
                    if (seen.Add(slide.End * 64 + slide.Gems)) queue.Enqueue((slide.End, slide.Gems, next));
                }
            }
            return new List<int>();
        }

        /// <summary>First step of a shortest walk to the nearest monster, or to the stairs once the room is clear.</summary>
        private static int CrawlStepToGoal(CrawlState state)
        {
            var goals = new HashSet<int>();
            foreach (Enemy e in state.Enemies) goals.Add(e.Pos);
            if (goals.Count == 0) goals.Add(state.Level.Stairs);
            var seen = new HashSet<int> { state.Hero };
            var queue = new Queue<(int cell, int first)>();
            queue.Enqueue((state.Hero, -1));
            while (queue.Count > 0)
            {
                var (cell, first) = queue.Dequeue();
                for (int dir = 0; dir < 4; dir++)
                {
                    int next = CrawlLevel.Step(cell, dir);
                    if (next < 0 || state.Level.Walls[next] || !seen.Add(next)) continue;
                    int step = first < 0 ? dir : first;
                    if (goals.Contains(next)) return step;
                    queue.Enqueue((next, step));
                }
            }
            return 0;
        }

        private static string CrawlRun(LevelDef def, int world, int index, int heat, ref DeterministicRandom rng)
        {
            CrawlLevel level = CrawlLevel.Generate(DailyPlan.Mix(def.Seed, 44), Adaptive.TierFor(LevelModes.Tier(world, index), heat));
            var state = new CrawlState(level);
            var proof = new StringBuilder(LevelModes.ProofHead("R1", heat));
            for (int i = 0; i < 300 && !state.Won && !state.Lost; i++)
            {
                if (i % 2 == 1)
                {
                    state.Tick();
                    proof.Append('|');
                }
                else
                {
                    int dir = rng.NextInt(heat == Adaptive.Max ? 2 : 8) == 0 ? rng.NextInt(4) : CrawlStepToGoal(state);
                    state.Act(dir);
                    proof.Append(dir).Append(rng.NextInt(2) == 0 ? '+' : '-');
                }
            }
            var walls = new List<int>();
            foreach (bool w in level.Walls) walls.Add(w ? 1 : 0);
            return $"{{ \"world\": {world}, \"level\": {index}, \"heat\": {heat}, \"walls\": {Ints(walls)}, \"start\": {level.Start}, \"stairs\": {level.Stairs}, \"startEnemies\": {EnemiesJson(level.Enemies)}, " +
                   $"\"proof\": \"{proof}\", \"hero\": {state.Hero}, \"hearts\": {state.Hearts}, \"beat\": {state.Beat}, \"coins\": {state.Coins}, \"moves\": {state.Moves}, \"won\": {Bool(state.Won)}, \"stars\": {state.Stars}, \"enemies\": {EnemiesJson(state.Enemies)} }}";
        }

        private static string EnemiesJson(IReadOnlyList<Enemy> enemies)
        {
            var rows = new List<string>();
            foreach (Enemy e in enemies) rows.Add(Ints(new[] { (int)e.Kind, e.Pos, e.Hp, e.Dir }));
            return "[" + string.Join(",", rows) + "]";
        }

        private static string CardsRun(CardsConfig config, int world, int index, ref DeterministicRandom rng)
        {
            var state = new CardsState(config);
            var openingHand = new List<int>();
            foreach (Card c in state.Hand) openingHand.Add(c.Id);
            while (!state.Over)
            {
                // Best play most of the time, so runs both win and lose and every charm and combo is exercised.
                (int best, int _) = state.BestPlay();
                int mask = best;
                if (rng.NextInt(3) == 0) mask = 1 + rng.NextInt((1 << state.Hand.Count) - 1);
                if (rng.NextInt(4) == 0 && state.Discard(mask)) continue;
                if (state.Play(mask) == null) state.Play(best);
            }
            var hand = new List<int>();
            foreach (Card c in state.Hand) hand.Add(c.Id);
            string proof = LevelModes.ProofHead("C1", config.Heat) + string.Join(",", CharmInts(config.Charms)) + "|" + string.Join(",", state.Log);
            return $"{{ \"world\": {world}, \"level\": {index}, \"heat\": {config.Heat}, \"target\": {config.Target}, \"charms\": {Ints(CharmInts(config.Charms))}, \"openingHand\": {Ints(openingHand)}, " +
                   $"\"proof\": \"{proof}\", \"score\": {state.Score}, \"handsLeft\": {state.HandsLeft}, \"discardsLeft\": {state.DiscardsLeft}, \"hand\": {Ints(hand)}, \"won\": {Bool(state.Won)}, \"stars\": {state.Stars} }}";
        }

        private static string BattleRun(BattleConfig config, int world, int index, ref DeterministicRandom rng)
        {
            var state = new BattleState(config);
            var cards = new List<string>();
            while (!state.Over && cards.Count < 60)
            {
                Challenge c = state.Current;
                cards.Add($"[{(int)c.Kind},{Ints(c.Items)},{c.Answer},{(state.CurrentHard ? 1 : 0)}]");
                if (rng.NextInt(12) == 0)
                {
                    state.MonsterSwing();
                    if (state.Over) break;
                }
                // Cold runs answer badly so the fixtures also hold losses.
                int answer = rng.NextInt(config.Heat < 0 ? 2 : 6) == 0 ? c.Answer + 1 : c.Answer;
                state.Answer(answer, 500 + rng.NextInt(9000));
            }
            var proof = new StringBuilder(LevelModes.ProofHead("B1", config.Heat));
            foreach (var (answer, ms) in state.Log) proof.Append(answer).Append('@').Append(ms).Append(',');
            proof.Append('|');
            foreach (int at in state.SwingsAt) proof.Append('s').Append(at).Append(',');
            return $"{{ \"world\": {world}, \"level\": {index}, \"heat\": {config.Heat}, \"monsterHp\": {config.MonsterHp}, \"attackMs\": {config.AttackMs}, \"tier\": {config.Tier}, " +
                   $"\"proof\": \"{proof}\", \"hp\": {state.Hp}, \"hearts\": {state.Hearts}, \"combo\": {state.Combo}, \"bestCombo\": {state.BestCombo}, \"index\": {state.Index}, \"swings\": {state.MonsterSwings}, \"won\": {Bool(state.Won)}, \"stars\": {state.Stars}, \"cards\": [{string.Join(",", cards)}] }}";
        }

        private static string Bool(bool value) => value ? "true" : "false";

        private static IEnumerable<string> Moves(IReadOnlyList<SpatialMove> moves)
        {
            foreach (SpatialMove m in moves) yield return ((int)m).ToString(CultureInfo.InvariantCulture);
        }
    }
}
