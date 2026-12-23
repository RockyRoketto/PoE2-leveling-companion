# Build constructor

"Build your own" on the start window (and "+ Build" in the settings) lets the player assemble a build by clicking. The result is a normal build of [format 1](build-format.md), saved next to imported guides and opened in the tracker.

## Screens

- **Start window**: guide paste on the left, class tiles on the right. Only classes that have ascendancies (`ASC_OF` in `guideimport.js`) are offered. Under the tiles: templates (the builds from `builds/` and the ones saved with "Save as template"). A draft left unfinished is offered as "Continue".
- **Builder**: the left panel is the live sheet of the build (class, ascendancy, main skill with its supports, other skills, passives with the point count, weapon, "To tracker"). A click on a row opens it for editing. The right panel is the current step with Back / Next: class, ascendancy, main skill, supports, more skills, passives, weapon, done.
- **Supports** show a ring: the skill in the centre and five sockets. Every socket is clickable, empty or filled, in any order. The clicked socket is the selected one; a support picked from the list goes into exactly that socket and replaces what was there. After filling an empty socket the selection moves to the next empty one. Picking the support that already sits in the selected socket clears it; a support that sits in another socket of the same skill is not duplicated.
- **Done**: the name (default: ascendancy or class, and the main skill), "To tracker", "Save as template", "Copy for another character" (a copy without `id` and `source`; changing its class drops the passives, ascendancy and weapon).
- Search boxes take Russian and English names, a wrong keyboard layout and one typo. Enter picks the first result, Esc goes a step back. "List" is a quick input: names separated by commas or lines; what is not recognized is listed with a hint.

## Rules

- Game names come from data only: Russian from `data/pro.json` or `GLOSS` if there is one, otherwise the English name. Class names in Russian are `GUIDE_CLASS_RU` (as on poe2db), ascendancy and node names come from `asc_ru` of `data/tree.json`.
- Skill level and source are set as the PoB import does it (`autoLevel`: the level at which the character reaches the gem's tier, `source: {kind: 'skill', gem: tier}`). The arrows on the supports step move the level.
- Ascendancy: after choosing one, its notables (and choice options) can be picked; the small nodes on the way are taken automatically, two points per trial, no more than the trials give (`core/asc.js`). The tracker gets a reminder per trial at the level from the data, with the nodes to take.
- Passives are goals only (`passives: [{to}]`); the route and the point cost come from `buildRoute`. A goal is level `points + 1`: the first point is given at level 2.
- Weapon sets: the `I+II` button of a goal moves it to set I, set II and back to both (`set` of the goal, `sets` in the draft). Keystones have no button. The points of each set are shown out of 24.
- Weapon: `weapon.class` is one of the classes in [build-format.md](build-format.md); the tiles use item icons from `data/icons` (`warstaff05` for the quarterstaff, `primaltalisman` for the talisman). The profile (`weights`) defaults to the one the main skill's tags suggest.
- Editing a saved build opens the same screens over it. Fields the constructor does not know (`notes`, `source`, `done`, `why`, `until`, `step`, ...) are kept; references to a removed skill are cleaned. Editing replaces the saved guide under the same `id`; step text edits made in the settings (`custom`) are reset, as after an import.

## Support compatibility

`needs` in `data/gems.json` is a postfix expression over skill types (`AND`, `OR`, `NOT`; items left on the stack are read as OR, as in PoB). The data has a skill's `type`, `tags` and `weapons`, and the expression uses more types than that, so each type is mapped (`core/support.js`):

- the same name in the tags or the type (`Projectile`, `Strike`, `Melee`, `Persistent`...), with aliases (`Area` is `AoE`, `Channel` is `Channelling`, `CreatesMinion` is `Minion`...);
- `Attack` and `Spell` by the type (a buff that only carries the tag does not count); `Hit` by the type; weapon types by `weapons`;
- a type that cannot be derived (`Cooldown`, `DamageOverTime`...) is unknown. Three-valued logic: a known `false` wins over unknown in `AND`, a known `true` wins in `OR`.

A support is "fits", "maybe" or "does not fit". The list shows the first kind; "Maybe" adds the second.

## Draft

The draft is kept in `localStorage` (`draft`) after every action, with the step. Closing the page and coming back opens the builder on the same step. Leaving with Back from the first step keeps the draft and shows it on the start window; leaving an edit of a saved build drops it.

## Code

- `core/support.js`, `core/search.js`, `core/catalog.js`, `core/builder.js`: pure, no DOM. `toBuild(draft, ctx)`, `fromBuild(build, ctx)`, `autoLevel(gem)`, `putSupport`, `passiveCost`.
- `ui/builder.js` (state, actions, storage), `ui/builder-view.js` (markup), `styles/builder.css`.
- Tests: `tests/builder_tests.js`, run with the core tests (`python -m unittest discover tests`).
