# 安裝 Blender＋MPFB（Blender 路線的前置作業）

這是 [plan-animation.md](plan-animation.md) 第 1 階段的 A1，只能由使用者在自己的電腦上做。全部免費，大約 20–30 分鐘，主要花在下載。
裝好後跟 Claude 說一聲，Claude 會從命令列呼叫 Blender 跑腳本、算圖，不需要你操作 Blender。

這台電腦：i5-1135G7、GeForce MX350（驅動 565.90），符合需求。

## 1. 安裝 Blender

在 PowerShell 執行：

```powershell
winget install --id BlenderFoundation.Blender -e
```

目前會裝 5.3.1，裝到 `C:\Program Files\Blender Foundation\Blender 5.3\`。也可以到 blender.org 下載安裝檔，**請用預設路徑**，Claude 才找得到。MPFB 2.0.18 要求 Blender 4.2 以上，沒有寫上限。

## 2. 安裝 MPFB 外掛

MPFB 是 MakeHuman 官方的 Blender 外掛，用來產生寫實人體。

1. 開啟 Blender，關掉歡迎畫面。
2. 上方選單 **Edit → Preferences**。
3. 左邊點 **Get Extensions**。第一次用會要你允許連網（Allow Online Access），按允許。
4. 搜尋框輸入 `MPFB`，在 **MPFB** 那一列按 **Install**。

## 3. 下載並載入人體素材包

MPFB 本身不含皮膚、眼睛等素材，要另外載入「MakeHuman system assets」。

1. 下載 `makehuman_system_assets_cc0.zip`（約 267 MB，CC0 授權），兩個網址是同一個檔案，一個不行就換另一個：
   - https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip
   - https://files2.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip

   存到「下載」資料夾就好，**不用解壓縮**。
2. 回到 Blender，滑鼠移到中間 3D 畫面，按 **N** 打開右側面板，點 **MPFB** 分頁。
3. 展開 **Apply assets → Library settings**，按 **Load pack from zip file**，選剛下載的 zip。
4. 跑完後**關掉 Blender 再重開**。

> MakeHuman 社群在 2026 年 10 月關閉了論壇，但官方說素材包和網站會繼續提供。11 月底因為被 AI 爬蟲灌爆，有封鎖部分 IP。如果兩個網址都下載不了，跟 Claude 說。

## 4. 確認裝好了

1. 重開 Blender，按 **N** → **MPFB** 分頁。
2. **New human → From scratch → Create human**，畫面中間應該出現一個人體。
3. **Apply assets → Skin library**，隨便點一個皮膚按 **Load**，人體應該換成有膚色的樣子。

這三步都成功就完成了，不用存檔，直接關掉 Blender，然後跟 Claude 說「Blender 裝好了」。

## 出問題時

| 狀況 | 做法 |
|---|---|
| Get Extensions 找不到 MPFB | 先確認有允許連網。還是找不到，可能是新版 Blender 還沒被 MPFB 支援：在 PowerShell 跑 `winget search Blender`，改裝名稱有 LTS 的版本 |
| 載入 zip 後 Skin library 是空的 | 確認有重開 Blender；還是空的就重新載入一次 zip |
| 下載網址打不開 | 換另一個網址；都不行就跟 Claude 說 |

參考：[MPFB 官方入門說明](https://static.makehumancommunity.org/mpfb/docs/getting_started.html)、[素材包頁面](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html)
