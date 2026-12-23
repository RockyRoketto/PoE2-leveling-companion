# Build format, version 1

One JSON file in `builds/` is one build, its id is the file name. The app reads the folder when the page opens. A file that fails validation (`validateBuild` in `app/src/core/build.js`) is skipped, the reason is in the browser console.

Texts are either a string or `{"ru": "...", "en": "..."}`, one language is enough. Skills and supports are referred to by their English names, passives by node number from the official tree export.

| Field | Required | Meaning |
|---|---|---|
| `format` | yes | `1` |
| `name` | yes | text |
| `class` | yes | English class name |
| `ascendancy` | no | `id`, `level`, `title`, `why`, `icon`, `nodes`. `nodes` are node ids of `data/tree.json` `asc[id]`, in the order to take them; only the goals, the way to them is built. Reminders about the trials are added from `trials` of the tree data; `level` with `title` is the author's own step for the first one |
| `weights` | no | item scoring profile: `melee`, `ranged`, `spell`, `flask`, `minion` |
| `weapon` | no | `class` (`bow`, `crossbow`, `wand`, `staff`, `sceptre`, `spear`, `mace`, `quarterstaff`, `talisman`), `until`: skill after which weapons are not needed, `why` |
| `skills` | yes | list, see below |
| `passives` | no | goals in order: `to` is the target node, `path` is the way to it, ending with the target. Without `path`, or if the tree has changed, the shortest way is found. `set`: `1` or `2` if the target and its way belong to one weapon set only, absent for both |
| `notes` | no | list, see below |
| `gear` | no | what the author suggests per slot: `slot`, `level`, `till`, `unique`, `base`, `stats` (stat priority, lines as written). Shown under the worn items |
| `source` | no | where the build came from: `site` (`pobb.in`), `url` (`https://pobb.in/<id>`). Set by link import, shown next to the name |

## skills

| Field | Meaning |
|---|---|
| `id` | English name |
| `level` | character level to take it at |
| `why` | text |
| `supports` | list of English names, most important first |
| `source` | `kind`: `skill`, `spirit`, `passive`, `quest`, `item`; `gem`: lowest uncut gem level; `note`: text |
| `main` | main button, gets gems and supports first |
| `until` | skill of this build that replaces it |
| `step` | `false`: make no step for it |
| `stages` | `[{level, supports}]`: other supports from a given character level on; `supports` is the last set |
| `drop` | character level from which the build no longer keeps the skill |

## notes

`level`, `kind` (`gem`, `supports`, `gear`, `resist`, `ascendancy`, `quest`, `passives`, `note`), `title`, `why`, `icon` (file name from `data/icons`), `skills` and `done`.

A `gem` note that lists `skills` replaces the generated steps of these skills, `title` is optional then.

`done` ticks the step by itself: `{"skill": "..."}` when the skill is learned, `{"slot": "Boots", "stat": "ms"}` when the worn item has the stat, `{"resist": true}` when elemental resistances are capped.

## Steps

`buildSteps` turns a build into steps sorted by level: the ascendancy, then skills, then notes. `buildRoute` turns `passives` into the order of single nodes, from the start of the build's `class` (`starts` in `data/tree.json`). The route never goes through another class's start, and goes through locked nodes (`lock`) only if the goal is behind them.

## Weapon sets

`app/src/core/sets.js`. Nodes of a set (`s` in the route) hang on common nodes and nodes of the same set, never on the other set. Keystones, and a goal listed for both sets, are common. One point gives a node in each set, so a build costs its common nodes plus the larger of the two sets, as Path of Building counts it.

`planRoute` gives every node the level at which it can be taken. Set points come from quests and also count as ordinary points: 4 by level 16, 8 by 33, 12 by 46, 16 by 54, 20 by 61, 24 by 65 (the table of Path of Building). They go to set nodes as soon as those can be reached, points from levels go in the order of the build. The tracker takes the largest of the table, the rewards ticked by the player and the set nodes already taken. The game log does not name the set, it is known from the build. A build without `set` is planned as before, one node per level.

## Importers

`app/src/core/import.js`. `importAny(text, ctx)` takes whatever was pasted and returns `{build, warns}` or `{error}`. `ctx` is `{gems, tree}`, the data files `gems.json` and `tree.json`. Errors: `empty`, `link`, `decode`, `xml`, `poe1`, `noskills`, `noclass`, `json`, `invalid` (with `errors`, the list from `validateBuild`).

