"""Simplified gym equipment, matte black metal (motion-contract §3)."""
import math
import bpy
from mathutils import Vector

from scene_base import plain_material, METAL


def _mat():
    m = bpy.data.materials.get("Gym metal")
    return m or plain_material("Gym metal", METAL, rough=0.45, metallic=0.85)


def box(name, center, size, mat=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    bev = o.modifiers.new("Bevel", 'BEVEL')
    bev.width = min(size) * 0.12
    bev.segments = 2
    o.data.materials.append(mat or _mat())
    return o


def cylinder(name, center, radius, depth, axis='Z', mat=None, verts=32):
    rot = {'X': (0, math.pi / 2, 0), 'Y': (math.pi / 2, 0, 0), 'Z': (0, 0, 0)}[axis]
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=center, rotation=rot)
    o = bpy.context.object
    o.name = name
    bpy.ops.object.shade_smooth()
    o.data.materials.append(mat or _mat())
    return o


def cable_column(x=-0.85, y=0.0, pulley_z=1.30, facing=+1):
    """Single adjustable cable column standing at (x, y), pulley facing +X when facing=+1.
    Returns the world point where the cable leaves the pulley."""
    fx = facing
    parts = []
    # base frame
    parts.append(box("Base", (x - 0.12 * fx, y, 0.03), (0.75, 0.95, 0.06)))
    # two main uprights + top beam
    for s in (-1, 1):
        parts.append(box(f"Upright{s}", (x - 0.25 * fx, y + 0.30 * s, 1.02), (0.07, 0.07, 2.04)))
    parts.append(box("TopBeam", (x - 0.25 * fx, y, 2.06), (0.10, 0.72, 0.08)))
    # weight stack with guide rods
    for i in range(14):
        parts.append(box(f"Plate{i}", (x - 0.25 * fx, y, 0.12 + i * 0.042), (0.20, 0.36, 0.036)))
    for s in (-1, 1):
        parts.append(cylinder(f"Guide{s}", (x - 0.25 * fx, y + 0.13 * s, 0.95), 0.012, 1.75))
    # adjustable track the pulley carriage slides on
    parts.append(box("Track", (x, y, 1.04), (0.08, 0.10, 1.86)))
    # carriage + pulley at chosen height
    parts.append(box("Carriage", (x + 0.05 * fx, y, pulley_z), (0.10, 0.14, 0.22)))
    parts.append(cylinder("PinKnob", (x + 0.03 * fx, y - 0.10, pulley_z - 0.06), 0.018, 0.05, axis='Y'))
    parts.append(cylinder("Pulley", (x + 0.11 * fx, y, pulley_z), 0.065, 0.035, axis='Z'))
    return Vector((x + 0.17 * fx, y, pulley_z))


def cable(start, target_obj, radius=0.0035):
    """Steel cable from a fixed point that stretches to follow target_obj."""
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=radius, depth=1.0, location=(0, 0, 0.5))
    o = bpy.context.object
    o.name = "Cable"
    bpy.ops.object.transform_apply(location=True)
    # cylinder now spans z 0..1; point it along +Y so Stretch To works
    o.rotation_euler = (-math.pi / 2, 0, 0)
    bpy.ops.object.transform_apply(rotation=True)
    o.location = start
    c = o.constraints.new('STRETCH_TO')
    c.target = target_obj
    c.rest_length = 1.0
    c.volume = 'NO_VOLUME'
    c.keep_axis = 'PLANE_X'
    o.data.materials.append(plain_material("Cable", (0.18, 0.19, 0.2), rough=0.35, metallic=1.0))
    return o


def loop_handle(parent, width=0.13, height=0.14, bar=0.013):
    """Rectangular single-grip handle: hands hold the two vertical bars.
    Lives in parent's local space; the cable clips on the -X side."""
    mat = plain_material("Handle", (0.35, 0.36, 0.37), rough=0.3, metallic=1.0)
    grip = plain_material("Grip", (0.02, 0.02, 0.02), rough=0.8)
    objs = []
    for s in (-1, 1):
        objs.append(cylinder(f"HandleBar{s}", (s * width / 2, 0, 0), bar, height, mat=grip))
        objs.append(cylinder(f"HandleTop{s}", (0, 0, s * height / 2), bar * 0.8, width + bar, axis='X', mat=mat))
    objs.append(cylinder("Clip", (-width / 2 - 0.03, 0, 0), 0.006, 0.06, axis='X', mat=mat))
    for o in objs:
        o.parent = parent
    attach = bpy.data.objects.new("CableAttach", None)
    bpy.context.collection.objects.link(attach)
    attach.parent = parent
    attach.location = (-width / 2 - 0.06, 0, 0)
    return attach
