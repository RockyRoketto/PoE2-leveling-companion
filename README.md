# PoE Leveling Companion

A leveling helper for Path of Exile 2. Load a build and play: the app reads `Client.txt` and the clipboard and guides you through the leveling process. English and Russian game clients are supported.

Русская версия: [README.ru.md](README.ru.md)

## Features

- Follows your progress from the game log: zone, level, kills. No manual clicking needed.
- Step-by-step guide: which gem to take or socket, which passive to pick, where to go next.
- Two interface modes: **Simple** (only the next step) and **Pro** (gem requirements, tags, item stats, passive route).
- Compact window: a single card for a second monitor.
- Build import from a Path of Building 2 code or a manual JSON file. Format: [docs/build-format.md](docs/build-format.md).
- Build constructor ("Build your own"): pick the class, ascendancy, skills with their supports, passives and weapon from lists; the result is a normal build. See [docs/builder.md](docs/builder.md).
- Full passive tree for all classes.
- Data package updates itself daily. Offline, it keeps working on the last saved data.
- English and Russian interface and game names.

## Run

Requirements: Windows and Python 3.

Double-click `start.vbs` to run without a console window (`python tools/make_shortcut.py` puts a shortcut with the program icon on the Desktop). `start.bat` is the same with a console, for debugging.

```
start.bat
```

or

```
python helper/main.py
```

Then open http://localhost:8765 in a browser (the port can be changed with the `POE2_PORT` environment variable).

### Native window (Go)

A single `poe2-companion.exe` with its own window and icon, no console and no Python. It needs Windows 10/11 with the WebView2 runtime (preinstalled on Windows 11).

```
powershell -File tools/build_exe.ps1
```

This needs Go 1.27+ and writes `dist/poe2-companion.exe` (the page, data and builds are embedded). The window remembers its size and position; the "Pin" button in the bottom bar keeps it above the game. See [desktop window](docs/desktop.md).

A packaged `.exe` will be published in Releases.

## How it works

- Reads only `Client.txt` and the clipboard.
- Does not read game memory and does not send input to the game.
- Everything runs locally. The network is used for two things only: downloading the data package from this repository's Releases, and, when you paste a `https://pobb.in/<id>` link, downloading that one page from pobb.in. Nothing else, and nothing about you is sent.
- Link import is polite: one request per pasted link, an honest `User-Agent` (`poe-leveling-companion/<version>` with the repository address), a 10 second timeout, a size limit, no redirects to other sites, no retries. The page is cached on disk, so the same link is not requested twice. The program never touches the paths that the site's robots.txt closes (`/raw`, `/json`, `/xml`, `/api`, `/pob`, `/login`). If the site refuses (403, 429 or a check page), the program says so and does not try to get around it. The source of an imported build is shown next to its name.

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

This project is not affiliated with or endorsed by Grinding Gear Games. Path of Exile is a trademark of Grinding Gear Games.
