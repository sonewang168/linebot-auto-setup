const express = require('express');
const router = express.Router();
const GoogleService = require('../services/google');
const config = require('../config');

// Google OAuth 開始
router.get('/google', (req, res) => {
  const authUrl = GoogleService.getAuthUrl();
  res.redirect(authUrl);
});

// Google OAuth 回調
router.get('/google/callback', async (req, res) => {
  const { code, error } = req.query;
  
  if (error) {
    return res.redirect('/?error=google_auth_denied');
  }
  
  try {
    const tokens = await GoogleService.getTokens(code);
    req.session.googleTokens = tokens;
    
    // 取得使用者資訊
    const googleService = new GoogleService(tokens);
    const userInfo = await googleService.getUserInfo();
    req.session.user = {
      ...req.session.user,
      googleEmail: userInfo.email,
      googleName: userInfo.name,
      googlePicture: userInfo.picture
    };
    
    res.redirect('/?google=connected');
  } catch (err) {
    console.error('Google OAuth Error:', err);
    res.redirect('/?error=google_auth_failed');
  }
});

// Google 登出
router.get('/google/logout', (req, res) => {
  delete req.session.googleTokens;
  if (req.session.user) {
    delete req.session.user.googleEmail;
    delete req.session.user.googleName;
    delete req.session.user.googlePicture;
  }
  res.redirect('/');
});

// LINE OAuth 開始（如果使用 LINE Login）
router.get('/line', (req, res) => {
  // 目前使用直接輸入 Token 的方式，不需要 LINE Login
  // 如果未來需要，可以在這裡實作
  res.redirect('/?info=line_manual');
});

// 檢查連線狀態
router.get('/status', (req, res) => {
  res.json({
    google: {
      connected: !!req.session.googleTokens,
      user: req.session.user ? {
        email: req.session.user.googleEmail,
        name: req.session.user.googleName,
        picture: req.session.user.googlePicture
      } : null
    },
    line: {
      connected: !!req.session.lineToken,
      botName: req.session.lineBotInfo?.displayName || null
    }
  });
});

module.exports = router;
