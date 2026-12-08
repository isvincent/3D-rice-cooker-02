# 電鍋拆解實驗室

以立體拆解、蒸煮模擬與操作練習認識傳統外鍋加水式電鍋。適合國中小生活科技、自然科學課堂使用，模型與說明以大同電鍋 TAC-06-S-MO 說明書及經濟部標準檢驗局資料為參考。

**線上展示：** `https://<你的帳號>.github.io/rice-cooker-teardown-lab/`（依下方步驟啟用 GitHub Pages 後）

## 功能特色

- 🧩 **結構拆解**：7 大部件（鍋蓋、內鍋、蒸盤、外鍋、加熱器、溫控開關、外殼與底座），可展開／組裝、剖面觀察、點選特寫。
- 🌡️ **蒸煮原理**：設定外鍋水量，觀察升溫 → 沸騰蒸炊 → 鍋底升溫 → 開關跳起四階段，即時儀表顯示溫度、水量與加熱狀態。
- 🍚 **操作練習**：依序完成放米加水、外鍋量水、放入內鍋、插電按下開關、燜飯取用 5 個步驟。
- ✅ **自我檢測** 測驗與學習紀錄（以 `localStorage` 保存於本機）。
- 👩‍🍳 「問廚房指導員」提示、音效開關、課堂探究題目。

## 專案結構

```text
rice-cooker-teardown-lab/
├── css/
│   └── style.css
├── icons/
│   ├── apple-touch-icon.png
│   ├── favicon.svg
│   ├── icon-192.png
│   ├── icon-512.png
│   └── icon-maskable-512.png
├── js/
│   ├── vendor/
│   │   └── three.min.js
│   ├── app.js
│   └── pwa.js
├── .gitignore
├── .nojekyll
├── index.html
├── manifest.webmanifest
├── README.md
└── sw.js
```

| 檔案 | 說明 |
|---|---|
| `index.html` | 首頁（唯一頁面） |
| `css/style.css` | 樣式（含 RWD 響應式規則） |
| `js/app.js` | 主程式（3D 場景、模擬、教學互動） |
| `js/pwa.js` | 註冊 Service Worker |
| `sw.js` | Service Worker：離線快取策略 |
| `manifest.webmanifest` | PWA 設定（名稱、圖示、主題色） |
| `icons/` | favicon、App 圖示（192／512／maskable）與 Apple Touch Icon |
| `.nojekyll` | 讓 GitHub Pages 不經 Jekyll 處理 |
| `.gitignore` | 排除系統與編輯器暫存檔 |

## 優化內容

- 原始檔把整份 Three.js（未壓縮）直接嵌在 HTML，共約 **1.34 MB**。現在將 Three.js 拆到 `js/vendor/three.min.js`，以 esbuild **只保留實際用到的 32 個類別並壓縮**，主程式 `js/app.js` 保持可讀，總計約 **550 KB（減少約 60%）**。
- 函式庫與主程式分離：日後只修改 `app.js` 時，瀏覽器與 Service Worker 不必重新下載 Three.js。
- 使用 `<link rel="modulepreload">` 平行預載函式庫。
- 保留原本的 WebGL 失敗降級、`prefers-reduced-motion`、鍵盤焦點樣式等無障礙設計。

## 本機預覽

Service Worker 必須在 `http://localhost` 或 `https://` 下才會啟用，直接雙擊 `index.html`（`file://`）雖然可看畫面，但不會有 PWA 功能。

```bash
# 擇一即可
python -m http.server 8000
npx serve .
```

開啟 <http://localhost:8000/> 即可。

## 上傳 GitHub 並啟用 GitHub Pages

```bash
cd rice-cooker-teardown-lab
git init
git add .
git commit -m "init: 電鍋拆解實驗室"
git branch -M main
git remote add origin https://github.com/<你的帳號>/rice-cooker-teardown-lab.git
git push -u origin main
```

1. 到 GitHub 儲存庫 → **Settings → Pages**。
2. **Source** 選 `Deploy from a branch`，Branch 選 `main`、資料夾 `/ (root)`，按 **Save**。
3. 約 1 分鐘後即可在 `https://<你的帳號>.github.io/rice-cooker-teardown-lab/` 瀏覽。

> 所有路徑都是相對路徑（`./`），放在子路徑或自訂網域都能正常運作；`.nojekyll` 讓 GitHub Pages 原樣提供檔案。

## PWA（安裝與離線）

- `manifest.webmanifest`：名稱、主題色、啟動網址與 192／512／maskable 圖示，可「加到主畫面」或從瀏覽器網址列安裝成 App。
- `sw.js`：
  - 頁面採「網路優先」，離線時改用快取的 `index.html`。
  - 站內 CSS／JS／圖示安裝時預先快取，之後採 stale-while-revalidate 背景更新。
  - 本專案沒有外部資源，安裝後即可完全離線使用。
- **更新網站後**請把 `sw.js` 開頭的 `VERSION` 加一（例如 `v1.0.1`），使用者下次開啟時就會清掉舊快取並取得新版。

## RWD 響應式設計

- 原有三段斷點（> 900px 雙欄、≤ 900px 窄雙欄、≤ 690px 單欄）完整保留。
- **≤ 480px 小手機**：標題字級縮小，學習模式分頁改為可左右滑動的單列，工具列按鈕加大到 44px 點擊高度。
- **手機橫式**：3D 舞台高度依螢幕高度調整。
- 加入 `env(safe-area-inset-*)` 安全區內距，並防止 iOS 旋轉時自動放大文字。

## 瀏覽器支援

需支援 WebGL 的現代瀏覽器：Chrome／Edge 100+、Safari 15.4+（iOS／iPadOS）、Firefox 100+。

## 使用技術與授權

| 項目 | 版本 | 載入方式 | 授權 |
|---|---|---|---|
| [Three.js](https://threejs.org/) + OrbitControls | r160 | 本機 `js/vendor/three.min.js`（已 tree-shake） | MIT |

不依賴任何外部 CDN 或網路字型，完全自給自足。

## 開發備註

`js/vendor/three.min.js` 為 Three.js r160 的精簡建置；若 `app.js` 需要新的 Three.js 類別，請從 [three.js r160](https://github.com/mrdoob/three.js/releases/tag/r160) 重新建置，或改用完整的 `three.module.min.js` 並調整 `app.js` 開頭的 `import`。

---

本專案為教學用途的電鍋原理模擬，溫度、時間與水量均為簡化模型；實際操作請依手邊機型的使用說明書。
