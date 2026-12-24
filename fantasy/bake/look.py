"""찍은 것을 노을, 낮, 밤으로 섞어 미리 본다 (하늘은 단순한 그러데이션)."""
import sys, os, json, numpy as np, OpenImageIO as oiio
out, stem, mode, dst = sys.argv[1:5]
def load(p):
    f, d = oiio.ImageInput.open(p), {}
    while f:
        s = f.spec(); d[s.channelnames[0].split('.')[1]] = np.asarray(f.read_image(f.current_subimage(), 0, 0, s.nchannels, 'float'))
        if not f.seek_subimage(f.current_subimage() + 1, 0): break
    return d
P = {}; al = None
for w in ('low', 'high', 'sky', 'lamp'):
    p = f'{out}/{stem}-{w}.exr'
    if os.path.exists(p): a = load(p); c = a['Combined']; P[w] = c[..., :3]; al = c[..., 3:]; dep = a['Depth'].reshape(*al.shape)
K = {'dusk': dict(low=(2.6, 1.25, .5), sky=(.42, .40, .52), lamp=(1, 1, 1)), 'day': dict(high=(1.7, 1.6, 1.4), sky=(.55, .7, .95)), 'night': dict(low=(.10, .14, .24), sky=(.018, .03, .065), lamp=(1, 1, 1))}[mode]
c = sum(P[k] * np.array(v) for k, v in K.items() if k in P); V = json.load(open(f'{out}/{stem}.json')); h, w = al.shape[:2]; ty = np.linspace(V['view'][3], V['view'][2], h)[:, None, None]; f = np.clip(ty / .4, 0, 1)
top, hor = {'dusk': ((.10, .13, .26), (1.3, .62, .27)), 'day': ((.12, .3, .7), (.75, .85, .95)), 'night': ((.004, .008, .02), (.02, .03, .06))}[mode]; sky = np.array(hor) * (1 - f) + np.array(top) * f
fog = 1 - np.exp(-np.clip(dep, 0, 30000) / {'dusk': 2600, 'day': 5200, 'night': 3500}[mode]); c = c * (1 - fog) + np.array(hor) * .8 * fog * al; c = c + sky * (1 - al)
c = c * .8; c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); c = np.clip(c, 0, 1) ** (1 / 2.2)
b = oiio.ImageBuf(c.astype(np.float32)); b.write(dst, 'uint8')
