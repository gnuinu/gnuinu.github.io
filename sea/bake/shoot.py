"""찍기: 섬과 배를 빛마다 따로 찍어 색과 빛을 나눈 그림으로 묶는다(cwebp 필요).
blender -b --factory-startup --python-exit-code 1 -P sea/bake/shoot.py -- <이름> <표본 수> <내보낼 폴더> [크기 배율]
섬은 다섯 장씩 webp 로, 나머지는 pack.py 가 한 장에 모으도록 png 로 남긴다.
나오는 그림  이름-a: 빛을 받기 전의 색 / -e: 투명도 / -b: 낮은 해, 비스듬한 해, 높은 해 / -c: 하늘빛, 등불, 스스로 빛남 / -d: 눈 쌓이는 윗면, 물드는 잎, 물에서의 높이(0~1.5m)
"""
import bpy, math, sys, os, json, time, subprocess
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', '..', 'fantasy', 'bake')]
import OpenImageIO as oiio
name, spp, out = sys.argv[sys.argv.index('--') + 1:][:3]; k = float((sys.argv[sys.argv.index('--') + 4:] or [1])[0]); spp = int(spp)
for q, v in (('MIN', 262144), ('BASELINE', 1048576), ('MAX', 1048576)): os.environ.setdefault('CYCLES_CONCURRENT_STATES_' + q, str(v))
import kit, isles
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; t0 = time.time()
S.render.engine = 'CYCLES'; P = bpy.context.preferences.addons['cycles'].preferences; P.compute_device_type = 'METAL'; P.get_devices()
for d in P.devices: d.use = d.type == 'METAL'
C = S.cycles; C.device = 'GPU'; C.samples = spp; C.use_denoising = True; C.denoiser = 'OPENIMAGEDENOISE'; C.denoising_use_gpu = True; C.max_bounces = 5; C.diffuse_bounces = 3; C.transmission_bounces = 4; C.caustics_reflective = C.caustics_refractive = False; C.sample_clamp_indirect = 4; C.use_adaptive_sampling = True; C.adaptive_threshold = .02; C.use_light_tree = True
S.render.film_transparent = True; S.render.use_persistent_data = True; S.view_settings.view_transform = 'Raw'; V = S.view_layers[0]; V.use_pass_position = True
for n in ('ALB', 'MASK', 'UP'): a = V.aovs.add(); a.name = n; a.type = 'COLOR'
isle = name in isles.ISLES; W = isles.isle(name) if isle else isles.thing(name); eye = W['eye']
if isle: l, r, b, t = W['view']; px = 1920
elif 'view' in W: l, r, b, t = W['view']; px = W['px']
else: D = -eye[1]; q = W['box']; l, r = (q[0] - eye[0]) / D, (q[1] - eye[0]) / D; b, t = (q[2] - eye[2]) / D, (q[3] - eye[2]) / D; px = W['px']
cloud = bool(W.get('cloud'))
if cloud: C.volume_bounces = 12; C.max_bounces = 14; C.sample_clamp_indirect = 0
print('built', round(time.time() - t0, 1), 's'); w, h = r - l, t - b; S.render.resolution_x, S.render.resolution_y = round(px * k / 2) * 2, round(px * k * h / w / 2) * 2; S.render.resolution_percentage = 100
cam = bpy.data.cameras.new('cam'); cam.sensor_fit = 'HORIZONTAL'; cam.sensor_width = 36; cam.lens = 36 / w; cam.shift_x = (l + r) / 2 / w; cam.shift_y = (b + t) / 2 / w; cam.clip_start = .5; cam.clip_end = 5000; o = bpy.data.objects.new('cam', cam); o.location = eye; o.rotation_euler = (math.pi / 2, 0, 0); S.collection.objects.link(o); S.camera = o
lampobj = [q for q in S.objects if q.type == 'LIGHT']
def sun(az, el, size):
    L = bpy.data.lights.new('sun', 'SUN'); L.angle = math.radians(size); L.energy = math.pi; q = bpy.data.objects.new('sun', L); a, e = math.radians(az), math.radians(el); d = kit.Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))); q.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); S.collection.objects.link(q); return q
SUNS = {'low': sun(5, 8, 2), 'mid': sun(-36, 25, 2), 'high': sun(-78, 50, 3)}   # main.js 의 해가 지나는 길과 같은 방향
world = bpy.data.worlds.new('w'); S.world = world; world.use_nodes = True; N = kit.Nodes(world.node_tree); bg = world.node_tree.nodes['Background']; up = N.sep(N.new('TexCoord', 'Generated'), 2); N.put(bg.inputs[0], (1, 1, 1)); N.put(bg.inputs[1], N.range(up, -.25, .5, .42, 1.)); sky = bg.inputs[1].links[0].from_socket
os.makedirs(out, exist_ok=True); st = S.render.image_settings; st.media_type = 'MULTI_LAYER_IMAGE'; st.file_format = 'OPEN_EXR_MULTILAYER'; st.color_depth = '32'; st.exr_codec = 'ZIP'
def shoot(what):
    for n, q in SUNS.items(): q.hide_render = n != what
    kit.lamps(1. if what == 'lamp' else 0.)
    for q in lampobj: q.hide_render = what != 'lamp'
    for q in list(bg.inputs[1].links): world.node_tree.links.remove(q)
    bg.inputs[1].default_value = 0.
    if what == 'sky': N.put(bg.inputs[1], sky)
    p = f'{out}/{name}-{what}.exr'; S.render.filepath = p; q = time.time(); bpy.ops.render.render(write_still=True); print('shot', what, round(time.time() - q, 1), 's'); f, d = oiio.ImageInput.open(p), {}
    while f:
        s = f.spec(); d[s.channelnames[0].split('.')[1]] = np.nan_to_num(np.asarray(f.read_image(f.current_subimage(), 0, 0, s.nchannels, 'float')))
        if not f.seek_subimage(f.current_subimage() + 1, 0): break
    f.close(); os.remove(p); return d
