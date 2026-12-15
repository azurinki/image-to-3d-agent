import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { exec, execFileSync, spawnSync } from 'node:child_process';
import { deflateSync, inflateSync } from 'node:zlib';
import ManifoldModule from '../../vostoklabs-3d-sandbox/node_modules/.pnpm/manifold-3d@3.5.1_@gltf-transform+core@4.4.1_@gltf-transform+extensions@4.4.1_@gltf-tra_7e18b27e6eb4de4a62c630784cb5a8ef/node_modules/manifold-3d/manifold.js';
import {
  buildThreeMF,
  buildStl,
  buildObj,
  readModel,
  type ExportPart,
} from '../../vostoklabs-3d-sandbox/packages/export/src/index';
import { stlToStep } from '../../vostoklabs-3d-sandbox/packages/mesh-to-cad/src/index';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const DEFAULT_WEB_URL = (process.env.CREATIVE_3D_SUITE_URL || 'https://3d.azurinki.com').replace(/\/+$/, '');

type RGB = [number, number, number];
type Vec2 = [number, number];
type Vec3 = [number, number, number];

function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0');
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
}

function rgbToHex(c: RGB): string {
  return `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
}

// ============================================================================
// Pure-JS PNG Encoder + 4-View Software 3D Preview Renderer (Zero Dependencies)
// ============================================================================

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, 'ascii');
  out.set(data, 8);
  const crc = crc32(out.subarray(4, 8 + data.length));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}

function encodePngRgba(width: number, height: number, rgba: Uint8Array): Buffer {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const dst = y * (width * 4 + 1);
    raw[dst] = 0; // filter None
    raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), dst + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit
  ihdr[9] = 6; // RGBA
  const compressed = deflateSync(raw, { level: 6 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// Crisp 5x7 pixel font for viewport labels & dimensions
const FONT_5X7: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10001', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '01010', '01010', '00100'],
  W: ['10001', '10001', '10001', '10001', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  ':': ['00000', '00100', '00100', '00000', '00100', '00100', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function drawText(
  buf: Uint8Array,
  W: number,
  H: number,
  text: string,
  x0: number,
  y0: number,
  scale: number,
  color: RGB,
) {
  const upper = text.toUpperCase();
  let cx = x0;
  for (const ch of upper) {
    const glyph = FONT_5X7[ch] || FONT_5X7[' ']!;
    for (let gy = 0; gy < 7; gy++) {
      const row = glyph[gy]!;
      for (let gx = 0; gx < 5; gx++) {
        if (row[gx] !== '1') continue;
        for (let sy = 0; sy < scale; sy++) {
          for (let sx = 0; sx < scale; sx++) {
            const px = cx + gx * scale + sx;
            const py = y0 + gy * scale + sy;
            if (px < 0 || px >= W || py < 0 || py >= H) continue;
            const off = (py * W + px) * 4;
            buf[off] = color[0];
            buf[off + 1] = color[1];
            buf[off + 2] = color[2];
            buf[off + 3] = 255;
          }
        }
      }
    }
    cx += 6 * scale;
  }
}

function norm3(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function renderMultiViewPreview(
  parts: ExportPart[],
  bbox: { min: Vec3; max: Vec3 },
  footerText: string,
): Buffer {
  const CELL = 420;
  const FOOTER = 36;
  const W = CELL * 2;
  const H = CELL * 2 + FOOTER;
  const rgba = new Uint8Array(W * H * 4);

  // Clean Cupertino studio daylight background (#EDF1F8)
  for (let i = 0; i < W * H; i++) {
    rgba[i * 4] = 237;
    rgba[i * 4 + 1] = 241;
    rgba[i * 4 + 2] = 248;
    rgba[i * 4 + 3] = 255;
  }

  const center: Vec3 = [
    (bbox.min[0] + bbox.max[0]) / 2,
    (bbox.min[1] + bbox.max[1]) / 2,
    (bbox.min[2] + bbox.max[2]) / 2,
  ];
  const sizeX = Math.max(1e-3, bbox.max[0] - bbox.min[0]);
  const sizeY = Math.max(1e-3, bbox.max[1] - bbox.min[1]);
  const sizeZ = Math.max(1e-3, bbox.max[2] - bbox.min[2]);
  const radius = Math.hypot(sizeX, sizeY, sizeZ) * 0.52;

  const views: { label: string; ox: number; oy: number; dir: Vec3 }[] = [
    { label: 'ISO 3/4', ox: 0, oy: 0, dir: norm3([1, -1.15, 0.72]) },
    { label: 'FRONT', ox: CELL, oy: 0, dir: [0, -1, 0.08] },
    { label: 'RIGHT', ox: 0, oy: CELL, dir: [1, 0, 0.08] },
    { label: 'BACK', ox: CELL, oy: CELL, dir: [0, 1, 0.12] },
  ];

  const keyLight = norm3([0.45, -0.65, 0.78]);
  const fillLight = norm3([-0.7, 0.4, 0.35]);

  for (const view of views) {
    const zbuf = new Float32Array(CELL * CELL);
    zbuf.fill(-Infinity);

    // Subtle card background inside each quadrant
    for (let y = 8; y < CELL - 8; y++) {
      for (let x = 8; x < CELL - 8; x++) {
        const py = view.oy + y;
        const px = view.ox + x;
        const off = (py * W + px) * 4;
        const grad = 248 - Math.round((y / CELL) * 10);
        rgba[off] = grad;
        rgba[off + 1] = Math.min(255, grad + 2);
        rgba[off + 2] = Math.min(255, grad + 6);
        rgba[off + 3] = 255;
      }
    }

    const fwd = norm3(view.dir); // vector from origin toward camera
    const worldUp: Vec3 = [0, 0, 1];
    const right = norm3(cross3(worldUp, fwd));
    const up = norm3(cross3(fwd, right));
    const scale = (CELL * 0.74) / (radius * 2);

    const project = (x: number, y: number, z: number): Vec3 => {
      const dx = x - center[0];
      const dy = y - center[1];
      const dz = z - center[2];
      const sx = CELL * 0.5 + (dx * right[0] + dy * right[1] + dz * right[2]) * scale;
      const sy = CELL * 0.53 - (dx * up[0] + dy * up[1] + dz * up[2]) * scale;
      const sz = dx * fwd[0] + dy * fwd[1] + dz * fwd[2];
      return [sx, sy, sz];
    };

    // Draw subtle print bed reference grid at z = bbox.min[2]
    const gridSpan = Math.max(sizeX, sizeY) * 0.65;
    const gridSteps = 6;
    const drawLine = (a: Vec3, b: Vec3, col: RGB) => {
      const pa = project(a[0], a[1], a[2]);
      const pb = project(b[0], b[1], b[2]);
      const steps = Math.max(1, Math.ceil(Math.hypot(pb[0] - pa[0], pb[1] - pa[1])));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const px = Math.round(pa[0] + (pb[0] - pa[0]) * t);
        const py = Math.round(pa[1] + (pb[1] - pa[1]) * t);
        const pz = pa[2] + (pb[2] - pa[2]) * t - 0.5;
        if (px < 10 || px >= CELL - 10 || py < 10 || py >= CELL - 10) continue;
        const zi = py * CELL + px;
        if (pz > zbuf[zi]!) {
          const off = ((view.oy + py) * W + (view.ox + px)) * 4;
          rgba[off] = col[0];
          rgba[off + 1] = col[1];
          rgba[off + 2] = col[2];
        }
      }
    };
    const gz = bbox.min[2];
    for (let i = -gridSteps; i <= gridSteps; i++) {
      const d = (i / gridSteps) * gridSpan;
      drawLine([center[0] - gridSpan, center[1] + d, gz], [center[0] + gridSpan, center[1] + d, gz], [218, 224, 236]);
      drawLine([center[0] + d, center[1] - gridSpan, gz], [center[0] + d, center[1] + gridSpan, gz], [218, 224, 236]);
    }

    // Rasterize all triangles with per-face shading + Z-buffer
    for (const part of parts) {
      const pos = part.positions;
      const idx = part.indices;
      const [cr, cg, cb] = part.color;

      for (let i = 0; i < idx.length; i += 3) {
        const i0 = idx[i]! * 3;
        const i1 = idx[i + 1]! * 3;
        const i2 = idx[i + 2]! * 3;

        const x0 = pos[i0]!, y0 = pos[i0 + 1]!, z0 = pos[i0 + 2]!;
        const x1 = pos[i1]!, y1 = pos[i1 + 1]!, z1 = pos[i1 + 2]!;
        const x2 = pos[i2]!, y2 = pos[i2 + 1]!, z2 = pos[i2 + 2]!;

        const n = norm3(cross3([x1 - x0, y1 - y0, z1 - z0], [x2 - x0, y2 - y0, z2 - z0]));
        const ndotv = dot3(n, fwd);
        if (ndotv <= -0.05) continue; // backface cull

        const p0 = project(x0, y0, z0);
        const p1 = project(x1, y1, z1);
        const p2 = project(x2, y2, z2);

        const minX = Math.max(10, Math.floor(Math.min(p0[0], p1[0], p2[0])));
        const maxX = Math.min(CELL - 11, Math.ceil(Math.max(p0[0], p1[0], p2[0])));
        const minY = Math.max(10, Math.floor(Math.min(p0[1], p1[1], p2[1])));
        const maxY = Math.min(CELL - 11, Math.ceil(Math.max(p0[1], p1[1], p2[1])));
        if (minX > maxX || minY > maxY) continue;

        const denom = (p1[1] - p2[1]) * (p0[0] - p2[0]) + (p2[0] - p1[0]) * (p0[1] - p2[1]);
        if (Math.abs(denom) < 1e-5) continue;

        const diff1 = Math.max(0, dot3(n, keyLight));
        const diff2 = Math.max(0, dot3(n, fillLight));
        const rim = Math.pow(Math.max(0, 1 - Math.abs(ndotv)), 2) * 0.14;
        const shade = Math.min(1.18, 0.34 + diff1 * 0.62 + diff2 * 0.22 + rim);

        const rCol = Math.min(255, Math.round(cr * shade));
        const gCol = Math.min(255, Math.round(cg * shade));
        const bCol = Math.min(255, Math.round(cb * shade));

        for (let py = minY; py <= maxY; py++) {
          for (let px = minX; px <= maxX; px++) {
            const w0 = ((p1[1] - p2[1]) * (px - p2[0]) + (p2[0] - p1[0]) * (py - p2[1])) / denom;
            if (w0 < -1e-4) continue;
            const w1 = ((p2[1] - p0[1]) * (px - p2[0]) + (p0[0] - p2[0]) * (py - p2[1])) / denom;
            if (w1 < -1e-4) continue;
            const w2 = 1 - w0 - w1;
            if (w2 < -1e-4) continue;

            const depth = w0 * p0[2] + w1 * p1[2] + w2 * p2[2];
            const zi = py * CELL + px;
            if (depth > zbuf[zi]!) {
              zbuf[zi] = depth;
              const off = ((view.oy + py) * W + (view.ox + px)) * 4;
              rgba[off] = rCol;
              rgba[off + 1] = gCol;
              rgba[off + 2] = bCol;
              rgba[off + 3] = 255;
            }
          }
        }
      }
    }

    drawText(rgba, W, H, view.label, view.ox + 20, view.oy + 18, 2, [30, 41, 59]);
  }

  // Footer dimensions bar
  for (let y = CELL * 2; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const off = (y * W + x) * 4;
      rgba[off] = 30;
      rgba[off + 1] = 41;
      rgba[off + 2] = 59;
      rgba[off + 3] = 255;
    }
  }
  drawText(rgba, W, H, footerText, 18, CELL * 2 + 11, 2, [241, 245, 249]);

  return encodePngRgba(W, H, rgba);
}

// ============================================================================
// Manifold-3D Watertight Parametric CAD DSL (Auto-Tracked Memory)
// ============================================================================

class Solid {
  constructor(
    public readonly raw: any,
    private readonly cad: CadContext,
  ) {}

  translate(x = 0, y = 0, z = 0): Solid {
    return this.cad.wrap(this.raw.translate([x, y, z]));
  }

  rotate(rxDeg = 0, ryDeg = 0, rzDeg = 0): Solid {
    return this.cad.wrap(this.raw.rotate([rxDeg, ryDeg, rzDeg]));
  }

  scale(sx: number, sy = sx, sz = sx): Solid {
    return this.cad.wrap(this.raw.scale([sx, sy, sz]));
  }

  mirror(axis: 'x' | 'y' | 'z'): Solid {
    const n: Vec3 = axis === 'x' ? [1, 0, 0] : axis === 'y' ? [0, 1, 0] : [0, 0, 1];
    return this.cad.wrap(this.raw.mirror(n));
  }

  warp(fn: (x: number, y: number, z: number) => Vec3): Solid {
    return this.cad.wrap(
      this.raw.warp((v: number[]) => {
        const [nx, ny, nz] = fn(v[0]!, v[1]!, v[2]!);
        v[0] = nx;
        v[1] = ny;
        v[2] = nz;
      }),
    );
  }

  refine(n: number): Solid {
    return this.cad.wrap(this.raw.refine(n));
  }

  smooth(subdivisions = 1): Solid {
    const smoothed = this.cad.wrap(this.raw.smoothOut(60, 0));
    return subdivisions > 0 ? smoothed.refine(Math.max(2, subdivisions + 1)) : smoothed;
  }

  union(...others: Solid[]): Solid {
    return this.cad.union(this, ...others);
  }

  subtract(...cutters: Solid[]): Solid {
    return this.cad.subtract(this, ...cutters);
  }

  intersect(...others: Solid[]): Solid {
    return this.cad.intersect(this, ...others);
  }

  hull(...others: Solid[]): Solid {
    return this.cad.hull(this, ...others);
  }

  bbox(): { min: Vec3; max: Vec3; size: Vec3 } {
    const b = this.raw.boundingBox();
    const min: Vec3 = [b.min[0], b.min[1], b.min[2]];
    const max: Vec3 = [b.max[0], b.max[1], b.max[2]];
    return { min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] };
  }

  volume(): number {
    return this.raw.volume();
  }

  ground(targetZ = 0): Solid {
    const b = this.bbox();
    return this.translate(0, 0, targetZ - b.min[2]);
  }

  centerXY(): Solid {
    const b = this.bbox();
    return this.translate(-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2, 0);
  }

  scaleToHeight(targetMm: number): Solid {
    const h = this.bbox().size[2];
    if (h <= 1e-5) return this;
    return this.scale(targetMm / h);
  }

  scaleToMaxDim(targetMm: number): Solid {
    const s = this.bbox().size;
    const maxDim = Math.max(s[0], s[1], s[2]);
    if (maxDim <= 1e-5) return this;
    return this.scale(targetMm / maxDim);
  }
}

interface BuiltPart {
  name: string;
  solid: Solid;
  color: string;
}

// ============================================================================
// Pure-JS PNG Decoder + Cross-Platform Raster Loader (Zero External Packages!)
// ============================================================================

interface RgbaImage {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

function paethPred(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePngBuffer(buf: Buffer): RgbaImage | null {
  if (buf.length < 33) return null;
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < 8; i++) if (buf[i] !== sig[i]) return null;
  let width = 0, height = 0, bitDepth = 0, colorType = 0, interlace = 0;
  let plte: Buffer | null = null;
  let trns: Buffer | null = null;
  const idat: Buffer[] = [];
  let off = 8;
  while (off + 12 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.subarray(off + 4, off + 8).toString('ascii');
    const ds = off + 8;
    const de = ds + len;
    if (de + 4 > buf.length) break;
    const chunk = buf.subarray(ds, de);
    if (type === 'IHDR') {
      width = chunk.readUInt32BE(0);
      height = chunk.readUInt32BE(4);
      bitDepth = chunk[8]!;
      colorType = chunk[9]!;
      interlace = chunk[12]!;
    } else if (type === 'PLTE') plte = chunk;
    else if (type === 'tRNS') trns = chunk;
    else if (type === 'IDAT') idat.push(chunk);
    else if (type === 'IEND') break;
    off = de + 4;
  }
  if (!width || !height || !idat.length || interlace !== 0) return null;
  const ch = colorType === 0 ? 1 : colorType === 2 ? 3 : colorType === 3 ? 1 : colorType === 4 ? 2 : colorType === 6 ? 4 : 0;
  if (!ch || ![1, 2, 4, 8, 16].includes(bitDepth)) return null;
  const raw = inflateSync(Buffer.concat(idat));
  const bppBits = ch * bitDepth;
  const bpp = Math.max(1, Math.ceil(bppBits / 8));
  const rowBytes = Math.ceil((width * bppBits) / 8);
  const stride = rowBytes + 1;
  if (raw.length < stride * height) return null;
  const recon = new Uint8Array(rowBytes * height);
  for (let y = 0; y < height; y++) {
    const flt = raw[y * stride]!;
    const so = y * stride + 1;
    const doff = y * rowBytes;
    const poff = (y - 1) * rowBytes;
    for (let x = 0; x < rowBytes; x++) {
      const byte = raw[so + x]!;
      const a = x >= bpp ? recon[doff + x - bpp]! : 0;
      const b = y > 0 ? recon[poff + x]! : 0;
      const c = x >= bpp && y > 0 ? recon[poff + x - bpp]! : 0;
      let v = byte;
      if (flt === 1) v = (byte + a) & 0xff;
      else if (flt === 2) v = (byte + b) & 0xff;
      else if (flt === 3) v = (byte + ((a + b) >> 1)) & 0xff;
      else if (flt === 4) v = (byte + paethPred(a, b, c)) & 0xff;
      recon[doff + x] = v;
    }
  }
  const out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const rs = y * rowBytes;
    for (let x = 0; x < width; x++) {
      const oi = (y * width + x) * 4;
      if (colorType === 6 && bitDepth === 8) {
        const s = rs + x * 4;
        out[oi] = recon[s]!; out[oi + 1] = recon[s + 1]!; out[oi + 2] = recon[s + 2]!; out[oi + 3] = recon[s + 3]!;
      } else if (colorType === 2 && bitDepth === 8) {
        const s = rs + x * 3;
        out[oi] = recon[s]!; out[oi + 1] = recon[s + 1]!; out[oi + 2] = recon[s + 2]!; out[oi + 3] = 255;
      } else if (colorType === 4 && bitDepth === 8) {
        const s = rs + x * 2;
        const g = recon[s]!;
        out[oi] = g; out[oi + 1] = g; out[oi + 2] = g; out[oi + 3] = recon[s + 1]!;
      } else if (colorType === 0 && bitDepth === 8) {
        const g = recon[rs + x]!;
        out[oi] = g; out[oi + 1] = g; out[oi + 2] = g; out[oi + 3] = 255;
      } else if (colorType === 3 && plte) {
        const idx = bitDepth === 8 ? recon[rs + x]! : (recon[rs + ((x * bitDepth) >> 3)]! >> (8 - bitDepth - ((x * bitDepth) & 7))) & ((1 << bitDepth) - 1);
        out[oi] = plte[idx * 3] ?? 0;
        out[oi + 1] = plte[idx * 3 + 1] ?? 0;
        out[oi + 2] = plte[idx * 3 + 2] ?? 0;
        out[oi + 3] = trns && idx < trns.length ? trns[idx]! : 255;
      } else if (bitDepth === 16) {
        const s = rs + x * ch * 2;
        const g = recon[s]!;
        if (colorType === 6) {
          out[oi] = recon[s]!; out[oi + 1] = recon[s + 2]!; out[oi + 2] = recon[s + 4]!; out[oi + 3] = recon[s + 6]!;
        } else if (colorType === 2) {
          out[oi] = recon[s]!; out[oi + 1] = recon[s + 2]!; out[oi + 2] = recon[s + 4]!; out[oi + 3] = 255;
        } else if (colorType === 4) {
          out[oi] = g; out[oi + 1] = g; out[oi + 2] = g; out[oi + 3] = recon[s + 2]!;
        } else {
          out[oi] = g; out[oi + 1] = g; out[oi + 2] = g; out[oi + 3] = 255;
        }
      }
    }
  }
  return { data: out, width, height };
}

function decodeRasterImage(filePath: string): RgbaImage {
  const raw = readFileSync(filePath);
  const direct = decodePngBuffer(raw);
  if (direct) return direct;

  // Cross-platform zero-dependency conversion for JPG/WebP/HEIC -> temporary PNG -> pure-JS decode
  const tmpPng = join(tmpdir(), `cad-img-${process.pid}-${Date.now()}.png`);
  try {
    if (process.platform === 'darwin') {
      try {
        execFileSync('sips', ['-s', 'format', 'png', filePath, '--out', tmpPng], { stdio: 'ignore' });
        if (existsSync(tmpPng)) {
          const dec = decodePngBuffer(readFileSync(tmpPng));
          if (dec) return dec;
        }
      } catch {}
    }
    for (const py of ['python3', 'python']) {
      try {
        execFileSync(
          py,
          ['-c', 'import sys; from PIL import Image, ImageOps; ImageOps.exif_transpose(Image.open(sys.argv[1])).convert("RGBA").save(sys.argv[2], "PNG")', filePath, tmpPng],
          { stdio: 'ignore' },
        );
        if (existsSync(tmpPng)) {
          const dec = decodePngBuffer(readFileSync(tmpPng));
          if (dec) return dec;
        }
      } catch {}
    }
    for (const bin of ['magick', 'convert']) {
      try {
        execFileSync(bin, [filePath, '-auto-orient', tmpPng], { stdio: 'ignore' });
        if (existsSync(tmpPng)) {
          const dec = decodePngBuffer(readFileSync(tmpPng));
          if (dec) return dec;
        }
      } catch {}
    }
    try {
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', filePath, '-frames:v', '1', tmpPng], { stdio: 'ignore' });
      if (existsSync(tmpPng)) {
        const dec = decodePngBuffer(readFileSync(tmpPng));
        if (dec) return dec;
      }
    } catch {}
  } finally {
    if (existsSync(tmpPng)) {
      try { rmSync(tmpPng, { force: true }); } catch {}
    }
  }
  throw new Error(`Could not decode "${basename(filePath)}". PNG images work natively with zero dependencies; convert JPG/WebP to PNG first or install Pillow.`);
}

// ============================================================================
// Pure-JS Binary glTF (.glb) Parser + Vertex Welder (Zero External Apps!)
// ============================================================================

function mat4Identity(): number[] {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

function mat4Mul(a: number[], b: number[]): number[] {
  const out = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[0 * 4 + r]! * b[c * 4 + 0]! +
        a[1 * 4 + r]! * b[c * 4 + 1]! +
        a[2 * 4 + r]! * b[c * 4 + 2]! +
        a[3 * 4 + r]! * b[c * 4 + 3]!;
    }
  }
  return out;
}

function mat4FromTrs(t?: number[], r?: number[], s?: number[]): number[] {
  const [tx, ty, tz] = t ?? [0, 0, 0];
  const [qx, qy, qz, qw] = r ?? [0, 0, 0, 1];
  const [sx, sy, sz] = s ?? [1, 1, 1];
  const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
  const xx = qx * x2, xy = qx * y2, xz = qx * z2;
  const yy = qy * y2, yz = qy * z2, zz = qz * z2;
  const wx = qw * x2, wy = qw * y2, wz = qw * z2;
  return [
    (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
    (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
    (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
    tx, ty, tz, 1,
  ];
}

function transformPt(m: number[], x: number, y: number, z: number): Vec3 {
  return [
    m[0]! * x + m[4]! * y + m[8]! * z + m[12]!,
    m[1]! * x + m[5]! * y + m[9]! * z + m[13]!,
    m[2]! * x + m[6]! * y + m[10]! * z + m[14]!,
  ];
}

function parseGlbMesh(bytes: Uint8Array): { positions: Float32Array; indices: Uint32Array } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67) {
    throw new Error('Invalid .glb binary header');
  }
  let offset = 12;
  let gltf: any = null;
  let bin: Uint8Array | null = null;
  while (offset + 8 <= bytes.byteLength) {
    const chunkLen = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    const chunkData = bytes.subarray(offset + 8, offset + 8 + chunkLen);
    if (chunkType === 0x4e4f534a) {
      gltf = JSON.parse(new TextDecoder().decode(chunkData));
    } else if (chunkType === 0x004e4942) {
      bin = chunkData;
    }
    offset += 8 + chunkLen;
  }
  if (!gltf || !bin) throw new Error('GLB missing JSON or BIN chunk');
  const binView = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);

  const readAccessorVec3 = (accIdx: number): Float32Array => {
    const acc = gltf.accessors[accIdx];
    const bv = gltf.bufferViews[acc.bufferView];
    const stride = bv.byteStride || 12;
    const base = (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const out = new Float32Array(acc.count * 3);
    for (let i = 0; i < acc.count; i++) {
      const o = base + i * stride;
      out[i * 3] = binView.getFloat32(o, true);
      out[i * 3 + 1] = binView.getFloat32(o + 4, true);
      out[i * 3 + 2] = binView.getFloat32(o + 8, true);
    }
    return out;
  };

  const readAccessorIndices = (accIdx: number): Uint32Array => {
    const acc = gltf.accessors[accIdx];
    const bv = gltf.bufferViews[acc.bufferView];
    const base = (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const out = new Uint32Array(acc.count);
    const ct = acc.componentType;
    const compSize = ct === 5121 ? 1 : ct === 5123 ? 2 : 4;
    const stride = bv.byteStride || compSize;
    for (let i = 0; i < acc.count; i++) {
      const o = base + i * stride;
      if (ct === 5121) out[i] = binView.getUint8(o);
      else if (ct === 5123) out[i] = binView.getUint16(o, true);
      else out[i] = binView.getUint32(o, true);
    }
    return out;
  };

  const allPos: number[] = [];
  const allIdx: number[] = [];

  const appendMesh = (meshIdx: number, worldMat: number[]) => {
    const mesh = gltf.meshes?.[meshIdx];
    if (!mesh) return;
    for (const prim of mesh.primitives || []) {
      if (prim.attributes?.POSITION === undefined) continue;
      if (prim.mode !== undefined && prim.mode !== 4) continue; // triangles only
      const pos = readAccessorVec3(prim.attributes.POSITION);
      const vBase = allPos.length / 3;
      for (let i = 0; i < pos.length; i += 3) {
        const [wx, wy, wz] = transformPt(worldMat, pos[i]!, pos[i + 1]!, pos[i + 2]!);
        // Convert glTF Y-up into 3D-print Z-up: (X, Y, Z) -> (X, -Z, Y)
        allPos.push(wx, -wz, wy);
      }
      if (prim.indices !== undefined) {
        const idx = readAccessorIndices(prim.indices);
        for (let i = 0; i < idx.length; i++) allIdx.push(vBase + idx[i]!);
      } else {
        const vCount = pos.length / 3;
        for (let i = 0; i < vCount; i++) allIdx.push(vBase + i);
      }
    }
  };

  const walkNode = (nodeIdx: number, parentMat: number[]) => {
    const node = gltf.nodes?.[nodeIdx];
    if (!node) return;
    const local = node.matrix ? node.matrix : mat4FromTrs(node.translation, node.rotation, node.scale);
    const world = mat4Mul(parentMat, local);
    if (node.mesh !== undefined) appendMesh(node.mesh, world);
    for (const child of node.children || []) walkNode(child, world);
  };

  const scene = gltf.scenes?.[gltf.scene ?? 0];
  if (scene?.nodes?.length) {
    for (const rootIdx of scene.nodes) walkNode(rootIdx, mat4Identity());
  } else if (gltf.meshes?.length) {
    for (let i = 0; i < gltf.meshes.length; i++) appendMesh(i, mat4Identity());
  }

  if (allPos.length === 0 || allIdx.length === 0) {
    throw new Error('GLB contained no triangle meshes');
  }
  return { positions: new Float32Array(allPos), indices: new Uint32Array(allIdx) };
}

function weldPositionsAndIndices(positions: Float32Array, indices: Uint32Array): { positions: Float32Array; indices: Uint32Array } {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i]!, y = positions[i + 1]!, z = positions[i + 2]!;
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  const span = Math.max(1e-4, maxX - minX, maxY - minY, maxZ - minZ);
  const quant = 1e5 / span;
  const map = new Map<string, number>();
  const newPos: number[] = [];
  const remap = new Uint32Array(positions.length / 3);
  for (let i = 0; i < positions.length / 3; i++) {
    const x = positions[i * 3]!, y = positions[i * 3 + 1]!, z = positions[i * 3 + 2]!;
    const key = `${Math.round(x * quant)},${Math.round(y * quant)},${Math.round(z * quant)}`;
    let idx = map.get(key);
    if (idx === undefined) {
      idx = newPos.length / 3;
      map.set(key, idx);
      newPos.push(x, y, z);
    }
    remap[i] = idx;
  }
  const newIdx: number[] = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = remap[indices[i]!]!;
    const b = remap[indices[i + 1]!]!;
    const c = remap[indices[i + 2]!]!;
    if (a !== b && b !== c && a !== c) newIdx.push(a, b, c);
  }
  return { positions: new Float32Array(newPos), indices: new Uint32Array(newIdx) };
}

class CadContext {
  private readonly tracked: any[] = [];
  public baseDir: string = process.cwd();

  constructor(private readonly wasm: any) {}

  wrap(raw: any): Solid {
    this.tracked.push(raw);
    return new Solid(raw, this);
  }

  private track(raw: any): any {
    this.tracked.push(raw);
    return raw;
  }

  dispose() {
    for (let i = this.tracked.length - 1; i >= 0; i--) {
      try {
        this.tracked[i]?.delete?.();
      } catch {
        // already freed
      }
    }
    this.tracked.length = 0;
  }

  // --- 3D Primitives ---

  box(w: number, d: number, h: number, opts?: { center?: boolean }): Solid {
    const m = this.wrap(this.wasm.Manifold.cube([w, d, h], true));
    return opts?.center ? m : m.translate(0, 0, h / 2);
  }

  roundedBox(w: number, d: number, h: number, r = 4, opts?: { segs?: number; center?: boolean }): Solid {
    const cr = Math.max(0, Math.min(r, Math.min(w, d) / 2 - 0.05));
    if (cr < 0.05) return this.box(w, d, h, opts);
    const segs = Math.max(4, Math.round((opts?.segs ?? 24) / 4));
    const hw = w / 2 - cr;
    const hd = d / 2 - cr;
    const pts: Vec2[] = [];
    const corners: [number, number, number][] = [
      [hw, -hd, -Math.PI / 2],
      [hw, hd, 0],
      [-hw, hd, Math.PI / 2],
      [-hw, -hd, Math.PI],
    ];
    for (const [cx, cy, a0] of corners) {
      for (let i = 0; i <= segs; i++) {
        const a = a0 + (Math.PI / 2) * (i / segs);
        pts.push([cx + Math.cos(a) * cr, cy + Math.sin(a) * cr]);
      }
    }
    return this.extrude(pts, h, { center: opts?.center ?? false });
  }

  /** True 3D box rounded on ALL 12 edges & 8 corners (great for organic housings, products, cute blocks). */
  filletBox(w: number, d: number, h: number, r = 4, opts?: { segs?: number; center?: boolean }): Solid {
    const cr = Math.max(0.1, Math.min(r, Math.min(w, d, h) / 2 - 0.05));
    const segs = opts?.segs ?? 20;
    const ix = Math.max(0.01, w / 2 - cr);
    const iy = Math.max(0.01, d / 2 - cr);
    const iz = Math.max(0.01, h / 2 - cr);
    const sp = this.sphere(cr, segs);
    const corners: Solid[] = [];
    for (const sx of [-ix, ix]) {
      for (const sy of [-iy, iy]) {
        for (const sz of [-iz, iz]) {
          corners.push(sp.translate(sx, sy, sz));
        }
      }
    }
    const res = this.hull(...corners);
    return opts?.center ? res : res.translate(0, 0, h / 2);
  }

  cylinder(h: number, rBottom: number, rTop = rBottom, segs = 48, opts?: { center?: boolean }): Solid {
    return this.wrap(this.wasm.Manifold.cylinder(h, rBottom, rTop, segs, opts?.center ?? false));
  }

  cone(h: number, r: number, segs = 48, opts?: { center?: boolean }): Solid {
    return this.cylinder(h, r, 0, segs, opts);
  }

  sphere(r: number, segs = 36): Solid {
    return this.wrap(this.wasm.Manifold.sphere(r, segs));
  }

  ellipsoid(rx: number, ry: number, rz: number, segs = 36): Solid {
    return this.sphere(1, segs).scale(rx, ry, rz);
  }

  /** Vertical capsule (cylinder with rounded hemispherical ends), bottom at Z=0 unless center=true. */
  capsule(r: number, totalHeight: number, segs = 32, opts?: { center?: boolean }): Solid {
    const span = Math.max(0, totalHeight - r * 2);
    if (span <= 0.05) {
      const s = this.sphere(r, segs);
      return opts?.center ? s : s.translate(0, 0, r);
    }
    const bot = this.sphere(r, segs).translate(0, 0, -span / 2);
    const top = this.sphere(r, segs).translate(0, 0, span / 2);
    const res = this.hull(bot, top);
    return opts?.center ? res : res.translate(0, 0, totalHeight / 2);
  }

  /** Torus (or partial arc if degrees < 360) lying in the XY plane centered at origin. */
  torus(majorR: number, minorR: number, opts?: { segs?: number; tubeSegs?: number; degrees?: number }): Solid {
    const segs = opts?.segs ?? 48;
    const tubeSegs = opts?.tubeSegs ?? 24;
    const degrees = opts?.degrees ?? 360;
    const prof: Vec2[] = [];
    for (let i = 0; i < tubeSegs; i++) {
      const a = (Math.PI * 2 * i) / tubeSegs;
      prof.push([majorR + Math.cos(a) * minorR, Math.sin(a) * minorR]);
    }
    return this.revolve(prof, { degrees, segs });
  }

  /** Right-triangular wedge (sloped ramp): base W x D on Z=0, rises to H at Y = +D/2. */
  wedge(w: number, d: number, h: number): Solid {
    const profile: Vec2[] = [
      [-d / 2, 0],
      [d / 2, 0],
      [d / 2, h],
    ];
    return this.extrude(profile, w, { center: true }).rotate(90, 0, 90);
  }

  // --- 2D -> 3D Sweeps, Revolves, Lofts, Tubes ---

  extrude(
    rings: Vec2[] | Vec2[][],
    height: number,
    opts?: { twist?: number; scaleTop?: Vec2 | number; slices?: number; center?: boolean },
  ): Solid {
    const polygons = Array.isArray(rings[0]?.[0]) ? (rings as Vec2[][]) : [rings as Vec2[]];
    const scaleTop: Vec2 =
      typeof opts?.scaleTop === 'number'
        ? [opts.scaleTop, opts.scaleTop]
        : opts?.scaleTop ?? [1, 1];
    const cs = this.track(new this.wasm.CrossSection(polygons, 'EvenOdd'));
    const raw = this.wasm.Manifold.extrude(
      cs,
      height,
      opts?.slices ?? 0,
      opts?.twist ?? 0,
      scaleTop,
      opts?.center ?? false,
    );
    return this.wrap(raw);
  }

  /** Revolve a 2D [radius >= 0, z] profile around the Z axis (vases, mugs, bottles, figurines, hats, domes). */
  revolve(profile: Vec2[], opts?: { degrees?: number; segs?: number }): Solid {
    const safeProfile: Vec2[] = profile.map(([r, z]) => [Math.max(0, r), z]);
    const cs = this.track(new this.wasm.CrossSection([safeProfile], 'EvenOdd'));
    const raw = this.wasm.Manifold.revolve(cs, opts?.segs ?? 64, opts?.degrees ?? 360);
    return this.wrap(raw);
  }

  /**
   * Loft smoothly between 2+ horizontal cross-sections along Z.
   * Each section is `{ z, rx, ry?, cx?, cy?, rotDeg? }` OR `{ z, points: Vec2[] }`.
   * Guaranteed watertight manifold mesh (uses equal-count ring resampling).
   */
  loft(
    sections: Array<
      | { z: number; rx: number; ry?: number; cx?: number; cy?: number; rotDeg?: number }
      | { z: number; points: Vec2[] }
    >,
    opts?: { segs?: number },
  ): Solid {
    if (sections.length < 2) throw new Error('cad.loft() requires at least 2 sections');
    const N = opts?.segs ?? 48;

    const sampleRing = (sec: (typeof sections)[number]): Vec3[] => {
      if ('points' in sec) {
        const pts = sec.points;
        const out: Vec3[] = [];
        for (let i = 0; i < N; i++) {
          const t = (i / N) * pts.length;
          const idx0 = Math.floor(t) % pts.length;
          const idx1 = (idx0 + 1) % pts.length;
          const f = t - Math.floor(t);
          const x = pts[idx0]![0] * (1 - f) + pts[idx1]![0] * f;
          const y = pts[idx0]![1] * (1 - f) + pts[idx1]![1] * f;
          out.push([x, y, sec.z]);
        }
        return out;
      }
      const rx = sec.rx;
      const ry = sec.ry ?? sec.rx;
      const cx = sec.cx ?? 0;
      const cy = sec.cy ?? 0;
      const rad = ((sec.rotDeg ?? 0) * Math.PI) / 180;
      const cosR = Math.cos(rad);
      const sinR = Math.sin(rad);
      const out: Vec3[] = [];
      for (let i = 0; i < N; i++) {
        const a = (Math.PI * 2 * i) / N;
        const lx = Math.cos(a) * rx;
        const ly = Math.sin(a) * ry;
        out.push([cx + lx * cosR - ly * sinR, cy + lx * sinR + ly * cosR, sec.z]);
      }
      return out;
    };

    const sorted = [...sections].sort((a, b) => a.z - b.z);
    const rings = sorted.map(sampleRing);
    const S = rings.length;

    const verts: number[] = [];
    const tris: number[] = [];

    for (const ring of rings) {
      for (const [x, y, z] of ring) verts.push(x, y, z);
    }

    // Side quads between adjacent rings
    for (let s = 0; s < S - 1; s++) {
      const aBase = s * N;
      const bBase = (s + 1) * N;
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        tris.push(aBase + i, aBase + j, bBase + j);
        tris.push(aBase + i, bBase + j, bBase + i);
      }
    }

    // Bottom cap center
    const botCenterIdx = verts.length / 3;
    let bx = 0, by = 0;
    for (const [x, y] of rings[0]!) { bx += x; by += y; }
    verts.push(bx / N, by / N, sorted[0]!.z);
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      tris.push(botCenterIdx, j, i);
    }

    // Top cap center
    const topCenterIdx = verts.length / 3;
    let tx = 0, ty = 0;
    for (const [x, y] of rings[S - 1]!) { tx += x; ty += y; }
    verts.push(tx / N, ty / N, sorted[S - 1]!.z);
    const topBase = (S - 1) * N;
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      tris.push(topCenterIdx, topBase + i, topBase + j);
    }

    const mesh = new this.wasm.Mesh({
      numProp: 3,
      vertProperties: new Float32Array(verts),
      triVerts: new Uint32Array(tris),
    });
    mesh.merge();
    return this.wrap(new this.wasm.Manifold(mesh));
  }

  /** Sweep a smooth rounded tube along a 3D polyline (mug handles, tails, frames, arches, limbs). */
  tube(path3d: Vec3[], radius: number | number[], opts?: { segs?: number; closed?: boolean }): Solid {
    if (path3d.length < 2) throw new Error('cad.tube() requires at least 2 3D points');
    const segs = opts?.segs ?? 18;
    const radAt = (i: number) => (Array.isArray(radius) ? radius[Math.min(i, radius.length - 1)]! : radius);
    const joints: Solid[] = [];
    const total = opts?.closed ? path3d.length : path3d.length - 1;
    for (let i = 0; i < total; i++) {
      const a = path3d[i]!;
      const b = path3d[(i + 1) % path3d.length]!;
      const sa = this.sphere(radAt(i), segs).translate(a[0], a[1], a[2]);
      const sb = this.sphere(radAt((i + 1) % path3d.length), segs).translate(b[0], b[1], b[2]);
      joints.push(this.hull(sa, sb));
    }
    return this.union(...joints);
  }

  // --- Booleans & Arrays ---

  union(...solids: Solid[]): Solid {
    const flat = solids.filter(Boolean);
    if (flat.length === 0) throw new Error('cad.union() requires at least 1 solid');
    if (flat.length === 1) return flat[0]!;
    return this.wrap(this.wasm.Manifold.union(flat.map((s) => s.raw)));
  }

  subtract(base: Solid, ...cutters: Solid[]): Solid {
    const valid = cutters.filter(Boolean);
    if (valid.length === 0) return base;
    const cutUnion = valid.length === 1 ? valid[0]! : this.union(...valid);
    return this.wrap(base.raw.subtract(cutUnion.raw));
  }

  intersect(...solids: Solid[]): Solid {
    const flat = solids.filter(Boolean);
    if (flat.length === 0) throw new Error('cad.intersect() requires at least 1 solid');
    if (flat.length === 1) return flat[0]!;
    return this.wrap(this.wasm.Manifold.intersection(flat.map((s) => s.raw)));
  }

  hull(...solids: Solid[]): Solid {
    const flat = solids.filter(Boolean);
    if (flat.length === 0) throw new Error('cad.hull() requires at least 1 solid');
    return this.wrap(this.wasm.Manifold.hull(flat.map((s) => s.raw)));
  }

  mirrorPair(solid: Solid, axis: 'x' | 'y' | 'z' = 'x'): Solid {
    return this.union(solid, solid.mirror(axis));
  }

  radialArray(solid: Solid, count: number, opts?: { radius?: number; startDeg?: number }): Solid {
    const items: Solid[] = [];
    const r = opts?.radius ?? 0;
    const a0 = opts?.startDeg ?? 0;
    for (let i = 0; i < count; i++) {
      const deg = a0 + (360 * i) / count;
      const moved = r !== 0 ? solid.translate(r, 0, 0).rotate(0, 0, deg) : solid.rotate(0, 0, deg);
      items.push(moved);
    }
    return this.union(...items);
  }

  linearArray(solid: Solid, count: number, step: Vec3): Solid {
    const items: Solid[] = [];
    for (let i = 0; i < count; i++) {
      items.push(solid.translate(step[0] * i, step[1] * i, step[2] * i));
    }
    return this.union(...items);
  }

  /**
   * Import any external .glb (from TRELLIS.2 / TRELLIS / MakerLab), .stl, .obj, or .3mf
   * directly into Manifold-3D as a real parametric Solid — 100% pure Node.js, zero Blender!
   */
  importMesh(
    filePath: string,
    opts?: {
      height?: number;
      width?: number;
      scaleMax?: number;
      rot?: Vec3;
      centerXY?: boolean;
      ground?: boolean;
    },
  ): Solid {
    const absPath = resolve(this.baseDir, filePath);
    if (!existsSync(absPath)) throw new Error(`Mesh file not found: ${absPath}`);
    const bytes = readFileSync(absPath);
    const ext = extname(absPath).toLowerCase();
    const rawMesh = ext === '.glb' ? parseGlbMesh(bytes) : readModel(bytes, basename(absPath));
    const welded = weldPositionsAndIndices(rawMesh.positions, rawMesh.indices);
    const m = new this.wasm.Mesh({
      numProp: 3,
      vertProperties: welded.positions,
      triVerts: welded.indices,
    });
    m.merge();
    let solid = this.wrap(new this.wasm.Manifold(m));
    if (opts?.rot && (opts.rot[0] || opts.rot[1] || opts.rot[2])) {
      solid = solid.rotate(opts.rot[0], opts.rot[1], opts.rot[2]);
    }
    const bb = solid.bbox();
    const maxDim = Math.max(bb.size[0], bb.size[1], bb.size[2]);
    if (opts?.height && bb.size[2] > 1e-5) {
      solid = solid.scale(opts.height / bb.size[2]);
    } else if (opts?.width && bb.size[0] > 1e-5) {
      solid = solid.scale(opts.width / bb.size[0]);
    } else if (opts?.scaleMax && maxDim > 1e-5) {
      solid = solid.scale(opts.scaleMax / maxDim);
    } else if (maxDim < 10) {
      // Normalized glTF unit-cube meshes (~1-2m) default to 120mm printable size
      solid = solid.scale(120 / Math.max(1e-5, maxDim));
    }
    if (opts?.centerXY !== false) solid = solid.centerXY();
    if (opts?.ground !== false) solid = solid.ground(0);
    return solid;
  }

  /**
   * Turn any solid mask/helmet mesh into a hollow, wearable 3D-printable shell in pure Node.js!
   * Supports `entry: 'bottom'` (helmet mask like Hanuman Khol) or `entry: 'back'` (face mask like Oni),
   * plus optional flush internal elastic headband strap slots (`straps: true`).
   */
  makeWearable(
    solid: Solid,
    opts?: { wall?: number; entry?: 'bottom' | 'back'; straps?: boolean },
  ): Solid {
    const wall = opts?.wall ?? 4.2;
    const entry = opts?.entry ?? 'back';
    const b = solid.bbox();
    const [sx, sy, sz] = b.size;
    const cx = (b.min[0] + b.max[0]) / 2;
    const cy = (b.min[1] + b.max[1]) / 2;
    const cz = (b.min[2] + b.max[2]) / 2;

    // Scaled inner cavity around bounding center leaving `wall` mm shell thickness
    const kx = Math.max(0.55, (sx - wall * 2.4) / Math.max(10, sx));
    const ky = Math.max(0.55, (sy - wall * 2.4) / Math.max(10, sy));
    const kz = Math.max(0.55, (sz - wall * 2.4) / Math.max(10, sz));
    const inner = solid
      .translate(-cx, -cy, -cz)
      .scale(kx, ky, kz)
      .translate(cx, cy + (entry === 'back' ? wall * 0.6 : 0), cz);

    const entryCut =
      entry === 'back'
        ? this.box(sx * 1.4, sy * 0.58, sz * 1.4, { center: true }).translate(cx, b.max[1] - sy * 0.08, cz)
        : this.cylinder(sz * 0.65, Math.min(sx, sy) * 0.34, Math.min(sx, sy) * 0.31, 48).translate(cx, cy + sy * 0.04, b.min[2] - 2);

    let result = this.subtract(solid, inner, entryCut);
    if (opts?.straps) {
      const tabX = sx * 0.41;
      const tabY = cy + sy * 0.12;
      const tabZ = b.min[2] + sz * 0.48;
      const tab = this.subtract(
        this.roundedBox(11, 13, 28, 2.5, { center: true }).translate(tabX, tabY, tabZ),
        this.box(16, 4.5, 20, { center: true }).translate(tabX, tabY, tabZ),
      );
      result = this.union(result, this.mirrorPair(tab, 'x'));
    }
    return result;
  }

  /** Slice a clean flat Z=0 bottom pad for effortless 3D-printer bed adhesion. */
  flatBase(solid: Solid, trimMm = 1.2): Solid {
    const b = solid.bbox();
    const cut = this.box(b.size[0] * 1.6, b.size[1] * 1.6, 20, { center: true }).translate(
      (b.min[0] + b.max[0]) / 2,
      (b.min[1] + b.max[1]) / 2,
      b.min[2] + trimMm - 10,
    );
    return this.subtract(solid, cut).ground(0);
  }

  /**
   * Pixel-accurate 3D Sculpted Relief OR Curved Hollow Wearable Mask directly from an image or depth map!
   * 100% pure Node.js + Manifold-3D (zero Blender, zero cloud GPU, guaranteed watertight 2-manifold!).
   */
  private buildImageHeightSolid(
    imagePath: string,
    opts: {
      curved: boolean;
      width?: number;
      height?: number;
      depth?: number;
      baseThickness?: number;
      wall?: number;
      innerFollow?: number;
      arcDeg?: number;
      domeCurve?: number;
      res?: number;
      smooth?: number;
      gamma?: number;
      invert?: boolean;
      removeBg?: boolean;
      cutDarkHoles?: boolean;
      darkHoleThreshold?: number;
      straps?: boolean;
    },
  ): Solid {
    const absPath = resolve(this.baseDir, imagePath);
    if (!existsSync(absPath)) throw new Error(`Image file not found: ${absPath}`);
    const img = decodeRasterImage(absPath);
    const { width: iw, height: ih, data } = img;

    // 1. Sample 4 corners to detect solid background color (black/white/transparent)
    const corners = [
      0,
      (iw - 1) * 4,
      ((ih - 1) * iw) * 4,
      ((ih - 1) * iw + (iw - 1)) * 4,
    ];
    let bgR = 0, bgG = 0, bgB = 0, bgA = 0;
    for (const o of corners) {
      bgR += data[o]! / 255;
      bgG += data[o + 1]! / 255;
      bgB += data[o + 2]! / 255;
      bgA += data[o + 3]! / 255;
    }
    bgR /= 4; bgG /= 4; bgB /= 4; bgA /= 4;

    const removeBg = opts.removeBg !== false;
    const isTransparentBg = bgA < 0.25;
    const bgLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;
    const isCornerBgColor = (r: number, g: number, b: number, a: number) => {
      if (a < 0.2) return true;
      if (isTransparentBg) return false;
      const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
      return dist < 0.11;
    };

    // 2. Flood-fill background from edges on a clean working resolution (max 360px for fast exact mask)
    const workMax = 360;
    const wScale = Math.min(1, workMax / Math.max(iw, ih));
    const ww = Math.max(24, Math.round(iw * wScale));
    const wh = Math.max(24, Math.round(ih * wScale));
    const wLum = new Float32Array(ww * wh);
    const wBg = new Uint8Array(ww * wh);

    for (let y = 0; y < wh; y++) {
      const sy = Math.min(ih - 1, Math.floor((y / wh) * ih));
      for (let x = 0; x < ww; x++) {
        const sx = Math.min(iw - 1, Math.floor((x / ww) * iw));
        const o = (sy * iw + sx) * 4;
        const r = data[o]! / 255;
        const g = data[o + 1]! / 255;
        const b = data[o + 2]! / 255;
        const a = data[o + 3]! / 255;
        wLum[y * ww + x] = (0.299 * r + 0.587 * g + 0.114 * b) * a;
        if (removeBg && isCornerBgColor(r, g, b, a)) wBg[y * ww + x] = 2; // candidate bg
      }
    }

    if (removeBg) {
      // BFS from border pixels marked candidate bg (2) -> confirmed outer bg (1)
      const q = new Int32Array(ww * wh);
      let head = 0, tail = 0;
      const trySeed = (x: number, y: number) => {
        const idx = y * ww + x;
        if (wBg[idx] === 2) {
          wBg[idx] = 1;
          q[tail++] = idx;
        }
      };
      for (let x = 0; x < ww; x++) { trySeed(x, 0); trySeed(x, wh - 1); }
      for (let y = 0; y < wh; y++) { trySeed(0, y); trySeed(ww - 1, y); }
      while (head < tail) {
        const idx = q[head++]!;
        const cx = idx % ww;
        const cy = (idx / ww) | 0;
        if (cx > 0) trySeed(cx - 1, cy);
        if (cx + 1 < ww) trySeed(cx + 1, cy);
        if (cy > 0) trySeed(cx, cy - 1);
        if (cy + 1 < wh) trySeed(cx, cy + 1);
      }
      // Convert remaining interior candidate pixels (2): only punch out large dark holes (eyes/mouth >= 0.4% of subject area),
      // never thin 1-3px black cartoon ink lines!
      const darkThresh = opts.darkHoleThreshold ?? 0.045;
      const holeCand = new Uint8Array(ww * wh);
      for (let i = 0; i < wBg.length; i++) {
        if (wBg[i] === 2) {
          wBg[i] = 0;
          if (opts.cutDarkHoles && bgLum < 0.12 && wLum[i]! < darkThresh) {
            holeCand[i] = 1;
          }
        }
      }
      if (opts.cutDarkHoles && bgLum < 0.12) {
        const minHolePixels = Math.max(28, Math.round(ww * wh * 0.0028));
        const vis = new Uint8Array(ww * wh);
        const hq = new Int32Array(ww * wh);
        for (let i = 0; i < holeCand.length; i++) {
          if (!holeCand[i] || vis[i]) continue;
          let h = 0, t = 0;
          vis[i] = 1;
          hq[t++] = i;
          while (h < t) {
            const ci = hq[h++]!;
            const cx = ci % ww, cy = (ci / ww) | 0;
            const ns = [
              cx > 0 ? ci - 1 : -1,
              cx + 1 < ww ? ci + 1 : -1,
              cy > 0 ? ci - ww : -1,
              cy + 1 < wh ? ci + ww : -1,
            ];
            for (const ni of ns) {
              if (ni >= 0 && holeCand[ni] && !vis[ni]) {
                vis[ni] = 1;
                hq[t++] = ni;
              }
            }
          }
          if (t >= minHolePixels) {
            for (let k = 0; k < t; k++) wBg[hq[k]!] = 1;
          }
        }
      }
    }

    // 3. Find tight foreground bounding box so requested mm matches actual subject silhouette!
    let minFx = ww, maxFx = -1, minFy = wh, maxFy = -1;
    for (let y = 0; y < wh; y++) {
      for (let x = 0; x < ww; x++) {
        if (wBg[y * ww + x] === 0) {
          if (x < minFx) minFx = x;
          if (x > maxFx) maxFx = x;
          if (y < minFy) minFy = y;
          if (y > maxFy) maxFy = y;
        }
      }
    }
    if (maxFx <= minFx || maxFy <= minFy) {
      minFx = 0; maxFx = ww - 1; minFy = 0; maxFy = wh - 1;
      wBg.fill(0);
    }

    const cropW = maxFx - minFx + 1;
    const cropH = maxFy - minFy + 1;
    const aspect = cropW / Math.max(1, cropH);

    // Resolve output millimeter dimensions preserving exact silhouette aspect ratio
    let outW = opts.width ?? 0;
    let outH = opts.height ?? 0;
    if (outW > 0 && outH <= 0) outH = outW / aspect;
    else if (outH > 0 && outW <= 0) outW = outH * aspect;
    else if (outW <= 0 && outH <= 0) {
      outH = opts.curved ? 220 : 120;
      outW = outH * aspect;
    }

    const targetRes = Math.max(48, Math.min(200, opts.res ?? 150));
    const NX = aspect >= 1 ? targetRes : Math.max(36, Math.round(targetRes * aspect));
    const NY = aspect >= 1 ? Math.max(36, Math.round(targetRes / aspect)) : targetRes;

    // 4. Sample active cell mask & vertex height grid on cropped subject
    const active = new Uint8Array(NX * NY);
    const vHeight = new Float32Array((NX + 1) * (NY + 1));
    const vFg = new Uint8Array((NX + 1) * (NY + 1));

    const sampleWork = (u: number, v: number) => {
      const fx = minFx + u * (cropW - 1);
      const fy = minFy + (1 - v) * (cropH - 1); // flip image Y -> 3D +Z
      const ix = Math.min(ww - 1, Math.max(0, Math.round(fx)));
      const iy = Math.min(wh - 1, Math.max(0, Math.round(fy)));
      const idx = iy * ww + ix;
      return { bg: wBg[idx] === 1, lum: wLum[idx]! };
    };

    for (let gy = 0; gy < NY; gy++) {
      for (let gx = 0; gx < NX; gx++) {
        const s = sampleWork((gx + 0.5) / NX, (gy + 0.5) / NY);
        active[gy * NX + gx] = s.bg ? 0 : 1;
      }
    }

    // Eliminate non-manifold checkerboard diagonal vertex pinches (guarantees strict 2-manifold!)
    for (let pass = 0; pass < 4; pass++) {
      let changed = false;
      for (let gy = 0; gy < NY - 1; gy++) {
        for (let gx = 0; gx < NX - 1; gx++) {
          const i00 = gy * NX + gx;
          const i10 = gy * NX + (gx + 1);
          const i01 = (gy + 1) * NX + gx;
          const i11 = (gy + 1) * NX + (gx + 1);
          const a = active[i00]!, b = active[i10]!, c = active[i01]!, d = active[i11]!;
          if (a && d && !b && !c) { active[i10] = 1; changed = true; }
          else if (!a && !d && b && c) { active[i00] = 1; changed = true; }
        }
      }
      if (!changed) break;
    }

    // Keep only the largest connected component (eliminates stray floating dust pixels!)
    const compId = new Int32Array(NX * NY).fill(-1);
    let bestComp = -1, bestCount = 0, curComp = 0;
    const bfsQ = new Int32Array(NX * NY);
    for (let i = 0; i < NX * NY; i++) {
      if (!active[i] || compId[i] !== -1) continue;
      let h = 0, t = 0;
      compId[i] = curComp;
      bfsQ[t++] = i;
      while (h < t) {
        const ci = bfsQ[h++]!;
        const cx = ci % NX, cy = (ci / NX) | 0;
        const neigh = [
          cx > 0 ? ci - 1 : -1,
          cx + 1 < NX ? ci + 1 : -1,
          cy > 0 ? ci - NX : -1,
          cy + 1 < NY ? ci + NX : -1,
        ];
        for (const ni of neigh) {
          if (ni >= 0 && active[ni] && compId[ni] === -1) {
            compId[ni] = curComp;
            bfsQ[t++] = ni;
          }
        }
      }
      if (t > bestCount) { bestCount = t; bestComp = curComp; }
      curComp++;
    }
    if (bestComp >= 0) {
      for (let i = 0; i < NX * NY; i++) {
        if (compId[i] !== bestComp) active[i] = 0;
      }
    }

    // Re-run checkerboard cleanup once after component pruning
    for (let gy = 0; gy < NY - 1; gy++) {
      for (let gx = 0; gx < NX - 1; gx++) {
        const i00 = gy * NX + gx, i10 = i00 + 1, i01 = i00 + NX, i11 = i01 + 1;
        if (active[i00] && active[i11] && !active[i10] && !active[i01]) active[i10] = 1;
        if (!active[i00] && !active[i11] && active[i10] && active[i01]) active[i00] = 1;
      }
    }

    // Populate vertex heights with auto-contrast normalization across foreground pixels
    let minL = 1, maxL = 0;
    for (let vy = 0; vy <= NY; vy++) {
      for (let vx = 0; vx <= NX; vx++) {
        const s = sampleWork(vx / NX, vy / NY);
        const vi = vy * (NX + 1) + vx;
        const h = opts.invert ? 1 - s.lum : s.lum;
        vHeight[vi] = h;
        if (!s.bg) {
          vFg[vi] = 1;
          if (h < minL) minL = h;
          if (h > maxL) maxL = h;
        }
      }
    }
    const lSpan = Math.max(0.08, maxL - minL);
    const gamma = opts.gamma ?? 0.9;
    for (let i = 0; i < vHeight.length; i++) {
      const norm = Math.max(0, Math.min(1, (vHeight[i]! - minL) / lSpan));
      vHeight[i] = Math.pow(norm, gamma);
    }

    // Gaussian height smoothing passes for clean silky 3D prints
    const smoothPasses = opts.smooth ?? 2;
    let curH = vHeight;
    for (let p = 0; p < smoothPasses; p++) {
      const next = new Float32Array(curH.length);
      for (let y = 0; y <= NY; y++) {
        for (let x = 0; x <= NX; x++) {
          let sum = 0, wsum = 0;
          for (let dy = -1; dy <= 1; dy++) {
            const yy = Math.min(NY, Math.max(0, y + dy));
            for (let dx = -1; dx <= 1; dx++) {
              const xx = Math.min(NX, Math.max(0, x + dx));
              const w = (dx === 0 ? 2 : 1) * (dy === 0 ? 2 : 1);
              sum += curH[yy * (NX + 1) + xx]! * w;
              wsum += w;
            }
          }
          next[y * (NX + 1) + x] = sum / wsum;
        }
      }
      curH = next;
    }

    // Softly taper height slightly at outer silhouette boundary so outer rim looks cleanly sculpted
    const isBoundaryVert = (vx: number, vy: number) => {
      let count = 0;
      for (const dy of [-1, 0]) {
        for (const dx of [-1, 0]) {
          const cx = vx + dx, cy = vy + dy;
          if (cx >= 0 && cx < NX && cy >= 0 && cy < NY && active[cy * NX + cx]) count++;
        }
      }
      return count > 0 && count < 4;
    };

    // Build a smooth foreground-following inner heightfield so curved wearable masks have a
    // sleek, lightweight, uniform wall thickness (instead of 40mm solid bricks behind horns/snouts!).
    const isActiveVert = new Uint8Array((NX + 1) * (NY + 1));
    for (let gy = 0; gy < NY; gy++) {
      for (let gx = 0; gx < NX; gx++) {
        if (!active[gy * NX + gx]) continue;
        isActiveVert[gy * (NX + 1) + gx] = 1;
        isActiveVert[gy * (NX + 1) + gx + 1] = 1;
        isActiveVert[(gy + 1) * (NX + 1) + gx] = 1;
        isActiveVert[(gy + 1) * (NX + 1) + gx + 1] = 1;
      }
    }
    let innerH = new Float32Array(curH);
    if (opts.curved) {
      for (let p = 0; p < 10; p++) {
        const next = new Float32Array(innerH.length);
        for (let y = 0; y <= NY; y++) {
          for (let x = 0; x <= NX; x++) {
            const idx = y * (NX + 1) + x;
            if (!isActiveVert[idx]) { next[idx] = 0; continue; }
            let sum = 0, wsum = 0;
            for (let dy = -2; dy <= 2; dy++) {
              const yy = y + dy;
              if (yy < 0 || yy > NY) continue;
              for (let dx = -2; dx <= 2; dx++) {
                const xx = x + dx;
                if (xx < 0 || xx > NX) continue;
                const ni = yy * (NX + 1) + xx;
                if (!isActiveVert[ni]) continue;
                const w = (3 - Math.abs(dx)) * (3 - Math.abs(dy));
                sum += innerH[ni]! * w;
                wsum += w;
              }
            }
            next[idx] = wsum > 0 ? sum / wsum : innerH[idx]!;
          }
        }
        innerH = next;
      }
    }

    // 5. Build exact 3D vertices (outer/top & inner/bottom)
    const NV = (NX + 1) * (NY + 1);
    const verts = new Float32Array(NV * 2 * 3);
    const depthMm = opts.depth ?? (opts.curved ? 26 : 4.5);
    const wallMm = opts.curved ? (opts.wall ?? 4.2) : (opts.baseThickness ?? 2.6);
    const innerFollow = opts.curved ? Math.max(0, Math.min(0.95, opts.innerFollow ?? 0.82)) : 0;
    const arcRad = ((opts.arcDeg ?? 130) * Math.PI) / 180;
    const domeCurve = opts.domeCurve ?? 0.14;
    // Radius so curved mask spans exact `outW` mm chord width across cheekbones/silhouette
    const rx = opts.curved ? outW / Math.max(0.5, 2 * Math.sin(arcRad / 2)) : 0;
    const ry = rx * 0.90;

    // Track cheek-level inner anchor points for flush strap loops
    let strapRightPt: Vec3 | null = null;
    const targetStrapVy = Math.round(NY * 0.46);

    for (let vy = 0; vy <= NY; vy++) {
      const vn = (vy / NY - 0.5) * 2; // -1..1
      for (let vx = 0; vx <= NX; vx++) {
        const un = (vx / NX - 0.5) * 2; // -1..1
        const vi = vy * (NX + 1) + vx;
        const hRaw = curH[vi]!;
        const isEdge = isBoundaryVert(vx, vy);

        let ox = 0, oy = 0, oz = 0;
        let ix = 0, iy = 0, iz = 0;

        if (opts.curved) {
          // Curved hollow wearable mask shell facing -Y, Z up!
          const theta = un * (arcRad / 2); // -arc/2 .. +arc/2
          const sinT = Math.sin(theta);
          const cosT = Math.cos(theta);
          const vDome = 1 - domeCurve * vn * vn;
          const baseRx = rx * vDome;
          const baseRy = ry * vDome;

          const bx = baseRx * sinT;
          const by = -baseRy * cosT;
          const bz = (vy / NY) * outH;

          // Outward radial normal
          const nx = sinT / Math.max(1, baseRx);
          const ny = -cosT / Math.max(1, baseRy);
          const nLen = Math.hypot(nx, ny) || 1;
          const ux = nx / nLen;
          const uy = ny / nLen;

          // Sleek uniform thin-shell hollowing: inner face follows smoothed outer relief
          // while strictly maintaining >= wallMm physical thickness everywhere (zero jagged edge cliffs!)
          const outerOff = wallMm + hRaw * depthMm;
          const innerOff = Math.max(0, Math.min(outerOff - wallMm, innerH[vi]! * depthMm * innerFollow));

          ix = bx + ux * innerOff;
          iy = by + uy * innerOff;
          iz = bz;
          ox = bx + ux * outerOff;
          oy = by + uy * outerOff;
          oz = bz;

          if (vy === targetStrapVy && isActiveVert[vi] && ix > 0) {
            if (!strapRightPt || ix > strapRightPt[0]) {
              strapRightPt = [ix, iy, iz];
            }
          }
        } else {
          // Flat 3D relief/medallion/lithophane lying flat on Z=0 print bed
          const h = isEdge ? hRaw * 0.45 : hRaw;
          ix = un * (outW / 2);
          iy = vn * (outH / 2);
          iz = 0;
          ox = ix;
          oy = iy;
          oz = wallMm + h * depthMm;
        }

        const pTop = vi * 3;
        verts[pTop] = ox; verts[pTop + 1] = oy; verts[pTop + 2] = oz;
        const pBot = (NV + vi) * 3;
        verts[pBot] = ix; verts[pBot + 1] = iy; verts[pBot + 2] = iz;
      }
    }

    // 6. Stitch top, bottom, and silhouette boundary walls with guaranteed outward winding!
    const tris: number[] = [];
    const topV = (x: number, y: number) => y * (NX + 1) + x;
    const botV = (x: number, y: number) => NV + y * (NX + 1) + x;
    const isAct = (x: number, y: number) => x >= 0 && x < NX && y >= 0 && y < NY && active[y * NX + x] === 1;

    // For flat relief (+Z outward), (t00, t10, t11) is CCW outward.
    // For curved mask (-Y outward, X right, Z up), (t00, t10, t11) has cross((+X), (+Z)) = (0, -1, 0) = -Y outward! Same winding!
    for (let gy = 0; gy < NY; gy++) {
      for (let gx = 0; gx < NX; gx++) {
        if (!isAct(gx, gy)) continue;
        const t00 = topV(gx, gy), t10 = topV(gx + 1, gy), t01 = topV(gx, gy + 1), t11 = topV(gx + 1, gy + 1);
        const b00 = botV(gx, gy), b10 = botV(gx + 1, gy), b01 = botV(gx, gy + 1), b11 = botV(gx + 1, gy + 1);
        // Outer / top face
        tris.push(t00, t10, t11, t00, t11, t01);
        // Inner / bottom face
        tris.push(b00, b11, b10, b00, b01, b11);
        // Silhouette side walls (outward normals)
        if (!isAct(gx, gy - 1)) tris.push(b00, b10, t10, b00, t10, t00); // bottom edge
        if (!isAct(gx, gy + 1)) tris.push(b11, b01, t01, b11, t01, t11); // top edge
        if (!isAct(gx - 1, gy)) tris.push(b01, b00, t00, b01, t00, t01); // left edge
        if (!isAct(gx + 1, gy)) tris.push(b10, b11, t11, b10, t11, t10); // right edge
      }
    }

    const mesh = new this.wasm.Mesh({
      numProp: 3,
      vertProperties: verts,
      triVerts: new Uint32Array(tris),
    });
    mesh.merge();
    const rawSolid = this.wrap(new this.wasm.Manifold(mesh));
    const rawBb = rawSolid.bbox();
    const shiftX = -(rawBb.min[0] + rawBb.max[0]) / 2;
    const shiftY = -(rawBb.min[1] + rawBb.max[1]) / 2;
    const shiftZ = -rawBb.min[2];
    let solid = rawSolid.translate(shiftX, shiftY, shiftZ);

    // Optional flush internal elastic headband strap anchors fused directly inside the concave cheek wall!
    if (opts.curved && opts.straps) {
      const bb = solid.bbox();
      const tabX = strapRightPt ? Math.max(bb.size[0] * 0.25, strapRightPt[0] + shiftX - 16) : bb.size[0] * 0.34;
      const tabY = strapRightPt ? strapRightPt[1] + shiftY - 6 : bb.max[1] - 18;
      const tabZ = strapRightPt ? strapRightPt[2] + shiftZ : bb.size[2] * 0.46;
      const tab = this.subtract(
        this.roundedBox(10, 12, 26, 2.2, { center: true }).translate(tabX, tabY, tabZ),
        this.box(16, 4.5, 18, { center: true }).translate(tabX, tabY, tabZ),
      );
      solid = this.union(solid, this.mirrorPair(tab, 'x'));
    }

    return solid;
  }

  /** Sculpt a watertight flat 3D bas-relief, medallion, or backlit lithophane directly from any image/depth map. */
  reliefFromImage(
    imagePath: string,
    opts?: {
      width?: number;
      height?: number;
      depth?: number;
      baseThickness?: number;
      res?: number;
      smooth?: number;
      gamma?: number;
      invert?: boolean;
      removeBg?: boolean;
    },
  ): Solid {
    return this.buildImageHeightSolid(imagePath, { curved: false, ...opts });
  }

  /** Sculpt a watertight curved hollow wearable 3D mask directly from a reference image or agent depth map! */
  curvedMaskFromImage(
    imagePath: string,
    opts?: {
      width?: number;
      height?: number;
      depth?: number;
      wall?: number;
      innerFollow?: number;
      arcDeg?: number;
      domeCurve?: number;
      res?: number;
      smooth?: number;
      gamma?: number;
      invert?: boolean;
      removeBg?: boolean;
      cutDarkHoles?: boolean;
      darkHoleThreshold?: number;
      straps?: boolean;
    },
  ): Solid {
    return this.buildImageHeightSolid(imagePath, {
      curved: true,
      cutDarkHoles: opts?.cutDarkHoles ?? true,
      ...opts,
    });
  }

  part(name: string, solid: Solid, color = '#e2e8f0'): BuiltPart {
    return { name, solid, color };
  }
}

// ============================================================================
// Manifold WASM Loader (100% Portable — loads sibling manifold.wasm)
// ============================================================================

async function loadManifold() {
  const wasmPath = join(SCRIPT_DIR, 'manifold.wasm');
  if (!existsSync(wasmPath)) {
    throw new Error(`Missing manifold.wasm beside cad-engine.mjs (expected at ${wasmPath})`);
  }
  const wasmBinary = readFileSync(wasmPath);
  const wasm = await ManifoldModule({ wasmBinary });
  wasm.setup();
  return wasm;
}

function manifoldToExportPart(name: string, solid: Solid, colorHex: string): ExportPart {
  const mesh = solid.raw.getMesh();
  const numVert = mesh.numVert;
  const numProp = mesh.numProp;
  const positions = new Float32Array(numVert * 3);
  for (let i = 0; i < numVert; i++) {
    positions[i * 3] = mesh.vertProperties[i * numProp]!;
    positions[i * 3 + 1] = mesh.vertProperties[i * numProp + 1]!;
    positions[i * 3 + 2] = mesh.vertProperties[i * numProp + 2]!;
  }
  const indices = new Uint32Array(mesh.triVerts);
  return { name, positions, indices, color: hexToRgb(colorHex) };
}

function openBrowserUrl(url: string) {
  if (process.platform === 'darwin') exec(`open "${url}"`);
  else if (process.platform === 'win32') exec(`start "" "${url}"`);
  else exec(`xdg-open "${url}"`);
}

function makeWebHandoff(webUrl: string, files: { threeMf: string; stl: string }) {
  const base = `${webUrl}/#`;
  return {
    studioHome: `${base}/home`,
    inspectAndPhotoShoot: {
      url: `${base}/render-studio`,
      fileToDrop: files.threeMf,
      useFor: 'Inspect 3D geometry in browser, test colors/materials, adjust lighting & capture studio renders',
    },
    convertToCadStep: {
      url: `${base}/stl-to-step`,
      fileToDrop: files.stl,
      useFor: 'Convert STL mesh into analytic B-Rep STEP for Fusion 360 / SolidWorks / Onshape tweaks',
    },
    estimatePrintCost: {
      url: `${base}/price-calculator`,
      fileToDrop: files.stl,
      useFor: 'Calculate filament weight, print time, electricity, and pricing',
    },
    addHardwareOrClickerBase: {
      url: `${base}/clicker-generator`,
      fileToDrop: files.stl,
      useFor: 'Import your coded 3D model (Model tab) to add MX keyswitch sockets or sizing adjustments',
    },
  };
}

