"""찍기: 빛을 넷으로 나눠 따로 찍는다 (낮은 해와 달, 높은 해, 하늘빛, 등불). 화면에서 시간에 맞춰 섞는다.
blender -b --factory-startup --python-exit-code 1 -P fantasy/bake/render.py -- <장면> <wide|tall> <긴 쪽 픽셀> <표본 수> <내보낼 폴더> [빛,빛]
"""
import bpy, math, sys, os, json, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', '..', 'city', 'bake')]
import kit, scenes, city
import OpenImageIO as oiio

name, shape, long, spp, out = sys.argv[sys.argv.index('--') + 1:][:5]; only = (sys.argv[sys.argv.index('--') + 6:] or ['low,high,sky,lamp'])[0].split(','); long, spp = int(long), int(spp)
for k, v in (('MIN', 262144), ('BASELINE', 1048576), ('MAX', 1048576)): os.environ.setdefault('CYCLES_CONCURRENT_STATES_' + k, str(v)) # 한꺼번에 계산하는 양을 줄여 메모리를 아낀다(9GB -> 4GB)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; t0 = time.time()
S.render.engine = 'CYCLES'; P = bpy.context.preferences.addons['cycles'].preferences; P.compute_device_type = 'METAL'; P.get_devices()
for d in P.devices: d.use = d.type == 'METAL'
C = S.cycles; C.device = 'GPU'; C.samples = spp; C.use_denoising = True; C.denoiser = 'OPENIMAGEDENOISE'; C.denoising_use_gpu = True; C.max_bounces = 5; C.diffuse_bounces = 3; C.transmission_bounces = 3; C.caustics_reflective = C.caustics_refractive = False; C.sample_clamp_indirect = 4; C.use_adaptive_sampling = True; C.adaptive_threshold = .02; C.use_light_tree = True
S.render.film_transparent = True; S.render.use_persistent_data = True; S.view_settings.view_transform = 'Raw'
V = S.view_layers[0]; V.use_pass_z = True
for n in ('ALB', 'MASK'): a = V.aovs.add(); a.name = n; a.type = 'COLOR'
kit.common(); W = {**scenes.SCENES, **city.SCENES}[name](shape); view = W[shape]
print('built', round(time.time() - t0, 1), 's')

# 카메라는 늘 수평을 본다. 위아래, 좌우는 렌즈를 밀어서 맞추므로 탑이 기울지 않는다. view: 왼쪽, 오른쪽, 아래, 위 (탄젠트)
l, r, b, t = view; w, h = r - l, t - b; k = long / max(w, h); S.render.resolution_x, S.render.resolution_y = round(w * k / 2) * 2, round(h * k / 2) * 2; S.render.resolution_percentage = 100
cam = bpy.data.cameras.new('cam'); cam.sensor_fit = 'HORIZONTAL'; cam.sensor_width = 36; cam.lens = 36 / w; cam.shift_x = (l + r) / 2 / w; cam.shift_y = (b + t) / 2 / w; cam.clip_start = .05; cam.clip_end = 60000
o = bpy.data.objects.new('cam', cam); o.location = W['eye']; o.rotation_euler = (math.pi / 2, 0, 0); S.collection.objects.link(o); S.camera = o

def sun(az, el, size):
    L = bpy.data.lights.new('sun', 'SUN'); L.angle = math.radians(size); L.energy = math.pi; q = bpy.data.objects.new('sun', L); a, e = math.radians(az), math.radians(el)
    d = kit.Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))); q.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); S.collection.objects.link(q); return q
low, high = sun(*W['low'], 1.2), sun(*W['high'], 2.5)
world = bpy.data.worlds.new('w'); S.world = world; world.use_nodes = True; N = kit.Nodes(world.node_tree); bg = world.node_tree.nodes['Background']
# 하늘빛: 위가 밝고 해 쪽 수평선이 더 밝다
D = N.new('TexCoord', 'Generated'); up = N.sep(D, 2); az = math.radians(W['low'][0]); side = N.math('ADD', N.math('MULTIPLY', N.sep(D, 0), math.sin(az)), N.math('MULTIPLY', N.sep(D, 1), math.cos(az)))
N.put(bg.inputs[0], (1, 1, 1)); sky = N.math('ADD', N.range(up, -.05, .6, .45, 1.), N.math('MULTIPLY', N.math('POWER', N.math('MAXIMUM', side, 0), 6.), .7))
lobe = N.math('MULTIPLY', N.math('ADD', N.math('MULTIPLY', N.math('POWER', N.math('MAXIMUM', side, 0), 3.), 1.), .10), N.range(up, -.02, .55, W.get('lobe', 0), 0.))
lampobj = [q for q in S.objects if q.type == 'LIGHT' and q not in (low, high)]
os.makedirs(out, exist_ok=True); stem = f'{out}/{name}-{shape}'

def shoot(what):
    low.hide_render, high.hide_render = what != 'low', what != 'high'; kit.lamps(1. if what == 'lamp' else 0.)
    for q in lampobj: q.hide_render = what != 'lamp'
    N.put(bg.inputs[1], 0.)
    for link in list(bg.inputs[1].links): world.node_tree.links.remove(link)
    if what == 'sky': N.put(bg.inputs[1], sky)
    if what == 'low' and W.get('lobe'): N.put(bg.inputs[1], lobe) # 노을 진 하늘이 유리에 비친다
    S.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'; S.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; S.render.image_settings.color_depth = '16'; S.render.image_settings.exr_codec = 'ZIP'; S.render.filepath = f'{stem}-{what}.exr'
    q = time.time(); bpy.ops.render.render(write_still=True); print('shot', what, round(time.time() - q, 1), 's')

for i, what in enumerate(only): shoot(what)
json.dump({'eye': list(W['eye']), 'view': view, 'low': W['low'], 'high': W['high'], 'size': [S.render.resolution_x, S.render.resolution_y], 'lanes': W.get('lanes'), 'lift': W.get('lift')}, open(f'{stem}.json', 'w'))
