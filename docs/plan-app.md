# 計畫二：手機健身 app

目標：在手機上用起來像一個專屬的 AI 健身 app，放在 GitHub Pages。
第一版的主角是**動作教學**；動作影片由「計畫一」產出，app 照 [motion-contract.md](motion-contract.md) 讀取，影片還沒做好時顯示預留框。

## 第一版範圍

| 頁面 | 內容 |
|---|---|
| 今天 | 選 Day A／Day B（記住上次選的），列出熱身和今天的動作卡片：縮圖、動作名、組數×次數、器材；點卡片進動作教學 |
| 動作庫 | 12 個動作，依「打擊力量／傳球與擺臂／核心與護肩」分類，可搜尋 |
| 動作教學 | 最上方是動作影片播放器；下面依序是：練什麼、器材怎麼調、3 步驟做法、常見錯誤、重量與組數（新手／有經驗切換）、器材被佔用時的替代動作、真人影片連結 |

**第二版再做**：跟著課表逐一帶練、組數勾選、組間休息倒數、訓練紀錄與進步圖、資料匯出。

## 動作影片播放器（app 的核心元件）

- 讀 `motion/<id>/timeline.json`，影片靜音自動循環播放（`muted playsinline loop`）。
- 疊在影片上：目前階段（例如「頂住不被拉歪 2 秒！」）和當下的提示文字，依影片時間同步顯示，一次只顯示一個主要提示。
- 控制：✅ 正確／❌ 錯誤切換（換片時接續同一個時間點）、角度切換（有提供才顯示）、0.5 倍慢動作、點一下暫停、拖曳逐格看。
- 影片下方用文字列出這個動作練到的肌肉（timeline.json 的 `muscles`：主要出力、輔助穩定、錯誤時的代償部位）。影片本身不做肌肉發光。
- 缺影片時顯示 poster 或預留框，不能讓頁面壞掉。

## 介面風格

參考 AI 健身 app（例如 Planfit）：深色背景、圓角卡片、底部分頁列、單一亮色重點按鈕。

- 主色：橘 `#FF8A1F`。
- 背景：`#0D0F12`，卡片 `#171A1F`，文字 `#F2F4F7`，次要文字 `#8A93A0`。
- 字體：系統中文字體（PingFang TC／Noto Sans TC），內文至少 16px，按鈕至少 44px 高，方便在健身房單手操作。
- 可「加到主畫面」：有 app 圖示、啟動畫面、全螢幕開啟（PWA manifest），看過的頁面可離線使用（service worker）。

## 技術選擇

| 項目 | 選擇 | 理由 |
|---|---|---|
| 框架 | Vite＋React＋TypeScript | 元件化，方便分工；Claude 和 agy 都熟 |
| 路由 | Hash 路由（`#/exercise/pallof-press`） | GitHub Pages 沒有伺服器端路由，重新整理不會 404 |
| 離線 | vite-plugin-pwa | 產生 manifest 和 service worker |
| 部署 | GitHub Actions 建置後發佈到 GitHub Pages | 推上 main 就自動更新 |
| 資料 | `app/src/data/*.json`，從現有 `index.html` 抽出（動作、課表、熱身、名詞解釋），**文字內容不改** | 內容已經和器材清單對過 |

## 資料夾

```
slowpitch-trainer/
  docs/                 ← 計畫與規格（本文件）
  app/                  ← 手機 app（計畫二）
    src/components/MotionPlayer/
    src/pages/Today/  src/pages/Library/  src/pages/Exercise/
    src/data/
    public/motion/<id>/ ← 動作素材（計畫一產出）
  motion-pipeline/      ← 動作素材製作（計畫一）
  legacy/index.html     ← 現有 2D 版，留作內容來源
```

## 工作拆分

> **2026-12-10 進度：** P1–P5 完成。儲存庫 https://github.com/Berton0310/slowpitch-trainer ，推到 `main` 自動部署到 https://berton0310.github.io/slowpitch-trainer/ 。還沒做的是 P6。

| # | 工作 | 需要先完成 |
|---|---|---|
| P1 | 建立 GitHub 儲存庫、Vite 專案、部署流程，先上線一個空白頁確認網址可開 | 使用者同意建立公開儲存庫 |
| P2 | 從 `index.html` 抽出資料成 JSON，並寫型別 | — |
| P3 | 設計系統：顏色、字體、卡片、按鈕、底部分頁列 | P1 |
| P4 | MotionPlayer 元件，先用一支測試影片和 motion-contract 的範例 timeline 開發 | P1 |
| P5 | 三個頁面：今天、動作庫、動作教學 | P2、P3、P4 |
| P6 | PWA：圖示、manifest、離線快取；在手機實際「加到主畫面」測試 | P5 |

P2、P3、P4 彼此獨立，可以分給不同人或 agent 同時做。
