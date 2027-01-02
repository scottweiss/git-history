// Camps, banners and battles, and the smoke of a mountain that never gets a rest.

import { BLADES, CLOSE, HOT, SHIELD, asDrawn, asSign, bend, between, blend, fine, fire, form, gear, horse, inSight, light, pace, parts, path, put, round, shadow, shine, sight, soft, stick, tone, unit, wheel, within } from './figures.js';
import { along } from './grid.js';
import { dice, hash } from './noise.js';
import { TAU, clamp, mix } from './numbers.js';
import { lash, speck, spread, stroke, trace } from './pen.js';
import { face, man } from './people.js';

const HOUR = 36e5;

// A round tent, `r` wide to either side. Its cloth hangs from the pole to the
// ground: `u` goes across it from -1 to 1, and `t` down it from 0 to 1.
const canvasAt = (r) => (u, t) => [u * r * (0.4 * t * (1 - t) + t * t), -r * (1.35 * (1 - t) ** 2 + 1.2 * t * (1 - t)) + r * 0.17 * t * t * Math.sqrt(Math.max(0, 1 - u * u))];

// From afar it is two triangles.
function tentSign(ctx, dx, dy, r, color, pal) {
  ctx.beginPath();
  ctx.moveTo(dx - r, dy);
  ctx.quadraticCurveTo(dx - r * 0.2, dy - r * 0.6, dx, dy - r * 1.35);
  ctx.quadraticCurveTo(dx + r * 0.2, dy - r * 0.6, dx + r, dy);
  ctx.closePath();
  ctx.fillStyle = pal.card;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(dx, dy - r * 1.35);
  ctx.lineTo(dx - r * 0.24, dy);
  ctx.lineTo(dx + r * 0.34, dy);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function tent(ctx, r, seed, color, pal, eye) {
  const [near, close] = [eye.see(r, 8, 13), eye.see(r, 17, 27)];
  const luck = (i) => speck(seed, i);
  const at = canvasAt(r);
  const down = (u, from, to, n = 5) => Array.from({ length: n + 1 }, (_, i) => at(u, mix(from, to, i / n))).flat();
  const across = (t, from, to, n = 10) => Array.from({ length: n + 1 }, (_, i) => at(mix(from, to, i / n), t)).flat();
  const ropes = (list) => {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = eye.px * 0.6;
    ctx.beginPath();
    for (const [u, x, y] of list) {
      ctx.moveTo(...at(u, 0.6));
      ctx.lineTo(x * r, y * r);
    }
    ctx.stroke();
  };

  shadow(ctx, r * 0.5, r * 0.06, r * 1.2, pal, eye);
  // Ropes run to pegs behind it, and later to others in front.
  ropes([[-0.98, -1.34, 0.02], [0.98, 1.36, 0.04]]);
  const cloth = path((p) => {
    p.moveTo(-r, 0);
    p.quadraticCurveTo(-r * 0.2, -r * 0.6, 0, -r * 1.35);
    p.quadraticCurveTo(r * 0.2, -r * 0.6, r, 0);
    p.quadraticCurveTo(r * 0.55, r * 0.17, 0, r * 0.17);
    p.quadraticCurveTo(-r * 0.55, r * 0.17, -r, 0);
    p.closePath();
  });
  form(ctx, cloth, pal.card, pal, eye, 1, r * 0.07);
  // The way in, in the color of the house.
  const [a, b] = [-0.24, 0.34];
  ctx.fillStyle = color;
  ctx.fill(path((p) => {
    trace(p, down(a, 0, 1));
    trace(p, down(b, 1, 0), true);
    p.closePath();
  }));

  within(ctx, cloth, () => {
    // Shade under the slope on the right.
    ctx.fillStyle = pal.shade;
    ctx.beginPath();
    trace(ctx, down(0.5, 0.05, 1));
    trace(ctx, down(1.1, 1, 0), true);
    ctx.fill();
    // The cloth is sewn from strips.
    fine(ctx, near, pal, eye, () => {
      for (const u of [-0.86, -0.56, 0.62, 0.86, a, b]) trace(ctx, down(u, 0.03, 1));
    }, 1.3);
    fine(ctx, close, pal, eye, () => {
      // Creases run down from the pole, close together where it is dark.
      for (let i = 0; i < 46; i++) {
        const u = 0.42 + 0.58 * Math.sqrt(spread(i));
        const from = 0.22 + 0.5 * speck(i, seed);
        trace(ctx, down(u, from, Math.min(1, from + 0.2 + 0.5 * speck(seed, i))));
      }
      for (let i = 0; i < 12; i++) {
        const u = -0.96 + 0.66 * spread(i);
        trace(ctx, down(u, 0.86 - 0.2 * speck(i, seed + 5), 1, 2));
      }
      // It sags a little between the seams.
      for (const [u, v] of [[-0.84, -0.58], [-0.54, -0.28], [0.38, 0.6], [0.64, 0.84]]) for (const t of [0.72, 0.84]) {
        const [p, q] = [at(u, t), at(v, t)];
        bend(ctx, [p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + r * 0.05, q[0], q[1]]);
      }
    });
  });

  // The curtains are open, and one can look inside.
  const inside = path((p) => {
    p.moveTo(...at((a + b) / 2, 0.44));
    p.quadraticCurveTo(...at(-0.1, 0.72), ...at(-0.15, 1));
    p.lineTo(...at(0.24, 1));
    p.quadraticCurveTo(...at(0.12, 0.76), ...at((a + b) / 2, 0.44));
    p.closePath();
  });
  ctx.fillStyle = pal.ink;
  ctx.fill(inside);
  // A bed that is rolled up.
  if (close) within(ctx, inside, () => parts(ctx, [['card', [r * -0.06, r * 0.09, r * -0.06, r * -0.05, r * 0.02, r * -0.1, r * 0.2, r * -0.08, r * 0.24, 0, r * 0.22, r * 0.1], [[r * 0.02, r * -0.1, r * 0.05, 0, r * 0.03, r * 0.1], [r * 0.12, r * -0.09, r * 0.15, 0, r * 0.13, r * 0.1]]]], color, pal, eye, { size: r, width: 0.4 }));
  fine(ctx, near, pal, eye, () => {
    for (const [u, v] of [[-0.21, -0.2], [-0.17, -0.17], [0.27, 0.27], [0.31, 0.3]]) bend(ctx, [...at(u * 0.6 + 0.03, 0.5), ...at(u, 0.75), ...at(v, 1)]);
  }, 1.2);
  // A trimmed edge goes around, where the ropes are tied.
  form(ctx, path((p) => {
    trace(p, across(0.52, -1, 1));
    p.lineTo(...at(1, 0.6));
    for (let i = 14; i > 0; i--) {
      const [u, v] = [i / 7 - 1, (i - 1) / 7 - 1];
      p.quadraticCurveTo(...at(u - 0.02, 0.7), ...at((u + v) / 2, 0.68));
      p.quadraticCurveTo(...at(v + 0.02, 0.7), ...at(v, 0.6));
    }
    p.closePath();
  }), luck(1) < 0.6 ? color : pal.card, pal, eye, 0.5);
  fine(ctx, close, pal, eye, () => trace(ctx, across(0.56, -1, 1)));
  if (close && luck(2) < 0.5) {
    // A patch, neatly sewn on.
    ctx.save();
    ctx.translate(...at(-0.62, 0.86));
    ctx.rotate(-0.4 + 0.5 * luck(3));
    ctx.globalAlpha = close;
    form(ctx, path((p) => p.rect(-r * 0.09, -r * 0.09, r * 0.18, r * 0.17)), pal.card, pal, eye, 0.3);
    fine(ctx, close, pal, eye, () => {
      for (const v of [-0.06, 0, 0.06]) for (const side of [-0.09, 0.09]) {
        trace(ctx, [v * r, (side - 0.025) * r, v * r, (side + 0.025) * r]);
        trace(ctx, [(side - 0.025) * r, v * r, (side + 0.025) * r, v * r]);
      }
    });
    ctx.restore();
  }
  // Around once more, as seams and shade lie on the line.
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = eye.pen;
  ctx.stroke(cloth);
  // The pole comes out on top.
  stick(ctx, [0, -r * 1.33, 0, -r * 1.62], 0.22, pal, eye);
  ropes([[-0.62, -1.02, 0.34], [0.72, 1.12, 0.36]]);
  for (const [x, y] of [[-1.34, 0.02], [1.36, 0.04], [-1.02, 0.34], [1.12, 0.36]]) stick(ctx, [x * r + 0.1 * Math.sign(x), y * r - 0.35, x * r - 0.06 * Math.sign(x), y * r + 0.22], 0.24, pal, eye);
}

// A pennon at the top of the pole of a tent, `t` through its wave.
function pennon(ctx, r, t, color, pal, eye) {
  const at = (u, v) => [u * r * 0.62, -r * 1.6 + v * r + Math.sin(t * TAU - u * 4) * 0.05 * r * u];
  form(ctx, path((p) => {
    for (let i = 0; i <= 6; i++) p.lineTo(...at(i / 6, (0.1 * i) / 6));
    for (let i = 6; i >= 0; i--) p.lineTo(...at(i / 6, 0.26 - (0.16 * i) / 6));
    p.closePath();
  }), color, pal, eye, 0.5);
  form(ctx, path(round(0, -r * 1.65, 0.36)), pal.card, pal, eye, 0.4);
}

// A ring of stones with logs in it. What is in front of the fire is drawn later.
function hearth(ctx, front, cold, pal, eye) {
  const stones = front ? [0.35, 0.95, 1.6, 2.2, 2.8] : [3.5, 4.1, 4.7, 5.3, 5.9];
  if (front) {
    const logs = [['pale', [-3.0, 0.5, -3.0, 0.5, -2.9, -0.1, 1.9, -1.3, 1.9, -1.3, 2.1, -0.8, 2.1, -0.8], [[-2.4, 0.2, 1.4, -0.8], [-1.6, 0.2, 0.6, -0.35]]], ['card', round(-2.96, 0.2, 0.26, 0.34), [[-3.0, 0.1, -2.9, 0.3]]], ['soft', [3.0, 0.7, 3.0, 0.7, 3.1, 0.1, -1.5, -1.2, -1.5, -1.2, -1.7, -0.7, -1.7, -0.7], [[2.6, 0.4, -1.1, -0.8], [1.6, 0.36, 0, -0.1]]], ['card', round(3.04, 0.4, 0.28, 0.36), [[3.0, 0.3, 3.1, 0.5]]]];
    parts(ctx, logs, pal.soft, pal, eye, { size: 5, width: 0.45 });
    if (cold) {
      // Ash, and black ends.
      ctx.fillStyle = pal.ink;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      soft(ctx, [-0.9, -0.5, 0, -1.1, 0.9, -0.6, 0.7, 0, 0, 0.1, -0.8, 0]);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  for (const a of stones) {
    const [x, y] = [Math.cos(a) * 3.4, 0.3 + Math.sin(a) * 1.05];
    const w = 0.62 + 0.22 * speck(a, 4);
    form(ctx, path(soft, [x - w, y + 0.3, x - w * 0.8, y - 0.4, x, y - 0.62, x + w * 0.9, y - 0.3, x + w, y + 0.3, x, y + 0.46]), tone('stone', pal), pal, eye, 0.42);
    fine(ctx, eye.see(1.2, 4, 7), pal, eye, () => {
      for (let i = 0; i < 3; i++) {
        ctx.moveTo(x + w * (0.8 - i * 0.24), y + 0.26);
        ctx.lineTo(x + w * (0.9 - i * 0.24), y - 0.18);
      }
    });
  }
}

// A kettle that hangs from three poles.
function kettle(ctx, pal, eye) {
  for (const l of [[-3.5, 0.9, 0.3, -9.6], [3.7, 0.7, -0.3, -9.6], [0.9, -0.9, 0, -9.4]]) stick(ctx, l, 0.3, pal, eye);
  fine(ctx, 1, pal, eye, () => {
    bend(ctx, [0, -9, 0.06, -7, 0, -5.9]);
    bend(ctx, [-1.1, -4.9, -0.8, -5.9, 0, -6.1, 0.8, -5.9, 1.1, -4.9]);
  }, 1.7);
  parts(ctx, [['ink', [-1.2, -5.0, -1.2, -5.0, 1.2, -5.0, 1.2, -5.0, 1.36, -3.9, 0.7, -3.1, -0.7, -3.1, -1.36, -3.9]], ['soft', round(0, -5.0, 1.24, 0.34)]], pal.soft, pal, eye, { size: 3 });
  // Light on its belly.
  ctx.strokeStyle = pal.card;
  ctx.lineWidth = eye.px * 0.8;
  ctx.beginPath();
  bend(ctx, [-1.0, -4.5, -1.02, -3.9, -0.7, -3.5]);
  bend(ctx, [-0.74, -4.5, -0.74, -4.1, -0.6, -3.8]);
  ctx.stroke();
}

// The road to the capital is cut: this will not merge as it stands.
export function cross(ctx, x, y, r, pal) {
  const near = clamp((r * unit(ctx) - 10) / 8);
  const thin = mix(1, 0.72, near);
  for (const [w, color] of [[5.2, pal.card], [2.6, pal.blood]]) {
    if (near && color === pal.blood) break;
    ctx.strokeStyle = color;
    ctx.lineWidth = (w * r * thin) / 6;
    ctx.beginPath();
    ctx.moveTo(x - r, y - r);
    ctx.lineTo(x + r, y + r);
    ctx.moveTo(x + r, y - r);
    ctx.lineTo(x - r, y + r);
    ctx.stroke();
  }
  // Up close one can see that it was put there with two strokes of a brush.
  if (!near) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  const eye = sight(r);
  put(ctx, eye, `cross ${pal.blood}`, 0, 0, [-1.6, -1.6, 1.6, 1.6], (pen) => {
    for (const side of [-1, 1]) brush(pen, side, 0.24 * thin, near, pal, eye);
  });
  ctx.restore();
}

// It starts round and full, and ends where the bristles part.
const BRUSH = [[-1.06, -0.5], [-0.9, -1.15], [-0.4, -1.1], [0.2, -0.85], [0.7, -0.75], [1.18, -0.55], [1.18, -0.55], [0.96, -0.2], [1.1, 0], [1.1, 0], [0.94, 0.25], [1.2, 0.5], [1.2, 0.5], [0.8, 0.85], [0.2, 0.95], [-0.4, 1.05], [-0.9, 1.1], [-1.1, 0.5]];
function brush(ctx, side, w, near, pal, eye) {
  const line = (points) => points.flatMap(([t, off]) => [side * (t - off * w), t + off * w]);
  ctx.fillStyle = pal.blood;
  ctx.fill(path(soft, line(BRUSH)));
  // The paper shines through where the brush ran dry.
  ctx.strokeStyle = pal.card;
  ctx.lineWidth = 0.8 * eye.px;
  ctx.globalAlpha = 0.75 * near;
  ctx.beginPath();
  for (const [a, b, off] of [[0.42, 0.98, -0.36], [0.62, 0.9, 0.3], [0.24, 0.6, 0.55], [0.7, 1.06, 0.62], [-0.2, 0.2, -0.6]]) trace(ctx, line([[a, off], [b, off * 0.9]]));
  ctx.stroke();
  ctx.strokeStyle = pal.ink;
  ctx.globalAlpha = 0.5 * near;
  ctx.beginPath();
  bend(ctx, line([[-0.9, 1.05], [-0.4, 0.95], [0.2, 0.86], [0.8, 0.76]]));
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function sigil(ctx, kind, x, y, r, color, { pal, eye } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 0.42;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  const rays = kind === 'star' ? 5 : 8;
  const spike = (i, far) => [Math.cos((i / rays) * Math.PI - Math.PI / 2) * r * far, Math.sin((i / rays) * Math.PI - Math.PI / 2) * r * far];
  const low = kind === 'star' ? 0.42 : 0.58;
  let line = true;
  if (kind === 'chevron') {
    ctx.moveTo(-r, r * 0.6);
    ctx.lineTo(0, -r * 0.5);
    ctx.lineTo(r, r * 0.6);
  } else if (kind === 'cross') {
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
  } else if (kind === 'pale') {
    for (const dx of [-0.6, 0.6]) {
      ctx.moveTo(dx * r, -r);
      ctx.lineTo(dx * r, r);
    }
  } else if (kind === 'bend') {
    ctx.moveTo(-r, -r * 0.9);
    ctx.lineTo(r, r * 0.9);
  } else if (kind === 'ring') {
    ctx.arc(0, 0, r * 0.7, 0, TAU);
  } else {
    line = false;
    if (kind === 'moon') {
      ctx.arc(0, 0, r * 0.9, 0.9, TAU - 0.9);
      ctx.quadraticCurveTo(-r * 0.5, 0, Math.cos(0.9) * r * 0.9, Math.sin(0.9) * r * 0.9);
    } else for (let i = 0; i < rays * 2; i++) ctx.lineTo(...spike(i, i % 2 ? low : 1));
    ctx.closePath();
  }
  const near = eye ? Math.min(eye.near, eye.see(r, 10, 18)) : 0;
  if (near) {
    // The needle went around it, first on the outside.
    ctx.strokeStyle = pal.ink;
    ctx.globalAlpha = near;
    ctx.lineWidth = (line ? r * 0.42 : 0) + 1.7 * eye.px;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = r * 0.42;
  }
  if (line) ctx.stroke();
  else ctx.fill();
  if (near) {
    if (line) {
      // And then within, along both sides.
      ctx.globalAlpha = 0.8 * near;
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = r * 0.42 - 2.6 * eye.px;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = r * 0.42 - 3.6 * eye.px;
      ctx.stroke();
    }
    fine(ctx, near, pal, eye, () => charge(ctx, kind, r, spike, low));
  }
  ctx.restore();
}

// The finer things on a sign: pearls on a ring, a face in the sun.
function charge(ctx, kind, r, spike, low) {
  const dot = (x, y, w) => {
    ctx.moveTo((x + w) * r, y * r);
    ctx.arc(x * r, y * r, w * r, 0, TAU);
  };
  const run = (...line) => bend(ctx, line.map((v) => v * r));
  if (kind === 'chevron') for (const [x, y] of [[-0.62, 0.18], [-0.31, -0.16], [0, -0.44], [0.31, -0.16], [0.62, 0.18]]) dot(x, y, 0.05);
  if (kind === 'cross') {
    for (const [x, y] of [[0.66, 0], [-0.66, 0], [0, 0.66], [0, -0.66]]) dot(x, y, 0.06);
    ctx.moveTo(0, -0.3 * r);
    for (const [x, y] of [[0.3, 0], [0, 0.3], [-0.3, 0], [0, -0.3]]) ctx.lineTo(x * r, y * r);
  }
  if (kind === 'pale') for (const x of [-0.6, 0.6]) for (let i = 0; i < 6; i++) run(x - 0.09, -0.74 + i * 0.28, x + 0.09, -0.84 + i * 0.28);
  if (kind === 'bend') for (let i = 0; i < 5; i++) dot(-0.68 + i * 0.34, -0.61 + i * 0.305, 0.055);
  if (kind === 'ring') for (let i = 0; i < 14; i++) dot(Math.cos((i / 14) * TAU) * 0.7, Math.sin((i / 14) * TAU) * 0.7, 0.05);
  if (kind === 'moon') {
    // The man in the moon, who looks to the right.
    run(-0.33, -0.5, -0.36, -0.28, -0.3, -0.16, -0.12, 0.04, -0.3, 0.1, -0.24, 0.22, -0.32, 0.3, -0.2, 0.42, -0.24, 0.56);
    run(-0.56, -0.22, -0.48, -0.28, -0.4, -0.2);
    run(-0.6, 0.3, -0.5, 0.36, -0.42, 0.32);
    for (let i = 0; i < 7; i++) run(-0.84 + 0.015 * i * i, 0.05 + i * 0.1, -0.7 + 0.03 * i, 0.12 + i * 0.09);
  }
  if (kind === 'star' || kind === 'sun') {
    // Half of every ray lies in shade.
    const many = kind === 'star' ? 10 : 16;
    for (let i = 0; i < many; i += 2) {
      const [ax, ay] = spike(i, 1);
      ctx.moveTo(ax, ay);
      ctx.lineTo(...spike(i, kind === 'star' ? 0 : 0.5));
      for (let j = 1; j < 5; j++) {
        const [bx, by] = spike(i, 1 - j * 0.12);
        const [cx, cy] = [mix(ax, spike(i + 1, low)[0], j * 0.22), mix(ay, spike(i + 1, low)[1], j * 0.22)];
        ctx.moveTo(bx, by);
        ctx.lineTo(cx, cy);
      }
    }
  }
  if (kind === 'sun') {
    dot(0, 0, 0.46);
    for (const s of [-1, 1]) {
      run(s * 0.1, -0.1, s * 0.18, -0.16, s * 0.28, -0.1);
      run(s * 0.12, -0.06, s * 0.19, -0.02, s * 0.26, -0.06);
      run(s * 0.3, 0.08, s * 0.24, 0.16, s * 0.26, 0.2);
    }
    run(0.04, -0.12, 0.08, 0.06, -0.04, 0.08);
    run(-0.16, 0.2, 0, 0.29, 0.16, 0.2);
  }
}

// How far down the cloth it is tied to the pole.
const RINGS = [1.4, 5.4, 9.6, 13.6];

// The cloth of a banner. `u` goes along it and `v` down, and waves run through it
// from the pole to the end.
function weave({ long, lift, beat, age }, near) {
  const [pace, much] = age < 1 ? [4.2, 2.2] : [1.6, 1.2 + 0.5 * near];
  const wave = (u, v) => Math.sin(beat * pace - u * 0.24 - near * v * 0.05) * (u / long) * much;
  // Up close there are ripples in the waves.
  const rise = near ? (u, v) => wave(u, v) + near * 0.5 * (u / long) * Math.sin(beat * pace * 1.45 - u * 0.58 - v * 0.09) : wave;
  const y = (u, v) => lift + v + rise(u, v);
  return {
    long,
    y,
    at: (u, v) => [u, y(u, v)],
    tilt: (u, v) => rise(u + 0.5, v) - rise(u - 0.5, v),
    // Where a part of a wave is now, and which waves are on the cloth.
    where: (phase, v) => (beat * pace - phase - near * v * 0.05) / 0.24,
    first: Math.floor((beat * pace - (long + 6) * 0.24) / TAU),
    last: Math.ceil((beat * pace) / TAU),
    end: (v) => long - 5.5 * (1 - Math.abs(v - 7.5) / 7.5),
  };
}

function banner(ctx, b, color, pal, eye) {
  const { long, mark, many, age } = b;
  const near = eye.see(eye.one, CLOSE, 2.3);
  const cloth = weave(b, near);
  const { y } = cloth;
  const edge = () => {
    // Up close it starts beside the pole and not behind it.
    const [gap, start] = [near ? 1.5 : 4, 0.5 * near];
    ctx.beginPath();
    ctx.moveTo(start, y(start, 0));
    for (let u = gap; u <= long; u += gap) ctx.lineTo(u, y(u, 0));
    ctx.lineTo(long - 5.5, y(long - 5, 7.5));
    for (let u = long; u >= start; u -= gap) ctx.lineTo(u, y(u, 15));
    if (near) ctx.lineTo(start, y(start, 15));
    ctx.closePath();
  };
  if (near) fringe(ctx, cloth, near, pal, eye);
  edge();
  ctx.fillStyle = color;
  ctx.globalAlpha = age > 24 ? 0.65 : 1;
  ctx.fill();
  ctx.globalAlpha = 1;
  if (near) {
    folds(ctx, cloth, near, pal, eye);
    edge();
  }
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = eye.pen;
  ctx.stroke();
  // What is on it goes up and down with it.
  const on = (u, v, from, draw) => {
    ctx.save();
    ctx.translate(u, y(from, v));
    if (near) ctx.transform(1, cloth.tilt(u, v) * near, 0, 1, 0, 0);
    draw();
    ctx.restore();
  };
  on(8.6, 7.5, 8, () => sigil(ctx, mark, 0, 0, 4.6, pal.card, { pal, eye }));
  if (many > 1) on(long * 0.62, 8, long * 0.6, () => {
    ctx.font = '13px Uncial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (near) {
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 1.7 * eye.px * near;
      ctx.strokeText(many, 0, 0);
    }
    ctx.fillStyle = pal.card;
    ctx.fillText(many, 0, 0);
  });
}

// Creases start at an edge of the cloth and run out in it. Where they are in the
// wave, the edge, how long and how wide the shade beside them is.
const CREASES = [[0.7, 0, 13.5, 6.4], [2.4, 15, 11, 5.4], [3.9, 0, 6.5, 3], [5.4, 15, 5.5, 2.6]];
const STEPS = 6;

function folds(ctx, { long, at, where, first, last, end }, near, pal, eye) {
  // Follows a line for as far as it is on the cloth. It may lie beside another one,
  // `off` before it, as far as the shade there reaches.
  const run = (line, off = 0) => {
    let go = false;
    for (const [u, v, reach = 99] of line) {
      const x = u - off;
      const on = x >= 0 && x <= end(v) && reach > off * 0.92;
      if (on) ctx[go ? 'lineTo' : 'moveTo'](...at(x, v));
      go = on;
    }
  };
  const all = [];
  for (let w = first; w <= last; w++) for (const [phase, from, reach, wide] of CREASES) {
    const luck = speck(w, phase);
    const much = clamp(0.3 + where(w * TAU + phase, 7.5) / long, 0, 1.1) * (0.75 + 0.45 * luck);
    if (much <= 0) continue;
    // A crease leans over and runs out in a curve.
    all.push(Array.from({ length: STEPS + 1 }, (_, i) => {
      const t = i / STEPS;
      const v = Math.abs(from - reach * much * t);
      return [where(w * TAU + phase, v) + (from ? 1 : -1) * (1.7 * t * t + 0.8 * luck * t), v, wide * much * (1 - t) ** 1.7];
    }));
  }
  // Tone beside a crease: `k` is how much of its width, below 0 on the lit side.
  const tone = (color, alpha, k) => {
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha * near;
    ctx.beginPath();
    const go = (u, v, start) => ctx[start ? 'moveTo' : 'lineTo'](...at(clamp(u, 0, end(v)), v));
    for (const line of all) {
      const [u, v, reach] = line[0];
      line.forEach(([a, b], i) => go(a, b, !i));
      for (let i = STEPS; i >= 0; i--) go(line[i][0] - k * line[i][2], line[i][1]);
      for (const t of [0.75, 0.5, 0.25]) go(u - k * reach * t, v);
      ctx.closePath();
    }
    ctx.fill();
  };
  tone(pal.ink, 0.15, 1);
  tone(pal.ink, 0.17, 0.5);
  tone(pal.card, 0.14, -0.6);

  ctx.globalAlpha = near;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = eye.hair;
  ctx.beginPath();
  for (const line of all) for (let j = 1; j < 10; j++) run(line, (line[0][2] * j * (j + 5)) / 150);
  // Hems with a braid along them.
  for (const v of [1.0, 1.75, 13.25, 14]) run(Array.from({ length: Math.ceil(long / 1.5) + 1 }, (_, i) => [Math.min(i * 1.5, end(v)), v]));
  for (let u = 0.7; u < long - 1.6; u += 0.8) for (const v of [1.0, 13.25]) {
    ctx.moveTo(...at(u, v));
    ctx.lineTo(...at(u + 0.4, v + 0.75));
  }
  // It pulls at the rings.
  for (const v of RINGS) for (const [k, far] of [[-1.5, 2.6], [-0.5, 4.2], [0.6, 3.4], [1.6, 2.2]]) run([[0.8, v + k * 0.16], [0.8 + far * 0.5, v + k * 0.4], [0.8 + far, v + k * 0.86]]);
  // A crease is a thicker line: three thin ones beside each other.
  for (const line of all) for (const off of [0, 0.4, 0.8]) run(line, off * eye.px);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// Threads at the end of the cloth.
function fringe(ctx, { at, tilt, end, long }, near, pal, eye) {
  const n = 26;
  const threads = Array.from({ length: n + 1 }, (_, i) => {
    const v = (i * 15) / n;
    const [x, y] = at(end(v), v);
    return [x - 0.2, y, x + (1.15 + 0.25 * (i % 2)) * near, y + 0.4 + tilt(long, v) * 1.4];
  });
  ctx.globalAlpha = near;
  ctx.fillStyle = pal.card;
  ctx.beginPath();
  for (const [x, y] of threads) ctx.lineTo(x, y);
  for (const [, , x, y] of threads.toReversed()) ctx.lineTo(x, y);
  ctx.fill();
  fine(ctx, near, pal, eye, () => {
    threads.forEach(([, , x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
    for (const l of threads) trace(ctx, l);
  });
}

// The pole, with a point on top and rings for the cloth. Where it stands there are
// stones around its foot.
function mast(ctx, near, top, stands, pal, eye) {
  if (!near) {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(0, top);
    ctx.stroke();
    return;
  }
  stick(ctx, [0, 2, 0, top], mix(1.5, 1.05, near), pal, eye);
  // The grain of the wood.
  fine(ctx, eye.see(1, 3, 5), pal, eye, () => {
    for (let i = 0; i < 26; i++) {
      const [x, y] = [0.12 + 0.24 * speck(i, 2), top + 1 + spread(i) * 37];
      ctx.moveTo(x, y);
      ctx.lineTo(x + 0.03, y + 0.8 + 1.4 * speck(i, 5));
    }
  });
  ctx.globalAlpha = near;
  put(ctx, eye, `point ${pal.ink}`, 0, top, [-2, -6, 2, 1], (pen) => parts(pen, [
    ['card', [0, -4.6, 0, -4.6, 0.95, -2.6, 0.3, -1, 0.3, -1, -0.3, -1, -0.3, -1, -0.95, -2.6], [[0, -4.2, 0.04, -1], [0.24, -3.2, 0.5, -2.5, 0.24, -1.5], [0.2, -3.6, 0.3, -3.2]]],
    ['card', round(0, -0.5, 0.85, 0.72), [[-0.8, -0.6, 0, -0.3, 0.8, -0.6], [0.4, -1, 0.66, -0.6, 0.36, -0.1], [0.2, -1, 0.44, -0.6, 0.2, -0.1]]],
  ], '', pal, eye, { size: 3 }));
  if (stands) put(ctx, eye, `foot ${pal.ink}`, 0, 2, [-3, -1.6, 7, 2], (pen) => {
    shadow(pen, 0.6, 0, 5, pal, eye);
    parts(pen, [[-1, 0.1, 0.62], [0.95, 0.2, 0.7], [0, 0.55, 0.66]].map(([x, y, w]) => ['card', [x - w, y + 0.3, x - w * 0.8, y - 0.4, x, y - 0.6, x + w * 0.9, y - 0.3, x + w, y + 0.3, x, y + 0.46], [[x + w * 0.4, y + 0.26, x + w * 0.6, y - 0.2], [x + w * 0.64, y + 0.24, x + w * 0.8, y - 0.1]]]), '', pal, eye, { size: 3 });
  });
  for (const v of RINGS) put(ctx, eye, `ring ${pal.ink}`, 0, top + 3 + v, [-1.6, -0.8, 1.8, 1], (pen) => parts(pen, [['card', [-0.95, -0.24, 0, -0.02, 1, -0.3, 1.15, 0.1, 0, 0.44, -1, 0.2]]], '', pal, eye));
  ctx.globalAlpha = 1;
}

// Two cords swing from the top of the pole.
function cords(ctx, top, beat, near, pal, eye) {
  ctx.globalAlpha = near;
  ctx.strokeStyle = pal.ink;
  for (const [far, down, t] of [[-2.3, 7.4, 0], [-1.3, 9.2, 1.7]]) {
    const swing = Math.sin(beat * 1.3 + t) * 0.7;
    const [x, y] = [far + swing, top + down];
    ctx.lineWidth = 0.8 * eye.px;
    ctx.beginPath();
    ctx.moveTo(0, top - 0.4);
    ctx.quadraticCurveTo(far * 0.8 + swing * 0.3, top + down * 0.3, x, y);
    ctx.stroke();
    ctx.fillStyle = pal.card;
    ctx.beginPath();
    ctx.moveTo(x - 0.24, y);
    ctx.lineTo(x + 0.24, y);
    ctx.lineTo(x + 0.62 + swing * 0.3, y + 2.0);
    ctx.lineTo(x - 0.5 + swing * 0.3, y + 2.1);
    ctx.closePath();
    for (const k of [-0.2, 0.1, 0.34]) {
      ctx.moveTo(x + k * 0.4, y + 0.5);
      ctx.lineTo(x + k + swing * 0.3, y + 2);
    }
    ctx.fill();
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

const LOOKS = [
  { hat: 'kettle', blade: 'spear', shield: true },
  { skin: 1, hat: 'hood', blade: 'bow' },
  { skin: 2, hat: 'nasal', beard: 'soft', blade: 'halberd' },
  { skin: 3, hat: 'mail', blade: 'spear', shield: true },
  { hat: 'cap', beard: 'grey', blade: 'bill', sleeves: 'soft' },
  { skin: 1, hat: 'bare', blade: 'fork', sleeves: 'card', hose: 'card' },
  { hat: 'helm', blade: 'hammer', shield: true, hose: 'card' },
  { skin: 4, hat: 'kettle', beard: 'soft', blade: 'bill' },
  { hat: 'hood', blade: 'spear', cloth: 'soft', shield: true },
  { skin: 3, hat: 'nasal', blade: 'hammer', hose: 'card' },
];

// A shield in the hand, with the sign of the house on it.
function shieldAt(ctx, [x, y], mark, color, pal, eye) {
  ctx.save();
  ctx.translate(x - 0.1, y + 0.3);
  ctx.rotate(0.08);
  form(ctx, path(soft, SHIELD), pal.card, pal, eye, 0.5);
  sigil(ctx, mark, 0, -0.1, 0.62, color);
  fine(ctx, eye.see(2, 6, 10), pal, eye, () => bend(ctx, [-0.7, -0.9, 0, -0.98, 0.7, -0.9, 0.74, 0.1, 0.4, 0.74, 0, 1.08, -0.4, 0.74, -0.74, 0.1, -0.7, -0.9]));
  ctx.restore();
}

// What a soldier holds upright, with its foot on the ground.
function weapon(ctx, name, x, lean, pal, eye) {
  if (name === 'bow') {
    const bow = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 6 - 1;
      bow.push(x + 0.95 * (0.62 - t * t) + (Math.abs(t) > 0.85 ? 0.11 : 0), -4 + t * 4.14);
    }
    stick(ctx, bow, 0.2, pal, eye);
    fine(ctx, 1, pal, eye, () => trace(ctx, [x - 0.33, 0.1, x - 0.33, -8]));
    return;
  }
  const top = [x + 0.25 * lean, -8.4];
  stick(ctx, [x, 0.4, ...top], 0.24, pal, eye);
  const [line, marks] = BLADES[name];
  ctx.save();
  ctx.translate(...top);
  form(ctx, path(soft, line), tone('steel', pal), pal, eye, 0.45, 0.14);
  fine(ctx, eye.see(1.6, 4, 7), pal, eye, () => {
    for (const m of marks) bend(ctx, m);
  });
  ctx.restore();
}

// Two dots that look at us.
function eyes(ctx, x, y, pal) {
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  for (const s of [-1, 1]) ctx.ellipse(x + 0.42 * s, y, 0.2, 0.3, 0, 0, TAU);
  ctx.fill();
}

// From afar a soldier is a bell with a head and a spear.
function pawn(ctx, x, y, color, pal, sway, look) {
  ctx.lineWidth = 0.55;
  ctx.strokeStyle = pal.ink;
  ctx.beginPath();
  ctx.moveTo(x + 1.9, y + 0.4);
  ctx.lineTo(x + 1.9 + sway, y - 8.4);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - 1.5, y);
  ctx.quadraticCurveTo(x - 1.6, y - 4.3, x, y - 4.6);
  ctx.quadraticCurveTo(x + 1.6, y - 4.3, x + 1.5, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.card;
  ctx.beginPath();
  ctx.arc(x + sway * 0.4, y - 5.6, 1.15, 0, TAU);
  ctx.fill();
  ctx.stroke();
  if (look === 'us') eyes(ctx, x + sway * 0.4, y - 5.7, pal);
}

// What a soldier has with him, in his two hands.
const armed = (look, lean, mark, color, pal, eye) => ({
  ...look,
  hold: (ctx, [x]) => weapon(ctx, look.blade, x, lean, pal, eye),
  carry: look.shield && ((ctx, hand) => shieldAt(ctx, hand, mark, color, pal, eye)),
});

function soldier(ctx, x, y, which, color, mark, pal, beat, eye, turned) {
  // He shifts his weight from one leg to the other, and stands a while on each.
  const lean = Math.round(clamp(1.7 * Math.sin(beat * 0.9), -1, 1) * 3) / 3;
  const look = { ...LOOKS[which % LOOKS.length], look: turned };
  put(ctx, eye, `soldier ${which % LOOKS.length} ${turned} ${lean.toFixed(1)} ${color} ${mark} ${pal.ink}`, x, y, [-2.8, -10.9, 5, 1.4], (pen) => {
    shadow(pen, 0.6, 0.1, 3, pal, eye);
    man(pen, armed(look, lean, mark, color, pal, eye), {
      hip: [0.2 * lean, -2.95 + 0.04 * Math.abs(lean)], tilt: -0.045 * lean, nod: 0.05 * lean,
      hands: [look.shield ? [-0.95, -3.2] : [-0.72, -3.3], [1.9 + 0.12 * lean, -4.3]],
    }, color, pal, eye);
  });
}

// Five of them on the march, seen from the side. Whoever walks behind the pole
// carries the banner with both hands.
function marchers(ctx, seed, way, color, mark, pal, clock, eye) {
  const bearer = way > 0 ? 2 : 3;
  for (let i = 0; i < 5; i++) {
    const go = clock * 1.15 + i * 0.37;
    const t = Math.floor((go - Math.floor(go)) * 12) / 12;
    const which = (seed + i * 3) % LOOKS.length;
    const look = LOOKS[which];
    const far = i === bearer && bearer;
    put(ctx, eye, `march ${which} ${far} ${t} ${color} ${mark} ${pal.ink}`, -12 + i * 5, 3.4, [-3.4, -11, 4.6, 1.2], (pen) => {
      shadow(pen, 0.4, 0.1, 3, pal, eye);
      man(pen, far ? look : armed(look, 1.6, mark, color, pal, eye), {
        hip: [0, -2.95 - 0.12 * Math.cos(t * 2 * TAU)], tilt: 0.08, nod: -0.04,
        feet: [pace(t, 1.35, 0.8), pace(t + 0.5, 1.35, 0.8)],
        hands: far ? [[far - 0.4, -3.5], [far, -4.5]] : [[-0.9 + 0.5 * Math.sin(t * TAU), -3.3], [1.5, -4.1]],
      }, color, pal, eye);
    }, way);
  }
}
function marchSign(ctx, color, clock) {
  for (let i = 0; i < 5; i++) {
    const [dx, dy] = [-12 + i * 5, Math.abs(Math.sin(clock * 7 + i)) * -1.6];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(dx, dy + 1, 1.9, 3.1, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(dx + 2, dy + 3);
    ctx.lineTo(dx + 3, dy - 9);
    ctx.stroke();
  }
}

// On the march they take their fire along, in an iron basket on wheels.
function basket(ctx, x, y, clock, pal, eye) {
  const go = clock * 0.5;
  const t = Math.floor((go - Math.floor(go)) * 12) / 12;
  put(ctx, eye, `basket ${t} ${pal.ink}`, x, y, [-6.4, -4, 5, 4], (pen) => {
    shadow(pen, 0.4, 3, 4, pal, eye);
    parts(pen, [
      ['', [[-5.8, -1.6, -2.4, 0.1, 2.6, 0.3]]],
      ['pale', [-2.6, 0, -2.6, 0, 2.7, 0.1, 2.7, 0.1, 2.5, 0.8, 2.5, 0.8, -2.4, 0.7, -2.4, 0.7], [[-2.3, 0.4, 2.4, 0.46]]],
      ['', [[-3.2, -2.2, 0, -1.7, 3.2, -2.2], ...[-2.8, -1.7, -0.6, 0.6, 1.7, 2.8].map((v) => [v * 1.12, -2.1, v * 0.9, 0.1])]],
    ], '', pal, eye, { size: 4, width: 0.5 });
    wheel(pen, 0.2, 1.7, 1.5, t * TAU / 8 * 2, 1, pal, eye);
  });
}

// Which way an army marches. A route is written from its end.
function heading({ route, t }) {
  if (!route) return 1;
  const left = 1 - t * t * (3 - 2 * t);
  return along(route, left - 0.004)[0] < along(route, left + 0.004)[0] ? -1 : 1;
}

// How far a camp reaches, with its banner and the light of its fire.
const REACH = [-36, -46, 52, 30];
// Where the tents stand, and how large they are.
const TENTS = [[-8, 1, 6.4], [6, 2.5, 5.6], [-16, 4.6, 5], [14.5, 5.4, 4.6]];

// The cook sits by the fire and stirs.
function cook(ctx, x, y, way, color, pal, beat, eye) {
  const go = beat * 0.45;
  const t = Math.floor((go - Math.floor(go)) * 8) / 8;
  put(ctx, eye, `cook ${t} ${color} ${pal.ink}`, x, y, [-2.6, -7, 6, 1.2], (pen) => {
    shadow(pen, 0.4, 0.2, 4, pal, eye);
    parts(pen, [['pale', [-1.5, 0.1, -1.5, 0.1, -1.5, -1.0, -1.5, -1.0, 1.1, -1.0, 1.1, -1.0, 1.1, 0.1, 1.1, 0.1], [[-1.2, -0.7, 1.0, -0.72], [-1.2, -0.4, 0.8, -0.36]]], ['card', round(1.1, -0.45, 0.34, 0.55), [[1.0, -0.6, 1.2, -0.4, 1.0, -0.3]]]], color, pal, eye, { size: 3 });
    const [a, b] = [Math.cos(t * TAU) * 0.3, Math.sin(t * TAU) * 0.12];
    man(pen, {
      hat: 'cap', beard: 'grey', sleeves: 'card', cloth: pal.card, elbow: [-1, -1],
      hold: (c, [hx, hy]) => stick(c, [hx - 0.2, hy - 0.7, hx + 0.5 + a, hy + 0.9 + b], 0.16, pal, eye),
    }, { hip: [-0.3, -1.35], tilt: 0.12, nod: 0.12, feet: [[1.6, 0.1], [2.0, -0.1]], hands: [[0.9, -2.3], [2.5 + a, -3.9 + b]] }, color, pal, eye);
  }, way);
}

// Things that lie around in a camp, each where there is room for it: beside a few
// tents, or further out beside many.
const AROUND = [
  { from: 4, room: [[20.4, 0.4], [24.4, 5.4]], what: ['horse', 'rack', 'horse', 'barrels'] },
  { from: 3, room: [[-19.4, 4.6], [-24.6, 7.6]], what: ['shields', 'barrels', 'block', 'chest', 'drum'] },
];
const STACKS = {
  barrels: [['barrel', -1.2, -0.4], ['barrel', 1.4, 0], ['sacks', -2.8, 0.9]],
  chest: [['chest', 0, 0], ['lute', 2.2, 0.4]],
  drum: [['drum', 0, 0], ['sacks', 2.4, 0.6]],
  block: [['block', 0, 0], ['bucket', -2.0, 0.6]],
  shields: [['shields', 0, 0]],
  rack: [['rack', 0, 0]],
};

function around(ctx, add, { seed, tents, warm, color, mark, pal, beat, eye, tag }) {
  AROUND.forEach(({ from, room, what }, i) => {
    const name = what[Math.floor(speck(seed, 40 + i) * what.length)];
    const [x, y] = room[tents < from ? 0 : 1];
    if (name === 'horse') {
      // It grazes, and looks up now and then.
      const bow = Math.round(clamp(0.6 + 2.2 * Math.sin(beat * 0.31 + seed), 0, 1.1) * 10) / 10;
      const coat = ['pale', 'card', 'soft'][seed % 3];
      add(y, () => put(ctx, eye, `horse ${bow} ${coat} ${tag}`, x, y, [-5, -10, 8.4, 1.6], (pen) => {
        shadow(pen, 0, 0, 7, pal, eye);
        const { mouth: [a, b] } = horse(pen, { coat, bow, cloth: true }, color, pal, eye);
        // It is tied to a post.
        stick(pen, [6.6, 0.4, 6.5, -4.6], 0.5, pal, eye);
        stick(pen, [5.8, -4.1, 7.3, -4.2], 0.34, pal, eye);
        fine(pen, 1, pal, eye, () => bend(pen, [a, b, (a + 6.4) / 2, Math.max(b, -3.8) + 1.4, 6.4, -3.7]), 1.8);
      }));
    } else add(y, () => put(ctx, eye, `${name} ${tag}`, x, y, [-4.5, -8, 7.4, 1.6], (pen) => {
      shadow(pen, 0.6, 0.2, 5, pal, eye);
      for (const [part, dx, dy] of STACKS[name]) {
        pen.save();
        pen.translate(dx, dy);
        gear(pen, part, color, pal, eye);
        pen.restore();
      }
      if (name === 'shields') sigil(pen, mark, 0, -1.3, 0.75, pal.card);
    }));
  });
  // A dog: asleep by the fire, or awake.
  if (speck(seed, 50) > 0.6) return;
  const name = warm || speck(seed, 51) < 0.5 ? 'sleeper' : 'dog';
  const [x, y] = tents < 4 ? [24.6, 8.4] : [26, 11];
  add(y, () => {
    if (name === 'dog') {
      const wag = Math.sin(beat * 8) * 0.3 * clamp(Math.sin(beat * 0.7) * 3);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 0.3;
      ctx.beginPath();
      bend(ctx, [x + 1.4, y - 0.4, x + 2.1, y - 0.7, x + 2.4 + wag, y - 1.6]);
      ctx.stroke();
    }
    put(ctx, eye, `${name} ${tag}`, x, y, [-2.6, -4, 3, 1], (pen) => {
      shadow(pen, 0.3, 0.1, 2.6, pal, eye);
      gear(pen, name, color, pal, eye, { size: 4 });
    }, -1);
  });
}

// A tent, and what stands in front of it.
function pitch(ctx, [x, y, r], seed, color, pal, beat, eye, tag) {
  const wave = beat * 0.8 + 0.3 * r;
  const t = Math.floor((wave - Math.floor(wave)) * 10) / 10;
  put(ctx, eye, `pennon ${r} ${t} ${tag}`, x, y, [-0.6, -1.9 * r, 0.8 * r, 0], (pen) => pennon(pen, r, t, color, pal, eye));
  put(ctx, eye, `tent ${r} ${seed} ${tag}`, x, y, [-1.5 * r, -1.75 * r, 2.2 * r, 0.6 * r], (pen) => {
    tent(pen, r, seed, color, pal, eye);
    if (speck(seed, 61) > 0.7) return;
    pen.translate(r * 0.62, r * 0.33);
    gear(pen, ['boots', 'bucket', 'lute'][Math.floor(3 * speck(seed, 60))], color, pal, eye);
  });
}

// The companies of one house that stand together: tents, soldiers and a banner.
export function camp(ctx, a, { color, mark, pal, scale, clock, now, zoom, mood = { lost: 0 } }) {
  const n = a.list.length;
  const s = scale * Math.min(1.7, 1 + 0.14 * Math.log2(n));
  const eye = sight(s, scale, clock, unit(ctx));
  const { near } = eye;
  const newest = Math.max(...a.list.map((c) => c.at));
  const age = (now - newest) / HOUR;
  const { x, y } = a;
  const own = hash(a.list[0].id);
  const seed = own % 997;
  // Each camp keeps its own time, wherever it is on the screen.
  const beat = clock + (own % 97);
  if (Math.hypot(a.hx - x, a.hy - y) > 14 * scale) {
    ctx.strokeStyle = pal.ink;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 0.9 * scale * eye.pen;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(a.hx, a.hy);
    ctx.stroke();
    // A dot where they belong. Up close it is small and has a ring around it.
    ctx.beginPath();
    ctx.arc(a.hx, a.hy, mix(2, 0.5, near) * scale, 0, TAU);
    ctx.fillStyle = pal.ink;
    ctx.fill();
    if (near) {
      ctx.globalAlpha = 0.5 * near;
      ctx.beginPath();
      ctx.arc(a.hx, a.hy, 1.3 * scale, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (near && !inSight(ctx, REACH)) return ctx.restore();
  // Work of the last hour burns; older camps have let the fire go out.
  if (age < 1) (near ? shine : light)(ctx, 9, 0, 26, pal, (1 - age * 0.6) * (0.75 + 0.25 * Math.sin(beat * 7)), eye);

  const tents = TENTS.slice(0, a.marching ? 0 : Math.min(4, 1 + Math.floor(Math.log2(n))));
  // Close up, one soldier for every commit, as far as there is room.
  const troops = Array.from({ length: a.marching || zoom <= 1.5 ? 0 : Math.min(9, a.list.reduce((m, c) => m + c.commits, 0)) }, (_, i) => [-15 + i * 4.3 + (i % 2) * 0.8, 9 + (i % 3) * 1.6]);
  // If they are looked at for too long, all stand still and every other one looks back.
  const look = (i) => (i % 2 ? undefined : mood.look);
  const stir = (i) => beat - mood.lost + i;
  asSign(ctx, near, () => {
    ctx.lineWidth = eye.pen / Math.sqrt(s / scale);
    ctx.strokeStyle = pal.ink;
    if (a.marching) marchSign(ctx, color, clock);
    for (const [dx, dy, r] of tents) tentSign(ctx, dx, dy, r, color, pal);
    troops.forEach(([dx, dy], i) => pawn(ctx, dx, dy, color, pal, Math.sin(stir(i) * 1.7) * 0.25, look(i)));
  });
  // The whole camp up close, from the back to the front.
  const all = [];
  const add = (at, draw) => all.push([at, draw]);
  const tag = `${color} ${mark} ${pal.ink}`;
  if (near && a.marching) {
    add(3, () => marchers(ctx, seed, heading(a.list[0]), color, mark, pal, clock, eye));
    if (age < 1) add(4.1, () => basket(ctx, 15.4, 0.4, clock, pal, eye));
  } else if (near) {
    tents.forEach((t, i) => add(t[1], () => pitch(ctx, t, seed + i, color, pal, beat, eye, tag)));
    troops.forEach(([dx, dy], i) => add(dy, () => soldier(ctx, dx, dy, seed + i * 3, color, mark, pal, stir(i), eye, look(i))));
    around(ctx, add, { seed, tents: tents.length, warm: age < 1, color, mark, pal, beat, eye, tag });
    // A hearth that went out is only there while nothing stands on that spot.
    if (age < 1 || tents.length < 2) for (const front of [false, true]) add(front ? 4.1 : 3.9, () => put(ctx, eye, `hearth ${front} ${age < 1} ${pal.ink}`, 9.5, 4, [-5, -3, 5, 3], (pen) => hearth(pen, front, age >= 1, pal, eye)));
    if (age < 1) {
      add(4.05, () => put(ctx, eye, `kettle ${pal.ink}`, 9.5, 4, [-5, -11, 5, 3], (pen) => kettle(pen, pal, eye)));
      add(5.2, () => (tents.length > 3 ? cook(ctx, 4.2, 5.4, 1, color, pal, beat, eye) : cook(ctx, 14.9, 5, -1, color, pal, beat, eye)));
    }
  }
  all.sort((p, q) => p[0] - q[0]);
  const show = (some) => all.forEach(([at, draw], i) => some(at) && asDrawn(ctx, near, draw, speck(seed, i + 70)));
  if (age < 1) {
    show((at) => at < 4);
    const off = a.marching ? near : 0;
    fire(ctx, 9.5 + 5.9 * off, 4 - 3.4 * off, 4.6 * (1 - 0.35 * age) * (1 - 0.25 * off), beat, pal, eye);
    show((at) => at >= 4);
  } else show(() => true);

  // The banner, longer for an army, with the number of its companies.
  const lift = -34;
  if (near) cords(ctx, lift - 3, beat, near, pal, eye);
  mast(ctx, near, lift - 3, !a.marching, pal, eye);
  banner(ctx, { long: n > 9 ? 42 : n > 1 ? 36 : 24, lift, many: n, mark, age, beat }, color, pal, eye);
  ctx.restore();
  if (a.list.some((c) => c.clashes)) cross(ctx, x - 9 * s, y - 25 * s, 4.6 * scale, pal);
}

// A small flag for work that has reached the capital.
export function pennant(ctx, f, color, pal, scale, clock) {
  const { x, y } = f;
  const s = scale * (1 + 0.1 * Math.min(6, f.list.length - 1));
  const eye = sight(s, scale, clock, unit(ctx));
  const { near } = eye;
  const tip = 11.8 + Math.sin(clock * 2 + x) * 0.8;
  if (!near) {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 0.9 * scale;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 15 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - 15 * s);
    ctx.lineTo(x + 9.5 * s, y - tip * s);
    ctx.lineTo(x, y - 8.4 * s);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 0.7 * scale;
    ctx.stroke();
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.globalAlpha = near;
  put(ctx, eye, `cairn ${pal.ink}`, 0, 0, [-3, -2, 6, 1.6], (pen) => {
    shadow(pen, 0.4, 0.2, 4, pal, eye);
    parts(pen, [[0.1, -0.2, 0.8], [-1, 0.3, 0.7], [1, 0.4, 0.74], [0.1, 0.7, 0.62]].map(([a, b, w]) => ['card', [a - w, b + 0.3, a - w * 0.8, b - 0.4, a, b - 0.64, a + w * 0.9, b - 0.3, a + w, b + 0.3, a, b + 0.46], [[a + w * 0.3, b + 0.3, a + w * 0.5, b - 0.3], [a + w * 0.6, b + 0.26, a + w * 0.8, b - 0.1]]]), color, pal, eye, { size: 3 });
  });
  ctx.globalAlpha = 1;
  const thin = scale / s;
  stick(ctx, [0, 0, 0, -15.4], mix(0.9 * thin, 0.5, near), pal, eye);
  // A wave runs through the cloth, stronger towards the tip.
  const wave = (u) => Math.sin(clock * 2 + x - u * 0.55) * 0.09 * u * near;
  const at = (u, v) => [u, mix(-15 + (15 - tip) * (u / 9.5), -8.4 - (tip - 8.4) * (u / 9.5), v) + wave(u) - Math.sin(clock * 2 + x) * 0.085 * u * near];
  const cloth = path((p) => {
    p.moveTo(...at(0, 0));
    for (let i = 1; i <= 8; i++) p.lineTo(...at((i * 9.5) / 8, 0));
    for (let i = 7; i >= 0; i--) p.lineTo(...at((i * 9.5) / 8, 1));
    p.closePath();
  });
  ctx.fillStyle = color;
  ctx.fill(cloth);
  // Shade in the hollows, and a hem.
  ctx.fillStyle = pal.ink;
  ctx.globalAlpha = 0.2 * near;
  ctx.beginPath();
  const start = (clock * 2 + x) / 0.55;
  const hollows = [];
  for (let w = Math.floor((start - 9.5) / 11.4); w * 11.4 < start; w++) {
    const u = start - w * 11.4;
    hollows.push(u);
    const shape = [at(clamp(u, 0, 9.5), 0), at(clamp(u - 1.1, 0, 9.5), 1), at(clamp(u - 2.6, 0, 9.5), 1), at(clamp(u - 2, 0, 9.5), 0)];
    shape.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p));
    ctx.closePath();
  }
  ctx.fill();
  fine(ctx, near, pal, eye, () => {
    for (const v of [0.14, 0.86]) for (let i = 0; i <= 7; i++) ctx[i ? 'lineTo' : 'moveTo'](...at((i * 8.2) / 7, v));
    for (const u of hollows) for (let i = 0; i < 6; i++) {
      const [a, b] = [u - i * 0.36, u - 1.1 - i * 0.3];
      if (a < 0.2 || b < 0.2 || a > 9) continue;
      ctx.moveTo(...at(a, 0.02));
      ctx.lineTo(...at(mix(a, b, 0.8 - i * 0.1), 0.8 - i * 0.1));
    }
    for (const v of [0.08, 0.5, 0.92]) for (const k of [-0.06, 0.06]) {
      ctx.moveTo(...at(0.3, v));
      ctx.lineTo(...at(1.7, v + k));
    }
  });
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.7 * thin * eye.pen;
  ctx.stroke(cloth);
  // It is tied on with two bands, and a ribbon flies from the top.
  ctx.globalAlpha = near;
  for (const v of [-14.6, -9]) form(ctx, path(round(0, v, 0.62, 0.34)), tone('straw', pal), pal, eye, 0.4);
  form(ctx, path(soft, [0, -17.4, 0, -17.4, 0.6, -16.2, 0, -15.2, 0, -15.2, -0.6, -16.2]), tone('steel', pal), pal, eye, 0.45);
  ctx.globalAlpha = 1;
  ctx.restore();
}

// A lone figure in a cloak, with a staff and a lantern.
function wanderer(ctx, color, pal, eye) {
  const [near, close] = [eye.see(16, 30, 48), eye.see(16, 44, 74)];
  shadow(ctx, 1, 2.4, 9, pal, eye, near);
  // The staff, with a crook at the top and a gourd that hangs from it.
  stick(ctx, [-6.4, 3, -6, -17], 0.75, pal, eye);
  ctx.strokeStyle = pal.ink;
  for (const [w, tint] of [[0.95, pal.ink], [0.95 - 1.4 * eye.px, pal.soft]]) {
    ctx.strokeStyle = tint;
    ctx.lineWidth = Math.max(0.1, w);
    ctx.beginPath();
    bend(ctx, [-6.0, -16.6, -5.9, -19.8, -8.4, -20.2, -8.9, -18.2, -7.6, -17.8]);
    ctx.stroke();
  }
  parts(ctx, [
    ['', [[-6.1, -14.6, -7.4, -13.4]]],
    ['pale', [-7.4, -13.6, -8.1, -12.9, -7.7, -12.3, -8.5, -11.4, -7.5, -10.4, -6.5, -11.3, -7.1, -12.3, -6.8, -13], [[-7.9, -12.4, -7.2, -12.3], [-7.0, -12.0, -6.9, -11.2, -7.4, -10.8]]],
  ], color, pal, eye, { size: 6 });
  // Boots below the hem.
  parts(ctx, [
    ['soft', [-2.4, 1.4, -2.4, 1.4, -2.4, 2.7, -2.4, 2.7, -0.6, 2.8, 0.5, 2.7, 0.1, 2.1, -0.6, 1.4, -0.6, 1.4], [[-2.3, 2.4, 0.3, 2.5]]],
    ['soft', [0.6, 1.4, 0.6, 1.4, 0.7, 2.5, 0.7, 2.5, 2.4, 2.6, 3.6, 2.5, 3.2, 1.9, 2.3, 1.4, 2.3, 1.4], [[0.8, 2.2, 3.4, 2.3]]],
  ], color, pal, eye, { size: 6, width: 0.6 });
  // The coat under it, with a belt and a bag.
  const cloak = path(soft, [-4.6, 2.1, -4.6, 2.1, -4.7, -2, -4.2, -7, -2.6, -10.6, 0, -11.6, 2.4, -10.4, 3.9, -7, 3.9, -2.4, 3.9, 1.8, 3.9, 1.8, 2.9, 2.2, 1.9, 1.6, 0.8, 2.3, -0.6, 1.8, -1.8, 2.4, -3.2, 1.8]);
  form(ctx, cloak, color, pal, eye, 0.85);
  within(ctx, cloak, () => {
    const open = path(soft, [0.9, -8.8, 0.9, -8.8, 0.4, -4, 0.2, 2.6, 0.2, 2.6, 3.1, 2.6, 3.1, 2.6, 2.6, -3.6, 1.7, -8.6, 1.7, -8.6]);
    form(ctx, open, pal.card, pal, eye, 0.6);
    fine(ctx, near, pal, eye, () => {
      for (const l of [[1.1, -3.9, 1.1, 0, 0.8, 2.2], [1.8, -4, 2.0, -0.8, 1.9, 2.2], [1.4, -8.2, 1.5, -5.6], [2.4, -3.6, 2.6, -1.6, 2.7, 1.2]]) bend(ctx, l);
    }, 1.2);
    fine(ctx, near, pal, eye, () => {
      ctx.moveTo(0.3, -4.5);
      ctx.lineTo(2.7, -4.6);
    }, 5);
    ctx.fillStyle = pal.shade;
    ctx.beginPath();
    soft(ctx, [-1, -9, -1.4, -4, -0.9, 3, 0.4, 3, 0.5, -4, 1, -9]);
    soft(ctx, [2.7, -9, 3.1, -3, 3.1, 3, 5, 3, 5, -9]);
    ctx.fill();
    fine(ctx, near, pal, eye, () => {
      for (const l of [[-2.6, -9.4, -3.7, -5, -3.6, 1.8], [-1.6, -9.4, -2.5, -4, -2.3, 2.3], [-0.8, -9.2, -1.4, -3.6, -1.2, 2], [-0.1, -8.6, -0.5, -3, -0.4, 1.8], [2.9, -8.4, 3.4, -4, 3.4, 1.9]]) bend(ctx, l);
    }, 1.6);
    fine(ctx, close, pal, eye, () => {
      // Hatching in the folds, on the side away from the light.
      for (const [x, from, to, lean] of [[-3.5, -5, 1.6, 0.5], [-2.3, -4.6, 2, 0.6], [-1.2, -6, 1.6, 0.7], [-0.4, -7, 1.4, 0.6], [3.4, -6.6, 1.6, 0.5]]) {
        for (let y = from; y < to; y += 0.42) {
          ctx.moveTo(x + 0.05, y);
          ctx.lineTo(x - lean * (0.6 + 0.6 * speck(y, x)), y + 0.36);
        }
      }
      bend(ctx, [-4.4, 1.4, -2, 1.5, -0.4, 1.2, 0.2, 1.3]);
    });
  });
  // The arm that holds the lantern out, and the hand on the staff.
  parts(ctx, [
    ['cloth', [1.7, -9.2, 3.4, -9.1, 5.4, -10.1, 6.2, -10.2, 6.4, -9.2, 5.2, -7.8, 3.4, -6.8, 2, -6.8], [[2.6, -8.6, 4, -8.2, 5.6, -9.4], [3.2, -7.2, 4.4, -7.6], [3.6, -7.0, 5, -7.9]]],
    ['card', round(6.5, -10.1, 0.62, 0.52), [[6.3, -10.4, 6.5, -9.8], [6.7, -10.4, 6.8, -9.9]]],
    ['cloth', [-3.6, -8.6, -5, -7.6, -5.8, -6.8, -5.9, -5.7, -4.9, -5.2, -3.8, -5.6, -2.9, -6.6], [[-3.6, -7.6, -4.6, -6.6, -5.4, -6]]],
    ['card', round(-6.2, -6.2, 0.6, 0.62), [[-6.6, -6.4, -5.9, -6.3], [-6.6, -6, -5.9, -5.9]]],
  ], color, pal, eye, { size: 8, width: 0.7 });
  // The head in its hood, with a brooch under the chin.
  ctx.save();
  ctx.translate(-0.3, -12.6);
  ctx.scale(2.9, 2.9);
  const big = sight(eye.k * 2.9, (eye.k * 2.9) / eye.dim, 0, eye.one);
  big.pen *= 1.35;
  face(ctx, { hat: 'hood', beard: 'grey' }, color, pal, big);
  ctx.restore();
  parts(ctx, [['card', round(1.4, -8.7, 0.42), [[1.2, -8.7, 1.6, -8.7]]]], color, pal, eye, { size: 6 });
}

// The lantern hangs from the hand and swings.
function lantern(ctx, turn, lit, pal, eye) {
  ctx.save();
  ctx.rotate(turn);
  parts(ctx, [
    ['', [[-1.2, 1.9, -1, 0.3, 0, 0, 1, 0.3, 1.2, 1.9]]],
    [lit ? HOT[2] : 'card', [-1.7, 2, -1.7, 2, 1.7, 2, 1.7, 2, 1.7, 6.2, 1.7, 6.2, -1.7, 6.2, -1.7, 6.2]],
    ['soft', [-1.9, 2.2, -1.9, 2.2, -0.9, 0.9, 0.9, 0.9, 1.9, 2.2, 1.9, 2.2]],
    ['soft', [-1.9, 6, -1.9, 6, 1.9, 6, 1.9, 6, 1.7, 6.8, 1.7, 6.8, -1.7, 6.8, -1.7, 6.8]],
    ['', [[-0.6, 2.2, -0.6, 6], [0.7, 2.2, 0.7, 6]]],
  ], '', pal, eye, { size: 6, width: 0.5 });
  if (lit) {
    ctx.fillStyle = HOT[1];
    ctx.beginPath();
    soft(ctx, [0, 3, 0, 3, 0.55, 4.6, 0.3, 5.5, -0.3, 5.5, -0.5, 4.6]);
    ctx.fill();
  }
  ctx.restore();
}

// Work that is not committed yet: a lone figure with a lantern and no banner.
export function scout(ctx, { x, y, list }, color, pal, scale, clock, now) {
  const age = (now - Math.max(...list.map((c) => c.at))) / HOUR;
  const lit = age < 1;
  const s = scale * 1.15;
  const eye = sight(s, scale, clock, unit(ctx));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const { near } = eye;
  if (lit) (near ? shine : light)(ctx, 6, -8, 17, pal, 0.9 + 0.1 * Math.sin(clock * 5 + x), eye);
  asSign(ctx, near, () => {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = eye.pen;
    ctx.beginPath();
    ctx.moveTo(-4.4, 2);
    ctx.quadraticCurveTo(-4.6, -9, 0, -11.5);
    ctx.quadraticCurveTo(4.2, -9, 3.8, 2);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-0.2, -13, 3.1, 0, TAU);
    ctx.fillStyle = pal.card;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-6.4, 3);
    ctx.lineTo(-6, -19);
    ctx.moveTo(2.6, -8);
    ctx.lineTo(6.4, -10.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.rect(4.8, -10.4, 3.4, 4.6);
    ctx.fillStyle = lit ? HOT[2] : pal.card;
    ctx.fill();
    ctx.stroke();
  });
  asDrawn(ctx, near, () => {
    put(ctx, eye, `scout ${color} ${pal.ink}`, 0, 0, [-10.4, -21.6, 11, 4.4], (pen) => wanderer(pen, color, pal, eye));
    const swing = Math.round(Math.sin(clock * 1.7 + x) * 4) / 4;
    put(ctx, eye, `lantern ${lit} ${swing} ${pal.ink}`, 6.5, -10, [-3, -1, 3, 8], (pen) => lantern(pen, swing * 0.09, lit, pal, eye));
  });
  ctx.restore();
}

// One round of two knights at blows: when, and then where the hip is, how the body
// leans, where the hand with the sword is, where the sword points and where the
// shield is. The other one does the same half a round later.
const ROUND = [
  [0, 0, 0.02, [1.5, -4.3], -0.5, [0.9, -4.1]],
  [0.14, -0.35, -0.14, [-0.5, -6.9], -2.1, [1.3, -4.2]],
  [0.24, 0.6, 0.2, [2.3, -5.4], 0.35, [0.3, -3.8]],
  [0.32, 0.7, 0.26, [2.4, -4.0], 0.85, [0.1, -3.7]],
  [0.48, 0.1, 0.04, [1.3, -4.1], -0.3, [1.2, -4.4]],
  [0.64, -0.3, -0.1, [0.2, -3.9], -0.9, [1.9, -5.2]],
  [0.74, -0.75, -0.24, [-0.3, -3.8], -1.1, [1.7, -5.7]],
  [0.86, -0.3, -0.06, [0.7, -4.1], -0.7, [1.3, -4.7]],
  [1, 0, 0.02, [1.5, -4.3], -0.5, [0.9, -4.1]],
];
function blow(t) {
  const i = ROUND.findIndex(([at]) => at > t);
  const [a, b] = [ROUND[i - 1], ROUND[i]];
  const u = (t - a[0]) / (b[0] - a[0]);
  const k = u * u * (3 - 2 * u);
  return a.map((v, j) => (Array.isArray(v) ? blend(v, b[j], k) : mix(v, b[j], k)));
}

// A sword, from the hand along its blade.
export function sword(ctx, [x, y], turn, pal, eye) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  parts(ctx, [
    ['card', [0.3, -0.16, 0.3, -0.16, 3.7, -0.13, 4.3, 0, 4.3, 0, 3.7, 0.13, 0.3, 0.16, 0.3, 0.16], [[0.6, 0, 3.4, 0]]],
    ['soft', [0.18, -0.62, 0.18, -0.62, 0.42, -0.62, 0.42, -0.62, 0.42, 0.62, 0.42, 0.62, 0.18, 0.62, 0.18, 0.62]],
    ['soft', [-0.7, -0.14, -0.7, -0.14, 0.2, -0.12, 0.2, -0.12, 0.2, 0.12, 0.2, 0.12, -0.7, 0.14, -0.7, 0.14]],
    ['card', round(-0.8, 0, 0.2)],
  ], '', pal, eye, { size: 4, width: 0.36 });
  ctx.restore();
}

// Two of every side: those that look to the right come first.
const KNIGHTS = [{ hat: 'helm' }, { skin: 2, hat: 'nasal', beard: 'soft' }, { skin: 1, hat: 'mail' }, { hat: 'kettle', beard: 'grey' }];

// A shield on the arm, striped or barred in the color of its house.
export function targe(ctx, [x, y], bars, color, pal, eye) {
  const p = path(soft, SHIELD);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.82, 1.06);
  form(ctx, p, pal.card, pal, eye, 0.55);
  within(ctx, p, () => {
    ctx.fillStyle = color;
    if (bars) ctx.fillRect(-2, -0.5, 4, 0.7);
    else ctx.fillRect(-0.24, -2, 0.48, 4);
    fine(ctx, eye.see(2, 6, 10), pal, eye, () => {
      for (let i = 0; i < 7; i++) {
        ctx.moveTo(0.94, -0.9 + i * 0.3);
        ctx.lineTo(0.36, -0.72 + i * 0.3);
      }
    });
  });
  ctx.lineWidth = 0.55 * eye.pen;
  ctx.strokeStyle = pal.ink;
  ctx.stroke(p);
  ctx.restore();
}

function knight(ctx, x, y, which, way, t, color, pal, eye, look) {
  const frame = Math.floor(t * 18);
  put(ctx, eye, `knight ${which} ${look} ${frame} ${color} ${pal.ink}`, x, y, [-5.4, -12, 7.6, 1.2], (pen) => {
    const [, hip, tilt, hand, point, guard] = blow(frame / 18);
    shadow(pen, 0.2, 0.1, 3.4, pal, eye);
    man(pen, {
      ...KNIGHTS[which], look, elbow: [1, -1], hose: 'card', near: false,
      hold: (c, h) => sword(c, h, point, pal, eye),
      front: (c) => targe(c, guard, which % 2, color, pal, eye),
    }, { hip: [hip, -2.7], tilt, nod: -tilt * 0.4, feet: [[-1.5 + hip * 0.2, 0.05], [1.5 + Math.max(0, hip) * 0.7, -0.05]], hands: [guard, hand] }, color, pal, eye);
  }, way);
}

// Whoever leads them watches from a horse, with a flag in the color of the house.
function captain(ctx, x, y, way, clock, color, pal, eye) {
  const bow = Math.round(clamp(0.2 + 0.9 * Math.sin(clock * 0.5), 0, 0.5) * 10) / 10;
  put(ctx, eye, `captain ${bow} ${color} ${pal.ink}`, x, y, [-5, -18.2, 7, 1.6], (pen) => {
    shadow(pen, 0, 0, 7, pal, eye);
    horse(pen, { coat: way > 0 ? 'card' : 'bay', bow, cloth: true }, color, pal, eye);
    pen.translate(-0.1, -3);
    man(pen, {
      hat: way > 0 ? 'nasal' : 'kettle', plume: true, hose: 'card', elbow: [-1, -1],
      hold: (c, [hx, hy]) => stick(c, [hx - 0.2, hy + 3, hx + 0.4, hy - 10], 0.26, pal, eye),
    }, { hip: [-0.2, -3.2], tilt: 0.02, nod: 0, feet: [[1.0, -0.3], [1.3, -0.3]], hands: [[2.0, -4.0], [1.6, -4.6]] }, color, pal, eye);
  }, way);
  // The flag flies with the wind, whichever way he looks.
  const go = clock * 1.1 + way;
  const t = Math.floor((go - Math.floor(go)) * 10) / 10;
  put(ctx, eye, `flag ${t} ${color} ${pal.ink}`, x + way * 1.9, y - 17.4, [-0.6, -1, 5.6, 4.4], (pen) => {
    const at = (u, v) => [u, v + Math.sin(t * TAU - u * 1.1) * 0.14 * u];
    form(pen, path((p) => {
      trace(p, [0, 1, 2, 3, 4, 5, 6].flatMap((i) => at(i * 0.8, 0)));
      p.lineTo(...at(3.7, 1.6));
      trace(p, [6, 5, 4, 3, 2, 1, 0].flatMap((i) => at(i * 0.8, 3.2)), true);
      p.closePath();
    }), color, pal, eye, 0.5);
    fine(pen, eye.see(4, 14, 22), pal, eye, () => {
      for (const v of [0.4, 2.8]) trace(pen, [0, 1, 2, 3, 4, 5].flatMap((i) => at(i * 0.8, v)));
      for (let i = 0; i < 5; i++) trace(pen, [...at(1.4 + i * 0.24, 0), ...at(1.2 + i * 0.24, 1.8 - i * 0.2)]);
    });
  });
}

// An archer who draws, looses and takes the next arrow.
function archer(ctx, x, y, way, t, color, pal, eye) {
  const frame = Math.floor(t * 12);
  const pull = frame < 6 ? clamp((frame * 2.6) / 12) : 0;
  put(ctx, eye, `archer ${frame} ${color} ${pal.ink}`, x, y, [-4, -11, 6, 1.2], (pen) => {
    shadow(pen, 0.4, 0.1, 3, pal, eye);
    const [bx, by] = [2.4, -6.2];
    man(pen, {
      hat: 'hood', sleeves: 'card', cloth: pal.card, elbow: [1, -1],
      hold: (c) => {
        // He aims high, over the heads of the others.
        c.save();
        c.translate(bx, by);
        c.rotate(-0.72);
        stick(c, [-0.9 - pull * 0.3, -2.7, 0, -1.9, 0.4, -0.8, 0.4, 0.8, 0, 1.9, -0.9 - pull * 0.3, 2.7], 0.22, pal, eye);
        fine(c, 1, pal, eye, () => trace(c, [-0.9 - pull * 0.3, -2.7, -0.95 - pull * 1.6, 0, -0.9 - pull * 0.3, 2.7]));
        if (pull) dart(c, -0.95 - pull * 1.6, 0, 0, 1, pal, eye);
        c.restore();
      },
    }, { hip: [0, -2.9], tilt: -0.2, nod: -0.3, feet: [[-1.1, 0.04], [1.1, -0.06]], hands: [[1.4 - pull * 1.1, -5.7 + pull * 0.9], [bx, by]] }, color, pal, eye);
  }, way);
}

// An arrow, from its end, `much` of which is above the ground.
function dart(ctx, x, y, turn, much, pal, eye) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  const w = Math.max(0.12, 0.9 * eye.px);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(3.7 * much, 0);
  if (much === 1) {
    ctx.moveTo(3.3, -0.26);
    ctx.lineTo(3.9, 0);
    ctx.lineTo(3.3, 0.26);
  }
  for (const v of [0.1, 0.36, 0.62]) for (const side of [-1, 1]) {
    ctx.moveTo(v + 0.3, 0);
    ctx.lineTo(v, side * 0.36);
  }
  ctx.stroke();
  ctx.restore();
}

// What has been lost on the field.
const LOST = {
  arrows: (ctx, color, pal, eye) => {
    for (const [x, y, turn] of [[-1.6, -2.6, 1.3], [0.2, -3, 1.42], [1.1, -2.2, 1.05]]) {
      dart(ctx, x, y, turn, 0.8, pal, eye);
      fine(ctx, eye.see(2, 6, 10), pal, eye, () => {
        const [a, b] = [x + Math.cos(turn) * 2.96, y + Math.sin(turn) * 2.96];
        bend(ctx, [a - 0.5, b + 0.16, a, b - 0.06, a + 0.6, b + 0.14]);
      }, 1.4);
    }
  },
  shield: (ctx, color, pal, eye) => {
    shadow(ctx, 0.6, 0.5, 3, pal, eye);
    ctx.save();
    ctx.transform(1.7, 0.2, -0.75, 0.86, 0, 0);
    form(ctx, path(soft, SHIELD), color, pal, eye, 0.4);
    form(ctx, path(round(0, -0.1, 0.32)), pal.card, pal, eye, 0.3);
    ctx.restore();
    // It is split.
    fine(ctx, eye.see(2, 6, 10), pal, eye, () => trace(ctx, [-0.5, -0.9, -0.2, -0.5, -0.5, -0.3, -0.1, 0.2]), 2.4);
    dart(ctx, 0.2, -2.8, 1.6, 0.7, pal, eye);
  },
  sword: (ctx, color, pal, eye) => {
    shadow(ctx, 0.1, 0.1, 2, pal, eye);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-5, -8, 10, 8.1);
    ctx.clip();
    sword(ctx, [-0.6, -3.5], 1.42, pal, eye);
    ctx.restore();
    fine(ctx, 1, pal, eye, () => bend(ctx, [-0.7, 0.16, 0, -0.1, 0.8, 0.14]), 1.4);
  },
  helmet: (ctx, color, pal, eye) => {
    shadow(ctx, 0.4, 0.5, 2.6, pal, eye);
    parts(ctx, [
      ['ink', round(-0.9, -0.5, 0.5, 0.9)],
      ['card', [-1.0, -1.4, -1.0, -1.4, 0.2, -1.5, 1.4, -0.6, 1.4, -0.6, 0.6, 0.3, -0.8, 0.44, -0.8, 0.44, -0.4, -0.4], [[-0.5, -1.4, -0.1, -0.5, -0.4, 0.4], [0.1, 0.2, 0.7, 0, 1.1, -0.4], [0.2, 0.34, 0.8, 0.14]]],
      ['cloth', [1.2, -0.7, 1.8, -1.2, 2.9, -0.9, 3.4, -0.1, 2.8, -0.3, 2.3, -0.2, 1.9, -0.4, 1.4, -0.4], [[1.6, -0.7, 2.4, -0.7, 3, -0.4]]],
    ], color, pal, eye, { size: 3, from: 6, width: 0.4 });
  },
  lance: (ctx, color, pal, eye) => {
    stick(ctx, [-3.4, 0.5, -0.4, -0.2], 0.28, pal, eye);
    stick(ctx, [0.3, 0.3, 3.2, 1.1], 0.28, pal, eye);
    parts(ctx, [
      ['card', [3.1, 0.9, 3.1, 0.9, 4.2, 1.1, 4.8, 1.5, 4.8, 1.5, 3.9, 1.5, 3, 1.3, 3, 1.3], [[3.2, 1.1, 4.5, 1.4]]],
      ['', [[-0.4, -0.2, -0.1, -0.5], [-0.4, -0.1, 0.1, -0.1], [0.3, 0.3, 0, 0], [0.3, 0.3, -0.1, 0.4]]],
      ['cloth', [1.4, 0.6, 1.4, 0.6, 2.8, 1, 2.8, 1, 2.6, 2.1, 2.6, 2.1, 1.9, 1.7, 1.1, 2, 1.1, 2]],
    ], color, pal, eye, { size: 3, width: 0.36 });
  },
};

// A crow that waits on the hilt of a sword. It looks around, and caws.
function crow(ctx, x, y, clock, pal, eye) {
  const now = speck(Math.floor(clock * 0.8), 5);
  const pose = now < 0.55 ? 'ahead' : now < 0.8 ? 'back' : 'caws';
  put(ctx, eye, `crow ${pose} ${pal.ink}`, x, y, [-2.4, -3, 2.2, 1], (pen) => {
    stick(pen, [-0.1, -0.4, -0.12, 0.16], 0.16, pal, eye);
    stick(pen, [0.24, -0.4, 0.2, 0.16], 0.16, pal, eye);
    pen.fillStyle = pal.ink;
    pen.fill(path(soft, [-1.95, 0.36, -1.95, 0.36, -1.1, -0.55, -0.4, -1.2, 0.3, -1.6, 0.86, -1.2, 0.7, -0.5, 0.1, -0.14, -0.6, -0.1, -1.6, 0.56, -1.6, 0.56]));
    const [hx, hy] = pose === 'caws' ? [0.76, -1.86] : [0.5, -1.8];
    pen.translate(hx, hy);
    pen.scale(pose === 'back' ? -1 : 1, 1);
    const beaks = pose === 'caws' ? [[0.2, -0.36, 0.2, -0.36, 0.96, -0.5, 0.96, -0.5, 0.3, -0.04], [0.26, 0, 0.8, 0.3, 0.8, 0.3, 0.1, 0.24]] : [[0.24, -0.26, 0.24, -0.26, 0.98, 0.04, 0.98, 0.04, 0.24, 0.22, 0.24, 0.22]];
    for (const line of [[-0.42, 0, -0.3, -0.42, 0.14, -0.46, 0.4, -0.16, 0.36, 0.2, 0, 0.5, -0.36, 0.4], ...beaks]) pen.fill(path(soft, line));
    pen.fillStyle = pal.card;
    pen.fill(path(round(0.14, -0.14, 0.09)));
    pen.scale(pose === 'back' ? -1 : 1, 1);
    pen.translate(-hx, -hy);
    // Light on its feathers.
    fine(pen, eye.see(2, 5, 9), { ink: pal.card }, eye, () => {
      for (const l of [[-1.5, 0.12, -0.7, -0.4, 0.3, -0.62], [-1.2, -0.2, -0.5, -0.64, 0.24, -0.86], [-0.76, -0.62, -0.3, -0.92, 0.2, -1.08], [-1.7, 0.36, -1.1, -0.1, -0.6, -0.24]]) bend(pen, l);
    });
  });
}

// Where they fight around the sign, and where things lie. The first are there in
// every battle, the others in larger ones.
const PAIRS = [[-19, 27], [20.5, 28.5], [-29.5, 12], [30.5, 13.5], [-11.5, 33], [12, 34]];
// Where they go if that is in the water.
const INLAND = [[-31, -2], [32, -3], [-28, -17], [29, -18], [-41, 5], [42, 4]];
// Where a pair is in its fight. If they are watched, they forget what they were doing.
function bout(i, seed, clock, mood) {
  const { lost, look } = mood(i);
  const t = clock - lost;
  return { go: t * (0.42 + 0.03 * i) + speck(seed, i + 20), drift: Math.sin(t * 0.5 + i * 2) * 0.8, look };
}
// Who fights where, and how much of them there is. Nobody fights in the water.
function paired(n, room) {
  return PAIRS.slice(0, Math.max(2, Math.min(6, n))).flatMap((spot, i) => {
    const up = room(...spot);
    return [[i, ...spot, up], [i, ...INLAND[i], (1 - up) * room(...INLAND[i])]];
  }).filter(([, , , up]) => up > 0);
}
const LYING = [['shield', -26, 21.5], ['arrows', 26, 20.6], ['sword', -34, 19.5], ['lance', 27, 32], ['helmet', -4.6, 36], ['arrows', -26, 31.5], ['sword', 4.6, 36.4], ['shield', 35.6, 20], ['helmet', 14.6, 23.4], ['arrows', -38, 9]];

// Dust under their feet, which the wind takes along.
const DUST = [-1.5, 0.3, -1.6, -0.5, -0.9, -0.9, -0.5, -0.6, -0.2, -1.3, 0.5, -1.0, 0.7, -0.6, 1.3, -0.7, 1.6, 0.1, 1.2, 0.36, 0, 0.42];
const WISPS = [[-1.5, 0.1, -1.5, -0.5, -0.9, -0.74, -0.6, -0.4, -0.8, -0.2], [-0.36, -0.7, -0.1, -1.1, 0.4, -0.9, 0.46, -0.56], [0.76, -0.4, 1.2, -0.56, 1.4, -0.2, 1.2, 0.04, 1.0, -0.06], [-0.5, 0.3, 0.2, 0.36, 0.8, 0.26]];
function dust(ctx, list, tint, pal, eye) {
  ctx.fillStyle = tint;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = eye.hair;
  for (const { x, y, r, much } of list) {
    const at = (line) => line.map((v, i) => (i % 2 ? y : x) + v * r);
    ctx.globalAlpha = much;
    ctx.beginPath();
    soft(ctx, at(DUST));
    ctx.fill();
    ctx.beginPath();
    for (const l of WISPS) bend(ctx, at(l));
    ctx.stroke();
  }
}

// Where each pair fights on the screen, for whoever wants to look at them.
export const pairs = (b, scale, dry) => paired(b.sides.size, (x, y) => dry(x * scale * fierce(b), y * scale * fierce(b))).map(([i, x, y]) => ({ i, x: b.x + x * scale * fierce(b), y: b.y + y * scale * fierce(b) }));

// The fight itself. The people in it are as large as those in the camps.
function melee(ctx, n, seed, colors, clock, pal, eye, scale, room, mood) {
  const unit = scale / eye.k;
  const people = sight(scale, scale, clock, eye.one);
  const all = [];
  // Where something is on the field, in the units of its people.
  const show = (x, y, draw) => room(x, y) > 0.5 && all.push([y, () => asDrawn(ctx, eye.near, () => draw(x / unit, y / unit), speck(seed, x))]);
  // Every other house fights from the left.
  const house = (side, i) => colors[(2 * i + (side > 0)) % colors.length];
  const tint = between(pal.land, pal.soft, 0.18);
  LYING.forEach(([what, x, y], i) => {
    if (i > 3 + n) return;
    const color = house(x, i);
    const at = x + 3 * (speck(seed, i) - 0.5);
    if (what === 'sword' && speck(seed, i + 40) < 0.7) show(at, y + 0.1, (u, v) => crow(ctx, u - 0.7, v - 4.6, clock + i, pal, people));
    show(at, y, (u, v) => put(ctx, people, `lost ${what} ${color} ${pal.ink}`, u, v, [-5, -5.6, 6, 3], (pen) => LOST[what](pen, color, pal, people)));
  });
  for (const [i, x, y] of paired(n, room)) {
    // Every pair has its own pace.
    const { go, drift, look } = bout(i, seed, clock, mood);
    const t = go - Math.floor(go);
    show(x, y, (u, v) => {
      for (const side of [-1, 1]) knight(ctx, u + side * 2.7 + drift, v + side * 0.12, side + 1 + ((seed + i) % 2), -side, side < 0 ? t : (t + 0.5) % 1, house(side, i), pal, people, look);
    });
    for (const front of [false, true]) show(x, y + (front ? 0.5 : -1), (u, v) => dust(ctx, [0, 1, 2].map((j) => {
      const w = clock * 0.23 + speck(i, j + 3 * front) + j / 3;
      const t = w - Math.floor(w);
      const far = front ? 0.62 : 1;
      return { x: u + drift + (j - 1) * 4.4 * far + 5 * t, y: v + (front ? 0.5 : -0.4) - 1.8 * t * far, r: (0.9 + 2.3 * t) * far, much: 0.62 * eye.near * Math.sin(Math.PI * t) };
    }), tint, pal, people));
  }
  if (n > 2) for (const side of [-1, 1]) {
    show(side * 41, 15 + side, (u, v) => captain(ctx, u, v, -side, clock + side * 1.7, house(side, 0), pal, people));
    const go = clock * 0.3 + (side + 1) * 0.28;
    show(side * 37.4, 27 + side * 1.5, (u, v) => archer(ctx, u, v, -side, go - Math.floor(go), house(side, 0), pal, people));
  }
  ctx.save();
  ctx.scale(unit, unit);
  for (const [, draw] of all.sort((a, b) => a[0] - b[0])) draw();
  // Arrows fly over the heads of the others.
  if (n > 2) for (const side of [-1, 1]) {
    const go = clock * 0.3 + (side + 1) * 0.28 - 0.5;
    const t = (go - Math.floor(go)) / 0.55;
    if (t > 1 || room(side * 37.4, 27) <= 0.5) continue;
    const [a, b, high] = [side * 35.6, side * (-24 - 10 * speck(Math.floor(go), side)), 190];
    const turn = Math.atan2(-high * (1 - 2 * t) + 8, b - a);
    const [x, y] = [mix(a, b, t) / unit, (22 - high * t * (1 - t) + 8 * t) / unit];
    asDrawn(ctx, eye.near, () => dart(ctx, x - 3.7 * Math.cos(turn), y - 3.7 * Math.sin(turn), turn, 1, pal, people));
  }
  ctx.restore();
}

// The same fight from afar, in a few strokes: two of them go for each other, one strikes
// and the other lifts his shield.
function brawl(ctx, n, seed, colors, clock, pal, more, room, mood) {
  for (const [i, x, y, up] of paired(n, room).sort((a, b) => a[2] - b[2])) {
    const { go, drift, look } = bout(i, seed, clock, mood);
    for (const side of [-1, 1]) {
      const [, hip, tilt, hand, point, guard] = blow((go + (side > 0 ? 0.5 : 0)) % 1);
      ctx.save();
      ctx.translate(x / more + (side * 2.7 + drift) * up, y / more);
      ctx.scale(-side * up, up);
      pawnAt(ctx, hip, tilt, hand, point, guard, colors[(2 * i + (side > 0)) % colors.length], pal, look);
      ctx.restore();
    }
  }
}
function pawnAt(ctx, hip, tilt, [hx, hy], point, [gx, gy], color, pal, look) {
  const lean = hip + tilt * 5;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (const foot of [-1.3, 1.3]) {
    ctx.moveTo(hip + foot * 0.3, -2.2);
    ctx.lineTo(foot + hip * 0.3, 0);
  }
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(hip - 1.3, -1.6);
  ctx.quadraticCurveTo(lean - 1.5, -4.6, lean, -4.9);
  ctx.quadraticCurveTo(lean + 1.5, -4.6, hip + 1.3, -1.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.card;
  ctx.beginPath();
  ctx.arc(lean + tilt, -5.8, 1.1, 0, TAU);
  ctx.fill();
  ctx.stroke();
  if (look === 'us') eyes(ctx, lean + tilt, -5.9, pal);
  ctx.fillStyle = pal.card;
  // His sword, and a shield before him.
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx + 4.6 * Math.cos(point), hy + 4.6 * Math.sin(point));
  ctx.lineWidth = 0.75;
  ctx.stroke();
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.ellipse(gx + 0.3, gy, 0.85, 1.35, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
}

const STEEL = ['#f7ecd2', '#2c1d12', '#d9a441'];

// One of the two swords over the burst, with its point up.
function blade(ctx, eye) {
  const [steel, dark, gold] = STEEL;
  ctx.fillStyle = steel;
  ctx.strokeStyle = dark;
  ctx.lineWidth = 0.9 * eye.pen;
  ctx.beginPath();
  ctx.moveTo(-1.8, 6);
  ctx.lineTo(-1.8, -14);
  ctx.lineTo(0, -18);
  ctx.lineTo(1.8, -14);
  ctx.lineTo(1.8, 6);
  ctx.closePath();
  ctx.fill();
  // One side of the blade lies in shade.
  ctx.fillStyle = dark;
  ctx.globalAlpha = 0.16;
  ctx.fillRect(0, -15.6, 1.8, 21.6);
  ctx.globalAlpha = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(-5, 6, 10, 2.2);
  ctx.rect(-1.2, 8.2, 2.4, 5.4);
  ctx.fillStyle = gold;
  // Knobs on the guard, and one at the end that keeps the balance.
  const pal = { ink: dark };
  for (const [x, y, r] of [[-5.2, 7.1, 1.25], [5.2, 7.1, 1.25], [0, 14.4, 1.75]]) round(x, y, r)(ctx);
  ctx.lineWidth = 1.8 * eye.pen;
  ctx.stroke();
  ctx.fill();
  fine(ctx, 1, pal, eye, () => {
    // The groove, and shade along the edge.
    trace(ctx, [-0.44, 5.8, -0.44, -10.6, 0, -11.6, 0.44, -10.6, 0.44, 5.8]);
    trace(ctx, [0, -11.6, 0, -17.6]);
    for (let i = 0; i < 30; i++) {
      const y = 5.6 - i * 0.66;
      ctx.moveTo(1.72, y);
      ctx.lineTo(1.72 - 0.5 - 0.5 * speck(i, 7), y + 0.3);
    }
    // Lines on the guard, and wire around the grip.
    trace(ctx, [-4.6, 7.6, 4.6, 7.6]);
    for (let i = 0; i < 9; i++) trace(ctx, [-1.2, 9 + i * 0.5, 1.2, 8.7 + i * 0.5]);
    for (const side of [-1, 1]) for (const k of [3.4, 3.9, 4.4]) trace(ctx, [side * k, 6.1, side * k, 8.1]);
  });
  fine(ctx, 1, pal, eye, () => {
    for (const x of [-4, 4]) trace(ctx, [x, 6.1, x, 8.1]);
    round(0, 14.4, 0.9)(ctx);
    for (const x of [-5.2, 5.2]) for (const k of [0.3, 0.6, 0.9]) bend(ctx, [x + k, 6.4, x + k + 0.14, 7.1, x + k, 7.8]);
    for (const k of [1.1, 1.36]) bend(ctx, [k - 0.3, 13.2, k + 0.2, 14.4, k - 0.3, 15.6]);
  });
}

// How much larger a battle is drawn the more take part in it. The sign over it and the
// arrows there hardly grow once one sees who fights, or they would hide what it is for.
const fierce = (b) => Math.min(1.6, 0.86 + 0.09 * b.sides.size);
export const signed = (scale) => scale / (1 + 0.3 * Math.max(0, scale - 1.9));
export const starry = (b, scale) => fierce(b) * signed(scale);

// Where the number of those who fight stands, next to the star over them.
export const numbered = (b) => (b.aside ? [31, 5] : [0, 25]);

// Swords over a burst, with fires around it that never go out. Up close one sees
// who fights. They wear the colors of their `houses`, if those are known, and
// when a house fights itself its other side wears plain cloth.
export function fight(ctx, b, pal, scale, clock, houses = [], zoom = 1, dry = () => 1, mood = () => ({ lost: 0 })) {
  const n = b.sides.size;
  const [field, sign] = [scale * fierce(b), starry(b, scale)];
  const [wide, eye] = [field, sign].map((s) => sight(s, scale, 0, unit(ctx)));
  const { near } = eye;
  const seed = Math.round(b.mx * 31 + b.my);
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.scale(field, field);
  if (near && !inSight(ctx, [-56, -52, 60, 46])) return ctx.restore();
  (near ? shine : light)(ctx, 0, 0, 44, pal, 0.85 + 0.15 * Math.sin(clock * 5 + b.mx), wide);
  fire(ctx, -15, 11, 5, clock + 1.3, pal, wide);
  fire(ctx, 15, 12, 6, clock + 4.1, pal, wide);
  ctx.save();
  ctx.scale(sign / field, sign / field);
  const roll = dice(seed);
  const rays = [];
  for (let i = 0; i < 22; i++) {
    const far = (i % 2 ? 12.5 : 19 + 4 * roll()) * (1 + 0.035 * Math.sin(clock * 6 + i));
    rays.push([Math.cos((i / 22) * TAU) * far, Math.sin((i / 22) * TAU) * far * 0.92]);
  }
  const burst = () => {
    ctx.beginPath();
    for (const [x, y] of rays) ctx.lineTo(x, y);
    ctx.closePath();
  };
  burst();
  ctx.fillStyle = pal.blood;
  ctx.fill();
  engrave(ctx, rays, pal, eye);
  burst();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = eye.pen;
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * (0.76 + 0.07 * Math.sin(clock * 3.2 + b.mx)));
    blade(ctx, eye);
    ctx.restore();
  }
  // Sparks where the blades meet.
  ctx.fillStyle = '#ffe28a';
  for (let i = 0; i < 5; i++) {
    const t = (clock * 1.3 + i * 0.37) % 1;
    const a = i * 2.1 + Math.floor(clock * 1.3 + i * 0.37) * 1.7;
    const [x, y, r] = [Math.cos(a) * 20 * t, Math.sin(a) * 20 * t - 5 + 9 * t * t, 1.3 * (1 - t) + 0.3];
    ctx.globalAlpha = 1 - t;
    ctx.beginPath();
    for (let j = 0; j < 8; j++) {
      const far = r * (j % 2 ? 0.26 : 1.5);
      ctx[j ? 'lineTo' : 'moveTo'](x + Math.cos((j / 8) * TAU) * far, y + Math.sin((j / 8) * TAU) * far);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  const colors = houses.length > 1 ? houses : [houses[0] ?? pal.red, pal.soft];
  // From afar there would be no room for them.
  const seen = clamp((zoom - 1.4) / 0.6);
  const room = (x, y) => dry(x * field, y * field);
  if (seen) asSign(ctx, near, () => {
    ctx.save();
    // They are a little larger than life, or nobody would notice them.
    const more = (mix(1.4, 1, Math.min(1, 3 * near)) * seen * scale) / field;
    ctx.scale(more, more);
    brawl(ctx, n, seed, colors, clock, pal, more, room, mood);
    ctx.restore();
  });
  if (near) melee(ctx, n, seed, colors, clock, pal, wide, scale, room, mood);
  ctx.scale(sign / field, sign / field);
  ctx.font = '13px Uncial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = mix(3.8, 2.4, near);
  if (near) {
    ctx.globalAlpha = near;
    ctx.lineWidth += 2 * eye.px;
    ctx.strokeStyle = pal.ink;
    ctx.strokeText(n, ...numbered(b));
    ctx.globalAlpha = 1;
    ctx.lineWidth -= 2 * eye.px;
  }
  ctx.strokeStyle = pal.card;
  ctx.strokeText(n, ...numbered(b));
  ctx.fillStyle = pal.blood;
  ctx.fillText(n, ...numbered(b));
  ctx.restore();
}

// Every ray of the burst has a side in the light and a side in shade.
function engrave(ctx, rays, pal, eye) {
  const n = rays.length;
  const sides = [];
  for (let i = 0; i < n; i += 2) for (const next of [rays[(i + 1) % n], rays[(i + n - 1) % n]]) {
    // How far this side is turned from the light in the upper left.
    const [dx, dy] = [next[0] - rays[i][0] * 0.6, next[1] - rays[i][1] * 0.6];
    sides.push({ tip: rays[i], low: next, dark: (dx + dy) / Math.hypot(dx, dy) });
  }
  for (const [tint, much, some] of [[pal.ink, 0.24, (d) => d > 0.15], [pal.card, 0.14, (d) => d < -0.5]]) {
    ctx.fillStyle = tint;
    ctx.globalAlpha = much;
    ctx.beginPath();
    for (const { tip, low, dark } of sides) if (some(dark)) {
      ctx.moveTo(0, 0);
      ctx.lineTo(...tip);
      ctx.lineTo(...low);
      ctx.closePath();
    }
    ctx.fill();
  }
  fine(ctx, 1, pal, eye, () => {
    for (const { tip: [x, y], low: [a, b], dark } of sides) {
      // Hatching from the edge towards the ridge of the ray.
      const many = dark > 0.15 ? 15 : dark > -0.5 ? 7 : 0;
      const long = dark > 0.15 ? 0.82 : 0.36;
      for (let i = 1; i <= many; i++) {
        const t = i / (many + 1);
        const [ex, ey] = [mix(x, a, t), mix(y, b, t)];
        ctx.moveTo(ex, ey);
        ctx.lineTo(mix(ex, x * (1 - 0.6 * t), long), mix(ey, y * (1 - 0.6 * t), long));
      }
    }
    for (const [x, y] of rays) {
      ctx.moveTo(x, y);
      ctx.lineTo(0, 0);
    }
  });
  // A bright line runs around within the edge.
  ctx.strokeStyle = pal.card;
  ctx.lineWidth = eye.hair;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  rays.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x * (i % 2 ? 0.94 : 0.9), y * (i % 2 ? 0.94 : 0.9)));
  ctx.closePath();
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// The way an army takes to a battle, as old plans show it: an arrow that bends, and
// of which much is left to the imagination if it comes from `far`, which goes from 0
// to 1. Up close it is a ribbon, and the barbs on it move on to the battle.
export function arrow(ctx, { from: [ax, ay], by: [bx, by], to: [cx, cy], far }, color, pal, scale, clock) {
  const eye = sight(scale, scale, 0, unit(ctx));
  const { near } = eye;
  const at = (t) => [(1 - t) ** 2 * ax + 2 * t * (1 - t) * bx + t * t * cx, (1 - t) ** 2 * ay + 2 * t * (1 - t) * by + t * t * cy];
  const turn = Math.atan2(cy - by, cx - bx);
  // Up close it would be a wire across the land, so only its last stretch is left.
  const long = Math.hypot(cx - ax, cy - ay);
  const close = far * near;
  const turns = mix(clamp(0.8 * far + 0.05, 0.05, 0.8), Math.max(0.8, 1 - (330 * scale) / long), close);
  const faint = Math.round(0x12 * (1 - close)).toString(16).padStart(2, '0');
  const fading = (tint, first, next, last = '') => {
    const ink = ctx.createLinearGradient(ax, ay, cx, cy);
    for (const [t, much] of [[0, far > 0.15 ? '00' : first], [turns, far > 0.15 ? faint : next], [1, last]]) ink.addColorStop(t, tint + much);
    return ink;
  };
  const many = near ? 48 : 14;
  ctx.fillStyle = fading(color, 'aa', 'bb');
  ctx.globalAlpha = 0.7;
  stroke(ctx, Array.from({ length: many + 1 }, (_, i) => at(i / many)).flat(), 5 * scale, { taper: 0.85, from: 0 });
  asSign(ctx, near, () => {
    ctx.globalAlpha *= 0.7;
    ctx.beginPath();
    for (const [a, r] of [[0, 7], [-2.2, 9], [2.2, 9]]) ctx.lineTo(cx + Math.cos(turn + a) * r * scale, cy + Math.sin(turn + a) * r * scale);
    ctx.closePath();
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  if (!near) return;
  // Its edges and the barbs, as far as they are on the page.
  const m = ctx.getTransform();
  const [w, h, room] = [ctx.canvas.width / m.a, ctx.canvas.height / m.d, 12 * scale];
  const shown = ([x, y]) => x > -room && x < w + room && y > -room && y < h + room;
  const seen = Array.from({ length: 65 }, (_, i) => i / 64).filter((t) => shown(at(t)));
  if (!seen.length) return;
  const [first, last] = [Math.max(0.01, seen[0] - 1 / 64), Math.min(1, seen.at(-1) + 1 / 64)];
  // A spot on it, `v` of the way from its middle to its edge.
  const on = (t, v) => {
    const [x, y] = at(t);
    const [dx, dy] = [(1 - t) * (bx - ax) + t * (cx - bx), (1 - t) * (by - ay) + t * (cy - by)];
    const k = (v * 2.5 * scale * (0.15 + 0.85 * Math.sin(Math.PI * t))) / (Math.hypot(dx, dy) || 1);
    return [x - dy * k, y + dx * k];
  };
  ctx.globalAlpha = near;
  ctx.strokeStyle = fading(pal.ink, '44', '77', 'bb');
  ctx.lineWidth = 0.42 * eye.pen * scale;
  ctx.beginPath();
  for (const v of [-1, 1]) for (let i = 0; i <= 40; i++) ctx[i ? 'lineTo' : 'moveTo'](...on(mix(first, last, i / 40), v));
  ctx.stroke();
  const barbs = Math.max(1, Math.round(long / (7 * scale)));
  const back = (2.3 * scale) / long;
  const gone = (clock * 0.5) % 1;
  ctx.strokeStyle = fading(pal.ink, '33', '66', '99');
  ctx.beginPath();
  for (let i = Math.floor(first * barbs); i <= last * barbs; i++) {
    const t = (i + gone) / barbs;
    if (t < 0.05 || t > 0.985) continue;
    ctx.moveTo(...on(t - back, -0.9));
    ctx.quadraticCurveTo(...on(t - 0.2 * back, -0.5), ...on(t, 0));
    ctx.quadraticCurveTo(...on(t - 0.2 * back, 0.5), ...on(t - back, 0.9));
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  // One half of the head lies in shade.
  if (!shown([cx, cy])) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(turn);
  ctx.scale(scale, scale);
  ctx.globalAlpha = near;
  const head = path(soft, [8.4, 0, 8.4, 0, 1, 1.9, -6.4, 7.9, -6.4, 7.9, -4, 3, -4, -3, -6.4, -7.9, -6.4, -7.9, 1, -1.9]);
  form(ctx, head, color, pal, eye, 0.6);
  within(ctx, head, () => fine(ctx, near, pal, eye, () => {
    const low = Math.cos(turn) < 0 ? -1 : 1;
    trace(ctx, [7.2, 0, -4, 0]);
    for (let u = 6; u > -4.5; u -= 0.55) trace(ctx, [u, 0.1 * low, u - 1.4, low * (0.1 + 0.46 * (7.6 - u) * (0.74 + 0.24 * speck(u, 9)))]);
  }, 1.4));
  ctx.restore();
}

// Two spears crossed in the ground: two camps are at work on the same thing, and it
// would still fit together.
export function crossed(ctx, x, y, scale, colors, pal, clock) {
  const eye = sight(scale, scale, clock, unit(ctx));
  const { near } = eye;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  asSign(ctx, near, () => {
    ctx.strokeStyle = pal.soft;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (const s of [-1, 1]) trace(ctx, [-7 * s, 7, 7 * s, -7, 3.6 * s, -6.4]);
    ctx.stroke();
  });
  asDrawn(ctx, near, () => put(ctx, eye, `crossed ${colors} ${pal.ink}`, 0, 0, [-9.6, -10.6, 11, 9], (pen) => spears(pen, colors, pal, eye)));
  ctx.restore();
}

function spears(ctx, colors, pal, eye) {
  shadow(ctx, -1, 7.2, 8, pal, eye);
  [-1, 1].forEach((side, i) => {
    stick(ctx, [-6.6 * side, 7.2, 6.2 * side, -6.2], 0.5, pal, eye);
    ctx.save();
    ctx.translate(6.2 * side, -6.2);
    ctx.rotate(side * 0.762);
    ctx.scale(1.9, 1.9);
    // Each carries the color of its house below the blade.
    form(ctx, path(soft, [0, 0.4, 0, 0.4, 1.5 * side, 0.7, 2.7 * side, 0.3, 2.7 * side, 0.3, 2.2 * side, 0.95, 2.9 * side, 1.5, 2.9 * side, 1.5, 1.4 * side, 1.7, 0, 1.6, 0, 1.6]), colors[i], pal, eye, 0.4);
    const [line, marks] = BLADES.spear;
    form(ctx, path(soft, line), pal.card, pal, eye, 0.4);
    fine(ctx, eye.see(1.6, 4, 7), pal, eye, () => {
      for (const m of marks) bend(ctx, m);
      for (const v of [0.8, 1.2]) bend(ctx, [0.3 * side, v, 1.3 * side, v + 0.22, 2.2 * side, v - 0.06]);
    });
    ctx.restore();
  });
  // A rope holds them together, and grass has grown around their feet.
  const w = 0.5;
  for (const turn of [0.762, -0.762]) {
    ctx.save();
    ctx.translate(-0.2, 0.5);
    ctx.rotate(turn);
    form(ctx, path((p) => p.rect(-w, -0.62, 2 * w, 1.24)), pal.card, pal, eye, 0.36);
    fine(ctx, eye.see(1, 4, 7), pal, eye, () => {
      for (const v of [-0.3, 0, 0.3]) trace(ctx, [-w, v, w, v]);
    });
    ctx.restore();
  }
  fine(ctx, 1, pal, eye, () => {
    for (const side of [-1, 1]) for (let i = 0; i < 7; i++) {
      const at = -6.7 * side - 0.9 + i * 0.3;
      trace(ctx, [at, 7.5, at + (i - 3) * 0.16, 7.5 - 0.6 - 0.7 * speck(i, side + 5)]);
    }
  }, 1.3);
}

// A ball of smoke, one wide, is a ring of round bulges. Each goes from one corner
// to the next.
const LUMPS = 8;
function lumps(seed) {
  const turn = speck(seed, 1) * TAU;
  const corners = Array.from({ length: LUMPS }, (_, i) => [turn + ((i + 0.45 * speck(seed, i + 2)) / LUMPS) * TAU, 0.8 + 0.12 * speck(i, seed)]);
  corners.push([corners[0][0] + TAU, corners[0][1]]);
  return corners.slice(1).map(([b, q], i) => ({ a: corners[i][0], p: corners[i][1], b, q, high: 0.26 + 0.13 * speck(seed, i + 20) }));
}
const [LEAST, MOST] = [0.8, 1.31]; // how far out the edge can be

// A spot on a bulge. It is halfway around at 0.5, and past 1 it curls inward.
function onBulge({ a, b, p, q, high }, t) {
  const u = (1 - Math.cos(Math.PI * t)) / 2;
  const turn = mix(a, b, u);
  const far = mix(p, q, u) + high * Math.sin(Math.PI * t) * (t > 1 ? 1.2 - 0.6 * (t - 1) : 1);
  return [Math.cos(turn) * far, Math.sin(turn) * far];
}

// A ball keeps its shape as it rises and grows, so its outline is drawn only once,
// with `many` spots on every bulge and some more for the curl.
const outlines = new Map();
function outline(seed, many) {
  const key = seed * 100 + many;
  let ball = outlines.get(key);
  if (!ball) {
    const ring = lumps(seed);
    const spots = ring.map((l) => Array.from({ length: Math.ceil(many * 1.5) + 1 }, (_, i) => onBulge(l, i / many)));
    const shape = path((p) => {
      spots.forEach((bulge, j) => {
        for (let i = j ? 1 : 0; i <= many; i++) p[i + j ? 'lineTo' : 'moveTo'](...bulge[i]);
      });
      p.closePath();
    });
    ball = { ring, many, spots, shape };
    if (outlines.size > 600) outlines.clear();
    outlines.set(key, ball);
  }
  return ball;
}

// Whether the middle of a ball is less than `far` from a spot.
const beside = (o, x, y, far) => far > 0 && (o.x - x) ** 2 + (o.y - y) ** 2 < far * far;

// Whether a ball covers a spot.
function covers(o, x, y) {
  const [dx, dy] = [x - o.x, y - o.y];
  const far = (dx * dx + dy * dy) / (o.r * o.r);
  if (far > MOST * MOST) return false;
  if (far < LEAST * LEAST) return true;
  const { ring } = o;
  const turn = Math.atan2(dy, dx);
  const t = turn + TAU * Math.ceil((ring[0].a - turn) / TAU);
  const { a, b, p, q, high } = ring.find((l) => t <= l.b) ?? ring[0];
  const u = (t - a) / (b - a);
  return Math.sqrt(far) < mix(p, q, u) + high * 2 * Math.sqrt(Math.max(0, u * (1 - u))) - 0.01;
}

// A great cloud of balls, the last one in front. It is one piece, and the light
// falls on it from the upper left. `thin` tells from where up one can see through it
// more and more, and up to where. `box` is the part of it that is on the screen.
function billow(ctx, list, tint, much, thin, box, pal, eye) {
  const spot = ({ x, y, r }, turn, far) => [x + Math.cos(turn) * far * r, y + Math.sin(turn) * far * r];
  const balls = list
    .filter(({ x, y, r }) => x + MOST * r > box.left && x - MOST * r < box.right && y + MOST * r > box.top && y - MOST * r < box.low)
    .filter((b, i, all) => !all.some((o, j) => j > i && beside(o, b.x, b.y, LEAST * o.r - MOST * b.r)))
    .map((b) => ({ ...b, ...outline(b.seed, 6 + 2 * Math.round(4 * eye.see(b.r, 20, 200))) }));
  const whole = path((p) => {
    for (const { x, y, r, shape } of balls) p.addPath(shape, { a: r, d: r, e: x, f: y });
  });
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = eye.hair;
  ctx.globalAlpha = much;
  // Thin lines beside each other are the quickest way to a thick one.
  for (const off of [0.4, 0.9]) {
    ctx.save();
    ctx.translate(off * eye.px, off * eye.px);
    ctx.stroke(whole);
    ctx.restore();
  }
  ctx.fillStyle = tint;
  ctx.fill(whole);
  // From here on up the land behind it shows.
  const veil = ctx.createLinearGradient(0, thin[0], 0, thin[1]);
  for (let i = 0; i <= 4; i++) veil.addColorStop(i / 4, `rgba(0, 0, 0, ${0.66 * Math.sin((Math.PI * i) / 8) ** 1.5})`);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = veil;
  ctx.fill(whole);
  ctx.globalCompositeOperation = 'source-over';

  const [wash, lines] = [new Path2D(), new Path2D()];
  const bulge = (b, l, j, { before, behind }) => {
    const { r, seed, spots } = b;
    const mid = (l.a + l.b) / 2;
    // A small one has no edge below, where it grows out of a large one.
    if (b.small && Math.sin(mid) > 0.3) return;
    const [cx, cy] = spot(b, mid, 0.95);
    const wide = 0.5 * r;
    if (cx + wide < box.left || cx - wide > box.right || cy + wide < box.top || cy - wide > box.low) return;
    const over = before.filter((o) => beside(o, cx, cy, MOST * o.r + wide));
    if (over.some((o) => beside(o, cx, cy, LEAST * o.r - wide))) return;
    const open = (x, y) => !over.some((o) => covers(o, x, y));
    const under = behind.filter((o) => beside(o, cx, cy, MOST * o.r + wide));
    // How far it is turned from the light.
    const dark = -Math.cos(mid + Math.PI * 0.75);
    // Its edge, which ends in a curl.
    let go = false;
    const last = Math.ceil(b.many * mix(1, 1.5, eye.see(r, 10, 26)));
    const back = [];
    const at = (i) => [b.x + spots[j][i][0] * r, b.y + spots[j][i][1] * r];
    // What lies between two spots that one sees can be seen as well.
    const shown = [];
    for (let i = 1; i <= last; i += 2) shown[i] = open(...at(i));
    for (let i = 0; i <= last; i += 2) shown[i] = shown[i - 1] === shown[i + 1] ? shown[i + 1] : open(...at(i));
    for (let i = 0; i <= last; i++) {
      const [x, y] = at(i);
      const seen = shown[i];
      if (seen) lines[go ? 'lineTo' : 'moveTo'](x, y);
      if (dark > 0.1 && seen && i <= b.many) {
        wash[back.length ? 'lineTo' : 'moveTo'](x, y);
        // It reaches inward as far as one can see.
        let deep = (0.12 + 0.3 * dark) * Math.sin((Math.PI * i) / b.many);
        while (deep > 0.03 && !open(mix(x, b.x, deep), mix(y, b.y, deep))) deep *= 0.6;
        back.push(deep > 0.03 ? [mix(x, b.x, deep), mix(y, b.y, deep)] : [x, y]);
      }
      go = seen;
    }
    for (const [x, y] of back.reverse()) wash.lineTo(x, y);
    const near = eye.see(r, 14, 32);
    if (!near) return;
    // Lines have a distance from each other, and new ones come in between.
    const fit = Math.log2(Math.max(2, (r * eye.k * 0.8) / (5 + 3 * eye.see(r, 60, 300))));
    const many = 2 ** Math.ceil(fit);
    for (let i = 1; i < many; i++) {
      const t = i / many;
      if (!shown[Math.round(t * b.many)]) continue;
      const luck = near * (i % 2 ? 1 + fit - Math.ceil(fit) : 1) * (0.55 + 0.45 * speck((i * 128) / many, seed + j));
      const [u, v] = onBulge(l, t);
      const [x, y] = [b.x + u * r, b.y + v * r];
      if (dark > -0.1) {
        // Shade within, where it turns away.
        const long = 0.3 * (dark + 0.25) * luck * Math.sin(Math.PI * t);
        const turn = mix(l.a, l.b, (1 - Math.cos(Math.PI * t)) / 2) - 0.1;
        lines.moveTo(x, y);
        lines.lineTo(x - Math.cos(turn) * long * r, y - Math.sin(turn) * long * r);
      }
      if (dark < 0.35 && under.length) {
        // Dark smoke behind its bright edge makes it stand out.
        const [p, q] = [0.04, 0.05 + 0.15 * luck * (0.7 - dark)].map((k) => spot({ x, y, r }, mid + (t - 0.5) * 1.3, k));
        if (!open(...q) || !under.some((o) => covers(o, ...q))) continue;
        lines.moveTo(...p);
        lines.lineTo(...q);
      }
    }
  };
  for (const b of balls) {
    const around = balls.filter((o) => o !== b && beside(o, b.x, b.y, MOST * (o.r + b.r)));
    const sides = { before: around.filter((o) => o.t < b.t), behind: around.filter((o) => o.t > b.t) };
    b.ring.forEach((l, j) => bulge(b, l, j, sides));
    // Smaller curls on its face.
    for (let j = 0; j < 4 * eye.see(b.r, 24, 60) + 9 * eye.see(b.r, 90, 300); j++) {
      const size = (j < 4 ? 0.17 : 0.09) * (0.8 + 0.6 * speck(j, b.seed + 7)) * b.r;
      const [x, y] = spot(b, 2.4 * j + b.seed, 0.2 + 0.45 * Math.sqrt(speck(b.seed, j + 60)));
      if (sides.before.some((o) => covers(o, x - size, y - size) || covers(o, x + size, y + size) || covers(o, x + size, y - size))) continue;
      for (let i = 0; i <= 14; i++) lines[i ? 'lineTo' : 'moveTo'](x + Math.cos(i * 0.34 - 2.8) * size * (i < 11 ? 1.15 : 1.15 - (i - 10) * 0.14), y + Math.sin(i * 0.34 - 2.8) * size * (i < 11 ? 1 : 1 - (i - 10) * 0.14));
      for (let i = 0; i < 7; i++) {
        const [c, d] = [Math.cos(i * 0.28 - 0.6), Math.sin(i * 0.28 - 0.6)];
        lines.moveTo(x + c * size * 1.1, y + d * size * 0.96);
        lines.lineTo(x + c * size * 0.78, y + d * size * 0.6);
      }
    }
  }
  ctx.fillStyle = pal.shade;
  ctx.fill(wash);
  ctx.stroke(lines);
  ctx.globalAlpha = 1;
}

// Smoke from a mountain that never gets a rest. Up close it wells out of the
// crater in one great cloud, and `near` tells how much of that is to be seen.
export function plume(ctx, x, y, s, clock, pal, near) {
  const eye = sight(s, s, 0, unit(ctx));
  // The drawing comes first, over the smoke as it is from afar, which then goes.
  const much = clamp(2 * near);
  if (near && !inSight(ctx, [x - 16 * s, y - 56 * s, x + 44 * s, y + 14 * s])) return;
  if (near < 1) for (let i = 0; i < 14; i++) {
    const t = (Math.abs(clock) * 0.06 + i / 14) % 1;
    const [a, b, r] = [x + (26 * t * t + Math.sin(clock * 0.8 + i * 2) * 3 * t) * s, y - 40 * t * s, (3 + 10 * t) * s];
    const puff = ctx.createRadialGradient(a, b, 0, a, b, r);
    puff.addColorStop(0, pal.soft);
    puff.addColorStop(1, 'transparent');
    ctx.globalAlpha = 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.05)) * (1 - t * 0.4) * clamp(2 - 2 * near);
    ctx.fillStyle = puff;
    ctx.beginPath();
    ctx.arc(a, b, r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (!near) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // Some of it seethes in the crater, and the rest rises, grows, thins and comes apart.
  const balls = [-2.3, 2.2, 0.1].map((a, i) => ({ t: -1 - i, seed: 900 + i, r: 1.3 + 0.16 * Math.sin(clock * 0.9 + i * 2), x: a, y: 1.9 + 0.17 * i }));
  for (let i = 0; i < 18; i++) {
    const go = clock * 0.05 + i / 18;
    const t = go - Math.floor(go);
    const seed = (((Math.floor(go) * 18 + i) % 900) + 900) % 900;
    const r = (2 + 6.4 * t ** 0.9) * (0.75 + 0.45 * speck(seed, 3)) * (1 - clamp((t - 0.66) / 0.34) ** 1.6);
    if (r > 0.1) balls.push({ t, seed, r, x: 22 * t * t + Math.sin(clock * 0.5 - 5 * t) * 2 * t + (speck(seed, 4) - 0.5) * r * 1.1, y: Math.min(3 - 34 * t, 3.5 - 1.15 * r) });
  }
  // The closer one looks, the more small ones there are on the large ones.
  for (const { t, seed, r, x, y } of [...balls]) {
    const many = 5 * eye.see(r, 26, 110);
    for (let j = 0; j < many; j++) {
      const grown = Math.min(1, many - j);
      const [turn, far] = [speck(seed, 5) * TAU + j * 2.4, r * (0.3 + 0.38 * Math.sqrt(speck(seed, j + 40)))];
      balls.push({ t: t - 0.008 * (j + 1), small: true, seed: seed + 1000 * (j + 1), r: r * grown * (0.26 + 0.2 * speck(seed, j + 50)), x: x + Math.cos(turn) * far, y: y + Math.sin(turn) * far });
    }
  }
  const m = ctx.getTransform();
  const box = { left: -m.e / m.a, top: -m.f / m.d, right: (ctx.canvas.width - m.e) / m.a, low: (ctx.canvas.height - m.f) / m.d };
  billow(ctx, balls.sort((a, b) => b.t - a.t), between(pal.land, pal.soft, 0.09), much, [-3, -27], box, pal, eye);
  // Sparks shoot up, and go out.
  for (const [color, from] of [[HOT[0], 0], [HOT[1], 8], [HOT[2], 16]]) {
    ctx.fillStyle = color;
    ctx.globalAlpha = much;
    ctx.beginPath();
    for (let i = from; i < from + 8; i++) {
      const go = clock * 0.3 + i * 0.37;
      const t = go - Math.floor(go);
      const luck = speck(Math.floor(go), i + 3);
      const at = (v) => [(luck - 0.5) * 7 * (0.4 + 1.6 * v), 3 - (30 * v - 26 * v * v) * (0.6 + 0.5 * speck(i, Math.floor(go)))];
      lash(ctx, ...at(t), ...at(Math.max(0, t - 0.03)), Math.min(0.24, 1.8 * eye.px) * (1 - t));
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}
