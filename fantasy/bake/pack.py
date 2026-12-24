"""찍은 EXR 을 화면에서 쓰는 그림으로 바꾼다(cwebp 필요). 블렌더에 든 파이썬으로 실행한다: pack.py <EXR 폴더> <장면-모양> <내보낼 폴더>
low, high, sky, lamp: 빛마다 한 장(색). data: 빨강 = 거리(로그), 초록 = 덮은 정도, 파랑 = 물(255)과 바람에 흔들리는 정도(0~127)"""
import sys, os, json, subprocess, numpy as np, OpenImageIO as oiio
src, stem, dst = sys.argv[1:4]; SCALE = {'low': 1.25, 'high': 1.25, 'sky': 1.25, 'lamp': 2.}; Q = {'low': 80, 'high': 80, 'sky': 74, 'lamp': 72}
def load(p):
    f, d = oiio.ImageInput.open(p), {}
    while f:
        s = f.spec(); d[s.channelnames[0].split('.')[1]] = np.asarray(f.read_image(f.current_subimage(), 0, 0, s.nchannels, 'float'))
        if not f.seek_subimage(f.current_subimage() + 1, 0): break
    return d
def save(img, name, *opt):
    png = f'{src}/{stem}-{name}.png'; b = oiio.ImageBuf(img.astype(np.float32)); b.write(png, 'uint8'); subprocess.run(['cwebp', '-quiet', *opt, png, '-o', f'{dst}/{stem}-{name}.webp'], check=True); os.remove(png)
srgb = lambda c: np.where(c < .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055); rng = np.random.default_rng(1)
for w, k in SCALE.items():
    p = f'{src}/{stem}-{w}.exr'
    if not os.path.exists(p): continue
    a = load(p); c = np.nan_to_num(a['Combined']); save(np.clip(srgb(np.clip(c[..., :3], 0, None) / k), 0, 1), w, '-q', str(Q[w]), '-m', '6', '-sharp_yuv')
al = np.clip(c[..., 3], 0, 1); z = a['Depth'].reshape(al.shape); m = a['MASK']; r = np.clip(np.log(np.clip(z, .5, 12000) / .5) / np.log(24000), 0, 1) * 254 / 255; r[al < .02] = 1
wa = np.clip(m[..., 0], 0, 1); sw = np.clip(m[..., 1], 0, 1) * .498; save(np.stack([r, np.round(al * 63) / 63, np.where(wa > .5, 1, sw * (1 - wa))], -1), 'data', '-lossless', '-m', '6')
