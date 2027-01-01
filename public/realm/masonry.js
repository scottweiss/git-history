// Everything in the realm that is built: the skins that walls and roofs have, and the
// shapes of houses, mills, ruins and the castle.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice } from '../noise.js';
import { TAU } from '../numbers.js';
import { black, tinted } from '../pen.js';
import { hatched, tint } from './ink.js';
import { ROUND, plan } from './keep.js';

// ---- Skins ----

const SIZE = 512;
const SPAN = 4; // map units that a skin covers before it starts again

// A line that no ruler has drawn.
function scrawl(ctx, roll, ax, ay, bx, by, width = 2) {
  ctx.lineWidth = width * (0.7 + 0.6 * roll());
  ctx.beginPath();
  ctx.moveTo(ax + roll() * 2, ay + roll() * 2);
  ctx.quadraticCurveTo((ax + bx) / 2 + (roll() - 0.5) * 5, (ay + by) / 2 + (roll() - 0.5) * 5, bx + roll() * 2, by + roll() * 2);
  ctx.stroke();
}

// Rows of stones, each of them a little darker or lighter than the next.
function rows(ctx, roll, pal, high, wide, much) {
  for (let j = 0; j * high < SIZE; j++) {
    const shift = j % 2 ? wide / 2 : 0;
    for (let i = -1; i * wide < SIZE; i++) {
      const [x, y] = [i * wide + shift, j * high];
      ctx.globalAlpha = roll() * much;
      ctx.fillStyle = pal.soft;
      ctx.fillRect(x, y, wide, high);
      ctx.globalAlpha = 0.75;
      if (roll() < 0.9) scrawl(ctx, roll, x, y + 3, x, y + high - 3);
      if (roll() < 0.22) scrawl(ctx, roll, x + wide * 0.3, y + high * 0.4, x + wide * (0.45 + 0.3 * roll()), y + high * 0.45, 1.2);
    }
    scrawl(ctx, roll, 0, j * high, SIZE * 0.5, j * high);
    scrawl(ctx, roll, SIZE * 0.5, j * high, SIZE, j * high);
  }
}

const DRESS = {
  stone: (ctx, roll, pal) => rows(ctx, roll, pal, 64, 128, 0.16),
  paving: (ctx, roll, pal) => rows(ctx, roll, pal, 128, 170.67, 0.12),
  tiles(ctx, roll, pal) {
    for (let j = 0; j < 16; j++) for (let i = -1; i < 17; i++) {
      const [x, y] = [i * 32 + (j % 2) * 16, j * 32];
      ctx.globalAlpha = roll() * 0.22;
      ctx.fillStyle = black(pal);
      ctx.fillRect(x, y, 32, 32);
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 2, y + 31, x + 16, y + 31);
      ctx.quadraticCurveTo(x + 30, y + 31, x + 32, y);
      ctx.stroke();
    }
  },
  wood(ctx, roll) {
    for (let i = 0; i < 8; i++) {
      ctx.globalAlpha = 0.8;
      scrawl(ctx, roll, 0, i * 64, SIZE, i * 64, 2.4);
      ctx.globalAlpha = 0.4;
      for (let n = 0; n < 9; n++) {
        const [x, y] = [roll() * 420, i * 64 + 8 + roll() * 48];
        scrawl(ctx, roll, x, y, x + 50 + roll() * 90, y, 1.3);
      }
      ctx.globalAlpha = 0.8;
      const joint = roll() * SIZE;
      scrawl(ctx, roll, joint, i * 64, joint, i * 64 + 64);
    }
  },
  plaster(ctx, roll) {
    ctx.globalAlpha = 0.35;
    for (let i = 0; i < 46; i++) {
      const [x, y] = [roll() * SIZE, roll() * SIZE];
      scrawl(ctx, roll, x, y, x + 8 + roll() * 16, y + roll() * 4, 1.2);
    }
  },
  // Shelves of four boards, each full of books in all colors there are.
  books(ctx, roll, pal) {
    const all = [pal.red, pal.river, pal.road, pal.soft, pal.card, ...pal.houses];
    ctx.fillStyle = black(pal);
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, SIZE, SIZE);
    for (let j = 0; j < 5; j++) {
      const foot = SIZE - j * 102.4 - 12;
      for (let x = 2; x < SIZE - 8; ) {
        const [wide, high] = [9 + roll() * 15, 62 + roll() * 22];
        if (roll() > 0.06) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = tinted(all[Math.floor(roll() * all.length)], pal.land, 0.72);
          ctx.fillRect(x, foot - high, wide, high);
          ctx.globalAlpha = 0.8;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x, foot - high, wide, high);
          for (const t of [0.16, 0.24, 0.8]) scrawl(ctx, roll, x, foot - high * t, x + wide - 1, foot - high * t, 1);
        }
        x += wide + 1;
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = tinted(pal.road, pal.land, 0.6);
      ctx.fillRect(0, foot, SIZE, 12);
      scrawl(ctx, roll, 0, foot, SIZE, foot);
      scrawl(ctx, roll, 0, foot + 12, SIZE, foot + 12);
    }
  },
  bare() {},
};
// What each is made of: how it is drawn, its color, and how much of that there is on the paper.
const MADE = {
  stone: ['stone', 'soft', 0.16], paving: ['paving', 'soft', 0.1], wood: ['wood', 'road', 0.42], beam: ['bare', 'soft', 0.85], plaster: ['plaster', 'card', 0.6], books: ['books', 'card', 1],
  red: ['tiles', 'red', 0.62], slate: ['tiles', 'river', 0.6], thatch: ['wood', 'road', 0.24], dusk: ['tiles', 'soft', 0.55], dark: ['bare', 'ink', 0.9], pane: ['bare', 'water', 0.75], sand: ['stone', 'road', 0.2], cloak: ['bare', 'soft', 0.9], steel: ['bare', 'card', 1],
};

