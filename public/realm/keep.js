// The plan of the castle one can walk through, measured from its spot on the map: x to
// the east, y up from the level of the yard, z to the south. Every wall, floor and step is
// a box, so what one sees and what one bumps into are the same.

export const PIT = [-19.5, -32, 19.5, 6.5]; // left, back, right and front of what lies under it
export const HALL = 9; // how high its ceiling is
export const TOP = 25; // and the platform on the great tower
export const CELLAR = -8;

const WALL = 1;

// Where things are that matter to the tale.
export const PLACES = {
  gate: [0, 0, 11],
  yard: [0, 0, 0],
  chronicler: [6.6, 0, -19.5],
  throne: [-3.4, 0.5, -26.2],
  shelf: [6.9, 0, -28.2], // it hides the way down
  stair: [9, 0, -28.4],
  altar: [-8.2, CELLAR, -12],
  lens: [-15, TOP, -24],
  tower: [-10.5, 0, -22],
};
// Where the forgotten stand in the cellar.
export const NICHES = [[4, -24], [-1, -27], [-5.5, -22.5], [2.5, -17], [-3, -12.5], [-9, -19]];
// Torches, and how far each of them shines.
export const TORCHES = [
  [-9.7, 3.6, -15.5, 9], [-9.7, 3.6, -25.5, 9], [2.1, 3.6, -12, 9], [2.1, 3.6, -25, 9], [6.5, 3.4, -10.3, 8], [9.7, 4.6, -22, 8],
  [3, CELLAR + 2.6, -28.7, 7], [-9.7, CELLAR + 2.6, -16, 8], [-8.2, CELLAR + 2.4, -10.3, 7], [-4, 3.6, 9.2, 8], [4, 3.6, 9.2, 8], [-17.7, 4.2, -26.7, 5], [-17.7, 14.2, -26.7, 5],
];
// The round towers, which nobody can enter: x, z, how wide, from where to where, and how high the roof is.
export const ROUND = [
  [-19.3, 7.3, 2.5, -1, 11, 5], [19.3, 7.3, 2.5, -1, 11, 5], [-19.3, -32.3, 2.5, -1, 12, 5], [19.3, -32.3, 2.5, -1, 12, 5],
  [6, -24, 3.2, HALL, 24, 9], [-6.5, -26, 2.3, HALL, 18, 7], [7.6, -12.4, 1.9, HALL, 16, 6], [-7.6, -12.4, 1.9, HALL, 14, 5],
];
// The shelf that swings aside.
export const SHELF = { skin: 'books', from: [7.5, 0, -29], to: [8, 3.6, -27.6] };

const boxes = [];
const put = (skin, x0, y0, z0, x1, y1, z1, tint = null) => boxes.push({ skin, from: [x0, y0, z0], to: [x1, y1, z1], tint });

// A wall along x or along z with openings in it: where each begins and ends, and how high
// from where on.
function wall(skin, [x0, z0, x1, z1], low, high, holes = []) {
  const along = x1 - x0 > z1 - z0;
  const part = (a, b, lo, hi) => b - a > 1e-6 && hi - lo > 1e-6 && (along ? put(skin, a, lo, z0, b, hi, z1) : put(skin, x0, lo, a, x1, hi, b));
  let at = along ? x0 : z0;
  for (const [a, b, top, sill = low] of holes.toSorted((p, q) => p[0] - q[0])) {
    part(at, a, low, high);
    part(a, b, top, high);
    part(a, b, low, sill);
    at = b;
  }
  part(at, along ? x1 : z1, low, high);
}

// Teeth on top of a wall.
function teeth([x0, z0, x1, z1], y, every = 1.5) {
  const along = x1 - x0 > z1 - z0;
  const [a, b] = along ? [x0, x1] : [z0, z1];
  const many = Math.round((b - a) / every);
  for (let i = 0; i < many; i++) {
    const s = a + ((b - a) * (i + 0.2)) / many;
    const e = s + ((b - a) * 0.6) / many;
    if (along) put('stone', s, y, z0, e, y + 0.8, z1);
    else put('stone', x0, y, s, x1, y + 0.8, e);
  }
}

