"""Draw the program icon (dark frame, gold ring, red gem) into assets/icon.ico.

Stdlib only: a tiny supersampled rasteriser, PNG frames packed into an ICO.
Run: python tools/make_icon.py
"""
import math
import os
import struct
import zlib

SIZES = (16, 24, 32, 48, 64, 128, 256)
SS = 4  # supersampling per axis


def shade(u, v):
    """Colour at unit coords (0..1). Returns (r, g, b, a) floats 0..255."""
    x, y = u - 0.5, v - 0.5
    # rounded square mask
    r = 0.44
    qx, qy = abs(x) - (0.5 - 0.12 - 0.0) + 0.0, abs(y) - (0.5 - 0.12)
    d = math.hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - 0.12 + 0.0
    if d > 0:
        return (0, 0, 0, 0)
    base = 14 + 14 * (1 - math.hypot(x, y) * 1.6)
    col = (base, base * 0.95, base * 0.9, 255)
    dist = math.hypot(x, y)
    # gold ring
    if 0.30 <= dist <= 0.39:
        t = (dist - 0.30) / 0.09
        k = 0.75 + 0.25 * math.cos(t * math.pi) - 0.15 * (y + 0.4)
        col = (200 * k + 20, 160 * k + 10, 80 * k, 255)
    elif 0.385 < dist <= 0.42:
        col = (60, 45, 25, 255)  # outer dark edge
    # red gem (diamond)
    gd = abs(x) / 0.2 + abs(y) / 0.26
    if gd <= 1:
        k = 1 - gd * 0.55 + (-x - y) * 0.9
        k = max(0.25, min(1.2, k))
        col = (200 * k, 28 * k, 32 * k, 255)
    elif gd <= 1.12:
        col = (90, 20, 20, 255)
    return col


def render(n):
    rows = []
    for py in range(n):
        row = bytearray([0])
        for px in range(n):
            acc = [0.0, 0.0, 0.0, 0.0]
            for sy in range(SS):
                for sx in range(SS):
                    r, g, b, a = shade((px + (sx + .5) / SS) / n, (py + (sy + .5) / SS) / n)
                    acc[0] += r * a; acc[1] += g * a; acc[2] += b * a; acc[3] += a
            tot = SS * SS
            a = acc[3]
            if a == 0:
                row += bytes(4)
            else:
                row += bytes(min(255, int(acc[i] / a)) for i in range(3)) + bytes([int(a / tot)])
        rows.append(bytes(row))
    return rows


def png(n):
    def chunk(t, d):
        c = struct.pack(">I", len(d)) + t + d
        return c + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    raw = b"".join(render(n))
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", n, n, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def main():
    out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets")
    os.makedirs(out, exist_ok=True)
    frames = [(n, png(n)) for n in SIZES]
    head = struct.pack("<HHH", 0, 1, len(frames))
    off = 6 + 16 * len(frames)
    entries, data = b"", b""
    for n, p in frames:
        entries += struct.pack("<BBBBHHII", n % 256, n % 256, 0, 0, 1, 32, len(p), off + len(data))
        data += p
    with open(os.path.join(out, "icon.ico"), "wb") as f:
        f.write(head + entries + data)
    with open(os.path.join(out, "icon.png"), "wb") as f:
        f.write(frames[-1][1])
    print("wrote assets/icon.ico, assets/icon.png")


if __name__ == "__main__":
    main()
