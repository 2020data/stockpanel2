# QuantBoard — 模組化股票量化分析面板 (GitHub Pages 零建置版)

## 專案特色
1. **零建置純靜態部署**：使用瀏覽器原生 ES Modules 與 `<script type="importmap">`，直接推送至 GitHub Pages 即可運作。
2. **雙軌資料更新**：
   - 自動排程：透過 `.github/workflows/update-stock-data.yml` 每日盤後自動執行 `yfinance` 抓取最新股價寫入 `data/`。
   - 手動匯入：支援網頁端直接上傳本地 `.csv` 檔（含 `Date, Close` 欄位即可）。
3. **獨立可抽換分析面板**：內建四大標準模型（雙均線策略、布林通道、波動率與 VaR/MDD、蒙地卡羅 GBM 模擬），每個面板皆可隨時在下拉選單抽換模型或新增/移除。
4. **集中式參數模組 (`ParamHub`)**：自動讀取所有啟用面板的 `paramSchema`，於左側集中渲染控制項，修改參數僅重繪對應面板。
5. **多格式純前端報表匯出**：勾選欲納入的面板後，可一鍵匯出 **PDF**、**PowerPoint (.pptx)** 或 **Word (.docx)**。

## 本地測試方式
由於瀏覽器 ES Modules 與 `fetch()` 需透過 HTTP 協定執行，請在專案根目錄啟動任意靜態伺服器：
```bash
python -m http.server 8000
```
接著開啟瀏覽器前往 `http://localhost:8000`。

## 部署至 GitHub Pages
1. 建立新的 GitHub Repository 並推送本專案所有檔案。
2. 前往 Repository **Settings → Pages → Build and deployment**，選擇 `Deploy from a branch` (`main` / `root`)。
3. 前往 **Settings → Actions → General → Workflow permissions**，勾選 `Read and write permissions`，以允許 GitHub Actions 每日自動更新 `data/` 目錄。

## 如何新增自訂分析模型
1. 在 `modules/models/` 新增檔案（例如 `rsiModel.js`），實作 `id`, `name`, `paramSchema`, `compute()`, `render()`, `getExportPayload()` 六個欄位。
2. 於 `core/registry.js` 的 `ModelRegistry` 中註冊該模型，系統即自動將其納入面板下拉選單、集中參數中心與報表匯出流程。
