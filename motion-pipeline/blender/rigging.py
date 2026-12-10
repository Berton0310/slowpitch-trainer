"""Posing helpers for the MPFB game_engine rig (human faces -Y, right side = -X)."""
import math
import bpy
from mathutils import Vector, Quaternion


def empty(name, loc=(0, 0, 0), parent=None, size=0.03):
    o = bpy.data.objects.new(name, None)
    o.empty_display_size = size
    bpy.context.collection.objects.link(o)
    o.parent = parent
    o.location = loc
    return o


def palm_normal(rig, side):
    """Rest-pose palm normal (world), pointing out of the palm."""
    b = rig.data.bones
    s = "_" + side
    wrist = b["hand" + s].head_local
    along = (b["middle_01" + s].head_local - wrist).normalized()
    across = (b["index_01" + s].head_local - b["pinky_01" + s].head_local).normalized()
    n = along.cross(across).normalized()
    # in the MPFB rest A-pose the palms face the thighs
    if (side == "l" and n.x > 0) or (side == "r" and n.x < 0):
        n = -n
    return n


def _signed_angle(u, v, normal):
    a = u.angle(v)
    return -a if normal.dot(u.cross(v)) < 0 else a


def _pole_angle(rig, base_name, ik_name, pole_obj):
    """Pole angle that keeps the chain bending toward the pole (rest-pose maths)."""
    mw = rig.matrix_world
    base = rig.data.bones[base_name]
    ik = rig.data.bones[ik_name]
    b_head, b_tail = mw @ base.head_local, mw @ base.tail_local
    ik_tail = mw @ ik.tail_local
    pole_loc = pole_obj.matrix_world.translation if pole_obj.parent else Vector(pole_obj.location)
    pole_normal = (ik_tail - b_head).cross(pole_loc - b_head)
    projected = pole_normal.cross(b_tail - b_head)
    x_axis = (mw.to_3x3() @ base.matrix_local.to_3x3()).col[0]
    return _signed_angle(x_axis, projected, b_tail - b_head)


def _ik(rig, base, bone, target, pole, extra=0.0):
    c = rig.pose.bones[bone].constraints.new('IK')
    c.target = target
    c.pole_target = pole
    c.chain_count = 2
    # this rig's bone roll puts the result half a turn off (verified: arms ~-90 deg look right)
    c.pole_angle = _pole_angle(rig, base, bone, pole) - math.pi + extra
    return c


def arm_ik(rig, side, target, pole):
    return _ik(rig, "upperarm_" + side, "lowerarm_" + side, target, pole)


def leg_ik(rig, side, target, pole, extra=0.0):
    return _ik(rig, "thigh_" + side, "calf_" + side, target, pole, extra)


def soft_knees(rig, drop=0.018, pole_dir=(0.0, -0.6, 0.0)):
    """Slightly bent knees with the feet staying where they are: the pelvis drops by `drop`
    metres, leg IK keeps each ankle at its rest position, and the knee pole sits straight in
    front of the knee (toes point -Y) so the knees track over the toes instead of caving in."""
    mw = rig.matrix_world
    for side in ("l", "r"):
        calf = rig.data.bones["calf_" + side]
        foot = rig.data.bones["foot_" + side]
        ankle = mw @ calf.tail_local
        knee = mw @ calf.head_local
        target = empty(f"Ankle_{side}", ankle, size=0.04)
        pole = empty(f"KneePole_{side}", knee + Vector(pole_dir), size=0.04)
        leg_ik(rig, side, target, pole, extra=(-math.pi / 2) * (1 if side == 'l' else -1))  # verified: knees track over the toes
        # keep the foot flat: copy its rest orientation
        orient = empty(f"FootRest_{side}", ankle, size=0.03)
        orient.rotation_mode = 'QUATERNION'
        orient.rotation_quaternion = (mw @ foot.matrix_local).to_quaternion()
        cr = rig.pose.bones["foot_" + side].constraints.new('COPY_ROTATION')
        cr.target = orient
    pb = rig.pose.bones["pelvis"]
    bone = rig.data.bones["pelvis"]
    pb.location = (bone.matrix_local.to_3x3().inverted() @ (mw.to_3x3().inverted() @ Vector((0, 0, -drop))))


def orient_hand(rig, side, point_at, palm_toward):
    """Fingers point at `point_at`; palm turns toward `palm_toward` (both objects)."""
    pb = rig.pose.bones["hand_" + side]
    bone = rig.data.bones["hand_" + side]
    n = palm_normal(rig, side)
    local_n = bone.matrix_local.to_3x3().inverted() @ n
    dt = pb.constraints.new('DAMPED_TRACK')
    dt.target = point_at
    dt.track_axis = 'TRACK_Y'
    lt = pb.constraints.new('LOCKED_TRACK')
    lt.target = palm_toward
    lt.lock_axis = 'LOCK_Y'
    if abs(local_n.x) >= abs(local_n.z):
        lt.track_axis = 'TRACK_X' if local_n.x > 0 else 'TRACK_NEGATIVE_X'
    else:
        lt.track_axis = 'TRACK_Z' if local_n.z > 0 else 'TRACK_NEGATIVE_Z'
    return dt, lt


def curl_fingers(rig, side, amount=1.0, thumb=0.6):
    """Close the hand around a bar. amount 1.0 ~= firm grip."""
    n = palm_normal(rig, side)
    s = "_" + side
    plan = {"index": (55, 75, 45), "middle": (58, 78, 45), "ring": (60, 80, 45), "pinky": (62, 80, 45)}
    for finger, angles in plan.items():
        for j, ang in enumerate(angles, start=1):
            name = f"{finger}_0{j}{s}"
            bone = rig.data.bones[name]
            y = (bone.tail_local - bone.head_local).normalized()
            axis_w = y.cross(n).normalized()
            axis_l = bone.matrix_local.to_3x3().inverted() @ axis_w
            pb = rig.pose.bones[name]
            pb.rotation_mode = 'QUATERNION'
            pb.rotation_quaternion = Quaternion(axis_l, math.radians(ang * amount))
    for j, ang in enumerate((25, 30, 25), start=1):
        name = f"thumb_0{j}{s}"
        bone = rig.data.bones[name]
        y = (bone.tail_local - bone.head_local).normalized()
        axis_w = y.cross(n).normalized()
        axis_l = bone.matrix_local.to_3x3().inverted() @ axis_w
        pb = rig.pose.bones[name]
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = Quaternion(axis_l, math.radians(ang * thumb))


def key_loc(obj, frame, loc, interp='BEZIER'):
    obj.location = loc
    obj.keyframe_insert("location", frame=frame)
    if obj.animation_data and obj.animation_data.action:
        _set_interp(obj.animation_data.action, interp)


def _set_interp(action, interp):
    curves = []
    try:
        curves = list(action.fcurves)
    except AttributeError:
        # Blender 5.x layered actions
        for layer in action.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    curves.extend(bag.fcurves)
    for fc in curves:
        for kp in fc.keyframe_points:
            kp.interpolation = interp
