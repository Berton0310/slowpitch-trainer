# 動作素材交接規格（Motion Contract）

這份是「動作呈現」和「app」兩邊唯一的交接點。兩邊可以同時開工，只要都照這份規格：
動作那邊產出的檔案放進指定資料夾，app 那邊照這個格式讀取。**要改這份規格，先和使用者確認，兩邊同步更新。**

## 0. 2026-12-10 更新：改用 2D 程式示範

使用者決定改走 2D 示範人偶（程式即時畫出人偶、器材和箭頭），不再做影片；也決定**只示範正確動作**，常見錯誤用頁面文字說明。

每個動作現在只要兩個檔案：

| 檔案 | 內容 |
|---|---|
| `app/public/motion/<id>/timeline.json` | 照第 4 節，但 `hasError: false`、不寫 `errorLabel`、`cues.error` 和 `muscles.fault` 給空陣列 |
| `app/src/components/MotionPlayer/rig/exercises/<id>.ts` | 人偶動畫，做法見 [rig-guide.md](rig-guide.md) |

有 2D 示範的動作，播放器不讀 mp4 和 poster，觀看角度由程式決定；`timeline.json` 的 `views` 寫成和程式一樣。
第 1–3 節的影片規格保留給「沒有 2D 示範的動作」當備用，目前不再製作影片。

## 1. 每個動作一個資料夾

```
app/public/motion/<exercise-id>/
  timeline.json          ← 必要：影片長度、階段、提示文字、肌肉
  poster.jpg             ← 必要：影片載入前顯示的封面（取正確動作最用力那一格）
  correct-angle.mp4      ← 必要：正確動作，斜前方 45 度
  correct-front.mp4      ← 選用：正確動作，正面
  correct-side.mp4       ← 選用：正確動作，側面
  error-angle.mp4        ← 必要：常見錯誤，斜前方 45 度
```

`<exercise-id>` 沿用現有 12 個：`sled-push`、`db-rdl`、`split-squat`、`db-squat`、`cable-rotation`、
`lateral-bound`、`lat-pulldown`、`high-low-chop`、`pallof-press`、`cable-ext-rot`、`face-pull`、`wrist-forearm`。

缺檔時 app 要能正常顯示（用 poster 或預留框），所以動作可以一個一個補上。

## 2. 影片規格

| 項目 | 規格 |
|---|---|
| 比例與尺寸 | 直式 9:16，母檔 1080×1920；app 用的檔案 720×1280 |
| 長度 | 一次完整動作，3–6 秒，**頭尾無縫循環** |
| 影格率 | 30 fps |
| 編碼 | H.264 MP4，`+faststart`，無聲音軌 |
| 檔案大小 | 每支 ≤ 3 MB（GitHub Pages 單檔上限 100 MB，但手機流量要省） |
| 畫面 | 人物和器材完整入鏡；上方 12% 和下方 18% 留給 app 疊字，不放重要內容 |
| 文字 | **影片裡不燒字**，提示文字一律由 app 依 timeline 疊上（才能改字、翻譯、放大） |

## 3. 視覺風格（所有動作一致）

- 背景：深色攝影棚，接近 `#0D0F12`，地面有柔和陰影，沒有其他物件。
- 人物：同一個寫實男性人體，霧面淺灰白皮膚、黑色運動短褲、臉部不畫五官。
- 肌肉發光：**不做**（2026-12-09 使用者決定，重點放在 3D 動作本身）。人體全身保持灰白。`timeline.json` 的 `muscles` 仍要填，由 app 用文字顯示「練什麼」。
- 器材：館內實際器材的簡化寫實版本，霧黑金屬。
- 燈光：左上主光、後方冷色輪廓光；每個動作用同一套燈光和鏡頭（50mm 等效）。

## 4. timeline.json 格式

```json
{
  "id": "pallof-press",
  "durationMs": 4400,
  "views": ["angle", "front"],
  "hasError": true,
  "phases": [
    { "t0": 0,    "t1": 260,  "label": "起始預備",        "type": "ready" },
    { "t0": 260,  "t1": 1320, "label": "筆直往前推出",     "type": "move" },
    { "t0": 1320, "t1": 3080, "label": "頂住不被拉歪 2 秒！", "type": "peak", "errorLabel": "身體被滑輪拉歪！" },
    { "t0": 3080, "t1": 4140, "label": "穩定收回胸前",     "type": "return" },
    { "t0": 4140, "t1": 4400, "label": "起始預備",        "type": "ready" }
  ],
  "cues": {
    "correct": [
      { "t0": 1320, "t1": 3080, "text": "✅ 身體保持正直不轉" },
      { "t0": 1320, "t1": 3080, "text": "➜ 肚子出力頂住側邊的拉力" }
    ],
    "error": [
      { "t0": 1320, "t1": 3080, "text": "❌ 身體歪向機器＋聳肩" }
    ]
  },
  "muscles": {
    "primary": ["腹外斜肌", "腹直肌"],
    "assist": ["三角肌", "臀大肌"],
    "fault": ["斜方肌上部"]
  }
}
```

時間單位是毫秒，從影片開頭算。correct 和 error 兩支影片的長度與階段時間要一致，切換時才能接續。
