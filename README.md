# PoE Leveling Companion

A leveling helper for Path of Exile 2. Load a build and play: the app reads `Client.txt` and the clipboard and guides you through the leveling process. English and Russian game clients are supported.

Русская версия: [README.ru.md](README.ru.md)

## Features

- Follows your progress from the game log: zone, level, kills. No manual clicking needed.
- Step-by-step guide: which gem to take or socket, which passive to pick, where to go next.
- Two interface modes: **Simple** (only the next step) and **Pro** (gem requirements, tags, item stats, passive route).
- Compact window: a single card for a second monitor.
- Three ways to load a build:
  1. **.build file** (the format of the in-game build planner). Get it with the "Download Build File" button on a build page; a zip with several files is read too. Tried with Maxroll and Mobalytics, one build each; from Mobalytics only the campaign stages are taken.
  2. **PoB code** (Path of Building 2). The same field takes a pobb.in link or the text of a guide.
  3. **Build your own**: pick the class, ascendancy, skills with their supports, passives and weapon from lists. See [docs/builder.md](docs/builder.md).
- The program's own build format: [docs/build-format.md](docs/build-format.md).
- Full passive tree for all classes.
- Several guides at once: each character from the log opens its own guide. The “My characters” screen shows level, act and guide, and switches between characters by hand: the log names a character only at a level up or death. Guides and character progress can be saved to a file and restored.
- The program and its data update themselves. Offline, it keeps working on the last saved data.
- English and Russian interface and game names.
- A "Report" button in settings for bugs and unrecognised log lines.

## Run

Download `poe2-companion.exe` from [Releases](https://github.com/RockyRoketto/poe-leveling-companion/releases) and start it. No installation, no console, no Python. Windows 10/11 with the WebView2 runtime is needed (preinstalled on Windows 11).

The exe is not signed, so Windows SmartScreen may warn about an unknown publisher. Each release has a `.sha256` file to check the download, and the exe is built from this source by [the release workflow](.github/workflows/release.yml).

The window remembers its size and position; the "Pin" button in the bottom bar keeps it above the game. More: [desktop window](docs/desktop.md).

### From source

Go 1.27+:

```
pwsh -File tools/build_exe.ps1
```

The result is `dist/poe2-companion.exe` with the page, data and builds inside. There is also an older Python helper (`start.bat`, or `start.vbs` without a console) that opens the same page in a browser at http://localhost:8765; it does not download missing icons.

## Safety and honesty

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

## Development

```
python -m unittest discover tests
python tools/check_i18n.py
python tools/build_data.py --offline
go test ./internal/...
```

Docs: [build format](docs/build-format.md), [builder](docs/builder.md), [localization](docs/i18n.md), [desktop window](docs/desktop.md).

## Credits and license

MIT, see [LICENSE](LICENSE). Third-party data and trademarks: [NOTICE.md](NOTICE.md).

This product isn't affiliated with or endorsed by Grinding Gear Games in any way. Path of Exile is a trademark of Grinding Gear Games.
