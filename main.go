// PoE 2 Leveling Companion: one exe with its own window (WebView2), no console.
package main

import (
	"context"
	"fmt"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"sync/atomic"
	"time"

	webview2 "github.com/jchv/go-webview2"
	"golang.org/x/sys/windows"

	"github.com/RockyRoketto/PoE2-leveling-companion/internal/helper"
)

const title = "PoE 2 Leveling Companion"

func userDir() string {
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		h, _ := os.UserHomeDir()
		base = filepath.Join(h, ".cache")
	}
	return filepath.Join(base, "poe-leveling-companion")
}

func message(text string) {
	t, _ := windows.UTF16PtrFromString(text)
	c, _ := windows.UTF16PtrFromString(title)
	windows.MessageBox(0, t, c, 0x10)
}

func sub(fsys fs.FS, dir string) fs.FS {
	s, err := fs.Sub(fsys, dir)
	if err != nil {
		log.Fatal(err)
	}
	return s
}

func main() {
	if len(os.Args) > 2 && os.Args[1] == "--selftest" {
		if err := helper.Selftest(sub(embedded, "app"), sub(embedded, "data"), os.Args[2]); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		return
	}
	dir := userDir()
	_ = os.MkdirAll(dir, 0o755)
	if f, err := os.OpenFile(filepath.Join(dir, "app.log"), os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o644); err == nil {
		log.SetOutput(f)
		defer f.Close()
	}

	port := 8765
	if p, err := strconv.Atoi(os.Getenv("POE2_PORT")); err == nil && p > 0 {
		port = p
	}
	ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", port))
	if err != nil {
		if !focusExisting(title) {
			message(fmt.Sprintf("Port %d is busy. Close the other helper and start again.", port))
		}
		return
	}

	// POE2_ROOT: serve app/, data/, builds/ from a folder (UI development); else the embedded copy.
	var root fs.FS = embedded
	if r := os.Getenv("POE2_ROOT"); r != "" {
		root = os.DirFS(r)
	}
	exe, _ := os.Executable()
	app := helper.NewAppUpdater(exe, dir)
	if app.Boot() {
		_ = ln.Close()
		relaunch(exe)
		return
	}
	hub := helper.NewHub()
	learner := helper.NewLearner(dir)
	srv := &helper.Server{
		Hub: hub, Learner: learner, Port: port,
		App: sub(root, "app"), Data: sub(root, "data"),
		Builds:  []fs.FS{sub(root, "builds"), os.DirFS(filepath.Join(filepath.Dir(exe), "builds"))},
		Pobbin:  helper.NewPobbin(filepath.Join(dir, "pobbin")),
		Updater: helper.NewUpdater(sub(root, "data"), filepath.Join(dir, "data")),
		AppUpd:  app,
		Dir:     dir,
		OpenURL: helper.OpenBrowser,
		Reveal:  helper.RevealFile,
	}
	// the page asks /data-info again and shows what is new
	news := func() { hub.Push("info", nil) }
	srv.Updater.OnChange = news
	if app != nil {
		app.OnReady = news
	}
	hub.Found = helper.NewFound(dir, helper.KnownFrom(srv.Updater.DataFiles, srv.Updater.DataVersion))
	httpSrv := &http.Server{Handler: srv.Handler(), ReadHeaderTimeout: 10 * time.Second}
	go func() { _ = httpSrv.Serve(ln) }()

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	srv.Updater.Start(ctx)
	app.Start(ctx)
	arg := ""
	if len(os.Args) > 1 {
		arg = os.Args[1]
	}
	go hub.Tail(ctx, func() string { return helper.FindLog(arg) }, learner)
	go hub.WatchClipboard(ctx, dir)

	if os.Getenv("POE2_NOWINDOW") != "" { // headless: for checks
		<-ctx.Done()
		return
	}
	again := runWindow(dir, fmt.Sprintf("http://127.0.0.1:%d/", port))
	cancel()
	_ = httpSrv.Close()
	if again {
		relaunch(exe)
	}
}

// relaunch starts the exe that now lies at this path, with the same arguments. The port must be free already.
func relaunch(exe string) {
	if err := exec.Command(exe, os.Args[1:]...).Start(); err != nil {
		log.Printf("restart failed: %v", err)
	}
}

// runWindow shows the window until it is closed; true means the page asked for a restart.
func runWindow(dir, url string) bool {
	saved, have := loadWinState(dir)
	w := webview2.NewWithOptions(webview2.WebViewOptions{
		DataPath:      filepath.Join(dir, "webview"),
		AutoFocus:     true,
		WindowOptions: webview2.WindowOptions{Title: title, Width: defaultW, Height: defaultH, Center: true},
	})
	if w == nil {
		message("Microsoft Edge WebView2 Runtime is missing.\nInstall it from https://developer.microsoft.com/microsoft-edge/webview2/ and start again.")
		return false
	}
	defer w.Destroy()
	hwnd := uintptr(w.Window())
	setIcons(hwnd)

	if have && visible(saved) {
		setBounds(hwnd, saved.X, saved.Y, saved.W, saved.H)
	} else {
		s := dpiScale(hwnd)
		w.SetSize(int(defaultW*s), int(defaultH*s), webview2.HintNone)
	}
	var top atomic.Bool
	top.Store(have && saved.Top)
	setTopmost(hwnd, top.Load())

	_ = w.Bind("poeGetTop", func() bool { return top.Load() })
	_ = w.Bind("poeSetTop", func(on bool) bool {
		top.Store(on)
		w.Dispatch(func() { setTopmost(hwnd, on) })
		return on
	})

	var again atomic.Bool
	_ = w.Bind("poeRestart", func() {
		again.Store(true)
		w.Dispatch(w.Terminate)
	})

	// the window is destroyed before Run returns, so keep the last known bounds on disk
	stop := make(chan struct{})
	go func() {
		var last winState
		t := time.NewTicker(time.Second)
		defer t.Stop()
		for {
			select {
			case <-stop:
				return
			case <-t.C:
			}
			r, ok := getRect(hwnd)
			if !ok || r.R-r.L < minW || r.B-r.T < minH || r.L < -30000 {
				continue // minimized or gone
			}
			cur := winState{int(r.L), int(r.T), int(r.R - r.L), int(r.B - r.T), top.Load()}
			if cur != last {
				saveWinState(dir, cur)
				last = cur
			}
		}
	}()
	defer close(stop)

	w.Navigate(url)
	w.Run()
	return again.Load()
}
