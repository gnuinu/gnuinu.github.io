"""중세 판타지 배경을 짓는 도구: 돌탑, 성벽, 집, 나무, 꽃, 땅. 단위는 미터, z 가 위, 카메라는 +y 를 본다."""
import bpy, math, random
import numpy as np
from mathutils import Vector

TAU = math.tau

# ── 잡음 ──────────────────────────────────────────────────
def _hash(ix, iy, seed):
    n = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + seed * 1442695041) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535.0

def noise(x, y, seed=0):
    x, y = np.asarray(x, float), np.asarray(y, float)
    ix, iy = np.floor(x), np.floor(y); fx, fy = x - ix, y - iy
    fx, fy = fx * fx * fx * (fx * (fx * 6 - 15) + 10), fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    a, b, c, d = (_hash(ix + i, iy + j, seed) for j in (0, 1) for i in (0, 1))
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy

def fbm(x, y, oct=5, seed=0, gain=.5):
    s, a, t = 0, 1, 0
    for i in range(oct):
        s = s + a * noise(x, y, seed + i * 17); t += a; a *= gain
        x, y = (x * .8 - y * .6) * 2.03 + 11.7, (x * .6 + y * .8) * 2.03 + 3.1
    return s / t

def ridged(x, y, oct=6, seed=0, gain=.52):
    s, a, t, w = 0, 1, 0, 1
    for i in range(oct):
        n = 1 - np.abs(noise(x, y, seed + i * 13) * 2 - 1); n = n * n * w; w = np.clip(n * 1.8, 0, 1)
        s = s + a * n; t += a; a *= gain
        x, y = (x * .8 - y * .6) * 2.07 + 5.3, (x * .6 + y * .8) * 2.07 + 9.1
    return s / t

def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ── 재질 ──────────────────────────────────────────────────
# 재질마다 AOV 두 개를 낸다. ALB: 빛을 받기 전의 색, MASK: 물(R), 바람에 흔들림(G), 창문과 등불(B)
MATS = {}
def material(name, build, mask=(0, 0, 0)):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    N = Nodes(t); color, shader = build(N)
    out = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(shader, out.inputs[0])
    for aov, v in (('ALB', color), ('MASK', mask)):
        n = t.nodes.new('ShaderNodeOutputAOV'); n.aov_name = aov; N.put(n.inputs['Color'], v)
    MATS[name] = m; return m

class Nodes:
    """노드를 짧게 잇는 도우미"""
    def __init__(s, t): s.t = t
    def put(s, sock, v):
        if v is None: return
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, sock)
        elif isinstance(v, (tuple, list)):
            d = sock.default_value
            sock.default_value = (*v, 1)[:len(d)] if len(d) == 4 else v
        else:
            try: sock.default_value = v
            except TypeError: sock.default_value = (v,) * len(sock.default_value)
    def new(s, kind, out=0, _set=None, **kw):
        n = s.t.nodes.new('ShaderNode' + kind)
        for k, v in (_set or {}).items(): setattr(n, k, v)
        for k, v in kw.items(): s.put(n.inputs[int(k[1:])] if k[0] == 'i' and k[1:].isdigit() else n.inputs[k.replace('_', ' ')], v)
        return n.outputs[out]
    def math(s, op, a, b=None, c=None, clamp=False): return s.new('Math', _set={'operation': op, 'use_clamp': clamp}, i0=a, i1=b, i2=c)
    def mix(s, f, a, b, mode='MIX'):
        n = s.t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = mode
        s.put(n.inputs[0], f); s.put(n.inputs[6], a); s.put(n.inputs[7], b); return n.outputs[2]
    def range(s, v, a, b, c=0., d=1.): return s.new('MapRange', _set={'interpolation_type': 'SMOOTHSTEP'}, Value=v, From_Min=a, From_Max=b, To_Min=c, To_Max=d)
    def pos(s): return s.new('NewGeometry', 'Position')
    def noise(s, scale, detail=5., vec=None, rough=.55): return s.new('TexNoise', 0, Vector=vec if vec is not None else s.pos(), Scale=scale, Detail=detail, Roughness=rough)
    def scaled(s, vec, k):
        n = s.t.nodes.new('ShaderNodeVectorMath'); n.operation = 'MULTIPLY'; s.put(n.inputs[0], vec); n.inputs[1].default_value = k; return n.outputs[0]
    def bump(s, h, strength=.5, dist=.1): return s.new('Bump', Strength=strength, Distance=dist, Height=h)
    def diffuse(s, c, rough=.9, normal=None, spec=.25, trans=0):
        b = s.t.nodes.new('ShaderNodeBsdfPrincipled'); s.put(b.inputs['Base Color'], c); s.put(b.inputs['Roughness'], rough); s.put(b.inputs['Specular IOR Level'], spec)
        if normal is not None: s.put(b.inputs['Normal'], normal)
        if not trans: return b.outputs[0]
        tr = s.new('BsdfTranslucent', Color=c); return s.new('MixShader', i0=trans, i1=b.outputs[0], i2=tr)
    def sep(s, v, i): return s.new('SeparateXYZ', i, Vector=v)

