"""Higher-quality render of the OneSixteenth wood boards.

Stage 1 rebuilds the exact large-scale figure of the approved boards (same seeds,
same random sequence as gen_wood.py, at 1080 x 2064).
Stage 2 upsamples that structure to the target scale, redraws the ring lines at
full resolution, and layers native-resolution detail on top: fibers, vessel pores,
ray flecks and a soft shimmer.

Usage: python3 gen_wood2.py OUT_DIR SCALE [species ...]     (SCALE = px per css px, e.g. 6)
"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
import gen_wood as g1

sstep, bump = g1.sstep, g1.bump

# native-resolution detail per species
FINE = {
    'ebony':       dict(fiber=.050, pore=.12, pore_pct=5.0, early=False, fleck=0.0,  shimmer=.012, line=.05),
    'purpleheart': dict(fiber=.052, pore=.15, pore_pct=7.0, early=False, fleck=0.0,  shimmer=.016, line=.06),
    'maple':       dict(fiber=.022, pore=.035, pore_pct=3.0, early=False, fleck=.05, shimmer=.008, line=.07),
    'cherry':      dict(fiber=.042, pore=.11, pore_pct=7.0, early=True,  fleck=.03,  shimmer=.016, line=.10),
}
OLD_PORE_KEEP = 0.45       # the soft low-res pores stay, but quieter


def make_lut(rng, n=4096, smooth=2.0):
    lut = ndi.gaussian_filter1d(rng.random(n).astype(np.float32), smooth, mode='wrap')
    return (lut - lut.min()) / (lut.max() - lut.min())


def eval_lut(lut, q):
    n = len(lut)
    return np.interp(np.mod(q, n).ravel(), np.arange(n), lut).reshape(q.shape).astype(np.float32)


def structure(seed, vc, uc, k, z0, spacing, warp_amp, pore_density, vary=.35, curl_amp=0.0,
              fleck_amp=0.0, streak=None, **_):
    """Same random sequence as gen_wood.board(), returning the fields instead of a picture."""
    rng = np.random.default_rng(seed)
    xx, yy = g1.xx, g1.yy
    warp = (g1.fbm(rng, [(520, 760), (230, 420), (95, 260)], [1, .5, .22]) - .5) * 2 * warp_amp
    micro = (g1.vnoise(rng, 46, 170) - .5) * 7 + (g1.vnoise(rng, 16, 90) - .5) * 2.4
    drift = (g1.vnoise(rng, 900, 1200) - .5) * 50
    zz = np.abs(z0 + k * (xx - uc) + drift)
    dv = np.abs(yy - vc + warp + micro)
    a = 1.5
    R = (dv ** a + zz ** a) ** (1 / a)
    F = {}
    F['p'] = g1.ring_phase(rng, R, spacing, vary) + (g1.fbm(rng, [(340, 900), (120, 500)], [1, .4]) - .5) * 0.9
    F['fade'] = 0.45 + 1.0 * g1.vnoise(rng, 240, 650)
    F['n1'] = g1.vnoise(rng, 300, 700)
    F['n2'] = g1.vnoise(rng, 180, 500)
    fiber = g1.fbm(rng, [(2.4, 190), (4.2, 360), (7.5, 560), (1.5, 90)], [1, .9, .7, .45])
    F['fiber'] = np.sign(fiber - .5) * np.abs(fiber - .5) ** 0.8 * 1.5
    F['lut_bands'] = make_lut(rng)
    F['broad'] = g1.fbm(rng, [(420, 1000), (160, 700)], [1, .5])
    F['pores'] = g1.dashes(rng, pore_density, 1.1, 9.0)
    if curl_amp:
        F['c1'] = g1.vnoise(rng, 260, 300); F['c2'] = g1.vnoise(rng, 200, 500); F['c3'] = g1.vnoise(rng, 300, 400)
    if fleck_amp:
        F['fleck'] = g1.dashes(rng, 0.0009, 1.3, 3.2)
    if streak is not None:
        F['lut_streak'] = make_lut(rng, smooth=1.4)
        F['sn'] = g1.vnoise(rng, 200, 800)
    return F


def render(name, S, fine=True):
    spec = g1.SPECIES[name]
    F = structure(**spec)
    z = S / 3.0
    up = (lambda a: a) if z == 1 else (lambda a: ndi.zoom(a, z, order=3, mode='nearest'))
    p = up(F['p'])
    H, W = p.shape
    s = p - np.floor(p)
    late = bump(s, .86, spec['wl'], spec['wr']) * up(F['fade'])
    s2 = p * 2.7 + up(F['n1']) * 2
    s2 -= np.floor(s2)
    sub = bump(s2, .5, .22, .12) * (np.clip(up(F['n2']), 0, 1) ** 1.5)
    bands = eval_lut(F['lut_bands'], p * 9.0 / spec['band_scale'])
    keep = OLD_PORE_KEEP if fine else 1.0
    line = bump(s, .93, .045, .012) * np.clip(up(F['fade']), 0, 1.3) if fine else 0.0   # thin crisp latewood line
    t = (spec['base'] + spec['ring_amp'] * (0.30 - late) - spec['ring_amp'] * spec.get('sub_amp', .3) * sub
         + spec['fiber_amp'] * up(F['fiber']) + spec['band_amp'] * (bands - .5) * 2
         + 0.07 * (up(F['broad']) - .5) * 2 - spec['pore_amp'] * keep * up(F['pores']))
    del late, sub, bands
    if spec.get('curl_amp'):
        x3 = (np.arange(W, dtype=np.float32) / z)[None, :]
        curl = np.sin((x3 + (up(F['c1']) - .5) * 190) * 2 * np.pi / spec.get('curl_len', 120) + (up(F['c2']) - .5) * 2.4)
        t += spec['curl_amp'] * curl * (0.35 + 0.65 * up(F['c3']))
    if spec.get('fleck_amp'):
        t -= spec['fleck_amp'] * (keep if fine else 1.0) * up(F['fleck'])

    rng2 = np.random.default_rng(spec['seed'] + 1000)
    if fine:
        fn = FINE[name]
        c = float(S)                                  # px per css px

        def blur_x(a, sig):                           # gaussian-like blur along the grain, cost independent of sig
            w = max(1, int(round(np.sqrt(4 * sig * sig + 1))))
            for _ in range(3):
                a = ndi.uniform_filter1d(a, w, axis=1, mode='wrap')
            return a

        def streaks(sy, sx):
            a = rng2.standard_normal((H, W)).astype(np.float32)
            if sy >= 0.35:
                a = ndi.gaussian_filter1d(a, sy, axis=0, mode='wrap')
            a = blur_x(a, sx)
            a -= a.mean()
            a /= a.std()
            return a

        fib = 0.50 * streaks(0.30 * c, 10 * c)
        fib += 0.35 * streaks(0.60 * c, 24 * c)
        fib += 0.30 * streaks(0.16 * c, 3.5 * c)
        t += fn['fiber'] * fib
        t -= fn['line'] * line
        del fib
        pw = streaks(0.20 * c, 2.2 * c)               # vessel pores: short dark dashes
        thr = np.percentile(pw[::4, ::4], 100 - fn['pore_pct'])
        pm = sstep(thr, thr + 0.7, pw)
        if fn['early']:                               # semi-ring-porous: pores crowd the start of each ring
            pm *= 0.3 + 0.7 * (1 - sstep(0.15, 0.6, s))
        t -= fn['pore'] * pm
        del pw, pm
        if fn['fleck']:
            fw = streaks(0.28 * c, 0.9 * c)           # ray flecks: tiny ticks
            thr = np.percentile(fw[::4, ::4], 97.5)
            t -= fn['fleck'] * sstep(thr, thr + 0.6, fw)
            del fw
        t += fn['shimmer'] * (up(g1.vnoise(rng2, 520, 150)) - .5) * 2      # soft bands across the grain

    rgb = g1.palette(t, spec['stops']).astype(np.float32)
    del t
    if spec.get('streak') is not None:
        m = sstep(spec.get('streak_lo', .62), .9, eval_lut(F['lut_streak'], p * 9.0 / 1.7)) * (0.35 + 0.65 * up(F['sn']))
        m = (spec['streak_amt'] * m)[..., None]
        rgb = rgb * (1 - m) + np.array(spec['streak'], np.float32) * m
    if fine:
        hue = (up(g1.vnoise(rng2, 300, 800)) - .5)[..., None]             # slow warm/cool drift
        rgb *= 1 + 0.06 * hue * np.array([1.0, 0.1, -0.8], np.float32)
    rgb += rng2.normal(0, 0.8, rgb.shape).astype(np.float32)
    return Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))


if __name__ == '__main__':
    out, S = sys.argv[1], float(sys.argv[2])
    for name in (sys.argv[3:] or list(g1.SPECIES)):
        im = render(name, S)
        im.save('%s/%s@%gx.png' % (out, name, S), compress_level=3)
        print(name, im.size, flush=True)
