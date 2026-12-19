"""Поиск Client.txt."""
import os
import re
import subprocess
import sys


def steam_libraries():
    libs = []
    for steam in (r"C:\Program Files (x86)\Steam", r"C:\Program Files\Steam"):
        vdf = os.path.join(steam, "steamapps", "libraryfolders.vdf")
        libs.append(steam)
        try:
            with open(vdf, encoding="utf-8", errors="replace") as f:
                for m in re.finditer(r'"path"\s+"([^"]+)"', f.read()):
                    libs.append(m.group(1).replace("\\\\", "\\"))
        except OSError:
            pass
    return libs


def running_game_dir():
    try:
        out = subprocess.run(
            ["powershell", "-NoProfile", "-Command",
             "Get-Process | Where-Object { $_.ProcessName -match 'PathOfExile' } "
             "| Select-Object -ExpandProperty Path"],
            capture_output=True, text=True, timeout=15,
            creationflags=0x08000000).stdout
        for line in out.splitlines():
            line = line.strip()
            if line and "Exile 2" in line:
                return os.path.dirname(line)
    except Exception:
        pass
    return None


def find_log():
    env = os.environ.get("POE2_LOG")
    if env and os.path.isfile(env):
        return env
    if len(sys.argv) > 1 and os.path.isfile(sys.argv[1]):
        return sys.argv[1]
    found = []
    d = running_game_dir()
    if d:
        found.append(os.path.join(d, "logs", "Client.txt"))
    for lib in steam_libraries():
        found.append(os.path.join(lib, "steamapps", "common", "Path of Exile 2", "logs", "Client.txt"))
    for base in (r"C:\Program Files (x86)", r"C:\Program Files", r"D:\Program Files (x86)", r"D:\Games", r"D:", r"E:"):
        found.append(os.path.join(base, "Grinding Gear Games", "Path of Exile 2", "logs", "Client.txt"))
    found = [p for p in dict.fromkeys(found) if os.path.isfile(p)]
    if not found:
        return None
    return max(found, key=os.path.getmtime)