// ============================================================================
// Subcommands: init | sculpt | build | finish | list | resume (100% Local Node.js)
// ============================================================================

function printHelp() {
  console.log(`
================================================================================
  Image-to-3D Local Coded CAD & Relief Engine (Manifold-3D · Zero Installs)
  Outputs: .3MF (Multi-Color Slicer) · .STL · .OBJ · .SCAD · preview.png · .STEP
  Optional Web Studio Handoff: ${DEFAULT_WEB_URL}
================================================================================

Usage:
  node scripts/cad-engine.mjs doctor
  node scripts/cad-engine.mjs init <slug> [--image <path>] [--title "..."] [--dir projects]
  node scripts/cad-engine.mjs build <path/to/model.mjs> [options]
  node scripts/cad-engine.mjs sculpt <image-or-depth.png> [--mode mask|relief] [--height 230] [--depth 32] [--wall 4.0] [--straps]
  node scripts/cad-engine.mjs setup-gpu
  node scripts/cad-engine.mjs generate <image> [--slug <name>] [--model mini|turbo|full] [--height 240] [--wearable --wall 4.5 --entry bottom|back]
  node scripts/cad-engine.mjs finish <path/to/model.glb|stl|obj> [--height 240] [--wearable --wall 4.5 --entry bottom|back --straps]
  node scripts/cad-engine.mjs list [--dir projects]
  node scripts/cad-engine.mjs resume <slug> [--dir projects]

Build Options:
  --out <dir>          Output directory (default: <project-dir>/out)
  --param key=val      Override an exported param without editing model.mjs (repeatable)
  --scale <mm>         Uniformly scale final assembly so max dimension equals <mm>
  --no-ground          Keep raw Z coordinates instead of resting lowest point on Z=0
  --cad                Also export analytic B-Rep .STEP CAD solid
  --note "..."         Record iteration note in state.json for clean session resume
  --web-url <url>      Optional Web Studio base URL (default: ${DEFAULT_WEB_URL})
  --open [tool]        Open <web-url>/#/[tool] (default: render-studio)
`);
}

