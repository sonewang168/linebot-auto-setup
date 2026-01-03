module.exports = {
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    redirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/auth/google/callback',
    scopes: [
      'https://www.googleapis.com/auth/userinfo.email',
      'https://www.googleapis.com/auth/userinfo.profile',
      'https://www.googleapis.com/auth/spreadsheets',
      'https://www.googleapis.com/auth/drive.file',
      'https://www.googleapis.com/auth/script.projects',
      'https://www.googleapis.com/auth/script.deployments'
    ]
  },
  line: {
    channelId: process.env.LINE_LOGIN_CHANNEL_ID,
    channelSecret: process.env.LINE_LOGIN_CHANNEL_SECRET,
    redirectUri: process.env.LINE_REDIRECT_URI || 'http://localhost:3000/auth/line/callback'
  }
};

// Google Apps Script 範本
module.exports.generateAppsScript = (config) => {
  return `// ✦ LINE Bot 評語魔法師 - 自動生成
// Generated: ${new Date().toISOString()}

const CONFIG = {
  AI_PROVIDER: '${config.aiProvider}',
  AI_MODEL: '${config.aiModel}',
  API_KEY: '${config.apiKey}',
  LINE_TOKEN: '${config.lineToken}',
  LINE_SECRET: '${config.lineSecret || ''}',
  BOT_NAME: '${config.botName || 'AI 學習助手'}',
  KEYWORDS: ${JSON.stringify(config.keywords || ['幫我評語', '給我建議'])},
  SHEET_ID: '${config.sheetId}',
  DRIVE_FOLDER_ID: '${config.driveFolderId}',
  FEEDBACK_LENGTH: '${config.feedbackLength || '100-200'}字',
  FEEDBACK_TONE: '${config.feedbackTone || '溫暖親切'}',
  FEEDBACK_BLOCKS: \`${config.feedbackBlocks || '- 整體評價\\n- 亮點之處\\n- 改進建議'}\`,
  WELCOME_MESSAGE: \`${config.welcomeMessage || '歡迎使用 AI 學習助手！輸入「幫我評語」後上傳檔案即可獲得回饋 ✨'}\`
};

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    for (const event of data.events) {
      handleEvent(event);
    }
    return ContentService.createTextOutput(JSON.stringify({ status: 'ok' }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    console.error('doPost Error:', error);
    return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: error.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function handleEvent(event) {
  const replyToken = event.replyToken;
  const userId = event.source.userId;

  if (event.type === 'follow') {
    replyMessage(replyToken, CONFIG.WELCOME_MESSAGE);
    return;
  }

  if (event.type === 'message') {
    const message = event.message;

    if (message.type === 'text') {
      const text = message.text.trim();
      if (CONFIG.KEYWORDS.some(k => text.includes(k))) {
        replyMessage(replyToken, '請上傳您的檔案（PDF 或圖片），我來幫您分析！📄');
        return;
      }
      if (text.includes('使用說明') || text.includes('help')) {
        replyMessage(replyToken, CONFIG.WELCOME_MESSAGE);
        return;
      }
    }

    if (message.type === 'file' || message.type === 'image') {
      processFile(replyToken, userId, message);
    }
  }
}

function processFile(replyToken, userId, message) {
  try {
    const fileContent = getLineFileContent(message.id);
    const fileName = message.fileName || 'image_' + Date.now() + '.jpg';

    // Save file to Drive
    const file = saveFileToDrive(fileContent, fileName, message.type);
    
    // Extract text
    let textContent = extractText(file);
    
    if (!textContent || textContent.trim().length < 10) {
      replyMessage(replyToken, '無法從檔案中提取足夠的文字內容，請確保檔案清晰可讀。');
      return;
    }

    replyMessage(replyToken, '收到您的檔案！正在分析中，請稍候... ✨');

    // Generate feedback
    const feedback = generateAIFeedback(textContent);
    
    // Send feedback
    pushMessage(userId, feedback);
    
    // Log to sheet
    logToSheet(userId, fileName, feedback, file.getUrl());

  } catch (error) {
    console.error('processFile Error:', error);
    replyMessage(replyToken, '處理過程中發生錯誤，請稍後再試。');
  }
}

function getLineFileContent(messageId) {
  const url = 'https://api-data.line.me/v2/bot/message/' + messageId + '/content';
  const response = UrlFetchApp.fetch(url, {
    headers: { 'Authorization': 'Bearer ' + CONFIG.LINE_TOKEN }
  });
  return response.getContent();
}

function saveFileToDrive(content, fileName, type) {
  const folder = DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID);
  const mimeType = type === 'image' ? 'image/jpeg' : 'application/pdf';
  const blob = Utilities.newBlob(content, mimeType, fileName);
  return folder.createFile(blob);
}

function extractText(file) {
  try {
    const docFile = Drive.Files.insert(
      { title: file.getName() + '_ocr', mimeType: 'application/vnd.google-apps.document' },
      file.getBlob(),
      { ocr: true, ocrLanguage: 'zh-TW' }
    );
    const text = DocumentApp.openById(docFile.id).getBody().getText();
    DriveApp.getFileById(docFile.id).setTrashed(true);
    return text;
  } catch (e) {
    console.error('extractText Error:', e);
    return '';
  }
}

${generateAIFunction(config.aiProvider)}

function buildPrompt(content) {
  return \`你是「\${CONFIG.BOT_NAME}」，一位專業且溫暖的教育工作者。
請根據學生提交的內容提供個人化回饋。

【回饋要求】
- 長度：\${CONFIG.FEEDBACK_LENGTH}
- 語氣：\${CONFIG.FEEDBACK_TONE}

【回饋結構】
\${CONFIG.FEEDBACK_BLOCKS}

【學生內容】
\${content}

請直接給出回饋，不需要其他說明。\`;
}

function replyMessage(replyToken, text) {
  UrlFetchApp.fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'post',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + CONFIG.LINE_TOKEN
    },
    payload: JSON.stringify({
      replyToken: replyToken,
      messages: [{ type: 'text', text: text }]
    })
  });
}

function pushMessage(userId, text) {
  UrlFetchApp.fetch('https://api.line.me/v2/bot/message/push', {
    method: 'post',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + CONFIG.LINE_TOKEN
    },
    payload: JSON.stringify({
      to: userId,
      messages: [{ type: 'text', text: text }]
    })
  });
}

function logToSheet(userId, fileName, feedback, fileUrl) {
  const sheet = SpreadsheetApp.openById(CONFIG.SHEET_ID).getActiveSheet();
  sheet.appendRow([
    new Date(),
    userId,
    fileName,
    feedback.substring(0, 500),
    fileUrl
  ]);
}

// Rich Menu Functions
function createRichMenu() {
  const richMenu = ${JSON.stringify(config.richMenu || getDefaultRichMenu(), null, 2)};
  
  const response = UrlFetchApp.fetch('https://api.line.me/v2/bot/richmenu', {
    method: 'post',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + CONFIG.LINE_TOKEN
    },
    payload: JSON.stringify(richMenu)
  });
  
  const result = JSON.parse(response.getContentText());
  console.log('Rich Menu created:', result.richMenuId);
  return result.richMenuId;
}

function setDefaultRichMenu(richMenuId) {
  UrlFetchApp.fetch('https://api.line.me/v2/bot/user/all/richmenu/' + richMenuId, {
    method: 'post',
    headers: { 'Authorization': 'Bearer ' + CONFIG.LINE_TOKEN }
  });
  console.log('Rich Menu set as default');
}
`;
};

