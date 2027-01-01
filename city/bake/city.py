"""미래 도시 세 장면: 고층 지구, 하늘 승강기, 강변. 단위는 미터, z 가 위, 카메라는 +y 를 본다. 물 높이는 z = 0.
찍는 방법은 fantasy/bake/render.py 와 같다."""
import bpy, math, random, json, os
import numpy as np
from mathutils import Matrix
import kit
from kit import Mesh, Nodes, MATS, TAU, fbm, ridged, smooth, scatter, tree, grid, fan, Vector

# ── 재질 ──────────────────────────────────────────────────
# MASK: 물(R), 눈이 쌓이는 윗면(G), 불빛(B)
def mat(name, f, water=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = Nodes(t); color, shader = f(N)
    t.links.new(shader, t.nodes.new('ShaderNodeOutputMaterial').inputs[0]); up = N.range(N.sep(N.new('NewGeometry', 'Normal'), 2), *((-.6, .9) if name.startswith('leaf') else (.45, .85)))
    c = t.nodes.new('ShaderNodeCombineXYZ'); N.put(c.inputs[0], water); N.put(c.inputs[1], up if not water else 0.)
    for aov, v in (('ALB', color), ('MASK', c.outputs[0])): n = t.nodes.new('ShaderNodeOutputAOV'); n.aov_name = aov; N.put(n.inputs['Color'], v)
    m.cycles.emission_sampling = 'FRONT' if name == 'lampW' else 'NONE' # 창문 수십만 개를 조명으로 하나하나 세지 않는다. 맞은 빛만 더한다
    MATS[name] = m

def rand(N, *v):
    """칸마다 다른 난수"""
    c = N.t.nodes.new('ShaderNodeCombineXYZ'); [N.put(c.inputs[i], q) for i, q in enumerate(v)]; w = N.t.nodes.new('ShaderNodeTexWhiteNoise'); w.noise_dimensions = '3D'; N.t.links.new(c.outputs[0], w.inputs[0]); return w.outputs[0], w.outputs[1]

def facade(tint, frame, pw=1.6, fh=4., slab=.2, mull=.05, lit=.34, warm=(1., .62, .30), cool=(.72, .86, 1.), coolness=.3, power=1.5, gloss=.34, rough=.05, wobble=.016, spandrel=None):
    """유리와 창틀. uv 는 미터: 가로 pw 마다 창틀, 세로 fh 마다 층. 칸마다 기울기와 커튼, 불빛이 조금씩 다르다"""
    def f(N):
        M = N.math; uv = N.new('UVMap'); U, Vv = N.sep(uv, 0), N.sep(uv, 1); u, v = M('DIVIDE', U, pw), M('DIVIDE', Vv, fh); iu, iv, fu, fv = M('FLOOR', u), M('FLOOR', v), M('FRACT', u), M('FRACT', v); obj = N.new('ObjectInfo', 'Random')
        fr = M('MAXIMUM', M('LESS_THAN', fv, slab), M('LESS_THAN', fu, mull)); r1, c1 = rand(N, iu, iv, obj); r2, _ = rand(N, M('FLOOR', M('DIVIDE', iu, 3)), iv, M('ADD', obj, 7.)); r3, _ = rand(N, 3.3, iv, M('ADD', obj, 13.)); r4, _ = rand(N, M('FLOOR', M('DIVIDE', iu, 3)), iv, M('ADD', obj, 23.))
        # 유리: 가까이서는 안이 비치고, 비스듬하면 하늘이 비친다
        nrm = N.t.nodes.new('ShaderNodeVectorMath'); nrm.operation = 'MULTIPLY_ADD'; N.put(nrm.inputs[0], c1); nrm.inputs[1].default_value = (wobble * 2,) * 3; o = N.t.nodes.new('ShaderNodeVectorMath'); o.operation = 'ADD'; N.put(o.inputs[0], N.new('NewGeometry', 'Normal')); o.inputs[1].default_value = (-wobble,) * 3; N.put(nrm.inputs[2], o.outputs[0]); nn = N.t.nodes.new('ShaderNodeVectorMath'); nn.operation = 'NORMALIZE'; N.put(nn.inputs[0], nrm.outputs[0]); n = nn.outputs[0]
        inside = N.mix(N.range(r1, .35, .95, 0, .8), tint, tuple(min(1, k * 2.2 + .06) for k in tint)); fres = N.new('LayerWeight', 1, Blend=.42, Normal=n); refl = N.new('BsdfGlossy', Color=(.93, .96, 1.), Roughness=rough, Normal=n); glass = N.new('MixShader', i0=M('ADD', gloss, M('MULTIPLY', fres, 1 - gloss), clamp=True), i1=N.diffuse(inside, .5, None, .2), i2=refl)
        body = N.mix(N.range(N.noise(.06, 5.), .35, .7, 0, .25), frame, tuple(k * .62 for k in frame)); wall = N.diffuse(body if spandrel is None else N.mix(M('LESS_THAN', fv, slab), body, spandrel), .42, None, .4)
        own = M('MULTIPLY', lit, N.range(M('FRACT', M('MULTIPLY', obj, 17.3)), 0, 1, .28, 1.15)); on = M('MAXIMUM', M('LESS_THAN', r2, own), M('LESS_THAN', r3, M('MULTIPLY', own, .22))); k = M('MULTIPLY', M('MULTIPLY', on, M('SUBTRACT', 1., fr)), M('MULTIPLY', M('ADD', .10, M('MULTIPLY', M('POWER', r1, 2.2), 1.25)), N.range(fv, slab, 1., .35, 1.2)))
        col = N.mix(M('LESS_THAN', r4, coolness), warm, cool); em = N.new('Emission', Color=col, Strength=M('MULTIPLY', M('MULTIPLY', kit.LAMP(N), k), power))
        return N.mix(fr, inside, body), N.new('AddShader', i0=N.new('MixShader', i0=fr, i1=glass, i2=wall), i1=em)
    return f

def light(rgb, power, base=(.5, .5, .5)): return lambda N: (base, N.new('AddShader', i0=N.diffuse(base, .4), i1=N.new('Emission', Color=rgb, Strength=N.math('MULTIPLY', kit.LAMP(N), power))))
def paint(c, rough=.5, spec=.4, grime=.25): return lambda N: ((k := N.mix(N.range(N.noise(.05, 6.), .35, .7, 0, grime), c, tuple(q * .55 for q in c))), N.diffuse(k, rough, None, spec))

def solar(N):
    uv = N.new('UVMap'); M = N.math; a = M('LESS_THAN', M('FRACT', M('DIVIDE', N.sep(uv, 0), 1.1)), .05); b = M('LESS_THAN', M('FRACT', M('DIVIDE', N.sep(uv, 1), 1.8)), .04); e = M('MAXIMUM', a, b); c = N.mix(e, (.012, .02, .05), (.45, .48, .5)); return c, N.new('MixShader', i0=.12, i1=N.diffuse(c, .3), i2=N.new('BsdfGlossy', Color=(.8, .88, 1.), Roughness=.08))

def lawn(N): c = N.mix(N.range(N.noise(.05, 6.), .35, .68), (.045, .075, .022), (.10, .12, .04)); c = N.mix(N.range(N.noise(.7, 6.), .4, .7, 0, .5), c, (.03, .05, .015)); return c, N.diffuse(c, .95)

STREET = {'rot': 0., 'bx': 120., 'by': 96., 'rw': 24., 'ox': 0., 'oy': 0., 'power': 1.}
def street(N):
    """도로와 인도. 불빛은 가로등과 차에서 번진 빛"""
    M, S = N.math, STREET; P = N.new('Attribute', 'Vector', _set={'attribute_name': 'flat'}) if S.get('flat') else N.pos(); c, s = math.cos(S['rot']), math.sin(S['rot']); x = M('ADD', M('ADD', M('MULTIPLY', N.sep(P, 0), c), M('MULTIPLY', N.sep(P, 1), s)), S['ox']); y = M('ADD', M('ADD', M('MULTIPLY', N.sep(P, 0), -s), M('MULTIPLY', N.sep(P, 1), c)), S['oy'])
    dx = M('MULTIPLY', M('ABSOLUTE', M('SUBTRACT', M('FRACT', M('DIVIDE', x, S['bx'])), .5)), S['bx']); dy = M('MULTIPLY', M('ABSOLUTE', M('SUBTRACT', M('FRACT', M('DIVIDE', y, S['by'])), .5)), S['by']) # 0 이면 길 한가운데
    h = S['rw'] / 2; rx, ry = M('LESS_THAN', dx, h - 4), M('LESS_THAN', dy, h - 4); road = M('MAXIMUM', rx, ry); lane = M('MAXIMUM', M('MULTIPLY', rx, M('LESS_THAN', M('ABSOLUTE', M('SUBTRACT', M('FRACT', M('DIVIDE', dx, 3.4)), .5)), .035)), M('MULTIPLY', ry, M('LESS_THAN', M('ABSOLUTE', M('SUBTRACT', M('FRACT', M('DIVIDE', dy, 3.4)), .5)), .035)))
    k = N.mix(N.range(N.noise(.09, 6.), .3, .7), (.045, .047, .052), (.075, .077, .082)); k = N.mix(lane, k, (.42, .42, .40)); pave = N.mix(N.range(N.noise(.06, 5.), .35, .7), (.20, .195, .18), (.13, .128, .12)); col = N.mix(road, pave, k)
    # 가로등: 24미터마다 둥근 빛
    lx, ly = M('ABSOLUTE', M('SUBTRACT', M('FRACT', M('DIVIDE', y, 24.)), .5)), M('ABSOLUTE', M('SUBTRACT', M('FRACT', M('DIVIDE', x, 24.)), .5)); near = M('MINIMUM', M('ADD', M('ABSOLUTE', M('SUBTRACT', dx, h - 3)), M('MULTIPLY', lx, 24.)), M('ADD', M('ABSOLUTE', M('SUBTRACT', dy, h - 3)), M('MULTIPLY', ly, 24.))); pool = N.range(near, 11., 0., 0., 1.); glow = M('ADD', M('MULTIPLY', pool, .55), M('MULTIPLY', road, .10))
    return col, N.new('AddShader', i0=N.diffuse(col, .55, None, .4), i1=N.new('Emission', Color=(1., .66, .34), Strength=M('MULTIPLY', M('MULTIPLY', kit.LAMP(N), glow), S['power'])))

def pave(N):
    """산책로 바닥: 가로로 긴 돌판, 판마다 색이 조금씩 다르고 이음매가 보인다"""
    M, P = N.math, N.pos(); y = M('DIVIDE', N.sep(P, 1), .6); row = M('FLOOR', y); x = M('ADD', M('DIVIDE', N.sep(P, 0), 1.8), M('MULTIPLY', row, .37)); r, _ = rand(N, M('FLOOR', x), row, 1.); j = M('MAXIMUM', M('LESS_THAN', M('FRACT', x), .012), M('LESS_THAN', M('FRACT', y), .035)); c = N.mix(r, (.17, .16, .145), (.29, .275, .25)); c = N.mix(N.range(N.noise(.35, 6.), .4, .7, 0, .45), c, (.11, .105, .095)); c = N.mix(j, c, (.05, .048, .045)); return c, N.diffuse(c, .6, None, .35)

def forest(N):
    """먼 산의 숲: 나무 하나하나의 결과 골짜기의 그늘, 드문드문 드러난 바위"""
    crown = N.noise(.022, 3.); clump = N.noise(.0045, 6.); c = N.mix(N.range(crown, .36, .64), (.010, .020, .010), (.050, .075, .026)); c = N.mix(N.range(clump, .40, .66, 0, .6), c, (.075, .085, .032)); steep = N.range(N.sep(N.new('NewGeometry', 'Normal'), 2), .70, .50)
    c = N.mix(N.math('MULTIPLY', steep, N.range(N.noise(.012, 6.), .45, .60)), c, (.13, .12, .10)); return c, N.diffuse(c, .95, N.bump(crown, 1., 14.))

def materials():
    W, G = (.70, .71, .72), (.30, .32, .35)
    mat('sky1', facade((.035, .06, .085), (.55, .57, .60), 1.5, 4., .14, .06, .30, coolness=.35)); mat('sky2', facade((.03, .065, .07), (.20, .22, .24), 1.5, 4., .10, .05, .26, coolness=.5, gloss=.42)); mat('sky3', facade((.05, .06, .075), (.74, .73, .70), 3., 4., .30, .09, .34, coolness=.2)); mat('sky4', facade((.075, .055, .04), (.42, .33, .25), 1.5, 4., .18, .10, .34, coolness=.12, gloss=.36))
    mat('band', facade((.05, .065, .08), W, 3., 3.8, .46, .02, .36, coolness=.18, gloss=.28)); mat('grid', facade((.05, .06, .07), (.66, .64, .60), 3.2, 3.6, .30, .28, .36, coolness=.15, gloss=.22)); mat('brick2', facade((.05, .055, .06), (.42, .26, .19), 3.2, 3.6, .34, .36, .38, coolness=.1, gloss=.2)); mat('sand', facade((.05, .055, .06), (.58, .50, .40), 2.8, 3.6, .32, .32, .38, coolness=.12, gloss=.2)); mat('lobby', facade((.10, .10, .09), (.5, .48, .45), 3., 9., .08, .05, .9, power=2.6, coolness=.12))
    mat('white', paint((.60, .605, .61), .38, .5, .18)); mat('bronze', lambda N: ((.36, .25, .16), N.new('BsdfGlossy', Color=(.42, .29, .19), Roughness=.34))); mat('grey', paint((.36, .38, .40), .5)); mat('pave', pave); mat('dark', paint((.07, .075, .085), .4, .5)); mat('steel', lambda N: ((.6, .62, .65), N.new('BsdfGlossy', Color=(.62, .65, .69), Roughness=.28))); mat('roof', paint((.33, .33, .33), .8, .2, .5)); mat('stone', paint((.42, .40, .37), .8, .2, .5)); mat('wood2', paint((.30, .19, .11), .6, .3, .4)); mat('solar', solar); mat('lawn', lawn); mat('street', street)
    mat('lineW', light((1., .80, .55), 5.)); mat('lineD', light((1., .74, .46), 1.1)); mat('lineC', light((.45, .82, 1.), 4.)); mat('lineR', light((1., .16, .10), 9., (.3, .05, .04))); mat('lampW', light((1., .72, .42), 16.)); mat('water', lambda N: ((.02, .04, .05), N.diffuse((.02, .035, .045), .2)), 1.)
    mat('leafA', lambda N: ((c := N.mix(N.range(N.noise(.11, 4.), .35, .68), (.045, .085, .018), (.10, .125, .03))), N.diffuse(c, .8, None, .2, .35))); mat('leafB', lambda N: ((c := N.mix(N.range(N.noise(.13, 4.), .35, .68), (.06, .10, .025), (.17, .155, .035))), N.diffuse(c, .8, None, .2, .35)))
    MATS['leaf'] = MATS['leafB']; mat('hill', forest)
    def river(N): n = N.bump(N.math('ADD', N.noise(.05, 4.), N.math('MULTIPLY', N.noise(.4, 3.), .25)), .16, 1.2); return (.02, .04, .05), N.new('MixShader', i0=N.math('ADD', .16, N.math('MULTIPLY', N.new('LayerWeight', 1, Blend=.3), .84), clamp=True), i1=N.diffuse((.018, .05, .062), .3), i2=N.new('BsdfGlossy', Color=(.9, .95, 1.), Roughness=.16, Normal=n))
    def cliff(N): s_ = N.noise(1., 6., N.scaled(N.pos(), (.02, .02, .11))); c = N.mix(N.range(s_, .35, .66), (.085, .068, .055), (.24, .20, .165)); return c, N.diffuse(c, .95, N.bump(N.noise(.09, 7.), 1., 5.))
    def turf(N): c = N.mix(N.range(N.noise(.9, 6.), .35, .68), (.030, .034, .014), (.085, .078, .034)); return c, N.diffuse(c, .98, N.bump(N.noise(7., 5.), .6, .06))
    def road2(N): M, P = N.math, N.new('Attribute', 'Vector', _set={'attribute_name': 'flat'}); c = N.mix(N.range(N.noise(.03, 6., P), .35, .7), (.060, .062, .066), (.115, .114, .112)); v = N.new('TexVoronoi', 0, Vector=P, Scale=1 / 15.); dot = N.range(v, .26, .0); big = N.range(N.noise(.0016, 4., P), .35, .65, .35, 1.); return c, N.new('AddShader', i0=N.diffuse(c, .7, None, .3), i1=N.new('Emission', Color=(1., .60, .28), Strength=M('MULTIPLY', M('MULTIPLY', kit.LAMP(N), big), M('ADD', .022, M('MULTIPLY', M('POWER', dot, 2.), 2.4)))))
    mat('road2', road2); mat('pave2', paint((.20, .19, .175), .8, .2, .4)); mat('grass2', lawn); mat('roofG', paint((.085, .20, .125), .7, .25, .5)); mat('roofR', paint((.30, .115, .07), .8, .2, .4)); mat('roofD', paint((.13, .135, .145), .8, .2, .4)); mat('roofW', paint((.52, .52, .50), .7, .2, .5))
    mat('brick3', facade((.05, .055, .06), (.30, .17, .12), 3.2, 3.2, .36, .40, .40, coolness=.1, gloss=.2)); mat('pale2', facade((.05, .055, .06), (.66, .60, .50), 3.2, 3.2, .36, .38, .40, coolness=.12, gloss=.2)); mat('apt1', facade((.06, .07, .08), (.74, .72, .67), 4.2, 3., .34, .22, .52, coolness=.22, gloss=.2)); mat('apt2', facade((.06, .07, .08), (.62, .60, .57), 3.8, 3., .36, .26, .50, coolness=.25, gloss=.2))
    mat('river', river, 1.); mat('cliff', cliff); mat('turf', turf); mat('dry', lambda N: ((c := N.mix(N.noise(3., 2.), (.055, .065, .022), (.20, .165, .075))), N.diffuse(c, .8, None, .2, .35)))
    for n, c in (('coat', (.055, .07, .10)), ('trouser', (.045, .043, .042)), ('shoe', (.34, .33, .31)), ('skin', (.50, .31, .22)), ('hair', (.014, .012, .011)), ('bag', (.42, .13, .05))): mat(n, paint(c, .8, .25, .15))

# ── 건물 ──────────────────────────────────────────────────
def outline(kind, n=64, k=4.):
    """반지름 1 안팎의 평면 모양"""
    a = np.linspace(0, TAU, n, endpoint=False) + TAU / n / 2; c, s = np.cos(a), np.sin(a)
    if kind == 'super': r = (np.abs(c) ** k + np.abs(s) ** k) ** (-1 / k)
    elif kind == 'tri': r = 1 / (1 + .20 * np.cos(3 * a)) * .98
    elif kind == 'lens': return np.stack([1.25 * np.sign(c) * np.abs(c) ** .92, .62 * np.sign(s) * np.abs(s) ** 1.05], 1)
    elif kind == 'petal': r = 1 + .11 * np.cos(5 * a)
    else: r = np.ones(n)
    return np.stack([r * c, r * s], 1)

def loft(m, out, prof, name, cap='roof', smoothed=True, x=0, y=0, pw=1.5):
    """평면 out 을 높이마다 (높이, 크기, 돌린 각, 옆으로 민 x, y)로 쌓는다"""
    n = len(out); per = np.r_[0, np.cumsum(np.linalg.norm(np.roll(out, -1, 0) - out, axis=1))]; R0 = max(p[1] for p in prof); L = max(1, round(per[-1] * R0 / pw)) * pw; u = per / per[-1] * L; v, uv = [], []
    for z, r, t, dx, dy in prof:
        c, s = math.cos(t), math.sin(t); q = np.stack([(out[:, 0] * c - out[:, 1] * s) * r + x + dx, (out[:, 0] * s + out[:, 1] * c) * r + y + dy, np.full(n, float(z))], 1); v.append(np.r_[q, q[:1]]); uv.append(np.stack([u, np.full(n + 1, float(z))], 1))
    w = n + 1; m.add(np.concatenate(v), np.concatenate(uv), [(i * w + k, i * w + k + 1, (i + 1) * w + k + 1, (i + 1) * w + k) for i in range(len(prof) - 1) for k in range(n)], name, smoothed)
    if cap: m.add(v[-1][:-1], v[-1][:-1, :2], [tuple(range(n))], cap)

def at(prof, z):
    zs = [p[0] for p in prof]; return tuple(float(np.interp(z, zs, [p[i] for p in prof])) for i in range(1, 5))

def slabs(m, out, prof, z0, z1, step, over, th=.5, name='white', x=0, y=0):
    z = z0
    while z < z1: r, t, dx, dy = at(prof, z); loft(m, out, [(z, r, t, dx, dy), (z, r + over, t, dx, dy), (z + th, r + over, t, dx, dy), (z + th, r, t, dx, dy)], name, None, False, x, y); z += step

def fins(m, out, prof, name, every=2, d=.7, w=.22, x=0, y=0):
    """세로 날개"""
    n = len(out); zs = [p[0] for p in prof]
    for i in range(0, n, every):
        v = []
        for z, r, t, dx, dy in prof:
            c, s = math.cos(t), math.sin(t); p = np.array([out[i, 0] * c - out[i, 1] * s, out[i, 0] * s + out[i, 1] * c]); e = p / np.linalg.norm(p); q = np.array([-e[1], e[0]]) * w / 2; b = p * r + (x + dx, y + dy); v += [(*(b - q), z), (*(b + e * d - q), z), (*(b + e * d + q), z), (*(b + q), z)]
        m.add(v, [(0, 0)] * len(v), [(j * 4 + a, j * 4 + (a + 1) % 4, j * 4 + 4 + (a + 1) % 4, j * 4 + 4 + a) for j in range(len(prof) - 1) for a in range(3)] + [tuple(range(len(v) - 4, len(v)))], name)

def tube(m, pts, r, name, seg=6):
    pts = [Vector(p) for p in pts]; v = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); o = d.orthogonal().normalized(); q = d.cross(o); v += [tuple(p + (o * math.cos(TAU * k / seg) + q * math.sin(TAU * k / seg)) * r) for k in range(seg)]
    m.add(v, [(0, 0)] * len(v), [(i * seg + k, i * seg + (k + 1) % seg, i * seg + seg + (k + 1) % seg, i * seg + seg + k) for i in range(len(pts) - 1) for k in range(seg)], name, True)

