// Writes the names on the land. The closer one comes the more is named.

const TALL = new Set(['peak', 'pyramid', 'mill', 'ruin']);

function halo(ctx, text, x, y, size, pal, color, much = 0.26) {
  ctx.strokeStyle = pal.land;
  ctx.lineWidth = size * much;
  ctx.globalAlpha = 0.82;
  ctx.strokeText(text, x, y);
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function letters(ctx, world, labels, pal, eye) {
  const { zoom } = eye;
  const shown = (o) => eye.near(o.x, o.y, 60);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  // Up close the great names step back, so what is under them can be read.
  const fade = Math.max(0.12, Math.min(1, 1.5 - zoom / 3.2));
  for (const l of labels.list) {
    if (l.type === 'realm') {
      ctx.font = `${l.size}px Uncial`;
      let at = -l.w / 2;
      const marks = [...l.text].map((c) => {
        const w = ctx.measureText(c).width;
        const u = at + w / 2;
        at += w + l.space;
        return [c, u, l.bend * (1 - (2 * u / l.w) ** 2), Math.atan(-4 * l.bend * (2 * u / l.w) / l.w * 1)];
      });
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.angle);
      for (const pass of [0, 1]) {
        for (const [c, u, v, a] of marks) {
          ctx.save();
          ctx.translate(u, v);
          ctx.rotate(a);
          if (pass) {
            ctx.globalAlpha = 0.9 * fade;
            ctx.fillStyle = pal.red;
            ctx.fillText(c, 0, 0);
          } else {
            ctx.globalAlpha = 0.7 * fade;
            ctx.strokeStyle = pal.land;
            ctx.lineWidth = l.size * 0.2;
            ctx.strokeText(c, 0, 0);
          }
          ctx.restore();
        }
      }
      ctx.restore();
    } else if (l.type === 'sea') {
      ctx.font = `${l.size}px Fell Italic`;
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = pal.soft;
      ctx.fillText(l.text, l.x, l.y);
    } else if (l.rows && shown(l)) {
      const size = l.size * Math.max(0.55, zoom ** -0.3);
      ctx.font = `${size}px ${l.type === 'alone' ? 'Fell Caps' : 'Fell Italic'}`;
      l.rows.forEach((t, i) => halo(ctx, t, l.x, l.y + (i - (l.rows.length - 1) / 2) * size * 0.98, size, pal, l.type === 'alone' ? pal.red : pal.ink));
    }
    ctx.globalAlpha = 1;
  }
  halo2(ctx, world.trunk ?? '', world.capital, 11.5 * Math.max(0.6, zoom ** -0.3), pal);

  // The closer you come the more is named, as long as there is room for it.
  const size = 15 / zoom ** 0.92;
  const taken = labels.list.filter((l) => l.rows).map((l) => [l.x - l.w / 2, l.y - l.h / 2, l.x + l.w / 2, l.y + l.h / 2]);
  const say = (text, x, y, much, font, color) => {
    ctx.font = `${much}px ${font}`;
    const w = ctx.measureText(text).width / 2;
    const b = [x - w - much * 0.25, y - much * 0.5, x + w + much * 0.25, y + much * 0.5];
    if (taken.some((o) => o[0] < b[2] && o[2] > b[0] && o[1] < b[3] && o[3] > b[1])) return;
    taken.push(b);
    halo(ctx, text, x, y, much, pal, color, 0.3);
  };
  const last = (path) => path.slice(path.lastIndexOf('/') + 1);
  if (zoom > 1.25) for (const l of labels.list) if (l.type === 'river') along(ctx, l, pal, zoom, taken);
  if (zoom > 1.2) for (const t of [...world.towns].sort((a, b) => b.count - a.count)) if (shown(t)) say(t.name, t.x, t.y + 5 + t.size * 0.9 + size * 0.7, size, 'Fell', pal.ink);
  if (zoom > 2.8) for (const h of world.hamlets) if (shown(h)) say(h.name, h.x, h.y + 2.4 + size * 0.6, size * 0.84, 'Fell', pal.soft);
  if (zoom > 2.6) for (const f of world.features) if (TALL.has(f.type) && shown(f)) say(last(f.path), f.x, f.y + 2 + size * 0.65, size * 0.86, 'Fell Italic', pal.soft);
  if (zoom > 6) {
    const said = new Set();
    for (const f of world.features) {
      if (TALL.has(f.type) || !shown(f) || said.has(f.path)) continue;
      said.add(f.path);
      say(last(f.path), f.x, f.y + 1.4 + size * 0.55, size * 0.76, 'Fell Italic', pal.soft);
    }
  }
}

// Writes along a river, a little above the water.
function along(ctx, { text, line, long, size }, pal, zoom, taken) {
  size *= Math.max(0.6, zoom ** -0.35);
  ctx.font = `${size}px Fell Italic`;
  const space = size * 0.16;
  const w = ctx.measureText(text).width + space * (text.length - 1);
  if (w > long * 0.92) return;
  const at = (far) => {
    for (let i = 2; i < line.length; i += 2) {
      const [dx, dy] = [line[i] - line[i - 2], line[i + 1] - line[i - 1]];
      const step = Math.hypot(dx, dy);
      if (far <= step && step) return [line[i - 2] + (dx * far) / step, line[i - 1] + (dy * far) / step];
      far -= step;
    }
    return line.slice(-2);
  };
  // Somewhere along the river where nothing else is written.
  const free = [0.5, 0.25, 0.75, 0.05, 0.95].map((t) => (long - w) * t).find((start) => {
    for (let far = 0; far <= w; far += size * 0.7) {
      const [x, y] = at(start + far);
      if (taken.some((b) => x > b[0] - size && x < b[2] + size && y > b[1] - size * 0.4 && y < b[3] + size * 1.4)) return false;
    }
    return true;
  });
  if (free === undefined) return;
  let far = free;
  for (const c of text) {
    const mine = ctx.measureText(c).width;
    const [[ax, ay], [bx, by], [x, y]] = [at(Math.max(0, far - size)), at(far + mine + size), at(far + mine / 2)];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(by - ay, bx - ax));
    halo(ctx, c, 0, -size * 0.72, size, pal, pal.water, 0.2);
    ctx.restore();
    taken.push([x - size * 0.5, y - size * 1.4, x + size * 0.5, y]);
    far += mine + space;
  }
}

function halo2(ctx, text, { x, y }, size, pal) {
  ctx.font = `${size}px Uncial`;
  halo(ctx, text, x, y + 9 + size * 0.7, size, pal, pal.ink, 0.36);
}
