"""Blender içinde çalışır:  blender -b --factory-startup -P bake/pisir.py -- bak|isik [secenekler]
  bak  : --kam px,py,pz,hx,hy,hz,fov --en 640 --ornek 64 --cikti yol.png   (gerçek gibi: Cycles karşılaştırma karesi)
  isik : --ornek 256 --kose 1024   (gök ve güneş sekmesi ayrı ayrı: kabuk haritası, köşe ışığı, sondalar)"""
import bpy, sys, os, json, time
import numpy as np
YER = os.path.dirname(os.path.abspath(__file__)); CIK = os.path.join(YER, '_cikti'); sys.path.insert(0, YER)
A = sys.argv[sys.argv.index('--') + 1:]; MOD = A[0]
def arg(ad, v): return type(v)(A[A.index('--' + ad) + 1]) if '--' + ad in A else v
O = json.load(open(os.path.join(YER, 'olculer.json'))); D = np.load(os.path.join(CIK, 'model.npz'), allow_pickle=False); M = json.loads(str(D['meta'])); G = np.array(O['GUNES'])
GUNES_E = np.array([9.5, 6.6, 3.9])                                  # doğrudan güneş ışınımı (isik.js gRenk ile aynı)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences
try: pr.compute_device_type = 'METAL'
except Exception: pass
pr.get_devices()
for q in pr.devices: q.use = q.type != 'CPU'
pr.kernel_optimization_level = 'OFF'; sc.cycles.device = 'GPU'; cy = sc.cycles
cy.max_bounces = 12; cy.diffuse_bounces = 10; cy.glossy_bounces = 3; cy.transparent_max_bounces = 8; cy.sample_clamp_indirect = 0; cy.sample_clamp_direct = 0; cy.caustics_reflective = False; cy.caustics_refractive = False; cy.use_adaptive_sampling = False; cy.use_light_tree = True

# ---- malzemeler (ortalama renk; ayrıntı çalışma anındaki gölgelendiricide) ----
def mal(ad, c, p=0.6, metal=0.0, spec=0.0, isima=None):
    m = bpy.data.materials.new(ad)
    try: m.use_nodes = True
    except Exception: pass
    n = next(k for k in m.node_tree.nodes if k.type == 'BSDF_PRINCIPLED'); i = n.inputs; i['Base Color'].default_value = (*c, 1); i['Roughness'].default_value = p; i['Metallic'].default_value = metal if MOD == 'bak' else 0.0
    i['Specular IOR Level'].default_value = spec if MOD == 'bak' else 0.0; return m
def boyali(ad, ust, alt, y=1.9):                                       # duvar: altı yağlı boya, üstü badana
    m = mal(ad, ust); t = m.node_tree; n = next(k for k in t.nodes if k.type == 'BSDF_PRINCIPLED'); g = t.nodes.new('ShaderNodeNewGeometry'); s = t.nodes.new('ShaderNodeSeparateXYZ'); c = t.nodes.new('ShaderNodeMath'); c.operation = 'GREATER_THAN'; c.inputs[1].default_value = y; x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'
    ic = [k for k in x.inputs if k.type == 'RGBA']; ic[0].default_value = (*alt, 1); ic[1].default_value = (*ust, 1); t.links.new(g.outputs['Position'], s.inputs[0]); t.links.new(s.outputs['Y'], c.inputs[0]); t.links.new(c.outputs[0], x.inputs[0]); t.links.new(next(k for k in x.outputs if k.type == 'RGBA'), n.inputs['Base Color'])
    if MOD == 'bak': n.inputs['Specular IOR Level'].default_value = 0.4; n.inputs['Roughness'].default_value = 0.4
    return m