def stone(light, dark, warm=(.30, .22, .15), brick=(1.1, .42), moss=.35):
    def f(N):
        uv = N.new('UVMap'); P = N.pos()
        n = N.t.nodes.new('ShaderNodeTexBrick'); n.offset = .5
        for k, v in {'Vector': uv, 'Scale': 1., 'Mortar Size': .028, 'Mortar Smooth': .4, 'Brick Width': brick[0], 'Row Height': brick[1], 'Color1': (1, 1, 1), 'Color2': (.52, .52, .52), 'Mortar': (.22, .22, .22)}.items(): N.put(n.inputs[k], v)
        big, fine = N.noise(.045, 6.), N.noise(1.6, 6.)
        c = N.mix(N.range(big, .38, .66), dark, light); c = N.mix(N.range(fine, .45, .78, 0, .5), c, warm)
        c = N.mix(.62, c, n.outputs[0], 'MULTIPLY')
        # 빗물 자국: 아래로 길게
        s = N.noise(1., 4., N.scaled(P, (.9, .9, .07))); c = N.mix(N.range(s, .5, .72, 0, .55), c, (.055, .052, .05))
        up = N.sep(N.new('NewGeometry', 'Normal'), 2); c = N.mix(N.math('MULTIPLY', N.range(up, .35, .8), moss * 1.6, clamp=True), c, (.075, .085, .035))
        h = N.math('ADD', N.math('MULTIPLY', n.outputs[1], -1.), N.math('MULTIPLY', fine, .8))
        return c, N.diffuse(c, .92, N.bump(h, .7, .08))
    return f

def tiles(a, b, row=.42, moss=.3):
    def f(N):
        uv = N.new('UVMap'); n = N.t.nodes.new('ShaderNodeTexBrick'); n.offset = .5
        for k, v in {'Vector': uv, 'Scale': 1., 'Mortar Size': .03, 'Mortar Smooth': .6, 'Brick Width': row * .8, 'Row Height': row, 'Color1': (1, 1, 1), 'Color2': (.45, .45, .45), 'Mortar': (.12, .12, .12)}.items(): N.put(n.inputs[k], v)
        c = N.mix(N.range(N.noise(.22, 5.), .35, .68), a, b); c = N.mix(.75, c, n.outputs[0], 'MULTIPLY')
        c = N.mix(N.range(N.noise(.8, 6.), .55, .74, 0, moss), c, (.07, .085, .03))
        # 겹쳐 얹은 기와: 줄마다 아래쪽이 들린다
        saw = N.math('FRACT', N.math('DIVIDE', N.sep(uv, 1), row)); h = N.math('SUBTRACT', N.math('MULTIPLY', saw, -.6), n.outputs[1])
        return c, N.diffuse(c, .75, N.bump(h, .8, .09), .35)
    return f

def flat(c, rough=.8, spec=.3, vary=0., trans=0.):
    def f(N):
        k = c
        if vary:
            r = N.new('ObjectInfo', 'Random'); h = N.t.nodes.new('ShaderNodeHueSaturation'); N.put(h.inputs['Color'], c)
            N.put(h.inputs['Value'], N.range(r, 0, 1, 1 - vary, 1 + vary)); N.put(h.inputs['Hue'], N.range(N.math('FRACT', N.math('MULTIPLY', r, 7.13)), 0, 1, .5 - vary * .05, .5 + vary * .05)); k = h.outputs[0]
        return k, N.diffuse(k, rough, None, spec, trans)
    return f

def glow(rgb, power):
    return lambda N: ((.02, .018, .02), N.new('AddShader', i0=N.diffuse((.02, .018, .02), .2, None, .5), i1=N.new('Emission', Color=rgb, Strength=N.math('MULTIPLY', LAMP(N), power))))

def LAMP(N):
    """등불 스위치: 장면을 찍을 때 켜고 끈다"""
    n = N.t.nodes.new('ShaderNodeValue'); n.name = 'LAMP'; n.outputs[0].default_value = 0; return n.outputs[0]

def lamps(on):
    for m in bpy.data.materials:
        if m.node_tree and 'LAMP' in m.node_tree.nodes: m.node_tree.nodes['LAMP'].outputs[0].default_value = on

