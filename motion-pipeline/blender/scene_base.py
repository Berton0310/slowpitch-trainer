"""Shared scene for every exercise: human, materials, muscle glow, studio, camera.

Coordinates: metres, Z up, the human faces -Y, the human's right side is -X.
Visual spec: docs/motion-contract.md section 3.
"""
import math
import bpy
import bmesh
from mathutils import Vector

from bl_ext.blender_org.mpfb.services.humanservice import HumanService

# ---- palette (motion-contract §3) -------------------------------------------
BG = (0.0047, 0.0052, 0.0066)          # ~#0D0F12 in linear
SKIN = (0.50, 0.51, 0.52)
ORANGE = (1.0, 0.25, 0.012)            # #FF8A1F linear-ish
BLUE = (0.075, 0.36, 1.0)              # #4DA3FF
RED = (1.0, 0.045, 0.03)               # #FF3B30
SHORTS = (0.012, 0.012, 0.013)
METAL = (0.02, 0.021, 0.023)

MACROS = {
    "gender": 1.0, "age": 0.5, "muscle": 0.85, "weight": 0.45,
    "proportions": 0.8, "height": 0.55, "cupsize": 0.5, "firmness": 0.5,
    "race": {"asian": 0.34, "caucasian": 0.33, "african": 0.33},
}


def smoothstep(e0, e1, x):
    if e0 == e1:
        return 1.0 if x >= e1 else 0.0
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def band(x, a, b, soft):
    """1 inside [a, b], fading to 0 over `soft` outside."""
    return smoothstep(a - soft, a, x) * (1.0 - smoothstep(b, b + soft, x))


# ---- muscle regions, evaluated on the rest-pose surface ----------------------
# Each returns a weight 0..1 from (position, normal). Add new muscles here.
ABS_LINES = (1.105, 1.165, 1.222)   # tendinous intersections (six-pack rows)


def rectus_segments(p):
    """1 on an ab segment, 0 in the grooves (linea alba + horizontal lines)."""
    s = smoothstep(0.004, 0.013, abs(p.x))
    for zl in ABS_LINES:
        s *= smoothstep(0.003, 0.010, abs(p.z - zl))
    return s


def w_rectus(p, n):          # 腹直肌
    w = band(p.x, -0.072, 0.072, 0.025) * band(p.z, 1.045, 1.27, 0.03) * smoothstep(-0.2, -0.6, n.y)
    return w * (0.2 + 0.8 * rectus_segments(p))


def oblique_fibres(p):
    # external oblique fibres run down and forward
    t = abs(p.x) * 55.0 + p.z * 55.0
    return 0.5 + 0.5 * math.cos(t)


def w_obliques(p, n):        # 腹外斜肌
    side = smoothstep(0.25, 0.65, abs(n.x)) * smoothstep(0.45, 0.0, n.y)
    w = band(abs(p.x), 0.085, 0.20, 0.03) * band(p.z, 1.03, 1.24, 0.04) * side
    return w * (0.45 + 0.55 * oblique_fibres(p))


RELIEF = {  # muscles that also get a little surface definition (bump)
    "腹直肌": lambda p, n: w_rectus(p, n),
    "腹外斜肌": lambda p, n: w_obliques(p, n) * 0.5,
}


def w_front_delt(p, n):      # 三角肌前束
    c = Vector((math.copysign(0.205, p.x), -0.035, 1.395))
    d = (p - c).length
    return (1.0 - smoothstep(0.045, 0.095, d)) * smoothstep(0.1, -0.4, n.y)


def w_upper_traps(p, n):     # 斜方肌上部
    return band(abs(p.x), 0.04, 0.16, 0.04) * band(p.z, 1.44, 1.55, 0.03) * smoothstep(0.2, 0.6, n.z)


MUSCLES = {
    "腹直肌": w_rectus,
    "腹外斜肌": w_obliques,
    "三角肌": w_front_delt,
    "斜方肌上部": w_upper_traps,
}


