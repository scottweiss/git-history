// A battle one can step into. The two champions each stand for one branch, and turn on
// whoever comes between them. Once both are on their knees one decides over the lines
// that they really quarrel about.

import { ArriveBehavior, EntityManager, SeparationBehavior, Vehicle } from 'yuka';
import { dice } from '../noise.js';
import { TAU } from '../numbers.js';
import { NEAR, UNIT, champion, flame } from './cutouts.js';
import { seen } from './folk.js';

const REACH = 2.1; // how far a sword gets
export const DROPS = 6; // of ink one has to lose
const ROUSED = 15; // from how near one can step between them
const FEUD = 1.12; // how much larger than others they are

// One of the two, and what they are doing. All times are in seconds.
export class Foe {
  constructor(which, { branch, house }, color, x, y) {
    Object.assign(this, { which, branch, house, color, x, y, life: 3, most: 3, does: 'guard', since: 0, heading: [1, 0], step: 0 });
    const v = (this.walks = new Vehicle());
    v.position.set(x, 0, y);
    v.maxForce = 22;
    v.updateNeighborhood = true;
    v.neighborhoodRadius = 2.2;
    this.goal = new ArriveBehavior(undefined, 1.2, 0.1);
    const apart = new SeparationBehavior();
    apart.weight = 3;
    v.steering.add(this.goal).add(apart);
  }
  do(what) {
    [this.does, this.since] = [what, 0];
  }
  get down() {
    return this.life <= 0;
  }
  rise() {
    this.life = this.most;
    this.do('guard');
  }
  // Takes a blow. One who has just been put off balance feels it twice as much.
  hurt() {
    if (this.down) return false;
    this.life -= this.does === 'reel' && this.open ? 2 : 1;
    this.open = false;
    this.do(this.down ? 'kneel' : 'reel');
    return true;
  }
}

// How long a champion takes to raise the sword, which gets less from round to round.
export const warning = (round) => Math.max(0.42, 0.72 - 0.1 * round);

export class Strife {
  constructor(realm, field) {
    Object.assign(this, { realm, field, state: 'far', round: 0, clock: 0, settled: false, wait: 0, fires: [] });
    const roll = dice(field.paths[0]);
    // Around them the others fight as they always have.
    this.pairs = Array.from({ length: 7 }, (_, i) => {
      const [a, far] = [(i / 7) * TAU + roll() * 0.5, 8.6 + roll() * 3];
      return { x: field.x + Math.cos(a) * far, y: field.y + Math.sin(a) * far, turn: roll() * TAU, seed: roll() * 9 };
    });
    this.colors = [0, 1].map((i) => realm.muster.color(field.houses[i % Math.max(1, field.houses.length)], realm.pal));
    if (field.houses.length < 2) this.colors[1] = realm.pal.red;
  }

  // What they quarrel about, as the repo has it at this moment.
  async step() {
    this.state = 'asking';
    const { realm, field } = this;
    let told = null;
    for (const path of field.paths.slice(0, 4)) {
      told = await fetch(`/api/quarrel?path=${encodeURIComponent(path)}`).then((r) => (r.ok ? r.json() : null), () => null);
      if (told) break;
    }
    const sides = [...field.sides];
    told ??= { path: field.paths[0], ours: { branch: sides[0], house: field.houses[0] }, theirs: { branch: sides[1], house: field.houses.at(-1) }, hunks: [] };
    // Some things cannot be read, like pictures, but one can still take a side.
    if (!told.hunks.length) told.hunks = [{ ours: [`${told.path}, as ${told.ours.branch} has it`], theirs: [`${told.path}, as ${told.theirs.branch} has it`] }];
    this.told = told;
    this.manager = new EntityManager();
    const color = (house, other) => (other && house === told.ours.house ? this.colors[1] : realm.muster.color(house, realm.pal));
    this.foes = [told.ours, told.theirs].map((side, i) => new Foe(i, side, color(side.house, i), field.x + (i ? 2.6 : -2.6), field.y));
    for (const f of this.foes) this.manager.add(f.walks);
    this.round = 0;
    this.begin();
    realm.hud.title(told.path.slice(told.path.lastIndexOf('/') + 1), `${told.ours.branch}  against  ${told.theirs.branch}`);
  }
  begin() {
    this.state = 'fight';
    for (const f of this.foes) f.rise();
    this.wait = 1.4;
  }

