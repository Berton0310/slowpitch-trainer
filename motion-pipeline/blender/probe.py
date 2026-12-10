"""Probe: create an MPFB human with the game_engine rig and list bones / skins.

Run:  blender -b -P probe.py
"""
import bpy, sys, os

from bl_ext.blender_org.mpfb.services.humanservice import HumanService
from bl_ext.blender_org.mpfb.services.locationservice import LocationService

# clean scene
bpy.ops.wm.read_factory_settings(use_empty=True)

macros = {
    "gender": 1.0, "age": 0.5, "muscle": 0.85, "weight": 0.45,
    "proportions": 0.8, "height": 0.55, "cupsize": 0.5, "firmness": 0.5,
    "race": {"asian": 0.34, "caucasian": 0.33, "african": 0.33},
}
basemesh = HumanService.create_human(macro_detail_dict=macros, feet_on_ground=True, scale=0.1)
rig = HumanService.add_builtin_rig(basemesh, "game_engine")
print("MESH", basemesh.name, "dims", tuple(round(d, 3) for d in basemesh.dimensions))
print("RIG", rig.name)
for b in rig.data.bones:
    print("BONE", b.name, "parent=", b.parent.name if b.parent else None,
          "head=", tuple(round(v, 3) for v in b.head_local))
print("VGROUPS", [g.name for g in basemesh.vertex_groups][:80])
print("SKINS", os.listdir(LocationService.get_user_data("skins")))
print("UV", [u.name for u in basemesh.data.uv_layers])
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(__file__), "_probe.blend"))