function cmdInit(args: string[]) {
  const slug = args[0];
  if (!slug || slug.startsWith('--')) throw new Error('Usage: cad-engine.mjs init <slug> [--image <path>] [--title "..."]');
  let imagePath = '';
  let title = slug.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  let rootDir = 'projects';
  for (let i = 1; i < args.length; i++) {
    if (args[i] === '--image') imagePath = args[++i] || '';
    else if (args[i] === '--title') title = args[++i] || title;
    else if (args[i] === '--dir') rootDir = args[++i] || rootDir;
  }

  const projDir = resolve(rootDir, slug);
  mkdirSync(join(projDir, 'out'), { recursive: true });

  let savedRef = '';
  if (imagePath && existsSync(resolve(imagePath))) {
    const ext = extname(imagePath) || '.png';
    const dest = join(projDir, `reference${ext}`);
    copyFileSync(resolve(imagePath), dest);
    savedRef = relative(projDir, dest);
  }

  const modelPath = join(projDir, 'model.mjs');
  if (!existsSync(modelPath)) {
    writeFileSync(
      modelPath,
      `// Parametric 3D CAD Model: ${title}
// Edit params or build(cad, p), then run:
//   node scripts/cad-engine.mjs build ${relative(process.cwd(), modelPath)}

export const meta = {
  title: ${JSON.stringify(title)},
  referenceImage: ${JSON.stringify(savedRef)},
  notes: 'Initial scaffold — build real 3D geometry or depth-sculpted mask/relief.',
};

export const params = {
  width: 60,
  depth: 60,
  height: 70,
  wall: 2.6,
  cornerRadius: 6,
};

export function build(cad, p) {
  const outer = cad.filletBox(p.width, p.depth, p.height, p.cornerRadius);
  const cavity = cad
    .roundedBox(p.width - p.wall * 2, p.depth - p.wall * 2, p.height, Math.max(1, p.cornerRadius - p.wall))
    .translate(0, 0, p.wall);
  const body = cad.subtract(outer, cavity);
  return [cad.part('Main Body', body, '#3b82f6')];
}
`,
    );
  }

  const statePath = join(projDir, 'state.json');
  const state = {
    slug,
    title,
    referenceImage: savedRef ? resolve(projDir, savedRef) : '',
    modelFile: modelPath,
    iteration: 0,
    status: 'initialized',
    updatedAt: new Date().toISOString(),
    history: [{ iteration: 0, at: new Date().toISOString(), note: 'Project initialized' }],
  };
  writeFileSync(statePath, JSON.stringify(state, null, 2) + '\n');

  console.log(JSON.stringify({ ok: true, projectDir: projDir, modelFile: modelPath, stateFile: statePath, referenceImage: state.referenceImage }, null, 2));
}

