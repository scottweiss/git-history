// Divides a repo into a few areas by folder, so a print can show where work
// landed. Only the areas' numbers and sizes leave here, never their names.

const MOST = 9;

export class Areas {
  folders = null; // in order, so areas that are near each other in the repo stay near
  sizes = [];

  // Starts from the whole repo and keeps taking the busiest folder out of the
  // busiest area. `groups` holds the paths each merge touched. It is done once,
  // so nothing changes place later.
  learn(groups) {
    if (this.folders || !groups.some((paths) => paths.length)) return;
    const folders = [''];
    for (;;) {
      const tally = this.#tally(groups, folders);
      const busiest = [...tally].sort((a, b) => b[1].count - a[1].count);
      const next = busiest
        .map(([, { inside }]) => [...inside].sort((a, b) => b[1] - a[1])[0])
        .find((best) => best?.[1] > 1);
      if (!next || tally.size >= MOST) {
        this.folders = [...tally.keys()].sort();
        this.sizes = this.folders.map((f) => tally.get(f).count);
        return;
      }
      folders.push(next[0]);
    }
  }

  // How many merges touched each area, and each folder directly inside it.
  #tally(groups, folders) {
    const tally = new Map();
    for (const paths of groups) {
      const met = new Set();
      for (const path of paths) {
        const home = folders[nearest(folders, path)];
        const end = path.indexOf('/', home.length);
        const inside = end < 0 ? null : path.slice(0, end + 1);
        if (!tally.has(home)) tally.set(home, { count: 0, inside: new Map() });
        const area = tally.get(home);
        if (!met.has(`in ${home}`)) area.count++;
        if (inside && !met.has(inside)) area.inside.set(inside, (area.inside.get(inside) ?? 0) + 1);
        met.add(`in ${home}`).add(inside);
      }
    }
    return tally;
  }

  // The areas some files belong to, with the lines changed in each.
  of(files = []) {
    if (!this.folders) return [];
    const lines = new Map();
    for (const [path, added, deleted] of files) {
      const area = Math.max(0, nearest(this.folders, path));
      lines.set(area, (lines.get(area) ?? 0) + Math.max(1, added + deleted));
    }
    return [...lines].sort((a, b) => a[0] - b[0]);
  }
}

// The deepest folder that holds a path.
function nearest(folders, path) {
  let best = -1;
  folders.forEach((f, i) => {
    if (path.startsWith(f) && (best < 0 || f.length > folders[best].length)) best = i;
  });
  return best;
}