function generateAIFunction(provider) {
  switch (provider) {
    case 'openai':
      return `function generateAIFeedback(content) {
  const prompt = buildPrompt(content);
  let attempts = 3;
  
  while (attempts > 0) {
    try {
      const response = UrlFetchApp.fetch('https://api.openai.com/v1/chat/completions', {
        method: 'post',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + CONFIG.API_KEY
        },
        payload: JSON.stringify({
          model: CONFIG.AI_MODEL,
          messages: [
            { role: 'system', content: '你是一位專業的教育工作者，擅長給予學生溫暖且有建設性的回饋。' },
            { role: 'user', content: prompt }
          ],
          max_tokens: 1000,
          temperature: 0.7
        })
      });
      
      const result = JSON.parse(response.getContentText());
      return result.choices[0].message.content;
    } catch (e) {
      attempts--;
      if (attempts === 0) throw e;
      Utilities.sleep(1000);
    }
  }
}`;
    
    case 'gemini':
      return `function generateAIFeedback(content) {
  const prompt = buildPrompt(content);
  let attempts = 3;
  
  while (attempts > 0) {
    try {
      const response = UrlFetchApp.fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/' + CONFIG.AI_MODEL + ':generateContent?key=' + CONFIG.API_KEY,
        {
          method: 'post',
          headers: { 'Content-Type': 'application/json' },
          payload: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { maxOutputTokens: 1000, temperature: 0.7 }
          })
        }
      );
      
      const result = JSON.parse(response.getContentText());
      return result.candidates[0].content.parts[0].text;
    } catch (e) {
      attempts--;
      if (attempts === 0) throw e;
      Utilities.sleep(1000);
    }
  }
}`;
    
    case 'claude':
      return `function generateAIFeedback(content) {
  const prompt = buildPrompt(content);
  let attempts = 3;
  
  while (attempts > 0) {
    try {
      const response = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
        method: 'post',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': CONFIG.API_KEY,
          'anthropic-version': '2023-06-01'
        },
        payload: JSON.stringify({
          model: CONFIG.AI_MODEL,
          max_tokens: 1000,
          messages: [{ role: 'user', content: prompt }]
        })
      });
      
      const result = JSON.parse(response.getContentText());
      return result.content[0].text;
    } catch (e) {
      attempts--;
      if (attempts === 0) throw e;
      Utilities.sleep(1000);
    }
  }
}`;
    
    case 'groq':
    default:
      return `function generateAIFeedback(content) {
  const prompt = buildPrompt(content);
  let attempts = 3;
  
  while (attempts > 0) {
    try {
      const response = UrlFetchApp.fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'post',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + CONFIG.API_KEY
        },
        payload: JSON.stringify({
          model: CONFIG.AI_MODEL,
          messages: [
            { role: 'system', content: '你是一位專業的教育工作者，擅長給予學生溫暖且有建設性的回饋。' },
            { role: 'user', content: prompt }
          ],
          max_tokens: 1000,
          temperature: 0.7
        })
      });
      
      const result = JSON.parse(response.getContentText());
      return result.choices[0].message.content;
    } catch (e) {
      attempts--;
      if (attempts === 0) throw e;
      Utilities.sleep(1000);
    }
  }
}`;
  }
}

function getDefaultRichMenu() {
  return {
    size: { width: 2500, height: 1686 },
    selected: true,
    name: 'AI 學習助手選單',
    chatBarText: '開啟功能選單',
    areas: [
      {
        bounds: { x: 0, y: 0, width: 1250, height: 843 },
        action: { type: 'message', text: '幫我評語' }
      },
      {
        bounds: { x: 1250, y: 0, width: 1250, height: 843 },
        action: { type: 'message', text: '給我建議' }
      },
      {
        bounds: { x: 0, y: 843, width: 1250, height: 843 },
        action: { type: 'message', text: '使用說明' }
      },
      {
        bounds: { x: 1250, y: 843, width: 1250, height: 843 },
        action: { type: 'uri', uri: 'https://example.com/help' }
      }
    ]
  };
}