# ── 입체 ──────────────────────────────────────────────────
class Mesh:
    def __init__(s): s.v, s.uv, s.f, s.m, s.names, s.n, s.sm = [], [], [], [], [], 0, []
    def mat(s, name):
        if name not in s.names: s.names.append(name)
        return s.names.index(name)
    def add(s, v, uv, f, mat, smooth=False):
        s.v.append(np.asarray(v, float)); s.uv.append(np.asarray(uv, float)); k = s.mat(mat)
        for q in f: s.f.append(tuple(i + s.n for i in q)); s.m.append(k); s.sm.append(smooth)
        s.n += len(v)
    def quad(s, a, b, c, d, mat, k=1., uv0=(0, 0)):
        a, b, c, d = map(np.array, (a, b, c, d)); w, h = np.linalg.norm(b - a), np.linalg.norm(d - a); u, v = uv0
        s.add([a, b, c, d], [(u, v), (u + w * k, v), (u + w * k, v + h * k), (u, v + h * k)], [(0, 1, 2, 3)], mat)
    def box(s, c, size, rot=0, mat='stone', top=None, taper=1., uv0=None):
        """c 는 밑면의 한가운데"""
        x, y, z = size; ca, sa = math.cos(rot), math.sin(rot); q = lambda px, py, pz: (c[0] + px * ca - py * sa, c[1] + px * sa + py * ca, c[2] + pz)
        x, y = x / 2, y / 2; t = taper; lo = [(-x, -y), (x, -y), (x, y), (-x, y)]; o = uv0 or (c[0] * 1.7 + c[1], c[2])
        for i in range(4):
            a, b = lo[i], lo[(i + 1) % 4]; s.quad(q(*a, 0), q(*b, 0), q(b[0] * t, b[1] * t, z), q(a[0] * t, a[1] * t, z), mat, uv0=o)
        s.quad(*[q(a * t, b * t, z) for a, b in lo], top or mat); s.quad(*[q(a, b, 0) for a, b in lo[::-1]], mat)
    def lathe(s, x, y, z, prof, seg, mat, rot=0, smooth=None):
        """prof: [(반지름, 높이)] 아래에서 위로"""
        smooth = seg > 10 if smooth is None else smooth; a = np.linspace(0, TAU, seg + 1) + rot; r0 = max(r for r, _ in prof); v, uv, d = [], [], 0
        for i, (r, h) in enumerate(prof):
            if i: d += math.dist(prof[i], prof[i - 1])
            v += [(x + r * math.cos(t), y + r * math.sin(t), z + h) for t in a]; uv += [(k * TAU * r0 / seg, z + d) for k in range(seg + 1)]
        w = seg + 1; s.add(v, uv, [(i * w + k, i * w + k + 1, (i + 1) * w + k + 1, (i + 1) * w + k) for i in range(len(prof) - 1) for k in range(seg)], mat, smooth)
    def gable(s, c, l, w, h, rot, mat, over=.4, wall='stone'):
        """맞배지붕: l 이 용마루 방향"""
        ca, sa = math.cos(rot), math.sin(rot); q = lambda px, py, pz: (c[0] + px * ca - py * sa, c[1] + px * sa + py * ca, c[2] + pz)
        k = over; L, W = l / 2 + k, w / 2 + k; dz = -h * k / (w / 2)
        for sgn in (1, -1):
            s.quad(q(-L * sgn, -W * sgn, dz), q(L * sgn, -W * sgn, dz), q(L * sgn, 0, h), q(-L * sgn, 0, h), mat); t = .18
            s.quad(q(-L * sgn, 0, h - t), q(L * sgn, 0, h - t), q(L * sgn, -W * sgn, dz - t), q(-L * sgn, -W * sgn, dz - t), 'wood')
            s.quad(q(-L * sgn, -W * sgn, dz - t), q(L * sgn, -W * sgn, dz - t), q(L * sgn, -W * sgn, dz), q(-L * sgn, -W * sgn, dz), 'wood')
            e = l / 2 * sgn; s.add([q(e, -w / 2 * sgn, 0), q(e, w / 2 * sgn, 0), q(e, 0, h)], [(0, c[2]), (w, c[2]), (w / 2, c[2] + h)], [(0, 1, 2)], wall)
            E_ = L * sgn; s.add([q(E_, -W * sgn, dz), q(E_, 0, h), q(E_, 0, h - t * 1.6), q(E_, -W * sgn, dz - t * 1.6), q(E_, W * sgn, dz), q(E_, W * sgn, dz - t * 1.6)], [(0, 0)] * 6, [(0, 3, 2, 1), (1, 2, 5, 4)], 'wood')
    def window(s, p, d, w, h, lit, frame='trim', arch=True, up=(0, 0, 1)):
        """벽에 붙은 창. p 는 창턱 가운데, d 는 바깥 방향"""
        d = np.array([d[0], d[1], 0.]); d /= np.linalg.norm(d); r = np.array([-d[1], d[0], 0.]); p = np.array(p, float); u = np.array([0, 0, 1.])
        shape = [(-.5, 0), (.5, 0), (.5, .72), (.36, .88), (0, 1.06), (-.36, .88), (-.5, .72)] if arch else [(-.5, 0), (.5, 0), (.5, 1), (-.5, 1)]
        out = [p + r * a * w + u * b * h + d * .03 for a, b in shape]; s.add(out, [(a, b) for a, b in shape], [tuple(range(len(shape)))], lit)
        big = [p + r * a * (w + .30 * min(1, w)) + u * (b * h * 1.05 - .1 * min(1, w)) + d * .015 for a, b in shape]; pro = [q + d * .16 * min(1.6, w) for q in big]; inn = [q + d * .15 * min(1.6, w) for q in out]; n = len(shape)
        s.add(pro + inn + big, [(a, b) for a, b in shape] * 3, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [(2 * n + i, 2 * n + (i + 1) % n, (i + 1) % n, i) for i in range(n)], frame)
        if w > .7:
            m = .045 * w
            for a in ((0,) if w < 1.6 else (-.17, .17)): s.quad(p + r * (a * w - m) + d * .08, p + r * (a * w + m) + d * .08, p + r * (a * w + m) + u * h * .97 + d * .08, p + r * (a * w - m) + u * h * .97 + d * .08, frame)
            for b in (.33, .66): s.quad(p - r * w * .5 + u * (h * b - m) + d * .08, p + r * w * .5 + u * (h * b - m) + d * .08, p + r * w * .5 + u * (h * b + m) + d * .08, p - r * w * .5 + u * (h * b + m) + d * .08, frame)
    def object(s, name, link=True):
        me = bpy.data.meshes.new(name); me.from_pydata(np.concatenate(s.v).tolist(), [], s.f); uv = np.concatenate(s.uv)
        idx = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', idx); me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv[idx].astype(np.float32).ravel())
        for n in s.names: me.materials.append(MATS[n])
        me.polygons.foreach_set('material_index', np.array(s.m, np.int32)); me.polygons.foreach_set('use_smooth', np.array(s.sm, bool)); me.update()
        o = bpy.data.objects.new(name, me)
        if link: bpy.context.scene.collection.objects.link(o)
        return o

