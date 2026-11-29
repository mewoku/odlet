# Character Forge — proposal

Status: built 2026-11-29 (phases 0–3). Phase 4 (Workshop) is not built. Code map and how to ship are at the end.

## Why

Today a figure is generated from code alone (`FigureGenerator`, version 1): a grid of 3×3×6 to 5×5×10, one body shape, a handful of colour and headwear rolls. That is 47–191 voxels. With one figure filling the shop screen, the limit is plainly visible: characters read as stacked blocks and differ mostly by colour.

The goal is characters that are drawn by hand in MagicaVoxel, combine into thousands of variants, move, and stay deterministic and server-checked like everything else.

## The idea in one line

Artists draw **parts** in MagicaVoxel; a **forge tool** checks them and builds a versioned catalogue; the game **assembles** a character from a short recipe.

## 1. Rules from the original figures

Taken from the generated figures (`FigureGenerator`) and enforced for every part by `tools/figure-forge/rules.mjs`:

1. **The silhouette never changes.** Every figure is the same base: two legs with a gap (layers 0–2), a torso without
   its corners whose side columns are the sleeves with skin hands at the bottom (layers 3–6), a full head without its
   top corners (layers 7–9). The forge paints this base; parts only repaint cells of it, never add or remove one.
2. **Each slot owns fixed cells and colours**, as the generator's traits do:

| Slot | Cells | Colours |
|---|---|---|
| legs | the legs | pants; shoes on layers 0–1 |
| torso | torso, x 1–3 | outfit, accent, metal, hat |
| arms | side columns x 0 and 4 | outfit shade (layers 4–6), skin (hand, layer 3), accent, metal |
| face | front row of the head | see rule 3 |
| hair | top layer, back row, sides above the eye line | hair, hat, metal; glow only as a centre gem |
| headwear | top layer | hair, hat, outfit, metal, accent, glow |
| back | back row of the torso, x 1–3 | accent, hat, metal |

3. **Faces use the generator's positions only**: eyes at x 1 and 3 on layer 8 (tall eyes add layer 9), or a glow band
   across layer 8; cheeks under the eyes; one mouth voxel in the middle of layer 7.
4. **Mirror symmetry** about the centre column, like every generated figure.
5. **The 15 figure palette slots**, each in its role, so parts recolour with the character's palette.
6. **No rig.** Figures turn on their turntable and hop, exactly like the generated ones.

## 2. Authoring rules in MagicaVoxel

- One file per part: `tools/figure-forge/parts/<slot>/<set>_<name>.vox`, a single object, canvas 5 × 5 × 10.
- Start from `parts/template.vox` (the base figure) and repaint only your slot's cells.
- `node tools/figure-forge/forge.mjs` names every rule a part breaks.

## 3. Forge tool

`tools/figure-forge/`, Node, in the same spirit as `tools/mate-puzzles`.

1. Parses `.vox` (`SIZE`, `XYZI`, `RGBA`, and the `nTRN`/`nGRP`/`nSHP` scene graph for named objects).
2. Rejects bad parts: out of slot bounds, unknown palette index, over budget, floating voxels, no contact with the neighbouring slot.
3. Checks clipping between every pair that can appear together (headwear against hair, back against arms) and records exclusions.
4. Renders a contact sheet of random assemblies for review.
5. Emits `PartCatalog.Data.cs` and the matching TypeScript, plus fixtures.

Released parts are never edited. A change is a new part in a new catalogue version.

## 4. Recipe and determinism

- Generator version 2 rolls a character from its seed with `DeterministicRandom`: the generator's palette traits (skin,
  outfit, accent, hair, pants, shoes, glow) and one part per slot, themed by set 40 % of the time.
- The result is an ordinary RF1.5 figure. It is stored as tier 6 so the seed is rebuilt with version 2; version 1
  figures never change.
- `Domain` and `packages/core` assemble identically (fixtures); the server stores what the publisher wrote.

## 5. Rarity and collecting

- Each part has a tier; a figure's rarity comes from the sum of its parts.
- **Sets** follow the worlds (Lab, Prism, Ember, Grove, Frost). Three or more parts from one set add a themed idle animation and effect, and raise the score.
- **Boss parts** drop only from a world boss or weekly raid.
- **Legendaries** are fully hand-drawn recipes with their own animation, never rolled by chance.

