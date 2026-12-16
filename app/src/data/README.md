# app/src/data

內容資料，從舊版單檔 `index.html`（`<script>` 內的 JS 物件與頁面 HTML）用腳本直接解析抽出。
**文字一字不改**（標點、全形符號、emoji 照舊）。型別見 [types.ts](types.ts)。

## 檔案與來源

| 檔案 | 筆數 | 來源（index.html） |
|---|---|---|
| `exercises.json` | 12 | `EXERCISES`（約 1135 行起）＋ `VISUAL_EXTRAS` 的文字欄位（約 1516 行起） |
| `categories.json` | 3 | `CATEGORY_TABS`（約 1513 行）的 id；label 取自 `EXERCISES[].categoryLabel`（已確認與頁面上的分類頁籤文字一致） |
| `warmup.json` | 5 | `WARMUP`（約 1552 行） |
| `schedule.json` | 2 天（Day A 5 項、Day B 6 項） | `SCHEDULE_DATA`（約 1560 行） |
| `glossary.json` | 5 | HTML `<dl class="glossary">`（約 1106 行，「課表用語與加重規則」） |
| `site.json` | 11 個鍵 | 散在 HTML／render 函式裡的頁面文字，見下 |

### exercises.json 的欄位

`id, name, en, category, categoryLabel, equipment, effect, setup, steps, errorTitle, errorDetail, rx{rm,setsReps,rest,tempo}, weights{beginner,intermediate}, alt, video` 原樣照搬。另加兩個來自 `VISUAL_EXTRAS` 的文字欄位：

- `pathLabel`：虛線路徑的說明文字（原本沒有的動作就沒有這個欄位）。
- `setupTags`：只留每個 tag 的 `text`，變成字串陣列（`VISUAL_EXTRAS` 裡 `setupTags` 的順序不變；原本沒有的動作為空陣列）。

`video` 是 YouTube 搜尋關鍵字，舊版連結為 `https://www.youtube.com/results?search_query=` ＋ `encodeURIComponent(video)`（`video` 為空則用 `name + ' 教學'`；12 筆都有值）。

### schedule.json 的欄位

`id, badge, title, subtitle, duration, items[{exId, order, note}]`。`exId` 對應 `exercises.json` 的 `id`。

### site.json 內容

`title`（頁面 `<h1>`）、`equipPill`（館內器材摘要）、`tabLabels`（全部動作／分類／一週 2 練課表）、`sectionLabels`（教學卡各區塊標題）、`rxLabels`（重量怎麼選／組數 × 次數…）、`levelLabels`（健身新手／有重訓經驗）、`videoLinkLabel`、`videoNote`、`warmupBadge`、`glossaryBadge`、`scheduleNotes`（課表頁底「排程與場館提醒」等三段；原 HTML 的 `<strong>` 以 `{ "text": "…", "bold": true }` 分段表示，HTML 換行縮排的空白已依瀏覽器規則合併）。

## 刻意沒抽的欄位

| 舊欄位 | 位置 | 原因 |
|---|---|---|
| `cycleMs` | `EXERCISES[]` | 舊 2D 動畫的循環時間 |
| `camera` | `EXERCISES[]` | **拿不定，待決定。** 值是「側面視角」「正面視角」「正面視角＋俯視小圖」「前臂特寫視角」，舊版顯示在動作清單和影片角標。新版視角應由 `motion-contract.md` 的影片／角度切換決定，且「俯視小圖」是舊 2D 畫面專屬；若新版想沿用文字，可再補抽 |
| `keyframes` | `VISUAL_EXTRAS[id]` | 舊動畫的起點／終點影子時間點 |
| `setupTags[].at / dx / dy` | `VISUAL_EXTRAS[id]` | 舊 canvas 的標籤錨點與座標偏移（`text` 已抽） |
| `badgeClass` | `SCHEDULE_DATA[]` | 舊 CSS class（`day-a`／`day-b`），不是內容 |
| `EXERCISES.forEach(Object.assign…)` 合併 | 約 1549 行 | 只是把 `VISUAL_EXTRAS` 併進動作物件，已改為在抽取時直接合併 |
| render 函式、`COLORS`、`FLOOR_Y`、`state`、`STORAGE_KEY` 等 | 約 1597 行起 | 舊動畫／狀態管理程式碼 |

## 沒抽的頁面文字

- `.brand-sub`（頁首說明「不用藥球。每個動作都有動畫……右下角有『從頭頂往下看』的小圖……」）：內容講的是舊 2D 動畫，新版不適用。
- 動畫控制 UI 文字（暫停／慢動作／影子／逐格檢視／正確·錯誤切換按鈕、`phaseLabel`、`cueBar` 等）：屬舊播放器介面，新版 MotionPlayer 另行設計。
- 清單上的 `顯示 N 個動作`、`#coachCatTag` 預設文字「打擊爆發」：只是被 JS 覆寫前的佔位／計數。
- 動畫階段與提示文字（`phaseText` 等，寫在各動作的 render 函式裡）：屬動畫內容，新版應來自 `timeline.json`。

## 需要接手者注意

1. `site.json` 有兩段內容仍提到舊動畫，**依規則沒改**，新版上線前要由人決定怎麼改寫：
   - `sectionLabels.error`：「⚠️ 常見錯誤（按動畫下方「❌ 常見錯誤」可看錯誤動作）」
   - `videoNote`：「動畫是簡化的示意圖……」
2. 分類名稱與 `docs/plan-app.md` 不同：舊版是「打擊力量／長傳力量／核心・護肩」，計畫書寫「打擊力量／傳球與擺臂／核心與護肩」。這裡照舊版（已和使用者對過）；是否改名請使用者決定。
3. 舊版部分文字曾用 `innerHTML` 渲染（`errorTitle`／`errorDetail`／`steps`）；已檢查這些字串都不含 HTML 標籤，可直接當純文字顯示。

## run-plan.json（大湖半馬準備課表）

半馬分頁（`/run`）的內容，不是從舊版抽出來的，直接改這個檔就好。型別是 `types.ts` 的 `RunPlan`。

- `sessions`：一天的課（輕鬆跑、節奏跑、坡道跑、長跑、重訓、測試、休息、比賽、恢復；輕鬆跑可附加速跑），用鍵名被週次引用。重訓的 `programId` 對到 `schedule.json` 的課表 id，「去看課表」會帶 `?day=` 到今天頁選好那套。
- `weeks`：從 `planStart`（第 1 週週一）起每週一筆，`days` 依序是週一到週日的 session 鍵。`longKm` 是週次清單右邊的長跑公里數，沒有長跑的週用 `longNote`。
- `phases`：階段條的分段，週數加起來要等於 `weeks` 的筆數。
- 最後一週之後到 `hideFrom` 前，每天顯示 `afterRace`；`hideFrom` 當天起分頁列不再出現「半馬」。
- 做完的勾存在 localStorage 的 `slowpitch.run.done`，只在那支手機。
- 3 公里測試之後要調強度，只改這個檔的數字和文字。
