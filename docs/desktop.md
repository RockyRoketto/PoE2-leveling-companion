# Desktop window

The program is one Windows exe written in Go. It runs the local helper (log, clipboard, data, HTTP on `127.0.0.1:8765`) and shows the existing page in its own window.

## Why WebView2 via go-webview2

- WebView2 (Edge engine) ships with Windows 11 and is a normal install on Windows 10, so the exe adds no browser of its own.
- `github.com/jchv/go-webview2` is MIT, pure Go, no cgo and no C toolchain. It loads `WebView2Loader.dll` from memory, so there is no extra file next to the exe. Its only dependencies are `golang.org/x/sys` and `go-winloader`.
- Wails was rejected: it brings a CLI, a code generator and a project layout of its own for a window that only needs to show a URL.
- The page stays plain HTML/JS served by the same helper, so `app/` works unchanged in a browser or in the window.

## Layout

- `main.go`, `winstate.go`: window, icon, topmost, saved bounds, single instance.
- `internal/helper/`: port of the former Python helper (log tail, parsers, clipboard, data pack check and update, HTTP and event stream). Endpoints and parsing rules are the same.
- `app/`, `data/`, `builds/` are embedded with `embed`; `builds/` next to the exe is also read. `POE2_ROOT=<repo folder>` serves them from disk for UI work.
- `winres/winres.json` + `rsrc_windows_amd64.syso`: exe icon (`assets/icon.ico`), manifest (per-monitor DPI), version info. Regenerate with `go-winres`.

## Behaviour

- Window size, position and the "Pin" state are saved to `%LOCALAPPDATA%\poe-leveling-companion\window.json`. A saved position outside all monitors is ignored.
- A second launch brings the running window to the front.
- WebView2 profile (the page's saved settings and custom builds) lives in `%LOCALAPPDATA%\poe-leveling-companion\webview`; logs in `app.log` next to it.
- Icons that appeared after the build come from `icons-extra.zip` in the `data-latest` release: downloaded only if something is missing, checked by sha256, kept in `icons` next to the data pack (`internal/helper/iconpack.go`).
- Guides and character progress are saved to a file and restored from the settings (`app/src/ui/backup.js`).
- The client log names a character only at a level up (from level 2) or a death, so the page also switches characters by hand (`app/src/ui/chars.js`, POST `/char`).
- Environment: `POE2_PORT`, `POE2_LOG` (Client.txt path, or pass it as the first argument), `POE2_DATA_URL`, `POE2_ROOT`, `POE2_NOUPDATE=1` (never replace the exe), `POE2_APP_URL`, `POE2_NOWINDOW=1` (helper only, for checks).

## Build

`pwsh -File tools/build_exe.ps1 [-Version 1.2.3]` runs the Go tests and builds with `-ldflags "-H=windowsgui -s -w"` (no console). It sets `-mod=mod` because the `vendor/` folder here holds third-party data, not Go modules.

## Release

1. `python -m unittest discover tests`, `go test ./internal/...`, `python tools/check_i18n.py`, `python tools/check_data.py`.
2. Push a tag `v1.2.3`. `.github/workflows/release.yml` repeats the checks, builds the exe with that version and publishes it with a `.sha256` file and `version.json`, which installed programs read. A manual run of the workflow only builds the exe and keeps it as an artifact.
3. `.github/workflows/data.yml` refreshes the data pack every day. New gem names, items, changed zones and pictures come from poe2db: about 45 list pages, the pages of new endgame maps and the missing pictures only, one request per second; if the site refuses, the previous data stays. Each run continues the previous package, unless `data/` in the repository was edited. The workflow also re-enables itself, because GitHub stops schedules after 60 days without commits.

## Updates on the player's computer

- Data and icons: checked on start and every 6 hours, sooner after a failure. The page reloads itself when nobody is typing in it.
- Program (`internal/helper/appupdate.go`): a newer release is downloaded next to the exe, checked by SHA-256, started once with `--selftest <version>` and swapped in. It works from the next launch or after the "Update" button. If the new version does not open its page in three launches, the previous exe comes back and that version is skipped.
- The exe must lie in a writable folder. Local builds have the version `dev` and never update themselves.
- Bump `SCHEMA` (`tools/data_pack.py`, `helper/dataupdate.py`) and `dataSchema` (`internal/helper/dataupdate.go`) only together with a program release: older programs then keep their last data until they update themselves.
