# mini-git-viz

A quiet wall print of a git repo. No names, no text. There are four prints, and `v` switches between them:

- **Trunk:** one trunk, with branches that curve out of it and back in.
- **Marbled ink:** the repo as drops of ink on still water.
- **Growth rings:** the trunk seen from its end, with a ring for every merge.
- **Loom:** the repo as cloth, with a band woven for every merge.

The address remembers the choice, so http://localhost:4321/#ink always opens the ink.

`o` turns on black for an OLED screen, in any print: http://localhost:4321/#rings+oled. There the picture keeps drifting and the colors slowly turn into others, so nothing stays on the same pixels for long.

## Trunk

- **Pale branch:** open, with no pull request yet, or only a draft.
- **Full-color branch:** has an open pull request. In a local repo, one that has been pushed.
- **Circle on the trunk:** something merged. Longer-lived work leaves a bigger circle, and its branch goes pale.
- **Branch out in front:** the one committed to last.
- **Color:** the author. The four most active people each get one; everyone else and bots are gray. With a single author, color varies by branch.

It opens on the present state and then holds still. A commit moves it one step, and a merge moves it far enough to curve the branch back in. After a long absence it jumps straight to the present instead of catching up.

Distances are for looks, not measurement: branches are drawn long enough to curve well, and very long ones are shortened.

## Marbled ink

- **Ink on the water:** something merged. The newest lands near the middle and pushes everything before it outward, so older work is stretched into thin rings. Longer-lived work makes a bigger drop, more commits stir the water more, and a quiet spell leaves more clear water.
- **Round drop at the edge:** an open branch, larger with more commits. It is pale or full-color for the same reasons as on the trunk, and when it merges it glides in and spreads.
- **Ripple:** a commit, starting from its branch, or from the middle for the trunk.
- **Dark dot:** the trunk, shown only while nothing has merged yet.

It holds still between events too. It keeps the last 40 merges, and the oldest pale before they go. A reload gives the same marbling, because each drop depends only on its own merge and the ones around it.

## Growth rings

- **Ring:** something merged, the newest on the outside. The more lines it changed, the thicker it is, and the more files, the more fine lines are in it.
- **Direction:** the area of the repo. A ring is thickest on the side of what it changed, so the outline takes the shape of the work.
- **Dark line:** a quiet spell. The longer it was, the thicker the line.
- **Knot at the edge:** an open branch, facing the area it changes, with a ring for each commit. The wood closes over it when it merges, and work that was open for more than an hour leaves a scar.
- **Swell through the wood:** a commit.

## Loom

- **Hanging threads:** the areas of the repo, wider for the ones that change more often.
- **Band of cloth:** something merged, the newest at the top. Its thread lies on top in the areas it changed and hides behind the others. More lines make a taller band, and the dark rows in it are deleted lines.
- **Plain band:** a quiet spell.
- **Loose thread above the cloth:** an open branch. When it merges it is beaten into the cloth and the rest of its band is woven.
- **Plucked threads:** a commit, in the areas its branch changes.

These two never hold quite still: the light goes round them every 100 seconds. If the computer is set to reduce motion, they do. The areas are up to nine folders, chosen when the server starts.

## Run it

Needs Node 22 or later. There is nothing to install.

```bash
npm start -- owner/name        # a GitHub repo, private ones included
npm start -- /path/to/repo     # a repo on this computer
npm run demo                   # made-up activity
```

Then open http://localhost:4321. Press `f` or double-click for full screen, and `v` for the other print.

GitHub repos are read through the [`gh`](https://cli.github.com) command, so run `gh auth login` once first. They are checked every minute, local repos every five seconds. Nothing is ever written to either: a local repo is not fetched, so it shows what your last `git fetch` or `git pull` brought in.

## Settings

Copy `config.example.json` to `config.json` to change anything:

| Setting | Meaning |
| --- | --- |
| `repo` | Used when none is given on the command line |
| `trunk` | The trunk branch. `null` uses the repo's default branch |
| `colorBy` | `author`, `branch`, or `auto` |
| `staleDays` | Lines with no activity for this long are left out |
| `maxLines` | Open lines shown at once, up to 6 |
| `ignore` | Long-lived branches that should not appear as lines |
| `port` | Where the page is served, on this computer only |

Colors are remembered in `.state/`. Delete that folder to assign them again.

## Limits

A local repo cannot tell that a branch was squash-merged, unless the commit subject ends in a pull request number such as `(#12)`. GitHub repos do not have this problem.

## Layout

- `server.js` serves the page and the latest snapshot
- `src/` reads GitHub or a local repo and strips out names
- `public/feed.js` turns each snapshot into events: a branch opened, a commit, a merge
- `public/scene.js`, `ink.js`, `rings.js` and `loom.js` are the four compositions and their motion
- `public/main.js` draws the first two, and `draw-rings.js` and `draw-loom.js` hold the shaders for the others
- `npm test` runs the tests
