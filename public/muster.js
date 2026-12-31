// Everything that moves on the map: companies, camps, battles and banners.
// Where they stand is in map units. How big they are drawn is up to the screen,
// and companies of one house that come close together march as one army.

import { dice, hash } from './noise.js';
import { stroke } from './ink.js';
import { along, clamp, finder, node, path } from './world.js';

const HOUR = 36e5;
const MARCH = 9; // seconds from the capital to wherever they are going
const NEAR = 46; // pixels within which companies of a house join up
const TAU = 2 * Math.PI;

const SIGILS = ['chevron', 'sun', 'cross', 'moon', 'pale', 'star', 'bend', 'ring'];

export class Muster {
  companies = new Map();
  bursts = [];
  armies = [];
  battles = [];
  flags = [];
  scouts = [];
  life = null;
  world = null;
  houses = new Map(); // name -> its place in the palette
  roads = [];
  fires = []; // the peaks that change the most
  only = null; // the one house to show, if any

  chart(world) {
    this.world = world;
    this.find = finder(world);
    for (const c of this.companies.values()) [c.x, c.y] = this.find(c.files[0]);
  }

  color(house, pal) {
    const i = this.houses.get(house);
    return i === undefined ? pal.plain : (pal.houses[i] ?? pal.plain);
  }

  sigil(house, houses = this.houses) {
    return SIGILS[(houses.get(house) ?? hash(house)) % SIGILS.length];
  }

  // Takes in the latest news and returns what is worth telling.
  apply(life, still = false) {
    const first = !this.life;
    const news = [];
    // A house keeps its color for as long as the page is open.
    for (const { name } of life.houses) if (!this.houses.has(name) && this.houses.size < 8) this.houses.set(name, this.houses.size);
    const old = this.companies;
    const seen = new Set(this.life?.deeds.map((d) => d.id));
    const out = new Map(this.life?.scouts.map((s) => [s.id, s]));
    const fought = new Set(this.life?.battles.map((b) => b.paths[0]));
    this.companies = new Map();
    for (const c of life.companies) {
      const [x, y] = this.find(c.files[0]);
      const was = old.get(c.id);
      const now = { ...c, x, y, route: was?.route ?? null, t: was?.t ?? 1 };
      if (!was && !first) {
        news.push({ type: 'raised', house: c.house, at: c.at, path: c.files[0], branch: c.id });
        if (!still) Object.assign(now, { route: path(this.world.home, x, y), t: 0 });
      } else if (was && was.head !== c.head) {
        news.push({ type: 'pressed', house: c.house, at: c.at, path: c.files[0], branch: c.id });
        this.burst(x, y, c.house, 0.6);
        if (!still && Math.hypot(was.x - x, was.y - y) > 12) Object.assign(now, { route: [x, y, was.x, was.y], t: 0 });
      }
      this.companies.set(c.id, now);
    }
    if (!first) {
      for (const d of life.deeds) {
        if (seen.has(d.id)) continue;
        const [x, y] = this.find(d.path);
        news.push({ type: 'landed', house: d.house, at: d.at, path: d.path, branch: d.branch, subject: d.subject });
        this.burst(x, y, d.house, 1.4);
      }
      for (const s of life.scouts) {
        if (!out.has(s.id)) news.push({ type: 'scouting', house: s.house, at: s.at, path: s.files[0] });
        else if (out.get(s.id).at !== s.at) this.burst(...this.find(s.files[0]).slice(0, 2), s.house, 0.35);
      }
      for (const b of life.battles) {
        if (fought.has(b.paths[0])) continue;
        const [x, y] = this.find(b.paths[0]);
        news.push({ type: 'battle', ...this.sides(b), at: Date.now(), path: b.paths[0] });
        this.burst(x, y, null, 1.6);
      }
    }
    this.life = life;
    return news;
  }

  sides(b) {
    const houses = [...new Set(b.sides.map((id) => this.companies.get(id)?.house).filter(Boolean))];
    return { houses, many: b.sides.length };
  }

  burst(x, y, house, size) {
    this.bursts = [...this.bursts.slice(-11), { x, y, house, size, t: 0 }];
  }