A = {n: shoot(n) for n in ('low', 'mid', 'high', 'sky', 'lamp')}; G = A['sky']; al = np.clip(G['Combined'][..., 3], 0, 1); wgt = np.maximum(al, 1e-3)[..., None]; alb = np.clip(G['ALB'][..., :3], 0, None) / wgt; mask = np.clip(G['MASK'][..., :3] / wgt, 0, 1); upm = np.clip(G['UP'][..., 0] / wgt[..., 0], 0, 1); hgt = np.clip(G['Position'][..., 2], -1, 90)
if cloud: alb = np.ones_like(alb); upm = upm * 0
lum = lambda c: c @ np.array((.3, .55, .15)); la = np.maximum(lum(alb), .012); I = {n: np.clip(lum(A[n]['Combined'][..., :3] / wgt) / la, 0, 6) for n in A}; em = mask[..., 2]
if isle: al = al * np.clip((hgt + .06) / .06, 0, 1); dry = hgt > 0; upm, mask = upm * dry, mask * dry[..., None] # 물에 잠긴 곳은 버린다
# 빛나는 곳은 색 대신 빛의 세기를 남긴다
gl = np.clip(em, 0, 1); lampc = np.clip(A['lamp']['Combined'][..., :3] / wgt, 0, 4); alb = np.where(gl[..., None] > .3, np.clip(lampc / np.maximum(lampc.max(-1, keepdims=True), .01), 0, 1), alb); I['lamp'] = np.where(gl > .3, 0, I['lamp'])
def spread(x, al, n=10):
    """투명한 가장자리 바깥으로 색을 번지게 해서 테두리가 어둡지 않게"""
    x = x * (al > .5)[..., None]; w = (al > .5).astype(float); keep = w > 0; out_ = x.copy()
    for _ in range(n):
        a = sum(np.roll(np.roll(out_, i, 0), j, 1) for i in (-1, 0, 1) for j in (-1, 0, 1)); c = sum(np.roll(np.roll(w, i, 0), j, 1) for i in (-1, 0, 1) for j in (-1, 0, 1)); new = (w == 0) & (c > 0); out_[new] = a[new] / c[new][:, None]; w[new] = 1
    out_[w == 0] = x[al > .5].mean(0) if (al > .5).any() else 0 # 더 바깥은 평균 색: 줄여 그릴 때 어두운 테가 생기지 않는다
    return out_
enc = lambda x, m: np.sqrt(np.clip(x / m, 0, 1)); srgb = lambda c: np.where(c < .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
def save(img, s, *opt):
    png = f'{out}/{name}-{s}.png'; oiio.ImageBuf(np.ascontiguousarray(img, np.float32)).write(png, 'uint8')
    if isle: subprocess.run(['cwebp', '-quiet', '-m', '6', *opt, png, '-o', f'{out}/{name}-{s}.webp'], check=True); os.remove(png)
three = lambda x: np.repeat(x[..., None], 3, -1)
save(spread(np.clip(srgb(alb), 0, 1), al), 'a', '-q', '84', '-sharp_yuv')
save(spread(np.dstack([enc(I[n], 1.6) for n in ('low', 'mid', 'high')]), al), 'b', '-q', '82', '-sharp_yuv')
save(spread(np.dstack([enc(I['sky'], 1.6), enc(I['lamp'], 4.), gl]), al), 'c', '-q', '82', '-sharp_yuv')
save(spread(np.dstack([upm, mask[..., 0], np.clip(hgt / 1.5, 0, 1) if isle else np.ones_like(al)]), al), 'd', '-q', '78', '-sharp_yuv')
save(three(al), 'e', '-q', '88')
info = W['info']; sh = info.pop('shore', None)
if sh is not None: s = np.clip(sh / 16, 0, 1)[..., None]; save(np.repeat(s, 3, -1), 'shore', '-lossless')
json.dump({'view': [round(float(x), 5) for x in (l, r, b, t)], 'eye': eye, **{a: [round(float(x), 3) for x in v] if isinstance(v, tuple) else round(float(v), 3) for a, v in info.items()}}, open(f'{out}/{name}.json', 'w')); print('done', name, S.render.resolution_x, S.render.resolution_y, round(time.time() - t0, 1), 's')
