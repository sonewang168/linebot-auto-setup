const axios = require('axios');
const config = require('../config');

class LineService {
  constructor(channelAccessToken) {
    this.token = channelAccessToken;
    this.baseUrl = 'https://api.line.me/v2/bot';
  }

  // 驗證 Channel Access Token
  async verifyToken() {
    try {
      const response = await axios.get(`${this.baseUrl}/info`, {
        headers: { 'Authorization': `Bearer ${this.token}` }
      });
      return { valid: true, botInfo: response.data };
    } catch (error) {
      return { valid: false, error: error.response?.data || error.message };
    }
  }

  // 取得 Bot 基本資訊
  async getBotInfo() {
    const response = await axios.get(`${this.baseUrl}/info`, {
      headers: { 'Authorization': `Bearer ${this.token}` }
    });
    return response.data;
  }

  // 設定 Webhook URL
  async setWebhook(webhookUrl) {
    try {
      const response = await axios.put(
        `${this.baseUrl}/channel/webhook/endpoint`,
        { endpoint: webhookUrl },
        { headers: { 'Authorization': `Bearer ${this.token}`, 'Content-Type': 'application/json' } }
      );
      return { success: true };
    } catch (error) {
      console.error('設定 Webhook 錯誤:', error.response?.data || error.message);
      return { success: false, error: error.response?.data || error.message };
    }
  }

  // 測試 Webhook
  async testWebhook() {
    try {
      const response = await axios.post(
        `${this.baseUrl}/channel/webhook/test`,
        {},
        { headers: { 'Authorization': `Bearer ${this.token}` } }
      );
      return { success: response.data.success, detail: response.data };
    } catch (error) {
      return { success: false, error: error.response?.data || error.message };
    }
  }

  // 建立 Rich Menu
  async createRichMenu(richMenuData) {
    try {
      const response = await axios.post(
        `${this.baseUrl}/richmenu`,
        richMenuData,
        { headers: { 'Authorization': `Bearer ${this.token}`, 'Content-Type': 'application/json' } }
      );
      return { success: true, richMenuId: response.data.richMenuId };
    } catch (error) {
      console.error('建立 Rich Menu 錯誤:', error.response?.data || error.message);
      return { success: false, error: error.response?.data || error.message };
    }
  }

  // 上傳 Rich Menu 圖片
  async uploadRichMenuImage(richMenuId, imageBuffer) {
    try {
      const response = await axios.post(
        `https://api-data.line.me/v2/bot/richmenu/${richMenuId}/content`,
        imageBuffer,
        {
          headers: {
            'Authorization': `Bearer ${this.token}`,
            'Content-Type': 'image/png'
          }
        }
      );
      return { success: true };
    } catch (error) {
      console.error('上傳 Rich Menu 圖片錯誤:', error.response?.data || error.message);
      return { success: false, error: error.response?.data || error.message };
    }
  }

  // 設定預設 Rich Menu
  async setDefaultRichMenu(richMenuId) {
    try {
      await axios.post(
        `${this.baseUrl}/user/all/richmenu/${richMenuId}`,
        {},
        { headers: { 'Authorization': `Bearer ${this.token}` } }
      );
      return { success: true };
    } catch (error) {
      console.error('設定預設 Rich Menu 錯誤:', error.response?.data || error.message);
      return { success: false, error: error.response?.data || error.message };
    }
  }

  // 取得所有 Rich Menu
  async listRichMenus() {
    try {
      const response = await axios.get(
        `${this.baseUrl}/richmenu/list`,
        { headers: { 'Authorization': `Bearer ${this.token}` } }
      );
      return { success: true, richmenus: response.data.richmenus };
    } catch (error) {
      return { success: false, error: error.response?.data || error.message };
    }
  }

  // 刪除 Rich Menu
  async deleteRichMenu(richMenuId) {
    try {
      await axios.delete(
        `${this.baseUrl}/richmenu/${richMenuId}`,
        { headers: { 'Authorization': `Bearer ${this.token}` } }
      );
      return { success: true };
    } catch (error) {
      return { success: false, error: error.response?.data || error.message };
    }
  }