  act(dt, feet) {
    this.clock += dt;
    const { field, realm } = this;
    const far = Math.hypot(feet[0] - field.x, feet[2] - field.y);
    this.near = far < 150;
    if (this.state === 'far' || this.state === 'ready') this.state = far < ROUSED && !this.settled ? 'ready' : 'far';
    if (this.state !== 'fight') return;
    // Whoever runs away is not followed.
    if (far > 34) {
      this.state = 'far';
      return realm.hud.tell('You left them to it.');
    }
    this.wait -= dt;
    for (const f of this.foes) this.move(f, dt, feet);
    this.manager.update(dt);
    for (const f of this.foes) {
      const { position, velocity } = f.walks;
      [f.x, f.y] = [position.x, position.z];
      const fast = Math.hypot(velocity.x, velocity.z);
      f.step += dt * fast;
      f.going = fast > 0.4;
    }
    if (field.dragon) this.burn(dt, feet);
    if (this.foes.every((f) => f.down)) this.choose();
  }

  move(f, dt, feet) {
    f.since += dt;
    const [dx, dz] = [feet[0] - f.x, feet[2] - f.y];
    const far = Math.hypot(dx, dz) || 1;
    if (!f.down) f.heading = [dx / far, dz / far];
    const { goal, walks } = f;
    goal.target.set(feet[0] - f.heading[0] * 1.5, 0, feet[2] - f.heading[1] * 1.5);
    const walking = f.does === 'guard' && far > 1.4;
    goal.active = walking;
    walks.maxSpeed = 3.3 + 0.5 * this.round;
    if (!walking) walks.velocity.multiplyScalar(Math.exp(-9 * dt));
    if (f.does === 'guard' && far < REACH && this.wait <= 0) {
      f.do('raise');
      // They take turns, as they were brought up to.
      this.wait = 1.5 - 0.25 * this.round;
      this.realm.sounds.play('raise');
    } else if (f.does === 'raise' && f.since > warning(this.round)) {
      f.do('strike');
      if (far < REACH + 0.35) this.land(f);
    } else if (f.does === 'strike' && f.since > 0.42) f.do('guard');
    else if (f.does === 'reel' && f.since > (f.open ? 1.5 : 0.4)) f.do('guard');
  }

  // A blow comes down on the one with the hood.
  land(f) {
    const { hero, sounds, hud } = this.realm;
    const faced = hero.faces(f.x, f.y);
    if (hero.blocks && faced) {
      if (hero.guarded < 0.35) {
        f.open = true;
        f.do('reel');
        hud.tell('Parried');
        sounds.play('parry');
      } else {
        sounds.play('clash');
        hero.push(f.heading, 3);
      }
    } else hero.hurt(f.heading);
  }

  // The one with the hood strikes. The answer is whether it hit anybody.
  strike(feet, way) {
    if (this.state !== 'fight') return false;
    let hit = false;
    for (const f of this.foes) {
      const [dx, dz] = [f.x - feet[0], f.y - feet[2]];
      const far = Math.hypot(dx, dz);
      if (far > REACH + 0.35 || (dx * way[0] + dz * way[1]) / far < 0.45) continue;
      if (!f.hurt()) continue;
      hit = true;
      f.walks.velocity.set(way[0] * 5, 0, way[1] * 5);
      if (f.down) this.realm.hud.tell(`${f.branch} is on its knees`);
    }
    this.realm.sounds.play(hit ? 'hit' : 'swing');
    return hit;
  }