function resolveProjectTarget(inputPath: string, explicitSlug: string, rootDir: string) {
  const parentDir = dirname(inputPath);
  const alreadyInProjects = !explicitSlug && resolve(dirname(parentDir)) === resolve(rootDir);
  if (alreadyInProjects) {
    return {
      projDir: parentDir,
      slug: basename(parentDir),
      localFile: basename(inputPath),
      copied: false,
    };
  }
  const rawSlug = explicitSlug || basename(inputPath, extname(inputPath));
  const slug = rawSlug.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-+|-+$/g, '') || 'project';
  const projDir = resolve(rootDir, slug);
  mkdirSync(join(projDir, 'out'), { recursive: true });
  const localFile = basename(inputPath);
  const dest = join(projDir, localFile);
  if (resolve(inputPath) !== resolve(dest)) {
    copyFileSync(inputPath, dest);
  }
  return { projDir, slug, localFile, copied: true };
}

async function cmdSculpt(args: string[]) {
  const imgArg = args[0];
  if (!imgArg || imgArg.startsWith('--')) {
    throw new Error('Usage: cad-engine.mjs sculpt <image-or-depth.png> [--slug <name>] [--dir projects] [--mode mask|relief] [--height 230] [--width 180] [--depth 32] [--wall 4.0] [--inner-follow 0.82] [--arc 136] [--res 180] [--smooth 1] [--straps] [--no-holes] [--color #hex]');
  }
  const imgPath = resolve(imgArg);
  if (!existsSync(imgPath)) throw new Error(`Image file not found: ${imgPath}`);

  let explicitSlug = '';
  let rootDir = 'projects';
  let mode: 'mask' | 'relief' = 'mask';
  let heightMm = 230;
  let widthMm = 0;
  let depthMm = 32;
  let wallMm = 4.0;
  let innerFollow = 0.82;
  let arcDeg = 136;
  let domeCurve = 0.14;
  let res = 180;
  let smooth = 1;
  let gamma = 0.94;
  let invert = false;
  let straps = false;
  let cutDarkHoles = true;
  let color = '#e2e8f0';
  const passThrough: string[] = [];

  for (let i = 1; i < args.length; i++) {
    const a = args[i]!;
    if (a === '--slug' || a === '--name') explicitSlug = args[++i] || '';
    else if (a === '--dir') rootDir = args[++i] || rootDir;
    else if (a === '--mode') mode = args[++i] === 'relief' ? 'relief' : 'mask';
    else if (a === '--height') heightMm = parseFloat(args[++i]!);
    else if (a === '--width') widthMm = parseFloat(args[++i]!);
    else if (a === '--depth') depthMm = parseFloat(args[++i]!);
    else if (a === '--wall') wallMm = parseFloat(args[++i]!);
    else if (a === '--inner-follow') innerFollow = parseFloat(args[++i]!);
    else if (a === '--arc') arcDeg = parseFloat(args[++i]!);
    else if (a === '--dome') domeCurve = parseFloat(args[++i]!);
    else if (a === '--res') res = parseInt(args[++i]!, 10);
    else if (a === '--smooth') smooth = parseInt(args[++i]!, 10);
    else if (a === '--gamma') gamma = parseFloat(args[++i]!);
    else if (a === '--invert') invert = true;
    else if (a === '--straps') straps = true;
    else if (a === '--no-holes') cutDarkHoles = false;
    else if (a === '--color') color = args[++i] || color;
    else if (a === '--out' || a === '--note' || a === '--web-url') passThrough.push(a, args[++i]!);
    else if (a === '--cad' || a === '--no-ground') passThrough.push(a);
    else if (a === '--open') {
      passThrough.push(a);
      const peek = args[i + 1];
      if (peek && !peek.startsWith('--')) passThrough.push(args[++i]!);
    }
  }

  if (mode === 'relief' && !args.includes('--depth')) depthMm = 5.0;
  if (mode === 'relief' && !args.includes('--height') && !args.includes('--width')) heightMm = 120;

  const { projDir, slug, localFile: imgRel } = resolveProjectTarget(imgPath, explicitSlug, rootDir);
  const modelPath = join(projDir, 'model.mjs');
  const title = slug.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const code = `// Parametric 3D Sculpted ${mode === 'mask' ? 'Thin-Shell Wearable Mask' : 'Bas-Relief'} from ${imgRel} (100% Local Pure Node.js!)
// Edit any param below and rebuild in <2s:
//   node scripts/cad-engine.mjs build ${relative(process.cwd(), modelPath)}

export const meta = {
  title: ${JSON.stringify(title)},
  depthImage: ${JSON.stringify(imgRel)},
  notes: 'Pixel-accurate watertight 3D ${mode} sculpted locally via Manifold-3D from depth map/reference image.',
};

export const params = {
  mode: ${JSON.stringify(mode)}, // 'mask' (curved thin-shell wearable face mask) or 'relief' (flat medallion/lithophane)
  heightMm: ${heightMm},
  widthMm: ${widthMm},
  depthMm: ${depthMm},
  wallMm: ${wallMm},
  innerFollow: ${innerFollow},
  arcDeg: ${arcDeg},
  domeCurve: ${domeCurve},
  res: ${res},
  smooth: ${smooth},
  gamma: ${gamma},
  invert: ${invert},
  cutDarkHoles: ${cutDarkHoles},
  straps: ${straps},
  color: ${JSON.stringify(color)},
};

export function build(cad, p) {
  const solid = p.mode === 'relief'
    ? cad.reliefFromImage(${JSON.stringify(imgRel)}, {
        height: p.heightMm || undefined,
        width: p.widthMm || undefined,
        depth: p.depthMm,
        baseThickness: p.wallMm,
        res: p.res,
        smooth: p.smooth,
        gamma: p.gamma,
        invert: p.invert,
      })
    : cad.curvedMaskFromImage(${JSON.stringify(imgRel)}, {
        height: p.heightMm || undefined,
        width: p.widthMm || undefined,
        depth: p.depthMm,
        wall: p.wallMm,
        innerFollow: p.innerFollow,
        arcDeg: p.arcDeg,
        domeCurve: p.domeCurve,
        res: p.res,
        smooth: p.smooth,
        gamma: p.gamma,
        invert: p.invert,
        cutDarkHoles: p.cutDarkHoles,
        straps: p.straps,
      });

  return [cad.part(meta.title, solid, p.color)];
}
`;
  writeFileSync(modelPath, code);
  await cmdBuild([modelPath, ...passThrough]);
}