function build() {
  // The yard, in parts around the keep and the way down.
  put('paving', -20, -1, -9, 20, 0, 8);
  put('paving', 11, -1, -33, 20, 0, -9);
  put('paving', -20, -1, -33, -11, 0, -9);
  put('paving', -11, -1, -33, 11, 0, -30);
  // The wall around it, and the gate.
  for (const [line, holes] of [[[-20, 6.6, 20, 8], [[-2, 2, 4.4]]], [[-20, -33, 20, -31.6], []], [[-20, -31.6, -18.6, 6.6], []], [[18.6, -31.6, 20, 6.6], []]]) {
    wall('stone', line, 0, 6.5, holes);
  }
  for (const line of [[-20, 7.5, 20, 8], [-20, -33, 20, -32.5], [-20, -32.5, -19.5, 7.5], [19.5, -32.5, 20, 7.5]]) teeth(line, 6.5);
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [-6, -2] : [2, 6];
    put('stone', a, -1, 5.4, b, 10, 8.9);
    teeth([a, 5.4, b, 6], 10, 1.3);
    teeth([a, 8.3, b, 8.9], 10, 1.3);
    // A way up the wall, to look out over the land.
    for (let i = 0; i < 20; i++) put('stone', s < 0 ? -18.6 : 17.1, 0, -4 + i * 0.45, s < 0 ? -17.1 : 18.6, 0.325 * (i + 1), -3.55 + i * 0.45);
  }
  put('wood', -2.2, -0.6, 7.9, 2.2, 0, 16); // the drawbridge, which is down
  // The keep: a great hall, and the library beside it.
  const floor = (x0, z0, x1, z1) => put('wood', x0, -0.6, z0, x1, 0, z1);
  floor(-11, -30, 8, -9);
  floor(10, -30, 11, -9);
  floor(8, -14, 10, -9);
  wall('stone', [-11, -10, 11, -9], 0, HALL, [[-5, -2, 4.2], [5, 6.4, 6.4, 3.4], [7.6, 9, 6.4, 3.4]]);
  wall('stone', [-11, -30, 11, -29], 0, HALL, [[-8.5, -7.3, 7.4, 3.4], [-4, -2.8, 7.4, 3.4], [0, 1.2, 7.4, 3.4]]);
  wall('stone', [-11, -29, -10, -10], 0, HALL, [[-22.7, -21.2, 2.6], [-18, -16.8, 7, 3.6]]);
  wall('stone', [10, -29, 11, -10], 0, HALL, [[-21, -19.8, 6.4, 3.4], [-16, -14.8, 6.4, 3.4]]);
  wall('stone', [2.4, -29, 3.4, -10], 0, HALL, [[-15, -13, 3.4]]);
  put('wood', -11, HALL, -30, 11, HALL + 0.6, -9);
  for (const line of [[-11, -10, 11, -9], [-11, -30, 11, -29], [-11, -29, -10, -10], [10, -29, 11, -10]]) teeth(line, HALL + 0.6);
  // The hall: two rows of pillars, tables, and the throne at the end.
  for (const x of [-8.6, 0.4]) for (const z of [-13.5, -18, -22.5]) {
    put('stone', x - 0.45, 0, z - 0.45, x + 0.45, HALL, z + 0.45);
    put('stone', x - 0.65, 0, z - 0.65, x + 0.65, 0.5, z + 0.65);
    put('stone', x - 0.7, HALL - 0.6, z - 0.7, x + 0.7, HALL, z + 0.7);
  }
  put('stone', -8, 0, -29, 0, 0.25, -24.6);
  put('stone', -7.2, 0.25, -29, -0.8, 0.5, -25.2);
  put('wood', -4.2, 0.5, -28.4, -2.6, 1.1, -27.2);
  put('wood', -4.2, 1.1, -28.6, -2.6, 3.3, -28.3);
  for (const x of [-4.35, -2.65]) put('wood', x, 0.5, -28.4, x + 0.2, 1.55, -27.2);
  for (const x of [-6.4, -2]) {
    put('wood', x, 0.62, -21.6, x + 1.3, 0.74, -13.4);
    for (const z of [-21.2, -14]) put('wood', x + 0.15, 0, z, x + 1.15, 0.62, z + 0.25);
  }
  // The library. One of its shelves is a door, which is not in here.
  const books = (x0, z0, x1, z1) => put('books', x0, 0, z0, x1, 3.6, z1);
  books(3.4, -28.9, 5.9, -28.2);
  books(3.4, -27.4, 4, -16.6);
  books(9.4, -13.2, 10, -10.4);
  put('wood', 5.9, 0.62, -18.6, 7.7, 0.74, -16.6); // the desk
  for (const x of [6, 7.45]) put('wood', x, 0, -18.5, x + 0.15, 0.62, -16.7);
  // Around the way down there is a wall, and the shelf stands in front of it.
  put('stone', 7.5, 0, -27.6, 8, 3.6, -13.5);
  put('stone', 8, 0, -14, 10, 3.6, -13.5);
  put('wood', 7.5, 3.6, -29, 10, 3.8, -13.5);
  // The steps to the cellar, down along the east wall.
  for (let i = 0; i < 32; i++) put('stone', 8, CELLAR - 0.5, -27.6 + i * 0.42, 10, -0.25 * (i + 1), -27.18 + i * 0.42);
  put('stone', 8, -0.6, -30, 10, 0, -27.6);
  // The cellar.
  put('paving', -11, CELLAR - 1, -30, 11, CELLAR, -9);
  wall('stone', [-11, -10, 11, -9], CELLAR, -0.6);
  wall('stone', [-11, -30, 11, -29], CELLAR, -0.6);
  wall('stone', [-11, -29, -10, -10], CELLAR, -0.6);
  wall('stone', [10, -29, 11, -10], CELLAR, -0.6);
  wall('stone', [7.5, -29, 8, -10], CELLAR, -0.6, [[-13.6, -11, CELLAR + 3]]);
  for (const [x0, z0, x1, z1] of [[1, -22, 1.6, -10], [-6.5, -16, 1, -15.4], [-6.5, -25, -0.5, -24.4], [-7, -25, -6.5, -19.5], [5, -26.5, 5.6, -19]]) put('stone', x0, CELLAR, z0, x1, -0.6, z1);
  for (const [x, z] of [[-3.4, -20], [4.2, -28], [-9, -27]]) put('stone', x - 0.5, CELLAR, z - 0.5, x + 0.5, -0.6, z + 0.5);
  put('stone', -9, CELLAR, -12.6, -7.4, CELLAR + 0.9, -11.4); // the altar
  // The great tower stands beside the keep, and its stairs wind around a pillar.
  const [x0, z0, x1, z1] = [-19, -28, -11, -20];
  wall('stone', [x0, z0, x1, z0 + WALL], 0, TOP + 1, [[-15.4, -14.6, 9, 7], [-15.4, -14.6, 21, 19]]);
  wall('stone', [x0, z1 - WALL, x1, z1], 0, TOP + 1, [[-15.4, -14.6, 12, 10], [-15.4, -14.6, 24, 22]]);
  wall('stone', [x0, z0 + WALL, x0 + WALL, z1 - WALL], 0, TOP + 1, [[-24.4, -23.6, 15, 13]]);
  wall('stone', [x1 - WALL, z0 + WALL, x1, z1 - WALL], 0, TOP + 1, [[-22.7, -21.2, 2.6], [-24.4, -23.6, 18, 16]]);
  // From the hall one comes in through its corner.
  winding(x0 + WALL, z0 + WALL, x1 - WALL, z1 - WALL);
  // The platform is open above the last turn of the stairs.
  const [west, east, north, south] = [x0 + WALL, x1 - WALL, z0 + WALL, z1 - WALL];
  put('paving', west, TOP - 0.3, north, east, TOP, south - WIDTH - 2.4);
  put('paving', west + WIDTH, TOP - 0.3, south - WIDTH - 2.4, east, TOP, south - WIDTH);
  put('paving', east - WIDTH, TOP - 0.3, south - WIDTH, east, TOP, south);
  for (const line of [[x0, z0, x1, z0 + 0.6], [x0, z1 - 0.6, x1, z1], [x0, z0 + 0.6, x0 + 0.6, z1 - 0.6], [x1 - 0.6, z0 + 0.6, x1, z1 - 0.6]]) teeth(line, TOP + 1, 1.3);
}