def clean_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def _rest_surface(basemesh):
    """Vertex positions/normals with shape keys applied, no mask/armature."""
    saved = [(m, m.show_viewport) for m in basemesh.modifiers]
    for m, _ in saved:
        m.show_viewport = False
    dg = bpy.context.evaluated_depsgraph_get()
    ev = basemesh.evaluated_get(dg)
    me = ev.to_mesh()
    pos = [v.co.copy() for v in me.vertices]
    nor = [v.normal.copy() for v in me.vertices]
    ev.to_mesh_clear()
    for m, s in saved:
        m.show_viewport = s
    return pos, nor


def create_human():
    basemesh = HumanService.create_human(macro_detail_dict=MACROS, feet_on_ground=True, scale=0.1)
    rig = HumanService.add_builtin_rig(basemesh, "game_engine")
    pos, nor = _rest_surface(basemesh)

    # show the eyeballs too (grey, statue-like) so there are no empty sockets
    vg = basemesh.vertex_groups
    keep = vg.new(name="visible")
    groups = {g.name: g.index for g in vg}
    want = {groups["body"], groups["helper-l-eye"], groups["helper-r-eye"]}
    shorts = vg.new(name="shorts")
    for v in basemesh.data.vertices:
        gi = {g.group for g in v.groups if g.weight > 0.5}
        if gi & want:
            keep.add([v.index], 1.0, 'REPLACE')
        # |x| limit keeps the hanging rest-pose hands out of the shorts
        if groups["body"] in gi and 0.60 <= pos[v.index].z <= 1.05 and abs(pos[v.index].x) < 0.24:
            shorts.add([v.index], 1.0, 'REPLACE')
    for m in basemesh.modifiers:
        if m.type == 'MASK':
            m.vertex_group = "visible"
    _mannequin_face(basemesh, pos)

    # glow attribute: R = primary (orange), G = assist (blue), B = fault (red)
    attr = basemesh.data.color_attributes.new("glow", 'FLOAT_COLOR', 'POINT')
    for i in range(len(pos)):
        attr.data[i].color = (0.0, 0.0, 0.0, 1.0)
    basemesh["rest_pos"] = [tuple(p) for p in pos]  # kept for later muscle edits
    basemesh.data.materials.clear()
    basemesh.data.materials.append(skin_material())
    _cache[basemesh.name] = (pos, nor)

    make_shorts(basemesh)
    return basemesh, rig


_cache = {}


def _mannequin_face(basemesh, pos):
    """Shape key that pushes the face (eyes, nose, mouth, ears' front) onto a smooth egg."""
    sk = basemesh.data.shape_keys
    basis = sk.key_blocks[0] if sk else basemesh.shape_key_add(name="Basis")
    head = [p for p in pos if p.z > 1.50 and abs(p.x) < 0.11 and -0.14 < p.y < 0.14]
    cx = 0.0
    cz = (max(p.z for p in head) + 1.53) / 2
    cy = (min(p.y for p in head) + max(p.y for p in head)) / 2
    rx = max(abs(p.x) for p in head if abs(p.z - cz) < 0.03) * 0.98
    ry = (max(p.y for p in head) - min(p.y for p in head)) / 2 * 0.92
    rz = max(p.z for p in head) - cz
    c = Vector((cx, cy, cz))
    key = basemesh.shape_key_add(name="Mannequin face", from_mix=False)
    for i, p in enumerate(pos):
        w = smoothstep(1.535, 1.575, p.z) * smoothstep(cy + 0.01, cy - 0.04, p.y) * (1 - smoothstep(0.055, 0.075, abs(p.x)))
        if w <= 0:
            continue
        d = p - c
        k = 1.0 / math.sqrt((d.x / rx) ** 2 + (d.y / ry) ** 2 + (d.z / rz) ** 2)
        target = c + d * k
        key.data[i].co = basis.data[i].co + (target - p) * w
    key.value = 1.0


GLOW_ENABLED = False   # 2026-12-09: user dropped muscle glow; kept switchable (render.py --glow)


