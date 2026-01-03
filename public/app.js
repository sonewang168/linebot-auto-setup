// State
let currentStep = 1;
let selectedProvider = null;
let selectedLength = '100-200';
let selectedTone = '溫暖親切';
let richMenuStyle = '4';

// AI Models
const models = {
  groq: [
    { value: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B (推薦)' },
    { value: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B (超快)' },
    { value: 'mixtral-8x7b-32768', label: 'Mixtral 8x7B' }
  ],
  gemini: [
    { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (推薦)' },
    { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (快速)' }
  ],
  openai: [
    { value: 'gpt-4.1', label: 'GPT-4.1 (推薦)' },
    { value: 'gpt-4o-mini', label: 'GPT-4o Mini (經濟)' }
  ],
  claude: [
    { value: 'claude-sonnet-4-5-20250929', label: 'Claude Sonnet 4.5 (推薦)' },
    { value: 'claude-3-5-haiku-20241022', label: 'Claude 3.5 Haiku (快速)' }
  ]
};

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  initProviders();
  initChips();
  initRichMenu();
});

// Step Navigation
function nextStep() {
  if (currentStep < 4) {
    document.querySelector(`#step-${currentStep}`).classList.remove('active');
    document.querySelector(`.progress-step[data-step="${currentStep}"]`).classList.remove('active');
    document.querySelector(`.progress-step[data-step="${currentStep}"]`).classList.add('completed');
    
    currentStep++;
    
    document.querySelector(`#step-${currentStep}`).classList.add('active');
    document.querySelector(`.progress-step[data-step="${currentStep}"]`).classList.add('active');
    
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function prevStep() {
  if (currentStep > 1) {
    document.querySelector(`#step-${currentStep}`).classList.remove('active');
    document.querySelector(`.progress-step[data-step="${currentStep}"]`).classList.remove('active');
    
    currentStep--;
    
    document.querySelector(`.progress-step[data-step="${currentStep}"]`).classList.remove('completed');
    document.querySelector(`#step-${currentStep}`).classList.add('active');
    document.querySelector(`.progress-step[data-step="${currentStep}"]`).classList.add('active');
    
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function goToStep(step) {
  // Hide all
  document.querySelectorAll('.step-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.progress-step').forEach(s => {
    s.classList.remove('active');
    if (parseInt(s.dataset.step) < step) {
      s.classList.add('completed');
    } else {
      s.classList.remove('completed');
    }
  });
  
  currentStep = step;
  document.querySelector(`#step-${step}`).classList.add('active');
  document.querySelector(`.progress-step[data-step="${step}"]`).classList.add('active');
}

// LINE Token
async function verifyLineToken() {
  const token = document.getElementById('line-token').value.trim();
  
  if (!token) {
    alert('請輸入 Channel Access Token');
    return;
  }
  
  try {
    const res = await fetch('/api/line/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token })
    });
    
    const data = await res.json();
    
    if (data.success) {
      showLineConnected(data.botInfo?.displayName || 'LINE Bot');
    } else {
      alert('Token 驗證失敗: ' + (data.error?.message || data.error || '未知錯誤'));
    }
  } catch (err) {
    alert('驗證時發生錯誤: ' + err.message);
  }
}

function showLineConnected(botName) {
  document.getElementById('line-pending').style.display = 'none';
  document.getElementById('line-connected').style.display = 'flex';
  document.getElementById('line-bot-name').textContent = botName;
  document.getElementById('step2-next').disabled = false;
}

async function disconnectLine() {
  try {
    await fetch('/api/line/logout', { method: 'POST' });
    document.getElementById('line-pending').style.display = 'flex';
    document.getElementById('line-connected').style.display = 'none';
    document.getElementById('line-token').value = '';
    document.getElementById('step2-next').disabled = true;
  } catch (err) {
    console.error(err);
  }
}

// AI Providers
function initProviders() {
  document.querySelectorAll('.ai-option').forEach(opt => {
    opt.addEventListener('click', () => {
      selectedProvider = opt.dataset.provider;
      updateModels();
    });
  });
}

function updateModels() {
  const select = document.getElementById('ai-model');
  select.innerHTML = '';
  
  if (selectedProvider && models[selectedProvider]) {
    models[selectedProvider].forEach(m => {
      const option = document.createElement('option');
      option.value = m.value;
      option.textContent = m.label;
      select.appendChild(option);
    });
  } else {
    select.innerHTML = '<option value="">請先選擇 AI 服務</option>';
  }
}

// Option Chips
function initChips() {
  document.querySelectorAll('#length-options .chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#length-options .chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      selectedLength = chip.dataset.value;
    });
  });
  
  document.querySelectorAll('#tone-options .chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#tone-options .chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      selectedTone = chip.dataset.value;
    });
  });
}

