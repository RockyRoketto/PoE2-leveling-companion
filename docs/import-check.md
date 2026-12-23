# Import check on real builds (2026-12-23)

57 public pobb.in builds (one page request per build, with pauses) and 2 `.build` files the owner had downloaded. All 59 open in the app, in both modes and at levels 1, 30, 64 and 95. The builds themselves are not stored here; the tests repeat the cases on invented files (`tests/pob_tests.js`).

## Found and fixed

| What was lost or broken | Now |
|---|---|
| Builds split into stages by level: only the active set was read | sets and trees with levels in the titles become stages |
| Skills of the tree and of items with supports were skipped, 2 builds got a wrong main skill | taken, `source.kind` `passive` or `item` |
| Gems renamed by patches: 67 unknown names | 12, the rest are gone from the game |
| Two codes without skills did not open | the tree is imported, with a warning |
| Ascendancy `None` when pobb.in does not know it (Infiltrator) | read from the tree |
| Abyssal Lich notables written with Lich node numbers were lost | matched by their place |
| Trees older than 1.0: 2651 small nodes left out, 1142 extra nodes added | 202 and 702, plus a warning about the old tree |
| `{0}` in the names of Spectre and Companion | removed |

## Left

- Only 7 of the 57 codes use the 1.0 tree. The search shows few newer ones, so most classes were checked on older trees. No Duelist build (Knight, Master at Arms) was found in the allowed sources.
- Trees older than 1.0 cannot be carried over exactly: some routes are longer than a character has points for. The app warns about it.
- Second weapon set: a PoB code lists the nodes of both sets together and they are all imported as ordinary ones. `.build` files still skip set 2.
- Stages named by act or in words (`Act 2`, `Early Campaign`) have no level, so only the active one is taken, the others are named in a warning.
- An active set without a level is put at level 65, after the campaign. This is a guess.
- Skills not cut from an uncut gem have no gem level in the data and are shown from level 1, for example Blazing Vortex, Cadigan's Masterwork, Dart Traps, Herald of Chayula, Into The Shadows.
- Gone from the game, kept by their old names: Conductivity, Energy Barrier, Flammability, Font of Rage, Potential, Premeditation, Unbreakable.

## Builds

Columns "before" and "after": notables cut off / small nodes left out / extra nodes added.

