"""차와 승강기가 다닐 길을 뽑아 city/js/lanes.js 로 쓴다. 그림을 다 구운 뒤에 실행한다.
blender -b --factory-startup --python-exit-code 1 -P city/bake/lanes.py [-- <장면,장면> <EXR 폴더>]
장면을 적으면 그 장면만 새로 뽑고 나머지는 그대로 둔다. 말려 올라간 땅(warp)은 멀어서 그림의 거리 값이 성기므로 EXR 의 거리로 가려진 곳을 찾는다.
땅길은 도로에서, 하늘길은 높은 건물과 부딪치지 않는 곧은 길을 찾아서 만든다. 건물에 가려 안 보이는 구간은 버린다."""
import bpy, sys, os, math, json, random, subprocess, tempfile, numpy as np, OpenImageIO as oiio
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', '..', 'fantasy', 'bake')]
import kit, city
T = city.Town; REC = {}
def note(name):
    old = getattr(T, name)
    def f(s, *a, **k): n = len(s.lanes); r = old(s, *a, **k); REC['road'] += s.lanes[n:]; return r
    setattr(T, name, f)
note('road'); note('streets'); tower = T.tower
def tall(s, x, y, z, rot, H, kind=None, hero=None): REC['solid'].append((x, y, 44. if not hero else 46., H * 1.12 + 40)); return tower(s, x, y, z, rot, H, kind, hero)
T.tower = tall
SKY = {'downtown': (11, (120, 330), (-1500, 1500, 260, 2600)), 'elevator': (8, (110, 300), (-2000, 2100, 500, 3300)), 'riverside': (7, (70, 230), (-1300, 1500, 330, 2600))}

def clear(p, q, solid):
    n = max(2, int(math.dist(p, q) / 12)); t = np.linspace(0, 1, n)[:, None]; P = np.array(p) * (1 - t) + np.array(q) * t; return bool(np.all((np.hypot(P[:, None, 0] - solid[:, 0], P[:, None, 1] - solid[:, 1]) > solid[:, 2]) | (P[:, None, 2] > solid[:, 3])))

def depth(p):
    f = oiio.ImageInput.open(p)
    while True:
        s = f.spec()
        if '.Depth.' in s.channelnames[0]: return np.asarray(f.read_image(f.current_subimage(), 0, 0, 1, 'float')).reshape(s.height, s.width).copy()
        if not f.seek_subimage(f.current_subimage() + 1, 0): raise SystemExit('거리 그림이 없음 ' + p)

arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; only = arg[0].split(',') if arg else list(city.SCENES); dst = os.path.join(HERE, '..', 'js', 'lanes.js')
out = json.loads(open(dst).read().split('window.CityLanes = ')[1].rstrip().rstrip(';')) if arg else {}
for name in only:
    make = city.SCENES[name]
    for shape in ('wide', 'tall'):
        bpy.ops.wm.read_factory_settings(use_empty=True); REC.update(road=[], solid=[]); kit.MATS.clear(); kit.common(); W = make(shape); eye = np.array(W['eye']); l, r, b, t = W[shape]; solid = np.array(REC['solid']); warp = W.get('warp')
        if warp: Z = depth(f'{arg[1]}/{name}-{shape}-lamp.exr'); h, w = Z.shape
        else:
          png = tempfile.mktemp('.png'); subprocess.run(['dwebp', '-quiet', os.path.join(HERE, '..', 'img', f'{name}-{shape}-data.webp'), '-o', png], check=True); D = oiio.ImageBuf(png).get_pixels(oiio.FLOAT); os.remove(png); h, w = D.shape[:2]; Z = .5 * np.exp(D[..., 0] * 255 / 254 * 10.0858); Z[D[..., 1] < .5] = 1e9
        def seen(P, slack):
            e = P - eye; y = np.maximum(e[:, 1], 1.); a, c = e[:, 0] / y, e[:, 2] / y; i, j = ((a - l) / (r - l) * w).astype(int), ((t - c) / (t - b) * h).astype(int); ok = (e[:, 1] > 25) & (i >= 0) & (i < w) & (j >= 0) & (j < h); return ok & (Z[np.clip(j, 0, h - 1), np.clip(i, 0, w - 1)] > e[:, 1] - slack)
        lanes = []
        def keep(kind, line, slack, least, gap=40):
            P = np.array(line, float); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; s = np.arange(0, L[-1], 8.); Q = np.stack([np.interp(s, L, P[:, k]) for k in range(3)], 1); v = np.nonzero(seen(Q, slack))[0]
            if len(v) < least: return False
            # 보이는 구간끼리 가까우면 잇고, 멀면 나눈다
            for g in np.split(v, np.nonzero(np.diff(v) > gap)[0] + 1):
                if len(g) < 3: continue
                a, c = max(0, s[g[0]] - 45), min(L[-1], s[g[-1]] + 45); k = [a, *[x for x in L if a < x < c], c]; k = k if len(P) > 2 else [a, c]; lanes.append([kind, [round(float(np.interp(x, L, P[:, i])), 1) for x in k for i in range(3)]])
            return True
        if warp: # 땅을 따라 잰 길을 촘촘히 나눈 뒤 말아 올린다
            for kind, lines, slack in ((0, REC['road'], 9), (1, W['sky'], 14)):
                for q in lines:
                    P = np.array(q, float); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; s = np.linspace(0, L[-1], max(2, int(L[-1] / 45))); keep(kind, warp(np.stack([np.interp(s, L, P[:, k]) for k in range(3)], 1)), slack, 8, 5)
            out[f'{name}-{shape}'] = lanes; out[f'{name}-{shape}-walk'] = [round(float(v), 2) for v in np.ravel(W['walk'])]; print('lanes', name, shape, 'road', sum(k[0] == 0 for k in lanes), 'sky', sum(k[0] == 1 for k in lanes)); continue
        for q in REC['road']: keep(0, [(p[0], p[1], p[2] - .4) for p in q], 5, 5)
        n, (z0, z1), (x0, x1, y0, y1) = SKY[name]; R = random.Random(4); got = []
        for _ in range(6000):
            if len(got) >= n: break
            z = R.uniform(z0, z1)
            p = (x0, R.uniform(y0, y1), z); e = (x1, p[1] + R.uniform(-900, 900), z + R.uniform(-20, 20)) # 옆으로
            if any(abs(p[2] - k[0][2]) < 12 or abs(p[1] - k[0][1]) < 90 for k in got) or not clear(p, e, solid): continue
            if keep(1, (p, e), 12, 25): got.append((p, e))
        for q in W.get('lift') or []: keep(3 if len(q) == 2 else 2, q, 16, 3)
        out[f'{name}-{shape}'] = lanes; print('lanes', name, shape, 'road', sum(k[0] == 0 for k in lanes), 'sky', len(got), 'lift', sum(k[0] > 1 for k in lanes))
open(dst, 'w').write('// city/bake/lanes.py 가 만든다. 차와 승강기가 다니는 길: [종류, [x, y, z, ...]] (0 땅, 1 하늘, 2 승강기, 3 하늘로 가는 승강기)\nwindow.CityLanes = ' + json.dumps(out, separators=(',', ':')) + ';\n')
