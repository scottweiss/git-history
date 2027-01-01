// What is solid in the realm, and whoever walks in it. The physics are Rapier's.

import RAPIER from '@dimforge/rapier3d-compat';
import { HIGH, WIDE } from '../grid.js';
import { clamp } from '../numbers.js';
import { PIT, ROUND, plan } from './keep.js';
import { ACROSS, DOWN } from './relief.js';

// A grown person, from head to foot, in map units.
export const TALL = 1.45;
const GIRTH = 0.28;
const HALF = TALL / 2 - GIRTH; // from the middle of a body to where it gets round
export const PACE = { walk: 4.2, run: 9.5, jump: 4.6, fall: 13 };

export class Ground {
  // `RAPIER.init` has to be done before there can be one.
  static async make(...about) {
    await RAPIER.init();
    return new Ground(...about);
  }

  constructor(relief, { trunks = [], houses = [], capital }) {
    this.relief = relief;
    this.world = new RAPIER.World({ x: 0, y: -PACE.fall, z: 0 });
    // Rapier wants the heights column by column.
    const columns = new Float32Array(ACROSS * DOWN);
    for (let j = 0; j < DOWN; j++) for (let c = 0; c < ACROSS; c++) columns[c * DOWN + j] = relief.at[j * ACROSS + c];
    this.still(RAPIER.ColliderDesc.heightfield(DOWN - 1, ACROSS - 1, columns, { x: WIDE, y: 1, z: HIGH }), WIDE / 2, 0, HIGH / 2);
    this.home = { x: capital.x, y: relief.ground + 0.05, z: capital.y };
    for (const box of plan) this.box(box);
    for (const [x, z, r, low, high] of ROUND) this.still(RAPIER.ColliderDesc.cylinder((high - low) / 2, r), this.home.x + x, this.home.y + (low + high) / 2, this.home.z + z);
    for (const { x, y, r } of trunks) this.still(RAPIER.ColliderDesc.cylinder(3, r), x, relief.height(x, y) + 2, y);
    for (const { x, y, turn, wide, deep, high } of houses) this.still(RAPIER.ColliderDesc.cuboid(wide / 2, high / 2 + 1, deep / 2).setRotation({ x: 0, y: Math.sin(turn / 2), z: 0, w: Math.cos(turn / 2) }), x, relief.height(x, y) + high / 2 - 1, y);
    this.world.step();
  }

  static pillar = (half, r) => RAPIER.ColliderDesc.cylinder(half, r);

  still(shape, x, y, z) {
    return this.world.createCollider(shape.setTranslation(x, y, z));
  }

  // A part of the castle, which is measured from where that stands.
  box({ from, to }) {
    const [[a, b, c], [d, e, f]] = [from, to];
    const { x, y, z } = this.home;
    return this.still(RAPIER.ColliderDesc.cuboid((d - a) / 2, (e - b) / 2, (f - c) / 2), x + (a + d) / 2, y + (b + e) / 2, z + (c + f) / 2);
  }
  remove(collider) {
    this.world.removeCollider(collider, false);
  }

  // Where one stands if one is let down there: on the ground, or on a floor of the castle.
  floor(x, z, from = 300) {
    const hit = this.world.castRay(new RAPIER.Ray({ x, y: from, z }, { x: 0, y: -1, z: 0 }), from + 60, true);
    return hit ? from - hit.timeOfImpact : this.relief.height(x, z);
  }

  // How far one can see from a spot in some direction before there is a wall.
  clear([x, y, z], [dx, dy, dz], far, but = null) {
    const hit = this.world.castShape({ x, y, z }, { x: 0, y: 0, z: 0, w: 1 }, { x: dx, y: dy, z: dz }, (this.ball ??= new RAPIER.Ball(0.16)), 0, far, true, undefined, undefined, but ?? undefined);
    return hit ? hit.time_of_impact : far;
  }
}

export class Body {
  speed = [0, 0, 0];
  grounded = true;

  constructor(ground, x, z, y = ground.floor(x, z)) {
    this.ground = ground;
    const { world } = ground;
    this.rigid = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + TALL / 2 + 0.02, z));
    this.collider = world.createCollider(RAPIER.ColliderDesc.capsule(HALF, GIRTH), this.rigid);
    this.mover = world.createCharacterController(0.02);
    this.mover.enableAutostep(0.38, 0.12, false);
    this.mover.enableSnapToGround(0.35);
    this.mover.setMaxSlopeClimbAngle((62 * Math.PI) / 180);
    this.mover.setMinSlopeSlideAngle((68 * Math.PI) / 180);
  }

  // Where its feet are.
  get feet() {
    const { x, y, z } = this.rigid.translation();
    return [x, y - TALL / 2, z];
  }

  put(x, z, y = this.ground.floor(x, z)) {
    this.rigid.setTranslation({ x, y: y + TALL / 2 + 0.02, z }, true);
    this.speed = [0, 0, 0];
    this.ground.world.step();
  }

  // Goes on for a moment: `[x, z]` is where it wants to go, in units a second.
  go([wx, wz], dt, jump = false) {
    const [x, y, z] = this.feet;
    const wet = y < -0.35 && !this.home;
    // Uphill and in the water one is slower, and one only turns a little in the air.
    const [ux, uy, uz] = this.ground.relief.up(x, z);
    const much = Math.hypot(wx, wz) || 1;
    const climb = this.grounded && Math.abs(y - this.ground.relief.height(x, z)) < 0.5 ? clamp(1 + 0.75 * ((wx * ux + wz * uz) / much / Math.max(0.3, uy)), 0.3, 1.15) : 1;
    const lag = 1 - Math.exp(-dt * (this.grounded ? 14 : 2.5));
    const [sx, , sz] = this.speed;
    const [tx, tz] = [wx, wz].map((v) => v * climb * (wet ? 0.45 : 1));
    this.speed[0] = sx + (tx - sx) * lag;
    this.speed[2] = sz + (tz - sz) * lag;
    if (jump && this.grounded) this.speed[1] = PACE.jump;
    else this.speed[1] = Math.max(-30, this.speed[1] - PACE.fall * dt);
    if (this.grounded && this.speed[1] < 0) this.speed[1] = -1;
    const way = { x: this.speed[0] * dt, y: this.speed[1] * dt, z: this.speed[2] * dt };
    this.mover.computeColliderMovement(this.collider, way);
    const done = this.mover.computedMovement();
    this.grounded = this.mover.computedGrounded();
    const at = this.rigid.translation();
    // The sheet ends somewhere, and nobody sinks in the sea. The cellar is deeper, but dry.
    const low = this.home ? -Infinity : TALL / 2 - 0.95;
    const next = { x: clamp(at.x + done.x, 8, WIDE - 8), y: Math.max(at.y + done.y, low), z: clamp(at.z + done.z, 8, HIGH - 8) };
    if (next.y === low) this.grounded = true;
    this.rigid.setNextKinematicTranslation(next);
    this.ground.world.timestep = clamp(dt, 1 / 240, 1 / 20);
    this.ground.world.step();
    return Math.hypot(done.x, done.z);
  }

  // Whether it is in the grounds of the castle, whatever the floor.
  get home() {
    const { x, z } = this.ground.home;
    const [a, , b] = this.feet;
    return a - x > PIT[0] - 1 && a - x < PIT[2] + 1 && b - z > PIT[1] - 1 && b - z < PIT[3] + 2;
  }
}