BADANA, YAG = (0.72, 0.69, 0.62), (0.068, 0.118, 0.085)
kabukM = [boyali('duvar', BADANA, YAG)] * 4 + [mal('tavan', (0.74, 0.72, 0.67))] + [mal('zemin', (0.33, 0.31, 0.275), 0.3, 0, 0.5)] + [boyali('yanak', BADANA, YAG)]
RENK = [(0.385, 0.245, 0.130), (0.055, 0.062, 0.060), (0.62, 0.58, 0.48), (0.66, 0.63, 0.54), (0.24, 0.20, 0.155), (0.55, 0.38, 0.16), (0.45, 0.45, 0.45), (0.72, 0.72, 0.68), (0.80, 0.80, 0.78), (0.35, 0.45, 0.45), (0.78, 0.76, 0.70), (0.74, 0.72, 0.65), (0.32, 0.34, 0.34), (0.45, 0.19, 0.10), (0.075, 0.13, 0.045), (0.05, 0.035, 0.025), (0.055, 0.075, 0.095), (0.02, 0.02, 0.02), (0.30, 0.285, 0.26), (0.60, 0.58, 0.52), (0.13, 0.115, 0.10), (0.02, 0.02, 0.02), (0.25, 0.07, 0.015), (0.72, 0.70, 0.66)]
esyaM = [mal(f'm{i}', c, 0.35, 0.0, 0.5) for i, c in enumerate(RENK)]; vekilM = [mal('tahta', (0.030, 0.042, 0.036), 0.5, 0, 0.3), mal('cerceve', (0.24, 0.135, 0.075))]

def nesne(ad, P, N, F, mi=None, mals=()):
    me = bpy.data.meshes.new(ad); me.from_pydata(P.tolist(), [], F.tolist()) if len(P) < 2000 else _hizli(me, P, F); me.update()
    if N is not None: me.normals_split_custom_set_from_vertices(N.tolist())
    for m in mals: me.materials.append(m)
    if mi is not None: me.polygons.foreach_set('material_index', np.asarray(mi, np.int32))
    o = bpy.data.objects.new(ad, me); sc.collection.objects.link(o); return o
def _hizli(me, P, F):
    n, f = len(P), len(F); me.vertices.add(n); me.vertices.foreach_set('co', P.astype(np.float32).ravel()); me.loops.add(3 * f); me.loops.foreach_set('vertex_index', F.astype(np.int32).ravel()); me.polygons.add(f); me.polygons.foreach_set('loop_start', np.arange(0, 3 * f, 3, dtype=np.int32)); me.validate(clean_customdata=False)
al = lambda ad: {k: D[f'{ad}_{k}'] for k in ('P', 'N', 'U', 'K', 'F')}
def dony(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])

# hepsi tek ağ: eşya + 15 sıra + petek dilimleri (sıra bu; paketle.py de böyle çözer)
E, Sr, Pt = al('esya'), al('sira'), al('petek'); PP, NN, FF, KK = [E['P']], [E['N']], [E['F']], [E['K'][:, 0]]; n = len(E['P'])
for x, y, z, a in M['sira']: Q = dony(a); PP.append(Sr['P'] @ Q.T + [x, y, z]); NN.append(Sr['N'] @ Q.T); FF.append(Sr['F'] + n); KK.append(Sr['K'][:, 0]); n += len(Sr['P'])
for x, y, z, a, _ in M['petek']: Q = dony(a); PP.append(Pt['P'] @ Q.T + [x, y, z]); NN.append(Pt['N'] @ Q.T); FF.append(Pt['F'] + n); KK.append(Pt['K'][:, 0]); n += len(Pt['P'])
PP, NN, FF, KK = map(np.concatenate, (PP, NN, FF, KK)); oE = nesne('esya', PP, NN, FF, KK[FF[:, 0]], esyaM)
Kb = al('kabuk'); oK = nesne('kabuk', Kb['P'], None, Kb['F'], Kb['K'][Kb['F'][:, 0], 0], kabukM); uv = oK.data.uv_layers.new(name='uv2'); uv.data.foreach_set('uv', D['kabuk_uv2'][Kb['F'].ravel()].astype(np.float32).ravel())
En = al('engel'); oN = nesne('engel', En['P'], None, En['F'], None, [mal('engel', (0.55, 0.52, 0.46))]); Vk = al('vekil'); oV = nesne('vekil', Vk['P'], Vk['N'], Vk['F'], Vk['K'][Vk['F'][:, 0], 0], vekilM)

