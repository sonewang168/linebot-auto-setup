const { google } = require('googleapis');
const config = require('../config');

class GoogleService {
  constructor(tokens) {
    this.oauth2Client = new google.auth.OAuth2(
      config.google.clientId,
      config.google.clientSecret,
      config.google.redirectUri
    );
    
    if (tokens) {
      this.oauth2Client.setCredentials(tokens);
    }
  }

  // 取得授權 URL
  static getAuthUrl() {
    const oauth2Client = new google.auth.OAuth2(
      config.google.clientId,
      config.google.clientSecret,
      config.google.redirectUri
    );
    
    return oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: config.google.scopes,
      prompt: 'consent'
    });
  }

  // 用 code 換取 tokens
  static async getTokens(code) {
    const oauth2Client = new google.auth.OAuth2(
      config.google.clientId,
      config.google.clientSecret,
      config.google.redirectUri
    );
    
    const { tokens } = await oauth2Client.getToken(code);
    return tokens;
  }

  // 取得使用者資訊
  async getUserInfo() {
    const oauth2 = google.oauth2({ version: 'v2', auth: this.oauth2Client });
    const { data } = await oauth2.userinfo.get();
    return data;
  }

  // 建立試算表
  async createSpreadsheet(title) {
    const sheets = google.sheets({ version: 'v4', auth: this.oauth2Client });
    
    const response = await sheets.spreadsheets.create({
      requestBody: {
        properties: { title },
        sheets: [{
          properties: { title: '回饋記錄' },
          data: [{
            startRow: 0,
            startColumn: 0,
            rowData: [{
              values: [
                { userEnteredValue: { stringValue: '時間' } },
                { userEnteredValue: { stringValue: '使用者 ID' } },
                { userEnteredValue: { stringValue: '檔案名稱' } },
                { userEnteredValue: { stringValue: 'AI 回饋' } },
                { userEnteredValue: { stringValue: '檔案連結' } }
              ]
            }]
          }]
        }]
      }
    });
    
    return {
      spreadsheetId: response.data.spreadsheetId,
      spreadsheetUrl: response.data.spreadsheetUrl
    };
  }

  // 建立 Drive 資料夾
  async createDriveFolder(name) {
    const drive = google.drive({ version: 'v3', auth: this.oauth2Client });
    
    const response = await drive.files.create({
      requestBody: {
        name: name,
        mimeType: 'application/vnd.google-apps.folder'
      },
      fields: 'id, webViewLink'
    });
    
    // 設定為公開可讀（讓 LINE Bot 可以分享連結）
    await drive.permissions.create({
      fileId: response.data.id,
      requestBody: {
        role: 'reader',
        type: 'anyone'
      }
    });
    
    return {
      folderId: response.data.id,
      folderUrl: response.data.webViewLink
    };
  }

  // 建立 Apps Script 專案
  async createAppsScriptProject(title, scriptContent, spreadsheetId) {
    const script = google.script({ version: 'v1', auth: this.oauth2Client });
    
    // 建立專案（綁定到試算表）
    const createResponse = await script.projects.create({
      requestBody: {
        title: title,
        parentId: spreadsheetId
      }
    });
    
    const scriptId = createResponse.data.scriptId;
    
    // 更新專案內容
    await script.projects.updateContent({
      scriptId: scriptId,
      requestBody: {
        files: [
          {
            name: 'Code',
            type: 'SERVER_JS',
            source: scriptContent
          },
          {
            name: 'appsscript',
            type: 'JSON',
            source: JSON.stringify({
              timeZone: 'Asia/Taipei',
              dependencies: {
                enabledAdvancedServices: [{
                  userSymbol: 'Drive',
                  serviceId: 'drive',
                  version: 'v2'
                }]
              },
              exceptionLogging: 'STACKDRIVER',
              runtimeVersion: 'V8',
              webapp: {
                executeAs: 'USER_DEPLOYING',
                access: 'ANYONE_ANONYMOUS'
              }
            })
          }
        ]
      }
    });
    
    return {
      scriptId,
      scriptUrl: `https://script.google.com/d/${scriptId}/edit`
    };
  }

  // 部署 Apps Script 為網頁應用程式
  async deployAppsScript(scriptId) {
    const script = google.script({ version: 'v1', auth: this.oauth2Client });
    
    // 建立新版本
    const versionResponse = await script.projects.versions.create({
      scriptId: scriptId,
      requestBody: {
        description: 'LINE Bot 自動部署'
      }
    });
    
    const versionNumber = versionResponse.data.versionNumber;
    
    // 建立部署
    const deployResponse = await script.projects.deployments.create({
      scriptId: scriptId,
      requestBody: {
        versionNumber: versionNumber,
        manifestFileName: 'appsscript',
        description: 'LINE Bot Webhook'
      }
    });
    
    // 取得 Web App URL
    const deploymentId = deployResponse.data.deploymentId;
    const webAppUrl = `https://script.google.com/macros/s/${deploymentId}/exec`;
    
    return {
      deploymentId,
      versionNumber,
      webAppUrl
    };
  }

  // 完整的自動設定流程
  async autoSetup(botConfig) {
    console.log('開始自動設定...');
    const results = {};
    
    try {
      // 1. 建立試算表
      console.log('1. 建立試算表...');
      const sheet = await this.createSpreadsheet(`${botConfig.botName || 'AI 助手'} - 回饋記錄`);
      results.spreadsheet = sheet;
      console.log('✅ 試算表已建立:', sheet.spreadsheetId);
      
      // 2. 建立 Drive 資料夾
      console.log('2. 建立 Drive 資料夾...');
      const folder = await this.createDriveFolder(`${botConfig.botName || 'AI 助手'} - 學生檔案`);
      results.driveFolder = folder;
      console.log('✅ 資料夾已建立:', folder.folderId);
      
      // 3. 產生 Apps Script 程式碼
      console.log('3. 產生程式碼...');
      const scriptConfig = {
        ...botConfig,
        sheetId: sheet.spreadsheetId,
        driveFolderId: folder.folderId
      };
      const scriptContent = config.generateAppsScript(scriptConfig);
      
      // 4. 建立 Apps Script 專案
      console.log('4. 建立 Apps Script 專案...');
      const scriptProject = await this.createAppsScriptProject(
        `${botConfig.botName || 'AI 助手'} - LINE Bot`,
        scriptContent,
        sheet.spreadsheetId
      );
      results.script = scriptProject;
      console.log('✅ Apps Script 已建立:', scriptProject.scriptId);
      
      // 5. 部署 Apps Script
      console.log('5. 部署 Apps Script...');
      const deployment = await this.deployAppsScript(scriptProject.scriptId);
      results.deployment = deployment;
      console.log('✅ 已部署:', deployment.webAppUrl);
      
      results.success = true;
      results.webhookUrl = deployment.webAppUrl;
      
      return results;
      
    } catch (error) {
      console.error('自動設定錯誤:', error);
      results.success = false;
      results.error = error.message;
      return results;
    }
  }
}

module.exports = GoogleService;
