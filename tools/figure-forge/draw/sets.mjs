// The five themed sets, one per world. Each part repaints cells of the base 5 x 5 x 10 figure (see rules.mjs).
import { ACCENT, CHEEK, EYE, GLOW, HAIR, HAT, METAL, MOUTH, OUTFIT, PANTS, SHOES, back, collector, rim, sides, top } from "./lib.mjs";

export const { parts, part } = collector();

// ------------------------------------------------------------------ lab

part("face/lab_visor", (p) => p.box([0, 4], 0, 8, GLOW));
part("hair/lab_crop", (p) => {
  top(p, HAIR);
  back(p, HAIR);
});
part("headwear/lab_goggles", (p) => p.dots(GLOW, [1, 0, 9], [3, 0, 9]).set(2, 0, 9, METAL).box([0, 4], 1, 9, OUTFIT));
part("torso/lab_coat", (p) => p.box(2, 0, [3, 6], ACCENT).set(2, 0, 5, METAL));
part("arms/lab_sleeves", (p) => p.both(0, [1, 3], 4, ACCENT));
part("legs/lab_sneakers", (p) => p.both([0, 1], [1, 3], 0, SHOES).both([0, 1], [1, 3], [1, 2], PANTS));
part("back/lab_tank", (p) => p.box([1, 3], 4, [3, 6], METAL).box(2, 4, [4, 5], ACCENT));

// ------------------------------------------------------------------ prism

part("face/prism_bright", (p) => p.dots(EYE, [1, 0, 8], [3, 0, 8], [1, 0, 9], [3, 0, 9]).dots(CHEEK, [1, 0, 7], [3, 0, 7]).set(2, 0, 7, MOUTH));
part("hair/prism_long", (p) => {
  top(p, HAIR);
  back(p, HAIR);
  sides(p, HAIR);
  p.both(0, 1, 8, HAT);
});
part("headwear/prism_headphones", (p) => p.box([0, 4], 2, 9, HAT).both(0, 2, 9, ACCENT));
part("torso/prism_jacket", (p) => {
  p.box([1, 3], 0, 5, ACCENT);
  p.box([1, 3], [0, 4], 6, HAT);
});
part("arms/prism_bands", (p) => p.both(0, [1, 3], 5, ACCENT));
part("back/prism_fins", (p) => p.both(1, 4, [4, 6], HAT).set(2, 4, 6, ACCENT));

// ------------------------------------------------------------------ ember

part("face/ember_glare", (p) => p.dots(GLOW, [1, 0, 8], [3, 0, 8]).set(2, 0, 7, MOUTH));
part("hair/ember_spikes", (p) => {
  top(p, HAIR);
  back(p, HAIR);
  p.box(2, [0, 4], 9, HAT);
});
part("headwear/ember_band", (p) => {
  p.box([1, 3], 0, 9, ACCENT).box([1, 3], 4, 9, ACCENT).both(0, [1, 3], 9, ACCENT);
});
part("torso/ember_hoodie", (p) => p.box([1, 3], 0, [3, 4], HAT).box([1, 3], 4, 6, HAT));
part("arms/ember_gauntlets", (p) => p.both(0, [1, 3], [3, 4], METAL));
part("back/ember_cape", (p) => p.box([1, 3], 4, [3, 6], HAT));

// ------------------------------------------------------------------ grove

part("face/grove_smile", (p) => p.dots(EYE, [1, 0, 8], [3, 0, 8]).dots(CHEEK, [1, 0, 7], [3, 0, 7]).set(2, 0, 7, MOUTH));
part("hair/grove_moss", (p) => {
  top(p, HAIR);
  back(p, HAIR);
  sides(p, HAIR);
  p.dots(HAT, [1, 2, 9], [3, 2, 9]);
});
part("headwear/grove_cap", (p) => {
  top(p, HAT);
  p.box([1, 3], 0, 9, OUTFIT).set(2, 2, 9, ACCENT);
});
part("torso/grove_tunic", (p) => {
  rim(p, 3, METAL, false);
  p.set(2, 0, 3, ACCENT);
});
part("arms/grove_wraps", (p) => p.both(0, [1, 3], [3, 4], ACCENT).both(0, [1, 3], 3, METAL));
part("back/grove_satchel", (p) => p.box([1, 3], 4, [4, 5], ACCENT).set(2, 4, 5, METAL));

// ------------------------------------------------------------------ frost

part("face/frost_calm", (p) => p.dots(EYE, [1, 0, 8], [3, 0, 8]).set(2, 0, 7, MOUTH));
part("hair/frost_bob", (p) => {
  top(p, HAIR);
  back(p, HAIR);
  sides(p, HAIR);
  p.both(0, 1, 8, METAL);
});
part("headwear/frost_beanie", (p) => {
  top(p, HAT);
  p.box([1, 3], 0, 9, ACCENT).set(2, 2, 9, ACCENT);
});
part("torso/frost_parka", (p) => {
  rim(p, 6, HAT, false);
  rim(p, 3, HAT, false);
});
part("arms/frost_mittens", (p) => p.both(0, [1, 3], 3, ACCENT).both(0, [1, 3], 4, METAL));
part("legs/frost_boots", (p) => p.both([0, 1], [1, 3], [0, 1], SHOES));
part("back/frost_pack", (p) => p.box([1, 3], 4, [4, 6], METAL).box(2, 4, 6, ACCENT));
