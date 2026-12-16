# Ink pieces for the screen (update 055, direction A: ink brush on dark). Painted by numbers, not by a model: rough brush
# edges, a dry-brush stroke, an ensō circle, a worn seal, splatter. All are white on transparent, so the CSS
# can use them as masks and colour them with any ink (gold, blood, jade). Free, local, reproducible (fixed seeds).
#   python tools/make-ink.py      -> public/img/ui-*.png
import math, numpy as np
from PIL import Image, ImageFilter

OUT = 'public/img/'
rng = np.random.default_rng(55)

def noise(h, w, cell, sx=1.0, sy=1.0, octaves=4, seed=0):
    """Smooth value noise in 0..1 (fractal), optionally stretched along x or y (brush hairs run along the stroke)."""
    r = np.random.default_rng(seed)
    acc = np.zeros((h, w)); amp, tot = 1.0, 0.0
    for o in range(octaves):
        cw = max(2, int(w / (cell * sx) * 2 ** o) + 2); ch = max(2, int(h / (cell * sy) * 2 ** o) + 2)
        g = Image.fromarray((r.random((ch, cw)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
        acc += amp * np.asarray(g, dtype=float) / 255; tot += amp; amp *= 0.5
    a = acc / tot
    return (a - a.min()) / (a.max() - a.min() + 1e-9)

def save(name, alpha, blur=0.0):
    a = np.clip(alpha, 0, 1)
    img = Image.fromarray((a * 255).astype(np.uint8), 'L')
    if blur: img = img.filter(ImageFilter.GaussianBlur(blur))
    rgba = Image.merge('RGBA', [Image.new('L', img.size, 255)] * 3 + [img])
    rgba.save(OUT + name, optimize=True); print(name, img.size)

def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)

# 1. a box with brushed edges (a 9-slice mask: the middle is solid, the 56px rim is torn by dry brush)
def edge(S=320, rim=56):
    y, x = np.mgrid[0:S, 0:S].astype(float)
    dx = np.minimum(x, S - 1 - x); dy = np.minimum(y, S - 1 - y)
    nh = noise(S, S, 60, sx=6, seed=1); nv = noise(S, S, 60, sy=6, seed=2)       # hairs along the edge
    fine_h = noise(S, S, 6, sx=8, octaves=2, seed=3); fine_v = noise(S, S, 6, sy=8, octaves=2, seed=4)
    big_h = noise(S, S, 140, sx=3, octaves=2, seed=5); big_v = noise(S, S, 140, sy=3, octaves=2, seed=6)   # bites out of the edge
    eh = dy - (6 + 22 * nh + 12 * fine_h + 16 * big_h ** 2); ev = dx - (6 + 22 * nv + 12 * fine_v + 16 * big_v ** 2)
    e = np.minimum(eh, ev)
    a = smooth(-2, 6, e)
    # dry brush: streaks that break near the rim
    streak = np.where(eh < ev, fine_h, fine_v)
    a *= np.where(e < 22, smooth(0.3, 0.6, streak + e / 40), 1)
    return a
save('ui-edge.png', edge())

# 2. a dry-brush stroke (dividers, under titles): thick, then thinning, hairs breaking at the end
def stroke(W=1400, H=64, seed=7, taper=True):
    y, x = np.mgrid[0:H, 0:W].astype(float)
    u = x / W
    prof = (0.55 + 0.45 * np.sin(np.pi * np.clip(u * 1.05, 0, 1)) ** 0.6) if taper else np.ones_like(u)
    wob = (noise(1, W, 160, octaves=3, seed=seed)[0] - 0.5) * H * 0.22
    half = H * 0.36 * prof
    d = np.abs(y - (H / 2 + wob[None, :])) - half
    hairs = noise(H, W, 3, sx=40, octaves=2, seed=seed + 1)
    a = smooth(1.5, -1.5, d)
    dry = smooth(0.2 + 0.55 * u ** 2, 0.5 + 0.5 * u ** 2, hairs)   # drier toward the end
    a *= np.where(u < 0.06, smooth(0, 0.06, u) * 1.0, 1) * (0.35 + 0.65 * dry)
    a *= 1 - smooth(0.93, 1.0, u) * (1 - hairs)                    # the brush leaves the paper
    return a
save('ui-stroke.png', stroke())

# 3. a short dab of wash behind a choice: dense at the left, rough-edged, fading out to the right
def dab(W=900, H=120):
    y, x = np.mgrid[0:H, 0:W].astype(float); u = x / W
    n = noise(H, W, 40, sx=5, seed=11); fine = noise(H, W, 4, sx=12, octaves=2, seed=12)
    d = np.abs(y - H / 2) - H * (0.40 + 0.08 * (n - 0.5))
    a = smooth(3, -3, d) * (1 - smooth(0.15, 1.0, u + 0.25 * (n - 0.5)))
    a *= 0.55 + 0.45 * fine
    a *= smooth(0.0, 0.03, u + 0.02 * n)
    return a
save('ui-dab.png', dab(), blur=0.6)

# 4. an ensō: one brush circle, heavy where it starts, dry where it ends, not quite closed (portraits, the time button)
def enso(S=360):
    y, x = np.mgrid[0:S, 0:S].astype(float); c = S / 2
    r = np.hypot(x - c, y - c); th = (np.arctan2(y - c, x - c) + np.pi * 0.62) % (2 * np.pi) / (2 * np.pi)  # 0..1 along the stroke
    width = S * (0.075 * (1 - th) ** 0.7 + 0.012)
    R = S * 0.40 + S * 0.012 * np.sin(th * 9)
    polar = noise(240, 1800, 3, sx=60, octaves=2, seed=21)        # hairs run along the circle, not across it
    ri = np.clip((r / (S * 0.75) * 239).astype(int), 0, 239); ti = np.clip((th * 1799).astype(int), 0, 1799)
    hairs = polar[ri, ti]
    a = smooth(1.5, -1.5, np.abs(r - R) - width / 2) * (th < 0.93)
    a *= 0.3 + 0.7 * smooth(0.25 + 0.5 * th, 0.55 + 0.4 * th, hairs)
    return a
save('ui-enso.png', enso())

# 5. a seal: a worn square of red paste (the colour comes from the CSS; the character is set on top)
def seal(S=160):
    y, x = np.mgrid[0:S, 0:S].astype(float)
    n = noise(S, S, 20, seed=31); f = noise(S, S, 14, octaves=3, seed=32)
    d = np.maximum(np.abs(x - S / 2), np.abs(y - S / 2)) - S * (0.42 + 0.03 * (n - 0.5))
    a = smooth(2, -2, d)
    a *= smooth(0.12, 0.24, f)                    # the paper shows through where the paste was thin
    return a
save('ui-seal.png', seal())

# 6. splatter: a blot and the drops thrown off it (danger, death)
def splat(S=520):
    y, x = np.mgrid[0:S, 0:S].astype(float); c = S / 2
    r = np.hypot(x - c, y - c); ang = np.arctan2(y - c, x - c)
    rim = S * 0.16 * (1 + 0.35 * noise(1, 720, 30, seed=41)[0][((ang + np.pi) / (2 * np.pi) * 719).astype(int)])
    a = smooth(2, -2, r - rim)
    for _ in range(70):
        t = rng.random() * 2 * np.pi; dist = S * (0.18 + rng.random() ** 1.6 * 0.30); rr = S * (0.004 + rng.random() ** 3 * 0.03)
        px, py = c + math.cos(t) * dist, c + math.sin(t) * dist
        a = np.maximum(a, smooth(1.2, -1.2, np.hypot(x - px, y - py) - rr))
        if rng.random() < 0.35:   # a streak toward the drop
            for k in range(1, 8):
                q = k / 8; qx, qy = c + math.cos(t) * dist * (0.55 + 0.45 * q), c + math.sin(t) * dist * (0.55 + 0.45 * q)
                a = np.maximum(a, smooth(1, -1, np.hypot(x - qx, y - qy) - rr * 0.5 * q))
    return a * (0.75 + 0.25 * noise(S, S, 8, seed=42))
save('ui-splat.png', splat())
