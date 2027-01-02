# git-history

A git repo as a hand-inked map, with the work on it as armies, camps and battles.

![This repo as a map: an island with the mountains of Public in the north, the castle of main in the middle, the Forest of Test in the east and the Src Fells in the south](docs/map.webp)

```bash
npm install                  # once, for the way down
npm start -- /path/to/repo
npm start -- owner/name      # straight from GitHub, without a clone
```

Then press Enter to open the map in your browser, or go to http://localhost:28527. It needs Node 22 or later and git 2.38 or later. The map works without `npm install`. Stepping down into it does not.

## The land

The land is the file tree of the trunk. It changes slowly: provinces and mountains stay where they are, and only small things make room when a file joins them.

- **Realms and provinces:** folders, larger the more is in them. The folders at the top are realms, with red borders between them.
- **Mountains:** the biggest code files. Each peak is one file, and the ranges stand where the bulk of the code is.
- **Hills, forests, farmland, moors and deserts:** other code, tests, docs, settings, and generated files or data. In a forest each folder has its own kind of tree.
- **Pyramids and windmills:** the largest generated files and the longest texts.
- **Towns:** the larger folders inside a province, with a wall around the largest. Smaller folders are hamlets, which show close up. What people do there suits the files: woodcutters and beekeepers among tests, farmers among docs, smiths among code.
- **The castle:** the trunk.
- **Roads:** provinces that change together, worn deeper the more often they do. They lead to the gate of the largest town there. Dotted lines at sea are ferries.
- **Ruins:** a province whose files are all gone.

Come closer and more is named: first the towns, then the peaks, then every file there is room for.

You can come 90 times as close, until you look people in the eye, and there is always as much to see. The map is not a picture that gets larger: everything on it is drawn anew for exactly as close as you look. From afar an oak is five strokes. Up close it has bark, leaves and sometimes an owl. What you find like that is only there for you to find.

Rivers, ships at anchor and the sea serpent mean nothing. They just belong on a map.

## What happens on it

- **House:** an agent or a person. A prefix used by three or more branches, as in `pip/faster-tests`, is a house, unless it says what kind of work it is, such as `fix/`. Otherwise it is the agent named as co-author, such as Claude or Codex, or else the author.
- **Banner with tents:** a branch with work that has not landed, on the file it changes most. Branches of one house that are close together show as one army, with their number on the banner. Come closer and they part.
- **Campfire:** a commit in the last hour.
- **Figure with a lantern:** edited files that are not committed yet, in any working folder of the repo.
- **Soldiers, close up:** the commits on those branches, up to nine.
- **Burning mountain:** the big files that changed most often in the last two weeks, at most four.
- **Lit windows:** a town where something changed in the last day.
- **Travellers:** wagons, coaches, flocks and pilgrims on the most worn roads, caravans in the desert and boats on the ferries.
- **People at work, close up:** a file that was changed in the last day, by whoever wears the color of their house. Woodcutters are at tests, miners and shepherds at code and settings, farmers at documents, diggers at generated files, and masons at a folder.
- **Galloping rider:** brings word to the castle of something that landed in the last 12 hours, the latest five.
- **Feast around a pennant, close up:** it landed in the last four hours.
- **The people:** they are only doing their work. It is best not to stay close to one of them for too long.
- **Color on the land:** where work was done lately, in the color of the house that did most of it. It fades back to bare ink.
- **Crossed swords in a burst:** branches in conflict, with the number of them. Each would conflict with at least one of the others if they met. Nobody has to merge anything for this to show. Arrows come from the armies that take part.
- **Dragon:** it circles the largest battle once five branches or more are in it.
- **Plain crossed spears, close up:** branches on the same file that would still merge cleanly. Closer still, their envoys talk it over. Point at them to see which branches they are.
- **Red cross:** the branch conflicts with the trunk.
- **Small pennant:** something landed in the last 24 hours.

New branches march out from the castle, and the chronicle tells what happened.

## How it came to be

Press `r`, or the last line of the chronicle, and the map goes back to the first commit. The land rises from the sea as files are added, mountains grow with their files, and lands sink when their files are removed. The show takes up to 80 seconds and spends more of them on busy days than on quiet ones.

- **Flying banners:** work on its way from the castle to where it landed. A ring opens where it lands, wider the more files it touched.
- **Islands you don't know:** top folders that are gone today, up to twelve of them.
- **The bars at the bottom:** how much landed when, in the colors of the houses. Drag along them to go to any day.
- **The annals:** what happened up to then. Click a line to go back to it.

You can zoom, move, point at lands and pick a house as usual. Point at a land to compare it with today. Armies and battles are not shown, because git doesn't record which branches were open at the time or whether they were in conflict.

## Stepping down

A little one in a hood stands in the top right corner of the map. Pick them up, drop them anywhere on land, and that is where you wake up, as them. With the keys alone, go to them with `Tab` and press `Enter` to land in the middle of what you see.

It is the same land, seen from the ground. The trees, peaks and houses are the files and folders they were on the map, and look at one to read its name. The people are the ones you have been watching, and some of them have noticed.

- **Battles:** step between two branches in conflict, and both turn on you. Once they are on their knees you read the lines they really quarrel about, and say whose word stands. That settles it in the realm only. Your files and branches are never touched.
- **The castle:** you can go in, through the hall to the library, and up the great tower.
- **The tale:** somebody in the library knows who the Watcher is. The rest is for you to find. It ends in one of three ways.