# ── 성 ────────────────────────────────────────────────────
R = random.Random(7)
GLOW = 1.
def lit(p=.55): p = min(.95, p * GLOW); return 'lamp1' if (k := R.random()) < p * .5 else 'lamp2' if k < p else 'glass'

def battlement(m, x, y, z, r, seg, mat='stone', h=None):
    """탑 꼭대기의 톱니 난간"""
    h = h or min(1.9, r * .4); n = max(8, int(TAU * r / 1.9)); m.lathe(x, y, z, [(r, 0), (r, h * .55), (r - .45, h * .55), (r - .45, -.2), (0.01, -.2)], seg, mat, smooth=False)
    for i in range(n):
        a = TAU * i / n; m.box((x + (r - .22) * math.cos(a), y + (r - .22) * math.sin(a), z + h * .5), (.46, TAU * r / n * .56, h * .62), a, mat)

def spire(m, x, y, z, r, h, seg, mat='slate', bend=.12):
    prof = [(r * 1.13, -.25), (r * 1.13, 0), (r * (.82 - bend * .4), h * .14), (r * (.56 - bend * .3), h * .37), (r * .27, h * .68), (.09, h)]
    m.lathe(x, y, z, prof, seg, mat, smooth=False); k = max(.12, r * .05); m.lathe(x, y, z + h - .1, [(k, 0), (k * .6, k * 3), (k * 1.9, k * 5), (k * 1.9, k * 6.5), (k * .5, k * 8), (.02, k * 20)], 6, 'gold')

def tower(m, x, y, z, h, r, roof=2.6, seg=16, tiers=1, mat='stone', wins=.55, slate='slate', dormer=True, flare=1.28, down=0):
    """둥근 탑. tiers 가 2 이상이면 위로 갈수록 가늘어지는 고딕 탑"""
    z0, rr = z, r; hs = [h] if tiers == 1 else [h * k for k in ((.58, .42) if tiers == 2 else (.46, .31, .23))]
    if down: m.lathe(x, y, z - down, [(r * flare * 1.1, 0), (r * flare, down)], seg, mat)
    for i, th in enumerate(hs):
        prof = [(rr * (flare if i == 0 else 1.04), 0), (rr * (1.06 if i == 0 else 1.02), min(th * .16, rr * 2)), (rr, min(th * .24, rr * 3))]; k = max(1, int(th / (rr * 3.6)))
        for j in range(1, k + 1):
            b = th * (.24 + .66 * j / (k + 1)); prof += [(rr, b), (rr * 1.05, b + .12), (rr * 1.05, b + .5), (rr, b + .62)]
        prof += [(rr, th - rr * .55), (rr * 1.2, th - rr * .12), (rr * 1.2, th)]; m.lathe(x, y, z, prof, seg, mat)
        for j in range(int(rr * 1.4) + 5): # 처마 받침돌
            a = TAU * j / (int(rr * 1.4) + 5); m.box((x + rr * 1.08 * math.cos(a), y + rr * 1.08 * math.sin(a), z + th - rr * .62), (rr * .26, rr * .15, rr * .42), a, mat)
        n, rows = max(3, int(TAU * rr / 5)), max(1, int(th / 9))
        for q in range(rows):
            zz = z + th * (.14 + .74 * (q + .5) / rows); w = min(1.5, rr * .2) * (1.35 if q == rows - 1 else 1)
            for j in range(n):
                if R.random() < .72: a = TAU * (j + (q % 2) * .5) / n + .2; m.window((x + rr * 1.01 * math.cos(a), y + rr * 1.01 * math.sin(a), zz), (math.cos(a), math.sin(a)), w, w * (3 if q == rows - 1 else 2.3), lit(wins))
        if tiers > 1 and rr > 1.6: # 세로 버팀벽과 작은 첨탑
            nb = 8 if rr > 3 else 6
            for j in range(nb):
                a = TAU * j / nb + .39; bx, by = x + rr * 1.1 * math.cos(a), y + rr * 1.1 * math.sin(a); bw = rr * .24; m.box((bx, by, z), (bw * 1.9, bw, th + rr * .45), a, mat, taper=.8); m.lathe(bx, by, z + th + rr * .42, [(bw * .95, 0), (bw * 1.05, bw * .4), (bw * .3, bw * 3.4), (.03, bw * 6)], 4, slate, a + .785, False)
        z += th
        if i < len(hs) - 1: battlement(m, x, y, z, rr * 1.2, seg, mat, rr * .3); rr *= .7
    battlement(m, x, y, z, rr * 1.2, seg, mat)
    if roof:
        m.lathe(x, y, z - .3, [(rr * .98, 0), (rr * .98, rr * .5)], seg, mat); spire(m, x, y, z + rr * .5, rr, rr * roof, max(8, seg), slate)
        if dormer and rr > 2.2:
            for j in range(4):
                a = TAU * j / 4 + R.random(); zz = z + rr * .5 + rr * roof * .16; d = rr * .74; c = (x + d * math.cos(a), y + d * math.sin(a), zz - rr * .1); m.box(c, (rr * .5, rr * .34, rr * .42), a, mat); m.gable((c[0], c[1], c[2] + rr * .42), rr * .55, rr * .36, rr * .34, a, slate, .06, mat); m.window((c[0] + rr * .26 * math.cos(a), c[1] + rr * .26 * math.sin(a), c[2] + rr * .08), (math.cos(a), math.sin(a)), rr * .17, rr * .3, lit(.7))
    return z

