// The dragon, and what it breathes.

import { HOT, TONGUES, bend, between, blend, fine, glow, inSight, path, round, sight, soft, unit } from './figures.js';
import { TAU, clamp, ease, mix } from './numbers.js';
import { black, speck, white } from './pen.js';

// A curved shape that gets thinner: a horn, a claw or a bone. It goes around the
// same way as a circle, so that both can be parts of one shape.
function tusk(ctx, [ax, ay], [cx, cy], [bx, by], wide, end = 0) {
  const off = (x, y, w) => {
    const k = w / (Math.sqrt(x * x + y * y) || 1);
    return [-y * k, x * k];
  };
  const [p, q] = off(cx - ax, cy - ay, wide);
  const [u, v] = off(bx - ax, by - ay, mix(wide, end, 0.45));
  const [r, t] = off(bx - cx, by - cy, end);
  ctx.moveTo(ax - p, ay - q);
  ctx.quadraticCurveTo(cx - u, cy - v, bx - r, by - t);
  ctx.lineTo(bx + r, by + t);
  ctx.quadraticCurveTo(cx + u, cy + v, ax + p, ay + q);
  // Its foot is round.
  ctx.quadraticCurveTo(ax - q, ay + p, ax - p, ay - q);
  ctx.closePath();
}

// It is so large that much of it can be seen from afar. So each part of it asks for
// itself how large it is on the page, and nothing here waits for the map to be close.

// Of many lines side by side, every second one is left out where they would lie too
// close, and every second of the others. Those that just fit are still short.
const room = (eye, gap, i) => eye.see(gap * 2 ** (i ? Math.min(5, 31 - Math.clz32(i & -i)) : 5), 1.7, 3);

// One wing beat after the other, and then it glides with its wings spread. This goes
// around in 8.5 seconds, as does its breath, so that it breathes while it glides.
// The wings fall faster than they rise. 1 is as high as they go, and -1 as low.
function swing(p) {
  const q = p - Math.floor(p);
  return Math.cos(TAU * (q < 0.4 ? q / 0.8 : 0.5 + (q - 0.4) / 1.2));
}
function flap(clock) {
  const c = clock % 8.5;
  const p = (c - 1.9) / 1.62 + 0.4;
  const much = ease((c - 1.8) / 0.8) * ease((8.5 - c) / 0.9);
  const up = (((p - 0.05) % 1) + 1) % 1;
  return {
    arm: 0.1 + much * (0.1 + 0.53 * swing(p)),
    hand: 0.16 + much * (0.08 + 0.72 * swing(p - 0.12)), // comes after the arm
    fold: 0.1 + much * 0.85 * Math.sin((Math.PI * Math.max(0, up - 0.4)) / 0.6) ** 2,
    lift: -1.5 * much * swing(p - 0.1),
  };
}

// The joints of a wing that is spread flat: how far ahead, and how far out. Three are
// of the arm, and the fingers all start at the last of them.
const [SHOULDER, ELBOW, WRIST] = [[0.2, 2], [-4.6, 9], [4, 17]];
const FINGERS = [[[7.6, 30], [-5, 41.5], 0.62], [[0.6, 27.5], [-14, 35.4], 0.5], [[-6.2, 23.6], [-19.6, 26], 0.32], [[-8.4, 17.4], [-20.5, 15.6], 0.14]];
const [NECK, HIP] = [[1.4, 1], [-16, 1.8]];
const ARM = [[1.8, 1], [0.2, 5.4], [-2, 9.2], [0.6, 12.4], [4.6, 16], [4.6, 17.6], [2.8, 18], [-1.4, 14.4], [-5.4, 11.2], [-7.4, 10.6], [-6, 8.2], [-5.6, 4.6], [-5, 1]];

