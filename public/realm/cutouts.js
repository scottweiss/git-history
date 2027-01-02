// What is cut out of paper in the realm: trees, grass, fire and all the people, drawn
// with the same hands as on the map and stood up. They always turn to whoever looks.

import * as THREE from 'three';
import { sword, targe } from '../camps.js';
import { BLADES, bend, fire, pace, sight, soft, stick } from '../figures.js';
import { dice } from '../noise.js';
import { TAU } from '../numbers.js';
import { Eye, lash, moonlit, tinted } from '../pen.js';
import { man } from '../people.js';
import { shape } from '../standing.js';
import { tree } from '../woods.js';
import { shared } from './ink.js';

const SIZE = 4096;
export const UNIT = 0.2148; // map units to a unit of a person, who is 6.75 of them high

// One large picture with many small ones on it. Each is drawn when it is first needed.
export class Album {
  cells = new Map();
  x = 0;
  y = 0;
  row = 0;

  constructor(renderer) {
    this.renderer = renderer;
    this.canvas = new OffscreenCanvas(8, 8);
    const blank = new OffscreenCanvas(SIZE, SIZE);
    blank.getContext('2d').clearRect(0, 0, 1, 1);
    this.texture = new THREE.CanvasTexture(blank);
    this.texture.anisotropy = 4;
    this.texture.onUpdate = null;
  }

  // Where on the page a picture is: left, low, width and height, from 0 to 1. `draw` gets
  // a pen whose 0, 0 is at the foot of it, in the middle.
  cell(key, [wide, high, foot = 0.06], scale, draw) {
    const known = this.cells.get(key);
    if (known) return known;
    const [w, h] = [Math.ceil(wide * scale), Math.ceil(high * scale)];
    const gap = 6;
    if (this.x + w + gap > SIZE) [this.x, this.y, this.row] = [0, this.y + this.row + gap, 0];
    // A full page is begun again at the top, over what was drawn there the longest ago.
    if (this.y + h + gap > SIZE) [this.x, this.y, this.row] = [0, 0, 0];
    const [left, top] = [this.x, this.y];
    for (const [k, c] of this.cells) if (c.left < left + w && c.left + c.w > left && c.top < top + h && c.top + c.h > top) this.cells.delete(k);
    Object.assign(this.canvas, { width: w, height: h });
    // Drawn without the card, which would only have to hand it back.
    const ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.setTransform(scale, 0, 0, scale, w / 2, h * (1 - foot));
    draw(ctx, scale);
    const image = new THREE.CanvasTexture(this.canvas);
    image.generateMipmaps = false;
    this.texture.mipmapsAutoUpdate = false;
    this.renderer.copyTextureToTexture(image, this.texture, null, new THREE.Vector2(this.x, SIZE - this.y - h));
    image.dispose();
    this.fresh = true;
    const cell = { left, top, w, h, at: [this.x / SIZE, 1 - (this.y + h) / SIZE, w / SIZE, h / SIZE], wide, high, foot };
    this.x += w + gap;
    this.row = Math.max(this.row, h);
    this.cells.set(key, cell);
    return cell;
  }
  // What is seen from afar comes from smaller copies, which are made once for all that is new.
  settle() {
    if (!this.fresh) return;
    this.fresh = false;
    const dot = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    dot.needsUpdate = true;
    this.texture.mipmapsAutoUpdate = true;
    this.renderer.copyTextureToTexture(dot, this.texture, null, new THREE.Vector2(SIZE - 1, 0));
    dot.dispose();
  }
  dispose() {
    this.texture.dispose();
  }
}

// Turns what is flat around its foot. While shadows are cast it is the sun that looks.
const TURN = `
  vec3 foot = instanceMatrix[3].xyz;
  vec2 to = facing.xz;
  vec3 aside = vec3(to.y, 0.0, -to.x);
  transformed = foot + aside * position.x * instanceMatrix[0][0] + vec3(0.0, 1.0, 0.0) * position.y * instanceMatrix[1][1];
  vCut = cut.xy + vec2(flip > 0.5 ? 1.0 - uv.x : uv.x, uv.y) * cut.zw;`;

// Many of them that are on one page, drawn at once.
export class Crowd {
  many = 0;

