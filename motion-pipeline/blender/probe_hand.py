"""Debug: print hand/finger bone axes in rest pose (world)."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import scene_base as sb
import rigging as rg

sb.clean_scene()
basemesh, rig = sb.create_human()
for side in ("l", "r"):
    print("PALM", side, tuple(round(v, 2) for v in rg.palm_normal(rig, side)))
    for name in (f"hand_{side}", f"index_01_{side}", f"index_02_{side}", f"thumb_01_{side}"):
        m = rig.data.bones[name].matrix_local.to_3x3()
        cols = [tuple(round(m[r][c], 2) for r in range(3)) for c in range(3)]
        print("AX", name, "x=", cols[0], "y=", cols[1], "z=", cols[2])
