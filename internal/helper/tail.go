package helper

import (
	"bufio"
	"bytes"
	"context"
	"io"
	"log"
	"os"
	"strings"
	"time"
)

const initialWindow = 800000

func decodeLines(b []byte) []string {
	s := strings.ToValidUTF8(string(b), "\uFFFD")
	s = strings.ReplaceAll(s, "\r\n", "\n")
	s = strings.TrimSuffix(strings.ReplaceAll(s, "\r", "\n"), "\n")
	if s == "" {
		return nil
	}
	return strings.Split(s, "\n")
}

// Tail follows Client.txt until ctx ends. find returns the log path or "".
func (h *Hub) Tail(ctx context.Context, find func() string, l *Learner) {
	var path string
	var pos int64
	var buf []byte
	sleep := func(d time.Duration) bool {
		select {
		case <-ctx.Done():
			return false
		case <-time.After(d):
			return true
		}
	}
	for {
		if err := h.tailStep(&path, &pos, &buf, find, l, sleep); err != nil {
			log.Printf("log read error: %v", err)
			path = ""
		}
		if !sleep(500 * time.Millisecond) {
			return
		}
	}
}

func (h *Hub) tailStep(path *string, pos *int64, buf *[]byte, find func() string, l *Learner, sleep func(time.Duration) bool) error {
	if *path == "" || !isFile(*path) {
		p := find()
		if p == "" {
			h.mu.Lock()
			if h.st.Online {
				h.st.Online, h.st.Log = false, nil
				h.pushStateLocked()
			}
			h.mu.Unlock()
			sleep(5 * time.Second)
			return nil
		}
		*path = p
		if err := h.initialRead(p, pos, buf, l); err != nil {
			return err
		}
	}
	st, err := os.Stat(*path)
	if err != nil {
		return err
	}
	size := st.Size()
	if size < *pos {
		*pos, *buf = 0, nil
	}
	if size > *pos {
		f, err := os.Open(*path)
		if err != nil {
			return err
		}
		defer f.Close()
		if _, err = f.Seek(*pos, io.SeekStart); err != nil {
			return err
		}
		data := make([]byte, size-*pos)
		n, _ := io.ReadFull(f, data)
		data = data[:n]
		*pos += int64(n)
		*buf = append(*buf, data...)
		if cut := bytes.LastIndexByte(*buf, '\n'); cut >= 0 {
			chunk := (*buf)[:cut]
			*buf = append([]byte(nil), (*buf)[cut+1:]...)
			h.ProcessLines(decodeLines(chunk), false, l)
		}
	}
	return nil
}

// initialRead collects progress from the whole log: passives may have been spent long ago.
func (h *Hub) initialRead(path string, pos *int64, buf *[]byte, l *Learner) error {
	f, err := os.Open(path)
	if err != nil {
		return err
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil {
		return err
	}
	size := st.Size()
	start := size - initialWindow
	if start < 0 {
		start = 0
	}
	h.mu.Lock()
	h.resetLocked()
	h.mu.Unlock()

	var old []string
	r := bufio.NewReaderSize(f, 1<<20)
	var read int64
	for read < start {
		raw, err := r.ReadBytes('\n')
		read += int64(len(raw))
		for _, k := range oldKeys {
			if bytes.Contains(raw, k) {
				old = append(old, strings.ToValidUTF8(string(raw), "\uFFFD"))
				break
			}
		}
		if err != nil {
			break
		}
	}
	data := make([]byte, 0, size-read)
	rest, _ := io.ReadAll(io.LimitReader(r, size-read))
	data = append(data, rest...)
	h.ProcessLines(trimLines(old), true, l)
	h.ProcessLines(decodeLines(data), true, l)
	*pos, *buf = size, nil
	h.mu.Lock()
	h.st.Log, h.st.Online = sp(path), true
	h.pushStateLocked()
	z, lv := "", ""
	if h.st.Zone != nil {
		z = *h.st.Zone
	}
	if h.st.Level != nil {
		lv = itoa(*h.st.Level)
	}
	h.mu.Unlock()
	log.Printf("log found: %s (level %s, zone %s)", path, lv, z)
	return nil
}

func trimLines(in []string) []string {
	for i, s := range in {
		in[i] = strings.TrimRight(s, "\r\n")
	}
	return in
}