def diagrid(m, out, prof, name, bays=12, rows=10, r=.45, x=0, y=0):
    n = len(out); z0, z1 = prof[0][0], prof[-1][0]
    def P(a, z): R, t, dx, dy = at(prof, z); i = a % 1 * n; j = int(i); q = out[j % n] * (1 - i + j) + out[(j + 1) % n] * (i - j); c, s = math.cos(t), math.sin(t); return ((q[0] * c - q[1] * s) * (R + .4) + x + dx, (q[0] * s + q[1] * c) * (R + .4) + y + dy, z)
    for b in range(bays):
        for sg in (1, -1): tube(m, [P(b / bays + sg * k / 4 / bays, z0 + (z1 - z0) * k / (rows * 4)) for k in range(rows * 4 + 1)], r, name, 4)

def green(m, x, y, z, w, d, rot, r, trees):
    """옥상 정원: 풀과 나무 자리"""
    m.box((x, y, z), (w, d, .7), rot, 'lawn'); c, s = math.cos(rot), math.sin(rot)
    for _ in range(int(w * d / 34) + 1): a, b = r.uniform(-.44, .44) * w, r.uniform(-.44, .44) * d; trees.append((x + a * c - b * s, y + a * s + b * c, z + .6, r.uniform(4.5, 8.5)))

def crown(m, x, y, z, R, r, mast=True):
    """지붕 위의 기계실과 안테나"""
    for _ in range(r.randint(2, 4)): a, q = r.uniform(0, TAU), r.uniform(0, .45) * R; m.box((x + q * math.cos(a), y + q * math.sin(a), z), (R * r.uniform(.25, .55), R * r.uniform(.2, .45), r.uniform(2.5, 6)), r.choice([0, .3]), r.choice(['grey', 'white', 'dark']))
    if mast: h = R * r.uniform(1.2, 2.4); m.lathe(x, y, z, [(.7, 0), (.5, h * .5), (.12, h)], 6, 'steel'); m.lathe(x, y, z + h, [(.5, 0), (.5, .9), (.05, 1.2)], 6, 'lineR')

