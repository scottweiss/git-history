// The cellar. Those who came down before stand there, and only move while nobody looks.
// They find their way with Yuka's graph search.

import { AStar, Graph, NavEdge, NavNode, Vector3 } from 'yuka';
import { CELLAR, NICHES, PLACES, plan } from './keep.js';

const TOUCH = 0.95;
const [LEFT, BACK, RIGHT, FRONT] = [-10, -29, 10, -10];
const CELL = 0.5;
const COLS = (RIGHT - LEFT) / CELL;
const ROWS = (FRONT - BACK) / CELL;
const middle = (i) => [LEFT + ((i % COLS) + 0.5) * CELL, BACK + (Math.floor(i / COLS) + 0.5) * CELL];
const cell = (x, z) => Math.min(ROWS - 1, Math.max(0, Math.floor((z - BACK) / CELL))) * COLS + Math.min(COLS - 1, Math.max(0, Math.floor((x - LEFT) / CELL)));

// Where in the cellar one can stand, and how to get from there to the next spot.
export function maze() {
  const walls = plan.filter(({ from, to }) => from[1] < CELLAR + 1 && to[1] > CELLAR + 0.3);
  const free = Array.from({ length: COLS * ROWS }, (_, i) => {
    const [x, z] = middle(i);
    return walls.every(({ from, to }) => x < from[0] - 0.32 || x > to[0] + 0.32 || z < from[2] - 0.32 || z > to[2] + 0.32);
  });
  const graph = new Graph();
  free.forEach((ok, i) => ok && graph.addNode(new NavNode(i, new Vector3(middle(i)[0], 0, middle(i)[1]))));
  free.forEach((ok, i) => {
    if (!ok) return;
    const [c, r] = [i % COLS, Math.floor(i / COLS)];
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const j = (r + b) * COLS + c + a;
      if (c + a < 0 || c + a >= COLS || r + b < 0 || r + b >= ROWS || !free[j]) continue;
      if (a && b && !(free[r * COLS + c + a] && free[(r + b) * COLS + c])) continue;
      graph.addEdge(new NavEdge(i, j, Math.hypot(a, b)));
    }
  });
  return graph;
}
export function route(graph, [ax, az], [bx, bz]) {
  const [from, to] = [cell(ax, az), cell(bx, bz)];
  if (!graph.hasNode(from) || !graph.hasNode(to)) return [];
  const search = new AStar(graph, from, to);
  search.search();
  return search.found ? search.getPath().map(middle) : [];
}

export class Hollow {
  fast = 1.7;
  constructor(names) {
    this.graph = maze();
    this.all = NICHES.map(([x, z], i) => ({ x, z, home: [x, z], turn: 0, name: names[i] ?? 'no name left', path: [], due: 0 }));
  }
  reset() {
    for (const o of this.all) [o.x, o.z, o.path] = [...o.home, []];
  }

  // `feet` is where one stands, as the castle measures it, and `watched` tells whether one
  // sees a spot. The answer is whoever has reached them, if anybody.
  act(dt, feet, watched, calm = false) {
    this.moving = 0;
    // On the stairs one is safe, and so is whoever has not come in yet.
    if (feet[1] > CELLAR + 1 || feet[0] > 7.6) return null;
    for (const o of this.all) {
      const [dx, dz] = [feet[0] - o.x, feet[2] - o.z];
      const far = Math.hypot(dx, dz);
      if (calm || (o.seen = watched([o.x, CELLAR + 0.9, o.z]))) continue;
      if (far < TOUCH) return o;
      o.turn = Math.atan2(dx, dz);
      o.due -= dt;
      if (o.due < 0) {
        o.path = route(this.graph, [o.x, o.z], [feet[0], feet[2]]).slice(1);
        o.due = 0.5;
      }
      const to = far < 1.6 || !o.path.length ? [feet[0], feet[2]] : o.path[0];
      const [ax, az] = [to[0] - o.x, to[1] - o.z];
      const gap = Math.hypot(ax, az);
      if (gap < 0.2) o.path.shift();
      // They keep apart, or they would all be one.
      const shy = this.all.some((b) => b !== o && Math.hypot(b.x - o.x - (ax / (gap || 1)) * 0.3, b.z - o.z - (az / (gap || 1)) * 0.3) < 0.75 && Math.hypot(b.x - feet[0], b.z - feet[2]) < far);
      if (shy || !o.path.length && far > 1.6) continue;
      const go = Math.min(gap, this.fast * dt) / (gap || 1);
      [o.x, o.z] = [o.x + ax * go, o.z + az * go];
      this.moving++;
    }
    return null;
  }
  get door() {
    return [PLACES.stair[0], CELLAR, -12.3];
  }
}
