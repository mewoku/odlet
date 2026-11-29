// Drawing helpers for the part drafts. Parts are drawn in the game's own figure format (docs/PLAN_V2.md §5):
// the 5 x 5 x 10 tier, voxel values 1-15 = the figure palette slots of FigureGenerator. A finished character is an
// ordinary RF1 figure. Coordinates: x right, y 0 = front, z up. Layout, as in the generator:
//   legs z 0-2 (x 0-1 and 3-4, y 1-3), torso z 3-6 (x 1-3), arms x 0 and 4 (y 1-3, hand at z 3), head z 7-9.

export const SIZE = [5, 5, 10];

// FigureGenerator palette slots.
export const SKIN = 1, SKIN_SHADE = 2, OUTFIT = 3, OUTFIT_SHADE = 4, ACCENT = 5, EYE = 6, HAIR = 7, HAT = 8,
  PANTS = 9, SHOES = 10, MOUTH = 11, GLOW = 12, CHEEK = 13, METAL = 14, WHITE = 15;

/** One generated palette, so the .vox files preview in game colours. Characters get their own palette. */
export const PREVIEW = new Map(Object.entries({
  1: 0xffd9b3, 2: 0xbfa286, 3: 0xe7e8e5, 4: 0xadaeab, 5: 0x11c5b3, 6: 0x17181c, 7: 0x5a3825, 8: 0xff3b5c,
  9: 0x135b73, 10: 0xe7e8e5, 11: 0x8d3b3b, 12: 0x8fe3ff, 13: 0xff8a8a, 14: 0xffc83d, 15: 0xe7e8e5,
}).map(([k, v]) => [Number(k), v]));

const range = (v) => (Array.isArray(v) ? v : [v, v]);

export class Part {
  voxels = new Map();
  set(x, y, z, c) {
    if (x < 0 || y < 0 || z < 0 || x >= SIZE[0] || y >= SIZE[1] || z >= SIZE[2])
      throw new Error(`voxel outside the figure: ${x},${y},${z}`);
    if (c) this.voxels.set(`${x},${y},${z}`, c);
    else this.voxels.delete(`${x},${y},${z}`);
    return this;
  }
  /** Inclusive ranges; each argument is a number or [from, to]. Colour 0 carves. */
  box(x, y, z, c) {
    const [x0, x1] = range(x), [y0, y1] = range(y), [z0, z1] = range(z);
    for (let k = z0; k <= z1; k++) for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) this.set(i, j, k, c);
    return this;
  }
  /** Box with its four upright edges knocked off. */
  round(x, y, z, c) {
    this.box(x, y, z, c);
    for (const i of range(x)) for (const j of range(y)) this.box(i, j, z, 0);
    return this;
  }
  /** The same box mirrored across the centre column x 2. */
  both(x, y, z, c) {
    const [x0, x1] = range(x);
    this.box([x0, x1], y, z, c);
    return this.box([4 - x1, 4 - x0], y, z, c);
  }
  dots(c, ...points) {
    for (const [x, y, z] of points) this.set(x, y, z, c);
    return this;
  }
}

export function collector() {
  const parts = {};
  const part = (name, draw) => {
    const p = new Part();
    draw(p);
    parts[name] = p;
  };
  return { parts, part };
}

// The base figure (what every generated figure is before its traits) is painted by the forge itself; parts only repaint
// cells of it. See rules.mjs and docs/CHARACTER_FORGE.md "Rules from the original figures".

/** Row of the top layer without its corners, the head's cap. */
export function top(p, colour) {
  p.round([0, 4], [0, 4], 9, colour);
}

/** The back row of the head. */
export function back(p, colour) {
  p.box([0, 4], 4, [7, 8], colour).box([1, 3], 4, 9, colour);
}

/** The head's side columns above the eye line, as the generator's long hair. */
export function sides(p, colour) {
  p.both(0, [1, 3], [8, 9], colour).both(0, 4, 8, colour);
  p.both(0, 3, 9, colour).both(0, [1, 2], 9, colour);
}

/** A ring around the outside of one torso layer (front and back rows of the outfit, both arms). */
export function rim(p, z, colour, arms) {
  p.box([1, 3], 0, z, colour).box([1, 3], 4, z, colour);
  if (arms) p.both(0, [1, 3], z, colour);
}