def building(seed, kind, H, R, fine=True):
    """건물 한 채. 원점이 바닥 한가운데. (메시, 나무 자리)"""
    r = random.Random(seed); m, T = Mesh(), []; skin = r.choice(['sky1', 'sky2', 'sky3', 'sky4', 'sky1', 'sky2']); trim = r.choice(['white', 'steel', 'grey', 'bronze', 'dark', 'dark', 'grey']); line = r.choice(['lineW', 'lineW', 'lineC'])
    # 저층부
    pr = R * r.uniform(1.35, 1.6); ph = r.choice([13., 17., 21.]); o4 = outline('super', 48, 7.)
    if kind not in ('mid', 'court', 'terrace'):
        loft(m, o4, [(0, pr, 0, 0, 0), (9, pr, 0, 0, 0)], 'lobby', None, False, pw=3.); loft(m, o4, [(9, pr, 0, 0, 0), (ph, pr, 0, 0, 0)], r.choice(['band', 'grid', skin]), 'roof', False, pw=3.); loft(m, o4, [(8.6, pr, 0, 0, 0), (8.6, pr + 1.6, 0, 0, 0), (9.2, pr + 1.6, 0, 0, 0), (9.2, pr, 0, 0, 0)], trim, None, False)
        for a in np.arange(0, TAU, TAU / 14): q = pr * .84 * float((abs(math.cos(a)) ** 7 + abs(math.sin(a)) ** 7) ** (-1 / 7)); T.append((q * math.cos(a), q * math.sin(a), ph, r.uniform(4, 7)))
        loft(m, o4, [(ph, pr * .99, 0, 0, 0), (ph + .4, pr * .99, 0, 0, 0)], 'lawn', 'lawn', False)
    if kind == 'round':
        o = outline('super', 72, r.choice([2., 3., 4.5])); P = [(ph, R, 0, 0, 0), (H * .62, R, 0, 0, 0), (H * .62, R * .86, 0, 0, 0), (H * .88, R * .86, 0, 0, 0), (H * .88, R * .66, 0, 0, 0), (H, R * .64, 0, 0, 0)]
        for a, b in ((0, 2), (2, 4), (4, 6)): loft(m, o, P[a:b], skin)
        if fine:
            for a, b in ((0, 2), (2, 4), (4, 6)): fins(m, o, P[a:b], trim, 2, .8, .25)
        for z, k in ((H * .62, .93), (H * .88, .74)): loft(m, o, [(z, R * k, 0, 0, 0), (z + .8, R * k, 0, 0, 0)], line, 'lawn', False); [T.append((R * k * .95 * math.cos(a), R * k * .95 * math.sin(a), z + .8, 4.5)) for a in np.arange(0, TAU, .6)]
        crown(m, 0, 0, H, R * .6, r)
    elif kind == 'twist':
        o = outline(r.choice(['tri', 'super']), 72, 4.); tw = r.uniform(.8, 1.7) * r.choice([-1, 1]); n = 44; P = [(ph + (H - ph) * i / n, R * (1 - .30 * (i / n) ** 1.6), tw * (i / n), 0, 0) for i in range(n + 1)]; loft(m, o, P, skin); slabs(m, o, P, ph + 4, H, 4. if fine else 12., 1.1, .55, trim)
        loft(m, o, [(H, P[-1][1] * .96, tw, 0, 0), (H + 9, P[-1][1] * .9, tw + .05, 0, 0)], 'lineW' if r.random() < .3 else 'white', 'lawn'); crown(m, 0, 0, H + 9, R * .4, r)
    elif kind == 'taper':
        o = outline(r.choice(['circle', 'petal']), 72); n = 30; P = [(ph + (H - ph) * t, R * (1.02 - .0 * t) * (1 - .96 * max(0, (t - .15) / .85) ** 2.6), .4 * t, 0, 0) for t in np.linspace(0, .985, n + 1)]; loft(m, o, P, skin); diagrid(m, o, P, trim, 14, 11, .5 if fine else .7); m.lathe(0, 0, P[-1][0], [(P[-1][1], 0), (.6, 6), (.15, R * 1.2)], 10, 'steel'); m.lathe(0, 0, P[-1][0] + R * 1.2, [(.6, 0), (.05, 1.4)], 6, 'lineR')
    elif kind == 'step':
        o = outline('super', 48, 9.); z, w, dx, dy = ph, R, 0, 0; k = r.randint(4, 6)
        for i in range(k):
            h = (H - ph) * r.uniform(.8, 1.2) / k; P = [(z, w, 0, dx, dy), (z + h, w, 0, dx, dy)]; loft(m, o, P, skin if i % 2 == 0 else r.choice(['band', skin]), 'lawn', False)
            if fine: slabs(m, o, P, z + 4, z + h, 4, .7, .4, trim)
            z += h; nw = w * r.uniform(.78, .9)
            for a in np.arange(0, TAU, .42): q = w * .93 * float((abs(math.cos(a)) ** 9 + abs(math.sin(a)) ** 9) ** (-1 / 9)); T.append((dx + q * math.cos(a), dy + q * math.sin(a), z, r.uniform(4, 7.5)))
            s = w - nw; dx += r.uniform(-.7, .7) * s; dy += r.uniform(-.7, .7) * s; w = nw
        crown(m, dx, dy, z, w * .7, r)
    elif kind == 'twin':
        o = outline('super', 48, 6.); g = R * .95; hs = (H, H * r.uniform(.72, .88))
        for s, h in zip((-1, 1), hs): P = [(ph * .5, R * .66, 0, s * g, 0), (h, R * .56, 0, s * g * .82, 0)]; loft(m, o, P, skin); fins(m, o, P, trim, 3, .7, .3) if fine else None; loft(m, o, [(h, R * .57, 0, s * g * .82, 0), (h + 5, R * .57, 0, s * g * .82, 0)], 'white', 'lawn'); crown(m, s * g * .82, 0, h + 5, R * .35, r)
        for f in (.36, .58, .8):
            z = hs[1] * f; m.box((0, 0, z), (g * 1.3, R * .55, 8), 0, 'lobby', top='lawn'); m.box((0, 0, z - .8), (g * 1.4, R * .62, .9), 0, 'white'); m.box((0, 0, z - 1.1), (g * 1.2, R * .3, .3), 0, line); [T.append((q * g * .2, 0, z + 8, 6)) for q in range(-2, 3)]
    elif kind == 'sail':
        o = outline('lens', 72); n = 26; P = [(ph + (H - ph) * t, R * (.88 + .22 * math.sin(math.pi * (t * .8 + .1))) * (1 - .35 * t ** 3), .12 * t, 0, R * .5 * t * t) for t in np.linspace(0, 1, n + 1)]; loft(m, o, P, skin); slabs(m, o, P, ph + 4, H, 4. if fine else 16., .8, .45, trim); q = P[-1]; loft(m, o, [(H, q[1] * .98, q[2], 0, q[4]), (H + 14, q[1] * .7, q[2], 0, q[4] + 3)], 'white', 'roof'); crown(m, 0, q[4], H + 14, R * .3, r)
    elif kind == 'stack':
        o = outline('super', 56, 5.); k = r.randint(4, 7); h = (H - ph) / k; z = ph
        for i in range(k):
            t = r.uniform(-.5, .5); w = R * r.uniform(.8, 1.02); P = [(z + 5, w, t, 0, 0), (z + h, w, t, 0, 0)]; loft(m, o, P, r.choice([skin, skin, 'band'])); slabs(m, o, P, z + 5, z + h, 4 if fine else 12, .9, .5, trim); loft(m, o, [(z, R * .55, 0, 0, 0), (z + 5, R * .55, 0, 0, 0)], 'lobby', None); loft(m, o, [(z + h - .1, w + .9, t, 0, 0), (z + h + .3, w + .9, t, 0, 0)], 'lawn', 'lawn'); z += h
            for a in np.arange(0, TAU, .5): T.append((w * .88 * math.cos(a), w * .88 * math.sin(a), z, r.uniform(3.5, 5)))
        crown(m, 0, 0, z, R * .6, r)
    elif kind == 'terrace':
        o = outline('super', 48, 6.); n = int(H / 8); P = []
        for i in range(n): w = R * (1 - .72 * i / n); dy = R * .22 * i / n; loft(m, o, [(i * 8., w, 0, 0, dy), (i * 8. + 8, w, 0, 0, dy)], 'band' if i else 'lobby', 'lawn', False, pw=3.); loft(m, o, [(i * 8. + 7.4, w, 0, 0, dy), (i * 8. + 7.4, w + .8, 0, 0, dy), (i * 8. + 8.6, w + .8, 0, 0, dy), (i * 8. + 8.6, w - .2, 0, 0, dy)], 'white', None, False); [T.append((w * .93 * math.cos(a) * 1.1, w * .93 * math.sin(a) * 1.1 + dy, i * 8. + 8, r.uniform(4, 7))) for a in np.arange(r.random(), TAU + .1, 5.5 / w)]
    elif kind == 'court':
        w, d = R * 1.0, R * r.uniform(.75, 1.); t = R * .36; sk = r.choice(['band', 'grid', 'brick2', 'sand', 'grid', 'sand'])
        for cx, cy, a, b in ((0, -d + t / 2, 2 * w, t), (0, d - t / 2, 2 * w, t), (-w + t / 2, 0, t, 2 * d - 2 * t), (w - t / 2, 0, t, 2 * d - 2 * t)):
            h = H * r.uniform(.7, 1.15); h = max(2, round(h / 3.6)) * 3.6; m.box((cx, cy, 0), (a, b, h), 0, sk, top='roof'); m.box((cx, cy, h), (a, b, .9), 0, 'white', top='roof')
            if r.random() < .55: green(m, cx, cy, h + .5, a * .8, b * .7, 0, r, T)
            else:
                for i in range(int(max(a, b) / 9)): f = (i + .5) / int(max(a, b) / 9) - .5; m.quad((cx + (f * a - 3 if a > b else -b * 0 - 3), cy + (0 if a > b else f * b) - 2.4, h + 1.2), (cx + (f * a + 3 if a > b else 3), cy + (0 if a > b else f * b) - 2.4, h + 1.2), (cx + (f * a + 3 if a > b else 3), cy + (0 if a > b else f * b) + 2.4, h + 2.6), (cx + (f * a - 3 if a > b else -3), cy + (0 if a > b else f * b) + 2.4, h + 2.6), 'solar')
        m.box((0, 0, 0), (2 * w - 2 * t, 2 * d - 2 * t, .5), 0, 'lawn'); [T.append((r.uniform(-.5, .5) * w, r.uniform(-.5, .5) * d, .4, r.uniform(6, 11))) for _ in range(5)]
    else: # mid: 중간 높이 건물
        sk = r.choice(['band', 'grid', 'sand', 'brick2', 'sky1', 'sky3', 'grid']); w, d = R * r.uniform(.8, 1.05), R * r.uniform(.55, .95); h = max(3, round(H / 3.6)) * 3.6; h2 = round(h * r.uniform(.55, .85) / 3.6) * 3.6
        m.box((0, 0, 0), (2 * w, 2 * d, 4.6), 0, 'lobby'); m.box((-w * .3, 0, 4.6), (1.4 * w, 2 * d, h - 4.6), 0, sk, top='roof'); m.box((w * .7, 0, 4.6), (.6 * w, 1.7 * d, h2 - 4.6), 0, sk, top='roof'); m.box((-w * .3, 0, h), (1.42 * w, 2.03 * d, 1.), 0, 'white', top='roof'); green(m, w * .7, 0, h2, .5 * w, 1.5 * d, 0, r, T)
        for _ in range(3): m.box((-w * .3 + r.uniform(-.5, .5) * w, r.uniform(-.6, .6) * d, h + 1), (r.uniform(3, 8), r.uniform(3, 7), r.uniform(2, 4.5)), 0, r.choice(['grey', 'white', 'dark']))
        if r.random() < .5: green(m, -w * .5, d * .2, h + .4, w * .7, d, 0, r, T)
    return m, T

