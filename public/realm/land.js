// The land as one sees it from the ground: the relief with the map itself lying on it,
// the sea, the sky, and everything that stands around.

import * as THREE from 'three';
import { HIGH, WIDE } from '../grid.js';
import { dice, hash } from '../noise.js';
import { TAU, clamp } from '../numbers.js';
import { white } from '../pen.js';
import { crowded, shape } from '../standing.js';
import { GRASSES, growing, grass } from './cutouts.js';
import { hatched, shared, tint } from './ink.js';
import { HOUSES, castle, joined, mill, pyramid, rampart, ruin, sails, tent, banner, well } from './masonry.js';
import { STEP } from './relief.js';

const NEAR = 320; // how wide the land is that is drawn finely
const FINE = 4096;
const FEET = [2048, 30]; // how many dots wide it is around one's feet, and how many to a map unit
const AFAR = 340; // from how far away one sees what stands on it

// ---- The ground ----

// The hands that draw the map draw its bare ground for us.
export class Painter {
  jobs = new Map();
  constructor(surveyor, look) {
    this.surveyor = surveyor;
    this.look = look;
    this.hand = new Worker('/limner.js', { type: 'module' });
    const { port1, port2 } = new MessageChannel();
    this.hand.onmessage = ({ data: { id, picture, trouble } }) => {
      if (trouble) console.error(trouble);
      this.jobs.get(id)?.(picture ?? null);
      this.jobs.delete(id);
    };
    surveyor.postMessage({ hand: { id: 'realm', port: port1 } }, [port1]);
    this.hand.postMessage({ port: port2, look }, [port2]);
  }
  // A part of the map, so many dots wide and high.
  draw([left, top, wide, high], width, height) {
    const k = width / wide;
    const id = this.jobs.size + Math.random();
    const job = { id, heard: 1, k, x: -left * k, y: -top * k, width, height, dpr: 1, fit: 0.75, look: this.look, bare: true, made: [], fires: new Set(), lit: new Set(), flat: true };
    return new Promise((done) => {
      this.jobs.set(id, done);
      this.hand.postMessage(job);
    });
  }
  dispose() {
    this.hand.terminate();
    this.surveyor.postMessage({ leave: 'realm' });
  }
}

const picture = (image) => {
  const t = new THREE.Texture(image);
  t.flipY = false;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
};

