# Turn painted planet pictures (a ball on black) into game sprites: cut the ball out exactly, lift its shadow side so the
# whole round shape reads on dark space, then add a halo, and a ring of qi mist / dust / rocks by kind (update 052).
#   python tools/make-planets.py            -> public/img/planet-<kind>.webp, and drafts/map/planets-onmap.png (a mock-up)
# Sources: drafts/map/p-<kind>.png (cheap flux-schnell pictures; see drafts/map/prompt-p-*.txt).
import math, numpy as np, cv2
from PIL import Image

SRC = {'cangwu': 'drafts/map/planet-cangwu2.png', **{k: f'drafts/map/p-{k}.png' for k in ['rich', 'ocean', 'ice', 'fire', 'desert', 'beast', 'dead', 'broken']}}
# halo colour, ring colour, ring kind ('qi' mist, 'dust', 'rocks', None), lift colour for the shadow side
STYLE = {
  'cangwu': ((120, 230, 200), (140, 240, 215), 'qi', (18, 52, 56)),
  'rich':   ((255, 210, 120), (255, 220, 140), 'qi', (60, 45, 15)),
  'ocean':  ((110, 170, 255), None, None, (15, 35, 70)),
  'ice':    ((200, 225, 255), (210, 230, 250), 'dust', (40, 50, 65)),
  'fire':   ((255, 120, 60), None, None, (70, 20, 5)),
  'desert': ((240, 190, 120), (230, 200, 150), 'dust', (70, 50, 25)),
  'beast':  ((110, 210, 120), None, None, (15, 45, 20)),
  'dead':   ((170, 170, 175), (140, 140, 145), 'rocks', (45, 45, 48)),
  'broken': ((255, 150, 90), (150, 160, 175), 'rocks', (30, 35, 45)),
}

def find_ball(img):
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    m = (g > 22).astype(np.uint8)
    n, lab, stats, cent = cv2.connectedComponentsWithStats(m)
    i = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    x, y, w, h = stats[i, :4]
    cx, cy = x + w / 2, y + h / 2
    r = max(w, h) / 2                      # the lit part may be a crescent: the full ball is as wide as its widest side
    # a crescent is cut short on its dark side: centre the circle on the bright edge's far side
    if w < h * 0.92: cx = x + (w - r) if cent[i][0] < cx else x + r
    if h < w * 0.92: cy = y + (h - r) if cent[i][1] < cy else y + r
    return int(cx), int(cy), int(r * 0.98)

def ball_rgba(kind):
    img = cv2.imread(SRC[kind]); cx, cy, r = find_ball(img)
    pad = cv2.copyMakeBorder(img, r, r, r, r, cv2.BORDER_CONSTANT, value=0)
    b = cv2.cvtColor(pad[cy:cy + 2 * r, cx:cx + 2 * r], cv2.COLOR_BGR2RGB).astype(np.float32)
    yy, xx = np.mgrid[-r:r, -r:r]; d = np.sqrt(xx ** 2 + yy ** 2) / r
    inside = d < 1
    lum = b.mean(2, keepdims=True)
    lift = np.array(STYLE[kind][3], np.float32)
    b = b + (np.clip(80 - lum, 0, 80) / 80) * lift * 1.4 * inside[..., None]
    # a soft terminator: shade toward the lower right so it still reads as a sphere
    shade = np.clip((xx + yy) / (2 * r) * 0.35, 0, 0.35)[..., None]; b = b * (1 - shade)
    alpha = np.clip((1.0 - d) * r / 2.5, 0, 1)
    return np.dstack([np.clip(b, 0, 255), alpha * 255]).astype(np.uint8)