# ── 도시 ──────────────────────────────────────────────────
TOWERS = ['round', 'twist', 'taper', 'step', 'twin', 'sail', 'stack']
class Town:
    """건물 본을 만들어 두고 자리마다 복사해 놓는다"""
    def __init__(s, seed, sizes=(110, 170, 240, 320, 410)):
        s.r = random.Random(seed); s.sizes = sizes; s.kit, s.trees, s.put, s.wood, s.n = [], [], [], [], 0; s.lanes = []; s.index = {}; s.fine = {}
    def proto(s, key, make):
        if key not in s.index: m, T = make(); s.index[key] = len(s.kit); s.kit.append(m.object(f'p{len(s.kit)}', False)); s.trees.append(T)
        return s.index[key]
    def place(s, i, x, y, z, rot, k=1., keep=True):
        s.put.append((x, y, z, rot, k, i)); c, q = math.cos(rot), math.sin(rot)
        if keep:
            for a, b, h, t in s.trees[i]: s.wood.append((x + (a * c - b * q) * k, y + (a * q + b * c) * k, z + h * k, t))
    def tower(s, x, y, z, rot, H, kind=None, hero=None):
        kind = kind or s.r.choice(TOWERS); near = math.hypot(x, y) < 1500
        if hero: i = s.proto(('hero', hero, kind), lambda: building(hero, kind, H, 31., True)); return s.place(i, x, y, z, rot)
        b = min(s.sizes, key=lambda q: abs(q - H)); v = s.r.randrange(2); i = s.proto((kind, b, v), lambda: building(s.sizes.index(b) * 31 + TOWERS.index(kind) * 7 + v * 1009, kind, b, 27. + 4 * (b > 200), False)); s.place(i, x, y, z, rot, min(1.12, max(.86, H / b)), near)
    def low(s, x, y, z, rot, H, kind='mid'):
        b = min((14, 22, 32, 46, 64), key=lambda q: abs(q - H)); v = s.r.randrange(4); R = 41. if kind == 'court' else 21.5; i = s.proto((kind, b, v), lambda: building(b * 13 + v * 101 + len(kind), kind, b, R)); s.place(i, x, y, z, rot, 1., math.hypot(x, y) < 1300)
    def blocks(s, inside, dense, z, reach, spread):
        """inside(x, y): 지을 수 있는 땅까지의 여유(미터). dense(x, y): 0 낮은 동네 ~ 1 도심"""
        S = STREET; c, q = math.cos(S['rot']), math.sin(S['rot']); r = s.r; ni, nj = int(reach / S['bx']) + 2, int(reach / S['by']) + 2
        for i in range(-ni, ni):
            for j in range(-3, nj):
                x, y = i * S['bx'] * c - j * S['by'] * q, i * S['bx'] * q + j * S['by'] * c
                if y < -80 or y > reach or abs(x) > 260 + y * spread: continue
                room = inside(x, y); d = dense(x, y); turn = S['rot'] + r.choice([0, 0, math.pi / 2 * 2])
                if room < 62: # 물가와 가장자리는 공원
                    if room > 8: [s.wood.append((x + r.uniform(-44, 44), y + r.uniform(-36, 36), z, r.uniform(7, 13))) for _ in range(26 if y < 2500 else 8)]
                    continue
                k = r.random()
                if d < 0: continue
                if k < .07: [s.wood.append((x + r.uniform(-46, 46), y + r.uniform(-38, 38), z, r.uniform(7, 14))) for _ in range(46 if y < 2500 else 12)]; s.put.append((x, y, z, S['rot'], 1., s.proto('park', s.park))); continue
                if r.random() < d * 1.15 - .12: s.tower(x, y, z, turn, 95 + 330 * d ** 1.5 * r.uniform(.55, 1.15))
                elif k < .42: s.low(x, y, z, turn, 20 + 40 * d * r.uniform(.6, 1.4), 'court')
                else:
                    for a in (-1, 1):
                        for b in (-1, 1):
                            if r.random() < .9: h = 14 + 52 * r.random() ** 2 * (.5 + d); X, Y = a * 28, b * 24; s.low(x + X * c - Y * q, y + X * q + Y * c, z, S['rot'] + r.choice([0, math.pi]), h)
                if y < 1500: # 가로수
                    for t in range(-4, 5): [s.wood.append((x + X * c - Y * q, y + X * q + Y * c, z, r.uniform(5.5, 8))) for X, Y in ((t * 12.5, S['by'] / 2 - S['rw'] / 2 - 1), (t * 12.5, -S['by'] / 2 + S['rw'] / 2 + 1), (S['bx'] / 2 - S['rw'] / 2 - 1, t * 10.), (-S['bx'] / 2 + S['rw'] / 2 + 1, t * 10.)) if r.random() < .8]
    def park(s): m = Mesh(); m.box((0, 0, 0), (STREET['bx'] - 26, STREET['by'] - 26, .5), 0, 'lawn'); m.lathe(14, 6, .5, [(17, 0), (17, .4), (.1, .4)], 30, 'stone'); return m, []
    def streets(s, inside, z, reach, spread):
        """차가 다니는 줄: 물을 만나면 끊는다"""
        S = STREET; c, q = math.cos(S['rot']), math.sin(S['rot'])
        for ax, pitch, n in ((0, S['bx'], int(reach / S['bx'])), (1, S['by'], int(reach / S['by']))):
            for k in range(-n if ax == 0 else -1, n):
                line = []; a = (k + .5) * pitch
                for t in np.arange(-reach if ax else -100, reach, 40.):
                    X, Y = (a, t) if ax == 0 else (t, a); x, y = X * c - Y * q, X * q + Y * c; ok = y > 40 and y < reach and abs(x) < 120 + y * spread and inside(x, y) > 6
                    if ok: line.append((x, y, z + 1.2))
                    if (not ok or t > reach - 41) and line:
                        if len(line) > 4: s.lanes.append([line[0], line[-1]])
                        line = []
    def road(s, pts, z, w=17, pillars=True, name='grey', trim='lineW', lane=True, base=0.):
        """굽은 고가 도로와 다리 상판"""
        P = spline(pts, 9); m = Mesh(); v, uv, d = [], [], 0; D = np.gradient(P, axis=0); N_ = np.stack([-D[:, 1], D[:, 0]], 1); N_ /= np.linalg.norm(N_, axis=1)[:, None]; zz = np.broadcast_to(z, len(P)) if np.ndim(z) == 0 else np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(z)), z); sec = [(-w / 2, 0), (-w / 2, 1.1), (-w / 2 + .4, 1.1), (-w / 2 + .4, .2), (w / 2 - .4, .2), (w / 2 - .4, 1.1), (w / 2, 1.1), (w / 2, 0), (w * .26, -1.9), (-w * .26, -1.9)]; k = len(sec)
        for i, p in enumerate(P): v += [(p[0] + N_[i, 0] * a, p[1] + N_[i, 1] * a, zz[i] + b) for a, b in sec]
        m.add(v, [(0, 0)] * len(v), [(i * k + a, i * k + (a + 1) % k, i * k + k + (a + 1) % k, i * k + k + a) for i in range(len(P) - 1) for a in range(k)], 'white'); q = [(p[0] + N_[i, 0] * a, p[1] + N_[i, 1] * a, zz[i] + .26) for i, p in enumerate(P) for a in (-w / 2 + .5, w / 2 - .5)]; m.add(q, [(0, 0)] * len(q), [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(len(P) - 1)], 'asphalt')
        if trim:
            for sg in (-1, 1): e = [(p[0] + N_[i, 0] * (w / 2 + .06) * sg, p[1] + N_[i, 1] * (w / 2 + .06) * sg, zz[i] + b) for i, p in enumerate(P) for b in (.35, .75)]; m.add(e, [(0, 0)] * len(e), [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(len(P) - 1)], trim)
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        for t in np.arange(20, L[-1], 26): i = int(np.searchsorted(L, t)) - 1; p = P[i]; [(m.lathe(p[0] + N_[i, 0] * a, p[1] + N_[i, 1] * a, zz[i], [(.12, 0), (.08, 9)], 5, 'steel'), m.box((p[0] + N_[i, 0] * a * .82, p[1] + N_[i, 1] * a * .82, zz[i] + 8.9), (1.8, .5, .14), math.atan2(N_[i, 1], N_[i, 0]), 'lampW')) for a in (-w / 2 + .2, w / 2 - .2)]
        if pillars:
            for t in np.arange(25, L[-1], 48): i = int(np.searchsorted(L, t)) - 1; p = P[i]; m.lathe(p[0], p[1], base - 4, [(1.5, 0), (1.3, (zz[i] - base) * .6 + 4), (w * .24, zz[i] - base + 2.2)], 14, 'white')
        s.n += 1; m.object(f'road{s.n}')
        if lane: s.lanes.append([(float(p[0]), float(p[1]), float(zz[i]) + 1.2) for i, p in enumerate(P)][::2])
        return P, zz, N_
    def finish(s, seed=1, bend=None):
        """bend(자리, 돌린 각) -> 접힌 자리와 기울기"""
        flat, bend = bend, bend or (lambda p, r: (p, r)); P = np.array([p for p in s.put]); scatter('town', *bend(P[:, :3], P[:, 3]), P[:, 4], P[:, 5].astype(int), s.kit); print('buildings', len(P), 'kinds', len(s.kit))
        ob = [tree(i, k, n, f) for i, (k, n, f) in enumerate([('oak', 2200, 1.25), ('oak', 2000, 1.3), ('oak', 2400, 1.2), ('poplar', 1500, 1.2)])]
        for q, m in enumerate(ob): m.names = [{'leaf': 'leafA' if q % 2 else 'leafB'}.get(n, n) for n in m.names]
        W = np.array(s.wood); W = W if flat else W[(W[:, 1] < 4500)]; rng = np.random.default_rng(seed); n = len(W); scatter('wood', *bend(W[:, :3] - (0, 0, .1), rng.uniform(0, 6, n)), W[:, 3], rng.choice(4, n, p=[.32, .32, .28, .08]), [m.object(f't{i}', False) for i, m in enumerate(ob)]); print('trees', n)

def bough(seed, leaves=26000):
    """가까이서 보는 나무(높이 1): 가지가 갈라지고 끝마다 잎이 모인다. 잎 사이로 하늘이 보인다"""
    r, g, m, tips = random.Random(seed), np.random.default_rng(seed), Mesh(), []
    def grow(p, d, L, w, k):
        pts = [p]
        for i in range(4): d = (d + Vector((r.gauss(0, .13), r.gauss(0, .13), r.gauss(.035, .07)))).normalized(); p = p + d * L / 4; pts.append(p)
        v = []
        for i, q in enumerate(pts): e = d.orthogonal().normalized(); f = d.cross(e); ww = w * (1 - .38 * i / 4); v += [tuple(q + (e * math.cos(TAU * j / 6) + f * math.sin(TAU * j / 6)) * ww) for j in range(6)]
        m.add(v, [(0, 0)] * len(v), [(i * 6 + j, i * 6 + (j + 1) % 6, i * 6 + 6 + (j + 1) % 6, i * 6 + 6 + j) for i in range(4) for j in range(6)], 'bark', True)
        if k >= 3: tips.extend((q, .045 + .012 * (5 - k)) for q in pts[2:])
        if k == 5: return
        n = r.choice([2, 3, 3]) if k else 5
        for i in range(n):
            a = TAU * (i + r.random() * .6) / n; e = d.orthogonal().normalized(); f = d.cross(e); s = r.uniform(.45, .85); grow(pts[-1] if i else pts[-2 if k else -1], (d + (e * math.cos(a) + f * math.sin(a)) * s).normalized(), L * r.uniform(.66, .84), w * .58, k + 1)
    grow(Vector((0, 0, 0)), Vector((r.gauss(0, .05), r.gauss(0, .05), 1)).normalized(), .27, .021, 0); c = np.array([tuple(t[0]) for t in tips]); sp = np.array([t[1] for t in tips]); w = g.integers(0, len(c), leaves); q = c[w] + g.normal(size=(leaves, 3)) * sp[w][:, None] * (.62, .62, .46)
    u = g.normal(size=(leaves, 3)) * (1, 1, .55); u /= np.linalg.norm(u, axis=1)[:, None]; v = np.cross(u, g.normal(size=(leaves, 3)) * (.6, .6, 1)); v /= np.linalg.norm(v, axis=1)[:, None]; S = (.0085 * g.uniform(.6, 1.3, leaves))[:, None]
    m.add(np.stack([q - u * S, q + v * S * .55, q + u * S, q - v * S * .55], 1).reshape(-1, 3), np.tile([(0, 0), (1, 0), (1, 1), (0, 1)], (leaves, 1)), [(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 3) for i in range(leaves)], 'leafA' if seed % 2 else 'leafB'); z = max(q[:, 2]); m.v = [a / z for a in m.v]; print('tips', len(c)); return m