  constructor(album, most, sun, { shadows = true } = {}) {
    Object.assign(this, { album, most });
    const plane = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    this.cut = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
    this.flip = new THREE.InstancedBufferAttribute(new Float32Array(most), 1);
    plane.setAttribute('cut', this.cut);
    plane.setAttribute('flip', this.flip);
    this.facing = { value: new THREE.Vector3(0, 0, 1) };
    const light = { value: new THREE.Vector3(sun.x, 0, sun.z).normalize() };
    const patch = (facing) => (shader) => {
      Object.assign(shader.uniforms, { facing, moon: shared.moon });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 cut; attribute float flip; uniform vec3 facing; varying vec2 vCut;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${TURN}`)
        .replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);\ngl_Position = projectionMatrix * mvPosition;')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vCut; uniform float moon;')
        .replace('#include <map_fragment>', 'vec4 seen = texture2D(map, vCut); if (seen.a < 0.5) discard; diffuseColor = vec4(seen.rgb / seen.a, 1.0);')
        .replace('#include <opaque_fragment>', `
          float lit = clamp(dot(outgoingLight, vec3(0.333)) / max(0.02, dot(diffuseColor.rgb, vec3(0.333))), 0.0, 1.0);
          outgoingLight = diffuseColor.rgb * mix(moon > 0.5 ? 0.6 : 0.5, 1.0, smoothstep(0.05, 0.75, lit));
          #include <opaque_fragment>`);
    };
    this.material = new THREE.MeshLambertMaterial({ map: album.texture, side: THREE.DoubleSide });
    this.material.onBeforeCompile = patch(this.facing);
    this.mesh = new THREE.InstancedMesh(plane, this.material, most);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadows;
    if (shadows) {
      this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ map: album.texture, side: THREE.DoubleSide });
      this.mesh.customDepthMaterial.onBeforeCompile = patch(light);
    }
    this.mesh.count = 0;
  }

  clear() {
    this.many = 0;
  }
  // `size` is how many map units a unit of its picture is.
  add(cell, [x, y, z], size, flip = false) {
    if (this.many >= this.most) return;
    const i = this.many++;
    const { array } = this.mesh.instanceMatrix;
    array.fill(0, i * 16, i * 16 + 16);
    const [wide, high] = [cell.wide * size, cell.high * size];
    [array[i * 16], array[i * 16 + 5], array[i * 16 + 10], array[i * 16 + 15]] = [wide, high, 1, 1];
    [array[i * 16 + 12], array[i * 16 + 13], array[i * 16 + 14]] = [x, y - cell.foot * high, z];
    this.cut.array.set(cell.at, i * 4);
    this.flip.array[i] = Number(flip);
  }
  done() {
    this.album.settle();
    this.mesh.count = this.many;
    for (const a of [this.mesh.instanceMatrix, this.cut, this.flip]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.many * a.itemSize);
      a.needsUpdate = true;
    }
  }
  look(way) {
    this.facing.value.set(-way.x, 0, -way.z).normalize();
  }
  dispose() {
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.mesh.customDepthMaterial?.dispose();
  }
}

// ---- What grows ----

const KINDS = 4; // of trees of each breed
const LEAVES = [2, 2, 2, 7, 4]; // the color of each, as one of those of the houses
export function growing(album, f, pal) {
  const which = f.seed % KINDS;
  const [half, up] = shape(f);
  // All of a kind are one drawing in different sizes.
  const model = { type: 'tree', x: 0, y: 0, w: 15.5, kb: 30, seed: 977 * (which + 1) + f.breed * 31, breed: f.breed, cut: true };
  const [mine, high] = shape(model);
  // Leaves have a little color, as one is so close to them.
  const green = { ...pal, land: tinted(pal.houses[LEAVES[f.breed]], pal.land, moonlit(pal) ? 0.2 : 0.32) };
  const cell = album.cell(`tree ${f.breed} ${which}`, [mine * 3.6, high * 1.4, 0.05], 760 / (high * 1.4), (ctx, k) => tree(ctx, model, green, new Eye(k, 1.1)));
  return [cell, up / high, half];
}