// A stair around a pillar in a square shaft, from its south-east corner up to the top.
const WIDTH = 1.9;
const RISE = 0.25;
export function winding(x0, z0, x1, z1) {
  const many = TOP / RISE;
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const half = (x1 - x0) / 2;
  const core = half - WIDTH;
  put('stone', cx - core, 0, cz - core, cx + core, TOP, cz + core);
  const side = 2 * core; // steps are only on the straight parts, and corners are level
  const each = 5; // steps on a side
  let y = 0;
  for (let n = 0; n < many; ) {
    for (let q = 0; q < 4 && n < many; q++) {
      for (let s = 0; s <= each && n < many; s++) {
        // The last one of a side is the corner.
        if (s < each) {
          y += RISE;
          n++;
        }
        const [a, b] = s === each ? [core, half] : [-core + (side * s) / each, -core + (side * (s + 1)) / each];
        const [u0, u1, v0, v1] = [a, b, core, half];
        // Going north on the east side first, and then around to the left.
        const turned = [[v0, -u1, v1, -u0], [-u1, -v1, -u0, -v0], [-v1, u0, -v0, u1], [u0, v0, u1, v1]][q];
        put('stone', cx + turned[0], y - 0.5, cz + turned[1], cx + turned[2], y, cz + turned[3]);
      }
    }
  }
}

build();
export const plan = boxes;

// Whether a spot is under a roof.
export const inside = ([x, y, z]) => (x > -11 && x < 11 && z > -30 && z < -9 && y < HALL) || (x > -19 && x < -11 && z > -28 && z < -20 && y < TOP - 2);