def spline(pts, k=8):
    """점들을 부드럽게 잇는다"""
    P = np.array(pts, float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for t in np.linspace(0, 1, k, endpoint=False): out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out + [P[-2]])

def shore(name, bank, away, z, top='street', wall='stone', walk=True):
    """물가 한쪽의 땅: bank 를 따라 벽을 세우고 away 쪽으로 넓게 편다"""
    B = np.array(bank, float); A = np.array(away, float); n = len(B); m = Mesh(); q = [(*p, z) for p in B] + [(*(p + A), z) for p in B]; m.add(q, [(p[0], p[1]) for p in q], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], top)
    q = [(*p, -6) for p in B] + [(*p, z + .9) for p in B]; m.add(q, [(p[0], p[2]) for p in q], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], wall)
    if walk: # 물가를 따라 걷는 길과 불빛 띠
        D = np.gradient(B, axis=0); N_ = np.stack([-D[:, 1], D[:, 0]], 1); N_ /= np.linalg.norm(N_, axis=1)[:, None]; N_ *= np.sign((N_ @ (A / np.linalg.norm(A))))[:, None]
        for a, b, h, k in ((0, 12, z + .25, 'stone'), (12, 30, z + .3, 'lawn')): q = [(*(p + N_[i] * w), h) for i, p in enumerate(B) for w in (a, b)]; m.add(q, [(p[0], p[1]) for p in q], [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(n - 1)], k)
        q = [(*(p - N_[i] * .15), h) for i, p in enumerate(B) for h in (z + .2, z + .55)]; m.add(q, [(0, 0)] * len(q), [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(n - 1)], 'lineW')
    return m.object(name)

def hills(seed, base, y0, height, x=9000, foot=0):
    X, Y = np.meshgrid(np.linspace(-x, x, 900), np.linspace(y0, y0 + 5200, 260)); Z = (fbm(X / 3400, Y / 3400, 3, seed) ** 1.6 * height * 1.5 + ridged(X / 2300, Y / 2300, 7, seed) * height * .62 + ridged(X / 640, Y / 640, 5, seed + 3) * height * .15) * smooth(y0, y0 + 2600, Y); grid('hills', X, Y, Z + base - 2, 'hill')
    if foot: # 도시 끝에 낮은 언덕을 놓아 산자락이 자로 그은 듯 보이지 않게 한다
        X, Y = np.meshgrid(np.linspace(-x, x, 900), np.linspace(y0 - 2600, y0 + 1800, 160)); Z = np.maximum(fbm(X / 1500, Y / 1100, 5, seed + 9) - .43, 0) * foot * 4 * smooth(y0 - 2600, y0 - 900, Y); grid('foot', X, Y, Z + base - 2, 'hill')

def common(seed, **kw):
    STREET.update({'rot': 0., 'bx': 140., 'by': 120., 'rw': 26., 'ox': 0., 'oy': 0., 'power': 1.}); STREET.update(kw); materials(); mat('asphalt', paint((.06, .062, .068), .6, .3, .3)); return Town(seed)

def boat(L, seed):
    """유람선. 뱃머리가 +x"""
    r, m = random.Random(seed), Mesh(); n = 24; w = L * .15
    def ring(z, k, a=0.): t = np.linspace(-1, 1, n); y = w * k * np.sqrt(np.clip(1 - np.clip(t, 0, 1) ** 2.6, 0, 1)); p = [(x * L / 2 * (.96 + a) , -q, z) for x, q in zip(t, y)] + [(x * L / 2 * (.96 + a), q, z) for x, q in zip(t[::-1], y[::-1])]; return p
    def hull(zs, name, cap): R = [ring(*z) for z in zs]; c = len(R[0]); m.add([p for q in R for p in q], [(p[0] + p[1], p[2]) for q in R for p in q], [(i * c + k, i * c + (k + 1) % c, i * c + c + (k + 1) % c, i * c + c + k) for i in range(len(R) - 1) for k in range(c)], name, True); m.add(R[-1], [(p[0], p[1]) for p in R[-1]], [tuple(range(c))], cap)
    h = L * .055; hull([(-1, .8), (h, 1., .03), (h + .4, 1., .03)], 'white', 'wood2'); hull([(h + .4, .82, -.12), (h + 3.4, .8, -.14)], 'lobby', 'white'); hull([(h + 3.4, .84, -.10), (h + 3.8, .84, -.10)], 'white', 'white'); hull([(h + 3.8, .62, -.34), (h + 6.4, .58, -.38)], 'lobby', 'white'); m.box((-L * .1, 0, h + 6.4), (2, 1, 4), 0, 'white'); m.box((0, 0, h + 3.3), (L * .7, w * 1.6, .15), 0, 'lineW'); return m

# ── 장면 ──────────────────────────────────────────────────
def downtown(shape):
    """빌딩 숲 위에서 내려다본 도심과 굽은 강"""
    kit.R = random.Random(5); z = 6.; T = common(11, rot=.13, power=1.); EYE = 430.
    ry = np.linspace(-300, 9000, 160); rx = 520 + 330 * np.sin(ry / 760 + .4) - ry * .13; w = 95 + 45 * smooth(0, 5000, ry); left, right = np.stack([rx - w, ry], 1), np.stack([rx + w, ry], 1)
    shore('landL', left, (-14000, 0), z); shore('landR', right, (14000, 0), z); kit.grid('water', *(g := np.meshgrid([-20000., 20000.], [-300., 30000.])), np.zeros((2, 2)), 'water')
    inside = lambda x, y: abs(x - float(np.interp(y, ry, rx))) - float(np.interp(y, ry, w)) if y > -300 else 999
    hub = [(-240, 1250, 620, 1.), (900, 2500, 520, .8), (-1300, 3300, 700, .75), (300, 5200, 700, .6)]; dense = lambda x, y: max(a * math.exp(-((x - p) ** 2 + (y - q) ** 2) / (k * k)) for p, q, k, a in hub)
    hero = [(-262, 395, 'twist', 372, .3), (322, 455, 'round', 352, .1), (-470, 640, 'step', 420, .2), (352, 745, 'taper', 380, 0), (-205, 760, 'sail', 330, .4), (95, 1010, 'twin', 340, .13), (-420, 1010, 'round', 455, .3), (-95, 1330, 'stack', 400, .13), (-330, 1500, 'twist', 480, 0)]
    if shape == 'tall': hero[0] = (-150, 430, 'twist', 360, .3); hero[1] = (165, 520, 'round', 330, .1)
    for i, (x, y, k, H, a) in enumerate(hero): T.tower(x, y, z, a, H, k, hero=i + 1)
    clear = lambda x, y: min([inside(x, y)] + [999 if math.hypot(x - h[0], y - h[1]) > 88 else -1 for h in hero]) if y > 230 or abs(x) > 260 else -1
    T.blocks(clear, dense, z, 7600, .72); T.streets(inside, z, 5200, .62)
    T.road([(-900, 300), (-520, 470), (-330, 840), (-120, 1160), (190, 1330), (560, 1500), (1000, 1900), (1700, 2200)], 34, 20, base=z); T.road([(-1500, 1500), (-800, 1750), (-100, 1980), (500, 2050), (1200, 1750), (2100, 1500)], 26, 20, base=z)
    for y in (640, 1160, 2700, 3700, 4900): x = float(np.interp(y, ry, rx)); a = float(np.interp(y, ry, w)); T.road([(x - a - 120, y - 12), (x - a - 20, y - 4), (x + a + 20, y + 4), (x + a + 120, y + 12)], [z + 1, 15, 15, z + 1], 18, y < 1200, base=z)
    T.finish(); hills(4, 8, 8800, 1300, 14000, 260)
    return {'eye': (0, 0, EYE), 'wide': (-.56, .56, -.43, .20), 'tall': (-.24, .24, -.62, .34), 'low': (17, 7), 'high': (-125, 46), 'lobe': .55, 'lanes': T.lanes}

