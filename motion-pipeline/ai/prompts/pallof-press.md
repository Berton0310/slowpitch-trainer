# AI 路線提示詞：帕洛夫抗旋轉推舉（`pallof-press`）

這份給使用者在自己的 Google AI Pro 帳號裡操作。目標是做出一支「正確動作」和一支「常見錯誤」的短片，跟 Blender 版比較，決定走哪條路線。
規格依據：[motion-contract.md](../../../docs/motion-contract.md)。動作內容依據：`index.html` 的 `pallof-press`（文字不改）。

## 動作重點（AI 最容易做錯的地方，挑圖時對照）

- 人**側身**站在滑輪機旁約一步遠，機器在他的**右手邊**。鏡頭在他**右前方 45 度（機器那一側）**，所以畫面上機器在**左邊、比人更靠近鏡頭**，繩子從畫面左邊拉過來。
- **推出去時，手往畫面右邊、遠離機器移動，繩子被拉長**。前兩次試做（正面拍）AI 都把手往機器推，繩子變鬆，這是最要盯的錯誤。
- 滑輪在**胸口高度**，接一個**單手握把**；**雙手一起**握住這一個把手。
- 起點：把手貼在**胸口正中間**，膝蓋微彎。
- 推出：把手往**正前方**直直推出，直到手臂伸直；繩子從右側水平拉過來。
- 頂住：手伸直後**停 2 秒**，肩膀、骨盆、軀幹都**正對前方不轉**，肩膀不聳。
- 收回：慢慢收回胸前。
- 錯誤示範：推出時身體**歪向機器（右邊）**、**肩膀聳起來**；其他都維持正確。

## 存檔位置

全部存到 `motion-pipeline/ai/raw/pallof-press/`，檔名照下面每一步寫的。同一步產生好幾張時，加 `-a`、`-b`…，例如 `01-start-a.png`。

---

## 第 1 步：起點圖（Gemini → 建立圖片／Nano Banana）

在 Gemini 選圖片生成（有 Nano Banana Pro 就選 Pro），貼上下面整段。建議產生 3–4 張，挑最符合「動作重點」的一張。

**先確認圖是直的（9:16）**。Gemini 常忽略提示詞裡寫的比例；有比例選項就選 9:16，產出是橫的就重新產生，直到是直的再往下做，Flow 才接得上。

```
Photorealistic 3D render, vertical 9:16 portrait composition.

Subject: an athletic adult male figure with a smooth matte light-grey-white skin, like a high-end anatomical mannequin. Realistic muscle definition. The head is smooth and featureless: no eyes, no nose, no mouth, no hair. He wears plain black athletic shorts only. Bare feet with the same matte skin. No logos.

Equipment: a single-stack cable machine in matte black metal stands at the figure's own RIGHT side, about one step away. In the picture, the machine is on the LEFT side of the frame, slightly closer to the camera than the figure, and does not block his body. The pulley is set at CHEST height. A steel cable runs horizontally from the pulley (frame-left) to a single D-handle in his hands.

Pose (Pallof press, start position): the figure stands side-on to the machine, feet shoulder-width apart, knees slightly bent, torso upright and facing straight forward (perpendicular to the cable). BOTH hands grip the same single D-handle, held against the center of the chest (sternum). Elbows bent and tucked. Shoulders level and relaxed.

Muscle glow: the obliques and the abdominal muscles glow with a soft orange light (#FF8A1F), as if lit from under the skin, with a gentle bloom. The front deltoids have a faint blue glow (#4DA3FF). All other body parts stay matte grey-white with no glow.

Camera: 50mm lens, NOT a straight front view. The camera is positioned in front of the figure and 45 degrees toward his own RIGHT (the machine side), at chest height. We see his front and his right side; his chest faces toward the right side of the frame. His whole body (feet, hips, chest) is turned about 45 degrees away from the camera toward frame-right; he is NOT standing square to the camera. The machine is on the left side of the frame. The whole body and the whole machine are in frame, centered. Leave empty dark space above the head (about 12% of the height) and below the feet (about 18% of the height).

Lighting and background: dark seamless studio background close to #0D0F12, a soft key light from the upper left, a cool blue rim light from behind, a soft contact shadow on the floor. Nothing else in the scene.

No text, no captions, no watermark, no logo, no extra people.
```

