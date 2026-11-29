// Rules for parts, taken from the original generated figures (FigureGenerator, docs/CHARACTER_FORGE.md):
//  1. The silhouette never changes. Every figure is the same base: two legs with a gap, a torso without its corners
//     whose side columns are the sleeves, a full head without its top corners. Parts only repaint cells of it.
//  2. Every slot owns fixed cells and colours, as the generator's traits do (faces on the front row of the head,
//     hair on the top, back and sides above the eyes, headwear on the top layer, back items on the back row).
//  3. Faces use the generator's positions only: eyes at x 1 and 3 on layer 8 (tall eyes add layer 9), a glow band
//     across layer 8, cheeks under the eyes, one mouth voxel in the middle.
//  4. Parts are mirror-symmetric about the centre column, like every generated figure.
//  5. Colours are the 15 figure palette slots, each in its own role.
import { ACCENT, CHEEK, EYE, GLOW, HAIR, HAT, METAL, MOUTH, OUTFIT, OUTFIT_SHADE, PANTS, SHOES, SIZE, SKIN } from "./draw/lib.mjs";

const corner = (x, y) => (x === 0 || x === 4) && (y === 0 || y === 4);
/** Cells of the base figure (the 5 x 5 x 10 tier). */
export function baseCell(x, y, z) {
  if (z <= 2) return y >= 1 && y <= 3 && x !== 2;
  if (z <= 6) return !corner(x, y);
  return z <= 9 && !(z === 9 && corner(x, y));
}

const anywhere = () => true;
const eyes = (x, y, z) => y === 0 && (x === 1 || x === 3) && (z === 8 || z === 9);

/**
 * Slot order is part of the recipe. `cells`: which base cells the slot may repaint. `colours`: palette slot -> where
 * that colour is allowed inside the slot.
 */
export const SLOTS = {
  legs: { budget: 36, cells: (x, y, z) => z <= 2, colours: { [PANTS]: anywhere, [SHOES]: (x, y, z) => z <= 1 } },
  torso: {
    budget: 60, cells: (x, y, z) => z >= 3 && z <= 6 && x >= 1 && x <= 3,
    colours: { [OUTFIT]: anywhere, [ACCENT]: anywhere, [METAL]: anywhere, [HAT]: anywhere },
  },
  arms: {
    budget: 24, cells: (x, y, z) => z >= 3 && z <= 6 && (x === 0 || x === 4),
    colours: { [OUTFIT_SHADE]: (x, y, z) => z >= 4, [SKIN]: (x, y, z) => z === 3, [ACCENT]: anywhere, [METAL]: anywhere },
  },
  face: {
    budget: 8, cells: (x, y, z) => y === 0 && z >= 7,
    colours: {
      [EYE]: eyes,
      [GLOW]: (x, y, z) => eyes(x, y, z) || z === 8,
      [CHEEK]: (x, y, z) => z === 7 && (x === 1 || x === 3),
      [MOUTH]: (x, y, z) => z === 7 && x === 2,
    },
  },
  hair: {
    budget: 48, cells: (x, y, z) => z >= 7 && (z === 9 || y === 4 || ((x === 0 || x === 4) && y >= 1 && z >= 8)),
    colours: { [HAIR]: anywhere, [HAT]: anywhere, [METAL]: anywhere, [GLOW]: (x, y, z) => z === 9 && x === 2 && y === 2 },
  },
  headwear: {
    budget: 21, cells: (x, y, z) => z === 9,
    colours: { [HAIR]: anywhere, [HAT]: anywhere, [OUTFIT]: anywhere, [METAL]: anywhere, [ACCENT]: anywhere, [GLOW]: anywhere },
  },
  back: {
    budget: 12, cells: (x, y, z) => y === 4 && z >= 3 && z <= 6 && x >= 1 && x <= 3,
    colours: { [ACCENT]: anywhere, [HAT]: anywhere, [METAL]: anywhere },
  },
};

/** Where two parts share a cell the later one wins. The base is painted first. */
export const PAINT_ORDER = ["legs", "torso", "arms", "back", "face", "hair", "headwear"];
const OPTIONAL = ["hair", "headwear", "back"];

export function validatePart(slot, size, voxels) {
  const rule = SLOTS[slot];
  const errors = [];
  if (!size || size.some((v, i) => v !== SIZE[i])) errors.push(`canvas is ${size}, expected ${SIZE}`);
  if (!voxels.length) return [...errors, "no voxels"];
  if (voxels.length > rule.budget) errors.push(`${voxels.length} voxels, budget is ${rule.budget}`);
  const cells = new Set(voxels.map(([x, y, z]) => `${x},${y},${z}`));
  for (const [x, y, z, c] of voxels) {
    const at = `voxel ${x},${y},${z}`;
    if (!baseCell(x, y, z)) errors.push(`${at} is outside the figure's silhouette (rule 1)`);
    else if (!rule.cells(x, y, z)) errors.push(`${at} is outside the ${slot} cells (rule 2)`);
    else if (!(c in rule.colours)) errors.push(`${at}: colour ${c} is not a ${slot} colour (rule 5)`);
    else if (!rule.colours[c](x, y, z)) errors.push(`${at}: colour ${c} is not allowed there (rules 2, 3)`);
    const mirror = voxels.find((v) => v[0] === 4 - x && v[1] === y && v[2] === z);
    if (!mirror || mirror[3] !== c) errors.push(`${at} has no mirror at ${4 - x},${y},${z} (rule 4)`);
  }
  return [...new Set(errors)];
}

/** Pairs where more than 60 % of one optional part would be painted over by the other. */
export function findExclusions(parts) {
  const cells = new Map(parts.map((p) => [p.id, new Set(p.voxels.map((v) => `${v[0]},${v[1]},${v[2]}`))]));
  const layer = (p) => PAINT_ORDER.indexOf(p.slot);
  const pairs = [];
  for (const a of parts)
    for (const b of parts) {
      if (a.id >= b.id || a.slot === b.slot || !OPTIONAL.includes(a.slot) || !OPTIONAL.includes(b.slot)) continue;
      const [under, over] = layer(a) < layer(b) ? [a, b] : [b, a];
      let hidden = 0;
      for (const key of cells.get(under.id)) if (cells.get(over.id).has(key)) hidden++;
      if (hidden > cells.get(under.id).size * 0.6) pairs.push([a.id, b.id]);
    }
  return pairs;
}