// A piece of the ground as a mesh. Where the next piece is coarser, its rim is as well.
function sheet(relief, [left, top, wide, high], step) {
  const [cols, rows] = [Math.round(wide / step) + 1, Math.round(high / step) + 1];
  const [spots, ups] = [new Float32Array(cols * rows * 3), new Float32Array(cols * rows * 3)];
  const coarse = COARSE / step;
  const height = (i, j) => relief.height(left + i * step, top + j * step);
  for (let j = 0, n = 0; j < rows; j++) for (let i = 0; i < cols; i++, n += 3) {
    let y = height(i, j);
    if (coarse > 1) {
      const between = (v, at) => {
        const low = Math.floor(v / coarse) * coarse;
        return v % coarse ? at(low) + (at(low + coarse) - at(low)) * ((v - low) / coarse) : at(v);
      };
      if (i === 0 || i === cols - 1) y = between(j, (v) => height(i, v));
      else if (j === 0 || j === rows - 1) y = between(i, (v) => height(v, j));
    }
    spots.set([left + i * step, y, top + j * step], n);
    ups.set(relief.up(left + i * step, top + j * step, step), n);
  }
  const index = new Uint32Array((cols - 1) * (rows - 1) * 6);
  for (let j = 0, n = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
    const a = j * cols + i;
    index.set([a, a + cols, a + 1, a + 1, a + cols, a + cols + 1], n);
    n += 6;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(spots, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(ups, 3));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}
const COARSE = 5;

export class Floor {
  constructor(scene, relief, painter, pal) {
    Object.assign(this, { scene, relief, painter });
    const snow = { value: tint(white(pal)) };
    const rock = { value: tint(pal.soft) };
    this.uniforms = { afar: { value: null }, hole: { value: new THREE.Vector4(-1, -1, -1, -1) }, snow, rock };
    this.near = { ...this.uniforms, fine: { value: null }, part: { value: new THREE.Vector4(0, 0, 1, 1) }, finest: { value: null }, feet: { value: new THREE.Vector4(0, 0, 1, 0) } };
    const head = 'uniform sampler2D afar, fine, finest; uniform vec4 hole, part, feet; uniform vec3 snow, rock;';
    // Rock shows where it is steep, and there is snow on what is high.
    const wear = `
      float steep = 1.0 - smoothstep(0.55, 0.86, vUp.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(rock, diffuseColor.rgb, 0.72), steep);
      // Strokes run down from the ridges, more of them on the side away from the light.
      float crag = wave(vec2(atan(vUp.z, vUp.x) * 5.0, vSpot.y * 0.22)) * 0.5 + 0.5;
      press = steep * (0.1 + 0.34 * crag * smoothstep(-0.5, 0.6, vUp.x));
      float cold = smoothstep(21.0, 27.0, vSpot.y + wave(vSpot.xz * 0.35) * 2.4) * smoothstep(0.25, 0.55, vUp.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, snow, cold * 0.85);`;
    const sized = `vec2(${WIDE.toFixed(1)}, ${HIGH.toFixed(1)})`;
    this.materials = [
      hatched(new THREE.MeshLambertMaterial(), { head, uniforms: this.uniforms, paint: `if (vSpot.x > hole.x && vSpot.z > hole.y && vSpot.x < hole.z && vSpot.z < hole.w) discard; diffuseColor.rgb = texture2D(afar, vSpot.xz / ${sized}).rgb;${wear}` }),
      hatched(new THREE.MeshLambertMaterial(), { head, uniforms: this.near, paint: `
        diffuseColor.rgb = texture2D(fine, (vSpot.xz - part.xy) / part.zw).rgb;
        vec2 on = (vSpot.xz - feet.xy) / feet.z;
        vec2 rims = min(on, 1.0 - on);
        vec3 closest = texture2D(finest, clamp(on, 0.0, 1.0)).rgb;
        diffuseColor.rgb = mix(diffuseColor.rgb, closest, smoothstep(0.0, 0.1, min(rims.x, rims.y)) * feet.w);${wear}` }),
    ];
    this.whole = new THREE.Mesh(sheet(relief, [0, 0, WIDE, HIGH], COARSE), this.materials[0]);
    this.whole.receiveShadow = true;
    scene.add(this.whole);
  }

  // The whole map, which is there before anybody lands on it.
  async spread() {
    const image = await this.painter.draw([0, 0, WIDE, HIGH], 4096, 2560);
    if (image) this.uniforms.afar.value = this.near.afar.value = picture(image);
  }

  // What is right around one's feet is drawn as closely as the map can be seen.
  async tread(x, z) {
    if (this.treads || (this.trod && Math.hypot(this.trod[0] - x, this.trod[1] - z) < 9)) return;
    this.treads = true;
    const [size, much] = FEET;
    const wide = size / much;
    const part = [x - wide / 2, z - wide / 2, wide, wide];
    const image = await this.painter.draw(part, size, size);
    this.treads = false;
    if (this.over || !image) return;
    this.trod = [x, z];
    this.near.finest.value?.dispose();
    this.near.finest.value = picture(image);
    this.near.feet.value.set(part[0], part[1], wide, 1);
  }

  // Draws the land around a spot finely, once one has gone far enough.
  async follow(x, z) {
    if (this.middle) this.tread(x, z);
    if (this.busy || (this.middle && Math.hypot(this.middle[0] - x, this.middle[1] - z) < 70)) return;
    this.busy = true;
    const corner = (v, most) => clamp(Math.round((v - NEAR / 2) / COARSE) * COARSE, 0, most - NEAR);
    const part = [corner(x, WIDE), corner(z, HIGH), NEAR, NEAR];
    const image = await this.painter.draw(part, FINE, FINE);
    this.busy = false;
    if (this.over || !image) return;
    this.middle = [x, z];
    const geometry = sheet(this.relief, part, STEP);
    this.near.fine.value?.dispose();
    this.near.fine.value = picture(image);
    this.near.part.value.set(...part);
    this.uniforms.hole.value.set(part[0], part[1], part[0] + NEAR, part[1] + NEAR);
    if (!this.close) {
      this.close = new THREE.Mesh(geometry, this.materials[1]);
      this.close.receiveShadow = true;
      this.scene.add(this.close);
    } else {
      this.close.geometry.dispose();
      this.close.geometry = geometry;
    }
  }
  dispose() {
    this.over = true;
    for (const m of [this.whole, this.close]) m?.geometry.dispose();
    for (const m of this.materials) m.dispose();
    this.uniforms.afar.value?.dispose();
    this.near.fine.value?.dispose();
    this.near.finest.value?.dispose();
  }
}

// The sea has the waves of the map on it, and some that move.
// There is none below the castle, as the cellar is deeper than the sea.
export function sea(ground, pal, castle) {
  const material = hatched(new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.93 }), {
    flat: 0.7, much: 0, uniforms: { afar: ground.uniforms.afar, clock: shared.clock, castle: { value: new THREE.Vector2(castle.x, castle.z) } }, head: 'uniform sampler2D afar; uniform float clock; uniform vec2 castle;',
    paint: `
      vec2 off = abs(vSpot.xz - castle - vec2(0.0, -17.0));
      if (off.x < 20.0 && off.y < 20.0) discard;
      vec2 on = vSpot.xz / vec2(${WIDE.toFixed(1)}, ${HIGH.toFixed(1)});
      vec3 deep = vec3(${[0, 1, 2].map((i) => (tint(`rgb(${pal.sea})`).toArray()[i] * 0.55 + tint(pal.sheet).toArray()[i] * 0.45).toFixed(3))});
      diffuseColor.rgb = on.x > 0.0 && on.y > 0.0 && on.x < 1.0 && on.y < 1.0 ? mix(texture2D(afar, on).rgb, deep, 0.35) : deep;
      float away = length(vSpot.xz - cameraPosition.xz);
      vec2 w = vSpot.xz + vec2(sin(vSpot.z * 0.7 + clock * 0.6), 0.0);
      float crest = abs(fract(w.y * 0.35 + 0.22 * sin(w.x * 0.8 + clock * 0.5) + clock * 0.05) - 0.5);
      float some = step(0.35, wave(vec2(w.x * 0.35, floor(w.y * 0.35) * 3.7)));
      diffuseColor.rgb = mix(diffuseColor.rgb, ink, (1.0 - smoothstep(0.02, 0.05 + away * 0.0006, crest)) * some * 0.55 * (1.0 - smoothstep(30.0, 190.0, away)));`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(7000, 7000).rotateX(-Math.PI / 2).translate(WIDE / 2, 0, HIGH / 2), material);
  mesh.receiveShadow = true;
  return mesh;
}