// A wing as it is seen now. `up` is where things go on the page that are high, and
// the arm and the hand lean by their own angles.
function wing(side, { arm, hand, fold }, lean, up) {
  const [a, h] = [arm - side * lean, hand - side * lean];
  const [ca, sa, ch, sh] = [Math.cos(a), Math.sin(a), Math.cos(h), Math.sin(h)];
  const to = ([x, v]) => {
    const [near, far] = [Math.min(v, WRIST[1]), Math.max(0, v - WRIST[1])];
    const z = near * sa + far * sh;
    return [x + z * up[0], side * (near * ca + far * ch) + z * up[1]];
  };
  const ends = FINGERS.map(([c, tip, much]) => {
    const [cos, sin] = [Math.cos(much * fold), Math.sin(much * fold)];
    return [c, tip].map(([x, v]) => {
      const [dx, dv] = [x - WRIST[0], v - WRIST[1]];
      return to([WRIST[0] + dx * cos - dv * sin, WRIST[1] + dx * sin + dv * cos]);
    });
  });
  const wrist = to(WRIST);
  // The skin ends at the hip, as if there were one more finger.
  const bones = [...ends, [to([-5, 7.5]), to(HIP)]];
  const bone = (i, t) => {
    const [[cx, cy], [bx, by]] = bones[i];
    const s = 1 - t;
    return [wrist[0] * s * s + 2 * cx * t * s + bx * t * t, wrist[1] * s * s + 2 * cy * t * s + by * t * t];
  };
  // A spot on the skin between two bones: `t` goes out along them, `u` across. Its
  // edge is drawn in between their tips.
  const at = (i, t, u) => {
    const [[ax, ay], [bx, by]] = [bone(i, t), bone(i + 1, t)];
    const [p, q] = [bones[i][1], bones[i + 1][1]];
    const pull = (i < 3 ? 0.62 : 0.5) * u * (1 - u) * t ** 3;
    return [mix(ax, bx, u) + (wrist[0] - (p[0] + q[0]) / 2) * pull, mix(ay, by, u) + (wrist[1] - (p[1] + q[1]) / 2) * pull];
  };
  const [neck, fore] = [to(NECK), to([-0.2, 10])];
  const front = (t) => [0, 1].map((k) => neck[k] * (1 - t) ** 2 + 2 * fore[k] * t * (1 - t) + wrist[k] * t * t);
  const edge = [];
  for (let j = 0; j <= 8; j++) edge.push(front(j / 8));
  for (let j = 1; j <= 14; j++) edge.push(bone(0, j / 14));
  for (let i = 0; i < 4; i++) for (let j = 1; j <= 12; j++) edge.push(at(i, 1, j / 12));
  return { side, to, at, bone, front, edge, wrist, ends, tilt: [a, h] };
}

// Shapes that all go around the same way, as a circle does, can be parts of one.
function around(all) {
  let much = 0;
  all.forEach(([x, y], i) => {
    const [a, b] = all[i ? i - 1 : all.length - 1];
    much += a * y - b * x;
  });
  return much < 0 ? all.toReversed() : all;
}
const line = (ctx, all) => {
  around(all).forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
  ctx.closePath();
};
const blob = (ctx, all) => soft(ctx, around(all).flat());

// How wide the body is, from the snout at 0 to the end of the tail at 1.
const LONG = 72;
const fat = (t) => 0.35 + 1.55 * (1 - t) + 3.1 * Math.exp(-(((t - 0.385) / 0.095) ** 2)) + 1.2 * Math.exp(-(((t - 0.53) / 0.09) ** 2));

// Where its back runs: the neck in a bow, and the tail in waves behind it. It always
// flies around to its right, in the closest turn where it goes up or down the page.
// To breathe it turns its head by `aim`, and its mouth stays where it is.
function spine(clock, keen, aim) {
  const bow = -1.9 - 0.5 * Math.sin(clock * 1.3);
  const c = clock % 8.5;
  const much = ease((c - 7.9) / 0.6) + 1 - ease((c - 1.5) / 0.8);
  const [cos, sin] = [Math.cos(aim), Math.sin(aim)];
  const [hx, hy] = [21 - 9 * cos, -9 * sin];
  const line = (t) => {
    const q = Math.min(1, t / 0.34);
    const back = Math.max(0, (t - 0.36) / 0.64);
    const [x, y] = [21 - LONG * t, 1.7 * bow * Math.sin(Math.PI * q) * (1 - q) + (4 + 8 * keen) * back * back + Math.sin(clock * 2.4 - back * 5.4) * 5 * back ** 1.4];
    if (!much || t >= 0.34) return [x, y];
    if (t < 0.125) return [mix(x, 21 - LONG * t * cos, much), mix(y, -LONG * t * sin, much)];
    const u = (t - 0.125) / 0.215;
    const [a, b, d, e] = [(1 - u) ** 3, 3 * u * (1 - u) ** 2, 3 * u * u * (1 - u), u ** 3];
    return [mix(x, a * hx + b * (hx - 6 * cos) + d * 4 - e * 3.5, much), mix(y, a * hy + b * (hy - 6 * sin), much)];
  };
  // So much is asked of it that it is measured once, and what lies between is guessed.
  const spots = Array.from({ length: 112 }, (_, i) => line((i - 1) / 100));
  const known = spots.slice(1, -1).map(([x, y], i) => {
    const [p, q] = [spots[i], spots[i + 2]];
    const [dx, dy] = [p[0] - q[0], p[1] - q[1]];
    const far = Math.sqrt(dx * dx + dy * dy);
    return [x, y, -dy / far, dx / far];
  });
  // A spot on it, `v` to its side.
  return (t, v = 0) => {
    const i = clamp(Math.floor(t * 100), 0, known.length - 2);
    const u = t * 100 - i;
    const [a, b] = [known[i], known[i + 1]];
    return [mix(a[0], b[0], u) + mix(a[2], b[2], u) * v, mix(a[1], b[1], u) + mix(a[3], b[3], u) * v];
  };
}