def wall(m, a, b, z, h, t=2.2, mat='stone', base=6):
    """톱니를 얹은 성벽. z 는 (시작, 끝) 높이"""
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.linalg.norm(d); rot = math.atan2(d[1], d[0]); n = max(1, int(L / 9))
    for i in range(n):
        p = a + d * (i + .5) / n; zz = z[0] + (z[1] - z[0]) * (i + .5) / n; k = L / n; m.box((p[0], p[1], zz - base), (k + .05, t, h + base), rot, mat); c = int(k / 1.8); nrm = np.array([d[1], -d[0]]) / L
        for sgn in (1, -1):
            q = p + nrm * sgn * (t / 2 + .12); m.box((q[0], q[1], zz + h - .5), (k + .05, .5, 1.05), rot, mat)
            for j in range(c): e = q + d / L * k * ((j + .5) / c - .5); m.box((e[0], e[1], zz + h + .5), (k / c * .56, .5, .95), rot, mat)
        if i % 2 == 0: q = p + nrm * (t / 2); m.window((q[0], q[1], zz + h * .5), nrm, .5, 1.6, lit(.35))

def hall(m, x, y, z, l, w, h, rot, roof=1.25, mat='stone', slate='slate', wins=.75, bays=None, rose=True, base=8):
    """큰 창과 버팀벽이 늘어선 고딕 건물. l 이 긴 쪽"""
    ca, sa = math.cos(rot), math.sin(rot); q = lambda px, py, pz=0: (x + px * ca - py * sa, y + px * sa + py * ca, z + pz); m.box((x, y, z - base), (l, w, h + base), rot, mat); m.gable((x, y, z + h), l, w, w * roof / 2 * 1.2, rot, slate, .5, mat); bays = bays or max(2, int(l / 5.5)); k = l / bays
    for sgn in (1, -1):
        nx, ny = -sa * sgn, ca * sgn
        for i in range(bays + 1):
            p = q(-l / 2 + i * k, sgn * (w / 2 + .7)); b = k * .2; m.box((p[0], p[1], z - base), (b, 1.9, h * .72 + base), rot, mat, taper=.86); p = q(-l / 2 + i * k, sgn * (w / 2 + .15)); m.box((p[0], p[1], z + h * .7), (b, .9, h * .42), rot, mat); m.lathe(p[0], p[1], z + h * 1.12, [(b * .8, 0), (b * .8, b * .5), (.04, b * 5)], 4, slate, rot + .785, False)
        for i in range(bays): p = q(-l / 2 + (i + .5) * k, sgn * w / 2, h * .22); m.window(p, (nx, ny), k * .46, h * .56, lit(wins))
    for sgn in (1, -1):
        d = (ca * sgn, sa * sgn)
        for o, a, b in ((0, .24, .62), (-.29, .15, .44), (.29, .15, .44)): m.window(q(sgn * l / 2, o * w, h * .2), d, w * a, h * b, lit(wins))
        if rose: p = np.array(q(sgn * l / 2, 0, h * 1.12)); m.window(p, d, w * .2, w * .2, lit(wins))