| Build | Class | Ascendancy | Tree | Skills | Before | After |
|---|---|---|---|---|---|---|
| [-Jy_kyumiJt-](https://pobb.in/-Jy_kyumiJt-) | Witch | Infernalist | 1.0 | 9 | 0 / 0 / 0 | 0 / 0 / 0 |
| [HQKQRN4uMBKp](https://pobb.in/HQKQRN4uMBKp) | Shadow | Infiltrator | 1.0 | 10 | 0 / 0 / 0 | 0 / 0 / 0 |
| [Jm_JJwUFgj-y](https://pobb.in/Jm_JJwUFgj-y) | Shadow | - | 1.0 | 9 | 0 / 0 / 0 | 0 / 0 / 0 |
| [PoI6JxPvj7rJ](https://pobb.in/PoI6JxPvj7rJ) | Monk | Acolyte of Chayula | 1.0 | 8 | 0 / 0 / 0 | 0 / 0 / 0 |
| [qasq5YKmjuJn](https://pobb.in/qasq5YKmjuJn) | Shadow | Assassin | 1.0 | 10 | 0 / 0 / 0 | 0 / 0 / 0 |
| [qKp7M0TK22QS](https://pobb.in/qKp7M0TK22QS) | Shadow | Infiltrator | 1.0 | 19 | 0 / 0 / 0 | 0 / 0 / 0 |
| [wca9pDn0VOgU](https://pobb.in/wca9pDn0VOgU) | Monk | Acolyte of Chayula | 1.0 | 12 | 0 / 0 / 0 | 0 / 0 / 0 |
| [8CoMSM-XK5wE](https://pobb.in/8CoMSM-XK5wE) | Monk | Invoker | 0.1 | 11 | 17 / 52 / 57 | 11 / 8 / 50 |
| [LhlOPt-A3RZf](https://pobb.in/LhlOPt-A3RZf) | Sorceress | Stormweaver | 0.1 | 0 | did not open | 14 / 11 / 32 |
| [rZ_5DosXuis8](https://pobb.in/rZ_5DosXuis8) | Warrior | Titan | 0.1 | 9 | 18 / 79 / 39 | 9 / 8 / 19 |
| [UXlhVslEO-Kx](https://pobb.in/UXlhVslEO-Kx) | Warrior | Warbringer | 0.1 | 1 | did not open | 6 / 7 / 9 |
| [6t-GsPzCWT1c](https://pobb.in/6t-GsPzCWT1c) | Mercenary | Gemling Legionnaire | 0.2 | 5 | 19 / 63 / 26 | 9 / 8 / 16 |
| [kh86NBd-5pLA](https://pobb.in/kh86NBd-5pLA) | Witch | Infernalist | 0.2 | 5 | 11 / 32 / 21 | 3 / 1 / 5 |
| [ktd4PB9ILt7t](https://pobb.in/ktd4PB9ILt7t) | Witch | Lich | 0.2 | 10 | 24 / 93 / 28 | 7 / 5 / 8 |
| [KwWRyAXAq3BJ](https://pobb.in/KwWRyAXAq3BJ) | Warrior | Smith of Kitava | 0.2 | 13 | 11 / 39 / 23 | 4 / 4 / 16 |
| [MX8Nfa03YW4y](https://pobb.in/MX8Nfa03YW4y) | Witch | Blood Mage | 0.2 | 9 | 9 / 39 / 7 | 4 / 5 / 4 |
| [8yrz9usjguaM](https://pobb.in/8yrz9usjguaM) | Mercenary | Tactician | 0.3 | 12 | 22 / 78 / 43 | 9 / 6 / 33 |
| [9PPy6XOcM4TT](https://pobb.in/9PPy6XOcM4TT) | Ranger | Deadeye | 0.3 | 11 | 7 / 21 / 6 | 3 / 3 / 3 |
| [_gMYZPiRJZcY](https://pobb.in/_gMYZPiRJZcY) | Ranger | Pathfinder | 0.3 | 5 | 12 / 51 / 10 | 3 / 3 / 3 |
| [D_dFNTMKnJTk](https://pobb.in/D_dFNTMKnJTk) | Witch | Abyssal Lich | 0.3 | 8 | 6 / 22 / 3 | 3 / 4 / 3 |
| [E1Q3qpG4m-je](https://pobb.in/E1Q3qpG4m-je) | Mercenary | Tactician | 0.3 | 10 | 12 / 39 / 16 | 5 / 0 / 9 |
| [MgBkIfP0UECB](https://pobb.in/MgBkIfP0UECB) | Huntress | Ritualist | 0.3 | 10 | 9 / 46 / 8 | 3 / 4 / 3 |
| [q7QnN3YJPhfe](https://pobb.in/q7QnN3YJPhfe) | Warrior | Warbringer | 0.3 | 8 | 12 / 39 / 8 | 2 / 2 / 3 |
| [s0V-tRIfXO1Q](https://pobb.in/s0V-tRIfXO1Q) | Ranger | Pathfinder | 0.3 | 7 | 16 / 71 / 21 | 4 / 4 / 4 |
| [-wlIgP-PIurN](https://pobb.in/-wlIgP-PIurN) | Druid | Shaman | 0.4 | 7 | 14 / 57 / 4 | 2 / 5 / 2 |
| [9vuOAfYc5k5b](https://pobb.in/9vuOAfYc5k5b) | Druid | Oracle | 0.4 | 13 | 29 / 51 / 58 | 21 / 4 / 47 |
| [_5dn99Q_Os69](https://pobb.in/_5dn99Q_Os69) | Monk | Invoker | 0.4 | 12 | 16 / 52 / 13 | 4 / 3 / 4 |
| [a3mgYTj3d6Fg](https://pobb.in/a3mgYTj3d6Fg) | Huntress | Amazon | 0.4 | 12 | 35 / 84 / 57 | 16 / 4 / 36 |
| [Abhgc8o9wy2Q](https://pobb.in/Abhgc8o9wy2Q) | Sorceress | Disciple of Varashta | 0.4 | 10 | 19 / 74 / 19 | 5 / 3 / 9 |
| [aKevGNBY1oOs](https://pobb.in/aKevGNBY1oOs) | Monk | - | 0.4 | 15 | 15 / 56 / 5 | 4 / 2 / 8 |
| [CpxpAgU2cl1c](https://pobb.in/CpxpAgU2cl1c) | Sorceress | Disciple of Varashta | 0.4 | 10 | 31 / 66 / 49 | 16 / 5 / 40 |
| [FujQHR3rKggd](https://pobb.in/FujQHR3rKggd) | Ranger | Deadeye | 0.4 | 11 | 12 / 44 / 7 | 2 / 3 / 2 |
| [ktKrD7LK89ym](https://pobb.in/ktKrD7LK89ym) | Druid | Shaman | 0.4 | 10 | 21 / 59 / 28 | 9 / 4 / 22 |
| [Opxn6Ws3_FEd](https://pobb.in/Opxn6Ws3_FEd) | Huntress | Ritualist | 0.4 | 11 | 6 / 23 / 7 | 4 / 2 / 7 |
| [sK8umWclF1oH](https://pobb.in/sK8umWclF1oH) | Druid | - | 0.4 | 12 | 26 / 76 / 19 | 8 / 4 / 14 |
| [UNXwehL8_8bT](https://pobb.in/UNXwehL8_8bT) | Monk | - | 0.4 | 11 | 19 / 58 / 7 | 2 / 2 / 2 |
| [wHbMHqJEBep6](https://pobb.in/wHbMHqJEBep6) | Warrior | Titan | 0.4 | 6 | 18 / 63 / 37 | 6 / 4 / 28 |
| [x0kW9ipkqYy_](https://pobb.in/x0kW9ipkqYy_) | Warrior | Smith of Kitava | 0.4 | 11 | 14 / 53 / 17 | 6 / 4 / 14 |
| [5bV51Ka__Fzd](https://pobb.in/5bV51Ka__Fzd) | Huntress | Spirit Walker | 0.5 | 15 | 20 / 43 / 43 | 13 / 5 / 34 |
| [9t61iyE7yzn-](https://pobb.in/9t61iyE7yzn-) | Monk | Martial Artist | 0.5 | 5 | 11 / 37 / 7 | 3 / 3 / 3 |
| [dgkAPFvLi4Pc](https://pobb.in/dgkAPFvLi4Pc) | Druid | Oracle | 0.5 | 10 | 41 / 77 / 80 | 3 / 3 / 3 |
| [eC91n0FnKRcG](https://pobb.in/eC91n0FnKRcG) | Huntress | Spirit Walker | 0.5 | 19 | 15 / 59 / 11 | 2 / 1 / 2 |
| [gN0wExd5ckSr](https://pobb.in/gN0wExd5ckSr) | Mercenary | Witchhunter | 0.5 | 9 | 17 / 61 / 9 | 2 / 2 / 2 |
| [L8FN_l7R5rEe](https://pobb.in/L8FN_l7R5rEe) | Druid | Shaman | 0.5 | 10 | 1 / 5 / 1 | 2 / 2 / 2 |
| [Le7272UakHmS](https://pobb.in/Le7272UakHmS) | Druid | Oracle | 0.5 | 10 | 18 / 17 / 28 | 14 / 4 / 28 |
| [mKxL5Fr3iuF4](https://pobb.in/mKxL5Fr3iuF4) | Sorceress | Chronomancer | 0.5 | 20 | 16 / 97 / 30 | 7 / 10 / 8 |
| [N1xMbRU4ZISE](https://pobb.in/N1xMbRU4ZISE) | Monk | Martial Artist | 0.5 | 11 | 17 / 54 / 7 | 5 / 3 / 5 |
| [NorBVkb55uQ2](https://pobb.in/NorBVkb55uQ2) | Sorceress | Stormweaver | 0.5 | 8 | 20 / 76 / 34 | 9 / 4 / 22 |
| [REfiltw5k-lv](https://pobb.in/REfiltw5k-lv) | Witch | Lich | 0.5 | 11 | 21 / 83 / 15 | 3 / 3 / 3 |
| [rjkRWmcn4YAg](https://pobb.in/rjkRWmcn4YAg) | Mercenary | Gemling Legionnaire | 0.5 | 10 | 28 / 107 / 60 | 5 / 5 / 18 |
| [rJLxCOiIhw5f](https://pobb.in/rJLxCOiIhw5f) | Sorceress | Disciple of Varashta | 0.5 | 12 | 22 / 80 / 24 | 6 / 3 / 12 |
| [tCrVWpJmk6bC](https://pobb.in/tCrVWpJmk6bC) | Huntress | Spirit Walker | 0.5 | 15 | 16 / 37 / 48 | 12 / 3 / 44 |
| [UafSNrqsnmu7](https://pobb.in/UafSNrqsnmu7) | Mercenary | Tactician | 0.5 | 10 | 11 / 55 / 18 | 7 / 8 / 9 |
| [w4Olvz-UyIdu](https://pobb.in/w4Olvz-UyIdu) | Ranger | Deadeye | 0.5 | 10 | 11 / 44 / 4 | 1 / 1 / 1 |
| [WMMHjcL8OVIy](https://pobb.in/WMMHjcL8OVIy) | Huntress | Spirit Walker | 0.5 | 11 | 21 / 80 / 55 | 10 / 7 / 31 |
| [XMWlJapmhsaB](https://pobb.in/XMWlJapmhsaB) | Monk | Acolyte of Chayula | 0.5 | 15 | 13 / 59 / 8 | 3 / 3 / 3 |
| [ZUR8q-fk8_eX](https://pobb.in/ZUR8q-fk8_eX) | Mercenary | Gemling Legionnaire | 0.5 | 8 | 0 / 0 / 0 | 0 / 0 / 0 |
