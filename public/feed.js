// Turns snapshots into a queue of events: a branch opened, a commit made, a
// branch merged. Every view of the repo builds on this, so they all agree on
// what happened and only differ in how they show it.
//
// A view provides `open()`, the branches it shows that are neither merged nor
// closed, and `layout(snapshot)`, which sets out the present state at rest.

const MOST_WAITING = 6; // with more than this to show, jump to the present
const LONG_AWAY = 6e5; // so too after this many ms without news
const DAY = 864e5;

export class Feed {
  queue = [];
  cooldown = 0; // seconds until the next event may start
  trunk = null;
  seen = new Set();
  newest = 0;
  heard = null; // when the last snapshot came

  // Takes in the latest state. Returns true if the view was laid out afresh,
  // which happens at the start and whenever there is too much to catch up on.
  apply(snapshot, now = Date.now()) {
    const away = this.heard === null || now - this.heard > LONG_AWAY;
    this.heard = now;
    const fresh = snapshot.merges
      .filter((m) => !this.seen.has(m.id) && m.at > this.newest - DAY)
      .sort((a, b) => a.at - b.at);
    const jump = away || fresh.length + this.queue.length > MOST_WAITING;
    for (const m of snapshot.merges) {
      this.seen.add(m.id);
      this.newest = Math.max(this.newest, m.at);
    }
    if (jump) {
      this.queue = [];
      this.trunk = snapshot.trunk.head;
      this.layout(snapshot);
      return true;
    }

    const landing = new Set(fresh.map((m) => m.line));
    const present = new Map(snapshot.lines.map((l) => [l.id, l]));
    this.queue = this.queue.filter((e) => e.type !== 'open' || present.has(e.id));

    for (const l of this.open()) {
      const now = present.get(l.id);
      if (landing.has(l.id) || this.waiting(l.id, 'merge')) continue;
      if (!now) {
        l.closed = true;
        continue;
      }
      l.pr = now.pr;
      if (now.head !== l.head) {
        this.queue.push({ type: 'commit', id: l.id, count: Math.max(1, now.commits - l.commits) });
        l.head = now.head;
        l.commits = now.commits;
      }
    }
    for (const m of fresh) this.queue.push({ type: 'merge', id: m.line ?? m.id, item: m });
    for (const l of snapshot.lines) {
      const known = this.open().some((o) => o.id === l.id) || landing.has(l.id);
      if (known || this.waiting(l.id, 'merge')) continue;
      const waiting = this.waiting(l.id, 'open');
      if (waiting) waiting.item = l;
      else this.queue.push({ type: 'open', id: l.id, item: l });
    }

    const { head } = snapshot.trunk;
    if (head !== this.trunk && !fresh.length) this.queue.push({ type: 'commit', id: null, count: 1 });
    this.trunk = head;
    return false;
  }

  waiting(id, type) {
    return this.queue.find((e) => e.id === id && e.type === type);
  }
}
