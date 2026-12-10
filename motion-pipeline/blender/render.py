"""Build the scene for one exercise and render stills or the loop.

blender -b -P render.py -- --exercise pallof-press --stills 1,60 --res 540x960 --out out/
blender -b -P render.py -- --exercise pallof-press --anim --out out/
"""
import argparse
import importlib
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402
import scene_base as sb  # noqa: E402


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--exercise", required=True)
    ap.add_argument("--variant", default="correct", choices=["correct", "error"])
    ap.add_argument("--stills", default="")
    ap.add_argument("--anim", action="store_true")
    ap.add_argument("--res", default="1080x1920")
    ap.add_argument("--samples", type=int, default=48)
    ap.add_argument("--out", default=os.path.join(HERE, "out"))
    ap.add_argument("--save-blend", action="store_true")
    ap.add_argument("--glow", action="store_true", help="muscle glow (off by default since 2026-12-09)")
    ap.add_argument("--yaw", type=float, default=None, help="debug: override camera yaw (deg)")
    ap.add_argument("--closeup",default="", help="debug: bone name to frame in close-up, e.g. head, hand_l")
    a = ap.parse_args(argv)
    a.out = os.path.abspath(a.out)  # Blender treats bare relative paths oddly

    mod = importlib.import_module("poses." + a.exercise.replace("-", "_"))
    w, h = (int(v) for v in a.res.split("x"))

    sb.GLOW_ENABLED = a.glow
    sb.clean_scene()
    sb.build_studio(res=(w, h), samples=a.samples)
    basemesh, rig = sb.create_human()
    info = mod.build(basemesh, rig, variant=a.variant)
    cam_args = dict(getattr(mod, "CAMERA", {}))
    if a.yaw is not None:      # debug: look from another side (e.g. 270 = straight in front, 0 = from -X... see build_camera)
        cam_args["yaw_deg"] = a.yaw
    sb.build_camera(**cam_args)

    scn = bpy.context.scene
    scn.frame_start, scn.frame_end = 1, info["end"] - 1
    os.makedirs(a.out, exist_ok=True)
    tag = f"{a.exercise}_{a.variant}"
    if a.save_blend:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(a.out, tag + ".blend"))
    for f in [int(x) for x in a.stills.split(",") if x]:
        scn.frame_set(f)
        if a.closeup:
            from mathutils import Vector
            cam = scn.camera
            tgt = rig.matrix_world @ rig.pose.bones[a.closeup].head
            d = (cam.location - tgt)
            d.z = 0
            d = d.normalized() * 0.75 + Vector((0, 0, 0.35))
            cam.location = tgt + d
            cam.data.shift_y = 0.0
            cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
            tag = f"{a.exercise}_{a.variant}_{a.closeup}"
        scn.render.filepath = os.path.join(a.out, f"{tag}_f{f:03d}.png")
        bpy.ops.render.render(write_still=True)
        print("WROTE", scn.render.filepath)
    if a.anim:
        scn.render.image_settings.file_format = 'PNG'
        scn.render.filepath = os.path.join(a.out, tag + "_frames", "f")
        bpy.ops.render.render(animation=True)
        print("WROTE frames", scn.render.filepath)


main()
