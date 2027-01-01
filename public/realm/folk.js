// The people of the realm: those at work where files have changed, townsfolk, travellers
// and the soldiers in the camps. Yuka steers whoever walks. They feel it if one looks at
// them for too long.

import { ArriveBehavior, EntityManager, SeparationBehavior, Vector3, Vehicle } from 'yuka';
import { dice, hash } from '../noise.js';
import { TAU } from '../numbers.js';
import { FOLK, NEAR, UNIT, person } from './cutouts.js';
import { PLACES } from './keep.js';
import { ago } from './places.js';

const TOO_LONG = 3.5; // seconds that one may look at somebody
const ABOUT = 130; // how far away they begin to live
const ASIDE = [
  'They have stopped. They would like it to look like a break.', 'They are counting to ten. At ten they will look back.', 'They hum something. It has no tune.',
  'They hold still, as if that helped.', 'They turn so that you see their better side. They have one side.', 'They mouth a word. It may have been “why”.',
  'They pretend to have found something on the ground.', 'They nod to somebody who isn’t there.',
];

// Which side of somebody one sees who walks along `h`, if one looks along `v`.
export function seen([hx, hz], [vx, vz]) {
  const [along, aside] = [hx * vx + hz * vz, hx * -vz + hz * vx];
  return { look: along > 0.78 ? 'back' : undefined, flip: aside < 0 };
}

export class Folk {
  awake = new Map();
  manager = new EntityManager();
  clock = 0;
  next = 0;

  constructor(realm) {
    this.realm = realm;
    this.homes = this.settle();
  }

  // Everybody there is, as where they live and how to wake them.
  settle() {
    const { world, muster, relief, camps, pal } = this.realm;
    const out = [];
    const add = (key, x, y, make) => out.push({ key, x, y, make });
    const last = (path) => path.slice(path.lastIndexOf('/') + 1);
    for (const w of muster.workers) {
      const [x, y] = [w.mx + w.side * (w.half + 1), w.my + 0.6];
      if (relief.height(x, y) < 0.3) continue;
      add(`worker ${w.path}`, x, y, () => [{ kind: w.kind, x, y, heading: [-w.side, 0], color: muster.color(w.house, pal), who: `A ${w.kind} of House ${w.house}`, trade: w.kind, house: w.house, deed: `I changed ${last(w.path)}, ${ago(w.at)}.` }]);
    }
    const mingle = (place, many, room) => () => {
      const roll = dice(`${place.path} folk`);
      return Array.from({ length: many }, (_, i) => {
        const kind = ['burgher', 'goodwife', 'mason', 'child', 'burgher', 'shepherd'][Math.floor(roll() * 6)];
        const spot = () => {
          const [a, far] = [Math.random() * TAU, 1.6 + Math.random() * (room - 1.6)];
          return [place.x + Math.cos(a) * far, place.y + Math.sin(a) * far];
        };
        const [x, y] = spot();
        return { kind, x, y, spot, color: pal.houses[(hash(place.path) + i) % 8], who: `${kind === 'child' ? 'A child' : kind === 'goodwife' ? 'A weaver' : `A ${kind}`} of ${place.name}`, trade: kind === 'mason' || kind === 'shepherd' ? kind : '' };
      });
    };
    for (const t of world.towns) add(`town ${t.path}`, t.x, t.y, mingle(t, Math.round(2 + t.size), (t.size > 2.6 ? 1.65 : 2.1) * t.size - 1));
    for (const h of world.hamlets) add(`hamlet ${h.path}`, h.x, h.y, mingle(h, 1 + (hash(h.path) % 2), 3.2));
    for (const c of camps) {
      add(`camp ${c.id}`, c.x, c.y, () => {
        const roll = dice(`${c.id} men`);
        return Array.from({ length: Math.min(4, c.commits) }, (_, i) => {
          const a = roll() * TAU;
          return { kind: i % 2 ? 'bill' : 'spear', x: c.x + Math.cos(a) * 1.9, y: c.y + Math.sin(a) * 1.9, heading: [-Math.cos(a), -Math.sin(a)], color: c.color, part: 'soldier', who: `A soldier of House ${c.house}`, house: c.house, sign: c.id };
        });
      });
    }
    // On every road somebody is on their way, and turns back at its end.
    for (const [i, { parts }] of this.realm.roads.entries()) {
      const line = parts.filter((p) => !p.sea).map((p) => p.line).sort((a, b) => b.length - a.length)[0];
      if (!line || line.length < 20) continue;
      for (let n = 0; n < line.length / 120; n++) {
        const at = Math.min(line.length - 2, n * 120 + 20) & ~1;
        add(`road ${i} ${n}`, line[at], line[at + 1], () => [{ kind: n % 3 ? 'pilgrim' : 'burgher', x: line[at], y: line[at + 1], line, at, way: n % 2 ? -2 : 2, color: pal.houses[(i + n) % 8], who: 'A traveller' }]);
      }
    }
    const { x, y } = world.capital;
    const inside = (kind, [a, b, c], more) => ({ kind, x: x + a, y: y + c, floor: relief.ground + 0.05 + b, heading: [0, 1], color: pal.red, ...more });
    add('castle', x, y, () => [
      inside('guard', [-3.1, 0, 10.2], { who: 'A guard' }), inside('guard', [3.1, 0, 10.2], { who: 'A guard' }),
      inside('chronicler', PLACES.chronicler, { who: 'The Chronicler', part: 'chronicler', heading: [-1, 0] }),
      inside('burgher', [-5.4, 0, -12.4], { who: 'A steward' }), inside('goodwife', [-12, 0, 2], { who: 'A cook', floor: undefined }), inside('child', [13, 0, -4], { who: 'A scullion', floor: undefined, heading: [-1, 0] }),
    ]);
    return out;
  }