async function cmdBuild(args: string[]) {
  const modelArg = args[0];
  if (!modelArg || modelArg.startsWith('--')) throw new Error('Usage: cad-engine.mjs build <path/to/model.mjs> [options]');
  const modelPath = resolve(modelArg);
  if (!existsSync(modelPath)) throw new Error(`Model file not found: ${modelPath}`);

  const projDir = dirname(modelPath);
  const slug = basename(projDir) === 'projects' || basename(projDir) === '.'
    ? basename(modelPath, extname(modelPath))
    : basename(projDir);

  let outDir = join(projDir, 'out');
  let targetMaxDim = 0;
  let autoGround = true;
  let exportCad = false;
  let note = '';
  let webUrl = DEFAULT_WEB_URL;
  let openTool: string | null = null;
  const overrides: Record<string, number | string | boolean> = {};

  for (let i = 1; i < args.length; i++) {
    const a = args[i]!;
    if (a === '--out') outDir = resolve(args[++i]!);
    else if (a === '--scale') targetMaxDim = parseFloat(args[++i]!);
    else if (a === '--no-ground') autoGround = false;
    else if (a === '--cad') exportCad = true;
    else if (a === '--note') note = args[++i] || '';
    else if (a === '--web-url') webUrl = (args[++i] || DEFAULT_WEB_URL).replace(/\/+$/, '');
    else if (a === '--open') {
      const peek = args[i + 1];
      openTool = peek && !peek.startsWith('--') ? args[++i]! : 'render-studio';
    } else if (a === '--param') {
      const kv = args[++i] || '';
      const eq = kv.indexOf('=');
      if (eq > 0) {
        const k = kv.slice(0, eq).trim();
        const rawV = kv.slice(eq + 1).trim();
        if (rawV === 'true') overrides[k] = true;
        else if (rawV === 'false') overrides[k] = false;
        else if (!Number.isNaN(Number(rawV)) && rawV !== '') overrides[k] = Number(rawV);
        else overrides[k] = rawV;
      }
    }
  }

  // Dynamic import with cache-busting query for iterative loops
  const modUrl = `${pathToFileURL(modelPath).href}?t=${Date.now()}`;
  const mod = await import(modUrl);
  if (typeof mod.build !== 'function') {
    throw new Error(`${modelPath} must export a build(cad, params) function`);
  }

  const meta = mod.meta || {};
  const mergedParams = { ...(mod.params || {}), ...overrides };

  const wasm = await loadManifold();
  const cad = new CadContext(wasm);
  cad.baseDir = projDir;

  try {
    const rawResult = await mod.build(cad, mergedParams);
    let builtParts: BuiltPart[];
    if (rawResult instanceof Solid) {
      builtParts = [cad.part(meta.title || slug, rawResult, '#3b82f6')];
    } else if (Array.isArray(rawResult)) {
      builtParts = rawResult.map((item, idx) =>
        item instanceof Solid ? cad.part(`Part ${idx + 1}`, item, '#3b82f6') : item,
      );
    } else {
      throw new Error('build(cad, params) must return a Solid or an array of cad.part(name, solid, color)');
    }

    if (builtParts.length === 0) throw new Error('build() returned 0 parts');

    // Compute overall assembly bounding box
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (const p of builtParts) {
      const b = p.solid.bbox();
      minX = Math.min(minX, b.min[0]); minY = Math.min(minY, b.min[1]); minZ = Math.min(minZ, b.min[2]);
      maxX = Math.max(maxX, b.max[0]); maxY = Math.max(maxY, b.max[1]); maxZ = Math.max(maxZ, b.max[2]);
    }

    // Optional uniform target scale
    if (targetMaxDim > 0) {
      const curMax = Math.max(maxX - minX, maxY - minY, maxZ - minZ);
      if (curMax > 1e-5) {
        const s = targetMaxDim / curMax;
        builtParts = builtParts.map((p) => ({ ...p, solid: p.solid.scale(s) }));
        minX *= s; minY *= s; minZ *= s;
        maxX *= s; maxY *= s; maxZ *= s;
      }
    }

    // Auto-ground assembly flat on print bed Z = 0 and center XY
    if (autoGround) {
      const dx = -(minX + maxX) / 2;
      const dy = -(minY + maxY) / 2;
      const dz = -minZ;
      builtParts = builtParts.map((p) => ({ ...p, solid: p.solid.translate(dx, dy, dz) }));
      minX += dx; maxX += dx;
      minY += dy; maxY += dy;
      minZ += dz; maxZ += dz;
    }

    const exportParts: ExportPart[] = [];
    const partSummaries: Array<{
      name: string;
      color: string;
      triangles: number;
      volumeCm3: number;
      watertight: boolean;
    }> = [];

    let totalVolMm3 = 0;
    for (const p of builtParts) {
      const vol = p.solid.volume();
      totalVolMm3 += vol;
      const ep = manifoldToExportPart(p.name, p.solid, p.color);
      const st = p.solid.raw.status();
      const watertight = st === 0 || st === 'NoError' || st?.value === 0;
      exportParts.push(ep);
      partSummaries.push({
        name: p.name,
        color: rgbToHex(ep.color),
        triangles: ep.indices.length / 3,
        volumeCm3: Number((vol / 1000).toFixed(2)),
        watertight,
      });
    }

    mkdirSync(outDir, { recursive: true });
    const threeMfPath = join(outDir, `${slug}.3mf`);
    const stlPath = join(outDir, `${slug}.stl`);
    const objPath = join(outDir, `${slug}.obj`);
    const scadPath = join(outDir, `${slug}.scad`);
    const previewPath = join(projDir, 'preview.png');
    let stepPath: string | null = null;

    const threeMfBytes = buildThreeMF(exportParts, {
      title: meta.title || slug,
      generator: 'image-to-3d-cad-agent',
      application: 'Coded 3D CAD Studio',
    });
    writeFileSync(threeMfPath, threeMfBytes);

    const stlBytes = buildStl(exportParts);
    writeFileSync(stlPath, stlBytes);
    writeFileSync(objPath, buildObj(exportParts));
    writeFileSync(
      scadPath,
      `// Parametric OpenSCAD Wrapper for ${meta.title || slug}\n` +
        `// Open in OpenSCAD or Bambu MakerWorld Parametric Model Maker\n\n` +
        `/* [Scaling & Sizing] */\n` +
        `scale_percent = 100; // [25:5:250]\n` +
        `rotate_z_deg = 0; // [0:15:360]\n\n` +
        `scale([scale_percent / 100, scale_percent / 100, scale_percent / 100])\n` +
        `  rotate([0, 0, rotate_z_deg])\n` +
        `    import("${basename(stlPath)}", convexity = 10);\n`,
    );

    if (exportCad) {
      try {
        const res = stlToStep(stlBytes, slug);
        stepPath = join(outDir, `${slug}.step`);
        writeFileSync(stepPath, res.step);
      } catch (err) {
        console.error(`Warning: STEP conversion skipped (${(err as Error).message})`);
      }
    }

    const sizeX = Number((maxX - minX).toFixed(1));
    const sizeY = Number((maxY - minY).toFixed(1));
    const sizeZ = Number((maxZ - minZ).toFixed(1));
    const totalCm3 = Number((totalVolMm3 / 1000).toFixed(2));
    const estPlaGrams = Number((totalCm3 * 1.24 * 0.42).toFixed(1)); // ~42% effective density w/ walls+infill

    const previewBuf = renderMultiViewPreview(
      exportParts,
      { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] },
      `${slug}  ${sizeX}x${sizeY}x${sizeZ}MM  PARTS:${exportParts.length}  VOL:${totalCm3}CM3`,
    );
    writeFileSync(previewPath, previewBuf);

    // Update resumable state.json
    const statePath = join(projDir, 'state.json');
    let prevState: any = { history: [], iteration: 0 };
    if (existsSync(statePath)) {
      try {
        prevState = JSON.parse(readFileSync(statePath, 'utf8'));
      } catch {
        prevState = { history: [], iteration: 0 };
      }
    }
    const nextIter = (prevState.iteration || 0) + 1;
    const handoff = makeWebHandoff(webUrl, { threeMf: threeMfPath, stl: stlPath });
    const nextState = {
      slug,
      title: meta.title || prevState.title || slug,
      referenceImage: meta.referenceImage ? resolve(projDir, meta.referenceImage) : prevState.referenceImage || '',
      modelFile: modelPath,
      previewImage: previewPath,
      iteration: nextIter,
      status: 'built',
      updatedAt: new Date().toISOString(),
      dimensionsMm: { x: sizeX, y: sizeY, z: sizeZ },
      volumeCm3: totalCm3,
      estPlaGrams,
      params: mergedParams,
      parts: partSummaries,
      outputs: {
        threeMf: threeMfPath,
        stl: stlPath,
        obj: objPath,
        scad: scadPath,
        modelCode: modelPath,
        previewPng: previewPath,
        ...(stepPath ? { stepCad: stepPath } : {}),
      },
      webSuiteHandoff: handoff,
      history: [
        ...(Array.isArray(prevState.history) ? prevState.history.slice(-14) : []),
        {
          iteration: nextIter,
          at: new Date().toISOString(),
          note: note || meta.notes || `Built v${nextIter} (${sizeX}x${sizeY}x${sizeZ}mm)`,
        },
      ],
    };
    writeFileSync(statePath, JSON.stringify(nextState, null, 2) + '\n');

    if (openTool) {
      openBrowserUrl(`${webUrl}/#/${openTool}`);
    }

    console.log(
      JSON.stringify(
        {
          ok: true,
          slug,
          iteration: nextIter,
          watertightAll: partSummaries.every((p) => p.watertight),
          dimensionsMm: { x: sizeX, y: sizeY, z: sizeZ },
          volumeCm3: totalCm3,
          estPlaGrams,
          parts: partSummaries,
          outputs: nextState.outputs,
          stateFile: statePath,
          webSuiteHandoff: handoff,
        },
        null,
        2,
      ),
    );
  } finally {
    cad.dispose();
  }
}

