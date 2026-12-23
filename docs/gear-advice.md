# General gear advice

Shown for every build, with or without notes: "What to look for" under the worn items, free places of "Take it if it drops" on the left, the loot panel of Pro mode. Anything the author of the build covers (`gear`, `gear` and `resist` notes) is not repeated.

`app/src/core/advice.js` is pure logic, `advice-data.js` holds the numbers, `app/src/ui/advice.js` collects the state.

| Topic | Depends on | Source |
|---|---|---|
| Resistances | act penalty, worn items, ticked rewards | penalty: Path of Building `ConfigOptions.lua` (`resistancePenalty`); modifier tiers: `ModItem.lua` |
| Life, energy shield | item level, type, worn items without them | `ModItem.lua` |
| Weapon, skill levels | item level, type, weapon class of the build, level of the worn weapon | `ModItem.lua`, sceptre Spirit from `Bases/sceptre.lua` |
| Boots | item level, movement speed of the worn pair | `ModItem.lua` |
| Flasks, charms | character level, copied flasks and charms, lowest resistance | poe2db: Life_Flasks, Mana_Flasks, Charms |
| Spirit, charm slot | act, ticked quests, worn amulet and body armour | poe2db Quest (rewards by act), `ModItem.lua` |
| Skill gems | character level, known level of the main skill | `GEM_REQ` (Path of Building) |

Item level is taken from the current area, in towns from the character level. Without a known area the act follows the character level.

After a game patch: `python tools/fetch_sources.py`, then `python tools/check_advice.py`. It compares modifier tiers, flasks and charms with the sources. The act penalty, quest rewards and sceptre Spirit are checked by hand.