// Something at a spot, turned to look from `from` to `to`.
const placed = ([x, y], from, to, size = 1) => {
  const a = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const [cos, sin] = [Math.cos(a) * size, Math.sin(a) * size];
  return ([u, v]) => [x + u * cos - v * sin, y + u * sin + v * cos];
};

// Half of its head, from the snout back, and half of the barb at the end of its tail.
const HEAD = [[0.3, 0], [0, 0.66], [-0.9, 1.22], [-2, 1.05], [-3.3, 1.3], [-4.5, 1.95], [-5.3, 2.95], [-6.7, 3.2], [-8, 2.5], [-9.4, 1.5]];
const BARB = [[1.5, 0.5], [0.4, 1.1], [1.9, 4.3], [-1.2, 3.1], [-4, 1.3], [-8.4, 0]];
const whole = (half) => [...half, ...half.toReversed().filter(([, v]) => v).map(([u, v]) => [u, -v])];

// Seen from above, with its head to the right before it is turned. `aim` is where it
// breathes to.
export function wyrm(ctx, x, y, turn, s, beat, clock, color, pal, aim = turn + 1.3) {
  if (!inSight(ctx, [x - 66 * s, y - 66 * s, x + 66 * s, y + 66 * s])) return;
  const eye = sight(s, s, 0, unit(ctx));
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const now = flap(clock);
  const keen = sin * sin;
  // One looks down on it a little from the south, so what is high is further up.
  const high = pal ? 0.42 : 0;
  const up = [-sin * high, -cos * high];
  ctx.save();
  ctx.translate(x, y - now.lift * high * s);
  ctx.rotate(turn);
  ctx.scale(s, s);
  ctx.lineJoin = ctx.lineCap = 'round';
  // Its prey is somewhere to its right.
  const ahead = Math.atan2(Math.sin(aim - turn), Math.cos(aim - turn));
  const back = spine(clock, keen, clamp(0.8 * ahead, 0, 1.4));
  const wings = [-1, 1].map((side) => wing(side, now, 0.1 + 0.16 * keen, up));
  const skull = placed(back(0), back(0.12), back(0), 1.14);
  const barb = placed(back(1), back(0.97), back(1));
  const trunk = [];
  for (let i = 0; i <= 44; i++) trunk.push(back(0.07 + (0.93 * i) / 44, fat(0.07 + (0.93 * i) / 44)));
  for (let i = 44; i >= 0; i--) trunk.push(back(0.07 + (0.93 * i) / 44, -fat(0.07 + (0.93 * i) / 44)));
  const tail = (p) => blob(p, whole(BARB).map(([u, v]) => barb([-u, v])));
  if (!pal) {
    // Only its shadow, which is one shape.
    ctx.fillStyle = color;
    ctx.fill(path((p) => {
      for (const { edge } of wings) line(p, edge);
      line(p, trunk);
      tail(p);
      blob(p, whole(HEAD).map(skull));
      horns(p, skull);
      legs(p, back, beat);
    }));
    ctx.restore();
    return;
  }
  // Where the light comes from, as the dragon sees it.
  const sun = [-0.52 * cos - 0.55 * sin, 0.52 * sin - 0.55 * cos, 0.66];
  const look = {
    eye, color, sun,
    line: pal.ink, dark: black(pal), light: white(pal),
    gloom: between(color, black(pal), 0.72), horn: between(color, white(pal), 0.84),
    // How far the pen leans to the lower right.
    lean: [0.2 * eye.pen * (cos + sin), 0.2 * eye.pen * (cos - sin)],
  };
  inked(ctx, path((p) => legs(p, back, beat)), color, look, 0.55);
  calves(ctx, back, beat, look);
  for (const w of wings) skin(ctx, w, look);
  inked(ctx, path(tail), color, look, 0.6);
  vane(ctx, barb, look);
  inked(ctx, path(line, trunk), color, look, 0.7);
  hide(ctx, back, look);
  plates(ctx, back, up, look);
  inked(ctx, path((p) => {
    for (const w of wings) claws(p, w);
    toes(p, back, beat);
  }), look.horn, look, 0.34);
  face(ctx, skull, clock, look);
  ctx.restore();
}

// A shape with a line around it, which is thicker where no light falls.
function inked(ctx, p, color, { line, lean, eye }, width) {
  ctx.strokeStyle = line;
  ctx.lineWidth = 1.5 * width * eye.pen;
  ctx.stroke(p);
  ctx.translate(...lean);
  ctx.stroke(p);
  ctx.translate(-lean[0], -lean[1]);
  ctx.fillStyle = color;
  ctx.fill(p);
}

