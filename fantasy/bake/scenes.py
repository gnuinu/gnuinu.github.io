"""세 장면의 땅과 건물 배치. 물 높이는 늘 z = 0 이다."""
import bpy, math, random
import numpy as np
import kit
from kit import *

def ground(name, rock, green, dry, rocky=(.55, .8), snow=None, extra=None, vein=(.02, .02, .22)):
    """비탈이 급하면 바위, 완만하면 풀"""
    def f(N):
        P = N.pos(); up = N.sep(N.new('NewGeometry', 'Normal'), 2); n1, n2, n3 = N.noise(.012, 8.), N.noise(.12, 8.), N.noise(1.1, 6.)
        g = N.mix(N.range(n1, .38, .64), green, dry); g = N.mix(N.range(n2, .42, .7, 0, .7), g, tuple(v * .5 for v in green));
        strata = N.noise(1., 6., N.scaled(P, vein)); r = N.mix(N.range(strata, .35, .65), rock, tuple(v * .42 for v in rock)); r = N.mix(N.range(n3, .42, .72, 0, .6), r, tuple(v * 1.5 for v in rock)); r = N.mix(N.range(n2, .5, .72, 0, .55), r, (.07, .075, .04))
        s = N.range(N.math('ADD', up, N.math('MULTIPLY', N.math('SUBTRACT', n2, .5), .45)), *rocky); c = N.mix(s, r, g)
        if snow: c = N.mix(N.math('MULTIPLY', N.range(N.math('ADD', N.sep(P, 2), N.math('MULTIPLY', n1, snow[2])), snow[0], snow[1]), N.range(up, .35, .62)), c, (.80, .82, .86))
        if extra: c = extra(N, c, P, s)
        h = N.math('ADD', N.math('MULTIPLY', n3, .7), N.math('MULTIPLY', strata, .8)); return c, N.diffuse(c, .95, N.bump(h, .8, .8), .15)
    material(name, f)

def bulb(p, power, r=.12, c=(1, .56, .22)):
    L = bpy.data.lights.new('bulb', 'POINT'); L.energy = power; L.color = c; L.shadow_soft_size = r; o = bpy.data.objects.new('bulb', L); o.location = p; bpy.context.scene.collection.objects.link(o); return o

