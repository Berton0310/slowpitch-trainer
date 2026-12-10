# Platework（慢壘體能訓練 app）

Vite＋React＋TypeScript，Hash 路由。計畫見 [../docs/plan-app.md](../docs/plan-app.md)。

```powershell
npm install
```

```powershell
npm run dev
```

```powershell
npm run build
```

## 部署

推到 `main` 會由 [../.github/workflows/deploy.yml](../.github/workflows/deploy.yml) 自動打包 `app/` 並發布到 GitHub Pages：
https://berton0310.github.io/slowpitch-trainer/

## 結構

| 位置 | 內容 |
|---|---|
| `src/pages/` | 今天（`#/`，可自選慢壘專項 2 套＋部位分化 4 套共 6 套課表）、動作庫（`#/library`，24 動作・7 分類）、動作教學（`#/exercise/<id>`） |
| `src/components/MotionPlayer/` | 影片播放器，照 [../docs/motion-contract.md](../docs/motion-contract.md) 讀 `motion/<id>/` |
| `src/components/MotionPlayer/rig/` | 2D 示範人偶：24 個動作都在 `rig/exercises/<id>.ts`（放進去就自動登記），播放器改用程式畫人偶，不讀影片。做法見 [../docs/rig-guide.md](../docs/rig-guide.md)；開發時可開 `#/rig-sheet/<id>` 看整支動作的格子圖 |
| `src/components/Pictogram.tsx` | 24 個動作的線條圖示，動作庫和今天頁的縮圖都用它 |
| `src/lib/format.ts` | 把資料的句子拆成大數字和短標籤（只拆不改字） |
| `src/data/` | 內容資料，見 [src/data/README.md](src/data/README.md) |

## public/motion/ 只放 timeline.json

24 個動作都用 2D 人偶，`public/motion/<id>/` 只放 `timeline.json`。
縮圖一律用線條圖示（`ExerciseArt` 不讀 `poster.jpg`）。
帕洛夫推舉早期的 Blender 測試影片和封面已移到 `motion-pipeline/archive/app-test-assets/pallof-press/`。

## 還沒做

- P6：離線快取、在手機實際「加到主畫面」測試（圖示和 manifest 已做，改圖示改 `scripts/make-icons.py` 再執行）
- 第二版：帶練、組數勾選、休息倒數、訓練紀錄

## 等人決定的文字

資料沒有改，以下幾處和新版畫面對不起來：

- `site.json` 的 `sectionLabels.error` 提到舊版按鈕，畫面改用「常見錯誤」當標題。
- `site.json` 的 `videoNote` 寫「動畫是簡化的示意圖」，目前照原文顯示。
- 分類名稱：資料是「長傳力量／核心・護肩」，計畫書寫「傳球與擺臂／核心與護肩」，目前照資料。
- `schedule.json` 以外的熱身標題等沿用 `site.json`；舊版的名詞解釋（`glossary.json`）和場館提醒（`scheduleNotes`）新版還沒放。