function cmdList(args: string[]) {
  let rootDir = 'projects';
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--dir') rootDir = args[++i] || rootDir;
  }
  const base = resolve(rootDir);
  if (!existsSync(base)) {
    console.log(JSON.stringify({ ok: true, projects: [] }, null, 2));
    return;
  }
  const entries = readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory());
  const projects = entries
    .map((d) => {
      const sp = join(base, d.name, 'state.json');
      if (!existsSync(sp)) return null;
      const st = JSON.parse(readFileSync(sp, 'utf8'));
      return {
        slug: st.slug || d.name,
        title: st.title,
        iteration: st.iteration,
        dimensionsMm: st.dimensionsMm,
        updatedAt: st.updatedAt,
        lastNote: st.history?.[st.history.length - 1]?.note || '',
        modelFile: st.modelFile,
        previewImage: st.previewImage,
      };
    })
    .filter(Boolean);
  console.log(JSON.stringify({ ok: true, count: projects.length, projects }, null, 2));
}

function cmdResume(args: string[]) {
  const slug = args[0];
  let rootDir = 'projects';
  for (let i = 1; i < args.length; i++) {
    if (args[i] === '--dir') rootDir = args[++i] || rootDir;
  }
  if (!slug) return cmdList(args);
  const sp = resolve(rootDir, slug, 'state.json');
  if (!existsSync(sp)) throw new Error(`No state.json found for project "${slug}" at ${sp}`);
  console.log(readFileSync(sp, 'utf8'));
}