def house(seed, w=None, l=None, h=None, tim=True):
    """마을 집 한 채 (밑면이 원점)"""
    global R; old, R = R, random.Random(seed); m = Mesh(); w, l, h = w or R.uniform(5, 7), l or R.uniform(7, 11), h or R.choice([5.2, 6, 8, 8.6]); wallm = R.choice(['plaster', 'plaster', 'plaster2', 'rubble']); roof = R.choice(['tile', 'tile', 'tile2', 'slate2']); rh = w * R.uniform(.5, .72)
    m.box((0, 0, -5), (l + .3, w + .3, 6), 0, 'rubble'); m.box((0, 0, 1), (l, w, h - 1), 0, wallm); m.gable((0, 0, h), l, w, rh, 0, roof, .55, wallm)
    if h > 7: m.box((0, 0, h * .5), (l + .5, w + .7, .35), 0, 'wood')
    if wallm != 'rubble' and tim:
        for sx in (-1, 1):
            for sy in (-1, 1): m.box((sx * l / 2, sy * w / 2, 1), (.34, .34, h - 1), 0, 'wood')
        for sy in (-1, 1):
            for z in (h * .5 + .1, h - .35): m.box((0, sy * (w / 2 + .03), z), (l, .22, .26), 0, 'wood')
            for i in range(1, int(l / 2)): m.box((-l / 2 + i * 2, sy * (w / 2 + .03), h * .5), (.2, .2, h * .5), 0, 'wood')
        for sx in (-1, 1):
            for z in (h * .5 + .1, h - .1): m.box((sx * (l / 2 + .03), 0, z), (.22, w, .26), 0, 'wood')
            m.box((sx * (l / 2 + .03), 0, h * .5), (.2, .22, h * .5 + rh * .8), 0, 'wood')
    for fl in range(2 if h > 5.5 else 1):
        z = 1.7 + fl * h * .47
        for sy in (-1, 1):
            for i in range(int(l / 2.4)):
                if R.random() < .74: m.window((-l / 2 + 1.3 + i * 2.4, sy * w / 2, z), (0, sy), .95, 1.35, lit(.5), 'wood', False)
        for sx in (-1, 1):
            for i in range(int(w / 2.6)):
                if R.random() < .8: m.window((sx * l / 2, -w / 2 + 1.5 + i * 2.6, z), (sx, 0), .95, 1.35, lit(.5), 'wood', False)
    if R.random() < .7: m.window((l / 2, 0, h + rh * .22), (1, 0), .8, 1.1, lit(.6), 'wood', False); m.window((-l / 2, 0, h + rh * .22), (-1, 0), .8, 1.1, lit(.6), 'wood', False)
    if R.random() < .6:
        for sy in (-1, 1): # 지붕창
            cx = R.uniform(-l * .25, l * .25); m.box((cx, sy * w * .27, h + rh * .3), (1.7, w * .3, 1.35), 0, wallm); m.gable((cx, sy * w * .27, h + rh * .3 + 1.35), w * .34, 1.7, .95, math.pi / 2, roof, .18, wallm); m.window((cx, sy * w * .425, h + rh * .3 + .2), (0, sy), .75, .95, lit(.6), 'wood', False)
    for _ in range(R.choice([1, 1, 2])): cx = R.uniform(-l * .38, l * .38); cy = R.choice([-1, 1]) * w * .14; m.box((cx, cy, h + rh * .3), (1, .9, rh * .7 + 1.7), 0, 'rubble'); m.box((cx, cy, h + rh + 1.7), (1.25, 1.15, .25), 0, 'rubble'); m.lathe(cx, cy, h + rh + 1.95, [(.24, 0), (.2, .6)], 7, 'tile')
    R = old; return m

# ── 풀과 나무 ─────────────────────────────────────────────
def blades(m, rng, n, h, spread, mat, w=.012):
    for _ in range(n):
        a, d = rng.uniform(0, TAU), spread * math.sqrt(rng.random()); x, y = d * math.cos(a), d * math.sin(a); H = h * rng.uniform(.55, 1.15); b = rng.uniform(0, TAU); lean = rng.uniform(.1, .55) * H; c, s = math.cos(b), math.sin(b); v, uv = [], []
        for i in range(4):
            t = i / 3; k = w * (1 - t * .93); o = lean * t * t; v += [(x + c * o - s * k, y + s * o + c * k, H * t * (1 - .12 * t)), (x + c * o + s * k, y + s * o - c * k, H * t * (1 - .12 * t))]; uv += [(0, t), (1, t)]
        m.add(v, uv, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(3)], mat, True)

def flower(rng, petals, col, size, h, cup, heart='heart', stems=1):
    m = Mesh()
    for _ in range(stems):
        a = rng.uniform(0, TAU); lean = rng.uniform(.02, .14); H = h * rng.uniform(.75, 1.15); ox, oy = (rng.uniform(-.1, .1), rng.uniform(-.1, .1)) if stems > 1 else (0, 0); tx, ty = ox + lean * math.cos(a), oy + lean * math.sin(a); v = []
        for i in range(5):
            t = i / 4; cx, cy = ox + (tx - ox) * t * t, oy + (ty - oy) * t * t; v += [(cx + .0035 * math.cos(k * TAU / 3), cy + .0035 * math.sin(k * TAU / 3), H * t) for k in range(3)]
        m.add(v, [(0, 0)] * len(v), [(i * 3 + k, i * 3 + (k + 1) % 3, i * 3 + 3 + (k + 1) % 3, i * 3 + 3 + k) for i in range(4) for k in range(3)], 'stem', True)
        tilt, td = rng.uniform(.1, .7), rng.uniform(0, TAU); zv = Vector((math.sin(tilt) * math.cos(td), math.sin(tilt) * math.sin(td), math.cos(tilt))); q = zv.to_track_quat('Z', 'Y'); base = Vector((tx, ty, H)); S = size * rng.uniform(.8, 1.2)
        for p in range(petals):
            pa = TAU * p / petals + rng.uniform(-.12, .12); wid = TAU / petals * (.8 if petals < 7 else .5); v, uv, nu, ni = [], [], (9 if petals < 7 else 5), 6
            fold = rng.uniform(.75, 1.2)
            for i in range(ni):
                for j in range(nu):
                    s = j / (nu - 1) * 2 - 1; t = i / (ni - 1) * (1 - .30 * abs(s) ** 2.6 + .035 * math.sin(s * 7 + p * 3)); rr = S * math.sin(t * math.pi / 2) * (1 - .1 * cup); zz = S * cup * fold * t ** 1.8
                    an = pa + s * wid * math.sin(math.pi * (.12 + t * .60)); wob = S * .08 * math.sin(s * 6 + p * 2.1 + t * 3) * t; c = Vector((rr * math.cos(an), rr * math.sin(an), zz + wob)); v.append(tuple(base + q @ c)); uv.append((s * .5 + .5, t))
            m.add(v, uv, [(i * nu + j, i * nu + j + 1, (i + 1) * nu + j + 1, (i + 1) * nu + j) for i in range(ni - 1) for j in range(nu - 1)], col, True)
        v = [tuple(base + q @ Vector((S * .17 * math.cos(k * TAU / 7) * c, S * .17 * math.sin(k * TAU / 7) * c, zz))) for c, zz in ((1, .004), (.9, S * .16), (.35, S * .22)) for k in range(7)]
        m.add(v, [(0, 0)] * 21, [(i * 7 + k, i * 7 + (k + 1) % 7, i * 7 + 7 + (k + 1) % 7, i * 7 + 7 + k) for i in range(2) for k in range(7)] + [tuple(range(14, 21))], heart, True)
    return m

