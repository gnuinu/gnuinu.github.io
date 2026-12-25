"""배와 구름 그림을 한 장에 모으고, 화면이 쓸 자리표(sea/js/plates.js)를 적는다(cwebp 필요). 블렌더에 든 파이썬으로 실행한다: pack.py <찍은 폴더> <섬 webp 폴더> <js 파일>"""
import sys, os, json, glob, subprocess, numpy as np, OpenImageIO as oiio
src, dst, js = sys.argv[1:4]; ISLES = sorted(os.path.basename(p)[:-11] for p in glob.glob(f'{dst}/*-shore.webp')); out = {'isles': {}, 'sheets': {}}
for n in ISLES: out['isles'][n] = json.load(open(f'{src}/{n}.json')); out['isles'][n].pop('eye')
Q = {'a': 84, 'b': 84, 'c': 84, 'd': 78, 'e': 90}
def sheet(name, W, items, pad=6):
    J = {n: json.load(open(f'{src}/{n}.json')) for n in items}; im = {n: {k: np.asarray(oiio.ImageBuf(f'{src}/{n}-{k}.png').get_pixels('float'))[..., :3] for k in 'abcde'} for n in items}; x = y = h = pad; row = 0; at = {}
    for n in sorted(items, key=lambda n: -im[n]['a'].shape[0]):
        H, w = im[n]['a'].shape[:2]
        if x + w + pad > W: x = pad; y += row + pad; row = 0
        at[n] = (x, y, w, H); x += w + pad; row = max(row, H)
    T = (y + row + pad + 7) // 8 * 8
    for k in 'abcde':
        A = np.zeros((T, W, 3), np.float32)
        for n, (x, y, w, H) in at.items(): A[y - pad // 2:y + H + pad // 2, x - pad // 2:x + w + pad // 2] = np.pad(im[n][k], ((pad // 2,) * 2, (pad // 2,) * 2, (0, 0)), 'edge') if k != 'e' else np.pad(im[n][k], ((pad // 2,) * 2, (pad // 2,) * 2, (0, 0)))
        if name == 'sky' and k in 'ad': continue
        p = f'{src}/{name}-{k}.png'; oiio.ImageBuf(np.ascontiguousarray(A)).write(p, 'uint8'); subprocess.run(['cwebp', '-quiet', '-m', '6', '-q', str(Q[k]), '-sharp_yuv', p, '-o', f'{dst}/{name}-{k}.webp'], check=True); os.remove(p)
    print(name, W, T); out['sheets'][name] = {'size': [W, T], 'items': {}}
    for n, r in at.items():
        l, rr, b, t = J[n]['view']; e = J[n]['eye']; D = -e[1]; out['sheets'][name]['items'][n] = {'at': r, 'box': [round(v, 3) for v in (e[0] + l * D, e[0] + rr * D, e[2] + b * D, e[2] + t * D)]}
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sheet('things', 2048, ['yacht', 'trawler', 'buoy', 'float', 'balloon-a', 'balloon-b', 'whale', 'sails', 'far-hills', 'far-cone', 'far-mesa', 'far-pillars']); sheet('sky', 2048, [f'cloud-{i}' for i in range(1, 7)])
open(js, 'w').write('// sea/bake/pack.py 가 적은 자리표입니다. 손으로 고치지 않습니다.\nwindow.SeaPlates = ' + json.dumps(out, separators=(',', ':')) + ';\n')
