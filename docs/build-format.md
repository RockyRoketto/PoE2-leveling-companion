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
| `weapon` | no | `class` (`bow`, `crossbow`, `wand`, `staff`, `sceptre`, `spear`, `mace`), `until`: skill after which weapons are not needed, `why` |
| `skills` | yes | list, see below |
| `passives` | no | goals in order: `to` is the target node, `path` is the way to it, ending with the target. Without `path`, or if the tree has changed, the shortest way is found |
| `notes` | no | list, see below |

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

`buildSteps` turns a build into steps sorted by level: the ascendancy, then skills, then notes. `buildRoute` turns `passives` into the order of single nodes.