// The materials, each made when it is first asked for. A skin is one of the above, or a color.
export class Skins {
  made = new Map();
  constructor(pal) {
    this.pal = pal;
  }
  get(name) {
    if (!this.made.has(name)) this.made.set(name, this.make(name));
    return this.made.get(name);
  }
  make(name) {
    const { pal } = this;
    if (name === 'glow') return new THREE.MeshBasicMaterial({ color: tint(`rgb(${pal.glow})`) });
    if (!MADE[name]) return hatched(new THREE.MeshLambertMaterial({ color: tint(name), side: THREE.DoubleSide }));
    const [dress, color, much] = MADE[name];
    const base = tinted(pal[color], pal.land, much);
    if (dress === 'bare') return hatched(new THREE.MeshLambertMaterial({ color: tint(name === 'dark' ? black(pal) : base), side: THREE.DoubleSide }));
    const canvas = new OffscreenCanvas(SIZE, SIZE);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.strokeStyle = pal.ink;
    ctx.lineCap = 'round';
    DRESS[dress](ctx, dice(name), pal);
    const map = new THREE.CanvasTexture(canvas);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;
    return hatched(new THREE.MeshLambertMaterial({ map }));
  }
  dispose() {
    for (const m of this.made.values()) {
      m.map?.dispose();
      m.dispose();
    }
  }
}

// ---- Shapes ----

const at = (geometry, x, y, z) => geometry.translate(x, y, z);

// A box that wears its skin in the right size, wherever it is.
export function slab([x0, y0, z0], [x1, y1, z1]) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const { position: p, normal: n, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, z / SPAN, y / SPAN);
    else if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, x / SPAN, z / SPAN);
    else uv.setXY(i, x / SPAN, y / SPAN);
  }
  return g;
}
const drum = (low, high, tall, sides = 14) => {
  const g = new THREE.CylinderGeometry(high, low, tall, sides, 1);
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * Math.round(TAU * Math.max(low, high))) / SPAN, (uv.getY(i) * tall) / SPAN);
  return g;
};