def elevator(shape):
    """바다 위 섬에서 하늘로 이어진 승강기"""
    kit.R = random.Random(9); z = 6.; T = common(23, rot=-.22); EYE = 118.; EX, EY = 100., 1780.; lifts = []
    a = np.linspace(-2600, 4200, 150); lc = np.stack([-560 + 210 * np.sin(a / 620.) - np.maximum(a - 2300, 0) * -.55, a], 1); rc = np.stack([760 + 190 * np.sin(a / 700. + 2.) - np.maximum(a - 2100, 0) * .42, a], 1)
    shore('landL', lc, (-14000, 0), z); shore('landR', rc, (14000, 0), z); kit.grid('water', *np.meshgrid([-26000., 26000.], [-300., 50000.]), np.zeros((2, 2)), 'water')
    inside = lambda x, y: max(float(np.interp(y, a, lc[:, 0])) - x, x - float(np.interp(y, a, rc[:, 0]))) if y < 4100 else -1
    hub = [(-1050, 1900, 520, 1.), (1250, 2300, 560, .95), (-900, 3200, 500, .7)]; dense = lambda x, y: max(q * math.exp(-((x - p) ** 2 + (y - r) ** 2) / (k * k)) for p, r, k, q in hub)
    T.blocks(inside, dense, z, 4300, .78); T.streets(inside, z, 3600, .7)
    # 섬: 둥근 단마다 숲
    m = Mesh(); o = outline('circle', 120)
    for i, (r, h) in enumerate([(235, 7), (205, 13), (168, 20), (132, 28)]): loft(m, o, [(-8 if i == 0 else h - 9, r, 0, 0, 0), (h, r, 0, 0, 0)], 'stone' if i == 0 else 'band', 'lawn', False, EX, EY, 3.); loft(m, o, [(h, r - .2, 0, 0, 0), (h + 1.1, r - .2, 0, 0, 0)], 'white', None, False, EX, EY); loft(m, o, [(h - 1.2, r + .15, 0, 0, 0), (h - .5, r + .15, 0, 0, 0)], 'lineW', None, False, EX, EY); r2 = random.Random(i); [T.wood.append((EX + q * math.cos(t), EY + q * math.sin(t), h, r2.uniform(7, 13))) for t, q in ((r2.uniform(0, TAU), r - r2.uniform(5, 28)) for _ in range(190 - i * 25))]
    # 승강장 탑: 아래는 넓게 벌어지고 위로 모이는 다섯 다리
    H = 520.; pet = outline('petal', 100); P = [(28 + (H - 28) * t, 26 + 78 * (1 - t) ** 3.2 + 10 * smooth(.86, 1., t), .9 * t, 0, 0) for t in np.linspace(0, 1, 60)]; loft(m, pet, P, 'sky1', 'roof', True, EX, EY); slabs(m, pet, P, 36, H, 12, 1.3, .9, 'white', EX, EY)
    for k in range(5): # 흰 다리
        for off, wd in ((0, 4.6),):
            pts = []; 
            for q in P: t = TAU * k / 5 + q[2]; R0 = q[1] * 1.115 + 2; pts.append((EX + R0 * math.cos(t), EY + R0 * math.sin(t), q[0]))
            lifts.append([(EX + (p[0] - EX) * 1.09, EY + (p[1] - EY) * 1.09, p[2]) for p in pts[4:50:3]]); tube(m, pts, wd * .8, 'white', 10); tube(m, [(p[0] + 1.02 * (p[0] - EX) / 14, p[1] + 1.02 * (p[1] - EY) / 14, p[2]) for p in pts], .7, 'lineW', 5)
    for zz, R0, hh in ((232, 62, 18), (372, 54, 16), (H, 74, 24)): # 전망대 고리
        c = outline('circle', 96); loft(m, c, [(zz - 10, R0 * .5, 0, 0, 0), (zz, R0, 0, 0, 0)], 'white', None, True, EX, EY); loft(m, c, [(zz, R0, 0, 0, 0), (zz + hh * .6, R0 + 2, 0, 0, 0)], 'lobby', None, True, EX, EY, 3.); loft(m, c, [(zz + hh * .6, R0 + 2.6, 0, 0, 0), (zz + hh, R0 * .86, 0, 0, 0)], 'white', 'lawn', True, EX, EY); loft(m, c, [(zz - .2, R0 + .5, 0, 0, 0), (zz + .9, R0 + .5, 0, 0, 0)], 'lineW', None, True, EX, EY)
    loft(m, outline('circle', 60), [(H + 24, 40, 0, 0, 0), (H + 60, 17, 0, 0, 0), (H + 120, 13, 0, 0, 0)], 'sky1', 'white', True, EX, EY); loft(m, outline('circle', 60), [(H + 60, 17.6, 0, 0, 0), (H + 62, 17.6, 0, 0, 0)], 'lineC', None, True, EX, EY)
    for k in range(3): t = TAU * k / 3 + .5; tube(m, [(EX + 11 * math.cos(t), EY + 11 * math.sin(t), H + 40), (EX + 11 * math.cos(t), EY + 11 * math.sin(t), 16000)], 2.1, 'steel', 8)
    for zz in range(int(H + 130), 6000, 90): loft(m, outline('circle', 24), [(zz, 13.4, 0, 0, 0), (zz + 3, 13.4, 0, 0, 0)], 'white', None, True, EX, EY)
    m.object('elevator')
    # 섬으로 가는 다리: 돛처럼 선 주탑
    B, zz, _ = T.road([(rc[60, 0] + 260, 900), (rc[60, 0] + 20, 930), (560, 1080), (390, 1370), (EX + 190, EY - 90)], [z + 2, 24, 34, 28, 16], 19, True, base=0); m = Mesh(); jm = int(len(B) * .70); p = B[jm]; q = zz[jm]
    tube(m, [(p[0] - 14, p[1] - 10, -6), (p[0] - 6, p[1] - 4, 90), (p[0] + 3, p[1] + 3, 168)], 3., 'white', 10); [tube(m, [(p[0] + 3 * h - 1, p[1] + 3 * h - 1, 70 + 95 * h), (*B[j], zz[j] + 1)], .22, 'steel', 4) for j, h in ((j, 1 - abs(j - jm) / 13 * .9) for j in range(max(2, jm - 12), min(len(B) - 1, jm + 11)))]; m.object('pylon')
    b = [boat(46, 1).object('b0', False), boat(30, 2).object('b1', False), boat(64, 3).object('b2', False)]; q = np.array([(-150, 520, .4), (210, 690, 2.7), (-300, 1050, 1.1), (330, 1500, -.4), (-90, 1900, .2), (-20, 830, 2.9), (430, 1300, .9)]); scatter('boats', np.c_[q[:, :2], np.zeros(len(q))], q[:, 2], 1., [0, 1, 2, 0, 2, 1, 1], b)
    T.finish(3); hills(8, 0, 9000, 1100, 16000)
    return {'eye': (0, 0, EYE), 'wide': (-.56, .56, -.20, .43), 'tall': (-.24, .32, -.34, .78), 'low': (-17, 7.5), 'high': (-120, 44), 'lobe': .55, 'lanes': T.lanes, 'lift': lifts + [[(EX + 15.5 * math.cos(TAU * k / 3 + .5), EY + 15.5 * math.sin(TAU * k / 3 + .5), q) for q in (H + 70, 1900)] for k in range(3)]}

def riverside(shape):
    """강가 산책로에서 건너다본 도시"""
    kit.R = random.Random(3); z = 5.; T = common(37, rot=.38); EYE = 21.
    a = np.linspace(-2600, 3800, 170); far_ = np.stack([a, 520 + 70 * np.sin(a / 520.) + np.maximum(a - 200, 0) * .42], 1); near = np.stack([a, 66 + 20 * np.sin(a / 420. + .6) + np.maximum(a - 120, 0) * .28 - np.maximum(-a - 60, 0) * -.10], 1)
    shore('far', far_, (0, 12000), z); shore('near', near, (0, -3000), z, top='lawn'); kit.grid('water', *np.meshgrid([-20000., 20000.], [-300., 30000.]), np.zeros((2, 2)), 'water')
    inside = lambda x, y: y - float(np.interp(x, a, far_[:, 1])); hub = [(-190, 960, 380, 1.), (520, 1500, 420, .85), (-1100, 1500, 520, .8), (1500, 2300, 600, .7)]; dense = lambda x, y: max(q * math.exp(-((x - p) ** 2 + (y - r) ** 2) / (k * k)) for p, r, k, q in hub)
    hero = [(-330, 690, 'step', 190, .3), (-168, 745, 'twist', 262, .1), (-20, 690, 'terrace', 130, .38), (118, 790, 'taper', 250, 0), (262, 860, 'sail', 250, -.5), (-255, 900, 'round', 318, .2), (400, 900, 'stack', 210, .3), (-520, 760, 'twin', 240, .2), (20, 1010, 'twist', 352, .5)]
    for i, (x, y, k, H, t) in enumerate(hero):
        if k == 'terrace': T.place(T.proto('ziggurat', lambda: building(77, 'terrace', H, 62.)), x, y, z, t)
        else: T.tower(x, y, z, t, H, k, hero=i + 1)
    clear = lambda x, y: min([inside(x, y)] + [999 if math.hypot(x - h[0], y - h[1]) > 92 else -1 for h in hero]); T.blocks(clear, dense, z, 4600, .85); T.streets(inside, z, 3200, .8)
    # 다리: 두 개의 활
    p0, p1 = (330, 60), (505, 720); B, zz, N_ = T.road([(300, -60), p0, (410, 360), p1, (560, 900)], [z + 2, 17, 21, 16, z + 2], 22, True, base=0); m = Mesh(); i0, i1 = 9, 27; seg = list(range(i0, i1 + 1))
    for sg in (-1, 1):
        arc = [(B[i, 0] + N_[i, 0] * 11.5 * sg * (1 - .5 * math.sin(math.pi * k / (len(seg) - 1))), B[i, 1] + N_[i, 1] * 11.5 * sg * (1 - .5 * math.sin(math.pi * k / (len(seg) - 1))), zz[i] - 6 + 74 * math.sin(math.pi * k / (len(seg) - 1))) for k, i in enumerate(seg)]; tube(m, spline(arc, 4), 1.5, 'white', 10); tube(m, [(p[0], p[1], p[2] - 1.7) for p in spline(arc, 4)], .28, 'lineW', 5)
        for k, i in enumerate(seg): tube(m, [arc[k], (B[i, 0] + N_[i, 0] * 10.5 * sg, B[i, 1] + N_[i, 1] * 10.5 * sg, zz[i] + 1)], .13, 'steel', 4) if arc[k][2] > zz[i] + 3 else None
    m.object('arch')
    b = [boat(34, 1).object('b0', False), boat(24, 2).object('b1', False), boat(48, 3).object('b2', False)]; q = np.array([(-70, 235, .2), (95, 330, 3.0), (-190, 380, .1), (-20, 445, 3.3), (220, 420, .4)]); scatter('boats', np.c_[q[:, :2], np.zeros(len(q))], q[:, 2], 1., [0, 1, 2, 1, 0], b)
    # 앞쪽 산책로: 돌바닥, 벤치, 나무, 등
    m = Mesh(); fl = EYE - 7.2; g = Mesh(); yy = 31.; m.box((0, yy - 11, fl - 14), (400, 35, 14), 0, 'pave'); m.box((0, yy + 6.7, fl - 1), (400, .7, 1.45), 0, 'white'); m.box((0, yy + 7.1, fl - .3), (400, .06, .16), 0, 'lineW'); [m.box((0, y, fl), (400, .10, .02), 0, 'lineD') for y in (yy - 7.5, yy - 14)]; [(m.box((x, yy - 10.6, fl), (7, 2.6, .5), 0, 'stone'), m.box((x, yy - 10.6, fl + .5), (6.6, 2.2, .06), 0, 'lawn')) for x in np.arange(-42.5, 50, 17)]
    for x in np.arange(-60, 61, 12.): m.lathe(x + 2, yy + 5.4, fl, [(.16, 0), (.1, .4), (.07, 4.2)], 8, 'dark'); m.box((x + 2, yy + 4.7, fl + 4.15), (.34, 1.7, .1), 0, 'dark'); m.box((x + 2, yy + 4.4, fl + 4.09), (.26, .9, .05), 0, 'lampW'); kit_bulb((x + 2, yy + 4.4, fl + 3.9), 120)
    for x in np.arange(-54, 60, 12.): m.box((x, yy + 4.9, fl + .42), (2.6, .62, .09), 0, 'wood2'); [m.box((x + s, yy + 4.9, fl), (.12, .5, .42), 0, 'dark') for s in (-1, 1)]; m.box((x, yy + 4.62, fl + .5), (2.6, .07, .45), 0, 'wood2')
    m.object('walk'); r = random.Random(8); bush = [tree(70 + i, 'oak', 1500, .8) for i in range(2)]; q = [(x + a, yy - 10.6 + r.uniform(-.7, .7), fl + .1) for x in np.arange(-42.5, 50, 17) for a in np.arange(-3, 3.1, .5)]; scatter('hedge', q, [r.uniform(0, 6) for _ in q], [r.uniform(1.1, 1.7) for _ in q], [r.randrange(2) for _ in q], [t.object(f'h{i}', False) for i, t in enumerate(bush)])
    spots = [(-20.5, 29), (17.5, 28.5), (-31, 30), (29, 30), (-12, 20), (40, 29)] if shape == 'wide' else [(-10.4, 29), (14.8, 29.5), (-18, 30)]
    big = [bough(50 + i) for i in range(3)]
    scatter('near', [(x, y, fl - .6) for x, y in spots], [r.uniform(0, 6) for _ in spots], [r.uniform(12., 14.5) for _ in spots], [i % 3 for i in range(len(spots))], [t.object(f'n{i}', False) for i, t in enumerate(big)])
    d = [inside(w[0], w[1]) for w in T.wood]; print('shore trees', sorted(round(v, 1) for v in d)[:60:4]); T.wood = [w for w, v in zip(T.wood, d) if v > 11] # 물가에 바짝 선 나무는 둑에 검은 그림자를 드리운다
    T.finish(5); hills(12, 0, 7500, 1000, 14000)
    return {'eye': (0, 0, EYE), 'wide': (-.56, .56, -.27, .36), 'tall': (-.26, .22, -.38, .58), 'low': (-66, 9), 'high': (-140, 42), 'lobe': .6, 'lanes': T.lanes}