  tick(dt) {
    for (const c of this.companies.values()) {
      if (c.t >= 1) continue;
      c.t = Math.min(1, c.t + dt / MARCH);
      if (c.t === 1) {
        c.route = null;
        this.burst(c.x, c.y, c.house, 0.8);
      }
    }
    for (const b of this.bursts) b.t += dt / 2.6;
    this.bursts = this.bursts.filter((b) => b.t < 1);
  }

  get active() {
    return this.bursts.length > 0 || [...this.companies.values()].some((c) => c.t < 1);
  }

  where(c) {
    if (c.t >= 1 || !c.route) return [c.x, c.y];
    const k = c.t * c.t * (3 - 2 * c.t);
    return along(c.route, 1 - k); // a route is written from its end
  }

  // Decides who marches together and who has to step aside, on this screen.
  arrange(view, scale) {
    const at = (x, y) => [x * view.k + view.x, y * view.k + view.y];
    const near = NEAR * scale;
    this.battles = [];
    for (const b of this.life.battles) {
      if (this.only && !this.sides(b).houses.includes(this.only)) continue;
      const [x, y] = this.find(b.paths[0]);
      const [sx, sy] = at(x, y);
      const join = this.battles.find((o) => Math.hypot(o.x - sx, o.y - sy) < near * 1.3);
      if (join) {
        join.list.push(b);
        for (const s of b.sides) join.sides.add(s);
      } else this.battles.push({ x: sx, y: sy, mx: x, my: y, list: [b], sides: new Set(b.sides) });
    }

    this.armies = [];
    for (const c of this.companies.values()) {
      if (this.only && c.house !== this.only) continue;
      const [x, y] = at(...this.where(c));
      const join = c.t < 1 ? null : this.armies.find((a) => a.house === c.house && !a.marching && Math.hypot(a.hx - x, a.hy - y) < near);
      if (join) join.list.push(c);
      else this.armies.push({ house: c.house, list: [c], x, y, hx: x, hy: y, marching: c.t < 1 });
    }
    // Battles hold their ground and armies make room, the largest first.
    this.armies.sort((a, b) => b.list.length - a.list.length);
    for (let n = 0; n < 14; n++) {
      this.armies.forEach((a, i) => {
        if (a.marching) return;
        // An army stands on its spot with its banner above, so it is measured from halfway up.
        const others = [...this.battles.map((b) => [b, 52, -17]), ...this.armies.slice(0, i).map((b) => [b, 43, 0])];
        for (const [b, room, up] of others) {
          let [dx, dy] = [a.x - b.x, a.y + up * scale - b.y];
          const far = Math.hypot(dx, dy);
          if (far >= room * scale) continue;
          if (far < 1) [dx, dy] = [Math.cos(i * 2.4), Math.sin(i * 2.4)];
          const push = (room * scale - far) / (Math.hypot(dx, dy) || 1);
          a.x += dx * push * 0.6;
          a.y += dy * push * 0.6;
        }
      });
    }

    this.scouts = [];
    for (const c of this.life.scouts) {
      if (this.only && c.house !== this.only) continue;
      const [x, y] = at(...this.find(c.files[0]));
      const join = this.scouts.find((o) => o.house === c.house && Math.hypot(o.x - x, o.y - y) < 26 * scale);
      if (join) join.list.push(c);
      else this.scouts.push({ house: c.house, list: [c], x, y });
    }

    this.flags = [];
    for (const d of this.life.deeds) {
      if (d.at < Date.now() - 24 * HOUR || (this.only && d.house !== this.only)) continue;
      const [mx, my] = this.find(d.path);
      const [x, y] = at(mx, my);
      const join = this.flags.find((f) => f.house === d.house && Math.hypot(f.x - x, f.y - y) < 20 * scale);
      if (join) join.list.push(d);
      else this.flags.push({ x, y, house: d.house, list: [d] });
    }
  }

  // What is under the pointer.
  hit(x, y, scale) {
    const size = (a) => Math.min(1.7, 1 + 0.14 * Math.log2(a.list.length));
    for (const b of this.battles) if (Math.hypot(b.x - x, b.y - y) < 21 * scale) return { type: 'battle', of: b };
    for (const a of this.armies) if (x > a.x - 16 * scale * size(a) && x < a.x + (a.list.length > 1 ? 40 : 26) * scale * size(a) && y < a.y + 10 * scale && y > a.y - 40 * scale * size(a)) return { type: 'army', of: a };
    for (const c of this.scouts) if (Math.abs(c.x - x) < 11 * scale && y < c.y + 5 * scale && y > c.y - 24 * scale) return { type: 'scout', of: c };
    for (const f of this.flags) if (Math.abs(f.x + 4 * scale - x) < 9 * scale && y < f.y + 4 && y > f.y - 20 * scale) return { type: 'flag', of: f };
    return null;
  }