// A roof with its ridge along x, standing out over the walls by `out`.
function gable(wide, deep, high, out = 0.25) {
  const [a, b, drop] = [wide / 2 + out, deep / 2 + out, (high / (deep / 2)) * out];
  const long = Math.hypot(b, high + drop);
  const [spots, uvs] = [[], []];
  for (const s of [1, -1]) {
    const face = [[-a * s, -drop, b * s, 0, 0], [a * s, -drop, b * s, 2 * a, 0], [a * s, high, 0, 2 * a, long], [-a * s, high, 0, 0, long]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      spots.push(...face[i].slice(0, 3));
      uvs.push(...face[i].slice(3).map((v) => v / SPAN));
    }
  }
  return solid(spots, uvs);
}
function solid(spots, uvs) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  g.setIndex([...Array(spots.length / 3).keys()]);
  return g;
}
// The walls below the ends of a roof.
function ends(wide, deep, high) {
  const spots = [];
  for (const s of [1, -1]) spots.push((s * wide) / 2, 0, (s * deep) / 2, (s * wide) / 2, 0, (-s * deep) / 2, (s * wide) / 2, high, 0);
  return solid(spots, spots.flatMap((v, i) => (i % 3 === 0 ? [spots[i + 2] / SPAN, spots[i + 1] / SPAN] : [])));
}

// Many shapes with a skin each, as one geometry and the list of its skins.
export function joined(parts) {
  const skins = [...new Set(parts.map(([skin]) => skin))];
  const each = skins.map((skin) => mergeGeometries(parts.filter(([s]) => s === skin).map(([, g]) => g)));
  return { geometry: mergeGeometries(each, true), skins };
}

const box = (x, y, z, wide, high, deep) => slab([x - wide / 2, y, z - deep / 2], [x + wide / 2, y + high, z + deep / 2]);
// The front of a house is to the south.
function windowed(x, y, z, wide = 0.5, high = 0.6) {
  return [['beam', box(x, y - 0.06, z, wide + 0.16, high + 0.12, 0.1)], ['pane', box(x, y, z + 0.02, wide, high, 0.1)], ['beam', box(x, y, z + 0.04, 0.05, high, 0.1)]];
}
const door = (x, z, high = 1.6) => [['beam', box(x, 0, z, 1, high + 0.1, 0.12)], ['wood', box(x, 0, z + 0.03, 0.8, high, 0.12)]];
function timber(wide, deep, high, low = 0) {
  const out = [];
  for (const z of [-deep / 2, deep / 2]) {
    for (let i = 0; i <= 4; i++) out.push(['beam', box(-wide / 2 + (wide * i) / 4, low, z, 0.14, high, 0.1)]);
    for (const y of [low, low + high - 0.14]) out.push(['beam', box(0, y, z, wide, 0.14, 0.1)]);
  }
  for (const x of [-wide / 2, wide / 2]) {
    for (let i = 0; i <= 2; i++) out.push(['beam', box(x, low, -deep / 2 + (deep * i) / 2, 0.1, high, 0.14)]);
    for (const y of [low, low + high - 0.14]) out.push(['beam', box(x, y, 0, 0.1, 0.14, deep)]);
  }
  return out;
}