def tree(seed, kind='oak', n=3200, fine=1.):
    """높이 1 짜리 나무. 잎은 작은 조각을 수천 장 뿌린다"""
    g = np.random.default_rng(seed); m = Mesh()
    if kind == 'pine':
        m.lathe(0, 0, 0, [(.022, 0), (.012, .6), (.002, .98)], 6, 'bark'); t = g.random(n) ** .75; z = .1 + .9 * t; lay = (z * 15) % 1; r = (1 - z) ** .85 * .27 * (.45 + .75 * (1 - lay)) * np.sqrt(g.uniform(.25, 1, n)); a = g.uniform(0, TAU, n); c = np.stack([r * np.cos(a), r * np.sin(a), z - r * .28], 1); size = .017 + .02 * (1 - z)
        if fine < 1: # 가까운 나무: 층마다 가지가 뻗고 가지를 따라 잎이 달린다
            nb = 260; bz = np.sort(g.uniform(.09, .985, nb)); ba = np.arange(nb) * 2.4 + g.normal(0, .25, nb); bl = (1 - bz) ** .8 * .27 * g.uniform(.65, 1.1, nb) + .012; w = g.integers(0, nb, n); u = g.random(n) ** .65; r = bl[w] * u; sp = .16 * bl[w] * (1.1 - u) + .003; a = ba[w]; c = np.stack([r * np.cos(a), r * np.sin(a), bz[w] - r * .42 + r * r * .9], 1) + g.normal(size=(n, 3)) * sp[:, None] * (1, 1, .35); size = np.full(n, .016)
            for i in range(nb): e = (bl[i] * math.cos(ba[i]), bl[i] * math.sin(ba[i]), bz[i] - bl[i] * .42 + bl[i] ** 2 * .9); m.add([(0, 0, bz[i] + .003), (0, 0, bz[i] - .003), e], [(0, 0)] * 3, [(0, 1, 2)], 'bark')
    else:
        m.lathe(0, 0, 0, [(.045, 0), (.026, .18), (.02, .5)], 7, 'bark'); k = 11 if kind == 'oak' else 7; b = g.normal(size=(k, 3)); b /= np.linalg.norm(b, axis=1)[:, None]; b = b * (.23, .23, .19) * g.uniform(.5, 1, (k, 1)) + (0, 0, .62)
        if kind == 'poplar': b = np.stack([g.normal(0, .035, k), g.normal(0, .035, k), np.linspace(.25, .85, k)], 1)
        w = g.integers(0, k, n); d = g.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; R0 = .19 if kind == 'oak' else .1; c = b[w] + d * R0 * np.cbrt(g.uniform(.45, 1, n))[:, None] * (1, 1, .8); size = np.full(n, .023)
        for i in range(0, k, 2): p = Vector(b[i]); s = Vector((0, 0, .3)); e = (p - s).normalized(); o = e.orthogonal() * .008; o2 = e.cross(o); m.add([tuple(s + o), tuple(s + o2), tuple(s - o), tuple(p)], [(0, 0)] * 4, [(0, 1, 3), (1, 2, 3), (2, 0, 3)], 'bark')
    u = g.normal(size=(n, 3)); u /= np.linalg.norm(u, axis=1)[:, None]; v = np.cross(u, g.normal(size=(n, 3))); v /= np.linalg.norm(v, axis=1)[:, None]; S = (size * fine * g.uniform(.6, 1.3, n))[:, None]
    pts = np.stack([c - u * S, c + v * S * .7, c + u * S, c - v * S * .7], 1).reshape(-1, 3); m.add(pts, np.tile([(0, 0), (1, 0), (1, 1), (0, 1)], (n, 1)), [(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 3) for i in range(n)], 'needle' if kind == 'pine' else 'leaf'); return m

