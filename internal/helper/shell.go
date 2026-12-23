package helper

import (
	"os/exec"
	"syscall"

	"golang.org/x/sys/windows"
)

// OpenBrowser opens a link in the user's default browser.
func OpenBrowser(link string) error {
	verb, _ := windows.UTF16PtrFromString("open")
	p, err := windows.UTF16PtrFromString(link)
	if err != nil {
		return err
	}
	return windows.ShellExecute(0, verb, p, nil, nil, windows.SW_SHOWNORMAL)
}

// RevealFile shows the file selected in Explorer.
func RevealFile(path string) error {
	cmd := exec.Command("explorer.exe")
	// explorer parses its command line itself: quote only the path
	cmd.SysProcAttr = &syscall.SysProcAttr{CmdLine: `explorer.exe /select,"` + path + `"`}
	return cmd.Start()
}
