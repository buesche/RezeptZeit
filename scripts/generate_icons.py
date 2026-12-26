"""Generate crisp PNG icons for the RezeptZeit Chrome extension using only Python stdlib."""

import math
import os
import struct
import zlib


def write_png(path, width, height, pixels):
    """Write RGBA bytes (height rows of width*4 bytes) to a PNG file."""
    def chunk(tag, data):
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    raw = b"".join(b"\x00" + pixels[y * width * 4:(y + 1) * width * 4] for y in range(height))
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


def clamp(v, lo=0.0, hi=1.0):
    return max(lo, min(hi, v))


def blend(dst, src, alpha):
    a = clamp(alpha)
    ia = 1.0 - a
    return (
        src[0] * a + dst[0] * ia,
        src[1] * a + dst[1] * ia,
        src[2] * a + dst[2] * ia,
        clamp(a + dst[3] * ia),
    )


def sd_rounded_box(px, py, bx, by, r):
    qx = abs(px) - bx + r
    qy = abs(py) - by + r
    return math.hypot(max(qx, 0.0), max(qy, 0.0)) + min(max(qx, qy), 0.0) - r


def sd_segment(px, py, ax, ay, bx, by):
    pax, pay = px - ax, py - ay
    bax, bay = bx - ax, by - ay
    h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay + 1e-12))
    return math.hypot(pax - bax * h, pay - bay * h)


def render_icon(size):
    """Render a warm terracotta rounded badge containing a minimalist clock face + crust arc."""
    bg_top = (217, 107, 56)     # Warm terracotta
    bg_bottom = (168, 68, 30)   # Crust brown-orange
    cream = (255, 248, 238)     # Flour cream
    gold = (252, 211, 130)      # Golden crust highlight

    buf = bytearray(size * size * 4)
    aa = 1.5 / size

    for y in range(size):
        ny = (y + 0.5) / size * 2.0 - 1.0
        t = (y + 0.5) / size
        bg_rgb = (
            bg_top[0] * (1 - t) + bg_bottom[0] * t,
            bg_top[1] * (1 - t) + bg_bottom[1] * t,
            bg_top[2] * (1 - t) + bg_bottom[2] * t,
        )
        for x in range(size):
            nx = (x + 0.5) / size * 2.0 - 1.0

            # Outer rounded square
            d_box = sd_rounded_box(nx, ny, 0.92, 0.92, 0.44)
            col = (0.0, 0.0, 0.0, 0.0)
            alpha_box = clamp(0.5 - d_box / aa)
            if alpha_box > 0:
                col = (bg_rgb[0], bg_rgb[1], bg_rgb[2], alpha_box)

            # Clock outer ring
            dist_c = math.hypot(nx, ny)
            ring_r = 0.56
            ring_w = 0.095 if size >= 48 else 0.12
            d_ring = abs(dist_c - ring_r) - ring_w
            alpha_ring = clamp(0.5 - d_ring / aa) * alpha_box
            if alpha_ring > 0:
                col = blend(col, cream, alpha_ring)

            # Subtle golden progress arc (top-right to bottom-right)
            angle = math.atan2(ny, nx)
            if -math.pi * 0.55 <= angle <= math.pi * 0.15:
                d_arc = abs(dist_c - ring_r) - ring_w * 0.55
                alpha_arc = clamp(0.5 - d_arc / aa) * alpha_box * 0.75
                if alpha_arc > 0:
                    col = blend(col, gold, alpha_arc)

            # Clock hands (pointing to ~9:00 and ~12:00 like Sunday 09:00!)
            hand_w = 0.075 if size >= 48 else 0.095
            d_min = sd_segment(nx, ny, 0.0, 0.0, 0.0, -0.34) - hand_w
            d_hr = sd_segment(nx, ny, 0.0, 0.0, -0.26, 0.0) - hand_w
            d_center = dist_c - (hand_w * 1.35)
            d_hands = min(d_min, d_hr, d_center)
            alpha_hands = clamp(0.5 - d_hands / aa) * alpha_box
            if alpha_hands > 0:
                col = blend(col, cream, alpha_hands)

            idx = (y * size + x) * 4
            buf[idx] = int(round(clamp(col[0], 0, 255)))
            buf[idx + 1] = int(round(clamp(col[1], 0, 255)))
            buf[idx + 2] = int(round(clamp(col[2], 0, 255)))
            buf[idx + 3] = int(round(clamp(col[3] * 255.0, 0, 255)))

    return bytes(buf)


def main():
    out_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "icons")
    os.makedirs(out_dir, exist_ok=True)
    for size in (16, 48, 128):
        path = os.path.join(out_dir, f"icon-{size}.png")
        write_png(path, size, size, render_icon(size))
        print(f"Generated {path} ({size}x{size})")


if __name__ == "__main__":
    main()