  async choose() {
    this.state = 'choosing';
    const { told, round, realm } = this;
    const taken = await realm.hud.settle(told, round);
    if (this.over) return;
    (this.takes ??= []).push(taken);
    this.round++;
    if (this.round < told.hunks.length) {
      realm.hud.title(`Quarrel ${this.round + 1} of ${told.hunks.length}`, 'They have thought of something else');
      return this.begin();
    }
    this.state = 'peace';
    this.settled = true;
    this.fires = [];
    realm.settled(this);
  }
  // The one with the hood has lost all ink, and they go back to each other.
  lost() {
    this.state = 'far';
    this.fires = [];
  }

  // Where the dragon is about to breathe the ground is marked first.
  burn(dt, feet) {
    this.breath = (this.breath ?? 5) - dt;
    if (this.breath < 0) {
      this.breath = 4.6 - 0.5 * this.round;
      this.fires.push({ x: feet[0], y: feet[2], t: 0 });
      this.realm.sounds.play('breath');
    }
    for (const o of this.fires) {
      const before = o.t;
      o.t += dt;
      if (before < 1.5 && o.t >= 1.5 && Math.hypot(feet[0] - o.x, feet[2] - o.y) < 2.3) this.realm.hero.hurt([0, 0]);
    }
    this.fires = this.fires.filter((o) => o.t < 4);
  }

  draw(crowd, album, view) {
    if (!this.near) return;
    const { realm, clock, field, colors, state } = this;
    const { pal, relief } = realm;
    const put = (x, y, which, stance, heading, color, size = UNIT) => {
      const { look, flip } = seen(heading, view.flat);
      crowd.add(champion(album, which, stance, { look, color, pal, far: Math.hypot(x - view.at[0], y - view.at[2]) > NEAR + 5 }), [x, relief.height(x, y), y], size, flip);
    };
    const peace = state === 'peace' || this.settled;
    for (const p of this.pairs) {
      const t = (clock * 0.55 + p.seed) % 2;
      const [c, s] = [Math.cos(p.turn), Math.sin(p.turn)];
      for (const i of [0, 1]) {
        const mine = (t + i) % 2;
        const stance = peace ? 'guard' : mine < 0.5 ? 'guard' : mine < 0.8 ? 'raise' : mine < 1 ? 'strike' : mine < 1.15 ? 'reel' : 'step';
        const side = i ? 1 : -1;
        const sway = peace ? 1.3 : 1.05 + 0.18 * Math.sin(clock * 2 + p.seed + i);
        put(p.x + c * side * sway, p.y + s * side * sway, i, stance, [-c * side, -s * side], colors[i]);
      }
    }
    if (this.foes && !['far', 'ready', 'asking'].includes(state)) {
      for (const f of this.foes) put(f.x, f.y, f.which, state === 'peace' ? 'guard' : f.does === 'guard' && f.going && f.step % 1.4 < 0.7 ? 'step' : f.does, f.heading, f.color, UNIT * FEUD);
    } else {
      const t = clock % 1.8;
      for (const i of [0, 1]) put(field.x + (i ? 1.3 : -1.3), field.y, i, peace ? 'guard' : (t > 0.9) === Boolean(i) ? (t % 0.9 < 0.5 ? 'raise' : 'strike') : 'guard', [i ? -1 : 1, 0], colors[i], UNIT * FEUD);
    }
    for (const o of this.fires) {
      if (o.t < 1.5) continue;
      for (let i = 0; i < 7; i++) {
        const [x, y] = [o.x + Math.cos(i * 2.4) * 0.75 * Math.sqrt(i), o.y + Math.sin(i * 2.4) * 0.75 * Math.sqrt(i)];
        crowd.add(flame(album, clock, pal, i * 3), [x, relief.height(x, y), y], 0.32 * Math.min(1, (4 - o.t) * 2));
      }
    }
  }
}