def scatter(name, pts, rot, scale, idx, objs):
    """objs 를 pts 자리에 늘어놓는다 (복사본은 메모리를 거의 쓰지 않는다)"""
    pts = np.asarray(pts, np.float32); n = len(pts); col = bpy.data.collections.new(name + '-kit')
    for i, o in enumerate(objs): o.name = f'{name}-{i:03d}'; col.objects.link(o)
    me = bpy.data.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set('co', pts.ravel()); rot = np.asarray(rot, np.float32); rot = np.stack([rot * 0, rot * 0, rot], 1) if rot.ndim == 1 else rot
    for k, t, v in (('rot', 'FLOAT_VECTOR', rot), ('scl', 'FLOAT', np.broadcast_to(scale, n)), ('idx', 'INT', np.asarray(idx))):
        at = me.attributes.new(k, t, 'POINT'); at.data.foreach_set('vector' if t == 'FLOAT_VECTOR' else 'value', np.asarray(v, np.int32 if t == 'INT' else np.float32).ravel())
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); g = bpy.data.node_groups.new(name, 'GeometryNodeTree')
    g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N, L = g.nodes, g.links; a, z, i, c = N.new('NodeGroupInput'), N.new('NodeGroupOutput'), N.new('GeometryNodeInstanceOnPoints'), N.new('GeometryNodeCollectionInfo'); c.inputs['Collection'].default_value = col; c.inputs['Separate Children'].default_value = True; c.inputs['Reset Children'].default_value = True
    L.new(a.outputs[0], i.inputs['Points']); L.new(c.outputs[0], i.inputs['Instance']); i.inputs['Pick Instance'].default_value = True
    for k, t, s in (('rot', 'FLOAT_VECTOR', 'Rotation'), ('scl', 'FLOAT', 'Scale'), ('idx', 'INT', 'Instance Index')):
        q = N.new('GeometryNodeInputNamedAttribute'); q.data_type = t; q.inputs[0].default_value = k; L.new(q.outputs[0], i.inputs[s])
    L.new(i.outputs[0], z.inputs[0]); mod = o.modifiers.new('n', 'NODES'); mod.node_group = g; return o

# ── 땅 ────────────────────────────────────────────────────
def terrain(name, height, mat, xs, ys, uvk=1.):
    X, Y = np.meshgrid(xs, ys); Z = height(X, Y); return grid(name, X, Y, Z, mat)

def grid(name, X, Y, Z, mat):
    h, w = X.shape; v = np.stack([X, Y, Z], -1).reshape(-1, 3).astype(np.float32); i = np.arange(h * w).reshape(h, w); f = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4).astype(np.int32)
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, 4, dtype=np.int32)); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); me.materials.append(MATS[mat]); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o

def fan(near, far, half, na, nr, x0=0, y0=0, power=2.4):
    """카메라 앞으로 부채꼴처럼 퍼지는 격자. 가까울수록 촘촘하다"""
    d = near + (far - near) * np.linspace(0, 1, nr) ** power; a = np.linspace(-half, half, na); D, A = np.meshgrid(d, a, indexing='ij'); return x0 + D * np.sin(A), y0 + D * np.cos(A)

def common():
    """세 장면이 함께 쓰는 재질"""
    material('stone', stone((.46, .41, .34), (.27, .245, .215))); material('trim', stone((.56, .51, .43), (.36, .33, .29), brick=(2.4, .9), moss=.1)); material('rubble', stone((.36, .33, .29), (.20, .185, .165), brick=(.62, .34)))
    material('pale', stone((.62, .57, .49), (.42, .385, .34), warm=(.42, .33, .24), brick=(1.2, .5), moss=.15)); material('cobble', stone((.33, .30, .27), (.20, .18, .16), brick=(.5, .4), moss=.2))
    material('slate', tiles((.075, .085, .115), (.13, .135, .155))); material('slate2', tiles((.10, .10, .11), (.17, .155, .14), .34)); material('tile', tiles((.24, .095, .05), (.34, .155, .085), .34)); material('tile2', tiles((.17, .075, .05), (.27, .14, .09), .34, .5))
    def plaster(c):
        def f(N):
            k = N.mix(N.range(N.noise(.7, 6.), .4, .72, 0, .8), c, tuple(v * .52 for v in c)); s = N.noise(1., 4., N.scaled(N.pos(), (1.6, 1.6, .16))); k = N.mix(N.range(s, .5, .7, 0, .5), k, (.09, .08, .065)); return k, N.diffuse(k, .95, N.bump(N.noise(5., 5.), .35, .05))
        return f
    material('plaster', plaster((.62, .55, .43))); material('plaster2', plaster((.50, .38, .26))); material('wood', flat((.075, .048, .03), .85)); material('gold', flat((.75, .52, .18), .35, .8)); material('iron', flat((.03, .03, .034), .45, .6))
    material('glass', flat((.02, .024, .032), .12, .7)); material('lamp1', glow((1, .50, .16), 5.), (0, 0, 1)); material('lamp2', glow((1, .60, .26), 2.6), (0, 0, 1)); material('fire', glow((1, .48, .14), 60.), (0, 0, 1))
    material('bark', flat((.075, .055, .04), .95)); material('leaf', flat((.075, .115, .03), .7, .25, .35, .35), (0, .35, 0)); material('needle', flat((.028, .055, .028), .75, .2, .3, .2), (0, .15, 0))
    material('grass', flat((.115, .165, .038), .6, .25, .35, .4), (0, 1, 0)); material('straw', flat((.30, .25, .10), .7, .2, .3, .35), (0, 1, 0)); material('stem', flat((.10, .14, .045), .7, .2, 0, .2), (0, 1, 0)); material('heart', flat((.03, .025, .03), .8), (0, 1, 0)); material('heart2', flat((.62, .42, .05), .8), (0, 1, 0))
    material('poppy', flat((.62, .028, .018), .5, .3, .22, .5), (0, 1, 0)); material('petal', flat((.80, .77, .72), .55, .3, .08, .5), (0, 1, 0)); material('blue', flat((.16, .18, .62), .55, .3, .2, .45), (0, 1, 0))
    def water(N): return (.9, .9, .9), N.new('BsdfGlossy', Color=(.9, .9, .9), Roughness=.05, Normal=N.bump(N.noise(.35, 3., N.scaled(N.pos(), (1, 1, 1))), .25, .12))
    material('water', water, (1, 0, 0))