async function cmdFinish(args: string[]) {
  const meshArg = args[0];
  if (!meshArg || meshArg.startsWith('--')) {
    throw new Error('Usage: cad-engine.mjs finish <path/to/model.glb|stl|obj> [--slug <name>] [--dir projects] [--height 210] [--width 165] [--scale 120] [--wearable --wall 4.2 --entry bottom|back --straps] [--flat-base] [--rot rx,ry,rz]');
  }
  const meshPath = resolve(meshArg);
  if (!existsSync(meshPath)) throw new Error(`Mesh file not found: ${meshPath}`);

  let explicitSlug = '';
  let rootDir = 'projects';
  let heightMm = 0;
  let widthMm = 0;
  let scaleMaxMm = 0;
  let wearable = false;
  let wallMm = 4.2;
  let entry: 'bottom' | 'back' = 'back';
  let straps = false;
  let flatBase = false;
  let rot: Vec3 = [0, 0, 0];
  let color = '#e8e6e1';
  const passThrough: string[] = [];

  for (let i = 1; i < args.length; i++) {
    const a = args[i]!;
    if (a === '--slug' || a === '--name') explicitSlug = args[++i] || '';
    else if (a === '--dir') rootDir = args[++i] || rootDir;
    else if (a === '--height') heightMm = parseFloat(args[++i]!);
    else if (a === '--width') widthMm = parseFloat(args[++i]!);
    else if (a === '--scale') scaleMaxMm = parseFloat(args[++i]!);
    else if (a === '--wearable') wearable = true;
    else if (a === '--wall') wallMm = parseFloat(args[++i]!);
    else if (a === '--entry') entry = (args[++i] === 'bottom' ? 'bottom' : 'back');
    else if (a === '--straps') straps = true;
    else if (a === '--flat-base') flatBase = true;
    else if (a === '--color') color = args[++i] || color;
    else if (a === '--rot') {
      const p = (args[++i] || '0,0,0').split(',').map(Number);
      rot = [p[0] || 0, p[1] || 0, p[2] || 0];
    } else if (a === '--out' || a === '--note' || a === '--web-url') {
      passThrough.push(a, args[++i]!);
    } else if (a === '--cad' || a === '--no-ground') {
      passThrough.push(a);
    } else if (a === '--open') {
      passThrough.push(a);
      const peek = args[i + 1];
      if (peek && !peek.startsWith('--')) passThrough.push(args[++i]!);
    }
  }

  const { projDir, slug, localFile: meshRel } = resolveProjectTarget(meshPath, explicitSlug, rootDir);
  const modelPath = join(projDir, 'model.mjs');
  const title = slug.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const code = `// Coded Parametric 3D Model wrapping ${meshRel} (100% Pure Node.js — Zero Extra Apps!)
// Edit any param below or add CAD cutouts/mounts/bases, then rebuild:
//   node scripts/cad-engine.mjs build ${relative(process.cwd(), modelPath)}

export const meta = {
  title: ${JSON.stringify(title)},
  sourceMesh: ${JSON.stringify(meshRel)},
  notes: 'Parametric CAD wrapper around imported 3D mesh (editable sizing, wearable hollowing, straps & flat base).',
};

export const params = {
  heightMm: ${heightMm || (wearable ? 210 : 0)},
  widthMm: ${widthMm},
  scaleMaxMm: ${scaleMaxMm || (!heightMm && !widthMm ? (wearable ? 210 : 120) : 0)},
  rotX: ${rot[0]},
  rotY: ${rot[1]},
  rotZ: ${rot[2]},
  wearable: ${wearable},
  wallMm: ${wallMm},
  entry: ${JSON.stringify(entry)}, // 'bottom' (helmet mask) or 'back' (face mask)
  straps: ${straps},
  flatBase: ${flatBase},
  color: ${JSON.stringify(color)},
};

export function build(cad, p) {
  let solid = cad.importMesh(${JSON.stringify(meshRel)}, {
    height: p.heightMm || undefined,
    width: p.widthMm || undefined,
    scaleMax: (!p.heightMm && !p.widthMm && p.scaleMaxMm) ? p.scaleMaxMm : undefined,
    rot: [p.rotX, p.rotY, p.rotZ],
  });

  if (p.wearable) {
    solid = cad.makeWearable(solid, {
      wall: p.wallMm,
      entry: p.entry,
      straps: p.straps,
    });
  }

  if (p.flatBase) {
    solid = cad.flatBase(solid, 1.2);
  }

  return [cad.part(meta.title, solid, p.color)];
}
`;
  writeFileSync(modelPath, code);
  await cmdBuild([modelPath, ...passThrough]);
}

