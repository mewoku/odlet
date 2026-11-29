// Minimal MagicaVoxel .vox (version 150) reading and writing: one model with SIZE, XYZI and RGBA.
import { readFileSync, writeFileSync } from "node:fs";

const chunk = (id, content, children = Buffer.alloc(0)) => {
  const head = Buffer.alloc(12);
  head.write(id, 0, "ascii");
  head.writeInt32LE(content.length, 4);
  head.writeInt32LE(children.length, 8);
  return Buffer.concat([head, content, children]);
};

/** `voxels` is a Map "x,y,z" -> palette index (1-255); `palette` maps index -> 0xRRGGBB. */
export function writeVox(path, [sx, sy, sz], voxels, palette) {
  const size = Buffer.alloc(12);
  [sx, sy, sz].forEach((v, i) => size.writeInt32LE(v, i * 4));

  const xyzi = Buffer.alloc(4 + voxels.size * 4);
  xyzi.writeInt32LE(voxels.size, 0);
  let at = 4;
  for (const [key, index] of voxels) {
    for (const v of key.split(",")) xyzi.writeUInt8(Number(v), at++);
    xyzi.writeUInt8(index, at++);
  }

  // RGBA entry n holds the colour of palette index n + 1.
  const rgba = Buffer.alloc(256 * 4);
  for (let i = 0; i < 255; i++) {
    const rgb = palette.get(i + 1) ?? 0x808080;
    rgba.set([(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255, 255], i * 4);
  }

  const header = Buffer.alloc(8);
  header.write("VOX ", 0, "ascii");
  header.writeInt32LE(150, 4);
  const children = Buffer.concat([chunk("SIZE", size), chunk("XYZI", xyzi), chunk("RGBA", rgba)]);
  writeFileSync(path, Buffer.concat([header, chunk("MAIN", Buffer.alloc(0), children)]));
}

export function readVox(path) {
  const data = readFileSync(path);
  if (data.toString("ascii", 0, 4) !== "VOX ") throw new Error(`${path}: not a .vox file`);
  let size, palette, models = 0;
  const voxels = new Map();
  const walk = (from, to) => {
    for (let at = from; at < to; ) {
      const id = data.toString("ascii", at, at + 4);
      const length = data.readInt32LE(at + 4);
      const childLength = data.readInt32LE(at + 8);
      const body = at + 12;
      if (id === "SIZE") size = [0, 4, 8].map((o) => data.readInt32LE(body + o));
      if (id === "RGBA") {
        palette = [0];
        for (let i = 0; i < 255; i++) palette.push(data.readUIntBE(body + i * 4, 3));
      }
      if (id === "XYZI") {
        if (++models > 1) throw new Error(`${path}: one object per part`);
        const count = data.readInt32LE(body);
        for (let i = 0; i < count; i++) {
          const [x, y, z, c] = data.subarray(body + 4 + i * 4, body + 8 + i * 4);
          voxels.set(`${x},${y},${z}`, c);
        }
      }
      walk(body + length, body + length + childLength);
      at = body + length + childLength;
    }
  };
  walk(8, data.length);
  return { size, voxels, palette };
}
