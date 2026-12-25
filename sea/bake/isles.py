"""바다의 섬과 배를 짓는다. 단위는 미터, z 가 위, 물 높이는 0. 섬의 한가운데가 원점이고 카메라는 -y 쪽에서 본다."""
import bpy, math, random
import numpy as np
import kit
from kit import *
from scenes import bulb, rope, lantern, place

EYE = (17., -92., 7.4)   # 섬에서 본 카메라 자리 (화면의 눈높이 7.4m, 섬은 왼쪽으로 17m, 앞으로 92m)

# ── 재질 ──────────────────────────────────────────────────
# MASK: 빨강 = 철 따라 물드는 잎, 초록 = 쓰지 않음, 파랑 = 스스로 빛나는 곳. UP: 눈이 쌓이는 윗면
def mat(name, build, mask=(0, 0, 0), up=None):
    m = kit.material(name, build, mask); t = m.node_tree; N = kit.Nodes(t); n = t.nodes.new('ShaderNodeOutputAOV'); n.aov_name = 'UP'
    v = N.range(N.sep(N.new('NewGeometry', 'Normal'), 2), .35, .85) if up is None else up; N.put(n.inputs['Color'], N.new('CombineXYZ', X=v, Y=v, Z=v)); return m

def land(sand, green, dry, rock):
    def f(N):
        P = N.pos(); z = N.sep(P, 2); up = N.sep(N.new('NewGeometry', 'Normal'), 2); n1, n2, n3 = N.noise(.16, 6.), N.noise(.9, 7.), N.noise(5., 6.)
        g = N.mix(N.range(n1, .36, .66), green, dry); g = N.mix(N.range(n2, .45, .7, 0, .6), g, tuple(v * .55 for v in green))
        lay = N.noise(1., 6., N.scaled(P, (.35, .35, 2.4))); r = N.mix(N.range(lay, .32, .68), rock, tuple(v * .45 for v in rock)); r = N.mix(N.range(n3, .45, .72, 0, .6), r, tuple(min(1, v * 1.5) for v in rock)); r = N.mix(N.range(n2, .55, .75, 0, .6), r, (.10, .095, .045))
        s = N.mix(N.range(n2, .35, .7), sand, tuple(v * .8 for v in sand)); s = N.mix(N.range(n3, .55, .75, 0, .45), s, tuple(v * .55 for v in sand))
        top = N.range(N.math('ADD', z, N.math('MULTIPLY', N.math('SUBTRACT', n2, .5), 1.6)), 1.15, 1.9); flatish = N.range(N.math('ADD', up, N.math('MULTIPLY', N.math('SUBTRACT', n2, .5), .4)), .66, .84)
        soft = N.mix(top, s, g); c = N.mix(flatish, r, soft); c = N.mix(N.range(z, .10, .62, .62, 0), c, tuple(v * .30 for v in sand)) # 물에 젖은 자리
        h = N.math('ADD', N.math('MULTIPLY', n3, .5), N.math('MULTIPLY', lay, N.math('SUBTRACT', 1., flatish))); return c, N.diffuse(c, .92, N.bump(h, .7, .12), .2)
    return f

def paint(c, worn=.35, rough=.7, line=None):
    """칠한 벽: 빗물 자국과 바랜 자리"""
    def f(N):
        P = N.pos(); a, s = N.noise(.9, 6.), N.noise(1., 5., N.scaled(P, (2.2, 2.2, .22))); k = N.mix(N.range(a, .42, .74, 0, worn), c, tuple(v * .62 for v in c)); k = N.mix(N.range(s, .52, .74, 0, worn), k, (.20, .165, .12)); h = N.noise(7., 4.)
        if line: h = N.math('ADD', h, N.math('MULTIPLY', N.math('PINGPONG', N.sep(P, 2), line), 1.4))
        return k, N.diffuse(k, rough, N.bump(h, .3, .03), .3)
    return f

def twotone(c, low, h):
    top, bot = paint(c, .3, .5), low
    def f(N):
        P = N.pos(); a = N.noise(.9, 6.); k = N.mix(N.range(a, .42, .74, 0, .3), c, tuple(v * .62 for v in c)); s = N.noise(1., 5., N.scaled(P, (2.2, 2.2, .3))); k = N.mix(N.range(s, .52, .74, 0, .3), k, (.20, .165, .12)); z = N.sep(P, 2); k = N.mix(N.range(z, h + .02, h + .05, 1, 0), k, low); k = N.mix(N.range(z, .05, .22, .7, 0), k, (.05, .06, .045)); return k, N.diffuse(k, .5, None, .4)
    return f

def timber(c):
    def f(N):
        P = N.pos(); g = N.noise(1., 6., N.scaled(P, (1.2, 9., 9.))); k = N.mix(N.range(g, .32, .68), c, tuple(v * .42 for v in c)); k = N.mix(N.range(N.noise(.8, 4.), .45, .75, 0, .5), k, (.24, .225, .20)); return k, N.diffuse(k, .88, N.bump(g, .6, .02), .2)
    return f

def materials(pal):
    kit.common(); G = N = None
    mat('land', land(pal['sand'], (.085, .130, .030), (.19, .185, .060), pal['rock'])); 
    def boulder(N):
        P = N.pos(); a, b = N.noise(1.2, 7.), N.noise(6., 6.); c = N.mix(N.range(a, .34, .68), pal['rock'], tuple(v * .42 for v in pal['rock'])); c = N.mix(N.range(b, .5, .74, 0, .6), c, tuple(min(1, v * 1.6) for v in pal['rock'])); c = N.mix(N.range(N.sep(P, 2), .15, .8, .72, 0), c, (.035, .033, .026)); return c, N.diffuse(c, .9, N.bump(N.math('ADD', a, N.math('MULTIPLY', b, .5)), .8, .10), .3)
    mat('boulder', boulder)
    for n, c in (('leaf', (.115, .180, .045)), ('leaf2', (.165, .225, .060))): mat(n, flat(c, .6, .3, .30, .5), (1, 0, 0), .62)
    mat('needle', flat((.040, .078, .036), .7, .25, .28, .25), (0, 0, 0), .62); mat('needle2', flat((.066, .105, .036), .7, .25, .25, .3), (0, 0, 0), .62); mat('frond', flat((.090, .150, .035), .5, .4, .25, .4), (0, 0, 0), .45); mat('husk', flat((.20, .15, .085), .9, .1, .2), (0, 0, 0), .3)
    mat('grass', flat((.110, .165, .040), .6, .25, .32, .45), (0, 0, 0), .55); mat('straw', flat((.32, .27, .12), .7, .2, .25, .4), (0, 0, 0), .55); mat('bush', flat((.060, .095, .030), .65, .25, .3, .3), (0, 0, 0), .62)
    for n, c in (('bloomA', (.78, .74, .66)), ('bloomB', (.70, .30, .36)), ('bloomC', (.75, .52, .10))): mat(n, flat(c, .6, .2, .15, .4), (0, 0, 0), .5)
    def bark(N): g = N.noise(1., 6., N.scaled(N.pos(), (5., 5., .9))); c = N.mix(N.range(g, .34, .66), (.155, .115, .080), (.045, .034, .026)); return c, N.diffuse(c, .95, N.bump(g, .9, .06), .1)
    mat('bark', bark)
    def redbark(N): g = N.noise(1., 6., N.scaled(N.pos(), (4., 4., 1.4))); c = N.mix(N.range(g, .34, .66), (.24, .115, .062), (.060, .040, .030)); return c, N.diffuse(c, .95, N.bump(g, .9, .06), .1)
    mat('redbark', redbark)
    mat('white', paint((.78, .76, .70), .3)); mat('cream', paint((.70, .62, .48), .35)); mat('red', paint(pal['stripe'], .35)); mat('dome', paint(pal['stripe'], .3, .5)); mat('door', paint(pal['door'], .3, .6)); mat('roof', tiles(pal['roof'], tuple(v * .55 for v in pal['roof']), .30, .12)); mat('thatch', timber((.34, .27, .155)))
    mat('plank', timber((.30, .225, .150))); mat('beam', timber((.17, .115, .072))); mat('iron2', flat((.05, .055, .065), .5, .5)); mat('stone2', stone((.46, .43, .37), (.27, .25, .22), brick=(.62, .28), moss=.25)); mat('step', stone((.52, .49, .43), (.36, .34, .30), brick=(1.2, .6), moss=.2))
    mat('marble', paint((.74, .70, .62), .55, .6)); mat('pillar', paint((.36, .075, .045), .25)); mat('dan', paint((.045, .235, .180), .25)); mat('danR', paint((.50, .130, .075), .25)); mat('danY', paint((.62, .42, .13), .2)); mat('giwa', paint((.100, .108, .118), .5, .6)); mat('ridge', paint((.50, .49, .46), .5))
    mat('hull', paint((.74, .72, .66), .3, .5)); mat('hullY', twotone((.74, .72, .66), (.045, .115, .200), .40)); mat('hullT', twotone((.74, .72, .66), (.42, .070, .045), .42)); mat('hullB', paint((.045, .115, .200), .25, .5)); mat('hullR', paint((.42, .070, .045), .3, .5)); mat('sail', flat((.80, .76, .68), .8, .2, 0, .45), up=.12); mat('sailS', flat(pal['stripe'], .8, .2, 0, .45), up=.12); mat('buoy', paint((.62, .085, .045), .3, .5)); mat('rope', flat((.42, .36, .26), .9)); mat('net', flat((.06, .16, .15), .95))
    mat('b1', flat((.56, .105, .060), .7, .2, 0, .5), up=.2); mat('b2', flat((.80, .66, .40), .7, .2, 0, .5), up=.2); mat('b3', flat((.055, .190, .300), .7, .2, 0, .5), up=.2); mat('wicker', timber((.24, .155, .085)))
    mat('skin', lambda N: ((lambda c: (c, N.diffuse(c, .35, N.bump(N.noise(3., 4.), .15, .05), .6)))(N.mix(N.range(N.sep(N.new('NewGeometry', 'Normal'), 2), -.5, .2), (.30, .34, .37), (.052, .075, .100)))), up=0.); mat('glass', flat((.03, .036, .045), .1, .8), up=0.)
    for n, c, p in (('lamp1', (1, .56, .20), 5.), ('lamp2', (1, .64, .30), 3.), ('fire', (1, .50, .16), 40.), ('beacon', (1, .74, .40), 26.), ('redlamp', (1, .16, .07), 20.)): mat(n, glow(c, p), (0, 0, 1), 0.)
    mat('paper', lambda N: ((.80, .52, .24), N.new('AddShader', i0=N.diffuse((.80, .52, .24), .8, None, .1, .5), i1=N.new('Emission', Color=(1, .55, .2), Strength=N.math('MULTIPLY', LAMP(N), 3.)))), (0, 0, .8), .2)
    mat('frost', flat((.80, .82, .86), .9))

