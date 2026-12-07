"""Procedural wood boards for the OneSixteenth keypad mockup.
One board per species, sized to the whole keypad, grain running left-right.
Usage: python3 gen_wood.py OUT_DIR [species ...]
"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi

W, H = 1080, 2064          # 3x of the 360 x 688 css keypad area
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

def vnoise(rng, cy, cx):
    gh = int(np.ceil(H / cy)) + 4; gw = int(np.ceil(W / cx)) + 4
    g = rng.random((gh, gw)).astype(np.float32)
    z = ndi.zoom(g, (cy, cx), order=3, mode='reflect')
    oy = int(rng.integers(0, max(1, z.shape[0] - H))); ox = int(rng.integers(0, max(1, z.shape[1] - W)))
    return np.clip(z[oy:oy + H, ox:ox + W], 0, 1)

def fbm(rng, cells, weights):
    out = np.zeros((H, W), np.float32); tot = 0
    for (cy, cx), w in zip(cells, weights):
        out += w * vnoise(rng, cy, cx); tot += w
    return out / tot

def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def lut1d(rng, q, n=4096, smooth=2.0):
    lut = ndi.gaussian_filter1d(rng.random(n).astype(np.float32), smooth, mode='wrap')
    lut = (lut - lut.min()) / (lut.max() - lut.min())
    return np.interp(np.mod(q, n).ravel(), np.arange(n), lut).reshape(q.shape).astype(np.float32)

def ring_phase(rng, R, spacing, vary):
    """Ring number as a function of radius, with ring widths that vary ring to ring."""
    n = int(R.max() / (spacing * 0.4)) + 8
    w = ndi.gaussian_filter1d(rng.random(n).astype(np.float32), 1.2, mode='reflect')
    w = (w - w.min()) / (w.max() - w.min())
    w = spacing * (1 - vary + 2 * vary * w)
    edges = np.concatenate([[0], np.cumsum(w)])
    return np.interp(R.ravel(), edges, np.arange(len(edges))).reshape(R.shape).astype(np.float32)

def bump(s, c, wl, wr):
    """Asymmetric soft line at phase c of each ring (wl = lead-in width, wr = trailing width)."""
    d = s - c
    d = np.where(d > 0.5, d - 1, np.where(d < -0.5, d + 1, d))
    return np.exp(-np.where(d < 0, (d / wl) ** 2, (d / wr) ** 2))

def dashes(rng, density, sig_y, sig_x):
    pts = (rng.random((H, W)) < density).astype(np.float32)
    d = ndi.gaussian_filter(pts, (sig_y, sig_x))
    return np.clip(d / (np.percentile(d, 99.9) + 1e-9), 0, 1)

def palette(t, stops):
    t = np.clip(t, 0, 1); xs = [s[0] for s in stops]
    return np.stack([np.interp(t, xs, [s[1][c] for s in stops]) for c in range(3)], -1)

def board(seed, vc, uc, k, z0, spacing, warp_amp, stops, base, ring_amp, wl, wr,
          fiber_amp, band_amp, band_scale, pore_amp, pore_density, vary=.35, sub_amp=.3,
          streak=None, streak_amt=0.0, streak_lo=.62, curl_amp=0.0, curl_len=120, fleck_amp=0.0):
    rng = np.random.default_rng(seed)
    warp = (fbm(rng, [(520, 760), (230, 420), (95, 260)], [1, .5, .22]) - .5) * 2 * warp_amp
    micro = (vnoise(rng, 46, 170) - .5) * 7 + (vnoise(rng, 16, 90) - .5) * 2.4
    drift = (vnoise(rng, 900, 1200) - .5) * 50
    zz = np.abs(z0 + k * (xx - uc) + drift)
    dv = np.abs(yy - vc + warp + micro)
    a = 1.5                                   # < 2 gives the pointed cathedral tips of a flat-sawn board
    R = (dv ** a + zz ** a) ** (1 / a)
    p = ring_phase(rng, R, spacing, vary) + (fbm(rng, [(340, 900), (120, 500)], [1, .4]) - .5) * 0.9
    s = p - np.floor(p)
    fade = 0.45 + 1.0 * vnoise(rng, 240, 650)
    late = bump(s, .86, wl, wr) * fade
    s2 = p * 2.7 + vnoise(rng, 300, 700) * 2; s2 = s2 - np.floor(s2)
    sub = bump(s2, .5, .22, .12) * (vnoise(rng, 180, 500) ** 1.5)
    fiber = fbm(rng, [(2.4, 190), (4.2, 360), (7.5, 560), (1.5, 90)], [1, .9, .7, .45])
    fiber = np.sign(fiber - .5) * np.abs(fiber - .5) ** 0.8 * 1.5
    bands = lut1d(rng, p * 9.0 / band_scale)
    broad = fbm(rng, [(420, 1000), (160, 700)], [1, .5])
    pores = dashes(rng, pore_density, 1.1, 9.0)
    t = (base + ring_amp * (0.30 - late) - ring_amp * sub_amp * sub + fiber_amp * fiber
         + band_amp * (bands - .5) * 2 + 0.07 * (broad - .5) * 2 - pore_amp * pores)
    if curl_amp:
        curl = np.sin((xx + (vnoise(rng, 260, 300) - .5) * 190) * 2 * np.pi / curl_len + (vnoise(rng, 200, 500) - .5) * 2.4)
        t += curl_amp * curl * (0.35 + 0.65 * vnoise(rng, 300, 400))
    if fleck_amp:
        t -= fleck_amp * dashes(rng, 0.0009, 1.3, 3.2)
    rgb = palette(t, stops)
    if streak is not None:
        m = sstep(streak_lo, .9, lut1d(rng, p * 9.0 / 1.7, smooth=1.4)) * (0.35 + 0.65 * vnoise(rng, 200, 800))
        rgb = rgb * (1 - streak_amt * m[..., None]) + np.array(streak, np.float32) * (streak_amt * m[..., None])
    rgb += rng.normal(0, 1.0, rgb.shape)
    return Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))

SPECIES = {
 # ebony: cathedral centred on the gap between the 4-5-6 and 1-2-3 rows, tips pointing right
 'ebony': dict(seed=11, vc=1500, uc=-420, k=0.10, z0=30, spacing=34, warp_amp=20, vary=.4,
    stops=[(0, (15, 11, 9)), (.35, (29, 22, 18)), (.6, (45, 35, 28)), (.82, (67, 52, 41)), (1, (98, 76, 56))],
    base=.47, ring_amp=.20, wl=.20, wr=.05, fiber_amp=.12, band_amp=.17, band_scale=2.6,
    pore_amp=.14, pore_density=.0016, streak=(122, 92, 62), streak_amt=.50, streak_lo=.58),
 # purpleheart: cathedral in the operator column, tips pointing left
 'purpleheart': dict(seed=23, vc=1430, uc=1230, k=-0.12, z0=22, spacing=38, warp_amp=18, vary=.38,
    stops=[(0, (68, 23, 53)), (.3, (106, 39, 83)), (.55, (138, 57, 107)), (.8, (164, 81, 129)), (1, (190, 112, 152))],
    base=.55, ring_amp=.13, wl=.24, wr=.06, fiber_amp=.085, band_amp=.13, band_scale=3.0,
    pore_amp=.20, pore_density=.0022, streak=(156, 86, 118), streak_amt=.20),
 'maple': dict(seed=37, vc=470, uc=260, k=0.11, z0=26, spacing=40, warp_amp=14, vary=.3,
    stops=[(0, (186, 152, 106)), (.4, (220, 193, 148)), (.7, (236, 214, 175)), (1, (247, 232, 200))],
    base=.71, ring_amp=.14, wl=.10, wr=.035, fiber_amp=.04, band_amp=.05, band_scale=3.0, sub_amp=.15,
    pore_amp=.03, pore_density=.0008, curl_amp=.03, curl_len=126, fleck_amp=.10),
 # cherry: cathedral on the gap between the = row and the FT / IN row
 'cherry': dict(seed=41, vc=1876, uc=120, k=0.11, z0=22, spacing=42, warp_amp=20, vary=.42,
    stops=[(0, (90, 40, 22)), (.3, (128, 64, 36)), (.55, (160, 88, 50)), (.8, (186, 114, 70)), (1, (210, 142, 96))],
    base=.55, ring_amp=.15, wl=.26, wr=.07, fiber_amp=.07, band_amp=.14, band_scale=3.4,
    pore_amp=.16, pore_density=.0013, streak=(98, 44, 24), streak_amt=.22, streak_lo=.7),
}

if __name__ == '__main__':
    out = sys.argv[1]; names = sys.argv[2:] or list(SPECIES)
    for name in names:
        im = board(**SPECIES[name])
        im.save(f'{out}/{name}.webp', quality=86, method=6)
        im.save(f'{out}/_{name}.png')
    sheet = Image.new('RGB', (4 * 360 + 5 * 12, 688 + 24), (20, 20, 20))
    for i, name in enumerate(SPECIES):
        im = Image.open(f'{out}/_{name}.png')
        sheet.paste(im.resize((360, 688), Image.LANCZOS), (12 + i * 372, 12))
    sheet.save(f'{out}/_sheet.png')
    # key-scale look: a 2x2 block of digit-size keys' worth of each board at full resolution
    crops = Image.new('RGB', (4 * 400 + 5 * 8, 300 + 16), (20, 20, 20))
    boxes = {'ebony': (0, 1320), 'purpleheart': (680, 1300), 'maple': (560, 380), 'cherry': (300, 1700)}
    for i, name in enumerate(SPECIES):
        x, y = boxes[name]
        crops.paste(Image.open(f'{out}/_{name}.png').crop((x, y, x + 400, y + 300)), (8 + i * 408, 8))
    crops.save(f'{out}/_crops.png')
