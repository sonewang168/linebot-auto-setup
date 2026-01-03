const express = require('express');
const router = express.Router();
const GoogleService = require('../services/google');
const LineService = require('../services/line');
const config = require('../config');

// 驗證 LINE Token
router.post('/line/verify', async (req, res) => {
  const { token } = req.body;
  
  if (!token) {
    return res.status(400).json({ success: false, error: '請提供 Channel Access Token' });
  }
  
  try {
    const lineService = new LineService(token);
    const result = await lineService.verifyToken();
    
    if (result.valid) {
      req.session.lineToken = token;
      req.session.lineBotInfo = result.botInfo;
      res.json({ success: true, botInfo: result.botInfo });
    } else {
      res.json({ success: false, error: result.error });
    }
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 清除 LINE Token
router.post('/line/logout', (req, res) => {
  delete req.session.lineToken;
  delete req.session.lineBotInfo;
  res.json({ success: true });
});

// 一鍵自動設定
router.post('/setup', async (req, res) => {
  // 檢查 Google 連線
  if (!req.session.googleTokens) {
    return res.status(401).json({ success: false, error: '請先連結 Google 帳號' });
  }
  
  // 檢查 LINE Token
  if (!req.session.lineToken) {
    return res.status(401).json({ success: false, error: '請先設定 LINE Bot Token' });
  }
  
  const {
    aiProvider,
    aiModel,
    apiKey,
    botName,
    keywords,
    feedbackLength,
    feedbackTone,
    feedbackBlocks,
    welcomeMessage,
    richMenuStyle,
    richMenuButtons
  } = req.body;
  
  // 驗證必填欄位
  if (!aiProvider || !aiModel || !apiKey) {
    return res.status(400).json({ success: false, error: '請填寫 AI 服務設定' });
  }
  
  try {
    const results = {
      steps: [],
      success: false
    };
    
    // 1. Google 自動設定（試算表、資料夾、Apps Script）
    const googleService = new GoogleService(req.session.googleTokens);
    
    const botConfig = {
      aiProvider,
      aiModel,
      apiKey,
      lineToken: req.session.lineToken,
      botName: botName || 'AI 學習助手',
      keywords: keywords ? keywords.split(',').map(k => k.trim()) : ['幫我評語', '給我建議'],
      feedbackLength: feedbackLength || '100-200',
      feedbackTone: feedbackTone || '溫暖親切',
      feedbackBlocks: feedbackBlocks || '- 整體評價\n- 亮點之處\n- 改進建議',
      welcomeMessage: welcomeMessage || '歡迎使用 AI 學習助手！輸入「幫我評語」後上傳檔案即可獲得回饋 ✨'
    };
    
    results.steps.push({ step: 'google_setup', status: 'running' });
    
    const googleResults = await googleService.autoSetup(botConfig);
    
    if (!googleResults.success) {
      results.steps[results.steps.length - 1].status = 'failed';
      results.steps[results.steps.length - 1].error = googleResults.error;
      return res.json(results);
    }
    
    results.steps[results.steps.length - 1].status = 'completed';
    results.steps[results.steps.length - 1].data = googleResults;
    results.spreadsheet = googleResults.spreadsheet;
    results.driveFolder = googleResults.driveFolder;
    results.script = googleResults.script;
    results.webhookUrl = googleResults.webhookUrl;
    
    // 2. 設定 LINE Webhook
    results.steps.push({ step: 'line_webhook', status: 'running' });
    
    const lineService = new LineService(req.session.lineToken);
    const webhookResult = await lineService.setWebhook(googleResults.webhookUrl);
    
    if (!webhookResult.success) {
      results.steps[results.steps.length - 1].status = 'failed';
      results.steps[results.steps.length - 1].error = webhookResult.error;
      results.steps[results.steps.length - 1].note = '請手動在 LINE Developers Console 設定 Webhook URL';
      // 不直接返回失敗，繼續其他步驟
    } else {
      results.steps[results.steps.length - 1].status = 'completed';
    }
    
    // 3. 設定 Rich Menu（如果啟用）
    if (richMenuStyle) {
      results.steps.push({ step: 'rich_menu', status: 'running' });
      
      const richMenuResult = await lineService.setupRichMenu(richMenuStyle, richMenuButtons);
      
      if (!richMenuResult.success) {
        results.steps[results.steps.length - 1].status = 'failed';
        results.steps[results.steps.length - 1].error = richMenuResult.error;
      } else {
        results.steps[results.steps.length - 1].status = 'completed';
        results.steps[results.steps.length - 1].data = richMenuResult;
        results.richMenu = richMenuResult;
      }
    }
    
    // 4. 測試 Webhook
    results.steps.push({ step: 'webhook_test', status: 'running' });
    
    // 等待一下讓 Apps Script 部署完成
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    const testResult = await lineService.testWebhook();
    results.steps[results.steps.length - 1].status = testResult.success ? 'completed' : 'warning';
    results.steps[results.steps.length - 1].data = testResult;
    
    // 完成
    results.success = true;
    results.message = 'LINE Bot 設定完成！';
    
    // 儲存設定結果到 session
    req.session.setupResults = results;
    
    res.json(results);
    
  } catch (err) {
    console.error('Setup Error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// 取得設定結果
router.get('/setup/results', (req, res) => {
  res.json(req.session.setupResults || null);
});

// 手動設定 Webhook
router.post('/line/webhook', async (req, res) => {
  if (!req.session.lineToken) {
    return res.status(401).json({ success: false, error: '請先設定 LINE Token' });
  }
  
  const { webhookUrl } = req.body;
  
  if (!webhookUrl) {
    return res.status(400).json({ success: false, error: '請提供 Webhook URL' });
  }
  
  try {
    const lineService = new LineService(req.session.lineToken);
    const result = await lineService.setWebhook(webhookUrl);
    res.json(result);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 測試 Webhook
router.post('/line/webhook/test', async (req, res) => {
  if (!req.session.lineToken) {
    return res.status(401).json({ success: false, error: '請先設定 LINE Token' });
  }
  
  try {
    const lineService = new LineService(req.session.lineToken);
    const result = await lineService.testWebhook();
    res.json(result);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 取得 Rich Menu 列表
router.get('/line/richmenus', async (req, res) => {
  if (!req.session.lineToken) {
    return res.status(401).json({ success: false, error: '請先設定 LINE Token' });
  }
  
  try {
    const lineService = new LineService(req.session.lineToken);
    const result = await lineService.listRichMenus();
    res.json(result);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 設定 Rich Menu
router.post('/line/richmenu', async (req, res) => {
  if (!req.session.lineToken) {
    return res.status(401).json({ success: false, error: '請先設定 LINE Token' });
  }
  
  const { style, buttons } = req.body;
  
  try {
    const lineService = new LineService(req.session.lineToken);
    const result = await lineService.setupRichMenu(style || '4', buttons);
    res.json(result);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
