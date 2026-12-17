# 午夜病棟 Midnight Ward 3.0 — 生存劇情版

此專案將上一版 Cinema Edition 原始檔案完整保留，原入口改名 `classic.html`。新版 `index.html` 是獨立的五關生存劇情，使用同版本 Three.js 與原版設計思路，但不是逐行改寫原三平台地圖。原本五關、六關課堂模式、老師 MP、聊天室與排行榜仍可從主選單進入原版。

## 1. GitHub Pages（單人新版、原版多人）

1. 解壓縮 ZIP，將 `index.html`、`survival.css`、`survival.mjs`、`hospital3d.mjs`、`missions.mjs`、`classic.html`、`scene.js`、`sketch.js`、`cinema.js`、`style.css`、`jsconfig.json`、`libraries/` 上傳到同一 repository 根目錄。不要只上傳 index.html 或 ZIP。README 可一併上傳。`coop_server.py`、`requirements.txt` 與 `tests/` 不必放到 GitHub Pages。
2. 建議新建 repository 測試，保留現有 `20261210_2`。Settings → Pages → Deploy from a branch → main → / (root) → Save。
3. 等待部署完成後打開 Pages 網址。新版需網路載入 Three.js 0.160.0 CDN；原版還需老師的 mp.js 及伺服器。不要雙擊 index.html，應使用 HTTP(S) 網站。
4. 本機可使用 VS Code Live Server，或在解壓縮資料夾的終端執行 `python -m http.server 8000`，開啟 http://localhost:8000/。

## 2. 遊戲操作與五關

WASD/方向鍵移動，Shift 奔跑，Ctrl 蹲下，E 互動，F 手電筒，Tab 背包，M 地圖，H 提示，Esc 暫停，V 切換第一/第三人稱，滑鼠拖曳旋轉，滾輪切換第三人稱並縮放。觸控裝置提供移動、跑、蹲、互動與燈光按鈕。主選單設定可調整音量、震動、突發驚嚇及減少動態。

每關先讀病歷、取得設備，再完成任務；秘密病歷可選擇收集。中央走廊的封鎖門隨關卡解除。第一關走到正確設備前按 E 確認；第二關拖曳或點選器官與位置，旋轉示意圖；第三關心電圖/設備；第四關 CT 示意圖與虛構病例；第五關依前四份病歷的密碼片段解鎖，返回起點 EXIT 按 E 逃生。單人暫停或查看文件時暫停模擬，多人仍繼續計時。存檔使用 localStorage，僅單人模式；每 8 秒及解鎖/收集時儲存。資料不跨瀏覽器或裝置。醫學資料是教育示意，非臨床診療指引。

## 3. 新版合作房間（可選，需獨立伺服器）

原版老師伺服器與 `mp.js` 未修改，從主選單的「多人連線 → 原版・老師伺服器」進入。新版合作房間使用另一個 WebSocket 協定，不能直接填老師的 URL。

在可安裝 Python 的電腦/伺服器，進入專案目錄：

```sh
python -m pip install -r requirements.txt
python coop_server.py
```

本機測試時兩個瀏覽器視窗開啟 HTTP 網頁，填 `ws://localhost:8765`；同一區域網路可用伺服器電腦的區網 IP（防火牆需允許）。一人留空房間代碼建立房間，另一人輸入代碼，全員準備後房主開始。共同難度、病歷、設備、解鎖關卡；玩家位置與 HP 同步，隊友倒下時靠近按 E 救援，背包可分享 25% 電池，結算顯示隊友成績。玩家各自模擬鬼怪，並非同一個伺服器權威鬼怪；醫學正確率是各自實際提交的任務，不是全隊共用。

GitHub Pages 為 HTTPS，公開合作必須另外部署支援 TLS 的 `wss://` 伺服器（例如反向代理 TLS 終結），填入實際 WSS 網址。此 ZIP 沒有部署任何伺服器。範例伺服器為課堂原型，房間在記憶體，沒有帳號驗證、斷線重連、持久化、作弊防護或完整流量限制。公開使用前應加上認證、限制 Origin（環境變數 WARD_ORIGINS，逗號分隔）、限流與 TLS。老師既有 MP 不能假設支援新版房間協定。

## 4. 測試與尚未完成

- `node tests/progression.mjs`：四種難度 × 五關、錯題重試、結局判定、地圖碰撞可達性與封鎖門測試通過。
- Chromium DOM 模擬渲染測試：主選單、玩家設定、訓練、跳過開場、五個互動任務及結算通過。非真實 WebGL 測試。
- Python 真實本機雙 WebSocket 客戶端測試：房間、準備、共同五關、分頭收集、救援、電池分享及雙人結算通過。未驗證公開 WSS 部署、兩台真實瀏覽器的 3D 同步或老師伺服器。
- CDN 在製作環境不可連線，未完成實際 Three.js WebGL 畫面、GPU 效能及聲音驗證。需要在使用者電腦實際遊玩測試。
- 場景、人物、器材為程序生成模型與貼圖，未使用真人模型；無完整寫實 PBR 材質包、真人廣播、錄音帶音檔或真實 CT/ECG 影像。開場廣播以字幕與合成音效呈現；醫學圖為 SVG 教學示意。器官拖曳在 2D 解剖介面，非完整 3D 器官物理；部分道具以互動提示及消失模擬開抽屜/開門，未做完整家具碰撞、監視器播放、獨立隱藏房間或真實地下樓層。最終區為太平間/實驗室主題房間。
- 五關題庫每種難度固定一組，鬼怪巡邏與恐怖效果具隨機性，尚非大量隨機醫學題庫。新版以攝影機、霧、粒子、動態燈光、合成聲音與 3D 鬼影營造恐怖，原版保留 Shader 後製；新版尚未加入完整 Shader 殘影與真人電影資產。