def set_glow(basemesh, primary=(), assist=(), fault=(), gain=(1.0, 1.0, 1.0)):
    if not GLOW_ENABLED:
        return
    pos, nor = _cache[basemesh.name]
    attr = basemesh.data.color_attributes["glow"]
    rel = basemesh.data.attributes.get("relief") or basemesh.data.attributes.new("relief", 'FLOAT', 'POINT')
    for i, (p, n) in enumerate(zip(pos, nor)):
        r = max((MUSCLES[m](p, n) for m in primary), default=0.0) * gain[0]
        g = max((MUSCLES[m](p, n) for m in assist), default=0.0) * gain[1]
        b = max((MUSCLES[m](p, n) for m in fault), default=0.0) * gain[2]
        attr.data[i].color = (r, g, b, 1.0)
        rel.data[i].value = max((RELIEF[m](p, n) for m in primary if m in RELIEF), default=0.0)


def skin_material():
    mat = bpy.data.materials.new("Mannequin skin")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*SKIN, 1)
    bsdf.inputs["Roughness"].default_value = 0.62
    bsdf.inputs["Subsurface Weight"].default_value = 0.08
    bsdf.inputs["Subsurface Radius"].default_value = (0.4, 0.3, 0.25)
    attr = nt.nodes.new("ShaderNodeAttribute")
    attr.attribute_name = "glow"
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(attr.outputs["Color"], sep.inputs["Color"])

    # emission colour = R*orange + G*blue + B*red
    def scaled(channel, color):
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = 'RGBA'
        mix.blend_type = 'MULTIPLY'
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs["A"].default_value = (*color, 1)
        comb = nt.nodes.new("ShaderNodeCombineColor")
        for k in ("Red", "Green", "Blue"):
            nt.links.new(sep.outputs[channel], comb.inputs[k])
        nt.links.new(comb.outputs["Color"], mix.inputs["B"])
        return mix.outputs["Result"]

    def add(a, b):
        m = nt.nodes.new("ShaderNodeMix")
        m.data_type = 'RGBA'
        m.blend_type = 'ADD'
        m.inputs["Factor"].default_value = 1.0
        nt.links.new(a, m.inputs["A"])
        nt.links.new(b, m.inputs["B"])
        return m.outputs["Result"]

    emis = add(add(scaled("Red", ORANGE), scaled("Green", BLUE)), scaled("Blue", RED))
    # break the glow up a little so it reads as muscle fibre, not paint
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 60.0
    noise.inputs["Detail"].default_value = 2.0
    ramp = nt.nodes.new("ShaderNodeMapRange")
    ramp.inputs["From Min"].default_value = 0.3
    ramp.inputs["From Max"].default_value = 0.7
    ramp.inputs["To Min"].default_value = 0.7
    ramp.inputs["To Max"].default_value = 1.15
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Value"])
    fib = nt.nodes.new("ShaderNodeMix")
    fib.data_type = 'RGBA'
    fib.blend_type = 'MULTIPLY'
    fib.inputs["Factor"].default_value = 1.0
    nt.links.new(emis, fib.inputs["A"])
    comb = nt.nodes.new("ShaderNodeCombineColor")
    for k in ("Red", "Green", "Blue"):
        nt.links.new(ramp.outputs["Result"], comb.inputs[k])
    nt.links.new(comb.outputs["Color"], fib.inputs["B"])
    nt.links.new(fib.outputs["Result"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 4.5
    # raised ab segments / oblique fibres
    rel = nt.nodes.new("ShaderNodeAttribute")
    rel.attribute_name = "relief"
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.8
    bump.inputs["Distance"].default_value = 0.006
    nt.links.new(rel.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    # tint the skin itself where it glows
    tint = nt.nodes.new("ShaderNodeMix")
    tint.data_type = 'RGBA'
    tint.blend_type = 'MIX'
    tint.inputs["A"].default_value = (*SKIN, 1)
    nt.links.new(emis, tint.inputs["B"])
    mx = nt.nodes.new("ShaderNodeMath")
    mx.operation = 'MAXIMUM'
    nt.links.new(sep.outputs["Red"], mx.inputs[0])
    mx2 = nt.nodes.new("ShaderNodeMath")
    mx2.operation = 'MAXIMUM'
    nt.links.new(sep.outputs["Green"], mx2.inputs[0])
    nt.links.new(sep.outputs["Blue"], mx2.inputs[1])
    nt.links.new(mx2.outputs[0], mx.inputs[1])
    nt.links.new(mx.outputs[0], tint.inputs["Factor"])
    nt.links.new(tint.outputs["Result"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def plain_material(name, color, rough=0.5, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    b = mat.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metallic
    return mat


SHORTS_HEM_Z, SHORTS_WAIST_Z = 0.665, 1.012


def make_shorts(basemesh):
    """Shorts = the hip/thigh skin cut by two level planes, so the hem and waistband are clean
    (cutting by vertex group alone leaves stair-steps because the mesh loops are slanted)."""
    saved = [(m, m.show_viewport) for m in basemesh.modifiers]
    for m, _ in saved:
        m.show_viewport = False
    dg = bpy.context.evaluated_depsgraph_get()
    ev = basemesh.evaluated_get(dg)
    me = ev.to_mesh()
    bm = bmesh.new()
    bm.from_mesh(me)
    ev.to_mesh_clear()
    for m, sv in saved:
        m.show_viewport = sv

    gi = basemesh.vertex_groups["shorts"].index
    dl = bm.verts.layers.deform.active
    drop = [v for v in bm.verts if not (gi in v[dl] and v[dl][gi] > 0.5)]
    bmesh.ops.delete(bm, geom=drop, context='VERTS')
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    r = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, SHORTS_HEM_Z), plane_no=(0, 0, 1), clear_inner=True)
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, SHORTS_WAIST_Z), plane_no=(0, 0, 1), clear_outer=True)
    nm = bpy.data.meshes.new("Shorts")
    bm.to_mesh(nm)
    bm.free()
    for f in nm.polygons:
        f.use_smooth = True

    sh = bpy.data.objects.new("Shorts", nm)
    bpy.context.collection.objects.link(sh)
    for g in basemesh.vertex_groups:          # same order -> deform layer indices stay valid
        sh.vertex_groups.new(name=g.name)
    sh.parent = basemesh.parent
    sh.matrix_parent_inverse = basemesh.matrix_parent_inverse.copy()
    for m in basemesh.modifiers:
        if m.type == 'ARMATURE':
            am = sh.modifiers.new(m.name, 'ARMATURE')
            am.object = m.object
            am.use_vertex_groups = True
    nm.materials.append(plain_material("Shorts", SHORTS, rough=0.85))
    disp = sh.modifiers.new("Loose fit", 'DISPLACE')
    disp.strength = 0.014
    disp.mid_level = 0.0
    sol = sh.modifiers.new("Thickness", 'SOLIDIFY')
    sol.thickness = 0.004
    return sh


# ---- studio -----------------------------------------------------------------
def build_studio(res=(1080, 1920), samples=48):
    scn = bpy.context.scene
    for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
        try:
            scn.render.engine = eng
            break
        except TypeError:
            continue
    scn.render.resolution_x, scn.render.resolution_y = res
    scn.render.resolution_percentage = 100
    scn.render.fps = 30
    try:
        scn.eevee.taa_render_samples = samples
        scn.eevee.use_shadows = True
        scn.eevee.use_raytracing = True
    except AttributeError:
        pass
    scn.view_settings.view_transform = 'AgX'
    scn.view_settings.look = 'AgX - Medium High Contrast'

    world = bpy.data.worlds.new("Studio")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (*BG, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0
    scn.world = world

    # floor + curved backdrop in one sweep so the horizon disappears
    bpy.ops.mesh.primitive_plane_add(size=1)
    sweep = bpy.context.object
    sweep.name = "Sweep"
    bm = bmesh.new()
    R, depth, h = 1.2, 8.0, 6.0
    prof = [(-depth, 0.0)]
    for i in range(13):
        a = math.radians(90 * i / 12)
        prof.append((4.0 + R * math.sin(a), R - R * math.cos(a)))
    prof.append((4.0 + R, h))
    rows = []
    for y, z in prof:
        rows.append([bm.verts.new((x, y, z)) for x in (-8.0, 8.0)])
    for r0, r1 in zip(rows, rows[1:]):
        bm.faces.new((r0[0], r0[1], r1[1], r1[0]))
    bm.to_mesh(sweep.data)
    bm.free()
    for f in sweep.data.polygons:
        f.use_smooth = True
    sweep.data.materials.append(plain_material("Studio floor", (0.004, 0.0045, 0.0055), rough=0.85))

    def area(name, loc, rot, energy, color, size):
        d = bpy.data.lights.new(name, 'AREA')
        d.energy, d.color, d.size = energy, color, size
        o = bpy.data.objects.new(name, d)
        o.location, o.rotation_euler = loc, rot
        scn.collection.objects.link(o)
        return o

    def aim(o, target):
        d = Vector(target) - o.location
        o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()

    key = area("Key", (-2.6, -2.4, 3.4), (0, 0, 0), 520, (1.0, 0.97, 0.93), 1.6)
    aim(key, (0, 0, 1.2))
    fill = area("Fill", (2.8, -2.2, 1.6), (0, 0, 0), 22, (0.85, 0.9, 1.0), 3.0)
    aim(fill, (0, 0, 1.0))
    rim = area("Rim", (1.2, 2.6, 2.6), (0, 0, 0), 450, (0.55, 0.7, 1.0), 1.0)
    aim(rim, (0, 0, 1.3))
    rim2 = area("Rim2", (-1.8, 2.4, 2.2), (0, 0, 0), 250, (0.55, 0.7, 1.0), 0.8)
    aim(rim2, (0, 0, 1.2))
    _bloom(scn)


def _bloom(scn):
    """Glow halo around the emissive muscles (compositor glare)."""
    try:
        ng = bpy.data.node_groups.new("Bloom", 'CompositorNodeTree')
        scn.compositing_node_group = ng
        gi = ng.interface.new_socket("Image", in_out='OUTPUT', socket_type='NodeSocketColor')
        rl = ng.nodes.new("CompositorNodeRLayers")
        gl = ng.nodes.new("CompositorNodeGlare")
        out = ng.nodes.new("NodeGroupOutput")
        for k, v in (("Type", "Bloom"), ("Quality", "High"), ("Threshold", 1.5),
                     ("Strength", 0.25), ("Size", 0.35)):
            if k in gl.inputs:
                try:
                    gl.inputs[k].default_value = v
                except Exception as e:
                    print("glare input", k, e)
        ng.links.new(rl.outputs["Image"], gl.inputs["Image"])
        ng.links.new(gl.outputs["Image"], out.inputs[0])
        print("BLOOM ok (5.x compositor)")
    except Exception as e:
        print("BLOOM skipped:", e)


def build_camera(target=(0.0, -0.15), yaw_deg=-135.0, dist=3.6, height=1.1, frame_center_z=0.80,
                 frame_h=2.55, lens=50.0):
    """yaw_deg: direction from target to camera, measured from +X (counter-clockwise).
    -135 = front-right of the human (the human faces -Y, his right is -X).
    frame_h: world height covered by the frame at the subject (keeps 12% top / 18% bottom free)."""
    scn = bpy.context.scene
    cd = bpy.data.cameras.new("Cam")
    cd.lens = lens
    cd.sensor_fit = 'VERTICAL'
    cd.sensor_height = 36.0
    fov = 2 * math.atan(18.0 / lens)
    dist = (frame_h / 2) / math.tan(fov / 2)
    cam = bpy.data.objects.new("Cam", cd)
    a = math.radians(yaw_deg)
    cam.location = (target[0] + dist * math.cos(a), target[1] + dist * math.sin(a), height)
    look = Vector((target[0], target[1], height)) - cam.location
    cam.rotation_euler = look.to_track_quat('-Z', 'Y').to_euler()
    cd.shift_y = (frame_center_z - height) / frame_h
    scn.collection.objects.link(cam)
    scn.camera = cam
    return cam
