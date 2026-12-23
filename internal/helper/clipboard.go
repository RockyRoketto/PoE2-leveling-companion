package helper

import (
	"context"
	"log"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

var (
	user32   = syscall.NewLazyDLL("user32.dll")
	kernel32 = syscall.NewLazyDLL("kernel32.dll")

	pSeq     = user32.NewProc("GetClipboardSequenceNumber")
	pOpen    = user32.NewProc("OpenClipboard")
	pClose   = user32.NewProc("CloseClipboard")
	pGetData = user32.NewProc("GetClipboardData")
	pLock    = kernel32.NewProc("GlobalLock")
	pUnlock  = kernel32.NewProc("GlobalUnlock")
)

func readClipboard() (string, bool) {
	for i := 0; i < 5; i++ {
		if r, _, _ := pOpen.Call(0); r != 0 {
			defer pClose.Call()
			h, _, _ := pGetData.Call(13) // CF_UNICODETEXT
			if h == 0 {
				return "", false
			}
			p, _, _ := pLock.Call(h)
			if p == 0 {
				return "", false
			}
			defer pUnlock.Call(h)
			var u []uint16
			for off := uintptr(0); off < 1<<20; off += 2 {
				c := *(*uint16)(unsafe.Pointer(p + off))
				if c == 0 {
					break
				}
				u = append(u, c)
			}
			return syscall.UTF16ToString(u), true
		}
		time.Sleep(20 * time.Millisecond)
	}
	return "", false
}

func saveItem(dir, text string) {
	if dir == "" {
		return
	}
	_ = os.MkdirAll(dir, 0o755)
	p := filepath.Join(dir, "items.log")
	if st, err := os.Stat(p); err == nil && st.Size() > 300000 {
		if b, err := os.ReadFile(p); err == nil {
			if len(b) > 150000 {
				b = b[len(b)-150000:]
			}
			_ = os.WriteFile(p, b, 0o644)
		}
	}
	f, err := os.OpenFile(p, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
	if err != nil {
		return
	}
	defer f.Close()
	_, _ = f.WriteString(strings.TrimSpace(text) + "\n==========\n")
}

// WatchClipboard sends item texts (Ctrl+C on an item in game) to the page.
func (h *Hub) WatchClipboard(ctx context.Context, dir string) {
	seq, _, _ := pSeq.Call()
	for {
		select {
		case <-ctx.Done():
			return
		case <-time.After(300 * time.Millisecond):
		}
		now, _, _ := pSeq.Call()
		if now == seq {
			continue
		}
		seq = now
		text, ok := readClipboard()
		t := strings.TrimLeft(text, " \t\r\n")
		if ok && (strings.HasPrefix(t, "Item Class:") || strings.HasPrefix(t, "Класс предмета:")) && len([]rune(text)) < 20000 {
			log.Print("item from clipboard")
			saveItem(dir, text)
			h.Found.Item(text, true)
			h.Push("item", map[string]string{"text": text})
		}
	}
}