def sea(name, x0, x1, y0, y1, z=0): m = Mesh(); m.add([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [(0, 0), (1, 0), (1, 1), (0, 1)], [(0, 1, 2, 3)], 'water'); return m.object(name)

def ring(m, pts, H, h, r=5.2, th=15, roof=2.1, skip=(), lift=0):
    """성벽 둘레와 모서리 탑"""
    n = len(pts); zs = [float(H(np.array(p[0]), np.array(p[1]))) + lift for p in pts]
    for i, p in enumerate(pts):
        if i not in skip: q = pts[(i + 1) % n]; wall(m, p, q, (zs[i], zs[(i + 1) % n]), h, base=16)
        tower(m, p[0], p[1], zs[i] - 3, th + kit.R.uniform(0, 5), r * kit.R.uniform(.9, 1.12), roof if i % 3 else None, wins=.5, down=18)

# ── 양귀비 언덕 ───────────────────────────────────────────
def poppy(shape):
    kit.R = random.Random(11); C = (-88., 570.); top = 92.; G = 1.22; high = 96.
    river = lambda y: 78 + 74 * np.sin((y - 120) / 235.) + .16 * (y - 300) - 30 * smooth(900, 2200, y)
    def H(x, y):
        x, y = np.asarray(x, float), np.asarray(y, float); n = fbm(x / 90, y / 90, 6, 3) - .5
        z = 5 + 11 * (fbm(x / 230, y / 230, 5, 9) - .42) * smooth(180, 420, y) + n * 6
        d = np.hypot(x - C[0], (y - C[1]) * 1.05); a = np.arctan2(y - C[1], x - C[0]); edge = d + 40 * (fbm(np.cos(a) * 2.2 + 4, np.sin(a) * 2.2 + 4, 4, 21) - .5) + 46 * (ridged(x / 62, y / 62, 6, 5) - .5) + 14 * (ridged(x / 17, y / 17, 4, 8) - .5)
        z = z + 17 * smooth(230, 135, edge) # 마을이 앉은 낮은 언덕
        e2 = d + 34 * (ridged(x / 40, y / 40, 6, 15) - .5) + 16 * (fbm(x / 26, y / 26, 4, 61) - .5); up = .42 * smooth(128, 104, edge) + .58 * smooth(98, 70, e2)
        z = z * (1 - up) + (top + (ridged(x / 26, y / 26, 5, 31) - .5) * 26 * np.clip(1 - up, .1, .6)) * up
        q = y - .16 * x + 26 * (fbm(x / 60, y / 60, 3, 77) - .5); hill = high - .20 * np.clip(q - 4, 0, 16) - .52 * np.clip(q - 20, 0, 500); t = hill + n * 9 * smooth(6, 120, y); z = np.logaddexp(z / 5, np.maximum(t, -50) / 5) * 5
        far = smooth(1300, 3600, y); gap = 1 - .72 * np.exp(-((x - .22 * y) / (.17 * y + 1)) ** 2); z = z + far * gap * (60 + 1150 * ridged(x / 2600, y / 2600, 8, 41) ** 1.5) + smooth(800, 1500, y) * 34 * fbm(x / 420, y / 420, 5, 13)
        w = 15 + y * .012; k = smooth(w * 2.3, w * .8, np.abs(x - river(y) + 14 * (fbm(y / 80, x * 0, 3, 5) - .5))) * smooth(200, 290, y) * smooth(3200, 2200, y); return z * (1 - k) - 3.5 * k
    def road(N, c, P, s): return c
    ground('land', (.235, .20, .165), (.075, .105, .028), (.17, .145, .052), snow=(560, 760, 260)); X, Y = fan(.3, 9000, .72, 1500, 1500, power=2.7); terrain_ = grid('land', X, Y, H(X, Y), 'land'); sea('river', -4000, 4000, 150, 9000)
    # 성
    m = Mesh(); cx, cy = 0., 0.; z = 0.; pts = [(cx + 57 * math.cos(a) * (1.05 + .1 * math.sin(a * 3)), cy + 52 * math.sin(a)) for a in np.linspace(0, TAU, 9, endpoint=False) + .25]; flatH = lambda x, y: np.full(np.shape(x), z); ring(m, pts, flatH, 9.5, 4.6, 15, 2.2)
    m.box((cx, cy, z - 6), (74, 60, 13), .1, 'stone', taper=.96) # 안뜰을 받치는 기단
    zz = z + 6.5; hall(m, cx - 6, cy + 4, zz, 44, 17, 24, .12, 1.7); hall(m, cx + 10, cy - 12, zz, 26, 13, 17, 1.62, 1.6); hall(m, cx - 27, cy - 9, zz, 20, 11, 14, 1.5, 1.6)
    tower(m, cx + 13, cy + 10, zz, 86, 7.4, 3.6, 16, 3); tower(m, cx - 9, cy + 13, zz, 68, 6.2, 3.7, 14, 3); tower(m, cx + 28, cy - 1, zz, 46, 5.4, 3.1, 14, 2); tower(m, cx - 30, cy + 6, zz, 44, 5.6, 3.0, 14, 2)
    for x, y, h, r in ((2, -20, 30, 3.6), (19, -20, 34, 3.4), (-18, -14, 27, 3.8), (-35, -10, 22, 3.6), (34, 12, 26, 4), (-20, 18, 38, 3.4), (3, 0, 50, 2.6)): tower(m, cx + x, cy + y, zz, h, r, 3.2, 12, 1)
    for i in range(7): a = kit.R.uniform(0, TAU); q = kit.R.uniform(38, 47); m.box((cx + q * math.cos(a), cy + q * .85 * math.sin(a), z - 1), (12, 7, 7), a + 1.57, 'stone'); m.gable((cx + q * math.cos(a), cy + q * .85 * math.sin(a), z + 6), 12, 7, 5, a + 1.57, 'slate')
    keep = m.object('keep'); keep.scale = (G,) * 3; keep.location = (*C, top - 1); m = Mesh(); cx, cy = C
    # 마을 성벽: 바위 아래를 두른다
    tw = [(cx + 196 * math.cos(a), cy + 168 * math.sin(a)) for a in np.linspace(-2.95, .55, 11)]; ring(m, tw, H, 7.5, 3.6, 12, 1.9, skip=(10,)); m.object('castle')
    protos = [house(i) for i in range(16)]; objs = [p.object(f'h{i}', False) for i, p in enumerate(protos)]; rng = np.random.default_rng(5); pts, rot, sc, ix = [], [], [], []
    for _ in range(9000):
        a, q = rng.uniform(-3.05, .75), rng.uniform(98, 188); x, y = cx + q * 1.02 * math.cos(a), cy + q * .87 * math.sin(a); h = float(H(x, y)); e = max(abs(float(H(x + 5, y)) - h), abs(float(H(x, y + 5)) - h))
        if e > 3.1 or h < 4 or h > 40 or any((x - u) ** 2 + (y - v) ** 2 < 104 for u, v, _ in pts): continue
        pts.append((x, y, h - .4)); rot.append(a + 1.57 + rng.choice([0, 1.57]) + rng.normal(0, .12)); sc.append(rng.uniform(.85, 1.05)); ix.append(rng.integers(16))
        if len(pts) > 210: break
    print('houses', len(pts)); scatter('town', pts, rot, sc, ix, objs)
    m = Mesh(); x, y = cx + 96, cy - 108; hz = float(H(x, y)); hall(m, x, y, hz, 24, 10, 12, .5, 1.6); tower(m, x - 13, y - 8, hz - 1, 26, 3.4, 3.8, 8, 1) # 마을 성당
    # 강을 건너는 돌다리
    by = 402; bx = float(river(by)); n = 5; span = 13.
    for i in range(n + 1): m.box((bx + (i - n / 2) * span, by, -6), (3.6, 9.5, 12.5), 0, 'rubble')
    for i in range(n):
        x0 = bx + (i - n / 2) * span
        for j in range(8):
            a = math.pi * (j + .5) / 8; xx = x0 + span / 2 - (span / 2 - 1.6) * math.cos(a); zz = 1 + 6 * math.sin(a); m.box((xx, by, zz), (span / 7.4, 7.4, 9.4 - zz), 0, 'stone')
    m.box((bx, by, 8.6), (n * span + 60, 8, 1.1), 0, 'stone'); [m.box((bx, by + s * 3.8, 9.6), (n * span + 60, .5, 1.1), 0, 'trim') for s in (-1, 1)]; tower(m, bx - 48, by, 0, 21, 5, 2, 12, 1, down=8); m.object('bridge')
    # 나무
    trees = [tree(i, k).object(f't{i}', False) for i, k in enumerate(['oak'] * 4 + ['poplar'] * 2 + ['pine'] * 3)]; pts, rot, sc, ix = [], [], [], []; X = rng.uniform(-1, 1, 60000); Y = 120 + 2600 * rng.random(60000) ** 1.7; X = X * Y * .72; Z = H(X, Y); den = fbm(X / 130, Y / 130, 4, 55); e = np.abs(H(X + 4, Y) - Z)
    for x, y, h, q, s in zip(X, Y, Z, den, e):
        d = math.hypot(x - cx, (y - cy) * 1.05); bank = abs(x - float(river(y)))
        if h < 1.5 or s > 5 or h > 300 or d < 196 and (d > 112 or h > 60) or (y < 200 and x > -80) or abs(y - by) < 14 and abs(x - bx) < 60: continue
        if rng.random() > (.75 if q > .56 else .035 if bank > 45 else .25): continue
        k = rng.integers(0, 4) if rng.random() < .6 else rng.integers(4, 6) if rng.random() < .3 else rng.integers(6, 9); pts.append((x, y, h - .5)); sc.append(rng.uniform(11, 19)); rot.append(rng.uniform(0, 6)); ix.append(k)
        if len(pts) > 9000: break
    print('trees', len(pts)); scatter('wood', pts, rot, sc, ix, trees)
    # 꽃밭
    r2 = random.Random(3); tufts = []
    for i in range(10): t = Mesh(); blades(t, r2, 46, .42, .22, 'grass' if i < 7 else 'straw', .0042); tufts.append(t.object(f'g{i}', False))
    fl = [flower(r2, 5, 'poppy', .040, .56, .8, stems=1 + i % 3).object(f'p{i}', False) for i in range(9)] + [flower(r2, 13, 'petal', .034, .5, .12, 'heart2', 1 + i % 3).object(f'd{i}', False) for i in range(6)] + [flower(r2, 9, 'blue', .024, .46, .5, 'blue', 1 + i % 2).object(f'b{i}', False) for i in range(4)]
    def field(n, y1, pw): y = .55 + y1 * rng.random(n) ** pw; return rng.uniform(-1, 1, n) * (y * .82 + .5), y
    x, y = field(110000, 95, 1.9); s = 1 + np.clip(y - 12, 0, 60) * .022; scatter('grass', np.stack([x, y, H(x, y) - .02], 1), rng.uniform(0, 6, len(x)), s * rng.uniform(.6, 1.05, len(x)), rng.integers(0, 10, len(x)), tufts)
    x, y = field(21000, 95, 1.7); den = fbm(x / 5 + 9, y / 7, 3, 91); wh = fbm(x / 6, y / 8 + 40, 3, 17); keep = rng.random(len(x)) < smooth(.34, .6, den) * .95 + .06; x, y, wh = x[keep], y[keep], wh[keep]; u = rng.random(len(x)); k = np.where(u < .64 - .55 * smooth(.5, .62, wh), rng.integers(0, 9, len(x)), np.where(u < .9, rng.integers(9, 15, len(x)), rng.integers(15, 19, len(x)))); s = 1 + np.clip(y - 9, 0, 80) * .02
    scatter('flowers', np.stack([x, y, H(x, y) - .02], 1), rng.uniform(0, 6, len(x)), s * rng.uniform(.75, 1.2, len(x)), k, fl)
    eye = (0, 0, float(H(0., .6)) + 1.3); return {'eye': eye, 'wide': (-.56, .56, -.33, .30), 'tall': (-.35, .13, -.54, .42), 'low': (15.5, 6.5), 'high': (-125, 42)}



# ── 달빛 항구 ─────────────────────────────────────────────
def ship(L, seed, sails=True):
    """돛배. 뱃머리가 +x, 물에 잠기는 선이 z = 0"""
    r, m = random.Random(seed), Mesh(); n, k = 15, 9; v = []
    for i in range(n):
        t = i / (n - 1); u = t * 2 - 1; w = .135 * L * (1 - max(0, u) ** 2.6) ** .7 * (1 - .32 * max(0, -u) ** 3) + .003 * L; deck = .085 * L + .055 * L * max(0, u) ** 2 + .085 * L * max(0, -u) ** 1.7; keel = -.05 * L + .10 * L * max(0, u) ** 5
        for j in range(k): a = j / (k - 1); s = 1 - a if False else a; y = (a * 2 - 1); zz = keel + (deck - keel) * abs(y) ** 1.7; ww = w * math.copysign(abs(y) ** .55, y); v.append((u * L / 2 + .05 * L * max(0, u) * abs(y), ww, zz))
    m.add(v, [(p[0], p[2]) for p in v], [(i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1) for i in range(n - 1) for j in range(k - 1)] + [tuple(range(k))[::-1]], 'hull', True)
    m.add([p for i in range(n) for p in (v[i * k], v[i * k + k - 1])], [(p, q) for p in range(n) for q in (0, 1)], [(i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1) for i in range(n - 1)], 'wood')
    m.box((-L * .4, 0, .1 * L), (L * .17, L * .17, L * .075), 0, 'hull'); [m.window((-L * .486, L * o, L * .118), (-1, 0), L * .03, L * .035, 'lamp1', 'wood', False) for o in (-.05, 0, .05)]
    for q, h in ((.22, .72), (-.06, .86), (-.33, .6)):
        x = q * L; H = h * L; m.lathe(x, 0, 0, [(.011 * L, 0), (.008 * L, H * .6), (.003 * L, H)], 7, 'wood'); m.lathe(x, 0, H * .62, [(.012 * L, 0), (.02 * L, .012 * L), (.02 * L, .03 * L)], 8, 'wood')
        for f, w in ((.42, .42), (.7, .31), (.88, .2)):
            zz = H * f; W = w * L * h * 1.15; m.box((x + .01 * L, 0, zz), (.007 * L, W, .007 * L), 0, 'wood'); drop = H * (.25 if f < .5 else .23 if f < .8 else .13)
            if sails: # 바람을 품은 돛
                g = 7; pts = [(x + .012 * L + .05 * L * math.sin(math.pi * i / (g - 1)) * (1 - .35 * abs(j / (g - 1) * 2 - 1)), W * .48 * (j / (g - 1) * 2 - 1) * (1 + .1 * i / (g - 1)), zz - drop * i / (g - 1)) for i in range(g) for j in range(g)]; m.add(pts, [(p[1], p[2]) for p in pts], [(i * g + j, i * g + j + 1, (i + 1) * g + j + 1, (i + 1) * g + j) for i in range(g - 1) for j in range(g - 1)], 'sail', True)
            else: m.lathe(x, 0, 0, [], 3, 'sail') if False else m.box((x + .01 * L, 0, zz - .012 * L), (.02 * L, W * .95, .016 * L), 0, 'sail')
        for s in (-1, 1): # 밧줄
            for o in (-.05, .05): rope(m, (x + o * L, s * .125 * L, .09 * L), (x, 0, H * .8), .0011 * L)
    rope(m, (.48 * L, 0, .14 * L), (.72 * L, 0, .24 * L), .007 * L, 'wood'); rope(m, (.72 * L, 0, .24 * L), (.22 * L, 0, .7 * L), .001 * L); rope(m, (.22 * L, 0, .7 * L), (-.06 * L, 0, .82 * L), .001 * L); rope(m, (-.06 * L, 0, .82 * L), (-.33 * L, 0, .57 * L), .001 * L)
    m.box((-L * .47, 0, L * .2), (.02 * L, .02 * L, .035 * L), 0, 'fire'); return m

def rope(m, a, b, r, mat='iron'):
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); o = d.orthogonal() * r; q = d.cross(o); v = [tuple(p + e) for p in (a, b) for e in (o, q, -o, -q)]; m.add(v, [(0, 0)] * 8, [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)], mat)