export function grass(album, which, pal) {
  return album.cell(`grass ${which}`, [3.2, 2], 110, (ctx, k) => {
    const roll = dice(which + 5);
    const eye = new Eye(k, 1);
    ctx.strokeStyle = pal.ink;
    const blades = tinted(which % 3 ? pal.houses[2] : pal.houses[7], pal.land, 0.5);
    ctx.fillStyle = blades;
    for (let i = 0; i < 9 + (which % 3) * 4; i++) {
      const [x, lean, high] = [(roll() - 0.5) * 1.7, (roll() - 0.5) * 1.1, 0.5 + roll() * 1.15];
      ctx.beginPath();
      lash(ctx, x, 0.04, x + lean, -high, 0.07, lean * 0.3);
      ctx.fill();
      ctx.lineWidth = 0.9 * eye.px;
      ctx.stroke();
      // Some have an ear, and some a flower.
      if (which % 4 !== 1 || i % 3) continue;
      ctx.fillStyle = tinted(pal.houses[which % 8], pal.land, 0.85);
      ctx.beginPath();
      ctx.ellipse(x + lean, -high, 0.11, 0.11, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = blades;
    }
  });
}
export const GRASSES = 9;

// ---- People ----

// Everybody there is: what they wear, and what they hold.
const tool = (name, tall) => (pal) => ({
  hold: (ctx, [x, y], _, eye) => {
    const top = [x + 0.35, y - tall];
    stick(ctx, [x - 0.3, y + 3.2, ...top], 0.22, pal, eye);
    if (!BLADES[name]) return;
    ctx.save();
    ctx.translate(...top);
    ctx.fillStyle = pal.card;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 0.14;
    ctx.beginPath();
    soft(ctx, BLADES[name][0]);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    for (const line of BLADES[name][1]) bend(ctx, line);
    ctx.stroke();
    ctx.restore();
  },
});
export const FOLK = {
  woodcutter: { hat: 'cap', beard: 'soft', sleeves: 'card', own: tool('hammer', 2.6) },
  farmer: { hat: 'bare', hose: 'card', sleeves: 'card', own: tool('fork', 3.4) },
  miner: { hat: 'hood', sleeves: 'soft', own: tool('hammer', 2.4) },
  shepherd: { hat: 'hood', beard: 'grey', own: tool('crook', 4.2) },
  digger: { hat: 'cap', sleeves: 'card', own: tool('bill', 2.2) },
  mason: { hat: 'cap', hose: 'card' },
  burgher: { hat: 'cap', beard: 'grey', coat: 'red', sleeves: 'card' },
  goodwife: { hat: 'hood', coat: 'river', sleeves: 'card' },
  pilgrim: { hat: 'hood', beard: 'grey', coat: 'soft', own: tool('crook', 4.4) },
  child: { hat: 'bare', hose: 'card', size: 0.62 },
  guard: { hat: 'kettle', own: tool('halberd', 5) },
  spear: { hat: 'kettle', own: tool('spear', 5) },
  bill: { hat: 'mail', beard: 'soft', own: tool('bill', 4.6) },
  chronicler: { hat: 'hood', beard: 'grey', coat: 'red', sleeves: 'card', size: 1.04 },
};
const ROOM = [10.5, 13, 0.1];
const DOTS = [30, 13]; // to a unit of a person who is near, and of one who is not
export const NEAR = 11; // how far from one that is

// `look` is undefined for somebody who looks to the right, 'back' or 'us', and `step` goes
// from 0 to 1 as one walks.
export function person(album, kind, { look, step = null, color = '', pal, far = false }) {
  const who = FOLK[kind];
  const frame = step === null ? 'still' : Math.floor((step % 1) * 6);
  return album.cell(`${kind} ${look} ${frame} ${color} ${far}`, ROOM, DOTS[Number(far)], (ctx, k) => {
    const [a, b] = step === null ? [null, null] : [0, 0.5].map((t) => pace((frame / 6 + t) % 1, 1.5, 0.7));
    const pose = a && { hip: [0.05, -2.95 + 0.1 * Math.sin((frame / 6) * 2 * TAU)], tilt: 0.06, feet: [[a[0], a[1]], [b[0], b[1]]], hands: [[-0.5 + b[0] * 0.5, -3.1], [1.5 + a[0] * 0.25, -3.6]] };
    man(ctx, { look, ...who, cloth: color || pal.soft, ...who.own?.(pal) }, pose ?? { hands: [[-1.1, -3.1], [1.6, -3.9]] }, color || pal.soft, pal, sight(k, k));
  });
}

// A champion of one side of a battle, in the middle of whatever it is doing.
const STANCES = {
  guard: { hip: [0, -2.7], tilt: 0.05, feet: [[-1.3, 0.05], [1.4, -0.05]], hands: [[1.5, -4], [2, -3.9]], point: -1.15 },
  step: { hip: [0.3, -2.8], tilt: 0.12, feet: [[-1.9, -0.3], [1.9, 0]], hands: [[1.7, -4.1], [2.1, -3.8]], point: -1 },
  raise: { hip: [-0.5, -2.75], tilt: -0.22, feet: [[-1.5, 0.05], [1.2, -0.05]], hands: [[0.9, -4], [-0.8, -6.6]], point: -2.3 },
  strike: { hip: [1, -2.35], tilt: 0.42, feet: [[-1.9, 0.05], [2.5, -0.05]], hands: [[0.9, -3.3], [3.5, -3.3]], point: 0.25 },
  reel: { hip: [-0.7, -2.5], tilt: -0.45, feet: [[-1.3, 0.05], [1.5, -0.2]], hands: [[-1.8, -4.2], [0.7, -5.4]], point: -0.4 },
  kneel: { hip: [0, -1.55], tilt: 0.3, nod: 0.3, feet: [[-1.7, 0.05], [1.2, -0.05]], hands: [[1.1, -2], [1.7, -2.2]], point: 1.35 },
};
export function champion(album, which, stance, { look, color, pal, far = false }) {
  const { point, ...pose } = STANCES[stance];
  return album.cell(`champion ${which} ${stance} ${look} ${color} ${far}`, [17, 14.5, 0.1], DOTS[Number(far)], (ctx, k) => {
    const eye = sight(k, k);
    man(ctx, {
      hat: which ? 'nasal' : 'helm', beard: which ? 'soft' : undefined, look, plume: true, hose: 'card', elbow: [1, -1], near: false,
      hold: (c, h) => sword(c, h, point, pal, eye), front: (c) => targe(c, pose.hands[0], which, color, pal, eye),
    }, pose, color, pal, eye);
  });
}

export const flame = (album, clock, pal, seed = 0) => {
  const frame = Math.floor(clock * 11 + seed) % 10;
  return album.cell(`flame ${frame}`, [5, 6.5, 0.12], 26, (ctx, k) => {
    // Smoke is too thin to be cut out of paper.
    ctx.rect(-2.5, -2.5, 5, 3.2);
    ctx.clip();
    fire(ctx, 0, 0, 2.1, frame / 11 + 4, pal, sight(k, k));
  });
};
