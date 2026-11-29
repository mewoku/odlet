// Signature pieces: each appears only on its Legendary. Same rules as every part.
import { ACCENT, GLOW, HAIR, HAT, METAL, collector, back, top } from "./lib.mjs";

export const { parts, part } = collector();

part("headwear/legend_regent_crown", (p) => {
  p.box([1, 3], 0, 9, METAL).box([1, 3], 4, 9, METAL).both(0, [1, 3], 9, METAL);
  p.set(2, 2, 9, GLOW).set(2, 0, 9, ACCENT);
});
part("face/legend_void_visor", (p) => p.box([0, 4], 0, 8, GLOW).dots(GLOW, [1, 0, 9], [3, 0, 9]));
part("torso/legend_sun_crest", (p) => {
  p.box([1, 3], [0, 4], [3, 6], METAL);
  p.box(2, 0, [3, 6], ACCENT).box([1, 3], 0, 5, ACCENT);
});
part("torso/legend_puzzle_cube", (p) => {
  const grid = [[ACCENT, HAT, ACCENT], [HAT, METAL, HAT], [ACCENT, HAT, ACCENT]];
  grid.forEach((row, i) => row.forEach((c, j) => p.set(1 + j, 0, 6 - i, c)));
});
part("back/legend_aurora_wings", (p) => p.box([1, 3], 4, [3, 6], HAT).box([1, 3], 4, 4, ACCENT).box([1, 3], 4, 6, ACCENT));
part("hair/legend_golden_crest", (p) => {
  top(p, METAL);
  back(p, METAL);
  p.set(2, 2, 9, GLOW);
});