function getGpuVenvPython(): string {
  const venvDir = process.env.IMAGE_TO_3D_GPU_VENV || join(homedir(), '.cache', 'image-to-3d-gpu', 'venv');
  return process.platform === 'win32'
    ? join(venvDir, 'Scripts', 'python.exe')
    : join(venvDir, 'bin', 'python');
}

function cmdDoctor() {
  const nodeMajor = parseInt(process.versions.node.split('.')[0] || '0', 10);
  const wasmPath = join(SCRIPT_DIR, 'manifold.wasm');
  const gpuScriptPath = join(SCRIPT_DIR, 'local-3d-gpu.py');
  const venvPy = getGpuVenvPython();

  const hasBin = (bin: string, probeArgs: string[] = ['--version']) =>
    spawnSync(bin, probeArgs, { stdio: 'ignore', timeout: 4000 }).status === 0;

  const imageDecoders: string[] = ['png-native'];
  if (process.platform === 'darwin' && hasBin('sips', ['--help'])) imageDecoders.push('sips');
  if (hasBin('python3', ['-c', 'import PIL'])) imageDecoders.push('python-pillow');
  if (hasBin('magick', ['-version'])) imageDecoders.push('imagemagick');
  if (hasBin('ffmpeg', ['-version'])) imageDecoders.push('ffmpeg');

  const venvInstalled = existsSync(venvPy);
  let gpuBackend = 'none';
  if (venvInstalled) {
    const probe = spawnSync(
      venvPy,
      ['-c', 'import torch; print("cuda" if torch.cuda.is_available() else ("mps" if hasattr(torch.backends,"mps") and torch.backends.mps.is_available() else "cpu"))'],
      { encoding: 'utf8', timeout: 10000 },
    );
    if (probe.status === 0) gpuBackend = (probe.stdout || 'cpu').trim();
  }

  const report = {
    ok: nodeMajor >= 18 && existsSync(wasmPath),
    platform: process.platform,
    arch: process.arch,
    node: { version: process.versions.node, ok: nodeMajor >= 18 },
    wasm: { path: wasmPath, ok: existsSync(wasmPath) },
    gpuScript: { path: gpuScriptPath, ok: existsSync(gpuScriptPath) },
    imageDecoders,
    gpuVenv: {
      installed: venvInstalled,
      python: venvPy,
      backend: gpuBackend,
      uvAvailable: hasBin('uv'),
      setupHint: venvInstalled ? null : 'Run: node scripts/cad-engine.mjs setup-gpu',
    },
  };
  console.log(JSON.stringify(report, null, 2));
}

function cmdSetupGpu() {
  const venvDir = process.env.IMAGE_TO_3D_GPU_VENV || join(homedir(), '.cache', 'image-to-3d-gpu', 'venv');
  const venvPy = getGpuVenvPython();
  mkdirSync(dirname(venvDir), { recursive: true });

  const hasUv = spawnSync('uv', ['--version'], { stdio: 'ignore' }).status === 0;
  const corePkgs = [
    'torch',
    'torchvision',
    'diffusers>=0.31.0,<0.36.0',
    'transformers>=4.48.0,<5.0.0',
    'huggingface-hub>=0.26.0,<1.0.0',
    'einops',
    'omegaconf',
    'trimesh',
    'pymeshlab',
    'scikit-image',
    'scipy',
    'pillow',
    'accelerate',
    'safetensors',
    'opencv-python-headless',
    'tqdm',
    'pyyaml',
  ];

  const runStep = (bin: string, stepArgs: string[]) => {
    const r = spawnSync(bin, stepArgs, { stdio: 'inherit' });
    if (r.status !== 0) {
      throw new Error(`Command failed (${bin} ${stepArgs.slice(0, 3).join(' ')})`);
    }
  };

  if (hasUv) {
    console.error(`[setup-gpu] Creating isolated Python 3.11 environment via uv at ${venvDir}...`);
    runStep('uv', ['venv', venvDir, '--python', '3.11']);
    runStep('uv', ['pip', 'install', '--python', venvPy, ...corePkgs]);
    runStep('uv', ['pip', 'install', '--python', venvPy, '--no-deps', 'git+https://github.com/Tencent-Hunyuan/Hunyuan3D-2.git']);
  } else {
    const pyBin = process.platform === 'win32' ? 'python' : 'python3';
    console.error(`[setup-gpu] Creating isolated Python environment via ${pyBin} at ${venvDir}... (Tip: install 'uv' for 5x faster setup)`);
    runStep(pyBin, ['-m', 'venv', venvDir]);
    runStep(venvPy, ['-m', 'pip', 'install', '--upgrade', 'pip']);
    runStep(venvPy, ['-m', 'pip', 'install', ...corePkgs]);
    runStep(venvPy, ['-m', 'pip', 'install', '--no-deps', 'git+https://github.com/Tencent-Hunyuan/Hunyuan3D-2.git']);
  }

  const check = spawnSync(venvPy, [
    '-c',
    'import json, torch; from hy3dgen.shapegen import Hunyuan3DDiTFlowMatchingPipeline; print(json.dumps({"ok": True, "torch": torch.__version__, "cuda": torch.cuda.is_available(), "mps": hasattr(torch.backends, "mps") and torch.backends.mps.is_available()}))',
  ], { encoding: 'utf8' });
  if (check.status !== 0) throw new Error(`GPU environment verification failed:\n${check.stderr}`);
  console.log(check.stdout.trim());
}

async function cmdGenerate(args: string[]) {
  const imgArg = args[0];
  if (!imgArg || imgArg.startsWith('--')) {
    throw new Error('Usage: cad-engine.mjs generate <image> [--slug <name>] [--dir projects] [--model mini|turbo|full] [--steps 30] [--octree 320] [--target-faces 100000] [--height 240] [--wearable --wall 4.5 --entry bottom|back --straps] [--flat-base] [--rot 90,0,0]');
  }
  const imgPath = resolve(imgArg);
  if (!existsSync(imgPath)) throw new Error(`Image file not found: ${imgPath}`);

  const gpuScript = join(SCRIPT_DIR, 'local-3d-gpu.py');
  if (!existsSync(gpuScript)) throw new Error(`Missing local-3d-gpu.py beside cad-engine.mjs (expected at ${gpuScript})`);

  const venvPy = getGpuVenvPython();
  if (!existsSync(venvPy)) {
    throw new Error(`Local GPU environment not installed yet. Run once: node scripts/cad-engine.mjs setup-gpu`);
  }

  let explicitSlug = '';
  let rootDir = 'projects';
  let modelPreset = 'mini';
  let steps = '';
  let octree = '320';
  let targetFaces = '100000';
  let seed = '42';
  let device = 'auto';
  let keepBg = false;
  let hasRot = false;
  const finishArgs: string[] = [];

  for (let i = 1; i < args.length; i++) {
    const a = args[i]!;
    if (a === '--slug' || a === '--name') explicitSlug = args[++i] || '';
    else if (a === '--dir') rootDir = args[++i] || rootDir;
    else if (a === '--model') modelPreset = args[++i] || 'mini';
    else if (a === '--steps') steps = args[++i] || '';
    else if (a === '--octree') octree = args[++i] || '320';
    else if (a === '--target-faces') targetFaces = args[++i] || '100000';
    else if (a === '--seed') seed = args[++i] || '42';
    else if (a === '--device') device = args[++i] || 'auto';
    else if (a === '--keep-bg') keepBg = true;
    else {
      if (a === '--rot') hasRot = true;
      finishArgs.push(a);
    }
  }

  const { projDir, slug } = resolveProjectTarget(imgPath, explicitSlug, rootDir);
  const meshOut = join(projDir, 'sculpt.stl');

  const pyArgs = [
    gpuScript,
    imgPath,
    '--out', meshOut,
    '--model', modelPreset,
    '--octree', octree,
    '--target-faces', targetFaces,
    '--seed', seed,
    '--device', device,
  ];
  if (steps) pyArgs.push('--steps', steps);
  if (keepBg) pyArgs.push('--keep-bg');

  const run = spawnSync(venvPy, pyArgs, { stdio: ['inherit', 'pipe', 'inherit'], encoding: 'utf8' });
  if (run.status !== 0) {
    throw new Error(`Local GPU 3D generation failed (exit ${run.status}). Ensure Metal/CUDA access is allowed and weights can download on first run.`);
  }
  if (!existsSync(meshOut)) {
    throw new Error(`GPU generator finished without producing ${meshOut}`);
  }

  // Hunyuan3D exports Y-up meshes; rotate +90° around X by default so Z is up for 3D slicers!
  const finalFinishArgs = [meshOut, '--slug', slug, '--dir', rootDir, ...finishArgs];
  if (!hasRot) finalFinishArgs.push('--rot', '90,0,0');
  await cmdFinish(finalFinishArgs);
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  if (!cmd || cmd === '--help' || cmd === '-h') {
    printHelp();
    process.exit(0);
  }
  if (cmd === 'doctor') cmdDoctor();
  else if (cmd === 'init') cmdInit(rest);
  else if (cmd === 'sculpt') await cmdSculpt(rest);
  else if (cmd === 'setup-gpu') cmdSetupGpu();
  else if (cmd === 'generate') await cmdGenerate(rest);
  else if (cmd === 'finish') await cmdFinish(rest);
  else if (cmd === 'build') await cmdBuild(rest);
  else if (cmd === 'list') cmdList(rest);
  else if (cmd === 'resume') cmdResume(rest);
  else throw new Error(`Unknown command "${cmd}". Expected: doctor | init | build | sculpt | setup-gpu | generate | finish | list | resume`);
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
