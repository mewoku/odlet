# Figure Forge

Characters assembled from hand-drawn MagicaVoxel parts. Every part is drawn on the game's own 5 × 5 × 10 figure with
the figure palette, so a forged character is an ordinary 5×5 figure (RF1). Design: [`docs/CHARACTER_FORGE.md`](../../docs/CHARACTER_FORGE.md).

## Files

| Path | What |
|---|---|
| `parts/<slot>/<set>_<name>.vox` | One part per file, canvas 5 × 5 × 10, one object |
| `parts/template.vox` | A plain figure to draw over |
| `catalogue.json` | Part ids, slots, sets, tiers, set outfits and the Legendary recipes |
| `rules.mjs` | Slot areas, budgets, anchors, paint order, clipping rule |
| `forge.mjs` | Validates everything and writes the C# and TypeScript catalogue |
| `make-drafts.mjs`, `draw/` | The first drafts, drawn in code. Keeps existing files unless `--force` |

## Commands

```bash
node tools/figure-forge/forge.mjs
```

```bash
node tools/figure-forge/forge.mjs --check
```

After `forge.mjs` writes new data, re-export the fixtures in Unity (**RONRIKU → Export Core Fixtures**) and run
`pnpm test:core`. `--release` freezes the current parts; a released part may never change again.

## Drawing a part

1. Open `parts/template.vox`, draw the part in place, delete the rest. Front is the −y side.
2. Stay in the slot's area, as the generator lays a figure out: legs z 0–2, torso z 3–6 (x 1–3), arms in the side
   columns x 0 and 4 (hand at z 3), head z 7–9, face on the front row, hair and headwear on the top layer, back on
   the back row.
3. Paint only with the 15 figure palette slots:

| Slot | Colour | Slot | Colour |
|---|---|---|---|
| 1 | skin | 9 | pants |
| 2 | skin shade | 10 | shoes |
| 3 | outfit | 11 | mouth |
| 4 | outfit shade | 12 | glow (pulses) |
| 5 | accent | 13 | cheek |
| 6 | eye (blinks) | 14 | metal |
| 7 | hair | 15 | white |
| 8 | hat | | |

4. Add it to `catalogue.json` with a new id, then run `forge.mjs`.

**RONRIKU → Forge Contact Sheet** renders everything to `artifacts/forge/`, generated and forged figures side by side.
