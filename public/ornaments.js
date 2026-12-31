// What makes it a map: the rose of the winds, the frame and the title.

import { stroke } from './pen.js';
import { HIGH, WIDE } from './world.js';

export function compass(ctx, { x, y, size: r }, pal, eye) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = pal.soft;
  ctx.lineWidth = 0.7;
  for (const k of [0.62, 0.66]) {
    ctx.beginPath();
    ctx.arc(0, 0, r * k, 0, 2 * Math.PI);
    ctx.stroke();
  }
  for (let i = 0; i < 32; i++) {
    ctx.rotate(Math.PI / 16);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.62);
    ctx.lineTo(0, -r * (i % 2 ? 0.58 : 0.55));
    ctx.stroke();
  }
  ctx.strokeStyle = pal.ink;
  for (const [turn, far] of [[Math.PI / 4, 0.6], [0, 1]]) {
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate(turn + (i * Math.PI) / 2);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(side * r * 0.115, -r * 0.13);
        ctx.lineTo(0, -r * far);
        ctx.closePath();
        ctx.fillStyle = side < 0 ? pal.card : turn ? pal.soft : pal.red;
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  ctx.fillStyle = pal.ink;
  ctx.font = `${r * 0.34}px Uncial`;
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -r * 1.07);
  ctx.restore();
}

// Three lines around the sheet, with a scale between them.
export function frame(ctx, pal, eye) {
  ctx.strokeStyle = pal.ink;
  for (const [inset, w] of [[14, 2.2], [19, 0.7], [29, 0.7]]) {
    ctx.lineWidth = w;
    ctx.strokeRect(inset, inset, WIDE - 2 * inset, HIGH - 2 * inset);
  }
  ctx.fillStyle = pal.ink;
  const [across, down] = [40, 25];
  for (let i = 0; i < across; i += 2) {
    const w = (WIDE - 58) / across;
    ctx.fillRect(29 + i * w, 21.5, w, 5);
    ctx.fillRect(29 + (i + 1) * w, HIGH - 26.5, w, 5);
  }
  for (let i = 0; i < down; i += 2) {
    const h = (HIGH - 58) / down;
    ctx.fillRect(21.5, 29 + i * h, 5, h);
    ctx.fillRect(WIDE - 26.5, 29 + (i + 1) * h, 5, h);
  }
}

// A knot in each corner, and the degrees along the edges.
export function trimmings(ctx, pal, eye) {
  ctx.strokeStyle = pal.ink;
  for (const [cx, cy, sx, sy] of [[29, 29, 1, 1], [WIDE - 29, 29, -1, 1], [29, HIGH - 29, 1, -1], [WIDE - 29, HIGH - 29, -1, -1]]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    for (const [r, w] of [[30, 1.3], [25.5, 0.6], [12, 0.6]]) {
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI / 2);
      ctx.stroke();
    }
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const [a, b] = [(i / 4) * (Math.PI / 2), ((i + 1) / 4) * (Math.PI / 2)];
      const m = (a + b) / 2;
      ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
      ctx.quadraticCurveTo(Math.cos(a) * 21, Math.sin(a) * 21, Math.cos(m) * 24.5, Math.sin(m) * 24.5);
      ctx.quadraticCurveTo(Math.cos(b) * 21, Math.sin(b) * 21, Math.cos(b) * 12, Math.sin(b) * 12);
    }
    ctx.stroke();
    ctx.fillStyle = pal.red;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 7, 0, Math.PI / 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = pal.soft;
  ctx.font = '9.5px Fell';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 1; i < 20; i++) {
    const x = 29 + (i * (WIDE - 58)) / 20;
    ctx.fillText(`${Math.abs(i - 10) * 10}°`, x, 37);
    ctx.fillText(`${Math.abs(i - 10) * 10}°`, x, HIGH - 36);
  }
  for (let i = 1; i < 12; i++) {
    const y = 29 + (i * (HIGH - 58)) / 12;
    ctx.fillText(`${80 - i * 5}°`, 41, y);
    ctx.fillText(`${80 - i * 5}°`, WIDE - 41, y);
  }
}

export function title(ctx, world, pal, made) {
  const [x, y] = [66, 60];
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = pal.soft;
  ctx.font = '19px Fell Italic';
  ctx.fillText('A Map of the Realm of', x + 3, y + 18);
  ctx.fillStyle = pal.red;
  ctx.font = '58px Uncial';
  ctx.fillText(world.name, x, y + 74);
  const w = Math.max(270, ctx.measureText(world.name).width);
  ctx.fillStyle = pal.ink;
  stroke(ctx, [x, y + 88, x + w * 0.3, y + 86.5, x + w * 0.7, y + 89, x + w, y + 87], 2, { taper: 0.8, from: 0 });
  dateline(ctx, pal, made);
}

// When the map was made and how much is on it, below the title.
export function dateline(ctx, pal, made) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = pal.soft;
  ctx.font = '15px Fell Italic';
  made.forEach((row, i) => ctx.fillText(row, 69, 167 + i * 18));
}
