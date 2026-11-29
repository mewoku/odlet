// Draws the first drafts of every part as .vox files, plus the template. They are meant to be repainted by hand in
// MagicaVoxel, so existing files are kept unless --force is given.
//   node make-drafts.mjs [--force]
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { writeVox } from "./vox.mjs";
import { OUTFIT, OUTFIT_SHADE, PANTS, PREVIEW, Part, SHOES, SIZE, SKIN } from "./draw/lib.mjs";
import * as sets from "./draw/sets.mjs";
import * as legends from "./draw/legends.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const force = process.argv.includes("--force");
const parts = { ...sets.parts, ...legends.parts };

let written = 0, kept = 0;
const save = (relative, voxels) => {
  const path = join(here, "parts", relative + ".vox");
  if (existsSync(path) && !force) return void kept++;
  mkdirSync(dirname(path), { recursive: true });
  writeVox(path, SIZE, voxels, PREVIEW);
  written++;
};

for (const [name, p] of Object.entries(parts)) save(name, p.voxels);

// Template: the base figure every part repaints, in the forge's base colours.
const template = new Part();
template.box([0, 1], [1, 3], 0, SHOES).box([3, 4], [1, 3], 0, SHOES).box([0, 1], [1, 3], [1, 2], PANTS).box([3, 4], [1, 3], [1, 2], PANTS);
template.box([1, 3], [0, 4], [3, 6], OUTFIT).both(0, [1, 3], [4, 6], OUTFIT_SHADE).both(0, [1, 3], 3, SKIN);
template.box([0, 4], [0, 4], [7, 9], SKIN);
for (const x of [0, 4]) for (const y of [0, 4]) template.set(x, y, 9, 0);
save("template", template.voxels);
console.log(`drafts: ${written} written, ${kept} kept`);