存成：`01-start.png`

---

## 第 2 步：頂住圖（在第 1 步那張圖上修改）

**在同一個對話裡**接著貼，讓它改第 1 步選中的那張圖（不要開新對話重畫，人物和鏡頭才會一致）。如果 Gemini 沒有自動接續，就把 `01-start.png` 上傳再貼。

```
Edit this exact image. Keep the same figure, same body, same equipment, same camera angle, same framing, same lighting and same background. Change only the arms:

The figure now presses the D-handle straight forward, in the direction his chest is facing, until both arms are fully extended in front of the center of his chest, at chest height. In the picture his arms point toward the RIGHT side of the frame, AWAY from the machine; they do NOT point toward the machine. Both hands still hold the single handle together. The cable is now longer and pulled taut horizontally from the pulley (on his own right side, frame-left) to his hands. Seen from above, his arms and the cable form an L shape at 90 degrees; the arms are NOT in a straight line with the cable.

His torso, shoulders and hips stay perfectly square to the front, not rotated toward the machine. Shoulders level, not shrugged. Knees slightly bent. He is resisting the sideways pull of the cable.

The orange glow on the obliques and abdominals is brighter and more intense than before. The faint blue glow stays on the front deltoids.

No text, no watermark.
```

存成：`02-peak.png`

### 第 2 步（正面版）：起點圖是正對鏡頭時用這段

AI 很難照指示把人轉 45 度，常常還是畫成正對鏡頭。起點圖如果是正對鏡頭，「往前推」就是**往鏡頭推**，改用這段：

```
Edit this exact image. Keep everything else exactly the same: same figure, same body orientation facing the camera, same feet, same machine, same camera, same lighting, same background. Change only the arms:

He presses the D-handle straight forward, TOWARD THE CAMERA, until both arms are fully extended. The handle stays exactly in front of the center of his chest, on his body's centerline, at chest height. It does NOT move sideways toward the machine. Because the arms point at the camera, they look foreshortened, and the hands and handle appear slightly larger and closer to the viewer.

The cable is now longer: it runs from the pulley on the left of the frame diagonally forward to the handle in front of his chest, pulled taut.

His torso, hips and shoulders stay square to the camera and do not rotate. Shoulders level, not shrugged. The orange glow on the abdominals and obliques is brighter than before. No text, no watermark.
```

檢查方法：把手**左右位置要和起點圖一樣，在胸口正中間**，只是變得比較靠近鏡頭。把手往機器那邊偏就是錯的。

---

## 第 3 步：錯誤示範的頂住圖（在第 2 步那張圖上修改）

```
Edit this exact image. Keep the same figure, same equipment, same camera angle, same framing, same lighting and same background. Show a common mistake:

The cable is pulling the figure off balance. His torso leans and twists toward the machine (his own right side, toward the left of the frame), and his hands with the handle drift toward the machine instead of staying in front of his chest center. Both shoulders are shrugged up toward the ears.

Glow: the upper trapezius muscles (top of the shoulders and base of the neck) glow red (#FF3B30). The orange glow on the obliques and abdominals is much weaker than before. Everything else stays the same.

No text, no watermark.
```

存成：`03-error-peak.png`

---

## 第 4 步：做成影片（Google Flow）