// The skin of a wing: light falls through it, and it is dark behind the bones.
function skin(ctx, w, look) {
  const { eye, color, sun, dark, light, gloom, lean } = look;
  const { side, at, bone, front, edge, wrist, ends, to } = w;
  // How little light falls on the arm, and on the hand.
  const [arm, hand] = w.tilt.map((a) => clamp(0.92 - 1.2 * (sun[2] * Math.cos(a) - side * Math.sin(a) * sun[1])));
  const shade = (i) => (i < 3 ? hand : arm);
  const p = path(line, edge);
  inked(ctx, p, between(color, light, 0.3), look, 0.62);
  const tone = (i, from, far) => {
    ctx.beginPath();
    for (let j = 0; j <= 8; j++) ctx[j ? 'lineTo' : 'moveTo'](...at(i, 0.04 + j * 0.12, from));
    for (let j = 8; j >= 0; j--) ctx.lineTo(...at(i, 0.04 + j * 0.12, from + (far - from) * Math.sin(Math.PI * (0.16 + j * 0.095))));
    ctx.fill();
  };
  ctx.fillStyle = gloom;
  for (let i = 0; i < 4; i++) {
    ctx.globalAlpha = 0.14 + 0.36 * shade(i);
    tone(i, 0, 1);
    tone(i, 0, 0.55);
    tone(i, 0, 0.26);
  }
  ctx.fillStyle = light;
  for (let i = 0; i < 4; i++) {
    ctx.globalAlpha = 0.26 * (1 - shade(i));
    tone(i, 1, 0.62);
  }
  ctx.globalAlpha = 1;
  const go = (list) => list.forEach((spot, j) => ctx[j ? 'lineTo' : 'moveTo'](...spot));
  fine(ctx, 0.85, { ink: dark }, eye, () => {
    for (let i = 0; i < 4; i++) {
      // Hatching in the shade behind the bone.
      for (let j = 0; j < 64; j++) {
        const much = room(eye, 0.36, j);
        if (!much) continue;
        const t = 0.12 + j * 0.0134;
        const far = (0.16 + 0.3 * shade(i) + 0.1 * speck(j, i)) * much * Math.sin(Math.PI * (0.2 + 0.75 * t));
        go([at(i, t, 0), at(i, t + 0.012, far * 0.5), at(i, t + 0.035, far)]);
      }
      // Creases hang between the bones like garlands.
      for (const [t, u, size] of [[0.9, 1, 4], [0.78, 0.9, 2], [0.64, 0.7, 1.2], [0.5, 0.5, 1]]) {
        const much = u * eye.see(size, 4, 9);
        if (much) go([0, 1, 2, 3, 4, 5, 6].map((j) => at(i, t, 1 - (j / 6) * much)));
      }
      // Veins run back from the bone.
      const much = eye.see(1, 3.4, 5.5);
      if (much) for (let j = 0; j < 6; j++) {
        const t = 0.3 + j * 0.1;
        const u = (0.5 + 0.3 * speck(j, i + 9)) * much;
        go([at(i, t, 0), at(i, t + 0.03, u * 0.4), at(i, t + 0.1, u * 0.75), at(i, Math.min(0.99, t + 0.2), u)]);
      }
    }
    // The skin before the arm hangs in folds.
    for (let j = 1; j < 24; j++) {
      const much = room(eye, 0.62, j) * (0.4 + 0.3 * speck(j, 3));
      const arm = to(j < 12 ? blend(SHOULDER, ELBOW, j / 12) : blend(ELBOW, WRIST, j / 12 - 1));
      if (much) go([front(j / 24), blend(front(j / 24), arm, much)]);
    }
  });
  // The bones: the fingers with their joints, and the arm over them.
  const knob = eye.see(0.6, 1.4, 3);
  inked(ctx, path((q) => {
    for (const [c, tip] of ends.toReversed()) tusk(q, wrist, c, tip, 0.68, 0.14);
    if (knob) for (let i = 0; i < 4; i++) round(...bone(i, 0.46), 0.5 + 0.24 * knob)(q);
  }), color, look, 0.3);
  const full = eye.see(0.6, 2, 4);
  ctx.fillStyle = gloom;
  ctx.globalAlpha = 0.6 * full;
  const below = ([a, b], k) => [a + (lean[0] * k) / eye.pen, b + (lean[1] * k) / eye.pen];
  if (full) ctx.fill(path((q) => {
    for (const [c, tip] of ends) tusk(q, below(blend(wrist, c, 0.1), 0.9), below(c, 0.3), blend(c, tip, 0.9), 0.3, 0.05);
  }));
  ctx.globalAlpha = 1;
  const sleeve = ARM.map(to);
  inked(ctx, path(blob, sleeve), color, look, 0.42);
  // It is dark below, where it is turned from the light.
  ctx.fillStyle = gloom;
  ctx.globalAlpha = 0.34 + 0.4 * arm;
  ctx.fill(path(blob, [...sleeve.slice(6), to([-2.6, 5]), to([-4, 9.6]), to([0.4, 14.2])]));
  ctx.globalAlpha = 1;
  fine(ctx, 0.85, { ink: dark }, eye, () => {
    for (let j = 1; j < 28; j++) {
      const much = room(eye, 0.55, j) * (0.6 + 0.5 * speck(j, 5));
      const [u, v] = j < 14 ? blend([-5.6, 2], [-6.6, 10], j / 14) : blend([-5.6, 11.1], [3, 18], j / 14 - 1);
      if (much) go([to([u, v]), to([u + 2.1 * much, v - (j < 14 ? 0 : 1.2 * much)])]);
    }
  });
}

