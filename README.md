# LINE Bot 一鍵自動設定 ✦ 評語魔法師

一鍵自動建立完整的 LINE Bot 評語生成系統，包含：
- ✅ 自動建立 Google 試算表
- ✅ 自動建立 Google Drive 資料夾
- ✅ 自動部署 Google Apps Script
- ✅ 自動設定 LINE Webhook
- ✅ 自動建立 LINE Rich Menu

## 🚀 部署到 Render

### 步驟 1：準備 Google Cloud Console

1. 前往 [Google Cloud Console](https://console.cloud.google.com/)
2. 建立新專案或選擇現有專案
3. 啟用以下 API：
   - Google Sheets API
   - Google Drive API
   - Apps Script API
4. 建立 OAuth 2.0 憑證：
   - 前往「API 和服務」→「憑證」
   - 點選「建立憑證」→「OAuth 用戶端 ID」
   - 應用程式類型選「網頁應用程式」
   - 授權重新導向 URI 填入：`https://your-app.onrender.com/auth/google/callback`
   - 記下 Client ID 和 Client Secret

5. 設定 OAuth 同意畫面：
   - 前往「OAuth 同意畫面」
   - 新增範圍：
     - `https://www.googleapis.com/auth/spreadsheets`
     - `https://www.googleapis.com/auth/drive.file`
     - `https://www.googleapis.com/auth/script.projects`
     - `https://www.googleapis.com/auth/script.deployments`

### 步驟 2：部署到 Render

1. Fork 此專案到你的 GitHub
2. 前往 [Render Dashboard](https://dashboard.render.com/)
3. 點選「New +」→「Web Service」
4. 連結你的 GitHub 專案
5. 設定：
   - **Name**: `linebot-auto-setup`（或你喜歡的名稱）
   - **Region**: Singapore (最近的亞洲節點)
   - **Branch**: main
   - **Runtime**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`

6. 新增環境變數（Environment Variables）：
   ```
   NODE_ENV=production
   SESSION_SECRET=一個隨機的安全字串
   GOOGLE_CLIENT_ID=你的 Google Client ID
   GOOGLE_CLIENT_SECRET=你的 Google Client Secret
   GOOGLE_REDIRECT_URI=https://你的app名稱.onrender.com/auth/google/callback
   ```

7. 點選「Create Web Service」

### 步驟 3：更新 Google OAuth 設定

部署完成後，回到 Google Cloud Console：
1. 編輯 OAuth 2.0 憑證
2. 將「授權重新導向 URI」更新為實際的 Render 網址

## 📱 使用方式

1. 開啟部署好的網站
2. 點選「連結 Google」授權
3. 輸入 LINE Bot 的 Channel Access Token
4. 選擇 AI 服務並輸入 API 金鑰
5. 點選「一鍵建立」
6. 完成！開始使用你的 LINE Bot

## 🔧 本地開發

```bash
# 安裝依賴
npm install

# 複製環境變數
cp .env.example .env

# 編輯 .env 填入你的設定

# 啟動開發伺服器
npm run dev
```

## 📁 專案結構

```
linebot-auto-setup/
├── server.js           # Express 主伺服器
├── package.json
├── .env.example
├── config/
│   └── index.js        # 設定與 Apps Script 模板
├── services/
│   ├── google.js       # Google API 服務
│   └── line.js         # LINE API 服務
├── routes/
│   ├── auth.js         # OAuth 路由
│   └── api.js          # API 路由
├── views/
│   └── index.ejs       # 前端頁面
└── public/
    ├── style.css       # 樣式
    └── app.js          # 前端 JavaScript
```

## ⚠️ 注意事項

1. **Google Apps Script API 限制**：
   - 需要在 Google Cloud Console 啟用 Apps Script API
   - 第一次使用需要授權較多權限

2. **LINE Webhook 設定**：
   - 如果自動設定失敗，可以手動在 LINE Developers Console 設定
   - Webhook URL 格式：`https://script.google.com/macros/s/xxx/exec`

3. **Rich Menu 背景圖片**：
   - 系統只建立選單結構，不含背景圖片
   - 請在 LINE Official Account Manager 上傳設計好的背景圖

## 📝 授權

MIT License

---

Made with ❤️ for Educators