- **JSON**: a build of this format, a code fence or BOM around it is fine. Goals outside the tree are reported.
- **PoB code** (Path of Building for PoE 2): base64url + zlib, or the XML itself. Read from the active skill set and the active tree spec: class, ascendancy, skill groups (the first active gem of a group gets its supports), the main group, allocated nodes (`WeaponSet1` and `WeaponSet2` of the tree become `set`). A gem is matched by its effect, then by its gem id (a gem renamed by a patch gets its present name), then by name. Skills granted by the tree or by an item are taken if they have supports or are the main skill (`source.kind` `passive` or `item`). A code without skills but with a tree is imported with empty `skills`.
- **Stages in one PoB code** (`app/src/core/pobstages.js`): when two or more skill sets have a level in the title (`Levels 6 to 14`, `Lv. 15-28`, `Level 52+`), they become `stages` and `drop`; an active set without a level is put after the campaign (from 65). Trees with levels in the titles set the order of passives, the last one is the goal. Two variants of one stage: the active one is used. Titles without a level (`Act 2`) are not tied to levels, such sets are listed in `setsleft`.

- **Guide text** (`app/src/core/guideimport.js`, `importGuide`): any other text, Russian or English. Level markers (`12:`, `Lvl 12`, `at level 12`, `на 12 уровне`, or a heading line with the level), gem names (English, or Russian from `GLOSS`), supports on the same line or the line after, class and ascendancy names, notable and keystone names of the tree (they become `passives` goals), kind words (`gear`, `resist`, `quest`, `passives`, `шмот`...) or a tag like `gem:` for other steps. A `# title` line names the build. A PoB code inside the text is the base (class, skills, passives), the text sets levels and steps. The class must be named in the text (or its ascendancy), else `noclass`.
- **`.build` file** (the in-game build planner, `app/src/core/gamebuild.js`): JSON with `passives`, `skills`, `inventory_slots` and no `format`. Gems are matched by `gameId` of `gems.json` (`game`), passives by `ids` and `asc[..].nodes[..].g` of `tree.json`, the ascendancy by `asc[..].id`. Level intervals become `stages` and `drop`; passives of an interval that ends before the last one are skipped (respecced later); `level_interval` of passives is otherwise not kept. Formatting tags are removed. Format: <https://www.pathofexile.com/developer/docs/game#buildplanner> (version 1, experimental). Without any `level_interval` on skills their levels come from the gem tier. `weapon_set` 1 and 2 become `set`, 0 or none is common, 3 is skipped. `QuestFlag...` rewards are skipped. A zip or several `.build` files are read as stages of one build (`core/buildzip.js`): files with `Lvl A-B` in the name are merged, the rest are left out and named in a warning

What a PoB import has to guess, each one is a `warns` entry:

| Code | Meaning |
|---|---|
| `levels` | skill levels are the character level at which the gem (its `tier`) can be cut, not a guide's level; `source.gem` is set to the tier |
| `treeclass` | passives are skipped: the class has no start in `data/tree.json` (`starts`) |
| `nopassives` | no allocated node is in the tree |
| `granted` | weapon attacks and skills from items or the tree without supports are skipped |
| `detour` | notables not connected to the root through allocated nodes; the way with the fewest extra nodes is built, nearest first |
| `added` | nodes the route takes that the player did not allocate (because of `detour`) |
| `loose` | allocated small nodes that still cannot be reached, left out |
| `dropped` | allocated nodes that are not in `data/tree.json` (removed from the game, or quest rewards that PoB keeps in the same list), left out |
| `emptyskills` | the code has no skills, only passives were taken |
| `setsleft` | skill sets and trees that were not used, `names` has the first ones |
| `setsused` | stages were taken by the levels in the titles, nothing left out |
| `oldtree` | the tree is older than 1.0, some of its nodes have changed; `names` has the version |
| `unknowngems` | names not in `gems.json`, kept as they are |
| `unparsed` | text lines that gave nothing (no level, gem, node or kind word), `names` has the first ones |
| `lost` | passive goals the tree cannot reach |
| `gameids` | `.build` gem ids not in `gems.json`, skipped |
| `nodeids` | `.build` passive ids not in the tree, skipped |
| `respec` | passives that are taken only for a while, skipped |
| `anoint` | `.build` notables with no neighbour in the file, most likely anointed on the amulet, left out of the route |
| `weaponset` | passives of a third weapon set, skipped |
| `stagefiles` | files of a zip that are not campaign stages, left out |
| `noasc` | `.build` ascendancy id not in the tree data |

PoB keeps no order of taking nodes. The importer walks the allocated nodes from the root: nodes of an earlier stage first, then notables and keystones, nearer first, then the small nodes left over. Edit `passives` by hand if you want another order.