def sprite(kind, size, seed=1, tilt=-0.22):
    rng = np.random.default_rng(seed)
    halo_c, ring_c, ring, _ = STYLE[kind]
    S = int(size * 2.6); c = S / 2; canvas = np.zeros((S, S, 4), np.float32)
    def add(img):
        a = img[..., 3:4] / 255; ca = canvas[..., 3:4] / 255; na = a + ca * (1 - a)
        canvas[..., :3] = np.where(na > 0, (img[..., :3] * a + canvas[..., :3] * ca * (1 - a)) / np.maximum(na, 1e-6), 0); canvas[..., 3:4] = na * 255
    def solid(col, alpha): return np.dstack([np.full((S, S), col[0]), np.full((S, S), col[1]), np.full((S, S), col[2]), alpha * 255])
    Y, X = np.mgrid[0:S, 0:S]; R = np.sqrt((X - c) ** 2 + (Y - c) ** 2) / (size / 2)
    add(solid(halo_c, np.clip(1 - (R - 1) / 0.6, 0, 1) ** 2 * (R > 0.9) * 0.45))
    rx, ry = size * 1.0, size * 0.21
    def ring_layer(front):
        L = np.zeros((S, S), np.float32); n = 6000 if ring != 'rocks' else 1500
        t = rng.uniform(0, math.pi, n) + (0 if front else math.pi)
        sp = rng.normal(0, 1, n); px = c + np.cos(t) * rx * (1 + sp * 0.05); py = c + np.sin(t) * ry * (1 + sp * 0.18) + np.cos(t) * rx * tilt * 0.25
        ok = (px >= 0) & (px < S) & (py >= 0) & (py < S); np.add.at(L, (py[ok].astype(int), px[ok].astype(int)), 1)
        haze = cv2.GaussianBlur(L, (0, 0), size * 0.03) * 6; line = cv2.GaussianBlur(L, (0, 0), size * 0.004) * 1.2
        k = {'qi': (0.28, 0.42), 'dust': (0.18, 0.30), 'rocks': (0.08, 0.15)}[ring]
        glow = np.clip(haze, 0, 1) * k[0] + np.clip(line, 0, 1) * k[1]
        if not front: glow *= 0.6
        img = solid(ring_c, glow)
        nrocks = {'qi': 5, 'dust': 3, 'rocks': 16}[ring]
        for _ in range(nrocks):
            tt = rng.uniform(0.2, math.pi - 0.2) + (0 if front else math.pi)
            ax, ay = c + math.cos(tt) * rx * rng.uniform(0.9, 1.1), c + math.sin(tt) * ry * rng.uniform(0.8, 1.2) + math.cos(tt) * rx * tilt * 0.25
            s = rng.uniform(size * 0.006, size * (0.03 if ring == 'rocks' else 0.016))
            cv2.circle(img, (int(ax), int(ay)), max(1, int(s)), (62, 66, 72, 240), -1, cv2.LINE_AA)
            cv2.circle(img, (int(ax - s * 0.35), int(ay - s * 0.35)), max(1, int(s * 0.4)), (190, 200, 205, 180), -1, cv2.LINE_AA)
        return img
    if ring: add(ring_layer(False))
    b = cv2.resize(ball_rgba(kind), (size, size), interpolation=cv2.INTER_AREA).astype(np.float32)
    o = int(c - size / 2); big = np.zeros((S, S, 4), np.float32); big[o:o + size, o:o + size] = b; add(big)
    if ring: add(ring_layer(True))
    return Image.fromarray(np.clip(canvas, 0, 255).astype(np.uint8), 'RGBA')

if __name__ == '__main__':
    for k in STYLE: sprite(k, 240).save(f'public/img/planet-{k}.webp', 'WEBP', quality=90)
    bg = Image.open('drafts/map/stars-bg.png').convert('RGBA'); W, H = bg.size
    # sizes follow the World Bible plan (update 052): giant Alliance seat ... tiny forge world; Cangwu medium
    layout = [('rich', 78, 30, 96), ('dead', 86, 74, 72), ('beast', 54, 52, 66), ('ocean', 34, 20, 58), ('cangwu', 17, 76, 48),
              ('desert', 28, 50, 40), ('broken', 67, 75, 32), ('ice', 61, 14, 30), ('fire', 46, 86, 24)]
    for i, (k, x, y, s) in enumerate(layout):
        sp = sprite(k, s, seed=i + 3); bg.alpha_composite(sp, (int(x / 100 * W - sp.width / 2), int(y / 100 * H - sp.height / 2)))
    bg.convert('RGB').save('drafts/map/planets-onmap.png'); print('ok')