  draw(ctx, view, { pal, scale, clock, over, zoom }) {
    const now = Date.now();
    this.arrange(view, scale);
    const at = (x, y) => [x * view.k + view.x, y * view.k + view.y];
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (zoom > 1.7) for (const t of this.life.tense) this.tension(ctx, t, at, pal, scale);
    this.traffic(ctx, at, pal, scale, clock, view);
    for (const f of this.fires) {
      const [x, y] = at(f.x, f.y - f.h);
      const s = clamp((f.w * view.k) / 40, 0.6, 5);
      glow(ctx, x, y, 24 * s, pal, 0.8 + 0.2 * Math.sin(clock * 3 + f.x));
      plume(ctx, x, y, s, clock + f.x, pal);
    }
    for (const f of this.flags) pennant(ctx, f, this.color(f.house, pal), pal, scale, clock);

    // The road home, for the army under the pointer.
    if (over?.type === 'army') {
      for (const c of over.of.list.slice(0, 6)) {
        const line = path(this.world.home, c.x, c.y).map((v, i) => v * view.k + (i % 2 ? view.y : view.x));
        ctx.beginPath();
        ctx.moveTo(line[0], line[1]);
        for (let i = 2; i < line.length; i += 2) ctx.lineTo(line[i], line[i + 1]);
        ctx.setLineDash([7 * scale, 6 * scale]);
        ctx.lineDashOffset = clock * 14;
        ctx.strokeStyle = c.clashes ? pal.blood : this.color(c.house, pal);
        ctx.lineWidth = 2.4 * scale;
        ctx.stroke();
        ctx.setLineDash([]);
        if (c.clashes) cross(ctx, ...along(line, 0.5), 7 * scale, pal);
      }
    }

    for (const b of this.battles) this.charge(ctx, b, pal, scale);
    for (const b of this.bursts) {
      const [x, y] = at(b.x, b.y);
      const k = 1 - (1 - b.t) ** 3;
      ctx.strokeStyle = b.house ? this.color(b.house, pal) : pal.blood;
      for (const [far, w] of [[1, 4], [0.7, 2]]) {
        ctx.globalAlpha = (1 - b.t) * 0.8;
        ctx.lineWidth = w * scale * (1 - b.t);
        ctx.beginPath();
        ctx.arc(x, y, 70 * scale * b.size * k * far, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    const all = [...this.scouts.map((c) => [c.y, () => scout(ctx, c, this.color(c.house, pal), pal, scale, clock, now)]), ...this.armies.map((a) => [a.y, () => this.army(ctx, a, pal, scale, clock, now, zoom)]), ...this.battles.map((b) => [b.y, () => fight(ctx, b, pal, scale, clock)])];
    for (const [y, show] of all.sort((a, b) => a[0] - b[0])) if (y > -20 && y < view.height + 90) show();
    this.dragon(ctx, pal, scale, clock);
  }

  // The largest battle, if it is large enough, has drawn a dragon.
  get prey() {
    const most = this.battles.reduce((a, b) => (b.sides.size > (a?.sides.size ?? 4) ? b : a), null);
    return most;
  }

  dragon(ctx, pal, scale, clock) {
    const { prey } = this;
    if (!prey) return;
    const s = scale * (1.05 + 0.03 * Math.min(12, prey.sides.size));
    const at = (c) => {
      const a = c * 0.42;
      return [prey.x + Math.cos(a) * 82 * s + Math.sin(a * 2.3) * 12 * s, prey.y - 26 * s + Math.sin(a) * 44 * s];
    };
    const [x, y] = at(clock);
    const [nx, ny] = at(clock + 0.05);
    const turn = Math.atan2(ny - y, nx - x);
    const beat = Math.sin(clock * 3.4);
    // Its shadow on the land tells how high it is.
    ctx.save();
    ctx.globalAlpha = 0.17;
    wyrm(ctx, x + 14 * s, y + 52 * s, turn, s * 0.8, beat, clock, '#000', null);
    ctx.restore();
    // Now and then it breathes on the battle.
    const breath = (clock % 8.5) / 1.7;
    if (breath < 1) {
      const [hx, hy] = [x + Math.cos(turn) * 21 * s, y + Math.sin(turn) * 21 * s];
      const [dx, dy] = [prey.x - hx, prey.y - hy];
      for (let i = 0; i < 22; i++) {
        const t = ((i / 22 + breath * 2.2) % 1) * Math.min(1, breath * 3);
        const wide = 15 * s * t;
        ctx.globalAlpha = (1 - t) * 0.75 * Math.sin(Math.PI * breath);
        ctx.fillStyle = ['#ffd76a', '#ee8420', '#c8391b'][i % 3];
        ctx.beginPath();
        ctx.arc(hx + dx * t + Math.sin(i * 7.7) * wide * 0.6, hy + dy * t + Math.cos(i * 5.1) * wide * 0.6, 1.5 * s + wide * 0.4, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    wyrm(ctx, x, y, turn, s, beat, clock, pal.dragon, pal);
  }

  // Two camps on the same files that would still merge cleanly.
  tension(ctx, { sides, path: file }, at, pal, scale) {
    const [a, b] = sides.map((id) => this.companies.get(id));
    if (!a || !b || (this.only && a.house !== this.only && b.house !== this.only)) return;
    const [x, y] = at(...this.find(file));
    ctx.strokeStyle = pal.soft;
    ctx.lineWidth = 1.3 * scale;
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(x - s * 7 * scale, y + 7 * scale);
      ctx.lineTo(x + s * 7 * scale, y - 7 * scale);
      ctx.lineTo(x + s * 3.6 * scale, y - 6.4 * scale);
    }
    ctx.stroke();
  }

  // Arrows from the armies in a battle to where it is fought.
  charge(ctx, b, pal, scale) {
    for (const a of this.armies) {
      if (!a.list.some((c) => b.sides.has(c.id))) continue;
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const long = Math.hypot(dx, dy);
      if (long < 64 * scale) continue;
      const [ux, uy] = [dx / long, dy / long];
      const bow = Math.min(60 * scale, long * 0.16);
      const [sx, sy] = [a.x + ux * 24 * scale, a.y + uy * 20 * scale - 6 * scale];
      const [ex, ey] = [b.x - ux * 25 * scale, b.y - uy * 25 * scale];
      const [mx, my] = [(sx + ex) / 2 - uy * bow, (sy + ey) / 2 + ux * bow];
      const line = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        line.push((1 - t) ** 2 * sx + 2 * t * (1 - t) * mx + t * t * ex, (1 - t) ** 2 * sy + 2 * t * (1 - t) * my + t * t * ey);
      }
      // The longer the way, the more of it is left to the imagination.
      const color = this.color(a.house, pal);
      const ink = ctx.createLinearGradient(sx, sy, ex, ey);
      const far = clamp((long / scale - 120) / 500, 0, 1);
      ink.addColorStop(0, `${color}${far > 0.15 ? '00' : 'aa'}`);
      ink.addColorStop(clamp(0.8 * far + 0.05, 0.05, 0.8), `${color}${far > 0.15 ? '12' : 'bb'}`);
      ink.addColorStop(1, color);
      ctx.fillStyle = ink;
      ctx.globalAlpha = 0.7;
      stroke(ctx, line, 5 * scale, { taper: 0.85, from: 0 });
      const turn = Math.atan2(ey - my, ex - mx);
      ctx.beginPath();
      ctx.moveTo(ex + Math.cos(turn) * 7 * scale, ey + Math.sin(turn) * 7 * scale);
      for (const s of [-1, 1]) ctx.lineTo(ex + Math.cos(turn + s * 2.2) * 9 * scale, ey + Math.sin(turn + s * 2.2) * 9 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // Carts on the busiest roads and ships on the ferries, going back and forth.
  traffic(ctx, at, pal, scale, clock, view) {
    this.roads.forEach((r, i) => {
      if (r.worn < 0.42) return;
      r.long ??= r.line.reduce((n, v, k) => (k % 2 || !k ? n : n + Math.hypot(v - r.line[k - 2], r.line[k + 1] - r.line[k - 1])), 0);
      for (let n = 0; n < (r.worn > 0.8 ? 2 : 1); n++) {
        const go = (clock * 7) / r.long + i * 0.37 + n;
        const there = Math.floor(go) % 2 === 0;
        const t = there ? go % 1 : 1 - (go % 1);
        const [mx, my] = along(r.line, t);
        const [nx] = along(r.line, clamp(t + (there ? 0.01 : -0.01), 0, 1));
        const [x, y] = at(mx, my);
        if (x < -20 || y < -20 || x > innerWidth + 20 || y > view.height + 20) continue;
        const wet = this.world.high[node(mx, my)] <= 0;
        (wet ? boat : cart)(ctx, x, y, scale, nx < mx ? -1 : 1, clock + i, pal);
      }
    });
  }

  army(ctx, a, pal, scale, clock, now, zoom) {
    const n = a.list.length;
    const s = scale * Math.min(1.7, 1 + 0.14 * Math.log2(n));
    const newest = Math.max(...a.list.map((c) => c.at));
    const age = (now - newest) / HOUR;
    const color = this.color(a.house, pal);
    const { x, y } = a;
    // Each camp keeps its own time, wherever it is on the screen.
    const beat = clock + (hash(a.list[0].id) % 97);
    if (Math.hypot(a.hx - x, a.hy - y) > 14 * scale) {
      ctx.strokeStyle = pal.ink;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 0.9 * scale;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(a.hx, a.hy);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(a.hx, a.hy, 2 * scale, 0, TAU);
      ctx.fillStyle = pal.ink;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    // Work of the last hour burns; older camps have let the fire go out.
    if (age < 1) glow(ctx, 9, 0, 26, pal, (1 - age * 0.6) * (0.75 + 0.25 * Math.sin(beat * 7)));
    ctx.lineWidth = 1 / Math.sqrt(s / scale);
    ctx.strokeStyle = pal.ink;
    if (a.marching) {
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
    } else {
      const tents = Math.min(4, 1 + Math.floor(Math.log2(n)));
      for (const [dx, dy, r] of [[-8, 1, 6.4], [6, 2.5, 5.6], [-16, 4.6, 5], [14.5, 5.4, 4.6]].slice(0, tents)) {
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
    }
    // Close up, one soldier for every commit, as far as there is room.
    if (!a.marching && zoom > 1.5) {
      const troops = Math.min(9, a.list.reduce((m, c) => m + c.commits, 0));
      for (let i = 0; i < troops; i++) soldier(ctx, -15 + i * 4.3 + (i % 2) * 0.8, 9 + (i % 3) * 1.6, color, pal, beat + i);
    }
    if (age < 1) fire(ctx, 9.5, 4, 4.6 * (1 - 0.35 * age), beat, pal);

    // The banner, longer for an army, with the number of its companies.
    const lift = -34;
    const long = n > 9 ? 42 : n > 1 ? 36 : 24;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(0, lift - 3);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const wave = (u) => Math.sin(beat * (age < 1 ? 4.2 : 1.6) - u * 0.24) * (u / long) * (age < 1 ? 2.2 : 1.2);
    ctx.beginPath();
    ctx.moveTo(0, lift);
    for (let u = 4; u <= long; u += 4) ctx.lineTo(u, lift + wave(u));
    ctx.lineTo(long - 5.5, lift + 7.5 + wave(long - 5));
    for (let u = long; u >= 0; u -= 4) ctx.lineTo(u, lift + 15 + wave(u));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.globalAlpha = age > 24 ? 0.65 : 1;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1;
    ctx.stroke();
    sigil(ctx, this.sigil(a.house), 8.6, lift + 7.5 + wave(8), 4.6, pal.card);
    if (n > 1) {
      ctx.font = '13px Uncial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = pal.card;
      ctx.fillText(n, long * 0.62, lift + 8 + wave(long * 0.6));
    }
    ctx.restore();
    if (a.list.some((c) => c.clashes)) cross(ctx, x - 9 * s, y - 25 * s, 4.6 * scale, pal);
  }
}

// The road to the capital is cut: this will not merge as it stands.
function cross(ctx, x, y, r, pal) {
  for (const [w, color] of [[5.2, pal.card], [2.6, pal.blood]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = (w * r) / 6;
    ctx.beginPath();
    ctx.moveTo(x - r, y - r);
    ctx.lineTo(x + r, y + r);
    ctx.moveTo(x + r, y - r);
    ctx.lineTo(x - r, y + r);
    ctx.stroke();
  }
}

export function sigil(ctx, kind, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 0.42;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  if (kind === 'chevron') {
    ctx.moveTo(-r, r * 0.6);
    ctx.lineTo(0, -r * 0.5);
    ctx.lineTo(r, r * 0.6);
    ctx.stroke();
  } else if (kind === 'cross') {
    ctx.moveTo(0, -r);
    ctx.lineTo(0, r);
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();
  } else if (kind === 'pale') {
    for (const dx of [-0.6, 0.6]) {
      ctx.moveTo(dx * r, -r);
      ctx.lineTo(dx * r, r);
    }
    ctx.stroke();
  } else if (kind === 'bend') {
    ctx.moveTo(-r, -r * 0.9);
    ctx.lineTo(r, r * 0.9);
    ctx.stroke();
  } else if (kind === 'ring') {
    ctx.arc(0, 0, r * 0.7, 0, TAU);
    ctx.stroke();
  } else if (kind === 'moon') {
    ctx.arc(0, 0, r * 0.9, 0.9, TAU - 0.9);
    ctx.quadraticCurveTo(-r * 0.5, 0, Math.cos(0.9) * r * 0.9, Math.sin(0.9) * r * 0.9);
    ctx.fill();
  } else {
    const points = kind === 'star' ? 5 : 8;
    for (let i = 0; i < points * 2; i++) {
      const [a, far] = [(i / points) * Math.PI - Math.PI / 2, i % 2 ? (kind === 'star' ? 0.42 : 0.58) : 1];
      ctx.lineTo(Math.cos(a) * r * far, Math.sin(a) * r * far);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function glow(ctx, x, y, r, pal, much) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${pal.glow}, ${0.62 * much})`);
  g.addColorStop(0.45, `rgba(${pal.glow}, ${0.24 * much})`);
  g.addColorStop(1, `rgba(${pal.glow}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function fire(ctx, x, y, r, clock, pal) {
  // Smoke first, drifting off to the right.
  for (let i = 0; i < 4; i++) {
    const t = (Math.abs(clock) * 0.22 + i / 4) % 1;
    ctx.globalAlpha = 0.26 * Math.sin(Math.PI * t);
    ctx.fillStyle = pal.soft;
    ctx.beginPath();
    ctx.arc(x + 9 * t * t + Math.sin(clock + i * 2) * 1.6 * t, y - r - 26 * t, r * (0.35 + 0.9 * t), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const [k, color] of [[1, '#c8391b'], [0.68, '#ee8420'], [0.38, '#ffd76a']]) {
    const sway = Math.sin(clock * 9 + k * 5) * r * 0.2;
    const tall = r * k * (1.9 + 0.35 * Math.sin(clock * 13 + k * 9));
    ctx.beginPath();
    ctx.moveTo(x - r * 0.62 * k, y);
    ctx.quadraticCurveTo(x - r * 0.7 * k, y - tall * 0.5, x + sway, y - tall);
    ctx.quadraticCurveTo(x + r * 0.72 * k, y - tall * 0.42, x + r * 0.62 * k, y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
}

// Seen from above, with its head to the right before it is turned.
function wyrm(ctx, x, y, turn, s, beat, clock, color, pal) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.strokeStyle = pal?.ink ?? color;
  ctx.lineWidth = 0.7;
  const spread = 0.74 + 0.26 * beat;
  for (const side of [-1, 1]) {
    const w = (v) => side * v * spread;
    ctx.beginPath();
    ctx.moveTo(8, side * 1.6);
    ctx.quadraticCurveTo(11, w(12), 5, w(19));
    ctx.lineTo(-3, w(31)); // the tip
    ctx.quadraticCurveTo(-4, w(23), -8, w(23.5));
    ctx.quadraticCurveTo(-7, w(16), -11.5, w(15));
    ctx.quadraticCurveTo(-8, w(9), -10, w(6));
    ctx.quadraticCurveTo(-6, w(4), -5, side * 1.5);
    ctx.closePath();
    ctx.fill();
    if (!pal) continue;
    ctx.stroke();
    // The bones of the wing.
    ctx.beginPath();
    for (const [bx, by] of [[-3, 31], [-8, 23.5], [-11.5, 15]]) {
      ctx.moveTo(6, side * 2);
      ctx.quadraticCurveTo(6, w(by * 0.6), bx, w(by));
    }
    ctx.globalAlpha = 0.6;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // The body, from the snout to the tip of the tail, which trails behind.
  const line = [];
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    line.push(21 - 58 * t, Math.sin(clock * 2.6 - t * 5.5) * 5.5 * t * t + Math.sin(clock * 1.3) * 1.2 * (1 - t) ** 2);
  }
  const body = [[], []];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const fat = 0.5 + 4.1 * Math.exp(-(((t - 0.36) / 0.2) ** 2)) + 1.5 * Math.exp(-(((t - 0.06) / 0.06) ** 2)) + 1.1 * (1 - t);
    body[0].push([line[2 * i], line[2 * i + 1] - fat]);
    body[1].unshift([line[2 * i], line[2 * i + 1] + fat]);
  }
  ctx.beginPath();
  [...body[0], ...body[1]].forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](a, b));
  ctx.closePath();
  ctx.fill();
  if (pal) {
    ctx.stroke();
    ctx.beginPath();
    for (let i = 3; i < n - 1; i++) {
      ctx.moveTo(line[2 * i] + 1.2, line[2 * i + 1]);
      ctx.lineTo(line[2 * i] - 1.4, line[2 * i + 1]);
    }
    // Horns.
    for (const side of [-1, 1]) {
      ctx.moveTo(line[2] - 1, line[3] + side * 2);
      ctx.lineTo(line[2] - 6, line[3] + side * 4.6);
    }
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(line[2] + 0.4, line[3] + side * 1.4, 0.65, 0, TAU);
      ctx.fill();
    }
  }
  // The spade at the end of the tail.
  const [tx, ty] = line.slice(-2);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(tx + 2, ty);
  ctx.lineTo(tx - 2, ty - 3);
  ctx.lineTo(tx - 7, ty);
  ctx.lineTo(tx - 2, ty + 3);
  ctx.closePath();
  ctx.fill();
  if (pal) ctx.stroke();
  ctx.restore();
}

function soldier(ctx, x, y, color, pal, beat) {
  const sway = Math.sin(beat * 1.7) * 0.25;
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
}

function cart(ctx, x, y, scale, way, clock, pal) {
  ctx.save();
  ctx.translate(x, y - Math.abs(Math.sin(clock * 5)) * 0.5 * scale);
  ctx.scale(way * scale * 0.95, scale * 0.95);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.8;
  ctx.fillStyle = pal.card;
  ctx.beginPath();
  ctx.moveTo(-6, -1.4);
  ctx.quadraticCurveTo(-5.8, -7, -2, -7);
  ctx.quadraticCurveTo(1.8, -7, 1.8, -1.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.soft;
  ctx.beginPath(); // the horse
  ctx.ellipse(6, -2.4, 2.5, 1.3, 0, 0, TAU);
  ctx.moveTo(8, -3);
  ctx.lineTo(9.8, -5.4);
  ctx.lineTo(10.6, -4.4);
  ctx.lineTo(8.6, -2);
  ctx.fill();
  ctx.beginPath();
  const gait = Math.sin(clock * 9);
  for (const [a, k] of [[4.4, 1], [7.6, -1]]) {
    ctx.moveTo(a, -1.6);
    ctx.lineTo(a + gait * k, 1.2);
  }
  ctx.moveTo(1.8, -2);
  ctx.lineTo(4, -2.6);
  for (const a of [-4.4, 0.2]) {
    ctx.moveTo(a + 1.6, 0);
    ctx.arc(a, 0, 1.6, 0, TAU);
  }
  ctx.stroke();
  ctx.restore();
}

function boat(ctx, x, y, scale, way, clock, pal) {
  ctx.save();
  ctx.translate(x, y + Math.sin(clock * 1.6) * 0.7 * scale);
  ctx.rotate(Math.sin(clock * 1.2) * 0.05);
  ctx.scale(way * scale * 0.95, scale * 0.95);
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.8;
  ctx.fillStyle = pal.card;
  ctx.beginPath();
  ctx.moveTo(0.4, -2);
  ctx.lineTo(0.4, -12);
  ctx.quadraticCurveTo(7, -8, 6, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-0.6, -10.5);
  ctx.quadraticCurveTo(-3.6, -6, -4.8, -3);
  ctx.lineTo(-0.6, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = pal.soft;
  ctx.beginPath();
  ctx.moveTo(-6.4, -1.8);
  ctx.lineTo(7.4, -1.8);
  ctx.quadraticCurveTo(5.4, 1.8, 0, 1.8);
  ctx.quadraticCurveTo(-5, 1.8, -6.4, -1.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// Smoke from a mountain that never gets a rest.
function plume(ctx, x, y, s, clock, pal) {
  for (let i = 0; i < 14; i++) {
    const t = (Math.abs(clock) * 0.06 + i / 14) % 1;
    const [a, b, r] = [x + (26 * t * t + Math.sin(clock * 0.8 + i * 2) * 3 * t) * s, y - 40 * t * s, (3 + 10 * t) * s];
    const puff = ctx.createRadialGradient(a, b, 0, a, b, r);
    puff.addColorStop(0, pal.soft);
    puff.addColorStop(1, 'transparent');
    ctx.globalAlpha = 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.05)) * (1 - t * 0.4);
    ctx.fillStyle = puff;
    ctx.beginPath();
    ctx.arc(a, b, r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function pennant(ctx, f, color, pal, scale, clock) {
  const { x, y } = f;
  const s = scale * (1 + 0.1 * Math.min(6, f.list.length - 1));
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 0.9 * scale;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 15 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - 15 * s);
  ctx.lineTo(x + 9.5 * s, y - (11.8 + Math.sin(clock * 2 + x) * 0.8) * s);
  ctx.lineTo(x, y - 8.4 * s);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 0.7 * scale;
  ctx.stroke();
}

// Work that is not committed yet: a lone figure with a lantern and no banner.
function scout(ctx, { x, y, list }, color, pal, scale, clock, now) {
  const age = (now - Math.max(...list.map((c) => c.at))) / HOUR;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * 1.15, scale * 1.15);
  if (age < 1) glow(ctx, 6, -8, 17, pal, 0.9 + 0.1 * Math.sin(clock * 5 + x));
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1;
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
  ctx.fillStyle = age < 1 ? '#ffd76a' : pal.card;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// Swords over a burst, with fires around it that never go out.
function fight(ctx, b, pal, scale, clock) {
  const n = b.sides.size;
  const s = scale * Math.min(1.6, 0.86 + 0.09 * n);
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.scale(s, s);
  glow(ctx, 0, 0, 44, pal, 0.85 + 0.15 * Math.sin(clock * 5 + b.mx));
  fire(ctx, -15, 11, 5, clock + 1.3, pal);
  fire(ctx, 15, 12, 6, clock + 4.1, pal);
  const roll = dice(Math.round(b.mx * 31 + b.my));
  ctx.beginPath();
  for (let i = 0; i < 22; i++) {
    const far = (i % 2 ? 12.5 : 19 + 4 * roll()) * (1 + 0.035 * Math.sin(clock * 6 + i));
    ctx.lineTo(Math.cos((i / 22) * TAU) * far, Math.sin((i / 22) * TAU) * far * 0.92);
  }
  ctx.closePath();
  ctx.fillStyle = pal.blood;
  ctx.fill();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1;
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * (0.76 + 0.07 * Math.sin(clock * 3.2 + b.mx)));
    ctx.fillStyle = '#f7ecd2';
    ctx.strokeStyle = '#2c1d12';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-1.8, 6);
    ctx.lineTo(-1.8, -14);
    ctx.lineTo(0, -18);
    ctx.lineTo(1.8, -14);
    ctx.lineTo(1.8, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.rect(-5, 6, 10, 2.2);
    ctx.rect(-1.2, 8.2, 2.4, 5.4);
    ctx.fillStyle = '#d9a441';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // Sparks where the blades meet.
  ctx.fillStyle = '#ffe28a';
  for (let i = 0; i < 5; i++) {
    const t = (clock * 1.3 + i * 0.37) % 1;
    const a = i * 2.1 + Math.floor(clock * 1.3 + i * 0.37) * 1.7;
    ctx.globalAlpha = 1 - t;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 20 * t, Math.sin(a) * 20 * t - 5 + 9 * t * t, 1.3 * (1 - t) + 0.3, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = '13px Uncial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3.8;
  ctx.strokeStyle = pal.card;
  ctx.strokeText(n, 0, 25);
  ctx.fillStyle = pal.blood;
  ctx.fillText(n, 0, 25);
  ctx.restore();
}

export { HOUR, clamp, glow, plume };