// Claws: two at the bend of the wing, and one at every tip.
function claws(ctx, { to, ends, bone }) {
  tusk(ctx, to([4, 16.4]), to([7, 17.2]), to([8.2, 20.4]), 0.62);
  tusk(ctx, to([4, 17.4]), to([6, 19.4]), to([6, 22.2]), 0.5);
  ends.forEach(([, tip], i) => {
    const [a, b] = [bone(i, 0.97), bone(i, 1)];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const far = Math.hypot(dx, dy);
    tusk(ctx, a, tip, [tip[0] + (dx / far) * 1.8 - 0.5, tip[1] + (dy / far) * 1.8], 0.36);
  });
}

// Its hind legs trail behind the wings as it flies, and paddle a little: a thigh, a
// knee that is turned out, and a thin shank. First comes the side that is further out.
const LEG = [[-1, 1.2], [2.4, 3.2], [5.6, 4.4], [7.2, 4], [9.4, 2.7], [12.2, 2.3], [12.2, 1.1], [9.4, 1.2], [7, 1.3], [5, 0.2], [2.4, -1.4], [-1, -1.6]];
const leg = (back, side, beat) => {
  const go = placed(back(0.5, side * 2.4), back(0.5, side * 2.4), back(0.68, side * (5 + 0.35 * beat * side)));
  return ([u, v]) => go([u, -side * v]);
};
function legs(ctx, back, beat) {
  for (const side of [-1, 1]) blob(ctx, LEG.map(leg(back, side, beat)));
}
function calves(ctx, back, beat, { eye, gloom, dark, sun }) {
  for (const side of [-1, 1]) {
    const go = leg(back, side, beat);
    // The half that is turned from the light.
    const out = side * sun[1] < 0;
    ctx.fillStyle = gloom;
    ctx.globalAlpha = 0.55;
    ctx.fill(path(blob, [...(out ? LEG.slice(0, 6) : LEG.slice(6)), ...(out ? [[9, 2], [5.6, 2.6], [2, 1]] : [[2, 0.6], [5.6, 2.2], [9, 1.9]])].map(go)));
    ctx.globalAlpha = 1;
    fine(ctx, 0.85 * eye.see(1, 2, 4), { ink: dark }, eye, () => {
      for (let i = 0; i < 9; i++) bend(ctx, [[6.6 + i * 0.6, 3.9 - i * 0.2], [7 + i * 0.6, 2.8 - i * 0.12], [6.6 + i * 0.6, 1.5]].flatMap(go));
      bend(ctx, [[1, -1.4], [3.6, 0.6], [5.6, 3.2]].flatMap(go));
    });
  }
}
function toes(ctx, back, beat) {
  for (const side of [-1, 1]) {
    const go = leg(back, side, beat);
    for (const k of [-1, 0, 1]) tusk(ctx, go([12, 1.7 + k * 0.6]), go([13.4, 1.7 + k * 1.4]), go([15 - 0.5 * Math.abs(k), 1.7 + k * 1.6]), 0.42);
  }
}

// The barb at the end of its tail: one half is in the shade, and ribs run through it.
function vane(ctx, go, { eye, gloom, dark, light, sun }) {
  for (const side of [-1, 1]) {
    const away = side * (go([0, 1])[1] - go([0, 0])[1]) * sun[1] + side * (go([0, 1])[0] - go([0, 0])[0]) * sun[0] < 0;
    ctx.fillStyle = away ? gloom : light;
    ctx.globalAlpha = away ? 0.6 : 0.16;
    ctx.fill(path(blob, [[1.2, 0], ...BARB.slice(1), [-8.4, 0], [-3, 0]].map(([u, v]) => go([-u, side * v]))));
  }
  fine(ctx, 0.9, { ink: dark }, eye, () => {
    bend(ctx, [[-1.4, 0], [3, 0], [8, 0]].flatMap(go));
    for (const side of [-1, 1]) for (let i = 0; i < 12; i++) {
      const much = room(eye, 0.62, i);
      if (much) bend(ctx, [[0.2 + i * 0.56, 0], [-0.1 + i * 0.5, side * (1.4 - i * 0.1) * much], [-0.9 + i * 0.56, side * (3 - i * 0.24) * much]].flatMap(go));
    }
  });
}

