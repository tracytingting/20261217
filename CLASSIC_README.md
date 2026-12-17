# 午夜病棟 Midnight Ward — Cinema Edition

完整靜態網站專案。以原始五關 `20261210.zip` 為基礎保留三平台、橋梁、NPC、碰撞、玩偶收集、記憶符號、密碼、電力及原始攝影機操作，並參照 GitHub `tracytingting/20261210_2` 公開版本的六道醫院知識題及 MP 呼叫方式整合。這不是目前 GitHub 版本的逐行補丁。

## 發布至 GitHub Pages

1. 建議先保留目前可運作的版本，或建立新的公開 repository（例如 `midnight-ward-cinema`）試玩。
2. 解壓縮 ZIP，把 `index.html`、`scene.js`、`sketch.js`、`style.css`、`cinema.js`、`jsconfig.json` 及 `libraries` 資料夾放在 repository 根目錄。若更新原本 repository，五個程式檔須一起更新；其中 `cinema.js` 是新增檔案。不要把 ZIP 本身當作網站入口。
3. Settings → Pages → Deploy from a branch → main → / (root) → Save。
4. 等待 Actions 的 Pages deployment 成功後，開啟網站。原 repository 的預期網址為 https://tracytingting.github.io/20261210_2/ 。若使用新 repository，網址會不同。
5. 不需要 `npm install`、`npm start`、`server.js`、自建 Socket.IO 或本地 `mp.js`。Three.js 由 CDN 載入，p5.js 隨專案附上。多人遊戲需老師的遠端 `mp.js` 及伺服器；單人試玩不需要老師伺服器，但仍需要網路載入 Three.js。

本機可在 VS Code 使用 Live Server，或在專案資料夾的終端執行 `python -m http.server 8000`（須已安裝 Python），再開啟 http://localhost:8000/ 。不建議直接雙擊 HTML，因為 ES module 可能受到 file:// 限制。

## 操作

- WASD / 方向鍵移動，Shift 跑步，E 互動，F 手電筒。
- C 切換電影視角，R 恢復原始 45° 視角，V 全景，1–3 查看各平台。
- 滑鼠拖曳旋轉，滾輪縮放；觸控裝置有方向鍵、互動與手電筒按鈕。
- 開始前及遊戲中可獨立設定震動（關閉／電影／強烈）、突襲鬼影與音效。若容易暈動，建議全部關閉。若 Shader 後製出現黑畫面或卡頓，可使用「後製」按鈕切換至直接 3D 渲染。
- 五關模式靠近目標自動開題，也可按 E；第三關必須收集三隻玩偶。電力耗盡可以恢復電力並重試本關。六關醫院知識模式按 E 開題，答錯可重試。
- 正確答案會解除封印，開啟橋梁及下一關。最後播放 3D 黎明結局。

## 多人連線

`index.html` 直接載入 `https://cfchen58.synology.me:3443/mp.js`，`sketch.js` 中 `SERVER_URL` 不變。使用公開舊版中的 `MP.connect(url,name,role)`、`MP.on('players',...)`、`MP.move(x,z,facing)`、`MP.chat(message)`、`MP.progress(correct,first)`、`MP.onMessage(...)`，保留 `MP.send(type,data)` 封裝但未擅自新增未知事件。多人進度必須經 MP.progress 成功回傳（或原 API 的無回傳值）後才前進；失敗時提供重送。排行榜、聊天室及教師 reset 訊息沿用舊版格式。

老師的伺服器可能以六題為固定通關條件；五關模式送出實際 0–5 題進度，六關模式送出 0–6 題，未擅自將五題換算成六題。因此課堂統一排名建議全班選六關醫院知識模式，或由老師確認伺服器支援五關。各玩家的解謎、特效與道具進度是個人狀態，不代表全班共用一份關卡進度。

## 測試與限制

- Node.js 語法檢查通過（scene.js、cinema.js、sketch.js）。
- Chromium DOM + 模擬 Three.js / MP 測試：五關流程（包含錯題重試、玩偶收集、記憶符號、密碼、結局）、六關流程、MP 進度拒絕後重送均通過。另以碰撞格點搜尋確認橋梁解鎖後所有目標可達。
- 測試環境無法連到外部 CDN，且無可用 WebGL context，因此未完成真實 3D 畫面、Shader GPU、音效或老師伺服器雙人連線的端到端驗證。實際發布前請用 Chrome/Edge 測試兩個玩家及所有關卡。
- 鬼影與醫院細節由 Three.js 幾何、程序貼圖及光影構成，非真人模型或 AI 影片；畫面不會完全等同電影劇照。未使用使用者提供的劇照或影片作為遊戲素材。
