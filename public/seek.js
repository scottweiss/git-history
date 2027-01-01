// Finds a place on the map by a part of its name.

import { name as nameOf, plain } from './names.js';

const LIKELY = { capital: 5, land: 4, town: 3, branch: 3, hamlet: 2, file: 0 };
const CLOSE = { capital: 4, land: 2.6, town: 6, branch: 6, hamlet: 11, file: 11 }; // how close one comes to see it

// Everything that has a place: what it is called, what it really is, and where.
export function places(world, kinds, companies = []) {
  const at = (kind, name, path, x, y) => ({ kind, name, path, x, y, close: CLOSE[kind], low: `${name}\n${path}`.toLowerCase() });
  const settled = new Set();
  const houses = (kind) => world[`${kind}s`].map((o) => {
    settled.add(o.path);
    return at(kind, plain(o.name), `${o.path}/`, o.x, o.y);
  });
  return [
    at('capital', plain(world.trunk ?? ''), 'the castle, and the trunk', world.capital.x, world.capital.y),
    ...houses('town'), ...houses('hamlet'),
    ...world.provinces.filter((p) => p.path && p.count && !settled.has(p.path)).map((p) => at('land', nameOf(p, kinds.get(p.id)), `${p.path}/`, p.x, p.y)),
    ...companies.map((c) => at('branch', c.id, `a company of ${c.house}`, c.x, c.y)),
    ...Object.entries(world.spots).filter(([path]) => !settled.has(path)).map(([path, [x, y]]) => at('file', path.split('/').at(-1), path, x, y)),
  ];
}

// How well a place fits all the words, or nothing if one of them is missing. What starts
// with a word fits better than what only has it somewhere, and short names better than long ones.
function fit({ kind, name, low }, words) {
  const own = name.length;
  let much = LIKELY[kind] - own / 40;
  for (const word of words) {
    const i = low.indexOf(word);
    if (i < 0) return null;
    const start = i === 0 || /[\s/._-]/.test(low[i - 1]);
    much += (i < own ? 8 : 0) + (start ? 4 : 0) + (i === 0 && word.length === own ? 8 : 0);
  }
  return much;
}

export function seek(list, text, most = 8) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return list.map((place) => ({ place, much: fit(place, words) }))
    .filter((o) => o.much !== null)
    .sort((a, b) => b.much - a.much || (a.place.path < b.place.path ? -1 : 1))
    .slice(0, most)
    .map((o) => o.place);
}

// The slip of paper one writes it on. `list` is asked for the places each time it opens.
export class Seeker {
  constructor(box, { list, go }) {
    Object.assign(this, { box, list, go, found: [], at: 0, known: [] });
    [this.input, this.rows] = [box.querySelector('input'), box.querySelector('ul')];
    this.input.addEventListener('input', () => this.look());
    this.input.addEventListener('blur', () => this.close());
    this.input.addEventListener('keydown', (e) => {
      e.stopPropagation(); // or the map would take the letters for its own keys
      const way = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (way && this.found.length) {
        e.preventDefault();
        this.at = (this.at + way + this.found.length) % this.found.length;
        this.mark();
      }
      if (e.key === 'Enter') this.pick(this.at);
      if (e.key === 'Escape') this.close();
    });
  }

  open() {
    this.known = this.list();
    this.input.value = '';
    this.box.hidden = false;
    this.look();
    this.input.focus();
  }
  close() {
    this.box.hidden = true;
    this.known = [];
    this.input.blur();
  }

  look() {
    this.found = seek(this.known, this.input.value);
    this.at = 0;
    this.rows.replaceChildren(...this.found.map((place, i) => {
      const row = document.createElement('li');
      Object.assign(row, { id: `place${i}`, role: 'option' });
      const path = document.createElement('span');
      path.textContent = place.path;
      row.append(place.name, path);
      // Before the input loses the focus, as the slip is put away then.
      row.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.pick(i);
      });
      return row;
    }));
    if (!this.found.length && this.input.value.trim()) {
      const none = document.createElement('li');
      none.className = 'none';
      none.textContent = 'No such place on this map';
      this.rows.append(none);
    }
    this.mark();
  }
  mark() {
    this.input.setAttribute('aria-expanded', String(this.found.length > 0));
    this.input.setAttribute('aria-activedescendant', this.found.length ? `place${this.at}` : '');
    [...this.rows.children].forEach((row, i) => row.setAttribute('aria-selected', String(Boolean(this.found.length) && i === this.at)));
  }
  pick(i) {
    const place = this.found[i];
    if (!place) return;
    this.close();
    this.go(place);
  }
}