def lantern(m, p, h=3.4, arm=None, k=1., power=60, mat='iron'):
    """가로등. arm 이 있으면 벽에 달린 등"""
    x, y, z = p
    if arm is None: m.lathe(x, y, z, [(.16 * k, 0), (.16 * k, .3), (.055 * k, .5), (.045 * k, h)], 7, mat)
    else: rope(m, (x, y, z + h + .7 * k), (x + arm[0], y + arm[1], z + h + .75 * k), .03 * k); x, y = x + arm[0], y + arm[1]
    m.lathe(x, y, z + h, [(.09 * k, 0), (.17 * k, .06 * k), (.2 * k, .5 * k)], 6, 'fire', smooth=False); m.lathe(x, y, z + h + .5 * k, [(.28 * k, 0), (.2 * k, .1 * k), (.05 * k, .26 * k), (.02, .4 * k)], 6, mat, smooth=False); m.lathe(x, y, z + h - .06 * k, [(.01, -.04), (.13 * k, 0), (.13 * k, .07 * k)], 6, mat)
    for i in range(6): a = TAU * i / 6; m.box((x + .19 * k * math.cos(a), y + .19 * k * math.sin(a), z + h), (.02 * k, .02 * k, .5 * k), a, mat)
    if power: bulb((x, y, z + h + .25 * k), power, .3 * k)