class Fold:
    """땅을 종이처럼 말아 올린다. (x, s, h): s 는 땅을 따라간 거리, h 는 땅에서 솟은 높이. bends: [(거리, 그때까지의 각)]"""
    def __init__(f, bends, z):
        f.s = np.linspace(-20000, 20000, 20001); a = np.radians(np.interp(f.s, [b[0] for b in bends], [b[1] for b in bends])); k = np.hanning(61); k /= k.sum(); f.a = np.convolve(np.pad(a, 30, 'edge'), k, 'valid'); d = f.s[1] - f.s[0]
        f.y = np.r_[0, np.cumsum(np.cos(f.a[:-1]) * d)] + f.s[0]; f.z = np.r_[0, np.cumsum(np.sin(f.a[:-1]) * d)]; f.base = z
    def angle(f, s): return np.interp(s, f.s, f.a)
    def map(f, p): p = np.asarray(p, float); a = f.angle(p[:, 1]); h = p[:, 2] - f.base; return np.stack([p[:, 0], np.interp(p[:, 1], f.s, f.y) - h * np.sin(a), f.base + np.interp(p[:, 1], f.s, f.z) + h * np.cos(a)], 1)
    def put(f, p, rot): # 먼저 세워 돌리고, 그다음 땅과 함께 기울인다
        a = f.angle(np.asarray(p)[:, 1]); return f.map(p), np.array([tuple((Matrix.Rotation(t, 3, 'X') @ Matrix.Rotation(r, 3, 'Z')).to_euler()) for t, r in zip(a, rot)])
    def warp(f, *names):
        for o in names:
            me = o.data; n = len(me.vertices); v = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); me.attributes.new('flat', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', v.ravel()); me.vertices.foreach_set('co', f.map(v).astype(np.float32).ravel()); me.update()

def person(x, y, z, k=1.):
    """언덕 끝에 선 사람: 뒷모습. 코트와 가방"""
    m = Mesh(); L = lambda n, *q: tube(m, [(x + a * k, y + b * k, z + c * k) for a, b, c, _ in q], 1., n, 12); o = len(m.v)
    def limb(n, pts, seg=14):
        v = []
        for a, b, c, r, d in pts: v += [(x + (a + r * math.cos(TAU * i / seg)) * k, y + (b + d * math.sin(TAU * i / seg)) * k, z + c * k) for i in range(seg)]
        m.add(v, [(0, 0)] * len(v), [(i * seg + j, i * seg + (j + 1) % seg, i * seg + seg + (j + 1) % seg, i * seg + seg + j) for i in range(len(pts) - 1) for j in range(seg)] + [tuple(range(seg))[::-1], tuple(range(len(v) - seg, len(v)))], n, True)
    for g, f in ((-1, .03), (1, -.04)): limb('trouser', [(g * .105, f, .06, .058, .066), (g * .10, f, .28, .066, .074), (g * .095, f * .6, .50, .074, .084), (g * .085, 0, .86, .095, .11)]); limb('shoe', [(g * .11, f + .04, 0, .055, .135), (g * .11, f + .04, .05, .055, .13), (g * .11, f, .09, .05, .07)])
    limb('coat', [(0, 0, .62, .225, .165), (0, 0, .80, .215, .16), (0, 0, 1.02, .185, .135), (0, 0, 1.22, .205, .135), (0, 0, 1.38, .215, .12), (0, 0, 1.45, .15, .095), (0, 0, 1.49, .07, .07)])
    for g in (-1, 1): limb('coat', [(g * .215, 0, 1.41, .05, .06), (g * .255, 0, 1.30, .062, .066), (g * .285, .01, 1.08, .055, .06), (g * .285, .05, .86, .047, .05), (g * .28, .07, .80, .04, .04)]); limb('skin', [(g * .28, .075, .80, .03, .035), (g * .278, .085, .72, .034, .038), (g * .275, .09, .68, .012, .016)])
    limb('skin', [(0, 0, 1.46, .055, .06), (0, .005, 1.56, .055, .06)]); limb('hair', [(0, 0, 1.53, .045, .05), (0, -.005, 1.575, .078, .088), (0, 0, 1.64, .088, .102), (0, .005, 1.70, .078, .092), (0, .008, 1.745, .046, .056), (0, .01, 1.76, .01, .01)]); limb('bag', [(0, -.16, .98, .13, .06), (0, -.19, 1.02, .15, .085), (0, -.19, 1.24, .145, .08), (0, -.16, 1.36, .10, .05)])
    return m

def quarter(seed, kind, W=88., D=68.):
    """서울의 한 블록: villa 다세대 주택가, flat 아파트 단지, shop 상가와 사무실"""
    r = random.Random(seed * 31 + len(kind)); m = Mesh(); m.box((0, 0, 0), (W, D, .35), 0, 'grass2' if kind == 'flat' else 'pave2')
    def tree_(x, y, h): m.lathe(x, y, .3, [(h * .08, 0), (h * .34, h * .28), (h * .36, h * .55), (h * .2, h * .86), (.05, h)], 7, r.choice(['leafA', 'leafB']), r.random())
    def block(x, y, w, d, h, wall, roof, top=True):
        m.box((x, y, .3), (w, d, h), 0, wall, roof, uv0=(r.randrange(40) * 3.2, 0)); m.box((x, y, .3 + h), (w, d, .05), 0, roof)
        if top: m.box((x + r.uniform(-.25, .25) * w, y + r.uniform(-.25, .25) * d, .3 + h), (min(w, 9) * r.uniform(.3, .45), min(d, 9) * r.uniform(.3, .5), r.uniform(2., 3.2)), 0, r.choice(['white', 'grey', wall]), roof)
    if kind == 'villa':
        nx, ny = (6, 4) if W > 60 else (3, 2); cw, cd = (W - 4) / nx, (D - 7) / ny
        for a in range(nx):
            for b in range(ny):
                if r.random() < .05: tree_(-W / 2 + 2 + cw * (a + .5), -D / 2 + 2 + cd * (b + .5), 8); continue
                x, y = -W / 2 + 2 + cw * (a + .5) + r.uniform(-.5, .5), -D / 2 + 2 + cd * (b + .5) + (3 if b > 1 else 0); block(x, y, cw * r.uniform(.78, .93), cd * r.uniform(.74, .9), r.choice([7, 10, 10, 13, 13, 16]), r.choice(['brick2', 'brick2', 'brick3', 'sand', 'white', 'grid', 'pale2']), r.choice(['roofG', 'roofG', 'roofG', 'roof', 'roof', 'roofR', 'roofD', 'roofW']), r.random() < .7)
    elif kind == 'flat':
        h = r.choice([42, 48, 54, 66, 78]); wall = r.choice(['apt1', 'apt2', 'apt1']); n = r.choice([2, 2, 3])
        for b in range(n):
            y = -D / 2 + D * (b + .5) / n + 4; 
            for x, w in (((-W * .25, W * .42), (W * .25, W * .42)) if r.random() < .6 else ((0, W * .86),)): block(x, y + r.uniform(-1, 1), w, 12.5, h - r.choice([0, 0, 6]), wall, r.choice(['roof', 'roofG', 'roofW']), False); [m.box((x + q * w, y, .3 + h - 1), (6, 7, 6), 0, wall, 'roofD') for q in (-.25, .25)]
            for x in np.arange(-W / 2 + 5, W / 2 - 3, 6.5): tree_(x + r.uniform(-1.5, 1.5), y - 11 + r.uniform(-1.5, 1.5), r.uniform(6, 10)) if r.random() < .8 else None
    else:
        nx, ny = 3, 2; cw, cd = (W - 3) / nx, (D - 3) / ny
        for a in range(nx):
            for b in range(ny): h = r.choice([16, 22, 28, 36, 46, 62]); block(-W / 2 + 1.5 + cw * (a + .5), -D / 2 + 1.5 + cd * (b + .5), cw * r.uniform(.72, .9), cd * r.uniform(.7, .88), h, r.choice(['sky1', 'sky2', 'sky3', 'sky4', 'band', 'grid', 'sand', 'brick2']), r.choice(['roof', 'roofG', 'roofD', 'roofW']))
    return m, []

def folded(shape):
    """접힌 도시: 강과 길과 건물이 땅과 함께 일어나 머리 위로 말린다. 접힌 자리 너머는 바다"""
    kit.R = random.Random(21); z = 6.; T = common(41, flat=True); EYE = 620.; tall = shape == 'tall'; S0 = 4300. if tall else 4700.
    R1, R2 = (1900., 2300.) if tall else (1180., 1260.); a1, a2 = 96., 146.; s1 = S0 + math.radians(a1) * R1; s2 = s1 + math.radians(a2 - a1) * R2; END = s2 + 80; F = Fold([(S0, 0), (s1, a1), (s2, a2), (s2 + 9000, a2 + 1)], z)
    a = np.linspace(-400, END, 620); rx = (-150 if tall else 260) + 620 * np.sin(a / 1500. + 2.5) + 170 * np.sin(a / 640.); w = 250 + 50 * np.sin(a / 1100.); wob = lambda k: 210 * (fbm(a / 420, a * 0 + k, 5, k) - .5) * 2
    on = smooth(S0 - 1500, S0 - 100, a); W0, W1 = (1500., 1500.) if tall else (2650., 2250.); L = -(15000 * (1 - on) ** 3 + W0) + wob(3) * on; R_ = 15000 * (1 - on) ** 3 + W1 + wob(8) * on
    hx, hs, hr, hh = (-900., s1 - 300, 520., 230.) if tall else (-1120., s1 - 420, 540., 240.) # 산
    far2 = lambda x, y: (lambda u, v: np.hypot(u, v) * (1 + .20 * np.sin(2 * np.arctan2(v, u) + .9) + .13 * np.sin(3 * np.arctan2(v, u) - .6) + .5 * (fbm(u * 1.9 + 7, v * 1.9, 4, 23) - .5)))((np.asarray(x, float) - hx) / hr, (np.asarray(y, float) - hs) / (hr * .78)); rise = lambda x, y: hh * np.exp(-far2(x, y) ** 2 * 1.5) * (.55 + .75 * ridged(np.asarray(x) / 330, np.asarray(y) / 330, 5, 2)); torn = lambda x: 210 * (fbm(np.asarray(x) / 360, np.asarray(x) * 0, 6, 5) - .5) * 2
    def land(name, A, B, k):
        t = np.linspace(0, 1, k); X = A[:, None] * (1 - t) + B[:, None] * t; Y = np.repeat(a[:, None], k, 1); g = rise(X, Y); return kit.grid(name, X, Y + torn(X) * smooth(END - 500, END, Y), z + np.where(g > 4, g - 4, 0), 'road2')
    lb, rb = rx - w, rx + w; G = [land('groundL', L, lb, 260), land('groundR', rb, R_, 200)]
    for g in G: g.data.materials.append(MATS['hill']); c = np.empty(len(g.data.vertices) * 3, np.float32); g.data.vertices.foreach_get('co', c); c = c.reshape(-1, 3); q = np.empty(len(g.data.polygons) * 4, np.int32); g.data.loops.foreach_get('vertex_index', q); g.data.polygons.foreach_set('material_index', (c[q.reshape(-1, 4), 2].mean(1) > z + 2).astype(np.int32))
    t = np.linspace(-1.01, 1.01, 9); X = rx[:, None] + w[:, None] * t; Y = np.repeat(a[:, None], 9, 1); G.append(kit.grid('river', X, Y + torn(X) * smooth(END - 500, END, Y), X * 0, 'river'))
    m = Mesh(); n = len(a); ia = np.flatnonzero(a < END - 320)
    for B, sg in ((lb, 1), (rb, -1)): # 둑과 강변 공원
        for d0, d1, h0, h1, nm in ((0, 0, -6, z + .9, 'stone'), (0, 46, z + .5, z + .5, 'lawn'), (46, 50, z + .6, z + .6, 'stone')): q = [(B[i] - sg * d, a[i], h) for i in ia for d, h in ((d0, h0), (d1, h1))]; m.add(q, [(p[0], p[1]) for p in q], [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(len(ia) - 1)], nm)
        q = [(B[i] + sg * .2, a[i], h) for i in ia for h in (z + .1, z + 1.)]; m.add(q, [(0, 0)] * len(q), [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(len(ia) - 1)], 'lineW')
    G.append(m.object('bank')); k = 14; J = np.arange(k) # 땅의 두께: 찢어진 가장자리의 흙과 바위
    def skirt(name, x, y, out, top): # out: 바깥 방향
        d = 190 * (J / (k - 1))[None, :]; lump = (fbm(np.arange(len(x))[:, None] / 7. + J * .3, J[None, :] * .8 + 0. * x[:, None], 5, 7) - .55) * 70 * np.minimum(J, 3) / 3; low = d * (.62 + .5 * fbm(np.arange(len(x)) / 34., 0. * x, 3, 12) + .16 * fbm(np.arange(len(x)) / 5., 0. * x, 3, 15))[:, None]
        G.append(kit.grid(name, x[:, None] + out[0] * lump, y[:, None] + out[1] * lump, top[:, None] - low, 'cliff'))
    e = a + 0; skirt('edgeL', L, e + torn(L) * smooth(END - 500, END, e), (-1, 0), np.full(n, z)); skirt('edgeR', R_, e + torn(R_) * smooth(END - 500, END, e), (1, 0), np.full(n, z))
    X = np.linspace(L[-1], R_[-1], 900); skirt('edgeT', X, END + torn(X), (0, 1), np.where(np.abs(X - rx[-1]) < w[-1], 0, z))
    at_ = lambda y, v: float(np.interp(y, a, v)); hill = lambda x, y: float(far2(x, y)) < 1.30
    def inside(x, y):
        if y > END - 62 + float(torn(x)) or hill(x, y): return -1
        return min(max(at_(y, lb) - x, x - at_(y, rb)) - 52, x - at_(y, L) - 20, at_(y, R_) - x - 20)
    hub = [(1250, 2700, 620, .9), (-1500, 2300, 700, .7), (at_(s1 - 700, rb) + 620, s1 - 700, 430, 1.), (at_(s1 + 420, lb) - 420, s1 + 450, 420, .95), (-1900, S0 + 420, 420, .8), (at_(s1 + 700, rb) + 560, s1 + 700, 360, .8)]; dense = lambda x, y: max(q * math.exp(-((x - p) ** 2 + (y - r) ** 2) / (k * k)) for p, r, k, q in hub)
    hero = [(at_(s1 - 800, rb) + 190, s1 - 800, 'taper', 560, .2), (at_(S0 + 500, lb) - 190, S0 + 500, 'twist', 330, .1), (at_(s1 + 420, lb) - 200, s1 + 420, 'step', 380, .2), (at_(s1 + 640, rb) + 210, s1 + 640, 'round', 300, .2), (at_(2500, rb) + 260, 2500, 'twin', 360, .3)]
    # 동네마다 길의 방향이 다르고, 동네 사이는 큰길이다
    rs = random.Random(8); towns = [(rs.uniform(-7000, 7000) if y < S0 - 500 else rs.uniform(-W0, W1), y + rs.uniform(-260, 260), rs.uniform(-.75, .75), rs.random()) for y in np.arange(300, END + 500, 420) for _ in range(8 if y < S0 - 500 else 4)]; C = np.array([(p[0], p[1]) for p in towns]); BX, BY = 99., 79.; cnt = 0
    for i, (tx, ty, rot, mood) in enumerate(towns):
        c, q = math.cos(rot), math.sin(rot)
        for u in range(-11, 12):
            for v in range(-13, 14):
                x, y = tx + u * BX * c - v * BY * q, ty + u * BX * q + v * BY * c
                if y < 250 or abs(x) > 500 + y * .72: continue
                d = np.hypot(C[:, 0] - x, C[:, 1] - y); k2 = np.argsort(d)[:2]
                if k2[0] != i or (d[k2[1]] ** 2 - d[i] ** 2) / (2 * np.linalg.norm(C[k2[1]] - C[i])) < 40: continue
                if inside(x, y) < 34 or far2(x, y) < 1.40 or min(math.hypot(x - h[0], y - h[1]) for h in hero) < 125: continue
                e = dense(x, y); g = rs.random(); turn = rot + rs.choice([0, math.pi]); cnt += 1
                if e > .42 and g < e * .62: T.tower(x, y, z, rot, 110 + 300 * e ** 1.6 * rs.uniform(.5, 1.1))
                else: kd = 'shop' if g < e * 1.3 + .08 else 'flat' if (mood < .42) == (rs.random() < .86) else 'villa'; v_ = rs.randrange({'villa': 16, 'flat': 12, 'shop': 12}[kd]); T.place(T.proto((kd, v_), lambda: quarter(v_, kd)), x, y, z, turn, 1., False)
    used = np.array([(p[0], p[1]) for p in T.put]); near_ = {}
    for x, y in used: near_.setdefault((int(x // 120), int(y // 120)), []).append((x, y))
    far = lambda x, y, d: all((x - p) ** 2 + (y - q) ** 2 > d * d for a_ in (-1, 0, 1) for b_ in (-1, 0, 1) for p, q in near_.get((int(x // 120) + a_, int(y // 120) + b_), ()))
    for _ in range(60000):
        y = rs.uniform(250, END); x = rs.uniform(-500 - y * .72, 500 + y * .72)
        if inside(x, y) < 12 or not far(x, y, 62) or min(math.hypot(x - h[0], y - h[1]) for h in hero) < 80: continue
        v_ = rs.randrange(10); T.place(T.proto(('bit', v_), lambda: quarter(v_ + 50, rs.choice(['villa', 'villa', 'flat']), 42., 34.)), x, y, z, rs.uniform(0, 3.1), 1., False); near_.setdefault((int(x // 120), int(y // 120)), []).append((x, y)); cnt += 1
    print('blocks', cnt)
    for i, (x, y, kd, H, t) in enumerate(hero): T.tower(x, y, z, t, H, kd, hero=i + 1)
    T.wood = [q for q in T.wood if inside(q[0], q[1]) > 0]; T.wood += [(x, y, z + float(rise(x, y)) - 5, rs.uniform(11, 19)) for x, y in ((hx + rs.gauss(0, hr * .62), hs + rs.gauss(0, hr * .5)) for _ in range(15000)) if hill(x, y)]
    for B, sg in ((lb, -1), (rb, 1)): T.wood += [(at_(y, B) + sg * rs.uniform(4, 44), y, z + .5, rs.uniform(7, 12)) for y in np.arange(700, END - 340, 9) if rs.random() < .6]
    # 산꼭대기의 전망탑
    m = Mesh(); q = z + float(rise(hx, hs)) - 8; m.lathe(hx, hs, q, [(24, 0), (24, 14), (9, 17), (7, 24), (6, 104)], 24, 'white'); m.lathe(hx, hs, q + 104, [(6, 0), (17, 9), (19, 12)], 32, 'white'); m.lathe(hx, hs, q + 116, [(18.6, 0), (19, 12)], 32, 'lobby'); m.lathe(hx, hs, q + 128, [(20, 0), (20, 3), (14, 6), (14, 15), (10, 18), (4, 20)], 32, 'white'); m.lathe(hx, hs, q + 128.3, [(20.3, 0), (20.3, 1.6)], 32, 'lineC'); m.lathe(hx, hs, q + 148, [(3.2, 0), (2.7, 44), (1.5, 45), (1.2, 84), (.5, 108)], 10, 'steel'); m.lathe(hx, hs, q + 256, [(1.4, 0), (1.4, 3), (.1, 5)], 8, 'lineR'); G.append(m.object('lookout'))
    m = Mesh(); tr = [(hx + hr * (1.25 - 1.2 * t) * math.cos(4.6 * t + 3.6), hs + hr * .78 * (1.25 - 1.2 * t) * math.sin(4.6 * t + 3.6)) for t in np.linspace(0, 1, 150)]
    for x, y in tr: h = z + float(rise(x, y)) + 9; m.box((x, y, h), (1.7, 1.7, 1.7), 0, 'lineW') # 산길의 등불
    G.append(m.object('trail'))
    k0 = T.n; wide = 30
    for i, y in enumerate((1750, 2650, 3550, 4400, S0 + 620, S0 + 1250, s1 - 260, s1 + 330)):
        if y > END - 500: continue
        c, d = at_(y, rx), at_(y, w); T.road([(c - d - 330, y - 22), (c - d - 90, y - 10), (c, y), (c + d + 90, y + 10), (c + d + 330, y + 22)], [z + 1, 24, 30, 24, z + 1], wide, True, base=0)
    for v, sg in ((lb, -1), (rb, 1)): T.road([(at_(y, v) + sg * 74, y) for y in np.arange(700, END - 420, 210)], 17, 26, True, base=z)
    T.finish(2, F.put); F.warp(*G, *[bpy.data.objects[f'road{i + 1}'] for i in range(k0, T.n)])
    b = [boat(60, 1).object('b0', False), boat(90, 3).object('b1', False)]; q = np.array([(at_(2050, rx) - 60, 2050, 1.5), (at_(3100, rx) + 90, 3100, 1.3), (at_(s1 - 560, rx), s1 - 560, 1.2), (at_(s1 + 100, rx) + 60, s1 + 100, 1.8)]); scatter('boats', *F.put(np.c_[q[:, :2], np.full(len(q), .2)], q[:, 2]), 1., [0, 1, 1, 0], b)
    kit.grid('sea', *np.meshgrid([-46000., 46000.], [-300., 58000.]), np.full((2, 2), -3.), 'river'); hills(8, 0, 21000, 1100, 30000)
    b = [boat(150, 5).object('s0', False)]; q = np.array([(5200, 8600, .2), (-5900, 9800, 2.9), (7400, 12500, .1), (4300, 7400, 3.3)]); scatter('ships', np.c_[q[:, :2], np.full(len(q), -2.)], q[:, 2], 1., [0] * 4, b)
    # 사람이 선 바위 언덕: 사람 쪽이 높고 한쪽으로 흘러내려 아래 도시가 보인다
    px, py = (-1.6, 40.) if tall else (-9.6, 40.); drop = .20 if tall else .150; gz = EYE - py * drop
    X, Y = kit.fan(3., 90., .78, 700, 480); off = X - px; side = np.where(off > 0, .020 * np.maximum(off - 1.2, 0) ** 1.75, .006 * np.maximum(-off - 2, 0) ** 1.6); lim = py + 1.6 + 3.2 * (fbm(X / 3.1, X * 0, 4, 31) - .5) - np.where(off > 0, .20 * off, .05 * -off)
    rock = ridged(X / 7, Y / 7, 6, 5); crest = gz - side + .75 * (fbm(X / 5, Y / 5, 5, 3) - .5) * smooth(.8, 4, np.hypot(off, Y - py)) + .55 * (rock - .45) * smooth(1, 5, np.hypot(off, Y - py)) + .05 * (fbm(X / .5, Y / .5, 4, 9) - .5); Z = crest - np.where(Y > lim, 1.1 * np.maximum(Y - lim, 0) ** 1.35, 0) - .018 * np.maximum(lim - Y, 0); kit.grid('ridge', X, Y, Z, 'turf')
    yy, xx, zz = Y.ravel(), X.ravel(), Z.ravel(); near = np.argmin((xx - px) ** 2 + (yy - py) ** 2); person(px, py, float(zz[near]) - .02, 1.02).object('person')
    g = np.random.default_rng(3); ok = np.flatnonzero((yy > 8) & (yy < lim.ravel() + .6) & (np.abs(xx) < yy * .78) & (fbm(xx / 2.2, yy / 2.2, 4, 14) > .43) & (np.hypot(xx - px, yy - py) > .5)); c = g.choice(ok, 26000); tuft = []
    for i in range(4): m = Mesh(); kit.blades(m, g, 34, .24, .20, 'dry', .006); tuft.append(m.object(f'tuft{i}', False))
    scatter('grass', np.stack([xx[c] + g.normal(0, .1, len(c)), yy[c] + g.normal(0, .1, len(c)), zz[c] - .03], 1), g.uniform(0, 6, len(c)), g.uniform(.4, 1.2, len(c)), g.integers(0, 4, len(c)), tuft)
    # 하늘을 나는 차의 길: 강을 따라 벽을 타고 오르는 네 줄 (x, 땅을 따라간 거리, 땅에서의 높이)
    sky = [[(at_(y, rx) + k * at_(y, w), y, z + h) for y in np.arange(900, END - 420, 60)] for k, h in ((-.62, 150), (-.30, 215), (.34, 180), (.66, 130))]
    return {'eye': (0, 0, EYE), 'wide': (-.62, .62, -.245, .4525), 'tall': (-.28, .28, -.34, .78), 'low': (116, 13), 'high': (-146, 27), 'lobe': .5, 'warp': F.map, 'sky': sky}

def kit_bulb(p, power): L = bpy.data.lights.new('bulb', 'POINT'); L.energy = power; L.color = (1, .7, .42); L.shadow_soft_size = .15; o = bpy.data.objects.new('bulb', L); o.location = p; bpy.context.scene.collection.objects.link(o)

SCENES = {'downtown': downtown, 'elevator': elevator, 'riverside': riverside, 'folded': folded}
