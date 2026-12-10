"""帕洛夫抗旋轉推舉 (pallof-press).

index.html steps:
 1. 側身站在機器旁約一步遠，雙手握把手貼在胸口正中間，膝蓋微彎。
 2. 肚子和屁股一起出力夾緊，把把手往正前方直直推出去，直到手臂伸直。
 3. 手伸直後頂住側邊的拉力、停 2 秒，確認身體完全沒被拉歪，再慢慢收回胸前。
Machine on the human's right (-X); he pushes straight forward (-Y), perpendicular to the cable.
Tempo: 1 s out -> hold 2 s -> 1 s back (30 fps).
"""
import scene_base as sb
import equipment as eq
import rigging as rg

ID = "pallof-press"
FPS = 30
# frame marks (loop: frame END shows the same pose as frame 1, so render 1..END-1)
F_READY, F_OUT, F_HOLD_END, F_BACK, END = 1, 31, 91, 121, 136
PHASES = [  # (t0 frame, t1 frame, label, type) -> timeline.json
    (1, 8, "起始預備", "ready"),
    (8, 38, "筆直往前推出", "move"),
    (38, 98, "頂住不被拉歪 2 秒！", "peak"),
    (98, 128, "穩定收回胸前", "return"),
    (128, END, "起始預備", "ready"),
]
GRIP_START = (0.0, -0.245, 1.255)
GRIP_PEAK = (0.0, -0.565, 1.30)
PULLEY_Z = 1.30
# front-right (machine side), 25 degrees off frontal: push reads as moving right, machine fully in frame
CAMERA = dict(yaw_deg=-115.0, target=(-0.50, -0.10), frame_h=3.15, frame_center_z=0.95)


def build(basemesh, rig, variant="correct"):
    pulley = eq.cable_column(x=-0.85, y=0.0, pulley_z=PULLEY_Z, facing=+1)

    grip = rg.empty("Grip", GRIP_START, size=0.05)
    attach = eq.loop_handle(grip)
    eq.cable(pulley, attach)

    for side, sx in (("l", 1), ("r", -1)):
        wrist = rg.empty(f"Wrist_{side}", (sx * 0.066, 0.072, -0.012), parent=grip)
        pole = rg.empty(f"Elbow_{side}", (sx * 0.55, 0.15, 0.85))
        rg.arm_ik(rig, side, wrist, pole)
        fingers_at = rg.empty(f"FingersAt_{side}", (sx * 0.04, -0.30, -0.01), parent=grip)
        palm_at = rg.empty(f"PalmAt_{side}", (-sx * 0.6, 0.072, -0.012), parent=grip)
        rg.orient_hand(rig, side, fingers_at, palm_at)
        rg.curl_fingers(rig, side)

    rg.soft_knees(rig, drop=0.018)   # 膝蓋微彎

    # 1 s out, hold 2 s, 1 s back, short settle
    rg.key_loc(grip, F_READY, GRIP_START)
    rg.key_loc(grip, 8, GRIP_START)
    rg.key_loc(grip, 38, GRIP_PEAK)
    rg.key_loc(grip, 98, GRIP_PEAK)
    rg.key_loc(grip, 128, GRIP_START)
    rg.key_loc(grip, END, GRIP_START)

    if variant == "correct":
        sb.set_glow(basemesh, primary=("腹外斜肌", "腹直肌"), assist=("三角肌",))
    else:
        sb.set_glow(basemesh, primary=("腹外斜肌", "腹直肌"), fault=("斜方肌上部",), gain=(0.35, 0, 1))

    return {"peak_frame": 60, "end": END}