## 6. Later: Workshop

- In the ME tab, rebuild a figure from parts you own; two duplicates fuse into a recoloured variant.
- Web upload of community `.vox` parts: the forge validator runs first, then manual moderation.

Both change the economy and need their own design, including part ownership tables and moderation rules.

## Phases

| Phase | Delivers | Proof it works |
|---|---|---|
| 0. Look test | Template file, 3 heads × 3 torsos × 3 legs, ambient occlusion in the current renderer | Side-by-side with today's figures |
| 1. Forge | Validator, contact sheet, generated catalogue, generator version 2 in C# and TypeScript | Fixtures match bit for bit |
| 2. Motion | Dropped: figures keep the turntable and hop | |
| 3. Content | About 60 parts in 5 sets, 6 Legendaries; server publishes version 2 shelves | New shelf live, old figures unchanged |
| 4. Workshop | Part ownership, fusing, community uploads | Separate design |

## Open decisions

1. Canvas size: decided, the 5 × 5 × 10 figure itself. Larger canvases (16 × 16 × 24, 12 × 12 × 18) broke the figure rules.
2. Collect whole figures only (as now), or also collect parts.
3. Who draws: in-house in MagicaVoxel, or generated drafts cleaned up by hand.

## What was built (2026-11-29)

| Area | Where |
|---|---|
| Parts | 38 parts in 7 slots over 5 sets (Lab, Prism, Ember, Grove, Frost) plus 6 signature pieces, each a repaint of the base 5 × 5 × 10 figure; drafts drawn by `tools/figure-forge/make-drafts.mjs`, saved as `.vox` in `tools/figure-forge/parts/` |
| Catalogue | `tools/figure-forge/catalogue.json`: part ids, slots, sets, tiers, the outfit each set wears, 6 Legendary recipes (generator trait picks plus parts) |
| Forge | `node tools/figure-forge/forge.mjs` validates bounds, budgets, anchors, floating voxels and palette slots, finds clipping pairs, and writes `Domain/Figures/ForgeCatalog.Data.cs` and `packages/core/src/figures/forgeCatalog.data.ts`. `--check` for CI, `--release` freezes the current parts |
| Generator | Version 2 (`ForgeGenerator.cs`, `forge.ts`) rolls the generator's palette traits and parts from the seed; the result is an RF1.5 figure, stored as tier 6 so the seed rebuilds it. Legendary = a hand-picked recipe (4 % roll); otherwise part tiers plus a set bonus |
| Shop | Rules version 2: from `ShopCatalogue.ForgeFirstDay` (day 90 = 2026-11-29) the shelf is one generated 3×3, one 4×4 and four forged 5×5; earlier days are unchanged |
| Motion | None beyond the existing turntable and hop, as for generated figures |
| Game | Shop (wave on arrival, signature on tap, victory on purchase), map walker walks and waves, ME, top bar portrait, Daily results avatar celebrates, arcade hero |
| Web | Nothing new to decode (RF1); shelf from `@ronriku/core`; tier 6 labelled 5×5 |
| Server | Migration `20261129000010_forge_figures.sql` (tier 6 allowed, its encoding must be RF1.5); the publisher writes forged shelves through `shopShelf` |
| Tests | `ForgeTests` (EditMode), `packages/core/test/forge.test.ts` against `fixtures/forge.json` exported from C#, web check that forged characters are RF1, backend shelf/constraint test |
| Review | **RONRIKU → Forge Contact Sheet** writes `artifacts/forge/{generated-vs-forged,random,legends,parts}.png` |

### Before shipping

1. Move `ForgeFirstDay` (C# `ShopCatalogue`, TS `FORGE_FIRST_DAY`) to the release date and re-export fixtures: clients older than rules version 2 compute the old shelf ids and cannot buy from forged days.
2. `supabase db push` (migration 010), then `pnpm publish:content` so future shelves are republished as tier 6.
3. Rebuild WebGL and the web image.
4. `node tools/figure-forge/forge.mjs --release` and commit `released-1.json`: after that a released part can never change.
5. An artist pass over the drafts in MagicaVoxel is still worth doing; repainted parts must happen before step 4.
