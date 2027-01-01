// The gold work inside the largest letters of the map. It can only be seen from close by.

const PETALS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// A light line runs along the edge of each letter, and between there are flowers on a
// lattice. They are made beside the map, as only there they can be cut out along the
// letters. Before this, the word has to be written in the same spot.
export function inlay(ctx, word, x, y, size, pal, eye) {
  const unit = size / 58;
  const seen = eye.see(unit, 2.6, 5.2);
  if (!seen) return;
  const m = ctx.measureText(word);
  const { a: k, d, e, f } = ctx.getTransform();
  const [left, top] = [Math.max(0, Math.floor((x - m.actualBoundingBoxLeft) * k + e)), Math.max(0, Math.floor((y - m.actualBoundingBoxAscent) * d + f))];
  const [right, low] = [Math.min(ctx.canvas.width, Math.ceil((x + m.actualBoundingBoxRight) * k + e)), Math.min(ctx.canvas.height, Math.ceil((y + m.actualBoundingBoxDescent) * d + f))];
  if (right <= left || low <= top) return;
  const desk = new OffscreenCanvas(right - left, low - top);
  const on = desk.getContext('2d');
  on.setTransform(k, 0, 0, d, e - left, f - top);
  Object.assign(on, { font: ctx.font, textAlign: ctx.textAlign, textBaseline: ctx.textBaseline, lineJoin: 'round', strokeStyle: pal.card, fillStyle: pal.card });
  const rim = (wide, how) => {
    on.globalAlpha = 1;
    on.globalCompositeOperation = how;
    on.lineWidth = 2 * wide * unit;
    on.strokeText(word, x, y);
  };
  lattice(on, [(left - e) / k, (top - f) / d, (right - e) / k, (low - f) / d], 3.6 * unit, [x, y], eye);
  rim(1.75, 'destination-out');
  rim(1.15, 'source-over');
  rim(0.85, 'destination-out');
  on.globalCompositeOperation = 'destination-in';
  on.fillText(word, x, y);
  ctx.save();
  ctx.resetTransform();
  ctx.globalAlpha = 0.8 * seen;
  ctx.drawImage(desk, left, top);
  ctx.restore();
}

// Lines both ways, a flower in every mesh, and pearls where the lines cross.
function lattice(ctx, [left, top, right, low], mesh, [x, y], eye) {
  const [half, seen, close] = [mesh / 2, eye.see(mesh, 15, 30), eye.see(mesh, 40, 80)];
  const rows = [Math.floor((top - y) / half) - 1, Math.ceil((low - y) / half) + 1];
  const cols = [Math.floor((left - x) / half) - 1, Math.ceil((right - x) / half) + 1];
  const each = (odd, draw) => {
    ctx.beginPath();
    for (let j = rows[0]; j <= rows[1]; j++) for (let i = cols[0]; i <= cols[1]; i++) if (((i + j) & 1) === odd) draw(x + i * half, y + j * half);
  };
  ctx.lineWidth = 0.49 * eye.px;
  ctx.globalAlpha = 0.75 * seen;
  each(0, (a, b) => {
    for (const s of [-1, 1]) {
      ctx.moveTo(a, b);
      ctx.lineTo(a + s * half, b + half);
    }
  });
  ctx.stroke();
  const r = 0.3 * mesh;
  each(1, (a, b) => {
    for (const [u, v] of PETALS) {
      const at = (along, aside) => [a + (u * along - v * aside) * r, b + (v * along + u * aside) * r];
      ctx.moveTo(...at(0.16, 0));
      ctx.bezierCurveTo(...at(0.5, 0.55), ...at(1, 0.35), ...at(1, 0));
      ctx.bezierCurveTo(...at(1, -0.35), ...at(0.5, -0.55), ...at(0.16, 0));
    }
  });
  ctx.fill();
  if (close) {
    ctx.globalAlpha = 0.9 * close;
    each(0, (a, b) => {
      ctx.moveTo(a + 0.07 * mesh, b);
      ctx.arc(a, b, 0.07 * mesh, 0, 2 * Math.PI);
    });
    ctx.fill();
    // The petals have a fold, which shows the color of the letter.
    ctx.globalCompositeOperation = 'destination-out';
    each(1, (a, b) => {
      for (const [u, v] of PETALS) {
        ctx.moveTo(a + u * r * 0.3, b + v * r * 0.3);
        ctx.lineTo(a + u * r * 0.8, b + v * r * 0.8);
      }
    });
    ctx.stroke();
  }
}
