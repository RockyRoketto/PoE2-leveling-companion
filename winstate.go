package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	user32          = windows.NewLazySystemDLL("user32.dll")
	pGetWindowRect  = user32.NewProc("GetWindowRect")
	pSetWindowPos   = user32.NewProc("SetWindowPos")
	pGetMetrics     = user32.NewProc("GetSystemMetrics")
	pGetDpi         = user32.NewProc("GetDpiForWindow")
	pFindWindow     = user32.NewProc("FindWindowW")
	pShowWindow     = user32.NewProc("ShowWindow")
	pSetForeground  = user32.NewProc("SetForegroundWindow")
	pIsIconic       = user32.NewProc("IsIconic")
	pSendMessage    = user32.NewProc("SendMessageW")
	pLoadImage      = user32.NewProc("LoadImageW")
	pGetModuleHandl = windows.NewLazySystemDLL("kernel32.dll").NewProc("GetModuleHandleW")
)

const (
	defaultW, defaultH = 460, 780 // logical pixels at 100% scale
	minW, minH         = 320, 400
)

type winState struct {
	X, Y, W, H int
	Top        bool
}

type rect struct{ L, T, R, B int32 }

func statePath(dir string) string { return filepath.Join(dir, "window.json") }

func loadWinState(dir string) (winState, bool) {
	var s winState
	b, err := os.ReadFile(statePath(dir))
	if err != nil || json.Unmarshal(b, &s) != nil || s.W < minW || s.H < minH {
		return s, false
	}
	return s, true
}

func saveWinState(dir string, s winState) {
	_ = os.MkdirAll(dir, 0o755)
	b, _ := json.Marshal(s)
	_ = os.WriteFile(statePath(dir), b, 0o644)
}

func metric(i uintptr) int { r, _, _ := pGetMetrics.Call(i); return int(int32(r)) }

// visible reports whether the saved window still overlaps the (virtual) screen,
// e.g. after a monitor was unplugged.
func visible(s winState) bool {
	vx, vy, vw, vh := metric(76), metric(77), metric(78), metric(79)
	if vw == 0 || vh == 0 {
		return true
	}
	return s.X+s.W > vx+40 && s.X < vx+vw-40 && s.Y+s.H > vy+20 && s.Y < vy+vh-40
}

func getRect(hwnd uintptr) (rect, bool) {
	var r rect
	ok, _, _ := pGetWindowRect.Call(hwnd, uintptr(unsafe.Pointer(&r)))
	return r, ok != 0
}

func setBounds(hwnd uintptr, x, y, w, h int) {
	const noZ, noAct = 0x0004, 0x0010
	pSetWindowPos.Call(hwnd, 0, uintptr(x), uintptr(y), uintptr(w), uintptr(h), noZ|noAct)
}

func setTopmost(hwnd uintptr, on bool) {
	const noMove, noSize, noAct = 0x0002, 0x0001, 0x0010
	after := ^uintptr(1) // HWND_NOTOPMOST (-2)
	if on {
		after = ^uintptr(0) // HWND_TOPMOST (-1)
	}
	pSetWindowPos.Call(hwnd, after, 0, 0, 0, 0, noMove|noSize|noAct)
}

func dpiScale(hwnd uintptr) float64 {
	d, _, _ := pGetDpi.Call(hwnd)
	if d == 0 {
		return 1
	}
	return float64(d) / 96
}

// focusExisting brings the already running window to the front.
func focusExisting(title string) bool {
	t, _ := windows.UTF16PtrFromString(title)
	h, _, _ := pFindWindow.Call(0, uintptr(unsafe.Pointer(t)))
	if h == 0 {
		return false
	}
	if ic, _, _ := pIsIconic.Call(h); ic != 0 {
		pShowWindow.Call(h, 9) // SW_RESTORE
	}
	pSetForeground.Call(h)
	return true
}

// setIcons sets the big and small window icon from the exe resource (id 1).
func setIcons(hwnd uintptr) {
	inst, _, _ := pGetModuleHandl.Call(0)
	for _, it := range []struct{ kind, size uintptr }{{1, 32}, {0, 16}} {
		ic, _, _ := pLoadImage.Call(inst, 1, 1, it.size, it.size, 0x8000) // IMAGE_ICON, LR_SHARED
		if ic != 0 {
			pSendMessage.Call(hwnd, 0x0080, it.kind, ic) // WM_SETICON
		}
	}
}