在 [Flow](https://labs.google/fx/tools/flow) 選「首尾畫格」（Frames to Video），比例選**直式 9:16**。下面兩種做法都試，看哪種動作比較自然。每個提示詞建議產生 2 支來挑。

- 不要在 Gemini app 裡直接做影片：沒有首尾畫格，動作和構圖都控制不了。
- 一定要選 9:16。第二次試做是橫的 16:9，頭和腿都被切掉了。

### 做法 A：一支片做完整一下（比較省點數）

首格和尾格**都放 `01-start.png`**，長度選 6 秒（沒有就選 8 秒）。

```
The figure performs one slow, controlled Pallof press with perfect form. For the first second he presses the handle straight forward from his chest until his arms are fully extended; his hands travel toward the right side of the frame, AWAY from the machine, and the cable gets longer and stays taut. His hands never move toward the machine. He holds that position completely still for two seconds, torso square to the front, resisting the cable pulling from his right side. Then over one second he slowly brings the handle back to the center of his chest and settles in the start position.

His feet never move. His hips and shoulders never rotate. The camera is locked off and does not move. The machine and cable stay rigid and realistic; the cable stays attached to the handle. Muscle glow stays as in the images. No text.
```

存成：`flow-correct-A.mp4`

### 做法 B：分兩段，我再接起來

兩段接在一起剛好頭尾相同，可以無縫循環。

**B1**：首格 `01-start.png`，尾格 `02-peak.png`，4 秒。

```
Over the first second, the figure presses the handle straight forward from the center of his chest until his arms are fully extended; his hands travel toward the right side of the frame, AWAY from the machine, and the cable gets longer and stays taut. Then he holds that end position completely still for the rest of the clip. Torso, hips and shoulders stay square to the front. Feet do not move. Camera locked off. The cable stays attached and taut. No text.
```

存成：`flow-correct-B1.mp4`

**B2**：首格 `02-peak.png`，尾格 `01-start.png`，4 秒。

```
The figure holds the arms-extended position completely still for the first two seconds, resisting the cable. Then over about one and a half seconds he slowly brings the handle back to the center of his chest and stays still. Torso square to the front, feet do not move. Camera locked off. No text.
```

存成：`flow-correct-B2.mp4`

### 錯誤示範（選做）

這一輪只是比較風格，先做好正確動作就夠了。點數夠再做錯誤示範。跟做法 B 一樣分兩段，接起來才能循環，長度也才會跟正確版一樣。

**E1**：首格 `01-start.png`，尾格 `03-error-peak.png`，4 秒。

```
Over the first second, the figure presses the handle forward, but the cable pulls him off balance: his torso leans and twists toward the machine (toward the left of the frame) and his shoulders shrug up toward his ears. He ends in that faulty position and holds it. The red glow on the top of the shoulders appears as he shrugs. Feet do not move. Camera locked off. No text.
```

存成：`flow-error-E1.mp4`

**E2**：首格 `03-error-peak.png`，尾格 `01-start.png`，4 秒。

```
The figure stays in the faulty leaning, shrugged position for the first two seconds. Then over about one and a half seconds he brings the handle back to the center of his chest, straightens up, relaxes his shoulders and stays still. Feet do not move. Camera locked off. No text.
```

存成：`flow-error-E2.mp4`

---

## 交回來之後我會做的事

1. 用下面的檢查表逐支檢查，跟你說哪支能用、哪裡錯。
2. 挑出來的片子剪成 3–6 秒、接成無縫循環、壓成 720×1280、每支 3 MB 以內，放進 `app/public/motion/pallof-press/`。
3. 對著影片的實際時間點寫 `timeline.json`（階段和提示文字）。

## 檢查表（依 plan-animation 第 5 節）

- [ ] 機器在人的右手邊（畫面左邊），雙手握同一個把手，把手從胸口正中間往正前方推
- [ ] **推出時手往畫面右邊、遠離機器，繩子變長且一直繃緊**（不是往機器推）
- [ ] **手臂和繩子成 L 形（90 度），不是一直線**；人的胸口朝畫面右邊，不是正對鏡頭
- [ ] 直式 9:16，不是正面拍，是從機器那一側斜 45 度拍
- [ ] 頂住時軀幹、骨盆、肩膀正對前方，沒有轉向機器，肩膀沒聳
- [ ] 錯誤示範只錯在「歪向機器＋聳肩」，其他維持正確
- [ ] 發光部位對：正確＝側腹與腹部橘光、肩膀前側淡藍光；錯誤＝肩膀上緣紅光
- [ ] 沒有 AI 常見瑕疵：多手指、手穿過把手或機器、繩子斷掉或憑空消失、機器變形、臉長出五官
- [ ] 腳不動、鏡頭不動，頭尾可以接成無縫循環
- [ ] 全身和機器完整入鏡，頭上和腳下有留白
- [ ] 影片裡沒有文字或浮水印
