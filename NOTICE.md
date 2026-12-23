# Notice

This product isn't affiliated with or endorsed by Grinding Gear Games in any way. Path of Exile is a trademark of Grinding Gear Games.

The MIT license in `LICENSE` covers the code of this project. It does not cover the game content below, which belongs to its owners.

## Data and pictures

- **Path of Building Community (PoE2)**, MIT License, see `data/LICENSE-pob.md`. Covers `data/gems.json`, the numbers in `data/pro.json` and the armour, evasion, attribute and resistance formulas in `app/src/pro/calc.js`.
- **Grinding Gear Games**. The passive tree in `data/tree.json` comes from their public [skill tree export](https://github.com/grindinggear/poe2-skilltree-export), which has no license of its own. All game names, texts, item and skill pictures (`data/icons/`) are the property of Grinding Gear Games. They are used here for a free fan tool and are not licensed to you by this project.
- **poe2db** (https://poe2db.tw). Source of the Russian names, areas, bosses and rewards (`data/items.json`, `data/skills.json`, `data/world.json`, names in `data/pro.json` and `data/tree.json`) and of the picture files. The site states that its wiki content is available under [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/) unless otherwise noted, and that the game content belongs to Grinding Gear Games. The texts were converted to JSON and cleaned up (`tools/names.py`); reuse them only non-commercially, with credit and under the same terms.
- **Path of Exile 2 Wiki** (https://www.poe2wiki.net). Facts behind the boss and quest hints in `app/src/core/hints.js`, rewritten in our own words. The wiki content is available under [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/); reuse the hints only non-commercially, with credit and under the same terms.

If you own any of this content and want it removed, open an issue in the repository.

## Libraries inside the exe

- [go-webview2](https://github.com/jchv/go-webview2), MIT License, Copyright (c) 2020 John Chadwick, some portions Copyright (c) 2017 Serge Zaitsev. It carries Microsoft's `WebView2Loader.dll` from the WebView2 SDK, Copyright (C) Microsoft Corporation.
- [go-winloader](https://github.com/jchv/go-winloader), ISC License, Copyright (c) 2021 John Chadwick.
- [golang.org/x/sys](https://pkg.go.dev/golang.org/x/sys) and the Go standard library, BSD 3-Clause License, Copyright (c) 2009 The Go Authors.

Full license texts: `docs/licenses.md`.
