# mini-git-viz

A git repo as a hand-inked map, with the work on it as armies, camps and battles.

```bash
npm start -- /path/to/repo
```

Then open http://localhost:4322. It needs Node 22 or later and git 2.38 or later. There is nothing to install.

## The land

The land is the file tree of the trunk. It changes slowly, and nothing on it ever moves.

- **Realms and provinces:** folders, larger the more is in them. The folders at the top are realms, with red borders between them.
- **Mountains:** the biggest code files. Each peak is one file, and the ranges stand where the bulk of the code is.
- **Hills, forests, farmland, moors and deserts:** other code, tests, docs, settings, and generated files or data.
- **Towns:** the larger folders inside a province.
- **The castle:** the trunk.
- **Roads:** provinces that change together, worn deeper the more often they do. Dotted lines at sea are ferries.
- **Ruins:** a province whose files are all gone.

Rivers, ships and the sea serpent mean nothing. They just belong on a map.

## What happens on it

- **House:** an agent or a person. A prefix used by three or more branches, as in `pip/faster-tests`, is a house, unless it says what kind of work it is, such as `fix/`. Otherwise it is the author.
- **Banner with tents:** a branch with work that has not landed, on the file it changes most. Branches of one house that are close together show as one army, with their number on the banner. Come closer and they part.
- **Campfire:** a commit in the last hour.
- **Figure with a lantern:** edited files that are not committed yet, in any working folder of the repo.
- **Color on the land:** where work was done lately, in the color of the house that did most of it. It fades back to bare ink.
- **Crossed swords in a burst:** branches in conflict, with the number of them. Each would conflict with at least one of the others if they met. Nobody has to merge anything for this to show. Arrows come from the armies that take part.
- **Plain crossed spears, close up:** branches on the same file that would still merge cleanly.
- **Red cross:** the branch conflicts with the trunk.
- **Small pennant:** something landed in the last 24 hours.

New branches march out from the castle, and the chronicle tells what happened.

## Looking around

Scroll to zoom, drag to move, and point at anything to see what it really is. Click an army, a battle, a town or a line of the chronicle to go there, and a house to see only that one.

| Key | |
| --- | --- |
| `0` or `Esc` | The whole map |
| `m` | Moonlight, for a dark room |
| `n` | Hide all names |
| `f` | Full screen |

The address remembers the last two looks: http://localhost:4322/#moon+bare

## How fresh it is

The map reads the clone on this computer every four seconds and never fetches. Commits made in any working folder of that clone show at once. Work from elsewhere shows after something runs `git fetch` there, and the houses panel says when that last was, in red after half an hour. Uncommitted work can take a minute or so to show, longer in a repo with many large working folders.

Nothing is written to the repo. To find conflicts, merges are tried out with the results kept in a temporary folder. The only trace is that git may renew the date of objects it already has.

## Settings

Copy `realm.example.json` to `realm.json` to change anything:

| Setting | Meaning |
| --- | --- |
| `repo` | Used when none is given on the command line |
| `trunk` | The trunk branch of that repo. `null` uses the default branch |
| `title` | The name on the map of that repo. `null` uses the folder's name |
| `days` | Branches without a commit for this long are left out |
| `most` | Most branches shown at once |
| `fade` | Hours for the color of work to fade by half |
| `ignore` | Long-lived branches that are not work |
| `port` | Where the page is served, on this computer only. `PORT=4323 npm start -- /other/repo` shows a second map |

Where everything is on the map is kept in `.atlas/`. Delete that folder to have the land surveyed again.

## Layout

- `server.js` serves the page, the land and the news
- `src/survey.js` turns the file tree into provinces and gives each file its place
- `src/life.js` finds the branches, battles, heat and roads, and `src/houses.js` whose they are
- `public/world.js` shapes the land in a worker, and `names.js` names it
- `public/ink.js` is the pen, `draw-land.js` draws the sheet and `muster.js` what moves on it
- `npm test` runs the tests

The lettering is IM Fell English by Igino Marini and Uncial Antiqua by Astigmatic, both under the SIL Open Font License in `public/fonts/`.

The four quiet prints this began as are on the `main` branch.
