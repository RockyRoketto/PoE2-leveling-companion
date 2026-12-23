# Boss and quest hints

Data: `app/src/core/hints.js`, keyed by zone id, then by the English boss or objective name from `data/world.json`. Each entry is `[ru, en]`, written in our own words. No entry means no hint is shown.

Source: poe2wiki.net (CC BY-NC-SA 3.0), read on 2026-12-23 through its MediaWiki API: the area pages and the monster pages of the bosses of acts 1-6, plus the act 6 quest pages. Maxroll is not used.

`tests/test_hints.py` fails when a key stops matching the data or a boss without a hint is missing from the list below.

## Bosses with no hint

The wiki gives nothing to say beyond the name:

- Rite of Blood (Mausoleum of the Praetor, act 1)
- The Hooded One's Request (Root Hollow, act 1)
- Odyg, the Watch Sergeant (Oriath Harbour, act 5): only the arena name
- Reverent Fountain (Plaza of Patrons, act 5): the arena of The Profane Colossus, which has the hint
- Source of the Blight (Blighted Crypt, act 5): only the arena name and the drop
- Nero, Pontifex of Utopia (The Procession Hall, act 5): only the arena name

## Thin entries

Act 6 bosses (The Divine Sekhema, The Prodigium, The Ngakuramakoi, Church of the Fractured): the wiki has no attacks or tactics, so the hint only says what to do after the fight or when the arena opens.

## Not checked in game

None of the hints has been confirmed by playing. Correct an entry when the game disagrees.
