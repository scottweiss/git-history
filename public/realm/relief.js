// How high the land is for one who walks on it. The map only knows how far the sea is.
// Here mountains rise, dunes roll, and there is level ground to build on.

import { HIGH, WIDE, level } from '../grid.js';
import { hash, noise } from '../noise.js';
import { clamp, ease, mix } from '../numbers.js';
import { shape } from '../standing.js';
import { PIT } from './keep.js';

export const STEP = 1.25; // map units from one point to the next
export const ACROSS = WIDE / STEP + 1;
export const DOWN = HIGH / STEP + 1;
const BED = -5; // how deep the sea is

// How much of its height a mountain has so far from its middle, from 0 to 1.
const slope = (d) => (d >= 1 ? 0 : (1 - d) ** 1.35);

export class Relief {
  constructor(world) {
    const rough = noise(hash(`${world.name} on foot`));
    const at = (this.at = new Float32Array(ACROSS * DOWN));
    for (let j = 0, i = 0; j < DOWN; j++) {
      for (let c = 0; c < ACROSS; c++, i++) {
        const [x, y] = [c * STEP, j * STEP];
        const h = level(world, x, y);
        // A beach, and then gentle country that is a little higher inland.
        at[i] = h <= 0 ? Math.max(BED, h * 0.5) : 1.3 * (1 - Math.exp(-h / 5)) + 0.05 * h + clamp(h / 25) * 1.5 * rough(x / 46, y / 46, 2);
      }
    }
    for (const f of world.features) if (f.type === 'hill' || f.type === 'dune') this.mound(f, rough);
    for (const f of world.features) if (f.type === 'peak') this.mountain(f, rough);
    // Houses need level ground.
    for (const t of world.towns) this.flatten(t.x, t.y, 3.9 * t.size + 3, 9);
    for (const h of world.hamlets) this.flatten(h.x, h.y, 6.5, 5);
    for (const f of world.features) if (f.type === 'pyramid' || f.type === 'mill' || f.type === 'ruin') this.flatten(f.x, f.y, f.w * 0.5, 4);
    this.site(world.capital);
  }

  // Goes through all points within so far of a place.
  around(x, y, far, visit) {
    const [a, b] = [Math.max(0, Math.ceil((x - far) / STEP)), Math.min(ACROSS - 1, Math.floor((x + far) / STEP))];
    for (let j = Math.max(0, Math.ceil((y - far) / STEP)); j <= Math.min(DOWN - 1, Math.floor((y + far) / STEP)); j++) {
      for (let c = a; c <= b; c++) visit(j * ACROSS + c, c * STEP - x, j * STEP - y);
    }
  }

  mound(f, rough) {
    const [half, up] = shape(f);
    const [wide, high] = f.type === 'dune' ? [half * 1.5, up * 0.5] : [half * 1.25, up * 0.75];
    this.around(f.x, f.y, wide, (i, dx, dy) => {
      const d = Math.hypot(dx, dy) / (wide * (1 + 0.16 * rough(f.x + dx / 4, f.y + dy / 4)));
      if (this.at[i] > 0) this.at[i] += high * ease(1 - d);
    });
  }

  mountain(f, rough) {
    const [far, high] = [f.w * 0.62, f.h * 0.78];
    const foot = Math.max(0, this.height(f.x, f.y));
    this.around(f.x, f.y, far * 1.2, (i, dx, dy) => {
      // Ridges run down from the top, and no two sides are alike.
      const turn = Math.atan2(dy, dx);
      const ridge = Math.abs(Math.sin(turn * 2.5 + (f.seed % 7) + rough(dx / 9 + f.x, dy / 9 + f.y)));
      const d = Math.hypot(dx, dy) / (far * (0.84 + 0.3 * ridge));
      const crag = 1 + 0.13 * rough((f.x + dx) / 5, (f.y + dy) / 5, 2) * clamp(d * 4);
      if (this.at[i] > -1) this.at[i] = Math.max(this.at[i], foot + high * slope(d) * crag);
    });
  }

  flatten(x, y, flat, soft) {
    const h = Math.max(0.9, this.height(x, y));
    // Below a mountain there is a valley, and not a wall.
    const tall = Math.max(...Array.from({ length: 12 }, (_, i) => this.height(x + Math.cos(i * 0.52) * (flat + 12), y + Math.sin(i * 0.52) * (flat + 12))));
    soft = clamp(1.3 * (tall - h), soft, 42);
    this.around(x, y, flat + soft, (i, dx, dy) => {
      const d = Math.hypot(dx, dy);
      // Nothing is filled up that lies in the sea.
      if (this.at[i] > 0 || d < flat * 0.8) this.at[i] = mix(h, this.at[i], ease((d - flat) / soft));
    });
  }

  // Under the castle there is a pit, as it has a cellar. Its own floors lie over that.
  site({ x, y }) {
    const flat = Math.max(1.6, this.height(x, y + 12));
    this.ground = flat;
    const [left, back, right, front] = PIT;
    this.around(x, y - 10, 70, (i, dx, dy) => {
      const out = Math.hypot(Math.max(left - dx, 0, dx - right), Math.max(back - (dy - 10), 0, dy - 10 - front));
      this.at[i] = out ? mix(flat, this.at[i], ease((out - 9) / 24)) : flat - 14;
    });
  }

  height(x, y) {
    const [c, r] = [clamp(x / STEP, 0, ACROSS - 1.001), clamp(y / STEP, 0, DOWN - 1.001)];
    const [u, v, i] = [c % 1, r % 1, Math.floor(r) * ACROSS + Math.floor(c)];
    const { at } = this;
    return (at[i] * (1 - u) + at[i + 1] * u) * (1 - v) + (at[i + ACROSS] * (1 - u) + at[i + ACROSS + 1] * u) * v;
  }

  // Which way is up on the ground there.
  up(x, y, far = STEP) {
    const [dx, dy] = [this.height(x - far, y) - this.height(x + far, y), this.height(x, y - far) - this.height(x, y + far)];
    const long = Math.hypot(dx, 2 * far, dy);
    return [dx / long, (2 * far) / long, dy / long];
  }
}