| Key | |
| --- | --- |
| `W` `A` `S` `D` or arrows | Walk, and run with `Shift` |
| `Space` | Jump |
| Mouse | Look around |
| `E` | Talk, or take what is there |
| Click | Strike |
| Right click or `Q` | Guard. Just in time it is a parry |
| `V` or the wheel | Through your own eyes, or from behind |
| `U` | All sound, no music, or none |
| `Esc` | Rest, or go back up to the map |

Every place sounds like itself, and there is one tune that each of them plays in its own way.

How far you have come is remembered in your browser. Where the computer does not keep up, the realm is drawn with fewer dots.

## Looking around

Scroll to zoom, drag to move, and point at anything to see what it really is. Click an army, a battle, a town or a line of the chronicle to go there, and a house to see only that one. Click a rider, a traveller or the dragon to go along with them, until you move the map yourself. Press `/` and type part of a name to find any file, folder or branch. Click twice on open land to come closer there.

| Key | |
| --- | --- |
| `0` or `Esc` | The whole map |
| `/` | Find a place |
| `m` | Moonlight, for a dark room |
| `n` | Hide all names |
| `f` | Full screen |
| `r` | Replay how it came to be, or return to today |
| `Space`, `←` `→` | In the replay: pause, and a month back or on |

The address remembers the last two looks: http://localhost:28527/#moon+bare

## How fresh it is

The map asks the remote for news every minute and reads the clone on this computer every four seconds, so it keeps up by itself. The houses panel says when it last heard from the remote, in red after half an hour. Uncommitted work can take a minute or so to show, longer in a repo with many large working folders.

Your clone is left alone. News from the remote goes into a small mirror of its own in `.atlas/`, which borrows the objects you already have and only downloads what is new. It uses the sign-in git already has and never asks for a password. To find conflicts, merges are tried out with the results kept in a temporary folder. The only trace in your clone is that git may renew the date of objects it already has.

## Settings

Copy `realm.example.json` to `realm.json` to change anything:

| Setting | Meaning |
| --- | --- |
| `repo` | A folder or an `owner/name` on GitHub, used when none is given on the command line |
| `trunk` | The trunk branch of that repo. `null` uses the default branch |
| `title` | The name on the map of that repo. `null` uses the folder's name |
| `fetch` | Seconds between fetches, 15 or more. `0` never fetches |
| `days` | Branches without a commit for this long are left out |
| `most` | Most branches shown at once |
| `fade` | Hours for the color of work to fade by half |
| `ignore` | Long-lived branches that are not work |
| `port` | Where the page is served, on this computer only. `PORT=28528 npm start -- /other/repo` shows a second map |

Where everything is on the map is kept in `.atlas/`, next to the mirrors. Delete that folder to have the land surveyed again.

## Layout

- `server.js` serves the page, the land and the news
- `src/survey.js` turns the file tree into provinces and gives each file its place
- `src/mirror.js` keeps up with the remote
- `src/life.js` finds the branches, battles, heat and roads, and `src/houses.js` whose they are
- `src/annals.js` reads everything that ever landed on the trunk
- `public/main.js` is the page. `world.js` shapes the land in `worker.js`, on the grid in `grid.js`. `roads.js` finds the ways through it, and `names.js` names it
- `public/sheets.js` puts the land together on the page from pieces, which a few `limner.js` workers draw for exactly as close as you look
- `public/draw-land.js` draws one piece, and `standing.js` knows what stands on it. The drawings are in `woods.js`, `heights.js`, `hills.js`, `stone.js`, `wilds.js`, `desert.js`, `country.js`, `towns.js`, `castle.js`, `ground.js`, `ways.js`, `shores.js`, `seas.js`, `swimmers.js`, `ornaments.js` and `inlay.js`, all with the pen in `pen.js`
- `public/letters.js` writes the names, and `paper.js` makes the parchment, the water and the color
- `public/muster.js` is what moves on the land, drawn by `camps.js`, `works.js`, `travellers.js` and `wyrm.js` with the people in `people.js` and their animals in `beasts.js`. `folk.js` dresses those who never move. `seek.js` finds places by name
- `public/past.js` works out the land of any day, `scribe.js` draws it in a worker and `replay.js` plays it
- `public/watcher.js` is the little one in the corner, who takes you down. Nothing of the realm is loaded before that
- `public/realm/realm.js` is the realm you walk in, and `hero.js` is you. `relief.js` makes the map's land into hills, `keep.js` is the plan of the castle, and `body.js` makes it all solid
- `public/realm/land.js` shows the land, with the houses from `masonry.js`, the trees and people cut out of the map's own drawings by `cutouts.js`, and the pen in `ink.js`
- `public/realm/places.js` finds room for the battles, camps and stones. `folk.js` is the people, `strife.js` the duels and `hollow.js` what is below the castle
- `public/realm/tale.ink` is the tale, told by `tale.js`. `hud.js` is what is written on the screen, and `sounds.js` what one hears, with the music in `music.js`
- `npm test` runs the tests

The realm is built with [three.js](https://threejs.org), [Rapier](https://rapier.rs), [Yuka](https://mugen87.github.io/yuka/), [inkjs](https://github.com/y-lohse/inkjs) and [Tone.js](https://tonejs.github.io).

The lettering is IM Fell English by Igino Marini and Uncial Antiqua by Astigmatic, both under the SIL Open Font License in `public/fonts/`.