  // Wakes whoever lives near, and lets the others rest.
  gather(x, z) {
    for (const h of this.homes) {
      const near = Math.abs(h.x - x) < ABOUT && Math.abs(h.y - z) < ABOUT;
      if (near && !this.awake.has(h.key)) this.awake.set(h.key, h.make().map((p) => this.born(p)));
      else if (!near && this.awake.has(h.key) && Math.hypot(h.x - x, h.y - z) > ABOUT * 1.5) {
        for (const p of this.awake.get(h.key)) if (p.walks) this.manager.remove(p.walks);
        this.awake.delete(h.key);
      }
    }
    this.people = [...this.awake.values()].flat();
  }
  born(p) {
    p.step = Math.random();
    p.eyed = 0;
    p.heading ??= [1, 0];
    p.size = (FOLK[p.kind].size ?? 1) * UNIT;
    if (p.spot || p.line) {
      const v = (p.walks = new Vehicle());
      v.position.set(p.x, 0, p.y);
      v.maxSpeed = p.kind === 'child' ? 2.1 : 1.15;
      v.maxForce = 6;
      v.updateNeighborhood = true;
      v.neighborhoodRadius = 1.3;
      p.goal = new ArriveBehavior(new Vector3(p.x, 0, p.y), 1.5, 0.2);
      const apart = new SeparationBehavior();
      apart.weight = 0.5;
      v.steering.add(p.goal).add(apart);
      this.manager.add(v);
      p.rest = Math.random() * 3;
    }
    return p;
  }

  // `view` is where one looks from and which way.
  act(dt, feet, view) {
    this.clock += dt;
    if (this.clock > this.next) {
      this.next = this.clock + 0.6;
      this.gather(feet[0], feet[2]);
    }
    let eyed = null;
    for (const p of this.people ?? []) {
      const [dx, dz] = [p.x - feet[0], p.y - feet[2]];
      p.far = Math.hypot(dx, dz);
      // How near to the middle of one's view they are.
      const high = this.foot(p) + 1.1 * p.size * 6.75 * 0.62;
      const to = [p.x - view.at[0], high - view.at[1], p.y - view.at[2]];
      const long = Math.hypot(...to);
      const off = to.reduce((sum, v, i) => sum + v * view.way[i], 0) / long;
      if (p.far < 26 && off > Math.cos(Math.min(0.2, 0.7 / long + 0.012)) && (!eyed || long < eyed.long)) eyed = { p, long };
      this.stroll(p, dt);
    }
    this.manager.update(dt);
    for (const p of this.people ?? []) {
      if (!p.walks) continue;
      const { position, velocity } = p.walks;
      [p.x, p.y] = [position.x, position.z];
      const fast = Math.hypot(velocity.x, velocity.z);
      p.going = fast > 0.15;
      if (p.going) {
        p.heading = [velocity.x / fast, velocity.z / fast];
        p.step += (dt * fast) / 1.3;
      }
    }
    for (const p of this.people ?? []) {
      const long = (p.eyed = eyed?.p === p ? p.eyed + dt : Math.max(0, p.eyed - dt * 2));
      if (long > TOO_LONG && !p.stares) {
        p.stares = true;
        p.aside = ASIDE[Math.floor(Math.random() * ASIDE.length)];
      } else if (!long && p.stares && !p.talks) p.stares = false;
    }
    this.eyed = eyed && this.realm.sees(eyed.long) ? eyed.p : null;
    return this.eyed;
  }
  stroll(p, dt) {
    if (!p.walks) return;
    const v = p.walks;
    const held = p.stares || p.talks;
    p.goal.active = !held;
    if (held) return v.velocity.set(0, 0, 0);
    const { target } = p.goal;
    if (Math.hypot(target.x - p.x, target.z - p.y) > 0.6) return;
    if (p.line) {
      if (p.at + p.way < 0 || p.at + p.way >= p.line.length) p.way *= -1;
      p.at += p.way;
      target.set(p.line[p.at] + 0.5, 0, p.line[p.at + 1]);
    } else if ((p.rest -= dt) < 0) {
      const [x, y] = p.spot();
      target.set(x, 0, y);
      p.rest = 2 + Math.random() * 7;
    }
  }

  foot(p) {
    return p.floor ?? this.realm.relief.height(p.x, p.y);
  }
  draw(crowd, album, view) {
    const { pal } = this.realm;
    for (const p of this.people ?? []) {
      const { look, flip } = p.stares || p.talks ? { look: 'us', flip: false } : seen(p.heading, view.flat);
      crowd.add(person(album, p.kind, { look, step: p.going && !p.stares && !p.talks ? p.step : null, color: p.color, pal, far: p.far > NEAR }), [p.x, this.foot(p), p.y], p.size, flip);
    }
  }
}