  // 建立預設的 Rich Menu 結構
  static getDefaultRichMenuData(style = '4', buttons = null) {
    const defaultButtons = {
      '3': [
        { label: '📝 幫我評語', text: '幫我評語' },
        { label: '💡 給我建議', text: '給我建議' },
        { label: '❓ 使用說明', text: '使用說明' }
      ],
      '4': [
        { label: '📝 幫我評語', text: '幫我評語' },
        { label: '💡 給我建議', text: '給我建議' },
        { label: '📚 自主學習', text: '自主學習' },
        { label: '❓ 使用說明', text: '使用說明' }
      ],
      '6': [
        { label: '📝 幫我評語', text: '幫我評語' },
        { label: '💡 給我建議', text: '給我建議' },
        { label: '📚 自主學習', text: '自主學習' },
        { label: '✏️ 作業批改', text: '作業批改' },
        { label: '💭 反思日記', text: '反思日記' },
        { label: '❓ 使用說明', text: '使用說明' }
      ]
    };

    const btnData = buttons || defaultButtons[style] || defaultButtons['4'];
    const count = parseInt(style);
    
    let size, areas;
    
    if (count === 3) {
      size = { width: 2500, height: 843 };
      const btnWidth = Math.floor(2500 / 3);
      areas = btnData.slice(0, 3).map((btn, i) => ({
        bounds: { x: i * btnWidth, y: 0, width: btnWidth, height: 843 },
        action: { type: 'message', text: btn.text }
      }));
    } else if (count === 6) {
      size = { width: 2500, height: 1686 };
      const btnWidth = Math.floor(2500 / 3);
      const btnHeight = 843;
      areas = btnData.slice(0, 6).map((btn, i) => ({
        bounds: {
          x: (i % 3) * btnWidth,
          y: Math.floor(i / 3) * btnHeight,
          width: btnWidth,
          height: btnHeight
        },
        action: { type: 'message', text: btn.text }
      }));
    } else {
      // Default: 4 buttons (2x2)
      size = { width: 2500, height: 1686 };
      const btnWidth = 1250;
      const btnHeight = 843;
      areas = btnData.slice(0, 4).map((btn, i) => ({
        bounds: {
          x: (i % 2) * btnWidth,
          y: Math.floor(i / 2) * btnHeight,
          width: btnWidth,
          height: btnHeight
        },
        action: { type: 'message', text: btn.text }
      }));
    }

    return {
      size,
      selected: true,
      name: 'AI 學習助手選單',
      chatBarText: '點我開啟功能選單 ✨',
      areas
    };
  }

  // 完整的 Rich Menu 設定流程
  async setupRichMenu(style = '4', buttons = null) {
    console.log('開始設定 Rich Menu...');
    
    try {
      // 1. 刪除現有的 Rich Menu
      const existingMenus = await this.listRichMenus();
      if (existingMenus.success && existingMenus.richmenus?.length > 0) {
        console.log('刪除現有 Rich Menu...');
        for (const menu of existingMenus.richmenus) {
          await this.deleteRichMenu(menu.richMenuId);
        }
      }

      // 2. 建立新的 Rich Menu
      const richMenuData = LineService.getDefaultRichMenuData(style, buttons);
      const createResult = await this.createRichMenu(richMenuData);
      
      if (!createResult.success) {
        return { success: false, error: createResult.error };
      }

      // 3. 設定為預設
      const setDefaultResult = await this.setDefaultRichMenu(createResult.richMenuId);
      
      if (!setDefaultResult.success) {
        return { success: false, error: setDefaultResult.error };
      }

      console.log('✅ Rich Menu 設定完成:', createResult.richMenuId);
      
      return {
        success: true,
        richMenuId: createResult.richMenuId,
        note: '請在 LINE Official Account Manager 上傳選單背景圖片'
      };
      
    } catch (error) {
      console.error('Rich Menu 設定錯誤:', error);
      return { success: false, error: error.message };
    }
  }
}

module.exports = LineService;