# ---- ışık ----
def gok(d):
    h = np.maximum(d[..., 1], 0)[..., None]; s = np.maximum(d @ G, 0)[..., None]; ak = np.array([1.62, 1.12, 0.72]) * (1 - h ** 0.45) + np.array([0.34, 0.50, 0.74]) * h ** 0.45; ak = ak + np.array([2.2, 1.25, 0.55]) * s ** 14
    yer = np.array([0.30, 0.235, 0.165]) * np.ones_like(ak); return np.where(d[..., 1:2] < -0.004, yer, ak)
W, H = 512, 256; u, v = np.meshgrid((np.arange(W) + 0.5) / W, (np.arange(H) + 0.5) / H); ph, th = -2 * np.pi * u + np.pi, -np.pi * v + np.pi; im = bpy.data.images.new('gok', W, H, float_buffer=True, alpha=False); px = np.ones((H, W, 4), np.float32); px[..., :3] = gok(np.stack([np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), np.cos(th)], -1)); im.colorspace_settings.name = 'Linear Rec.709'; im.pixels.foreach_set(px.ravel()); im.update()
wd = bpy.data.worlds.new('w'); sc.world = wd
try: wd.use_nodes = True
except Exception: pass
nt = wd.node_tree; bg = next(k for k in nt.nodes if k.type == 'BACKGROUND'); et = nt.nodes.new('ShaderNodeTexEnvironment'); et.image = im; nt.links.new(et.outputs[0], bg.inputs[0]); wd.cycles.sampling_method = 'MANUAL'; wd.cycles.sample_map_resolution = 512
from mathutils import Matrix, Vector
sl = bpy.data.lights.new('gunes', 'SUN'); sl.energy = float(GUNES_E.max()); sl.color = tuple(GUNES_E / GUNES_E.max()); sl.angle = np.radians(0.71); so = bpy.data.objects.new('gunes', sl); sc.collection.objects.link(so); so.rotation_mode = 'QUATERNION'; so.rotation_quaternion = Vector(G).to_track_quat('Z', 'Y')
for a, b in O['PENCERE']['goz']:                                       # göğü pencereden örnekle
    pl = bpy.data.lights.new('kapi', 'AREA'); pl.shape = 'RECTANGLE'; pl.size, pl.size_y = b - a + 0.02, O['PENCERE']['y1'] - O['PENCERE']['y0'] + 0.02; pl.cycles.is_portal = True; po = bpy.data.objects.new('kapi', pl); sc.collection.objects.link(po)
    X, Y, Z = Vector((0, 0, 1)), Vector((0, 1, 0)), Vector((-1, 0, 0)); po.matrix_world = Matrix(((X.x, Y.x, Z.x, -4.40), (X.y, Y.y, Z.y, (O['PENCERE']['y0'] + O['PENCERE']['y1']) / 2), (X.z, Y.z, Z.z, (a + b) / 2), (0, 0, 0, 1))); po['portal'] = 1
def isik(g, s): bg.inputs[1].default_value = 1.0 if g else 0.0; so.hide_render = not s; [setattr(o, 'hide_render', not g) for o in sc.objects if o.get('portal')]
print('sahne hazir', len(PP), 'kose', flush=True)

if MOD == 'bak':
    k = [float(q) for q in arg('kam', '0.75,1.42,6.6,0.05,1.45,0,36').split(',')]; cam = bpy.data.cameras.new('k'); co = bpy.data.objects.new('k', cam); sc.collection.objects.link(co); sc.camera = co; p, h = Vector(k[:3]), Vector(k[3:6]); z = (p - h).normalized(); x = Vector((0, 1, 0)).cross(z).normalized(); y = z.cross(x)
    co.matrix_world = Matrix(((x.x, y.x, z.x, p.x), (x.y, y.y, z.y, p.y), (x.z, y.z, z.z, p.z), (0, 0, 0, 1))); cam.sensor_fit = 'VERTICAL'; cam.angle_y = np.radians(k[6]) if hasattr(cam, 'angle_y') else 1; cam.clip_start = 0.02
    sc.render.resolution_x = arg('en', 640); sc.render.resolution_y = round(arg('en', 640) * 9 / 16); cy.samples = arg('ornek', 64); cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'
    gs = arg('gosterim', 'AgX')
    try: sc.view_settings.view_transform = gs
    except Exception: pass
    sc.view_settings.exposure = arg('poz', 0.0); isik(arg('gok', 1), arg('gunes', 1)); sc.render.filepath = os.path.abspath(arg('cikti', os.path.join(CIK, 'bak.png'))); sc.render.image_settings.file_format = 'PNG'; t = time.time(); bpy.ops.render.render(write_still=True); print('bitti', round(time.time() - t, 1), 'sn', sc.render.filepath)