// Rich Menu
function initRichMenu() {
  const toggle = document.getElementById('enable-richmenu');
  const options = document.getElementById('richmenu-options');
  
  toggle.addEventListener('change', () => {
    options.style.display = toggle.checked ? 'block' : 'none';
  });
  
  document.querySelectorAll('.rm-style').forEach(style => {
    style.addEventListener('click', () => {
      document.querySelectorAll('.rm-style').forEach(s => s.classList.remove('selected'));
      style.classList.add('selected');
      richMenuStyle = style.dataset.style;
    });
  });
}

// Start Setup
async function startSetup() {
  const apiKey = document.getElementById('api-key').value.trim();
  const aiModel = document.getElementById('ai-model').value;
  
  if (!selectedProvider) {
    alert('請選擇 AI 服務');
    return;
  }
  
  if (!aiModel) {
    alert('請選擇模型');
    return;
  }
  
  if (!apiKey) {
    alert('請輸入 API 金鑰');
    return;
  }
  
  // Show loading
  const loading = document.getElementById('loading');
  const loadingText = document.getElementById('loading-text');
  const loadingSteps = document.getElementById('loading-steps');
  loading.classList.add('show');
  loadingText.textContent = '正在設定中...';
  loadingSteps.innerHTML = '';
  
  const stepLabels = {
    google_setup: '建立 Google 資源',
    line_webhook: '設定 LINE Webhook',
    rich_menu: '建立圖文選單',
    webhook_test: '測試連線'
  };
  
  try {
    const payload = {
      aiProvider: selectedProvider,
      aiModel: aiModel,
      apiKey: apiKey,
      botName: document.getElementById('bot-name').value || 'AI 學習助手',
      keywords: document.getElementById('keywords').value || '幫我評語, 給我建議',
      feedbackLength: selectedLength,
      feedbackTone: selectedTone,
      richMenuStyle: document.getElementById('enable-richmenu').checked ? richMenuStyle : null
    };
    
    const res = await fetch('/api/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    
    const data = await res.json();
    
    // Hide loading
    loading.classList.remove('show');
    
    if (data.success) {
      // Show results
      showResults(data);
      goToStep(4);
    } else {
      alert('設定失敗: ' + (data.error || '未知錯誤'));
    }
    
  } catch (err) {
    loading.classList.remove('show');
    alert('設定時發生錯誤: ' + err.message);
  }
}

function showResults(data) {
  const container = document.getElementById('results');
  container.innerHTML = '';
  
  // Spreadsheet
  if (data.spreadsheet) {
    container.innerHTML += `
      <div class="result-item">
        <div class="result-icon"><i class="fas fa-table"></i></div>
        <div class="result-content">
          <div class="result-title">試算表已建立</div>
          <div class="result-value"><a href="${data.spreadsheet.spreadsheetUrl}" target="_blank">${data.spreadsheet.spreadsheetUrl}</a></div>
        </div>
      </div>
    `;
  }
  
  // Drive Folder
  if (data.driveFolder) {
    container.innerHTML += `
      <div class="result-item">
        <div class="result-icon"><i class="fas fa-folder"></i></div>
        <div class="result-content">
          <div class="result-title">雲端資料夾已建立</div>
          <div class="result-value"><a href="${data.driveFolder.folderUrl}" target="_blank">${data.driveFolder.folderUrl}</a></div>
        </div>
      </div>
    `;
  }
  
  // Webhook URL
  if (data.webhookUrl) {
    container.innerHTML += `
      <div class="result-item">
        <div class="result-icon"><i class="fas fa-link"></i></div>
        <div class="result-content">
          <div class="result-title">Webhook URL</div>
          <div class="result-value">${data.webhookUrl}</div>
        </div>
      </div>
    `;
  }
  
  // Script
  if (data.script) {
    container.innerHTML += `
      <div class="result-item">
        <div class="result-icon"><i class="fas fa-code"></i></div>
        <div class="result-content">
          <div class="result-title">Apps Script 已部署</div>
          <div class="result-value"><a href="${data.script.scriptUrl}" target="_blank">開啟編輯器</a></div>
        </div>
      </div>
    `;
  }
  
  // Rich Menu
  if (data.richMenu) {
    container.innerHTML += `
      <div class="result-item">
        <div class="result-icon ${data.richMenu.success ? '' : 'warning'}">
          <i class="fas ${data.richMenu.success ? 'fa-grip-horizontal' : 'fa-exclamation'}"></i>
        </div>
        <div class="result-content">
          <div class="result-title">圖文選單</div>
          <div class="result-value">${data.richMenu.success ? '已建立，請上傳背景圖片' : data.richMenu.error}</div>
        </div>
      </div>
    `;
  }
  
  // Check for any warnings
  data.steps?.forEach(step => {
    if (step.status === 'failed' || step.status === 'warning') {
      if (step.step === 'line_webhook' && step.note) {
        container.innerHTML += `
          <div class="result-item">
            <div class="result-icon warning"><i class="fas fa-exclamation"></i></div>
            <div class="result-content">
              <div class="result-title">Webhook 設定提醒</div>
              <div class="result-value">${step.note}</div>
            </div>
          </div>
        `;
      }
    }
  });
}