function cottage(wide, deep, high, roof, skin) {
  return [
    ['plaster', box(0, -0.6, 0, wide, high + 0.6, deep)], ['plaster', at(ends(wide, deep, roof), 0, high, 0)], [skin, at(gable(wide, deep, roof), 0, high, 0)], ...timber(wide, deep, high),
    ...door(-wide * 0.22, deep / 2), ...windowed(wide * 0.24, 0.75, deep / 2), ...windowed(0, 0.75, -deep / 2),
    ['stone', box(wide * 0.3, high, -deep * 0.2, 0.5, roof + 0.5, 0.5)],
  ];
}
// Each kind of house: what it is made of, and how much room it takes.
export const HOUSES = [
  { wide: 3.6, deep: 2.9, high: 2, make: () => cottage(3.6, 2.9, 2, 1.7, 'red') },
  { wide: 5, deep: 2.9, high: 2, make: () => cottage(5, 2.9, 2, 1.8, 'thatch') },
  {
    wide: 3.2, deep: 3, high: 4.4,
    make: () => [
      ['stone', box(0, -0.6, 0, 3, 2.6, 2.8)], ['plaster', box(0, 2, 0, 3.5, 2.4, 3.3)], ...timber(3.5, 3.3, 2.4, 2), ['plaster', at(ends(3.5, 3.3, 2), 0, 4.4, 0)], ['red', at(gable(3.5, 3.3, 2), 0, 4.4, 0)],
      ...door(-0.7, 1.4), ...windowed(0.7, 0.8, 1.4), ...windowed(-0.8, 2.8, 1.65), ...windowed(0.8, 2.8, 1.65), ...windowed(0, 2.8, -1.65), ['stone', box(1, 4.4, -0.7, 0.5, 2.6, 0.5)],
    ],
  },
  { wide: 4.2, deep: 3.4, high: 2.3, make: () => cottage(4.2, 3.4, 2.3, 2, 'slate') },
  {
    wide: 3.6, deep: 6, high: 4,
    make: () => [
      ['stone', box(0, -0.6, -0.8, 3.4, 4.2, 4.4)], ['stone', at(ends(4.4, 3.4, 2.4).rotateY(Math.PI / 2), 0, 3.6, -0.8)], ['slate', at(gable(4.4, 3.4, 2.4).rotateY(Math.PI / 2), 0, 3.6, -0.8)],
      ['stone', box(0, -0.6, 2.2, 2.2, 7.6, 2.2)], ['slate', at(drum(1.75, 0, 4.4, 4).rotateY(Math.PI / 4), 0, 9.2, 2.2)], ...door(0, 3.3, 1.8), ...windowed(0, 5, 3.3, 0.6, 1),
    ],
  },
];
export const well = () => [['stone', at(drum(0.9, 0.9, 1, 12), 0, 0.3, 0)], ['dark', at(drum(0.7, 0.7, 0.04, 12), 0, 0.8, 0)], ['wood', box(-0.8, 0.5, 0, 0.14, 1.7, 0.14)], ['wood', box(0.8, 0.5, 0, 0.14, 1.7, 0.14)], ['thatch', at(gable(2, 1.4, 0.7, 0.1), 0, 2.2, 0)]];
// A piece of a town's wall that is as long as it has to be.
export const rampart = (long) => [['stone', box(0, -1, 0, long, 3.6, 0.8)], ...[-0.33, 0, 0.33].map((t) => ['stone', box(t * long, 2.6, 0, long * 0.16, 0.5, 0.8)])];
export const tent = () => [['cloth', at(new THREE.ConeGeometry(1.5, 2.3, 8, 1, true), 0, 1.15, 0)], ['dark', box(0, 0, 1.18, 0.5, 1.1, 0.3).rotateX(-0.12)], ['beam', box(0, 2.2, 0, 0.07, 1.1, 0.07)]];
export const banner = () => [['beam', box(0, 0, 0, 0.1, 5, 0.1)], ['cloth', box(0.75, 3.5, 0, 1.4, 1.3, 0.05)], ['steel', at(new THREE.ConeGeometry(0.12, 0.4, 6), 0, 5.2, 0)]];
export const mill = () => [['stone', at(drum(2.6, 1.8, 7, 10), 0, 3, 0)], ['thatch', at(drum(2.1, 0.1, 2.2, 10), 0, 7.6, 0)], ...door(0, 2.45, 1.7), ['beam', box(0, 6.2, 2, 0.25, 0.25, 1.6)]];
export const sails = () => [0, 1, 2, 3].flatMap((i) => [['beam', box(0, 0, 0, 0.16, 5, 0.12).rotateZ((i * TAU) / 4)], ['plaster', box(0.55, 1, 0, 0.95, 3.8, 0.04).rotateZ((i * TAU) / 4)]]);
export const pyramid = (wide, high) => [['sand', at(drum(wide * 0.7, 0.02, high + 2, 4).rotateY(Math.PI / 4), 0, high / 2 - 1, 0)]];
export const ruin = (seed) => {
  const roll = dice(seed);
  const out = [];
  for (let i = 0; i < 9; i++) {
    const [turn, far, high] = [(i / 9) * TAU, 3.4 + roll(), 0.8 + roll() * roll() * 4.6];
    out.push(['stone', at(drum(0.5, 0.44, high + 1, 9), Math.cos(turn) * far, high / 2 - 0.5, Math.sin(turn) * far)], ['stone', box(Math.cos(turn) * far, -0.5, Math.sin(turn) * far, 1.3, 0.8, 1.3)]);
  }
  out.push(['stone', at(drum(0.44, 0.44, 3.4, 9).rotateZ(Math.PI / 2), 0.6, 0.4, 0.7)]);
  return out;
};
export const menhir = (seed) => {
  const lean = dice(seed)() - 0.5;
  const g = new THREE.BoxGeometry(1.3, 3, 0.55, 2, 4, 1).toNonIndexed();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const wear = Math.sin(x * 7 + seed) * Math.cos(y * 3.1 + seed * 2);
    p.setXYZ(i, x * (1 - 0.13 * (y + 1.5)) + 0.07 * wear, y + 0.08 * wear + (y > 1.4 ? x * 0.3 * lean : 0), z * (1 + 0.15 * wear));
  }
  g.computeVertexNormals();
  g.setIndex([...Array(p.count).keys()]);
  return [['stone', at(g, 0, 1.3, 0)]];
};

