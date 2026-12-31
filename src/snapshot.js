import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { Areas } from './areas.js';

const DAY = 864e5;
const GRAY = 4;

export const hash = (text) => createHash('sha256').update(String(text)).digest('hex').slice(0, 16);

// Gives the most active authors one of the four colors and remembers the
// choice, so nobody changes color later. Everyone else is gray.
export class Palette {
  constructor(file, colorBy = 'auto') {
    this.file = file;
    this.state = { colorBy: colorBy === 'auto' ? null : colorBy, authors: {} };
    try {
      const saved = JSON.parse(readFileSync(file, 'utf8'));
      this.state.authors = saved.authors ?? {};
      this.state.colorBy ??= saved.colorBy ?? null;
    } catch {
      // Nothing saved yet.
    }
  }

  learn(items) {
    const before = JSON.stringify(this.state);
    const counts = new Map();
    for (const { author, bot } of items) {
      if (author && !bot) counts.set(hash(author), (counts.get(hash(author)) ?? 0) + 1);
    }
    // With a single author the print would be one color, so vary it by branch.
    if (counts.size) this.state.colorBy ??= counts.size > 1 ? 'author' : 'branch';
    for (const [id] of [...counts].sort((a, b) => b[1] - a[1])) {
      const used = Object.keys(this.state.authors).length;
      if (used >= GRAY) break;
      this.state.authors[id] ??= used;
    }
    if (this.file && JSON.stringify(this.state) !== before) {
      mkdirSync(dirname(this.file), { recursive: true });
      writeFileSync(this.file, JSON.stringify(this.state, null, 2));
    }
  }

  color({ author, bot }, id) {
    if (bot) return GRAY;
    if (this.state.colorBy === 'branch') return parseInt(id.slice(0, 8), 16) % GRAY;
    return this.state.authors[hash(author)] ?? GRAY;
  }
}

// Turns what a source found into what the page needs. Names never leave here:
// the page only gets hashed ids, color and area numbers, sizes and ages.
export function shape(raw, { palette, areas = new Areas(), maxLines = 3, staleDays = 14, now = Date.now() }) {
  const lines = raw.lines
    .filter((l) => l.updatedAt >= now - staleDays * DAY)
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const merges = [...raw.merges].sort((a, b) => b.mergedAt - a.mergedAt).slice(0, 40);
  palette.learn([...merges, ...lines]);
  areas.learn(merges.map((m) => (m.files ?? []).map((f) => f[0])));
  const hours = (from, to) => Math.round(Math.max(0, to - from) / 36e4) / 10;
  return {
    trunk: { head: raw.trunk?.head ? hash(raw.trunk.head) : null, ahead: raw.trunk?.ahead ?? 0 },
    lines: lines.slice(0, maxLines).map((l) => {
      const id = hash(l.key);
      return {
        id,
        color: palette.color(l, id),
        pr: Boolean(l.pr),
        head: l.head ? hash(l.head) : null,
        commits: l.commits ?? 1,
        ...size(l, areas),
      };
    }),
    merges: merges.map((m) => {
      const line = m.line ? hash(m.line) : null;
      const id = hash(m.key);
      return {
        id,
        line,
        color: palette.color(m, line ?? id),
        at: m.mergedAt,
        commits: m.commits ?? 1,
        hours: hours(m.openedAt, m.mergedAt),
        ...size(m, areas),
      };
    }),
    areas: areas.sizes,
  };
}

// How much was changed, and in which areas. Totals from the source win, since
// its list of files may be cut short.
function size({ files = [], added, deleted, touched }, areas) {
  const sum = (i) => files.reduce((n, f) => n + f[i], 0);
  return {
    added: added ?? sum(1),
    deleted: deleted ?? sum(2),
    files: touched ?? files.length,
    areas: areas.of(files),
  };
}