# ── 나무 ──────────────────────────────────────────────────
def tube(m, pts, rad, seg, mt):
    """점을 따라 굽는 줄기"""
    P = [Vector(p) for p in pts]; o = None; v, uv = [], []; n = len(P)
    for i, p in enumerate(P):
        d = (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]).normalized(); o = d.orthogonal().normalized() if o is None else (o - d * o.dot(d)).normalized(); q = d.cross(o)
        v += [tuple(p + (o * math.cos(k * TAU / seg) + q * math.sin(k * TAU / seg)) * rad[i]) for k in range(seg)]; uv += [(k / seg, i) for k in range(seg)]
    m.add(v, uv, [(i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k) for i in range(n - 1) for k in range(seg)], mt, True)

def leaves(m, g, c, size, mats, flat_=1., thin=1.):
    n = len(c); u = g.normal(size=(n, 3)) * (1, 1, flat_); u /= np.linalg.norm(u, axis=1)[:, None]; v = np.cross(u, g.normal(size=(n, 3))); v /= np.linalg.norm(v, axis=1)[:, None]; S = (size * g.uniform(.6, 1.3, n))[:, None]
    pts = np.stack([c - u * S, c + v * S * .62 * thin, c + u * S, c - v * S * .62 * thin], 1); w = g.random(n) < .32
    for k, mt in enumerate(mats): q = pts[w if k else ~w].reshape(-1, 3); m.add(q, np.zeros((len(q), 2)), [(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 3) for i in range(len(q) // 4)], mt)

def tree2(seed, kind='broad', H=8., n=26000):
    """가지가 갈라지며 자라고, 잔가지 끝마다 잎이 무리 지어 달리는 나무. 밑동이 원점"""
    r, g, m, tips = random.Random(seed), np.random.default_rng(seed), Mesh(), []; pine = kind == 'pine'; big = kind == 'great'; mt = 'redbark' if pine else 'bark'; top = 4 if big else 3
    def grow(p, d, rad, L, k):
        q = [p.copy()]; w = [rad]; steps = 5
        for i in range(steps):
            d = (d + Vector((r.gauss(0, .16), r.gauss(0, .16), r.gauss(0, .10) + (.02 if pine and k else .07 if k else .05)))).normalized(); p = p + d * L / steps; q.append(p.copy()); w.append(rad * (1 - .42 * (i + 1) / steps))
            if k >= top - 1: tips.append((tuple(p), L * (.42 if k == top else .30) * (1.25 if big else 1.15)))
            elif k and i > 1 and r.random() < (.75 if big else .55): e = (d + Vector((r.gauss(0, 1), r.gauss(0, 1), r.uniform(-.1, .5))).normalized() * 1.1).normalized(); grow(p.copy(), e, w[-1] * .55, L * .62, k + 1)
        tube(m, q, w, 9 if k < 1 else 6 if k < 2 else 4, mt)
        if k < top:
            kids = (6 if big else 4) if k == 0 else 3 if big and k == 1 else r.choice([2, 3]); a0 = r.uniform(0, TAU)
            for j in range(kids):
                a = a0 + TAU * j / kids + r.gauss(0, .3); up = r.uniform(.05, .30) if pine else r.uniform(.22, .62) if k == 0 and big else r.uniform(.30, .95) if k == 0 else r.uniform(.0, .6); side = Vector((math.cos(a), math.sin(a), up)); e = (d * (.25 if k == 0 else .7) + side * (1. if k == 0 else .75)).normalized(); s = p - d * r.uniform(0, .28) * L if k == 0 else p; grow(s, e, rad * (.50 if big else .5), L * r.uniform(.66, .88) * ((1.62 if k == 0 else 1.) if big else 1.22 if k == 0 else .95), k + 1)
    if pine: # 바닷바람에 휜 소나무
        lean = Vector((r.uniform(.12, .42) * r.choice([1, -1]), r.uniform(-.2, .1), 1)).normalized(); p, d, q, w = Vector((0, 0, -.3)), lean, [Vector((0, 0, -.3))], [H * .034]
        for i in range(9):
            d = (d + Vector((r.gauss(0, .17), r.gauss(0, .10), .10))).normalized(); p = p + d * H * .098; q.append(p.copy()); w.append(H * .034 * (1 - i / 10.5))
            if i > 2:
                for j in range(2 if i < 8 else 4): a = r.uniform(0, TAU); grow(p.copy(), Vector((math.cos(a), math.sin(a), r.uniform(.0, .22))).normalized(), H * .012, H * r.uniform(.15, .25) * (1.25 - i * .06), 2)
        tube(m, q, w, 9, mt)
    else: grow(Vector((0, 0, -.3)), Vector((r.gauss(0, .06), r.gauss(0, .06), 1)).normalized(), H * (.060 if big else .030), H * (.24 if big else .34), 0)
    T = np.array([t for t, _ in tips]); R0 = np.array([s for _, s in tips]); w = g.integers(0, len(T), n); d = g.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; c = T[w] + d * (R0[w] * np.cbrt(g.uniform(.08, 1, n)))[:, None] * ((1.25, 1.25, .34) if pine else (1, 1, .74)); hi = c[:, 2].max(); sc = 1.
    if pine: leaves(m, g, c + (0, 0, H * .012), np.full(n, .085), ('needle2', 'needle'), 1., .34)
    else: leaves(m, g, c, np.full(n, .080 if big else .072), ('leaf', 'leaf2'), .8)
    return m

def palm(seed, H=7.5):
    r = random.Random(seed); m = Mesh(); lean, a = r.uniform(.12, .38) * H, r.uniform(-.7, .7) + r.choice([0, math.pi]); q = [(lean * (t / 14) ** 1.8 * math.cos(a), lean * (t / 14) ** 1.8 * math.sin(a), -.3 + (H + .3) * t / 14) for t in range(15)]; tube(m, q, [.20 - .085 * t / 14 + (.09 if t == 0 else 0) for t in range(15)], 9, 'bark'); X = Vector(q[-1])
    for k in range(17):
        an = k * 2.4 + r.gauss(0, .15); L = r.uniform(2.6, 3.4); rise = r.uniform(-.25, 1.15); d = Vector((math.cos(an), math.sin(an), 0)); P = []
        for i in range(15): t = i / 14; P.append(X + d * L * t * (1 - .16 * t) + Vector((0, 0, L * (rise * .52 * t - (.50 + rise * .30) * t * t))))
        tube(m, P, [.032 * (1 - i / 15) + .006 for i in range(15)], 4, 'frond'); s = d.cross(Vector((0, 0, 1)))
        for i in range(52):
            t = .10 + .89 * i / 52; j = min(13, int(t * 14)); f = t * 14 - j; p = P[j].lerp(P[j + 1], f); e = (P[j + 1] - P[j]).normalized(); w = .78 * math.sin(math.pi * min(1, .10 + t * .86)) ** .7 * r.uniform(.85, 1.1)
            for sg in (1, -1): b = (s * sg + e * .75 + Vector((0, 0, r.uniform(-.55, -.15)))).normalized(); mid, end = p + b * w * .5, p + b * w + Vector((0, 0, -w * .28)); o = e * .027; m.add([tuple(v) for v in (p - o, p + o, mid + o * 1.1, end, mid - o * 1.1)], [(0, 0)] * 5, [(0, 1, 2, 4), (4, 2, 3)], 'frond' if r.random() > .06 else 'straw')
    for k in range(6): an = k * 1.05; c = X + Vector((.22 * math.cos(an), .22 * math.sin(an), -.22)); m.lathe(c.x, c.y, c.z - .14, [(.02, 0), (.12, .06), (.14, .14), (.10, .24), (.02, .28)], 8, 'husk')
    return m

def spruce(seed, n=16000): m = tree(seed, 'pine', n, .42); return m   # 높이 1
def cypress(seed, H=7., n=15000):
    g = np.random.default_rng(seed); m = Mesh(); m.lathe(0, 0, -.2, [(.13, 0), (.08, H * .8)], 7, 'bark'); t = g.random(n) ** .8; a = g.uniform(0, TAU, n); r = H * .105 * (np.sin(np.pi * np.clip(t * .93 + .07, 0, 1)) ** .62) * (1 - t * .25) * (.82 + .25 * noise(a * 1.9 + seed, t * 9, seed)) * np.sqrt(g.uniform(.45, 1, n)); leaves(m, g, np.stack([r * np.cos(a), r * np.sin(a), .35 + t * (H - .35)], 1), np.full(n, .075), ('needle', 'needle2'), 2.2, .7); return m
def shrub(seed, n=2600, mt=('bush', 'grass'), bloom=None):
    g = np.random.default_rng(seed); m = Mesh(); k = 6; b = np.stack([g.normal(0, .26, k), g.normal(0, .26, k), g.uniform(.10, .36, k)], 1); w = g.integers(0, k, n); d = g.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; c = b[w] + d * .24 * np.cbrt(g.uniform(.3, 1, n))[:, None]; c[:, 2] = np.abs(c[:, 2]); leaves(m, g, c, np.full(n, .036), mt)
    if bloom: q = b[g.integers(0, k, 150)] + (lambda e: e / np.linalg.norm(e, axis=1)[:, None])(g.normal(size=(150, 3))) * .26; q[:, 2] = np.abs(q[:, 2]); leaves(m, g, q, np.full(150, .040), (bloom, bloom))
    return m

def rock(seed, mt='boulder', n=26):
    """거칠게 깎인 바위. 반지름 1 쯤"""
    g = np.random.default_rng(seed); a, b = np.meshgrid(np.linspace(0, TAU, n * 2, endpoint=False), np.linspace(-math.pi / 2, math.pi / 2, n)); D = np.stack([np.cos(b) * np.cos(a), np.cos(b) * np.sin(a), np.sin(b)], -1); R = np.full(a.shape, 9.)
    for _ in range(17): d = g.normal(size=3); d /= np.linalg.norm(d); R = np.minimum(R, g.uniform(.72, 1.05) / np.maximum(D @ d, .05))
    R = np.minimum(R, 1.25) * (1 + .13 * (fbm(D[..., 0] * 3 + seed, D[..., 1] * 3 + D[..., 2] * 2.3, 4, seed) - .5)); P = (D * R[..., None] * g.uniform(.75, 1.2, 3)).reshape(-1, 3); w = n * 2; m = Mesh(); m.add(P, P[:, :2], [(i * w + j, i * w + (j + 1) % w, (i + 1) * w + (j + 1) % w, (i + 1) * w + j) for i in range(n - 1) for j in range(w)], mt, True); return m

# ── 집과 부두 ─────────────────────────────────────────────
def pane(m, p, d, w, h, frame='beam', lit_='lamp1'): m.window(p, d, w, h, lit_, frame, False)
def cottage(m, x, y, z, rot=0, k=1., wallm='white', fence=True):
    l, w, h, rh = 6.2 * k, 4.4 * k, 2.6 * k, 2.1 * k; c, s = math.cos(rot), math.sin(rot); q = lambda a, b, e=0: (x + a * c - b * s, y + a * s + b * c, z + e)
    m.box(q(0, 0, -1.6), (l + .3, w + .3, 1.85), rot, 'stone2'); m.box(q(0, 0, .2), (l, w, h - .2), rot, wallm); m.gable(q(0, 0, h), l, w, rh, rot, 'roof', .38 * k, wallm)
    fx, sx, bx = (s, -c), (c, s), (-c, -s); m.box(q(0, -w / 2 - .02, .2), (.95 * k, .10, 1.95 * k), rot, 'door'); m.box(q(0, -w / 2 - .02, 2.15 * k), (1.25 * k, .22, .16), rot, 'beam'); m.box(q(0, -w / 2 - .5, -.05), (1.5 * k, .9, .25), rot, 'step')
    for a in (-1, 1): pane(m, q(a * l * .31, -w / 2, .95 * k), fx, .95 * k, 1.05 * k); m.box(q(a * l * .31, -w / 2 - .14, .80 * k), (1.15 * k, .26, .13), rot, 'beam')
    for e in (sx, bx): g = 1 if e is sx else -1; pane(m, q(g * l / 2, 0, .95 * k), e, .95 * k, 1.05 * k); pane(m, q(g * l / 2, 0, h + rh * .22), e, .6 * k, .7 * k)
    m.box(q(l * .27, w * .13, h + rh * .3), (.62 * k, .62 * k, rh * .7 + .75 * k), rot, 'stone2'); m.box(q(l * .27, w * .13, h + rh + .75 * k), (.78 * k, .78 * k, .14), rot, 'step'); m.lathe(*q(l * .27, w * .13, h + rh + .88 * k), [(.15 * k, 0), (.12 * k, .4 * k)], 8, 'roof')
    e = q(.85 * k, -w / 2 - .22, 1.95 * k); m.lathe(*e, [(.07, 0), (.10, .05), (.10, .26), (.03, .34)], 6, 'fire'); bulb((e[0] + fx[0] * .3, e[1] + fx[1] * .3, e[2] + .1), 60 * k, .1)

def pier(m, x, y0, y1, z=1.25, w=2.1, lamp_=True):
    """섬에서 카메라 쪽으로 뻗은 나무 부두. y0 이 뭍, y1 이 끝"""
    n = int((y0 - y1) / .26); r = random.Random(5)
    for i in range(n): m.box((x + r.gauss(0, .025), y0 - (i + .5) * .26, z + r.gauss(0, .008)), (w + r.uniform(-.05, .08), .225, .075), r.gauss(0, .008), 'plank')
    for s in (-1, 1): m.box((x + s * w * .36, (y0 + y1) / 2, z - .18), (.16, y0 - y1, .18), 0, 'beam')
    y = y1 + .35
    while y < y0:
        for s in (-1, 1): m.lathe(x + s * (w / 2 - .02), y, -3.5, [(.115, 0), (.105, 3.5 + z + (.75 if y < y1 + 1 else .32))], 9, 'beam')
        y += 2.1
    for s in (-1, 1): rope(m, (x + s * w / 2, y1 + .35, z + .62), (x + s * w / 2, y1 + 2.45, z + .22), .022, 'rope')
    if lamp_: lantern(m, (x + w / 2 - .02, y1 + .35, z), 2.35, None, .85, 90, 'iron2')

def dinghy(m, x, y, rot, k=1., mt='hullB'):
    v = []; n = 13
    for i in range(n):
        t = i / (n - 1) * 2 - 1; w = .62 * k * (1 - max(0, t) ** 2.4) ** .8 * (1 - .22 * max(0, -t) ** 2); h = (.42 + .26 * max(0, t) ** 2) * k; kl = (-.12 + .42 * max(0, t) ** 5) * k
        for a, zz in ((-1, h), (-.86, h * .45), (-.45, kl), (.45, kl), (.86, h * .45), (1, h), (.90, h), (.74, h * .45), (.38, kl + .06), (-.38, kl + .06), (-.74, h * .45), (-.90, h)): px, py = t * 1.75 * k, a * w; v.append((x + px * math.cos(rot) - py * math.sin(rot), y + px * math.sin(rot) + py * math.cos(rot), zz))
    m.add(v, [(0, 0)] * len(v), [(i * 12 + j, i * 12 + (j + 1) % 12, (i + 1) * 12 + (j + 1) % 12, (i + 1) * 12 + j) for i in range(n - 1) for j in range(12)] + [tuple(range(12))], mt)
    for t in (-.9, .1): m.box((x + t * k * math.cos(rot), y + t * k * math.sin(rot), .30 * k), (.26 * k, 1.05 * k, .045), rot, 'plank')

# ── 섬의 주인공 ───────────────────────────────────────────
def lighthouse(m, x, y, z):
    T = 15.; R = lambda h: 2.05 - .75 * (h / T) ** .85; m.lathe(x, y, z - 2.5, [(2.9, 0), (2.8, 2.4), (2.6, 2.9), (2.6, 3.0), (.1, 3.0)], 40, 'stone2'); hs = [0, 3.4, 6.2, 9.4, 12.2, T]
    for i in range(5): a, b = hs[i], hs[i + 1]; m.lathe(x, y, z + .45, [(R(a + (b - a) * j / 5), a + (b - a) * j / 5) for j in range(6)], 48, 'red' if i in (1, 3) else 'white')
    q = z + .45 + T; m.lathe(x, y, q, [(1.28, -.5), (1.95, .02), (2.0, .12), (2.0, .26), (.1, .26)], 48, 'white')
    for i in range(24): a = TAU * i / 24; m.lathe(x + 1.9 * math.cos(a), y + 1.9 * math.sin(a), q + .2, [(.022, 0), (.022, 1.05)], 5, 'iron2')
    for h in (.55, .82, 1.08): tube(m, [(x + 1.9 * math.cos(TAU * i / 48), y + 1.9 * math.sin(TAU * i / 48), q + .2 + h) for i in range(49)], [.026] * 49, 5, 'iron2')
    m.lathe(x, y, q + .26, [(1.16, 0), (1.16, .55), (1.1, .6)], 32, 'white'); m.lathe(x, y, q + .86, [(.36, 0), (.52, .5), (.52, .95), (.36, 1.4)], 20, 'beacon')
    for i in range(10): a = TAU * i / 10 + .2; m.box((x + 1.09 * math.cos(a), y + 1.09 * math.sin(a), q + .82), (.07, .07, 1.62), a, 'iron2')
    for h in (.86, 1.64, 2.44): tube(m, [(x + 1.09 * math.cos(TAU * i / 32), y + 1.09 * math.sin(TAU * i / 32), q + h) for i in range(33)], [.035] * 33, 5, 'iron2')
    m.lathe(x, y, q + 2.44, [(1.36, -.06), (1.36, .06), (1.18, .34), (.80, .74), (.34, 1.0), (.20, 1.08), (.24, 1.22), (.12, 1.36), (.02, 1.38)], 40, 'dome'); m.lathe(x, y, q + 3.75, [(.025, 0), (.012, 1.3)], 5, 'iron2')
    for h, a in ((2.0, -1.35), (5.0, -1.75), (8.0, -1.35), (11., -1.75)): d = (math.cos(a), math.sin(a)); m.window((x + R(h) * d[0], y + R(h) * d[1], z + .45 + h), d, .55, 1.0, 'lamp1', 'step', True)
    d = (math.cos(-1.75), math.sin(-1.75)); m.box((x + 2.02 * d[0], y + 2.02 * d[1], z + .4), (.35, 1.25, 2.35), -1.75, 'step'); m.box((x + 2.14 * d[0], y + 2.14 * d[1], z + .45), (.2, .9, 2.0), -1.75, 'door'); bulb((x, y, q + 1.6), 900, .5); return {'lamp': (x, y, q + 1.6)}

def windmill(m, x, y, z):
    T = 9.6; m.lathe(x, y, z - 2.5, [(3.1, 0), (3.0, 2.5), (2.85, 3.3)], 40, 'stone2'); m.lathe(x, y, z + .7, [(2.72 - .92 * (i / 8) ** .9, T * i / 8) for i in range(9)], 48, 'white'); q = z + .7 + T; m.lathe(x, y, q, [(1.98, -.12), (2.02, .1), (1.95, .28)], 40, 'beam')
    m.lathe(x, y, q + .28, [(2.02, 0), (1.98, .5), (1.72, 1.15), (1.2, 1.75), (.55, 2.12), (.03, 2.24)], 40, 'thatch'); m.box((x, y - 1.95, q + .80), (.9, 1.0, .9), 0, 'beam'); tube(m, [(x, y - 1.0, q + 1.25), (x, y - 3.05, q + 1.25)], [.17, .15], 10, 'beam')
    for h, a, s in ((1.6, -1.95, 1), (4.6, -1.35, .9), (7.0, -1.75, .8)): d = (math.cos(a), math.sin(a)); R = 2.72 - .92 * (h / T) ** .9; m.window((x + R * d[0], y + R * d[1], z + .7 + h), d, .72 * s, 1.0 * s, 'lamp1', 'beam', False)
    d = (math.cos(-1.35), math.sin(-1.35)); m.box((x + 2.66 * d[0], y + 2.66 * d[1], z + .3), (.4, 1.35, 2.4), -1.35, 'beam'); m.box((x + 2.80 * d[0], y + 2.80 * d[1], z + .35), (.22, 1.0, 2.1), -1.35, 'door'); bulb((x + 3.6 * d[0], y + 3.6 * d[1], z + 2.8), 60, .15); return {'hub': (x, y - 3.05, q + 1.25)}

def sails():
    """풍차 날개 네 장. 돌아가는 축이 원점, 날개는 xz 면"""
    m = Mesh(); m.lathe(0, 0, 0, [], 3, 'beam') if False else None; m.box((0, 0, -.28), (.56, .4, .56), 0, 'beam')
    for k in range(4):
        a = k * TAU / 4 + .12; c, s = math.cos(a), math.sin(a); q = lambda u, v, d=0: (u * c - v * s, -d, u * s + v * c)
        def bar(p0, p1, w, d=0.): (u0, v0), (u1, v1) = p0, p1; L = math.hypot(u1 - u0, v1 - v0); nx, ny = -(v1 - v0) / L * w / 2, (u1 - u0) / L * w / 2; A = [q(u0 + nx, v0 + ny, d), q(u1 + nx, v1 + ny, d), q(u1 - nx, v1 - ny, d), q(u0 - nx, v0 - ny, d)]; B = [q(u0 + nx, v0 + ny, d + .09), q(u1 + nx, v1 + ny, d + .09), q(u1 - nx, v1 - ny, d + .09), q(u0 - nx, v0 - ny, d + .09)]; m.add(A + B, [(0, 0)] * 8, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'plank')
        bar((0, 0), (6.6, 0), .20, .02); [bar((1.5, v), (6.6, v), .055) for v in (.55, 1.05, 1.55)]; [bar((1.5 + i * .46, -.28), (1.5 + i * .46, 1.6), .055) for i in range(12)]
        n = 14; pts = [q(1.55 + 5.0 * i / n, .10 + 1.42 * j / 4, -.06 + .10 * math.sin(math.pi * j / 4) * math.sin(math.pi * i / n * 3) ** 2) for i in range(n + 1) for j in range(5)]; m.add(pts, [(0, 0)] * len(pts), [(i * 5 + j, i * 5 + j + 1, (i + 1) * 5 + j + 1, (i + 1) * 5 + j) for i in range(n) for j in range(4)], 'sail', True)
    return m

def pavilion(m, x, y, z):
    """팔각정: 돌 기단, 붉은 기둥, 단청 들보, 끝이 들린 기와지붕"""
    oct_ = lambda R, h, k=8: [(x + R * math.cos(TAU * (i + .5) / 8), y + R * math.sin(TAU * (i + .5) / 8), z + h) for i in range(8)]
    m.lathe(x, y, z - 2.6, [(3.95, 0), (3.95, 2.65), (3.6, 2.65), (3.6, 3.0), (.1, 3.0)], 8, 'step', TAU / 16, False); m.lathe(x, y, z + .4, [(3.05, 0), (3.05, .14), (.1, .14)], 8, 'plank', TAU / 16, False); B = z + .54; C = oct_(2.72, .54); H = 3.0
    for i, p in enumerate(C):
        q = C[(i + 1) % 8]; m.lathe(p[0], p[1], B - .2, [(.24, 0), (.24, .22), (.175, .26), (.16, H + .2)], 14, 'pillar'); a, b = Vector(p), Vector(q); L = (b - a).length; rot = math.atan2(b.y - a.y, b.x - a.x); mid = (a + b) / 2
        m.box((mid.x, mid.y, B + H - .42), (L, .20, .20), rot, 'dan'); m.box((mid.x, mid.y, B + H - .20), (L + .2, .26, .24), rot, 'danR'); m.box((mid.x, mid.y, B + H + .04), (L + .35, .32, .12), rot, 'dan')
        for j in range(4): e = a.lerp(b, (j + .5) / 4); m.box((e.x, e.y, B + H + .15), (.20, .52, .17), rot, 'danY' if j % 2 else 'dan')
        if i != 5: # 난간
            for h, t in ((.72, .075), (.42, .05), (.16, .05)): m.box((mid.x, mid.y, B + h), (L - .3, t, t), rot, 'pillar')
            for j in range(7): e = a.lerp(b, (j + 1) / 8); m.box((e.x, e.y, B + .12), (.045, .045, .62), rot, 'pillar')
    # 지붕: 모서리로 갈수록 처마가 들리고 골마다 기와 줄이 솟는다
    E, top = 4.85, 3.0; n, nv = 26, 20; base = B + H + .22
    def P(i, u, v, lift=0): # i 번째 면, u: -1..1, v: 0 처마 .. 1 꼭대기
        a = TAU * i / 8; w = math.tan(TAU / 16) * u; rr = E * (1 - v) + .20 * v; c = abs(u) ** 2.6 * (1 - v) ** 2.2; hh = top * (.30 * v + .70 * v ** 2.1) + c * .95; rr *= 1 + .06 * abs(u) ** 3 * (1 - v); X, Y = rr * math.cos(a) - rr * w * math.sin(a), rr * math.sin(a) + rr * w * math.cos(a); return (x + X, y + Y, base + hh + lift)
    for i in range(8):
        g = []
        for a in range(n * 4 + 1):
            u = a / (n * 2) - 1; rib = abs(math.sin(a / (n * 4) * math.pi * n / 2 * 2)) ** .6 * .085
            g += [P(i, u, v / nv, rib) for v in range(nv + 1)]
        w = nv + 1; m.add(g, [(0, 0)] * len(g), [(a * w + v, (a + 1) * w + v, (a + 1) * w + v + 1, a * w + v + 1) for a in range(n * 4) for v in range(nv)], 'giwa', True)
        und = [P(i, a / 10 - 1, v, -.14) for a in range(21) for v in (0, .5)]; m.add(und, [(0, 0)] * 42, [(a * 2, a * 2 + 1, a * 2 + 3, a * 2 + 2) for a in range(20)], 'danR'); lip = [P(i, a / 10 - 1, 0, d) for a in range(21) for d in (-.16, .05)]; m.add(lip, [(0, 0)] * 42, [(a * 2, a * 2 + 1, a * 2 + 3, a * 2 + 2) for a in range(20)], 'dan')
        for a in range(17): tube(m, [P(i, a / 8.5 - .94, .0, -.17), P(i, a / 8.5 - .94, .36, -.22)], [.055, .055], 6, 'danY' if a % 2 else 'dan')
        tube(m, [P(i, 1, v / 10, .10) for v in range(11)], [.13 - .003 * v for v in range(11)], 8, 'ridge')
    m.lathe(x, y, base + top - .1, [(.42, 0), (.46, .16), (.26, .30), (.34, .52), (.36, .70), (.20, .92), (.07, 1.05), (.05, 1.35), (.01, 1.45)], 20, 'giwa'); m.lathe(x, y, B + 2.0, [(.10, 0), (.24, .10), (.26, .42), (.12, .55)], 10, 'paper'); rope(m, (x, y, B + 2.5), (x, y, B + 3.4), .012); bulb((x, y, B + 1.75), 160, .2)
    for i in range(4): m.box((x + math.cos(-1.178 - .39) * (4.1 + i * .36), y + math.sin(-1.178 - .39) * (4.1 + i * .36), z - .05 - i * .2 - .6), (.42, 1.7, .72), -1.178 - .39, 'step')
    return {}

def ruins(m, x, y, z, r):
    for i, R in enumerate((5.6, 5.2, 4.8)): m.lathe(x, y, z - 1.2 + i * .26, [(R, 0), (R, 1.0 + .26), (.1, 1.26)], 48, 'marble', smooth=False)
    b = z + .58; n = 10; full = [i not in (5, 6, 8) for i in range(n)]; P = [(x + 4.1 * math.cos(TAU * i / n + .16), y + 4.1 * math.sin(TAU * i / n + .16)) for i in range(n)]
    def column(px, py, h, cap=True):
        m.lathe(px, py, b, [(.52, 0), (.52, .14), (.46, .18), (.46, .28), (.38, .34)], 20, 'marble'); k = 20; v = []; hs = np.linspace(.34, h, 9)
        for hh in hs:
            R = .37 - .055 * (hh / 5.4) ** 1.4; v += [(px + R * (1 - .07 * (j % 2)) * math.cos(TAU * j / (2 * k)), py + R * (1 - .07 * (j % 2)) * math.sin(TAU * j / (2 * k)), b + hh + (0 if hh < h or cap else r.uniform(-.25, .25))) for j in range(2 * k)]
        m.add(v, [(0, 0)] * len(v), [(i * 2 * k + j, i * 2 * k + (j + 1) % (2 * k), (i + 1) * 2 * k + (j + 1) % (2 * k), (i + 1) * 2 * k + j) for i in range(8) for j in range(2 * k)] + [tuple(range(8 * 2 * k, 9 * 2 * k))], 'marble')
        if cap: m.lathe(px, py, b + h, [(.33, 0), (.36, .08), (.50, .24)], 20, 'marble'); m.box((px, py, b + h + .24), (1.05, 1.05, .16), math.atan2(py - y, px - x), 'marble')
    for i, p in enumerate(P): column(*p, 5.2 if full[i] else r.uniform(1.1, 3.0), full[i])
    for i in range(n):
        if full[i] and full[(i + 1) % n]:
            a, c = np.array(P[i]), np.array(P[(i + 1) % n]); d = c - a; q = (a + c) / 2; m.box((*q, b + 5.6), (np.linalg.norm(d) + .55, .82, .48), math.atan2(d[1], d[0]), 'marble'); m.box((*q, b + 6.08), (np.linalg.norm(d) + .75, 1.0, .16), math.atan2(d[1], d[0]), 'marble')
    for k in range(7): a, q = r.uniform(-2.7, -.5), r.uniform(4.6, 7.4); px, py = x + q * math.cos(a), y + q * math.sin(a); L = r.uniform(.6, 1.3); an = r.uniform(0, 3); d = (math.cos(an) * L / 2, math.sin(an) * L / 2); zz = float(GROUND(px, py)) + .24; tube(m, [(px - d[0], py - d[1], zz), (px + d[0], py + d[1], zz + .05)], [.36, .35], 20, 'marble'); [m.add([(px + s * d[0] + .355 * (-math.sin(an)) * math.cos(t), py + s * d[1] + .355 * math.cos(an) * math.cos(t), zz + .025 + s * .025 + .355 * math.sin(t)) for t in np.linspace(0, TAU, 20, endpoint=False)], [(0, 0)] * 20, [tuple(range(20))], 'marble') for s in (-1, 1)]
    m.lathe(x, y, b, [(.7, 0), (.7, .2), (.26, .34), (.22, .8), (.62, 1.12), (.66, 1.24), (.5, 1.2), (.1, 1.12)], 24, 'marble'); g = np.random.default_rng(3)
    for k in range(16): a, q = g.uniform(0, TAU), g.uniform(0, .34); h = g.uniform(.3, 1.0) * (1 - q); m.lathe(x + q * math.cos(a), y + q * math.sin(a), b + 1.1, [(.09, 0), (.12, h * .3), (.01, h)], 6, 'fire')
    bulb((x, y, b + 1.8), 420, .3); return {'fire': (x, y, b + 1.6)}

# ── 섬 ────────────────────────────────────────────────────
GROUND = None
STYLE = {
    'chalk': dict(rock=(.36, .335, .295), sand=(.56, .47, .34)), 'slate': dict(rock=(.215, .215, .225), sand=(.42, .37, .29)), 'warm': dict(rock=(.40, .285, .195), sand=(.60, .46, .32)), 'pale': dict(rock=(.46, .43, .38), sand=(.66, .59, .47)), 'dark': dict(rock=(.120, .118, .125), sand=(.205, .185, .165)),
}
PAINT = {'red': (.48, .060, .040), 'navy': (.050, .125, .215), 'teal': (.055, .255, .225), 'ochre': (.55, .30, .075)}
# 섬마다: 주인공과 그 자리, 언덕 높이, 섬의 반지름, 부두 자리, 집들, 나무
ISLES = {
    'lighthouse-a': dict(hero='lighthouse', at=(-7.5, 2.5), hill=6.4, r=(19, 11), pier=8.5, homes=[(1.5, .5, .10, 1.)], trees=[('spruce', 5), ('pine', 2), ('broad', 3)], rock='slate', stripe='red', roof=(.115, .120, .135), door='teal', seed=3),
    'lighthouse-b': dict(soft=.85, hero='lighthouse', at=(5.5, 1.5), hill=5.0, r=(20, 11.5), pier=-9., homes=[(-2.5, .8, -.12, .95)], trees=[('palm', 9)], rock='pale', stripe='navy', roof=(.40, .155, .080), door='navy', seed=14),
    'windmill-a': dict(hero='windmill', at=(-4., 2.), hill=5.2, r=(20, 11.5), pier=10., homes=[(5., .6, .08, 1.), (11.2, 3.2, -.25, .72)], trees=[('broad', 7), ('spruce', 2)], rock='chalk', stripe='red', roof=(.36, .130, .065), door='teal', seed=5),
    'windmill-b': dict(soft=.85, hero='windmill', at=(4., 1.8), hill=4.2, r=(20, 11), pier=-8.5, homes=[(-4., 1., -.1, .9)], trees=[('palm', 7), ('cypress', 2)], rock='pale', stripe='navy', roof=(.050, .135, .235), door='navy', seed=26),
    'pavilion-a': dict(hero='pavilion', at=(-2., 1.5), hill=7.6, r=(17.5, 11), pier=8., homes=[], trees=[('pine', 9), ('broad', 3)], rock='slate', stripe='red', roof=(.12, .12, .13), door='teal', seed=7),
    'pavilion-b': dict(soft=.85, hero='pavilion', at=(3., 1.5), hill=5.4, r=(19, 11), pier=-8., homes=[], trees=[('palm', 6), ('pine', 3)], rock='warm', stripe='red', roof=(.12, .12, .13), door='teal', seed=18),
    'tree-a': dict(hero='tree', at=(-3.5, 1.), hill=4.4, r=(18.5, 11), pier=9., homes=[(6.2, .8, -.08, 1.)], trees=[('spruce', 3), ('broad', 2)], rock='chalk', stripe='red', roof=(.33, .125, .065), door='teal', seed=9),
    'tree-b': dict(soft=.85, hero='tree', at=(3.5, 1.), hill=3.6, r=(19, 11), pier=-9.5, homes=[(-5.6, .8, .10, .95)], trees=[('palm', 6)], rock='warm', stripe='navy', roof=(.045, .150, .165), door='navy', seed=21),
    'ruins-a': dict(hero='ruins', at=(-1.5, 1.8), hill=5.6, r=(18.5, 11.5), pier=9.5, homes=[], trees=[('cypress', 7), ('broad', 2)], rock='pale', stripe='red', roof=(.33, .125, .065), door='teal', seed=11),
    'lighthouse-c': dict(hero='lighthouse', at=(6.5, 2.), hill=7.2, r=(18.5, 11), pier=-7.5, homes=[(-1.5, .8, -.10, .9), (-8.4, 2.6, .2, .72)], trees=[('pine', 4), ('broad', 3), ('spruce', 2)], rock='dark', stripe='ochre', roof=(.33, .125, .065), door='teal', seed=43),
    'windmill-c': dict(hero='windmill', at=(-6.5, 2.), hill=6.2, r=(19.5, 11.5), pier=4., homes=[(3.4, 1., .05, .95)], trees=[('spruce', 6), ('broad', 3)], rock='slate', stripe='red', roof=(.115, .120, .135), door='navy', seed=52),
    'pavilion-c': dict(hero='pavilion', at=(-5., 1.5), hill=6.2, r=(19.5, 11), pier=7., homes=[], trees=[('broad', 7), ('pine', 3)], rock='chalk', stripe='red', roof=(.12, .12, .13), door='teal', seed=61, soft=.6),
    'tree-c': dict(hero='tree', at=(0., 1.5), hill=5.6, r=(18, 11), pier=8.5, homes=[], trees=[('broad', 2), ('pine', 3)], rock='slate', stripe='red', roof=(.33, .125, .065), door='teal', seed=72),
    'ruins-c': dict(hero='ruins', at=(3.5, 1.8), hill=6.4, r=(19, 11.5), pier=-7.5, homes=[], trees=[('cypress', 4), ('pine', 4), ('broad', 2)], rock='chalk', stripe='red', roof=(.33, .125, .065), door='teal', seed=83),
    'ruins-b': dict(soft=.85, hero='ruins', at=(2., 1.8), hill=4.4, r=(19, 11.5), pier=-9., homes=[], trees=[('palm', 5), ('cypress', 4)], rock='warm', stripe='navy', roof=(.33, .125, .065), door='navy', seed=32),
}

def isle(name):
    global GROUND
    D = ISLES[name]; seed = D['seed']; r, rng = random.Random(seed), np.random.default_rng(seed); kit.R = random.Random(seed); rx, ry = D['r']; hx, hy = D['at']; px = D['pier']
    materials({**STYLE[D['rock']], 'stripe': PAINT[D['stripe']], 'roof': D['roof'], 'door': PAINT[D['door']]}); homes = D['homes']; flat_r = {'lighthouse': 4.2, 'windmill': 4.6, 'pavilion': 5., 'tree': 3.2, 'ruins': 6.6}[D['hero']]
    def H(x, y):
        x, y = np.asarray(x, float), np.asarray(y, float); s = seed * 7.3; d = np.sqrt((x / rx) ** 2 + (y / ry) ** 2); a = np.arctan2(y / ry, x / rx); ca, sa = np.cos(a), np.sin(a)
        d = d + .34 * (fbm(ca * 1.5 + s, sa * 1.5 + s, 4, seed) - .5) + .10 * (fbm(x / 3.2, y / 3.2, 4, seed + 3) - .5); e = 1 - d # 안쪽이 +
        pa = np.exp(-((x - px) / 5.5) ** 4) * smooth(2, -5, y); cl = np.clip(.30 + 1.5 * (fbm(ca * 2.1 + s + 9, sa * 2.1 + s, 3, seed + 5) - .33), 0, 1) * (1 - pa) * (1 - D.get('soft', 0) * smooth(4, -4, y)) # 절벽인 정도
        rg = ridged(x / 5.5 + s, y / 5.5, 6, seed + 1); beach = 13 * e * (.55 + .5 * np.clip(e, 0, 1)); cliff = 2.9 * smooth(-.015, .075, e + .10 * (rg - .5)) + 5.5 * e
        h = np.where(e > 0, beach * (1 - cl) + np.maximum(cliff, beach) * cl, e * 13); h = np.minimum(h, 2.9 + 1.7 * (1 - np.exp(-np.maximum(e, 0) * 5)))
        big = np.exp(-(((x - hx) / 8.2) ** 2 + ((y - hy) / 6.6) ** 2)); h = h + (D['hill'] - 2.6) * big * smooth(.0, .30, e) * (.80 + .45 * rg)
        h = h + (fbm(x / 2.6, y / 2.6, 5, seed + 2) - .5) * 1.1 * smooth(0, .15, e) + (ridged(x / 1.9, y / 1.9, 4, seed + 8) - .45) * .8 * cl * smooth(.35, .0, np.abs(e))
        k = smooth(flat_r + 2.4, flat_r - .6, np.hypot(x - hx, y - hy)); h = h * (1 - k) + D['hill'] * k
        for a_, b_, _, z_ in homes: # 집터: 앞마당이 집보다 높아지지 않게 깎는다
            k = smooth(5.6, 3.5, np.hypot((x - a_) * .92, (y - b_) * 1.15)); h = h * (1 - k) + 4.0 * k; f = smooth(5.2, 3.2, np.abs(x - a_ - .10 * (b_ - y))) * smooth(b_ + 1, b_ - 1.5, y); h = h * (1 - f) + np.minimum(h, 3.95 - .20 * np.maximum(b_ - 2.4 - y, 0)) * f
        return h
    GROUND = H; gx, gy = np.linspace(-27, 27, 1080), np.linspace(-19, 19, 760); X, Y = np.meshgrid(gx, gy); grid('land', X, Y, H(X, Y), 'land'); m = Mesh(); z = D['hill']; info = {}
    if D['hero'] == 'tree':
        t = tree2(seed + 40, 'great', 13.5, 170000); o = t.object('great'); o.location = (hx, hy, z); info = {}
        for i in range(12): a = TAU * i / 12; k = r.uniform(.34, .5); q = place(rock(i + 70).object(f'rk{i}', False), hx + 2.6 * math.cos(a), hy + 2.3 * math.sin(a), z + .05, r.uniform(0, 6), k)
        V = t.v; allp = np.concatenate(V)
        for dx, dy, L in ((-2.7, -2.6, 2.2), (2.3, -2.9, 2.6), (.5, -3.4, 1.9), (-4.4, -1.6, 2.9), (4.2, -1.6, 2.0)):
            near = allp[(np.hypot(allp[:, 0] - dx, allp[:, 1] - dy) < .8) & (allp[:, 2] > 2.4)]
            if len(near) < 200: continue
            hh = float(np.quantile(near[:, 2], .08)) + z; zz = max(z + 2.2, hh - L * .5); rope(m, (hx + dx, hy + dy, zz + .5), (hx + dx, hy + dy, hh + .6), .014, 'rope'); m.lathe(hx + dx, hy + dy, zz, [(.09, 0), (.20, .08), (.22, .36), (.10, .48)], 10, 'paper'); bulb((hx + dx, hy + dy - .3, zz + .2), 45, .2)
    elif D['hero'] == 'ruins': info = ruins(m, hx, hy, z, r)
    else: info = globals()[D['hero']](m, hx, hy, z)
    for a, b, rot, k in homes: cottage(m, a, b, 4.05, rot, k)
    # 부두는 물가에서 시작해 앞으로 뻗는다
    y = 4.
    while float(H(px, y)) > 1.35 and y > -20: y -= .1
    y0 = y + .9; y1 = y - 6.4; pier(m, px, y0, y1); dinghy(m, px - 2.05, y1 + 2.0, 1.45, 1., 'hullB' if D['stripe'] == 'red' else 'hullR'); rope(m, (px - 1.05, y1 + 2.45, 1.45), (px - 1.75, y1 + 3.6, .62), .015, 'rope'); info['pier'] = (px + 1.03, y1 + .35, 3.75); info['front'] = y1
    # 길: 부두에서 집과 주인공까지 놓은 디딤돌
    goal = (homes[0][0], homes[0][1] - 3.0) if homes else (hx + (.0 if D['hero'] != 'ruins' else 0), hy - flat_r - .2); p0 = np.array((px, y0 + .2)); path = [p0 + (np.array(goal) - p0) * t + np.array((0, -1.1 * math.sin(math.pi * t))) for t in np.linspace(0, 1, 40)]
    if homes: q0 = np.array(goal); path += [q0 + (np.array((hx, hy - flat_r)) - q0) * t for t in np.linspace(0, 1, 30)]
    last = None
    for q in path:
        if last is None or np.linalg.norm(q - last) > .62: last = q; h = float(H(*q)); m.lathe(q[0] + r.gauss(0, .08), q[1], h - .16, [(r.uniform(.24, .36), 0), (.30, .20), (.05, .21)], 7, 'step', r.uniform(0, 1), False)
    pa = np.array(path); m.object('built')
    clear = lambda x, y, g=1.: math.hypot(x - hx, y - hy) > flat_r + g and all(math.hypot((x - a) * .85, y - b) > 3.7 + g * .6 for a, b, *_ in homes) and np.min(np.hypot(pa[:, 0] - x, pa[:, 1] - y)) > .5 + g * .45
    slope = lambda x, y: np.hypot(H(x + .3, y) - H(x - .3, y), H(x, y + .3) - H(x, y - .3)) / .6
    # 나무: 뒤쪽과 옆쪽에 모아 심는다
    kinds = [k for k, n in D['trees'] for _ in range(n)]; made = {}; spots = []
    def proto(k, i):
        if (k, i) not in made: made[k, i] = {'spruce': lambda: spruce(seed + i), 'pine': lambda: tree2(seed + i, 'pine', 6.6, 30000), 'broad': lambda: tree2(seed + i, 'broad', 7.6, 60000), 'palm': lambda: palm(seed + i), 'cypress': lambda: cypress(seed + i)}[k]().object(f'{k}{i}', False)
        return made[k, i]
    for j, k in enumerate(kinds):
        for _ in range(900):
            c = r.random(); x, y = r.uniform(-rx, rx) * .86, r.uniform(-ry * .62, ry * .75); h = float(H(x, y)); s = float(slope(x, y))
            if h < (1.0 if k == 'palm' else 2.1) or s > .95 or not clear(x, y, 1.5) or any(math.hypot(x - a, y - b) < (2.4 if k != 'cypress' else 1.5) for a, b in spots) or y < 0 and abs(x - hx) < 4 or any(abs(x - a) < 3.6 and y < b for a, b, *_ in homes): continue
            spots.append((x, y)); q = proto(k, j % 3); sc = r.uniform(6.2, 9.2) if k == 'spruce' else r.uniform(.72, 1.12); place(q, x, y, h - .1, r.uniform(0, 6), sc); break
    # 풀, 덤불, 들꽃, 바위
    n = 90000; x, y = rng.uniform(-rx * 1.1, rx * 1.1, n), rng.uniform(-ry * 1.1, ry * 1.1, n); h, s = H(x, y), slope(x, y); den = fbm(x / 2.2, y / 2.2, 4, seed + 30); near = np.min(np.hypot(pa[None, :, 0] - x[:, None], pa[None, :, 1] - y[:, None]), 1); ok = (h > 1.55 + (den - .5) * 1.2) & (s < 1.15) & (near > .42) & (np.hypot(x - hx, y - hy) > flat_r * .78) & (rng.random(n) < smooth(.28, .55, den) * .8 + .2)
    for a, b, rot, k in homes: ok &= ~((np.abs(x - a) < 3.4 * k) & (np.abs(y - b) < 2.5 * k))
    g_ = random.Random(2); tuf = []
    for i in range(8): t = Mesh(); blades(t, g_, 34, .30, .17, 'grass' if i < 6 else 'straw', .010); tuf.append(t.object(f'g{i}', False))
    x1, y1_, h1, s1 = x[ok], y[ok], h[ok], den[ok]; scatter('grass', np.stack([x1, y1_, h1 - .03], 1), rng.uniform(0, 6, len(x1)), rng.uniform(.55, 1.25, len(x1)) * (.7 + .7 * s1), rng.integers(0, 8, len(x1)), tuf)
    bs = [shrub(i, bloom=(None, 'bloomA', None, 'bloomB', None, 'bloomC')[i]).object(f'b{i}', False) for i in range(6)]; pts = []
    for _ in range(4000):
        a, b = r.uniform(-rx, rx), r.uniform(-ry, ry); q = float(H(a, b))
        if q < 1.7 or float(slope(a, b)) > 1.3 or not clear(a, b, -.1 if r.random() < .3 else .6) or float(fbm(a / 3, b / 3, 3, seed + 50)) < .5: continue
        pts.append((a, b, q - .05, r.uniform(0, 6), r.uniform(.6, 1.7), r.randrange(6)))
        if len(pts) > 85: break
    T = np.array(pts); scatter('bush', T[:, :3], T[:, 3], T[:, 4], T[:, 5], bs); rk = [rock(seed + i).object(f'r{i}', False) for i in range(10)]; pts = []; sea_rocks = []
    for _ in range(9000):
        a, b = r.uniform(-rx * 1.25, rx * 1.25), r.uniform(-ry * 1.3, ry * 1.2); q = float(H(a, b)); st = float(slope(a, b))
        if abs(a - px) < 2.6 and b < y0 + 1 or not clear(a, b, 0) or D.get('soft') and b < 0 and abs(a) < rx * .72 and r.random() < .93: continue
        shore = -1.3 < q < .9
        if not (shore and r.random() < .5 or q >= .9 and st > .9 and r.random() < .16 or q > 1.5 and r.random() < .012): continue
        k = min(1.7, .22 + r.expovariate(2.6)) if shore else r.uniform(.15, .6)
        pts.append((a, b, q + k * .1, r.uniform(0, 6), k, r.randrange(10)))
        if shore and q + k > .15: sea_rocks.append((a, b, k))
        if len(pts) > 330: break
    T = np.array(pts); scatter('rocks', T[:, :3], T[:, 3], T[:, 4], T[:, 5], rk)
    # 물가까지의 거리 (물결과 거품이 쓴다): 가로 64m, 세로 48m 를 0.5m 칸으로, 16m 까지
    gx, gy = np.arange(-32, 32, .5) + .25, np.arange(-24, 24, .5) + .25; X, Y = np.meshgrid(gx, gy); wet = H(X, Y); landp = [(a, b) for a, b in zip(X[wet > 0], Y[wet > 0])] + [(a + k * .8 * c, b + k * .8 * s_) for a, b, k in sea_rocks if k > .45 for c, s_ in ((0, 0), (.6, 0), (-.6, 0), (0, .6), (0, -.6))]; L = np.array(landp); dist = np.min(np.hypot(X[..., None] - L[:, 0], Y[..., None] - L[:, 1]), -1) if len(L) < 9000 else None
    info['shore'] = dist; return {'eye': EYE, 'view': (-.435, .075, -.128, .235), 'info': info}

# ── 물에 뜨는 것과 하늘에 뜨는 것 ─────────────────────────
def hullmesh(m, L, W, H, mt, low, sheer=.35, n=25, stern=.8, wl=.0):
    """배 몸통. 뱃머리가 +x, 물에 잠기는 선이 z = 0"""
    k = 13; v = []; q = []
    for i in range(n):
        t = i / (n - 1) * 2 - 1; w = W / 2 * (1 - max(0, t) ** 2.3) ** .75 * (1 - (1 - stern) * max(0, -t) ** 2); dk = H * (1 + sheer * max(0, t) ** 2 + sheer * .25 * max(0, -t) ** 2); kl = -.32 * H + 1.1 * H * max(0, t) ** 6
        for j in range(k): a = j / (k - 1) * 2 - 1; zz = kl + (dk - kl) * abs(a) ** 2.2; v.append((t * L / 2 + .06 * L * max(0, t) ** 2 * abs(a) ** 2, w * math.copysign(abs(a) ** .52, a), zz))
    f = [(i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1) for i in range(n - 1) for j in range(k - 1)]; lowf = lambda q: sum(v[i][2] for i in q) / 4 < wl; A, B = [p for p in f if lowf(p)], [p for p in f if not lowf(p)]; m.add(v, [(0, 0)] * len(v), A, low, True); m.add(v, [(0, 0)] * len(v), B + [tuple(range(k))[::-1]], mt, True)
    deck = [(v[i * k][0], v[i * k][1] * s, v[i * k][2] - .12 * H) for i in range(n) for s in (1, -1)]; m.add(deck, [(0, 0)] * len(deck), [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(n - 1)], 'plank')
    for s in (0, k - 1): tube(m, [v[i * k + s] for i in range(n)], [.05 * H] * n, 6, 'beam')

def sheet(m, a, b, c, d, belly, mt, n=14):
    """바람을 품은 돛. 네 귀퉁이 (a-b 아래, d-c 위)"""
    a, b, c, d = map(np.array, (a, b, c, d)); P = []
    for i in range(n + 1):
        for j in range(n + 1): u, v = j / n, i / n; p = (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + c * u) * v; P.append(tuple(p + np.array((0, belly * math.sin(math.pi * u ** .75) * math.sin(math.pi * min(1, .12 + v * .85)), 0))))
    m.add(P, [(0, 0)] * len(P), [(i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j) for i in range(n) for j in range(n)], mt, True)

def yacht(m):
    hullmesh(m, 11.5, 3.1, 1.25, 'hullY', 'hullY', .30, 31, .8, .34); m.box((.2, 0, 1.0), (4.2, 1.7, .72), 0, 'hull', taper=.86); [m.window((-1.1 + i * 1.0, -.80, 1.22), (0, -1), .62, .30, 'lamp1', 'beam', False) for i in range(3)]
    m.lathe(.9, 0, 1.0, [(.085, 0), (.06, 9), (.035, 13.6)], 10, 'hull'); tube(m, [(.9, 0, 2.35), (-4.7, 0, 2.30)], [.06, .05], 8, 'plank'); sheet(m, (-4.6, 0, 2.42), (.82, 0, 2.45), (.88, 0, 14.0), (.55, 0, 14.0), -.75, 'sail'); sheet(m, (1.5, 0, 2.0), (5.9, 0, 1.75), (1.12, 0, 12.4), (1.05, 0, 12.4), -.55, 'sailS')
    for a, b in (((5.95, 0, 1.6), (.95, 0, 13.4)), ((-5.6, 0, 1.4), (.9, 0, 14.5)), ((.8, 1.4, 1.2), (.9, 0, 10.5)), ((.8, -1.4, 1.2), (.9, 0, 10.5))): rope(m, a, b, .014)
    m.lathe(.9, 0, 14.55, [(.07, 0), (.09, .08), (.07, .24)], 6, 'fire'); bulb((-.4, -2.2, 1.6), 25, .2); bulb((-3, 0, 2.0), 22, .2)

def trawler(m):
    hullmesh(m, 9.6, 3.1, 1.35, 'hullT', 'hullT', .55, 31, .86, .30); m.box((-1.5, 0, 1.05), (3.0, 2.1, 2.05), 0, 'hull', taper=.95); m.box((-1.45, 0, 3.08), (3.6, 2.5, .14), 0, 'hullB'); [m.window((-2.4 + i * .92, -1.02, 2.02), (0, -1), .66, .66, 'lamp1', 'beam', False) for i in range(3)]; [m.window((-.05, -.55 + i * .55, 2.05), (1, 0), .44, .62, 'lamp1', 'beam', False) for i in range(3)]
    m.lathe(-1.9, 0, 3.2, [(.055, 0), (.03, 3.2)], 8, 'plank'); m.lathe(-1.9, 0, 6.3, [(.07, 0), (.10, .10), (.07, .28)], 6, 'fire'); m.lathe(2.1, 0, 1.0, [(.075, 0), (.05, 3.6)], 8, 'plank'); tube(m, [(2.1, 0, 1.9), (4.4, 0, 3.7)], [.05, .035], 6, 'plank'); rope(m, (2.1, 0, 4.5), (4.4, 0, 3.7), .014); rope(m, (4.4, 0, 3.7), (4.4, 0, 2.2), .014); rope(m, (-1.9, 0, 6.1), (2.1, 0, 4.5), .012); m.box((1.0, .1, 1.1), (1.1, 1.3, .55), .1, 'plank'); m.lathe(-3.7, .1, 1.05, [(.7, 0), (.62, .35), (.3, .55), (.05, .6)], 14, 'net'); [m.lathe(-3.3 + i * .55, -1.32, 1.22, [(.02, -.14), (.14, 0), (.02, .14)], 8, 'buoy') for i in range(4)]; bulb((-.2, -2.0, 2.4), 45, .2); bulb((2.6, 0, 3.0), 45, .15)

def buoy(m):
    m.lathe(0, 0, -.6, [(.75, 0), (1.18, .35), (1.24, .75), (1.18, 1.05), (.95, 1.12), (.1, 1.12)], 36, 'buoy'); tube(m, [(1.22 * math.cos(TAU * i / 36), 1.22 * math.sin(TAU * i / 36), .28) for i in range(37)], [.075] * 37, 6, 'beam'); q = [(.72 * math.cos(TAU * (i + .5) / 4 + .2), .72 * math.sin(TAU * (i + .5) / 4 + .2)) for i in range(4)]
    for i, (a, b) in enumerate(q):
        c, d = q[(i + 1) % 4]; tube(m, [(a, b, .5), (a * .34, b * .34, 3.5)], [.055, .045], 8, 'buoy')
        for h in (.28, .62): k = 1 - .66 * h; tube(m, [(a * k, b * k, .5 + 3 * h), (c * k, d * k, .5 + 3 * h)], [.032, .032], 6, 'buoy')
        k0, k1 = 1 - .66 * .28, 1 - .66 * .62; tube(m, [(a * k0, b * k0, 1.34), (c * k1, d * k1, 2.36)], [.022, .022], 5, 'buoy'); m.add([(a * k1, b * k1, 2.40), (c * k1, d * k1, 2.40), (c * .36, d * .36, 3.3), (a * .36, b * .36, 3.3)], [(0, 0)] * 4, [(0, 1, 2, 3)], 'hull')
    m.lathe(0, 0, 3.45, [(.42, 0), (.42, .08), (.1, .08)], 16, 'iron2'); m.lathe(0, 0, 3.52, [(.15, 0), (.20, .08), (.20, .40), (.08, .54)], 14, 'redlamp'); bulb((0, -.5, 3.75), 6, .15, (1, .2, .1))

def balloon(m, mts):
    n, k = 24, 26; prof = [(.62 + 0 * t, 0) for t in (0,)]; v = []
    for j in range(k + 1):
        t = j / k; h = 1.6 + 11.2 * t; rr = 5.4 * math.sin(math.pi * min(1, .06 + .94 * t ** .82)) ** .72 if t < 1 else .02; rr = max(rr, .62 * (1 - t))
        v += [(rr * (1 - .035 * (1 + math.cos(TAU * i * n / (n * 6) * 1. * 1)) / 2 * (i % 6 == 0)) * math.cos(TAU * i / (n * 6)), rr * (1 - .03 * (i % 6 == 0)) * math.sin(TAU * i / (n * 6)), h) for i in range(n * 6)]
    w = n * 6
    for c, mt in enumerate(mts): m.add(v, [(0, 0)] * len(v), [(j * w + i, j * w + (i + 1) % w, (j + 1) * w + (i + 1) % w, (j + 1) * w + i) for j in range(k) for i in range(w) if (i // 6) % len(mts) == c], mt, True)
    m.box((0, 0, -1.6), (1.35, 1.1, 1.0), .3, 'wicker'); tube(m, [(.68 * math.cos(a) * 1.0, .56 * math.sin(a), -.58) for a in np.linspace(0, TAU, 20)], [.06] * 20, 6, 'beam')
    for a in range(4): c, s = math.cos(a * 1.571 + .9), math.sin(a * 1.571 + .9); rope(m, (.55 * c, .5 * s, -.6), (.66 * c, .66 * s, 1.75), .018, 'beam')
    m.lathe(0, 0, .3, [(.10, 0), (.16, .3), (.03, 1.2)], 8, 'fire'); bulb((0, 0, 5), 900, 1.2); bulb((0, -1.4, .6), 25, .2)

def float_(m):
    m.box((0, 0, .02), (.62, .62, .10), .4, 'plank'); m.box((0, 0, .12), (.44, .44, .62), .4, 'paper', taper=1.1); [m.box((.235 * math.cos(a), .235 * math.sin(a), .12), (.03, .03, .64), a, 'beam') for a in np.linspace(0, TAU, 5)[:-1] + .4 + .785]; bulb((0, -.7, .4), 8, .2)

def whale(m):
    n, k = 40, 22; v = []
    for i in range(n):
        t = i / (n - 1); x = 7.2 - 14 * t; rr = 1.55 * math.sin(math.pi * min(1, .10 + .90 * t ** .72)) ** .62 * (1 - .52 * t ** 2.2); zc = -.2 - 1.2 * max(0, t - .55) ** 1.6
        v += [(x, rr * math.cos(TAU * j / k) * 1.08, zc + rr * math.sin(TAU * j / k) * (.92 if math.sin(TAU * j / k) > 0 else .8)) for j in range(k)]
    m.add(v, [(0, 0)] * len(v), [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(n - 1) for j in range(k)] + [tuple(range(k))], 'skin', True); f = [(-1.7, .10, .55), (-1.7, -.10, .55), (-3.7, .08, .10), (-3.7, -.08, .10), (-3.35, 0, 1.25)]; m.add(f, [(0, 0)] * 5, [(0, 2, 4), (1, 4, 3), (0, 4, 1)], 'skin')

def farisle(kind, seed):
    """먼 섬. 가로 200m 쯤"""
    s = seed * 3.1
    def H(x, y):
        x, y = np.asarray(x, float), np.asarray(y, float); d = np.sqrt((x / 98) ** 2 + (y / 48) ** 2) + .55 * (fbm(x / 60 + s, y / 60, 5, seed) - .5); e = np.clip(1 - d, -.2, 1); rg = ridged(x / 46 + s, y / 46, 7, seed + 1)
        if kind == 'hills': return 56 * e ** 1. * (e > 0) * (.45 + .85 * rg) + (2 + 13 * smooth(.35, .8, fbm(x / 26 + s, y / 26, 4, seed + 4))) * smooth(0, .10, e) - 4 * (1 - smooth(-.06, .0, e))
        if kind == 'cone': q = np.hypot(x + 12, y * 1.1); return np.maximum(74 * np.exp(-q / 40) * (.92 + .28 * rg) - 7, 34 * np.clip(e, 0, 1) * (.4 + .8 * rg)) * (e > -.1) - 3 * (e <= 0)
        if kind == 'mesa': k = e + .34 * (rg - .5) + .16 * (fbm(x / 14 + s, y / 14, 5, seed + 3) - .5); u = fbm(x / 70 + s, y / 70, 3, seed + 5); return (14 + 34 * u) * smooth(.12, .30, k) + 16 * smooth(-.02, .16, k) + 24 * smooth(.30, .62, k) * (.35 + rg) - 5
        h = -6. * np.ones_like(x); r = random.Random(seed)
        for i in range(13):
            a, b, q, t = -84 + 168 * (i + r.uniform(.1, .9)) / 13, r.uniform(-26, 26), r.uniform(9, 19), r.uniform(18, 66) * (1 - .35 * abs(i / 6 - 1)); wob = .62 + .8 * fbm(x / 11 + a, y / 11, 5, seed + i); dd = np.hypot((x - a) * (1 + .5 * r.random()), y - b) / (q * wob); h = np.maximum(h, t * (1 - np.clip(dd, 0, 1.6) ** 2.6) + 13 * (rg - .5) * smooth(1.2, .3, dd))
        return h
    ground_ = {'hills': (.20, .19, .17), 'cone': (.13, .125, .125), 'mesa': (.36, .26, .19), 'pillars': (.27, .265, .25)}[kind]
    def f(N):
        P = N.pos(); up = N.sep(N.new('NewGeometry', 'Normal'), 2); a, b = N.noise(.035, 8.), N.noise(.35, 7.); r = N.mix(N.range(N.noise(1., 6., N.scaled(P, (.03, .03, .30))), .35, .66), ground_, tuple(v * .5 for v in ground_)); g = N.mix(N.range(b, .35, .7), (.050, .080, .026), (.095, .120, .042)); s_ = N.range(N.math('ADD', up, N.math('MULTIPLY', N.math('SUBTRACT', b, .5), .5)), .52, .74); s_ = N.math('MULTIPLY', s_, N.range(N.sep(P, 2), 2., 6.)); c = N.mix(s_, r, g); return c, N.diffuse(c, .95, N.bump(N.math('ADD', a, b), .9, 1.6), .1)
    mat('far', f); X, Y = np.meshgrid(np.linspace(-125, 125, 1200), np.linspace(-62, 62, 600)); grid('far', X, Y, H(X, Y), 'far'); rng = np.random.default_rng(seed); x, y = rng.uniform(-115, 115, 60000), rng.uniform(-60, 40, 60000); h = H(x, y); s2 = np.hypot(H(x + 1, y) - H(x - 1, y), H(x, y + 1) - H(x, y - 1)) / 2; karst = kind == 'pillars'; ok = (h > 5) & (s2 < (3.6 if karst else 1.3)) & (rng.random(60000) < smooth(.35, .6, fbm(x / 16, y / 16, 4, seed + 9))); x, y, h = x[ok], y[ok], h[ok]
    kit.material('leaf', flat((.055, .085, .028), .7, .2, .35, .3)); t = [tree(i, k, 1200).object(f't{i}', False) for i, k in enumerate(('oak', 'oak', 'oak', 'pine'))]; scatter('wood', np.stack([x, y, h - .5], 1), rng.uniform(0, 6, len(x)), rng.uniform(*((2.2, 4.6) if karst else (4, 8)), len(x)), rng.integers(0, 4, len(x)), t)

# ── 구름 ──────────────────────────────────────────────────
def noise3(p, seed):
    g = np.random.default_rng(seed).random((32, 32, 32), dtype=np.float32); i = np.floor(p).astype(np.int32); f = (p - i).astype(np.float32); f = f * f * f * (f * (f * 6 - 15) + 10); i &= 31; j = (i + 1) & 31; x, y, z = f[..., 0], f[..., 1], f[..., 2]
    e = lambda a, b, c: g[(i, j)[a][..., 0], (i, j)[b][..., 1], (i, j)[c][..., 2]]
    return ((e(0, 0, 0) * (1 - x) + e(1, 0, 0) * x) * (1 - y) + (e(0, 1, 0) * (1 - x) + e(1, 1, 0) * x) * y) * (1 - z) + ((e(0, 0, 1) * (1 - x) + e(1, 0, 1) * x) * (1 - y) + (e(0, 1, 1) * (1 - x) + e(1, 1, 1) * x) * y) * z

def cumulus(seed, wide, tall):
    """뭉게구름 한 덩이: 겹친 덩어리에 크기가 다른 봉우리를 얹고 밑은 고르게 눌러 둔다"""
    import openvdb, tempfile, os
    r = random.Random(seed); d = .42; nx, ny, nz = int(wide / d), int(44 / d), int((tall + 10) / d); g = np.stack(np.meshgrid((np.arange(nx) + .5) * d - wide / 2, (np.arange(ny) + .5) * d - 22, (np.arange(nz) + .5) * d - 3, indexing='ij'), -1).astype(np.float32); f = np.full(g.shape[:3], -9., np.float32); L = []
    n = r.randint(6, 8)
    for k in range(n):
        t = (k + .5) / n * 2 - 1 + r.gauss(0, .06); m = max(0, 1 - abs(t) ** 1.7); q = 5.2 + 8.5 * m * r.uniform(.75, 1.1); x = t * (wide / 2 - 11); L.append((x, r.uniform(-4, 4), q * .45, q)); h = q
        while h < tall * m * r.uniform(.7, 1.05): e = q * r.uniform(.55, .82); L.append((x + r.uniform(-.6, .6) * q, r.uniform(-5, 5), h, e)); h += e * r.uniform(.55, .85); x += r.gauss(0, 1.6)
    for x, y, z, q in L: f = np.maximum(f, q - np.sqrt((g[..., 0] - x) ** 2 + (g[..., 1] - y) ** 2 + (g[..., 2] - z) ** 2))
    warp = np.stack([noise3(g / 13 + 5 * i, seed + i) for i in range(3)], -1) * 6
    for k, (s, a) in enumerate(((8.5, 3.6), (4.1, 2.5), (1.9, 1.5), (.95, .75))): f += a * (np.abs(noise3((g + warp) / s, seed + 10 + k) * 2 - 1) - .42)
    base = g[..., 2] - 1.2 - 2.2 * noise3(g / 7, seed + 30); D = np.clip(f / 2.2, 0, 1) ** 1.3 * np.clip(base / 2.4, 0, 1); grid_ = openvdb.FloatGrid(); grid_.copyFromArray(D.astype(np.float32)); grid_.name = 'density'; grid_.transform = openvdb.createLinearTransform(d); p = os.path.join(tempfile.mkdtemp(), 'c.vdb'); openvdb.write(p, grids=[grid_])
    v = bpy.data.volumes.new('cloud'); v.filepath = p; o = bpy.data.objects.new('cloud', v); o.location = (-wide / 2, -22, -3); bpy.context.scene.collection.objects.link(o); m = bpy.data.materials.new('cloud'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); q = t.nodes.new('ShaderNodeVolumePrincipled'); q.inputs['Color'].default_value = (1, 1, 1, 1); q.inputs['Density'].default_value = .62; q.inputs['Anisotropy'].default_value = .35; t.links.new(q.outputs[0], t.nodes.new('ShaderNodeOutputMaterial').inputs['Volume']); v.materials.append(m)
CLOUDS = {'cloud-1': (3, 92, 34), 'cloud-2': (8, 100, 25), 'cloud-3': (15, 74, 40), 'cloud-4': (22, 88, 20), 'cloud-5': (31, 60, 22), 'cloud-6': (47, 96, 30)}

PAL = {**STYLE['chalk'], 'stripe': PAINT['red'], 'roof': (.33, .125, .065), 'door': PAINT['teal']}
# 이름: (모형, 카메라 자리, 담는 범위 [왼쪽, 오른쪽, 아래, 위] 미터, 가로 픽셀)
THINGS = {
    'yacht': (yacht, (0, -150, 7), (-6.6, 6.9, -1., 15.4), 560), 'trawler': (trawler, (0, -110, 7.4), (-5.6, 6., -.9, 7.), 560), 'buoy': (buoy, (0, -47, 7.4), (-1.6, 1.6, -.95, 4.3), 380), 'float': (float_, (0, -30, 5), (-.5, .5, -.12, .92), 160),
    'balloon-a': (lambda m: balloon(m, ('b1', 'b2')), (0, -150, -26), (-5.9, 5.9, -2., 13.4), 460), 'balloon-b': (lambda m: balloon(m, ('b3', 'b2')), (0, -150, -26), (-5.9, 5.9, -2., 13.4), 460), 'whale': (whale, (0, -100, 7), (-7.4, 7.7, -2., 2.4), 560), 'sails': (lambda m: m.__dict__.update(sails().__dict__), (0, -90, 0), (-6.9, 6.9, -6.9, 6.9), 640),
    'far-hills': ('hills', 3), 'far-cone': ('cone', 5), 'far-mesa': ('mesa', 7), 'far-pillars': ('pillars', 4),
}
def thing(name):
    if name in CLOUDS: c = CLOUDS[name]; kit.common(); cumulus(*c); return {'eye': (0, -800, -110), 'box': (-c[1] / 2 - 1, c[1] / 2 + 1, -4, c[2] + 9), 'px': 640, 'info': {}, 'cloud': True}
    T = THINGS[name]; materials(PAL)
    if name.startswith('far'): farisle(*T); eye = (0, -860., 7.4); return {'eye': eye, 'box': (-118, 118, -5, 84), 'px': 1100, 'info': {}}
    m = Mesh(); T[0](m); m.object(name); return {'eye': T[1], 'box': T[2], 'px': T[3], 'info': {}}
