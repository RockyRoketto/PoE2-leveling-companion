# Build format, version 1

One JSON file in `builds/` is one build, its id is the file name. The app reads the folder when the page opens. A file that fails validation (`validateBuild` in `app/src/core/build.js`) is skipped, the reason is in the browser console.

Texts are either a string or `{"ru": "...", "en": "..."}`, one language is enough. Skills and supports are referred to by their English names, passives by node number from the official tree export.

| Field | Required | Meaning |
|---|---|---|
| `format` | yes | `1` |
| `name` | yes | text |
| `class` | yes | English class name |
| `ascendancy` | no | `id`, `level`, `title`, `why`, `icon`. Without `level` it makes no step |
| `weights` | no | item scoring profile: `melee`, `ranged`, `spell`, `flask`, `minion` |
| `weapon` | no | `class` (`bow`, `crossbow`, `wand`, `staff`, `sceptre`, `spear`, `mace`, `quarterstaff`, `talisman`), `until`: skill after which weapons are not needed, `why` |
| `skills` | yes | list, see below |
| `passives` | no | goals in order: `to` is the target node, `path` is the way to it, ending with the target. Without `path`, or if the tree has changed, the shortest way is found |
| `notes` | no | list, see below |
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

## notes

`level`, `kind` (`gem`, `supports`, `gear`, `resist`, `ascendancy`, `quest`, `passives`, `note`), `title`, `why`, `icon` (file name from `data/icons`), `skills` and `done`.

A `gem` note that lists `skills` replaces the generated steps of these skills, `title` is optional then.

`done` ticks the step by itself: `{"skill": "..."}` when the skill is learned, `{"slot": "Boots", "stat": "ms"}` when the worn item has the stat, `{"resist": true}` when elemental resistances are capped.

## Steps

`buildSteps` turns a build into steps sorted by level: the ascendancy, then skills, then notes. `buildRoute` turns `passives` into the order of single nodes, from the start of the build's `class` (`starts` in `data/tree.json`). The route never goes through another class's start, and goes through locked nodes (`lock`) only if the goal is behind them.

## Importers

`app/src/core/import.js`. `importAny(text, ctx)` takes whatever was pasted and returns `{build, warns}` or `{error}`. `ctx` is `{gems, tree}`, the data files `gems.json` and `tree.json`. Errors: `empty`, `link`, `decode`, `xml`, `poe1`, `noskills`, `noclass`, `json`, `invalid` (with `errors`, the list from `validateBuild`).

- **JSON**: a build of this format, a code fence or BOM around it is fine. Goals outside the tree are reported.
- **PoB code** (Path of Building for PoE 2): base64url + zlib, or the XML itself. Read from the active skill set and the active tree spec: class, ascendancy, skill groups (the first active gem of a group gets its supports), the main group, allocated nodes.

- **Guide text** (`app/src/core/guideimport.js`, `importGuide`): any other text, Russian or English. Level markers (`12:`, `Lvl 12`, `at level 12`, `на 12 уровне`, or a heading line with the level), gem names (English, or Russian from `GLOSS`), supports on the same line or the line after, class and ascendancy names, notable and keystone names of the tree (they become `passives` goals), kind words (`gear`, `resist`, `quest`, `passives`, `шмот`...) or a tag like `gem:` for other steps. A `# title` line names the build. A PoB code inside the text is the base (class, skills, passives), the text sets levels and steps. The class must be named in the text (or its ascendancy), else `noclass`.

What a PoB import has to guess, each one is a `warns` entry:

| Code | Meaning |
|---|---|
| `levels` | skill levels are the character level at which the gem (its `tier`) can be cut, not a guide's level; `source.gem` is set to the tier |
| `asclevel` | the ascendancy has no level, so it makes no step |
| `treeclass` | passives are skipped: the class has no start in `data/tree.json` (`starts`) |
| `nopassives` | no allocated node is in the tree |
| `granted` | weapon attacks and skills from items (any group with a `source`) are skipped |
| `detour` | notables not connected to the root through allocated nodes, their goals have no `path` and the route finds one |
| `added` | nodes the route takes that the player did not allocate (because of `detour`) |
| `loose` | allocated small nodes not connected to the root, left out |
| `dropped` | allocated nodes that are not in `data/tree.json` (ascendancy nodes, or nodes removed from the game), left out |
| `unknowngems` | names not in `gems.json`, kept as they are |
| `unparsed` | text lines that gave nothing (no level, gem, node or kind word), `names` has the first ones |
| `lost` | passive goals the tree cannot reach |

PoB keeps no order of taking nodes. The importer walks the allocated nodes from the root: notables and keystones first, nearer first, then the small nodes left over. Edit `passives` by hand if you want another order.