def place(o, x, y, z, rot=0, k=1.): q = bpy.data.objects.new(o.name + '+', o.data); q.location = (x, y, z); q.rotation_euler = (0, 0, rot); q.scale = (k,) * 3; bpy.context.scene.collection.objects.link(q); return q

def harbor(shape):
    kit.GLOW = 1.5
    kit.R = random.Random(23); rng = np.random.default_rng(8); r = random.Random(4); EYE = 60.
    material('hull', flat((.095, .055, .032), .7, .3)); material('sail', flat((.62, .56, .46), .9, .1, 0, .35)); material('roofdark', tiles((.07, .075, .095), (.12, .12, .14)))
    sx = lambda y: 10 * np.sin(np.asarray(y, float) / 88.) + 1.5; sz = lambda y: 50.5 - 46.5 * np.clip((np.asarray(y, float) - 8) / 226., 0, 1) ** .96
    coast = lambda x: 246 - .0011 * np.asarray(x, float) ** 2 * (np.asarray(x) > 0) + 330 * smooth(-46, -84, x) * smooth(-420, -150, x) * 1. + 190 * smooth(100, 150, x)
    def H(x, y):
        x, y = np.asarray(x, float), np.asarray(y, float); n = fbm(x / 60, y / 60, 6, 3) - .5; rg = ridged(x / 44, y / 44, 6, 9)
        side = np.abs(x - sx(np.minimum(y, 240))); z = sz(y) + 13 * smooth(10, 130, side) + n * 8 * smooth(6, 50, side)
        head = smooth(-34, -96, x); hz = 10 + 36 * smooth(-60, -190, x) * smooth(520, 330, y) + 12 * smooth(330, 470, y) + (rg - .4) * 13; z = np.maximum(z, 0) * (1 - head) + np.maximum(hz, z * smooth(330, 200, y)) * head
        rt = smooth(92, 140, x); z = z * (1 - rt) + np.maximum(z, 14 + 40 * smooth(100, 150, x) + (rg - .4) * 18) * rt
        c = coast(x) + 26 * (fbm(x / 34, y / 34, 5, 71) - .5) * np.maximum(head, rt); k = smooth(c + 1.2 + 15 * np.maximum(head, rt), c, y); return z * k - 14 * (1 - k)
    ground('cliff', (.17, .155, .135), (.05, .07, .025), (.10, .09, .04), rocky=(.6, .85)); X, Y = fan(1., 900, .8, 1000, 1100, power=1.9); X = X * 1.; grid('hill', X, Y, H(X, Y), 'cliff'); sea('sea', -30000, 30000, 200, 50000)
    m = Mesh()
    # 계단 골목: 다섯 단마다 넓은 참
    y = 6.
    while y < 238: d = .62; m.box((float(sx(y)), y + d / 2, float(sz(y)) - 3), (7., d * 1.04, 3.02 + .05), float((sx(y + 1) - sx(y)) * -1), 'cobble' if int(y / 9) % 2 else 'rubble'); y += d
    # 부두와 방파제
    for i in range(22): x = -40 + i * 6.6; m.box((x, float(coast(x)) - 5, -8), (6.7, 17, 11.6), 0, 'stone', top='cobble')
    mole = [(112, 262), (118, 318), (104, 368), (72, 402), (38, 418)]
    for a, b in zip(mole, mole[1:]):
        a, b = np.array(a, float), np.array(b, float); d = b - a; n = max(1, int(np.linalg.norm(d) / 7)); q = math.atan2(d[1], d[0])
        for i in range(n + 1): p = a + d * i / n; m.box((p[0], p[1], -8), (np.linalg.norm(d) / n + 1.5, 9, 11.2), q, 'stone', top='cobble', taper=.92); m.box((p[0] + 3.4 * math.sin(q) * -1, p[1] + 3.4 * math.cos(q), 3), (np.linalg.norm(d) / n + .8, 1.1, 1.9), q, 'rubble'); lantern(m, (p[0], p[1], 3.2), 3.4, None, 1.5, 220) if i % 3 == 0 else None
    tower(m, 36, 420, 2, 13, 3.6, 1.6, 14, 1, wins=.9);
    for x, w in ((-18, 26), (12, 30), (44, 22), (70, 24)): # 잔교
        y0 = 250
        for i in range(int(w / 3)):
            m.box((x, y0 + i * 3, 1.9), (3.4, 3.05, .35), 0, 'wood'); [m.box((x + s * 1.6, y0 + i * 3, -5), (.35, .35, 7.8), 0, 'wood') for s in (-1, 1)]
        lantern(m, (x + 1.3, y0 + w - 3, 2.2), 3, None, 1.4, 160, 'wood')
    # 등대
    lx, ly = -100., 476.; lz = float(H(lx, ly)) - 1; m.lathe(lx, ly, lz - 6, [(11, 0), (10, 8), (9.6, 8), (9.6, 9.4), (9, 9.4), (9, 8.6), (.1, 8.6)], 20, 'stone', smooth=False); m.lathe(lx, ly, lz + 2, [(6.2, 0), (5.4, 3), (4.4, 16), (3.8, 31), (3.7, 32), (5.4, 33.6), (5.4, 34.8), (5.1, 34.8), (5.1, 34), (.1, 34)], 24, 'pale'); m.lathe(lx, ly, lz + 36, [(2.5, 0), (2.5, .8), (2.4, .8), (2.4, 4.6)], 12, 'fire'); [m.box((lx + 2.6 * math.cos(a), ly + 2.6 * math.sin(a), lz + 36), (.22, .22, 4.8), a, 'iron') for a in np.linspace(0, TAU, 9)[:-1]]; m.lathe(lx, ly, lz + 40.6, [(3.4, 0), (3.1, .4), (1.8, 2.2), (.3, 3.4), (.1, 6)], 14, 'slate')
    for i in range(5): a = -1.9 + i * .5; m.window((lx + (5.1 - i * .25) * math.cos(a), ly + (5.1 - i * .25) * math.sin(a), lz + 7 + i * 5), (math.cos(a), math.sin(a)), .9, 1.8, 'lamp1')
    bulb((lx, ly, lz + 38), 30000, 1.5); m.box((lx - 14, ly - 5, lz - 2), (12, 7, 7), .3, 'plaster'); m.gable((lx - 14, ly - 5, lz + 5), 12, 7, 4.5, .3, 'slate', .4, 'plaster'); [m.window((lx - 18 + i * 3.6, ly - 9.4 + i * 1.1, lz + 1.6), (.29, -.95), 1.1, 1.5, 'lamp1', 'wood', False) for i in range(3)]
    # 언덕 위 작은 성, 마을 성당
    kx, ky = 150., 322.; kz = float(H(kx, ky)) - 1; pts = [(kx + 24 * math.cos(a), ky + 20 * math.sin(a)) for a in np.linspace(0, TAU, 6)[:-1] + .4]; ring(m, pts, lambda x, y: np.full(np.shape(x), kz), 8, 3.8, 13, 2.2); hall(m, kx, ky, kz + 1, 22, 11, 14, .5, 1.6); tower(m, kx + 7, ky + 7, kz, 44, 5, 3.2, 14, 2); tower(m, kx - 9, ky + 3, kz, 30, 4, 3, 12, 1)
    chx, chy = 47., 150.; cz = float(H(chx, chy)); hall(m, chx, chy, cz, 30, 12, 13, 1.45, 1.7, slate='roofdark', wins=1); tower(m, chx - 3, chy - 17, cz - 1, 31, 4, 3.6, 8, 2, wins=.8, slate='roofdark'); m.object('port')
    # 집
    protos = [house(100 + i).object(f'h{i}', False) for i in range(18)]; pts = []
    def put(x, y, rot, k=None, gap=8.4, low=.4):
        h = min(float(H(x + a, y + b)) for a, b in ((0, 0), (3, 3), (-3, -3), (3, -3), (-3, 3)))
        if h < 1 or any((x - u) ** 2 + (y - v) ** 2 < gap * gap for u, v, *_ in pts) or math.hypot(x - chx, y - chy) < 20 or math.hypot(x - kx, y - ky) < 34 or math.hypot(x - lx, y - ly) < 30: return
        if h + 13 > EYE - 7 - .1 * y and y < 60 and abs(x) < y * .5 + 10: h = EYE - 20 - .1 * y
        pts.append((x, y, h - low, rot, rng.uniform(.88, 1.06)))
    y = 21.
    while y < 236:
        for s in (-1, 1): e = rng.random() < .4; put(float(sx(y)) + s * ((9.6 if e else 7.4) + rng.uniform(0, .7)), y + rng.uniform(-1, 1), (0 if e else 1.57) - float(sx(y + 1) - sx(y)), gap=7.7)
        y += 8.3
    for _ in range(16000):
        x, y = rng.uniform(-230, 190), rng.uniform(16, 360); s = abs(x - float(sx(y)))
        if s < 15 or abs(x) > .75 * y + 16: continue
        e = abs(float(H(x + 5, y)) - float(H(x - 5, y))) + abs(float(H(x, y + 5)) - float(H(x, y - 5)))
        if e > 7 or (x < -70 and y > 300 and rng.random() < .97) or (x > 130 and rng.random() < .9): continue
        put(x, y, rng.choice([0, 1.57]) + rng.normal(0, .1), gap=rng.uniform(8.8, 10.5))
        if len(pts) > 460: break
    print('houses', len(pts)); P = np.array(pts); scatter('town', P[:, :3], P[:, 3], P[:, 4], rng.integers(0, 18, len(P)), protos)
    # 등불, 배
    m = Mesh(); y = 14.; i = 0
    while y < 240: s = 1 if i % 2 else -1; x = float(sx(y)) + s * 3.3; lantern(m, (x, y, float(sz(y))), 3.0, None, 1.15, 130); y += 9; i += 1
    for _ in range(46):
        q = P[rng.integers(len(P))]; x, y = q[0] + rng.uniform(-6, 6), q[1] - 6
        if min((x - u) ** 2 + (y - v) ** 2 for u, v in P[:, :2]) > 18: lantern(m, (x, y, float(H(x, y))), 3, None, 1.1, 90)
    for i in range(9): x = -34 + i * 15; lantern(m, (x, float(coast(x)) + 1.5, 3.6), 3.4, None, 1.3, 150)
    m.object('lights'); fleet = [ship(34, 1, False).object('s0', False), ship(30, 2, True).object('s1', False), ship(20, 3, False).object('s2', False)]
    for k, x, y, a, z in ((0, -10, 292, 1.25, 1), (1, 52, 336, 2.5, 1), (2, 22, 282, 1.6, 1), (2, 57, 286, 1.45, .9), (0, 88, 296, 1.8, .85), (2, -30, 318, .4, .8), (1, 2, 560, 2.8, 1.15), (1, 170, 980, .3, 1.2), (2, 25, 372, .9, .9)): place(fleet[k], x, y, 0, a, z)
    trees = [tree(i, k, 2400).object(f't{i}', False) for i, k in enumerate(['oak'] * 2 + ['poplar'] * 3 + ['pine'] * 2)]; T = []
    for _ in range(6000):
        x, y = rng.uniform(-240, 260), rng.uniform(26, 520); h = float(H(x, y))
        if h < 3 or abs(x) > .75 * y + 8 or abs(x - float(sx(min(y, 238)))) < 8 or math.hypot(x - lx, y - ly) < 16 or math.hypot(x - kx, y - ky) < 27 or math.hypot(x - chx, y - chy) < 17 or min((P[:, 0] - x) ** 2 + (P[:, 1] - y) ** 2) < 26: continue
        T.append((x, y, h - .3, rng.uniform(0, 6), rng.uniform(5, 10), rng.integers(7)))
        if len(T) > 420: break
    T = np.array(T); scatter('wood', T[:, :3], T[:, 3], T[:, 4], T[:, 5], trees)
    # 앞쪽 전망대 난간: 담쟁이와 등불. 세로 화면에서는 골목이 끝까지 보이도록 뺀다
    if shape == 'wide':
        m = Mesh(); z = EYE - 2.56; m.box((0, 3.4, z - 3), (14, .55, 3.55), 0, 'stone'); m.box((0, 3.4, z + 1.12), (14, .62, .17), 0, 'stone'); m.box((0, 3.4, z + .5), (14, .66, .14), 0, 'trim')
        for i in range(38): m.lathe(-6.9 + i * .37, 3.4, z + .62, [(.085, 0), (.06, .05), (.1, .17), (.05, .33), (.08, .44), (.085, .5)], 12, 'trim')
        for x in (-2.35, 2.35, 6.4): m.box((x, 3.4, z), (.62, .72, 1.42), 0, 'stone'); m.box((x, 3.4, z + 1.42), (.78, .8, .14), 0, 'stone')
        lantern(m, (-.80, 3.36, z + 1.29), .05, None, .46, 7); m.object('rail'); iv = [];
        for i in range(3): t = Mesh(); g = np.random.default_rng(i); n = 150; c = g.normal(size=(n, 3)) * (.13, .06, .10); u = g.normal(size=(n, 3)); u /= np.linalg.norm(u, axis=1)[:, None]; v = np.cross(u, g.normal(size=(n, 3))); v /= np.linalg.norm(v, axis=1)[:, None]; S_ = g.uniform(.011, .021, (n, 1)); t.add(np.stack([c - u * S_, c + v * S_ * .8, c + u * S_ * 1.2, c - v * S_ * .8], 1).reshape(-1, 3), np.zeros((n * 4, 2)), [(j * 4, j * 4 + 1, j * 4 + 2, j * 4 + 3) for j in range(n)], 'leaf'); iv.append(t.object(f'i{i}', False))
        q = [(x + rng.normal(0, .16), 3.4 - .30 + rng.normal(0, .08), z + 1.31 - abs(rng.normal(0, .3))) for x in rng.choice([1.55, 1.85, 2.2], 150)]; scatter('ivy', q, rng.uniform(0, 6, 150), rng.uniform(.7, 1.2, 150), rng.integers(0, 3, 150), iv)
    return {'eye': (0, 0, EYE), 'wide': (-.56, .56, -.40, .23), 'tall': (-.25, .23, -.55, .41), 'low': (8, 8.5), 'high': (-120, 48), 'beam': (lx, ly, lz + 38.4)}