if MOD == 'isik':
    from bpy import ops
    b = sc.render.bake; b.use_clear = True; b.margin = 0; b.use_pass_color = False; cy.use_denoising = False; AW, AH = M['atlas']; sonuc = {}
    # sondalar: her noktada altı yüzlü minik küp
    gx, gy, gz = np.linspace(-3.92, 3.92, 17), np.linspace(0.06, 3.24, 8), np.linspace(0.07, 9.33, 20); Sx = np.stack(np.meshgrid(gx, gy, gz, indexing='ij'), -1).reshape(-1, 3); r = 0.012; ax = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], float); SP, SF = [], []
    for q in range(6): nn = ax[q]; e1 = np.roll(np.abs(nn), 1); e2 = np.cross(nn, e1); SP.append(np.stack([Sx + nn * r + (e1 * i + e2 * j) * r * 0.6 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 1))
    SP = np.stack(SP, 1).reshape(-1, 3); i0 = np.arange(0, len(SP), 4); SF = np.concatenate([np.stack([i0, i0 + 1, i0 + 2], -1), np.stack([i0, i0 + 2, i0 + 3], -1)]); oS = nesne('sonda', SP, np.repeat(np.tile(ax, (len(Sx), 1)), 4, 0), SF, None, [mal('beyaz', (0.8,) * 3)])
    for k in ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter', 'visible_shadow'): setattr(oS, k, False)
    for o in (oE, oS): at = o.data.color_attributes.new('isik', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = at
    img = bpy.data.images.new('harita', AW, AH, float_buffer=True, alpha=True); img.colorspace_settings.name = 'Linear Rec.709'
    for m in {id(m): m for m in kabukM}.values(): t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.nodes.active = t
    def sec(o): ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    for ad, g, s, pf in (('gok', 1, 0, {'DIRECT', 'INDIRECT'}), ('gunes', 0, 1, {'INDIRECT'})):
        isik(g, s)
        for o, nk in ((oE, arg('kose', 512)), (oS, arg('kose', 512))):
            t = time.time(); sec(o); cy.samples = nk; ops.object.bake(type='DIFFUSE', pass_filter=pf, target='VERTEX_COLORS'); v = np.zeros(len(o.data.vertices) * 4, np.float32); o.data.color_attributes['isik'].data.foreach_get('color', v); sonuc[f'{o.name}_{ad}'] = v.reshape(-1, 4)[:, :3].copy(); print(ad, o.name, round(time.time() - t, 1), 'sn ort', sonuc[f'{o.name}_{ad}'].mean(0), flush=True)
        t = time.time(); sec(oK); cy.samples = arg('ornek', 128); ops.object.bake(type='DIFFUSE', pass_filter=pf, target='IMAGE_TEXTURES', margin=0, use_clear=True); v = np.zeros(AW * AH * 4, np.float32); img.pixels.foreach_get(v); sonuc[f'kabuk_{ad}'] = v.reshape(AH, AW, 4).copy(); print(ad, 'kabuk', round(time.time() - t, 1), 'sn ort', v.reshape(-1, 4).mean(0), flush=True)
    np.savez(os.path.join(CIK, arg('ad', 'isik') + '.npz'), sonda_x=gx, sonda_y=gy, sonda_z=gz, **sonuc); print('kaydedildi')