// Its flanks, one in the light and one in the shade, and the scales on them.
function hide(ctx, back, { eye, sun, dark, light, gloom: deep }) {
  const near = eye.see(1, 3, 5);
  for (const side of [-1, 1]) {
    const gloom = clamp(0.45 - 0.75 * side * sun[1]);
    for (const [from, much] of gloom > 0.45 ? [[0.2, 0.4], [0.55, 0.5]] : [[0.5, 0.2]]) {
      ctx.fillStyle = gloom > 0.45 ? deep : light;
      ctx.globalAlpha = much * Math.abs(gloom - 0.45) * 1.8;
      ctx.beginPath();
      for (let i = 0; i <= 30; i++) ctx.lineTo(...back(0.1 + i * 0.03, side * fat(0.1 + i * 0.03)));
      for (let i = 30; i >= 0; i--) ctx.lineTo(...back(0.1 + i * 0.03, side * fat(0.1 + i * 0.03) * from));
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // The strokes of the pen follow the round of the body.
    fine(ctx, 0.85, { ink: dark }, eye, () => {
      for (let i = 0; i < 128; i++) {
        const t = 0.13 + i * 0.0066;
        const much = room(eye, 0.44, i) * gloom * (0.5 + 0.3 * speck(i, side)) * (1 - 0.6 * near);
        if (much < 0.08) continue;
        const w = side * fat(t);
        ctx.moveTo(...back(t, w));
        ctx.quadraticCurveTo(...back(t - 0.008, w * (1 - much * 0.5)), ...back(t, w * (1 - much)));
      }
    });
  }
  // Scales lie over each other like tiles.
  fine(ctx, near, { ink: dark }, eye, () => {
    for (let i = 0; i < 52; i++) {
      const t = 0.125 + i * 0.0155;
      const wide = Math.min(fat(t), fat(t + 0.02));
      const many = Math.max(1, Math.round(wide / 1.05));
      const w = wide / many;
      for (const side of [-1, 1]) for (let j = 0; j < many; j++) {
        const v = (j + (i % 2) / 2) * w;
        if (v + w > wide || (v / wide < 0.5 + 0.9 * side * sun[1] && speck(i, j * side) > 0.3)) continue;
        ctx.moveTo(...back(t, side * v));
        ctx.quadraticCurveTo(...back(t + 0.02, side * (v + w * 0.5)), ...back(t, side * (v + w)));
      }
    }
  });
}

// Plates stand along its back, larger over the shoulders. Each is before the next.
function plates(ctx, back, up, look) {
  const { eye, color, light, gloom } = look;
  const all = Array.from({ length: 27 }, (_, i) => {
    const t = 0.15 + i * 0.0305;
    const k = 0.62 + 0.85 * Math.exp(-(((t - 0.36) / 0.2) ** 2));
    const [x, y] = back(t + 0.026);
    return [back(t - 0.01 * k), back(t + 0.008, 0.8 * k), back(t + 0.008, -0.8 * k), [x + up[0] * 3.4 * k, y + up[1] * 3.4 * k]];
  });
  inked(ctx, path((p) => {
    for (const [front, left, right, tip] of all) line(p, [front, left, tip, right]);
  }), between(color, light, 0.66), look, 0.3 * eye.see(1, 1, 4));
  // The half that is turned away.
  ctx.fillStyle = gloom;
  ctx.globalAlpha = 0.45;
  const low = up[1] < 0 ? 1 : 2;
  ctx.fill(path((p) => {
    for (const one of all) line(p, [blend(one[0], one[low], 0.6), one[3], one[low]]);
  }));
  ctx.globalAlpha = 1;
}

// Spikes behind the jaw, and the great horns.
const HORNS = [[[-6.2, 2.8], [-7.6, 4.1], [-9.6, 4.5], 0.55], [[-5.2, 1.4], [-11, 0.6], [-16.4, 5], 0.95]];
function horns(ctx, go) {
  for (const side of [-1, 1]) for (const [a, c, b, w] of HORNS) tusk(ctx, ...[a, c, b].map(([u, v]) => go([u, side * v])), w);
}

const SCALY = [[-2.2, 0], [-2.9, 0.24], [-3.6, 0], [-4.3, 0.24], [-5, 0], [-5.7, 0.26], [-6.4, 0], [-7.1, 0.28], [-7.1, 0.76], [-7.8, 0], [-7.8, 0.52], [-8.5, 0.28], [-8.5, 0.76], [-5.6, 2.74], [-6.3, 2.74], [-7, 2.5], [-7.7, 2.3]];

// The head: brows, nostrils, and eyes that blink now and then.
function face(ctx, go, clock, look) {
  const { eye, color, dark, light, sun } = look;
  const put = (list, side) => list.flatMap(([u, v]) => go([u, side * v]));
  const sides = (draw) => path((p) => {
    for (const side of [-1, 1]) draw(p, side);
  });
  const skull = path((p) => blob(p, whole(HEAD).map(go)));
  inked(ctx, skull, color, look, 0.6);
  // The side away from the light.
  const side = sun[1] < 0 ? 1 : -1;
  ctx.fillStyle = dark;
  ctx.globalAlpha = 0.5 * Math.abs(sun[1]);
  ctx.fill(path((p) => soft(p, [...put(HEAD, side), ...put([[-8, 0.9], [-5, 1.2], [-2, 0.5]], side)])));
  ctx.globalAlpha = 1;
  inked(ctx, path(horns, go), look.horn, look, 0.34);
  // The brows, which run into a ridge along the snout.
  inked(ctx, sides((p, k) => soft(p, put([[-1.9, 0.35], [-3.2, 1.1], [-4.4, 2.1], [-6.2, 2.5], [-6.6, 1.5], [-5, 0.9], [-3.4, 0.35]], k))), between(color, light, 0.22), look, 0.26);
  const shut = (clock * 0.23) % 1 > 0.97;
  if (!shut) {
    inked(ctx, sides((p, k) => soft(p, put([[-5.1, 1.75], [-5.1, 1.75], [-4.2, 1.1], [-3.1, 1.3], [-3.1, 1.3], [-4, 2.05]], k))), HOT[2], look, 0.24);
    ctx.fillStyle = dark;
    const slit = eye.see(1, 2, 4);
    if (slit) ctx.fill(sides((p, k) => soft(p, put([[-4.05, 1.25], [-4.3, 1.6], [-4.15, 1.95], [-3.9, 1.6]].map(([u, v]) => [mix(-4.1, u, slit), mix(1.6, v, slit)]), k))));
  }
  ctx.fillStyle = dark;
  ctx.fill(sides((p, k) => round(...go([-0.85, k * 0.8]), 0.27, 0.27)(p)));
  // Small scales between the brows and on the jaws.
  fine(ctx, 0.8 * eye.see(1, 4, 7), { ink: dark }, eye, () => {
    for (const k of [-1, 1]) for (const [u, v] of SCALY) bend(ctx, put([[u, v - 0.24], [u - 0.42, v], [u, v + 0.24]], k));
  });
  fine(ctx, eye.see(1, 2.5, 5), { ink: dark }, eye, () => {
    for (const k of [-1, 1]) {
      if (shut) bend(ctx, put([[-5.1, 1.75], [-4.1, 1.9], [-3.1, 1.3]], k));
      // Rings on the horns, and the lines of the snout.
      for (let i = 0; i < 9; i++) {
        const t = 0.1 + i * 0.09;
        const s = 1 - t;
        const [a, b] = [0, 1].map((n) => HORNS[1][0][n] * s * s + 2 * HORNS[1][1][n] * t * s + HORNS[1][2][n] * t * t);
        bend(ctx, put([[a + 0.3, b - s], [a - 0.3, b], [a, b + s]], k));
      }
      bend(ctx, put([[-1.5, 0.9], [-0.9, 1.25], [-0.3, 0.9]], k));
      for (let i = 0; i < 4; i++) bend(ctx, put([[-1.6 - i * 0.4, 1.25], [-1.5 - i * 0.4, 0.95], [-1.7 - i * 0.4, 0.6]], k));
      for (let i = 0; i < 5; i++) bend(ctx, put([[-6.6 - i * 0.4, 2.7 - i * 0.2], [-7 - i * 0.4, 2.3 - i * 0.2], [-6.8 - i * 0.4, 1.9 - i * 0.2]], k));
    }
  });
}

// What the dragon breathes, from its mouth to where it looks: `s` is its size, and
// `t` goes from 0 to 1 while it lasts.
export function breathe(ctx, [x, y], [tx, ty], s, t, clock, pal) {
  const eye = sight(s, s, 0, unit(ctx));
  const [dx, dy] = [tx - x, ty - y];
  // It shoots ahead, and in the end it leaves the mouth and burns out.
  const reach = 1 - (1 - Math.min(1, t * 2.9)) ** 2;
  const gone = ease((t - 0.62) / 0.38);
  const long = (Math.hypot(dx, dy) / s) * reach;
  const wide = (1.6 + 0.2 * long) * (1 - 0.45 * gone);
  const much = clamp((1 - t) * 6);
  const mid = (0.55 + 0.3 * gone) * reach;
  glow(ctx, x + dx * mid, y + dy * mid, long * s * 0.8, pal, 0.75 * reach * (1 - gone));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.scale(s, s);
  ctx.lineJoin = ctx.lineCap = 'round';
  for (const [i, k] of [1, 0.68, 0.38].entries()) {
    // What is hottest burns out first.
    const size = k * (1 - gone * 0.5 * i);
    const from = 0.78 * gone + 0.05 * i * gone;
    const p = path(blast, { from: long * from, long: long * (0.6 + 0.4 * k - from), wide, k: size }, clock - i * 0.23);
    ctx.globalAlpha = much * [0.84, 0.92, 1][i];
    ctx.fillStyle = HOT[i];
    ctx.fill(p);
    if (i === 2) continue;
    ctx.strokeStyle = i ? HOT[0] : between(HOT[0], black(pal), 0.7);
    ctx.lineWidth = i ? eye.hair * 1.4 : 0.55 * eye.pen;
    ctx.stroke(p);
  }
  // Lines in it, as it rushes on, and sparks ahead of it.
  fine(ctx, much * 0.7 * (1 - gone), { ink: HOT[0] }, eye, () => {
    for (let i = 0; i < 18; i++) {
      const go = (clock * 1.7 + speck(i, 3)) % 1;
      const v = (speck(i, 7) - 0.5) * 1.1;
      const on = (u) => [mix(0.78 * gone, 1, u) * long, v * wide * u ** 1.2 + Math.sin(u * 9 - clock * 12 + i) * 0.3];
      bend(ctx, [0, 0.07, 0.14].flatMap((d) => on(0.1 + 0.6 * go + d)));
    }
  }, 1.6);
  ctx.globalAlpha = much;
  ctx.fillStyle = HOT[1];
  ctx.fill(path((p) => {
    for (let i = 0; i < 16; i++) {
      const go = (clock * 1.1 + i * 0.37) % 1;
      const luck = speck(Math.floor(clock * 1.1 + i * 0.37), i);
      round(long * (0.72 + 0.5 * go), (luck - 0.5) * 2.6 * wide * (0.7 + 0.6 * go), (0.35 + 0.5 * speck(i, 2)) * (1 - go))(p);
    }
  }));
  ctx.restore();
  ctx.globalAlpha = 1;
}

// Fire out of a narrow mouth. It rolls on in waves, tongues leave it along both sides,
// and more of them lick ahead. Each bends over at its tip.
function blast(ctx, { from, long, wide, k }, clock) {
  const half = (u) => wide * k * (0.07 + 0.93 * u ** 1.1);
  const sway = (u) => Math.sin(u * 5 - clock * 9) * wide * 0.09 * u;
  const edge = (u, side) => [from + u * long, sway(u) + side * half(u) * (1 + 0.1 * Math.sin(u * 14 - clock * 17 + side * 1.7))];
  let last = edge(0, -1);
  const lick = (tip, next, curl) => {
    ctx.bezierCurveTo(mix(last[0], tip[0], 0.5), last[1], mix(last[0], tip[0], 0.72), tip[1] + curl, ...tip);
    ctx.bezierCurveTo(mix(next[0], tip[0], 0.62), tip[1] + curl * 1.1 + (next[1] - tip[1]) * 0.2, mix(next[0], tip[0], 0.1), mix(next[1], tip[1], 0.3), ...next);
    last = next;
  };
  // The tongues of one side, from the mouth on. They run along it and go out.
  const flank = (side) => [0, 1, 2].map((i) => {
    const go = clock * 1.5 + (i + (side > 0 ? 0.5 : 0)) / 3;
    const u = 0.1 + 0.6 * (go - Math.floor(go));
    return [u, Math.sin((Math.PI * (u - 0.1)) / 0.6)];
  }).sort((a, b) => a[0] - b[0]);
  const leave = (side, [u, size]) => {
    const [x, y] = edge(u + 0.04 + 0.16 * size, side);
    return [x, y + side * half(u) * 0.5 * size];
  };
  ctx.moveTo(...last);
  for (const one of flank(-1)) {
    last = edge(one[0] - 0.1, -1);
    ctx.lineTo(...last);
    lick(leave(-1, one), edge(one[0] + 0.06, -1), -half(one[0]) * 0.16 * one[1]);
  }
  last = edge(0.76, -1);
  ctx.lineTo(...last);
  TONGUES.forEach(([v, high], i) => {
    const far = 0.1 + 0.27 * high * (1 + 0.35 * Math.sin(clock * (7 + i * 1.3) + i * 2.4));
    const tip = [from + long * (0.78 + far), sway(1) + v * 1.35 * wide * k + Math.sin(clock * 5 + i * 1.9) * wide * k * 0.08];
    const next = TONGUES[i + 1];
    const dip = next ? [from + long * (0.72 + 0.06 * Math.sin(clock * 6 + i * 3)), sway(0.9) + ((v + next[0]) / 2) * 1.2 * wide * k] : edge(0.76, 1);
    lick(tip, dip, wide * k * (0.1 * Math.sign(v) + 0.1 * Math.sin(clock * 6.5 + i * 2.1)));
  });
  for (const one of flank(1).reverse()) {
    last = edge(one[0] + 0.06, 1);
    ctx.lineTo(...last);
    const [tip, next] = [leave(1, one), edge(one[0] - 0.1, 1)];
    const curl = half(one[0]) * 0.16 * one[1];
    ctx.bezierCurveTo(mix(last[0], tip[0], 0.1), mix(last[1], tip[1], 0.3), mix(last[0], tip[0], 0.62), tip[1] + curl * 1.1 + (last[1] - tip[1]) * 0.2, ...tip);
    ctx.bezierCurveTo(mix(next[0], tip[0], 0.72), tip[1] + curl, mix(next[0], tip[0], 0.5), next[1], ...next);
  }
  ctx.lineTo(...edge(0, 1));
  ctx.closePath();
}