// Somebody in a cloak: the one who came down, and all who did so before.
export function cloak(skin = 'cloak') {
  const fold = new THREE.LatheGeometry([[0.44, 0], [0.4, 0.12], [0.33, 0.5], [0.26, 0.86], [0.24, 1.02], [0.14, 1.12], [0, 1.14]].map(([x, y]) => new THREE.Vector2(x, y)), 22);
  const p = fold.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const turn = Math.atan2(p.getZ(i), p.getX(i));
    const much = 1 + 0.1 * Math.sin(turn * 7) * (1.1 - p.getY(i));
    p.setXYZ(i, p.getX(i) * much, p.getY(i), p.getZ(i) * much * 0.86);
  }
  fold.computeVertexNormals();
  // The hood is open in front, and there is nothing in it but the dark.
  const hood = new THREE.SphereGeometry(0.235, 18, 12).scale(0.92, 1.12, 1.05);
  const tip = new THREE.ConeGeometry(0.13, 0.32, 10).rotateX(-1.9).translate(0, 0.12, -0.24);
  const face = new THREE.SphereGeometry(0.17, 14, 10).scale(0.9, 1.15, 0.5).translate(0, -0.02, 0.19);
  const clasp = new THREE.TorusGeometry(0.05, 0.018, 6, 12).translate(0, -0.24, 0.235);
  return [[skin, fold], ...[[skin, hood], [skin, tip], ['dark', face], [skin === 'cloak' ? 'glow' : skin, clasp]].map(([s, g]) => [s, at(g, 0, 1.24, 0)])];
}
export const blade = () => [['steel', new THREE.BoxGeometry(0.07, 0.95, 0.02).translate(0, 0.62, 0)], ['steel', new THREE.ConeGeometry(0.05, 0.14, 4).rotateY(Math.PI / 4).scale(1, 1, 0.3).translate(0, 1.16, 0)], ['beam', new THREE.BoxGeometry(0.34, 0.05, 0.07).translate(0, 0.14, 0)], ['beam', new THREE.BoxGeometry(0.05, 0.2, 0.05)], ['glow', new THREE.SphereGeometry(0.045, 8, 6).translate(0, -0.12, 0)]];

// The castle, wall by wall.
export function castle() {
  const parts = plan.map(({ skin, from, to }) => [skin, slab(from, to)]);
  for (const [x, z, r, low, high, roof] of ROUND) {
    parts.push(['stone', at(drum(r, r, high - low, 18), x, (low + high) / 2, z)], ['stone', at(drum(r, r + 0.35, 0.8, 18), x, high + 0.4, z)], ['red', at(drum(r + 0.6, 0.03, roof, 18), x, high + 0.8 + roof / 2, z)]);
    for (let i = 0; i < 4; i++) parts.push(['dark', box(0, high - 2.2, r, 0.4, 1, 0.1).rotateY((i * TAU) / 4 + 0.4).translate(x, 0, z)]);
  }
  return parts;
}
