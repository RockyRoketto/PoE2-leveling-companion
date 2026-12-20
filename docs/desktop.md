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
- Environment: `POE2_PORT`, `POE2_LOG` (Client.txt path, or pass it as the first argument), `POE2_DATA_URL`, `POE2_ROOT`, `POE2_NOWINDOW=1` (helper only, for checks).

## Build

`tools/build_exe.ps1` runs the Go tests and builds with `-ldflags "-H=windowsgui -s -w"` (no console). It sets `-mod=mod` because the `vendor/` folder here holds third-party data, not Go modules.