# ── 구름 위의 성 ──────────────────────────────────────────
def skycastle(shape):
    kit.R = random.Random(5); rng = np.random.default_rng(12); C = (46., 430.); top = 46.
    PK = [(46, 430, 66, 46, 1), (-74, 214, 30, 13, 2), (-250, 760, 60, 58, 3), (330, 900, 80, 84, 4), (-30, 1150, 60, 40, 5), (150, 1500, 90, 120, 6), (-520, 1500, 150, 210, 7), (640, 1900, 210, 260, 8), (-175, 1900, 120, 90, 9), (260, 330, 34, 6, 10)]
    def H(x, y):
        x, y = np.asarray(x, float), np.asarray(y, float); z = np.full(np.broadcast(x, y).shape, -90.);
        for px, py, r, h, s in PK:
            d = np.hypot(x - px, y - py) / r; a = np.arctan2(y - py, x - px); e = d + .34 * (fbm(np.cos(a) * 1.9 + s, np.sin(a) * 1.9 + s, 4, s) - .5) + .75 * (ridged(x / r * .9 + s, y / r * .9, 6, s) - .5) * smooth(.3, 1.1, d); e3 = e + .5 * (ridged(x / 25, y / 25, 5, 4) - .5) + .22 * (ridged(x / 9, y / 9, 4, 14) - .5); u = .52 * smooth(2.1, 1.3, e + .35 * (ridged(x / 34, y / 34, 5, 24) - .5)) + .2 * smooth(1.42, 1.22, e3) + .28 * smooth(1.14, .86, e3); lim = h if s in (1, 2) else h * (1.05 - .5 * d + .9 * (ridged(x / r * 1.4, y / r * 1.4, 6, s + 40) - .5)); z = np.maximum(z, -90 + (lim + 90) * u + (ridged(x / 21, y / 21, 5, 3) - .5) * 12 * np.clip(1.3 - u, .08, .5) * (u > .01))
        # 앞쪽 오른편 벼랑
        e = np.hypot(x - 15.6, (y - 12) * .8) + 9 * (fbm(x / 9, y / 9, 5, 6) - .5) + 5 * (ridged(x / 6, y / 6, 5, 2) - .5); return np.maximum(z, -90 + (118.5 + 2.2 * (fbm(x / 5, y / 5, 5, 8) - .5) - .10 * np.abs(x - 11)) * smooth(17., 11.6, e))
    ground('peak', (.30, .27, .245), (.07, .095, .03), (.14, .125, .05), rocky=(.62, .86), snow=(150, 260, 120), vein=(.10, .10, .035)); X, Y = fan(.5, 2400, .72, 1300, 1500, power=2.); grid('peaks', X, Y, H(X, Y), 'peak')
    st, sl = 'pale', 'slate'; m = Mesh(); z = 0.; ring(m, [(47 * math.cos(a) * (1 + .1 * math.sin(2 * a)), 40 * math.sin(a)) for a in np.linspace(0, TAU, 8)[:-1] + .5], lambda x, y: np.full(np.shape(x), 0.), 8, 4.4, 14, 2.4)
    m.box((3, 2, -8), (60, 44, 14), .05, st, taper=.97); q = 6.; hall(m, 2, 6, q, 40, 15, 22, .05, 1.8, st, sl); hall(m, -14, -7, q, 22, 12, 15, 1.6, 1.7, st, sl); hall(m, 19, -6, q, 22, 12, 17, 1.5, 1.7, st, sl)
    tower(m, 4, 14, q, 74, 8, 2.9, 18, 2, st); tower(m, -18, 9, q, 52, 6, 3.0, 16, 2, st); tower(m, 24, 10, q, 58, 5.6, 3.1, 16, 2, st)
    for x, y, h, r in ((2, -15, 33, 4.4), (-27, -4, 27, 4.4), (31, -8, 30, 4.2), (-9, -16, 22, 3), (12, -17, 24, 3), (36, 8, 22, 3.8), (-32, 12, 24, 3.8)): tower(m, x, y, q, h, r, 3.0, 14, 1, st)
    keep = m.object('keep'); keep.scale = (1.12,) * 3; keep.location = (*C, top - 1); m = Mesh()
    # 구름을 건너는 다리: 왼쪽 봉우리의 문루에서 성문까지
    a, b = np.array([-70., 222.]), np.array([4., 398.]); d = b - a; L = np.linalg.norm(d); rot = math.atan2(d[1], d[0]); n = 11; k = L / n; zz = lambda t: 16 + (top - 18) * t
    for i in range(n + 1):
        p = a + d * i / n; m.box((p[0], p[1], -90), (3.4, 7.2, zz(i / n) + 90), rot, 'pale', taper=.8)
        if i < n:
            for j in range(10):
                u = (j + .5) / 10; p = a + d * (i + u) / n; c = zz((i + u) / n); h = 1.6 + (k * .5) * (1 - math.sqrt(max(0, 1 - (2 * u - 1) ** 2))); m.box((p[0], p[1], c - h), (k / 9.4, 5.8, h), rot, 'pale'); nrm = np.array([-d[1], d[0]]) / L
                for s in (-1, 1): m.box((p[0] + nrm[0] * 2.9 * s, p[1] + nrm[1] * 2.9 * s, c - .3), (k / 9.4, .5, 1.5), rot, 'trim')
            if i % 2: p = a + d * i / n; lantern(m, (p[0] + nrm[0] * 2.9, p[1] + nrm[1] * 2.9, zz(i / n) + 1.1), 2.6, None, 1.6, 300)
    tower(m, -74, 208, 10, 24, 5, 2.5, 14, 1, 'pale', down=14); tower(m, -63, 203, 10, 19, 4.2, 2.5, 14, 1, 'pale', down=14); hall(m, -82, 220, 11, 15, 8, 9, .3, 1.7, 'pale')
    for px, py, h, r, s in ((-250, 760, 40, 7, 58), (-30, 1150, 46, 8, 40), (330, 900, 34, 7, 84)): g = float(H(px, py)); tower(m, px, py, g - 3, h, r, 2.8, 12, 1, 'pale', wins=.8); tower(m, px + r * 1.8, py + 3, g - 6, h * .6, r * .7, 2.8, 12, 1, 'pale', wins=.8)
    m.object('span')
    # 앞쪽 벼랑의 등불
    m = Mesh()
    lantern(m, (6.1, 15.4, float(H(6.1, 15.4)) - .1), 2.3, None, 1.05, 40); m.object('post')
    trees = [tree(i, 'pine', 3800).object(f't{i}', False) for i in range(5)]; big = [tree(20 + i, 'pine', 60000, .42).object(f'n{i}', False) for i in range(3)]; near = [(11.6, 20.5, 8.6), (13.6, 23.5, 11.5), (10.6, 25.5, 6.4), (9.2, 15., 3.1)]; [place(big[i % 3], x, y, float(H(x, y)) - .25, i * 1.7, s) for i, (x, y, s) in enumerate(near)]; T = []
    for _ in range(30000):
        px, py, r, h, s = PK[rng.integers(len(PK))]; x, y = px + rng.normal(0, r * .75), py + rng.normal(0, r * .75); g = float(H(x, y))
        if g < -6 or g > 170 or abs(float(H(x + 3, y)) - g) + abs(float(H(x, y + 3)) - g) > 5.5 or (s == 1 and math.hypot(x - px, y - py) < 58) or (s == 2 and math.hypot(x + 74, y - 212) < 17): continue
        T.append((x, y, g - .5, rng.uniform(0, 6), rng.uniform(8, 15), rng.integers(5)))
        if len(T) > 520: break
    print('trees', len(T)); T = np.array(T); scatter('wood', T[:, :3], T[:, 3], T[:, 4], T[:, 5], trees); r2 = random.Random(3); tufts = []
    for i in range(8): t = Mesh(); blades(t, r2, 40, .34, .2, 'grass' if i < 4 else 'straw', .004); tufts.append(t.object(f'g{i}', False))
    fl = [flower(r2, 5, 'petal', .022, .3, .5, 'heart2', 2).object(f'f{i}', False) for i in range(4)] + [flower(r2, 7, 'blue', .02, .3, .5, 'blue', 2).object(f'e{i}', False) for i in range(3)]
    x, y = rng.uniform(3, 30, 60000), rng.uniform(2, 34, 60000); g = H(x, y); ok = (g > 24.5) & (np.abs(H(x + .4, y) - g) < .32); x, y, g = x[ok], y[ok], g[ok]; k = len(x); u = rng.random(k) < .10; print('tufts', k)
    scatter('grass', np.stack([x, y, g - .03], 1)[~u], rng.uniform(0, 6, (~u).sum()), rng.uniform(.6, 1.25, (~u).sum()), rng.integers(0, 8, (~u).sum()), tufts); scatter('flowers', np.stack([x, y, g - .03], 1)[u], rng.uniform(0, 6, u.sum()), rng.uniform(.8, 1.4, u.sum()), rng.integers(0, 7, u.sum()), fl)
    return {'eye': (0, 0, 31.), 'wide': (-.56, .56, -.27, .36), 'tall': (-.17, .31, -.46, .50), 'low': (-15, 8), 'high': (-130, 40)}

SCENES = {'poppy': poppy, 'harbor': harbor, 'skycastle': skycastle}