// ---- The sky ----

// Somewhere in it is the Eye. `open` is how far, and `at` where it looks.
export function sky(pal, sun) {
  const c = (name) => ({ value: tint(pal[name]) });
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { ink: shared.ink, moon: shared.moon, clock: shared.clock, sheet: c('sheet'), card: c('card'), water: c('water'), red: c('red'), sun: { value: sun.clone().normalize() }, open: { value: 0 }, at: { value: new THREE.Vector2() }, near: { value: 0 } },
    vertexShader: 'varying vec3 way; void main() { way = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `
      varying vec3 way; uniform vec3 ink, sheet, card, water, red, sun; uniform float moon, clock, open, near; uniform vec2 at;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
      float cloud(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.0) * 0.28 + noise(p * 4.3 + 3.0) * 0.17; }
      float line(float v, float wide) { float d = fwidth(v) * wide; return 1.0 - smoothstep(0.0, d, abs(v)); }
      void main() {
        vec3 d = normalize(way);
        float up = max(d.y, 0.0);
        vec3 c = mix(sheet, mix(sheet, moon > 0.5 ? water : card, moon > 0.5 ? 0.14 : 0.55), smoothstep(0.0, 0.5, up));
        vec2 flat_ = d.xz / (up + 0.16);
        if (moon > 0.5) {
          vec2 cell = floor(flat_ * 26.0);
          vec2 in_ = fract(flat_ * 26.0) - vec2(hash(cell), hash(cell + 9.0)) * 0.7 - 0.15;
          float star = step(0.86, hash(cell + 3.0)) * (1.0 - smoothstep(0.0, 0.11, length(in_)));
          c = mix(c, ink, star * smoothstep(0.03, 0.2, d.y) * (0.6 + 0.4 * sin(clock * 2.0 + hash(cell) * 40.0)));
        }
        float here = dot(d, sun);
        float disc = smoothstep(0.9982, 0.9986, here);
        float ring = line(here - 0.9984, 1.8) + line(here - 0.9966, 1.2) * 0.6;
        float turn = atan(dot(d - sun * here, normalize(cross(sun, vec3(0, 1, 0)))), dot(d - sun * here, normalize(cross(sun, normalize(cross(sun, vec3(0, 1, 0)))))));
        float ray = moon > 0.5 ? 0.0 : (1.0 - smoothstep(0.1, 0.2, abs(fract(turn * 3.8197) - 0.5))) * step(here, 0.9956) * smoothstep(0.988, 0.9885 + 0.004 * step(0.5, fract(turn * 1.90985)), here);
        c = mix(c, moon > 0.5 ? ink : card, disc);
        c = mix(c, ink, clamp(ring + ray, 0.0, 1.0) * 0.7);

        // The Eye lies in the north, high above the castle's tower.
        vec3 e = normalize(vec3(0.0, 0.62, -1.0)), side = vec3(1, 0, 0), top = normalize(cross(side, e));
        float ahead = dot(d, e);
        vec2 q = vec2(dot(d, side), dot(d, top)) / max(ahead, 0.01) / mix(0.5, 0.95, near);
        float lid = (1.0 - q.x * q.x) * 0.5;
        float gap = lid * open;
        float in_ = step(0.0, ahead) * step(abs(q.x), 1.0);
        float seen = in_ * smoothstep(0.0, 0.012, gap - abs(q.y));
        float drift = clock * 0.006;
        float fog = cloud(flat_ * 1.3 + drift) * smoothstep(0.02, 0.25, d.y);
        // Clouds part around it.
        float clear_ = step(0.0, ahead) * smoothstep(0.0, 0.3, open) * (1.0 - smoothstep(0.55, 1.25, length(q * vec2(1.0, 1.5))));
        fog *= 1.0 - 0.8 * clear_;
        vec3 body = moon > 0.5 ? mix(sheet, ink, 0.16) : mix(card, sheet, 0.25);
        c = mix(c, body, smoothstep(0.5, 0.56, fog));
        float shade_ = smoothstep(0.55, 0.75, fog) * step(0.5, fract((flat_.x + flat_.y * 0.6) * 22.0)) * 0.16;
        c = mix(c, ink, (line(fog - 0.53, 1.5) * 0.6 + line(fog - 0.63, 1.0) * 0.3 + shade_) * smoothstep(0.03, 0.14, d.y));

        vec2 o = q - at * vec2(0.34, 0.14);
        float r = length(o), a = atan(o.y, o.x);
        vec3 white_ = moon > 0.5 ? mix(sheet, ink, 0.3) : card;
        float vein = smoothstep(0.52, 1.0, abs(q.x)) * step(0.62, noise(vec2(q.x * 9.0, q.y * 30.0)));
        vec3 eye = mix(white_, red, vein * 0.35);
        float fiber = noise(vec2(a * 16.0, r * 5.0));
        vec3 iris = mix(water, ink, 0.25 + 0.5 * fiber);
        eye = mix(eye, iris, 1.0 - smoothstep(0.40, 0.41, r));
        eye = mix(eye, moon > 0.5 ? card : ink, 1.0 - smoothstep(0.155, 0.165, r + 0.008 * sin(clock * 1.3)));
        eye = mix(eye, ink, line(r - 0.405, 2.5) + line(r - 0.33, 1.0) * 0.5);
        eye = mix(eye, white_, 1.0 - smoothstep(0.03, 0.045, length(o - vec2(-0.1, 0.1))));
        eye *= 1.0 - 0.3 * smoothstep(0.0, 0.14, abs(q.y) - gap + 0.14);
        c = mix(c, eye, seen);
        // Its rims and lashes.
        float rim = in_ * max(line(abs(q.y) - gap, 3.0), line(q.y - gap - 0.055 * open - 0.02, 1.4) * 0.7) * smoothstep(0.02, 0.2, open);
        float lash = in_ * step(abs(q.x), 0.94) * step(gap, q.y) * step(q.y, gap + 0.11 * lid * 2.0) * (1.0 - smoothstep(0.12, 0.22, abs(fract((q.x + (q.y - gap) * q.x) * 15.0) - 0.5))) * smoothstep(0.1, 0.5, open);
        c = mix(c, ink, clamp(rim + lash, 0.0, 1.0) * 0.85);
        c = mix(c, sheet, 1.0 - smoothstep(-0.02, 0.06, d.y));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

// ---- What stands on it ----

// Where the houses of a town are, or of a hamlet, and its wall if it has one.
export function settle(place, kind) {
  const roll = dice(place.path);
  const out = [];
  const add = (x, y, turn, which) => {
    const { wide, deep, high } = HOUSES[which];
    out.push({ kind: which, x: place.x + x, y: place.y + y, turn, wide, deep, high, path: place.path });
  };
  // Every house looks at the middle.
  const facing = (a) => -a - Math.PI / 2;
  if (kind === 'hamlet') {
    const many = 3 + Math.floor(roll() * 2);
    const from = roll() * TAU;
    for (let i = 0; i < many; i++) {
      const [a, far] = [from + ((i + 0.25 * roll()) / (many + 0.6)) * TAU, 5 + roll() * 1.2];
      add(Math.cos(a) * far, Math.sin(a) * far, facing(a), [0, 1, 1, 3][Math.floor(roll() * 4)]);
    }
    return { houses: out, walls: [] };
  }
  const rings = place.size > 2.6 ? [1.65, 3.05] : [2.1];
  for (const [n, ring] of rings.entries()) {
    const far = ring * place.size + 1.2;
    const many = Math.floor((far * TAU) / 5.6);
    const from = roll();
    for (let i = 0; i < many; i++) {
      const a = ((i + from) / many) * TAU;
      // Streets lead to the middle from all four sides.
      if (Math.min(...[0, 1, 2, 3, 4].map((q) => Math.abs(a - (q * TAU) / 4))) * far < 2.7) continue;
      add(Math.cos(a) * far, Math.sin(a) * far, facing(a), !n && i === 2 ? 4 : [0, 2, 2, 3, 1][Math.floor(roll() * 5)]);
    }
  }
  const walls = [];
  if (place.size > 3.3) {
    const [far, many] = [3.9 * place.size + 2.6, 20];
    for (let i = 0; i < many; i++) {
      const a = ((i + 0.5) / many) * TAU;
      if (Math.min(...[0, 1, 2, 3, 4].map((q) => Math.abs(a - (q * TAU) / 4))) * far < 3) continue;
      const long = 2 * far * Math.tan(Math.PI / many) + 0.3;
      walls.push({ x: place.x + Math.cos(a) * far, y: place.y + Math.sin(a) * far, turn: -a + Math.PI / 2, wide: long, deep: 0.8, high: 2.8, far });
    }
  }
  return { houses: out, walls };
}

// What of the map stands where one walks, made once for a land.
export function stands(world, roads) {
  const hidden = crowded(world, roads);
  const homes = [...world.towns.map((t) => [t, 'town', 3.9 * t.size + 3.4]), ...world.hamlets.map((h) => [h, 'hamlet', 7.6])];
  const all = homes.map(([place, kind]) => settle(place, kind));
  const { x, y } = world.capital;
  const free = (f) => !hidden.has(f) && !(Math.abs(f.x - x) < 24 && f.y > y - 38 && f.y < y + 19) && homes.every(([h, , far]) => Math.abs(h.x - f.x) > far || Math.abs(h.y - f.y) > far || Math.hypot(h.x - f.x, h.y - f.y) > far);
  const trees = world.features.filter((f) => f.type === 'tree' && free(f));
  return {
    trees, houses: all.flatMap((t) => t.houses), walls: all.flatMap((t) => t.walls),
    trunks: trees.map((f) => ({ x: f.x, y: f.y, r: clamp(shape(f)[0] * 0.09, 0.22, 0.6) })),
  };
}

// Many of one shape. Only those around whoever looks are drawn.
export class Lot {
  constructor(scene, skins, parts, list, { dress = (s) => s, far = AFAR, lift = 0 } = {}) {
    const { geometry, skins: names } = joined(parts);
    Object.assign(this, { list, far, lift });
    this.mesh = new THREE.InstancedMesh(geometry, names.map((n) => skins.get(dress(n))), Math.max(1, list.length));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.scene = scene;
    scene.add(this.mesh);
  }
  show(x, z) {
    const [at, spin, one] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
    const m = new THREE.Matrix4();
    let many = 0;
    for (const o of this.list) {
      if (Math.abs(o.x - x) > this.far || Math.abs(o.y - z) > this.far) continue;
      const s = o.size ?? 1;
      this.mesh.setMatrixAt(many++, m.compose(at.set(o.x, o.h + this.lift, o.y), spin.setFromAxisAngle(UP, o.turn ?? 0), one.set(s, s, s)));
    }
    this.mesh.count = many;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
const UP = new THREE.Vector3(0, 1, 0);

// All of that around the one who walks, renewed as they go.
export class Country {
  constructor(scene, { world, relief, skins, stood, crowd, album, pal, lit, camps }) {
    Object.assign(this, { scene, relief, stood, crowd, album, pal, world });
    const on = (o) => ({ ...o, h: relief.height(o.x, o.y) });
    this.lots = [];
    const lot = (...about) => this.lots.push(new Lot(scene, skins, ...about));
    for (const [which, { make }] of HOUSES.entries()) {
      for (const warm of [false, true]) {
        const list = stood.houses.filter((h) => h.kind === which && lit.has(h.path) === warm).map(on);
        if (list.length) lot(make(), list, { dress: (s) => (s === 'pane' && warm ? 'glow' : s) });
      }
    }
    const walls = Map.groupBy(stood.walls, (w) => w.wide.toFixed(1));
    for (const [, list] of walls) lot(rampart(list[0].wide), list.map(on));
    lot(well(), world.towns.map(({ x, y }) => on({ x, y })));
    const some = (type) => world.features.filter((f) => f.type === type);
    for (const f of some('pyramid')) lot(pyramid(f.w * 0.62, f.w * 0.5), [on({ x: f.x, y: f.y })]);
    for (const f of some('ruin')) lot(ruin(f.seed ?? hash(`${f.x}`)), [on({ x: f.x, y: f.y })]);
    const mills = some('mill').map((f) => on({ x: f.x, y: f.y, turn: (f.seed % 7) * 0.2 - 0.6 }));
    if (mills.length) {
      lot(mill(), mills);
      const { geometry, skins: names } = joined(sails());
      this.sails = mills.map((m) => {
        const mesh = new THREE.Mesh(geometry, names.map((n) => skins.get(n)));
        mesh.position.set(m.x + Math.sin(m.turn) * 2.9, m.h + 6.3, m.y + Math.cos(m.turn) * 2.9);
        mesh.rotation.y = m.turn;
        mesh.castShadow = true;
        scene.add(mesh);
        return mesh;
      });
    }
    // Tents and banners of everybody who camps here, in the color of their house.
    for (const [color, list] of Map.groupBy(camps, (c) => c.color)) {
      const dress = (s) => (s === 'cloth' ? color : s);
      lot(tent(), list.flatMap((c) => c.tents).map(on), { dress });
      lot(banner(), list.map((c) => on({ x: c.x, y: c.y, turn: 0.3 })), { dress });
    }
    const keep = joined(castle());
    this.keep = new THREE.Mesh(keep.geometry, keep.skins.map((n) => skins.get(n)));
    this.keep.position.set(world.capital.x, relief.ground + 0.05, world.capital.y);
    this.keep.castShadow = this.keep.receiveShadow = true;
    scene.add(this.keep);
    this.trees = stood.trees.map((f) => {
      const [cell, size] = growing(album, f, pal);
      return { cell, size, at: [f.x, relief.height(f.x, f.y) - 0.1, f.y], far: 0 };
    });
  }

  show(x, z) {
    if (this.at && Math.hypot(this.at[0] - x, this.at[1] - z) < 5) return;
    const first = !this.at;
    this.at = [x, z];
    if (first || Math.hypot(this.lotted[0] - x, this.lotted[1] - z) > 40) {
      this.lotted = [x, z];
      for (const l of this.lots) l.show(x, z);
    }
    this.crowd.clear();
    this.sow(x, z);
    // The nearest first, so that nothing is painted that they hide.
    for (const t of this.trees) t.far = Math.hypot(t.at[0] - x, t.at[2] - z);
    for (const t of this.trees.filter((t) => t.far < AFAR).sort((a, b) => a.far - b.far)) this.crowd.add(t.cell, t.at, t.size, t.at[0] % 2 > 1);
    this.crowd.done();
  }

  // Grass around one's feet, always the same on the same spot.
  sow(x, z) {
    const [every, far] = [2.1, 44];
    const { world } = this;
    for (let j = Math.floor((z - far) / every); j <= (z + far) / every; j++) {
      for (let i = Math.floor((x - far) / every); i <= (x + far) / every; i++) {
        const roll = dice(i * 7919 + j * 104729);
        if (roll() > 0.62) continue;
        const [a, b] = [(i + roll()) * every, (j + roll()) * every];
        if (Math.hypot(a - x, b - z) > far) continue;
        const h = this.relief.height(a, b);
        if (h < 0.5 || h > 19 || this.relief.up(a, b)[1] < 0.8) continue;
        const { x: cx, y: cz } = world.capital;
        if (Math.abs(a - cx) < 21 && b > cz - 34 && b < cz + 17) continue;
        this.crowd.add(grass(this.album, Math.floor(roll() * GRASSES), this.pal), [a, h - 0.03, b], 0.3 + 0.25 * roll(), roll() > 0.5);
      }
    }
  }

  turn(dt) {
    for (const s of this.sails ?? []) s.rotation.z -= dt * 0.7;
  }
  dispose() {
    for (const l of this.lots) l.dispose();
    this.keep.geometry.dispose();
    this.sails?.[0]?.geometry.dispose();
  }
}
