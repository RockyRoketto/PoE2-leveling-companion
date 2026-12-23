<div align="center">

<img src="assets/icon.png" width="96" alt="">

# PoE 2 Leveling Companion

**A leveling guide for Path of Exile 2 that follows your game**

[![version](https://img.shields.io/github/v/release/RockyRoketto/PoE2-leveling-companion?label=version&color=e9b872)](https://github.com/RockyRoketto/PoE2-leveling-companion/releases/latest)
![Windows 10 and 11](https://img.shields.io/badge/Windows-10%20%7C%2011-4a4a52)

### [⬇ Download poe2-companion.exe](https://github.com/RockyRoketto/PoE2-leveling-companion/releases/latest/download/poe2-companion.exe)

**English** · [Русский](README.ru.md) · [What's new](CHANGELOG.en.md)

</div>

<img src="docs/screens/en/main.jpg" width="100%" alt="The main window: the next step on the left, the gear doll and what to look for on the right">

Load a build and play. The app reads the game log `Client.txt` and the items you copy with Ctrl+C, and tells you what to do next: which gem to socket, which passive to take, where to go, what gear to look for. It is a single exe, the interface and game names are in English or Russian, and both game clients are supported; screenshots show sample data.

[Getting started](#getting-started) · [Following the game](#following-the-game) · [Builds](#builds) · [Map and tree](#map-and-tree) · [Pro mode](#pro-mode) · [Updates and removal](#updates-and-removal) · [Privacy](#network-and-privacy)

## Getting started

1. Download `poe2-companion.exe` and run it (Windows 10 or 11). If Windows says "Unknown publisher" (the exe is not code-signed), click "More info" → "Run anyway". No installation, no console, no Python.
2. Load a build: a `.build` file, a Path of Building code, or put one together yourself.
3. Play. To check a dropped item, point at it in the game and press Ctrl+C.

The window remembers its size and position; the "Pin" button in the bottom bar keeps it above the game.

**Requirements.** WebView2 Runtime (preinstalled on Windows 11).

## Features

### Following the game

- Zone, level and kills come from the game log, with no manual clicking.
- One next step at a time, plus what else is in this area: bosses with hints, quest places, missed rewards.
- Gear advice for any build: resistances, life, flasks, charms, spirit, gem levels.
- Compact window: a single card for a second monitor.
- Several guides at once: each character from the log opens its own guide. The "My characters" screen shows level, act and guide, and switches between characters by hand: the log names a character only at a level up or death.

### Builds

1. **.build file** (the format of the in-game build planner). Get it with the "Download Build File" button on a build page; a zip with several files is read too. Tried with Maxroll and Mobalytics, one build each; from Mobalytics only the campaign stages are taken.
2. **PoB code** (Path of Building 2). The same field takes a pobb.in link or the text of a guide.
3. **Build your own**: pick the class, ascendancy, skills with their supports, passives and weapon from lists. See [docs/builder.md](docs/builder.md).

Guides and character progress can be saved to a file and restored. The program's own format: [docs/build-format.md](docs/build-format.md).

<img src="docs/screens/en/start.jpg" width="100%" alt="Start screen: load a file or a PoB code, or pick a class and build your own">

### Map and tree

The act map shows where you are, where to go next and which permanent bonuses are still waiting.

<img src="docs/screens/en/map.jpg" width="100%" alt="Act 1 map with the current zone and the list of permanent bonuses">

The full passive tree of every class, with the route of your build and the next points.

<img src="docs/screens/en/tree.jpg" width="100%" alt="Passive tree with the route to the next goal">

### Pro mode

Tiles with numbers: damage by gem level, survivability, gem requirements and tags, item stats, the passive route. You choose which tiles to show.

<img src="docs/screens/en/pro.jpg" width="100%" alt="Pro mode: tiles with the next step, damage, survivability and the map">

## Updates and removal

The program and its data update themselves from this repository's Releases. Offline, it keeps working on the data inside the exe or the last downloaded pack.

To remove it, delete the exe and the folder `%LOCALAPPDATA%\poe-leveling-companion`.

## Network and privacy

What the program does, checked against the code:

- **Reads** the game log `Client.txt` and the clipboard. When the clipboard changes, the text is checked by its first words (`Item Class:`): a game item is used, anything else is dropped at once.
- **Never** reads game memory, changes game files, presses keys or moves the mouse.
- **Finds the game** by the list of running programs and the Steam folders, only to locate `Client.txt`.
- **Keeps on your computer**, in `%LOCALAPPDATA%\poe-leveling-companion`: guides, settings, character progress, downloaded pobb.in pages, texts of copied items (`items.log`, up to 300 KB) and log lines it could not recognise (`learn.log`, chat is never saved). Delete the folder to remove everything.
- **Report** (only when you press "Report" in settings): program and data versions, interface language, area codes, unrecognised log and item lines, the last page errors and your comment. It also carries game data the program lacks or has wrong, collected in `found.json` while you play: unknown areas and maps (id, level, name), areas whose level differs from the data (maps and trials are not compared), unknown passive ids, and texts of items copied with Ctrl+C that were not fully understood (waystones, Djinn Barya and Inscribed Ultimatum always), with your note and price removed. Nothing but game item text is kept from the clipboard. Character names, chat, file paths, mail, links and IP addresses are cut out, and a game message that could carry a name has that word masked or is left out. The whole `Client.txt` is never attached. You see the full text; "Send" opens a pre-filled issue on GitHub in your browser, and you submit it there yourself. Issues are public. A long report can be saved to `poe2-report.txt` in the folder above and attached by hand.
- **Network**: on start and every few hours it downloads fresh data, missing icons and new versions of the program from this repository's Releases. When you paste a `https://pobb.in/<id>` link, it downloads that one page. Nothing about you or your characters is sent. The local page is served on `127.0.0.1` and is not reachable from other computers.
- **The window** is Microsoft Edge WebView2, a Microsoft component that makes its own requests to Microsoft servers.
- **Works offline**: without a network it uses the data inside the exe or the last downloaded pack.

Link import is polite: one request per pasted link, an honest `User-Agent` (`poe-leveling-companion/<version>` with the repository address), a 10 second timeout, a size limit, no redirects to other sites, no retries, a disk cache. Paths closed by the site's robots.txt are never requested. If the site refuses, the program says so and does not try to get around it.

The data is not an official product of Grinding Gear Games: the passive tree comes from their public export, gem numbers from Path of Building, Russian names, areas and pictures from poe2db. See [NOTICE.md](NOTICE.md).

## For developers

A single Go exe without CGO: a window with WebView2 around a page in plain JavaScript and CSS, with data and builds embedded. You need Go (version as in `go.mod`) and PowerShell.

```powershell
./tools/build_exe.ps1
```

The result is `dist/poe2-companion.exe`. Each release is built from this source by [the release workflow](.github/workflows/release.yml) and has a `.sha256` file to check the download. There is also an older Python helper (`start.bat`, or `start.vbs` without a console) that opens the same page in a browser at http://localhost:8765; it does not download missing icons.

Checks:

```powershell
python -m unittest discover tests
python tools/check_i18n.py
python tools/build_data.py --offline
go test ./internal/...
```

Docs: [build format](docs/build-format.md), [builder](docs/builder.md), [localization](docs/i18n.md), [desktop window](docs/desktop.md).

[MIT](LICENSE) license. Third-party data and trademarks: [NOTICE.md](NOTICE.md). This product isn't affiliated with or endorsed by Grinding Gear Games in any way. Path of Exile is a trademark of Grinding Gear Games.

---

<div align="center">

© RockyRoketto

</div>
