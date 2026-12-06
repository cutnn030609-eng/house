(() => {
  const app = window.CabinApp;
  if (!app) {
    console.warn('phone.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 主題配色定義與儲存 Key
     ========================= */
  const THEMES = {
    pink: {
      name: '淡粉',
      accent: '#f2a7be',
      accentStrong: '#e684a3',
      soft: 'rgba(242, 167, 190, 0.22)',
      iconBg: 'linear-gradient(145deg, #f9d5e2, #e9a3bc)',
      iconFg: '#4c2231',
      bubbleMe: '#e68aa8'
    },
    lavender: {
      name: '薰衣草紫',
      accent: '#c3b1f0',
      accentStrong: '#a18ce0',
      soft: 'rgba(195, 177, 240, 0.22)',
      iconBg: 'linear-gradient(145deg, #e2d8fc, #b69ee6)',
      iconFg: '#2e224b',
      bubbleMe: '#9c86d8'
    },
    skyblue: {
      name: '天藍',
      accent: '#8ecae6',
      accentStrong: '#62afd4',
      soft: 'rgba(142, 202, 230, 0.22)',
      iconBg: 'linear-gradient(145deg, #cfeaf7, #89c4e1)',
      iconFg: '#19394b',
      bubbleMe: '#5da9cf'
    },
    oat: {
      name: '暖燕麥',
      accent: '#e2c49c',
      accentStrong: '#cfa46f',
      soft: 'rgba(226, 196, 156, 0.22)',
      iconBg: 'linear-gradient(145deg, #f4e4cd, #d9b789)',
      iconFg: '#3f2e1a',
      bubbleMe: '#c79c68'
    },
    sage: {
      name: '鼠尾草綠',
      accent: '#a7cbb1',
      accentStrong: '#7fb08d',
      soft: 'rgba(167, 203, 177, 0.22)',
      iconBg: 'linear-gradient(145deg, #d7ebd9, #98c2a5)',
      iconFg: '#1f3b28',
      bubbleMe: '#7aa988'
    },
    mist: {
      name: '霧灰藍',
      accent: '#a9bccf',
      accentStrong: '#7f99b3',
      soft: 'rgba(169, 188, 207, 0.22)',
      iconBg: 'linear-gradient(145deg, #d5e0eb, #95aec6)',
      iconFg: '#203142',
      bubbleMe: '#7b95af'
    }
  };

  const EXPENSE_CATEGORIES = ['食費', '娛樂', '必須', '固定'];
  const CALENDAR_COLORS = [
    { id: 'rose', label: '玫瑰粉', hex: '#f08ca8' },
    { id: 'amber', label: '暖杏橘', hex: '#eba86c' },
    { id: 'mint', label: '薄荷綠', hex: '#7fd1a8' },
    { id: 'sky', label: '晴空藍', hex: '#7cc0eb' },
    { id: 'violet', label: '紫丁香', hex: '#b79cf0' },
    { id: 'silver', label: '霧銀灰', hex: '#b8bec7' }
  ];

  const KEYS = {
    settings: 'cabin_phone_settings',
    earrings: 'cabin_phone_earrings',
    expenses: 'cabin_phone_expenses',
    expenseNotes: 'cabin_phone_expense_yanyu',
    calendar: 'cabin_phone_calendar',
    video: 'cabin_phone_video',
    messages: 'cabin_phone_messages',
    unread: 'cabin_phone_unread',
    events: 'cabin_yanyu_events'
  };

  const imgCache = new Map();

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatTimeHM(ts) {
    const d = new Date(ts);
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function formatDateYMD(dateObj) {
    return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}-${pad2(dateObj.getDate())}`;
  }

  function formatMonthYM(dateObj) {
    return `${dateObj.getFullYear()}-${pad2(dateObj.getMonth() + 1)}`;
  }

  function getAllowedMonths() {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const list = [];
    for (let offset = -2; offset <= 2; offset++) {
      const d = new Date(y, m + offset, 1);
      list.push({
        year: d.getFullYear(),
        month: d.getMonth() + 1,
        ym: formatMonthYM(d),
        label: `${d.getFullYear()}年${d.getMonth() + 1}月`,
        shortLabel: `${d.getMonth() + 1}月`
      });
    }
    return list;
  }

  /* 圖片壓縮並存進 IndexedDB（容量小且打包 JSON 時可完整匯出） */
  function compressImageToDataUrl(file, maxSide = 960, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('讀取圖片失敗'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('解析圖片失敗'));
        img.onload = () => {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxSide || h > maxSide) {
            if (w >= h) {
              h = Math.round((h * maxSide) / w);
              w = maxSide;
            } else {
              w = Math.round((w * maxSide) / h);
              h = maxSide;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function saveImageAsset(assetKey, dataUrl) {
    imgCache.set(assetKey, dataUrl);
    await app.db.set('kv', dataUrl, assetKey);
  }

  async function getImageAsset(assetKey) {
    if (!assetKey) return '';
    if (imgCache.has(assetKey)) return imgCache.get(assetKey);
    try {
      const val = await app.db.get('kv', assetKey);
      if (typeof val === 'string') {
        imgCache.set(assetKey, val);
        return val;
      }
      if (val instanceof Blob) {
        const dataUrl = await new Promise((resolve) => {
          const r = new FileReader();
          r.onload = () => resolve(r.result || '');
          r.readAsDataURL(val);
        });
        imgCache.set(assetKey, dataUrl);
        return dataUrl;
      }
    } catch {}
    return '';
  }

  async function deleteImageAsset(assetKey) {
    if (!assetKey) return;
    imgCache.delete(assetKey);
    try { await app.db.delete('kv', assetKey); } catch {}
  }

  /* =========================
     2. 狀態資料初始化
     ========================= */
  let phoneSettings = Object.assign({ theme: 'lavender', hasWallpaper: false }, loadJSON(KEYS.settings, {}));
  let earrings = loadJSON(KEYS.earrings, []);
  let expenses = loadJSON(KEYS.expenses, []);
  let expenseYanyuNotes = loadJSON(KEYS.expenseNotes, {});
  let calendarEvents = loadJSON(KEYS.calendar, []);
  let videoData = Object.assign({ yanyuPhotos: [], hasJichuPhoto: false, lastActivity: '一起讀書' }, loadJSON(KEYS.video, {}));
  let messages = loadJSON(KEYS.messages, [
    {
      id: 'msg_welcome',
      sender: 'yanyu',
      text: '出門在外或想找我的時候，隨時傳訊息給我。',
      imageKey: '',
      time: Date.now() - 60000
    }
  ]);
  let unreadCount = Number(localStorage.getItem(KEYS.unread) || 0) || 0;
  let importantEvents = loadJSON(KEYS.events, []);

  // UI 執行期狀態
  let isPhoneOpen = false;
  let activeApp = null; // null | 'settings' | 'earrings' | 'expenses' | 'calendar' | 'video' | 'messages'
  let expenseMonthYM = formatMonthYM(new Date());
  let calendarMonthYM = formatMonthYM(new Date());
  let calendarSelectedDate = formatDateYMD(new Date());
  let lastPickedEarring = null;

  // 視訊狀態
  let videoState = {
    started: false,
    activity: videoData.lastActivity || '一起讀書',
    currentYanyuPhotoKey: '',
    showPhotoManager: false
  };

  // 訊息區間選取與重要事件面板狀態
  let msgUi = {
    selectMode: false,
    rangeStart: null,
    rangeEnd: null,
    sending: false,
    summarizing: false
  };

  /* =========================
     3. 注入手機專屬 CSS（包含全場景手機未讀紅點）
     ========================= */
  const styleEl = document.createElement('style');
  styleEl.id = 'phone-module-styles';
  styleEl.textContent = `
    /* 全場景手機按鈕上的新訊息提示紅點（客廳、房間、出門、約會通用） */
    .ph-global-badge {
      position: absolute;
      top: calc(50% - 16px);
      left: calc(50% + 4px);
      z-index: 12;
      min-width: 18px;
      height: 18px;
      padding: 0 5px;
      border-radius: 999px;
      background: #ff453a;
      color: #fff;
      font-size: 11px;
      font-weight: 600;
      line-height: 18px;
      text-align: center;
      box-shadow: 0 0 0 2px rgba(20, 14, 10, 0.72), 0 3px 10px rgba(255, 69, 58, 0.55);
      pointer-events: none;
      display: none;
      opacity: 1 !important;
      animation: phBadgePop 2.2s ease-in-out infinite;
    }

    .ph-global-badge.show {
      display: inline-block;
    }

    .ph-global-badge.corner {
      top: -5px;
      right: -5px;
      left: auto;
    }

    @keyframes phBadgePop {
      0%, 100% { transform: scale(1); }
      50% { transform: scale(1.09); }
    }

    /* 全螢幕虛擬手機外層（z-index: 45，蓋過主畫面/房間/頂部HUD，同時允許 z-index: 50 的環境音視窗疊在上方） */
    .ph-overlay {
      --ph-accent: #c3b1f0;
      --ph-accent-strong: #a18ce0;
      --ph-soft: rgba(195, 177, 240, 0.22);
      --ph-icon-bg: linear-gradient(145deg, #e2d8fc, #b69ee6);
      --ph-icon-fg: #2e224b;
      --ph-bubble-me: #9c86d8;

      position: fixed;
      inset: 0;
      z-index: 45;
      background: #000000;
      color: #f7f5f2;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang TC", "Noto Sans TC", sans-serif;
      display: flex;
      flex-direction: column;
      opacity: 0;
      transform: translateY(28px) scale(0.985);
      pointer-events: none;
      transition: opacity 0.28s ease, transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
      overflow: hidden;
    }

    .ph-overlay.open {
      opacity: 1;
      transform: translateY(0) scale(1);
      pointer-events: auto;
    }

    .ph-wallpaper {
      position: absolute;
      inset: 0;
      background-color: #000000;
      background-size: cover;
      background-position: center;
      z-index: 0;
    }

    .ph-wallpaper-scrim {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(0, 0, 0, 0.34) 0%, rgba(0, 0, 0, 0.08) 40%, rgba(0, 0, 0, 0.36) 100%);
      z-index: 1;
      pointer-events: none;
    }

    /* 電腦寬螢幕置中成修長手機比例，手機上自然全螢幕滿版 */
    .ph-shell {
      position: relative;
      z-index: 2;
      width: 100%;
      max-width: 460px;
      height: 100dvh;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    /* iPhone 狀態列 */
    .ph-statusbar {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: calc(10px + env(safe-area-inset-top, 0px)) 20px 8px;
      font-size: 14px;
      font-weight: 600;
      letter-spacing: 0.02em;
      z-index: 10;
    }

    .ph-status-left {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .ph-putdown-btn {
      border: 1px solid rgba(255, 255, 255, 0.22);
      background: rgba(255, 255, 255, 0.12);
      color: #fff;
      font-size: 11px;
      font-weight: 500;
      padding: 3px 9px;
      border-radius: 999px;
      cursor: pointer;
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
    }

    .ph-status-right {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      opacity: 0.92;
    }

    .ph-battery {
      width: 22px;
      height: 11px;
      border: 1.5px solid rgba(255, 255, 255, 0.85);
      border-radius: 3px;
      padding: 1.5px;
      position: relative;
      display: inline-flex;
      align-items: center;
    }

    .ph-battery::after {
      content: "";
      position: absolute;
      right: -3.5px;
      width: 2px;
      height: 5px;
      border-radius: 0 1px 1px 0;
      background: rgba(255, 255, 255, 0.8);
    }

    .ph-battery-fill {
      width: 82%;
      height: 100%;
      border-radius: 1.5px;
      background: #fff;
    }

    /* 主畫面桌面區 */
    .ph-home {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 18px 22px calc(10px + env(safe-area-inset-bottom, 0px));
      overflow-y: auto;
    }

    .ph-home-top {
      display: flex;
      flex-direction: column;
      gap: 22px;
    }

    /* iPhone 風格小日期天氣小工具 */
    .ph-widget {
      padding: 16px 18px;
      border-radius: 22px;
      background: rgba(22, 22, 26, 0.56);
      border: 1px solid rgba(255, 255, 255, 0.14);
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .ph-widget-date {
      font-size: 12px;
      color: var(--ph-accent);
      font-weight: 600;
      letter-spacing: 0.06em;
    }

    .ph-widget-bigday {
      font-size: 26px;
      font-weight: 600;
      margin-top: 2px;
      letter-spacing: 0.02em;
    }

    .ph-widget-sub {
      font-size: 12px;
      color: rgba(255, 255, 255, 0.72);
      margin-top: 4px;
    }

    /* 4 欄 iPhone App 圖示格 */
    .ph-app-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 18px 14px;
      justify-items: center;
    }

    .ph-app-btn {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      background: transparent;
      border: none;
      padding: 0;
      color: #fff;
      cursor: pointer;
      width: 66px;
    }

    .ph-app-btn:active .ph-app-icon {
      transform: scale(0.9);
      filter: brightness(0.9);
    }

    .ph-app-icon {
      position: relative;
      width: 58px;
      height: 58px;
      border-radius: 15px;
      background: var(--ph-icon-bg);
      color: var(--ph-icon-fg);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.45);
      transition: transform 0.16s ease, filter 0.16s ease;
    }

    .ph-app-icon svg {
      width: 28px;
      height: 28px;
      stroke: currentColor;
      fill: none;
      stroke-width: 1.85;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    .ph-app-name {
      font-size: 11px;
      letter-spacing: 0.02em;
      text-shadow: 0 1px 4px rgba(0, 0, 0, 0.78);
      white-space: nowrap;
    }

    .ph-icon-badge {
      position: absolute;
      top: -5px;
      right: -5px;
      min-width: 20px;
      height: 20px;
      padding: 0 5px;
      border-radius: 999px;
      background: #ff3b30;
      color: #fff;
      font-size: 11px;
      font-weight: 700;
      line-height: 20px;
      text-align: center;
      display: none;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
    }

    .ph-icon-badge.show {
      display: inline-block;
    }

    /* 底部 Dock 列 */
    .ph-dock-wrap {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      margin-top: 16px;
    }

    .ph-dock {
      width: 100%;
      padding: 12px 16px;
      border-radius: 26px;
      background: rgba(255, 255, 255, 0.14);
      border: 1px solid rgba(255, 255, 255, 0.16);
      backdrop-filter: blur(22px);
      -webkit-backdrop-filter: blur(22px);
      display: flex;
      justify-content: space-around;
      align-items: center;
    }

    .ph-dock .ph-app-name {
      display: none;
    }

    .ph-dock .ph-app-btn {
      width: auto;
    }

    /* 底部 Home Bar */
    .ph-homebar-wrap {
      flex-shrink: 0;
      display: flex;
      justify-content: center;
      padding: 8px 0 calc(8px + env(safe-area-inset-bottom, 0px));
      cursor: pointer;
      z-index: 12;
    }

    .ph-homebar {
      width: 128px;
      height: 5px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.65);
    }

    /* App 內頁容器 */
    .ph-app-view {
      position: absolute;
      inset: 0;
      z-index: 8;
      background: #121216;
      display: none;
      flex-direction: column;
      padding-top: calc(36px + env(safe-area-inset-top, 0px));
    }

    .ph-app-view.open {
      display: flex;
    }

    .ph-nav {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 14px 10px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      background: rgba(18, 18, 22, 0.92);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      min-height: 46px;
    }

    .ph-nav-btn {
      background: transparent;
      border: none;
      color: var(--ph-accent);
      font-size: 14px;
      font-family: inherit;
      cursor: pointer;
      padding: 4px 6px;
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }

    .ph-nav-title {
      font-size: 16px;
      font-weight: 600;
      letter-spacing: 0.03em;
    }

    .ph-nav-right {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .ph-content {
      flex: 1;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      padding: 14px 16px 24px;
    }

    /* 通用 iOS 質感元件 */
    .ph-card {
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.09);
      border-radius: 16px;
      padding: 14px;
      margin-bottom: 14px;
    }

    .ph-card-title {
      font-size: 12px;
      color: var(--ph-accent);
      font-weight: 600;
      letter-spacing: 0.06em;
      margin: 0 0 10px 0;
    }

    .ph-btn {
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.08);
      color: #f7f5f2;
      padding: 9px 14px;
      border-radius: 12px;
      font-size: 13px;
      font-family: inherit;
      cursor: pointer;
      transition: background 0.18s ease, border-color 0.18s ease;
    }

    .ph-btn:active {
      transform: scale(0.97);
    }

    .ph-btn.primary {
      background: var(--ph-accent-strong);
      border-color: var(--ph-accent);
      color: #16141a;
      font-weight: 600;
    }

    .ph-btn.soft {
      background: var(--ph-soft);
      border-color: var(--ph-accent);
      color: var(--ph-accent);
    }

    .ph-btn.danger {
      border-color: rgba(255, 105, 97, 0.45);
      color: #ff9c96;
    }

    .ph-btn.sm {
      padding: 5px 10px;
      font-size: 12px;
      border-radius: 9px;
    }

    .ph-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }

    .ph-input, .ph-select, .ph-textarea {
      width: 100%;
      padding: 10px 12px;
      border-radius: 11px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(0, 0, 0, 0.36);
      color: #fff;
      font-size: 14px;
      font-family: inherit;
      outline: none;
    }

    .ph-input:focus, .ph-select:focus, .ph-textarea:focus {
      border-color: var(--ph-accent);
    }

    .ph-muted {
      font-size: 12px;
      color: rgba(255, 255, 255, 0.56);
      line-height: 1.6;
    }

    /* 主題圓點選擇器 */
    .ph-theme-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
    }

    .ph-theme-chip {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 9px 10px;
      border-radius: 12px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.04);
      color: #fff;
      font-size: 12px;
      cursor: pointer;
    }

    .ph-theme-chip.active {
      border-color: var(--ph-accent);
      background: var(--ph-soft);
    }

    .ph-swatch {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    /* 耳環格狀清單 */
    .ph-earring-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
    }

    .ph-earring-item {
      position: relative;
      border-radius: 14px;
      overflow: hidden;
      background: rgba(0, 0, 0, 0.45);
      border: 1px solid rgba(255, 255, 255, 0.1);
      aspect-ratio: 1 / 1;
    }

    .ph-earring-item img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .ph-earring-actions {
      position: absolute;
      inset: auto 0 0 0;
      display: flex;
      justify-content: space-between;
      padding: 5px;
      background: linear-gradient(180deg, transparent, rgba(0, 0, 0, 0.78));
    }

    .ph-mini-icon-btn {
      border: none;
      border-radius: 8px;
      background: rgba(20, 20, 24, 0.78);
      color: #fff;
      font-size: 11px;
      padding: 4px 7px;
      cursor: pointer;
    }

    .ph-mini-icon-btn.del {
      color: #ff9c96;
    }

    .ph-picked-card {
      display: flex;
      gap: 12px;
      align-items: center;
      padding: 12px;
      border-radius: 16px;
      background: var(--ph-soft);
      border: 1px solid var(--ph-accent);
      margin-bottom: 14px;
    }

    .ph-picked-card img {
      width: 72px;
      height: 72px;
      border-radius: 12px;
      object-fit: cover;
      flex-shrink: 0;
    }

    /* 月份切換列（前後兩個月） */
    .ph-month-tabs {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 6px;
      margin-bottom: 14px;
    }

    .ph-month-tab {
      padding: 8px 4px;
      border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(255, 255, 255, 0.04);
      color: rgba(255, 255, 255, 0.72);
      font-size: 12px;
      cursor: pointer;
      text-align: center;
    }

    .ph-month-tab.active {
      background: var(--ph-soft);
      border-color: var(--ph-accent);
      color: #fff;
      font-weight: 600;
    }

    /* 記帳分類與紀錄 */
    .ph-pay-badge {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 600;
    }

    .ph-pay-badge.cash {
      background: rgba(123, 224, 163, 0.18);
      color: #8ee5b0;
    }

    .ph-pay-badge.card {
      background: rgba(142, 198, 255, 0.2);
      color: #9dd0ff;
    }

    .ph-exp-bar-track {
      height: 6px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.08);
      overflow: hidden;
      margin-top: 4px;
    }

    .ph-exp-bar-fill {
      height: 100%;
      border-radius: 999px;
      background: var(--ph-accent);
    }

    .ph-list-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 10px 0;
      border-bottom: 1px solid rgba(255, 255, 255, 0.07);
    }

    .ph-list-row:last-child {
      border-bottom: none;
    }

    /* 行事曆格子 */
    .ph-cal-weekdays {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      text-align: center;
      font-size: 11px;
      color: rgba(255, 255, 255, 0.48);
      margin-bottom: 6px;
    }

    .ph-cal-grid {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 4px;
    }

    .ph-cal-cell {
      aspect-ratio: 1 / 1.05;
      border-radius: 11px;
      border: 1px solid transparent;
      background: transparent;
      color: #fff;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      cursor: pointer;
      font-size: 13px;
      padding: 2px;
    }

    .ph-cal-cell.today {
      border-color: var(--ph-accent);
      color: var(--ph-accent);
      font-weight: 700;
    }

    .ph-cal-cell.selected {
      background: var(--ph-accent-strong);
      color: #141318;
      font-weight: 700;
    }

    .ph-cal-dots {
      display: flex;
      gap: 2px;
      min-height: 5px;
    }

    .ph-cal-dot {
      width: 5px;
      height: 5px;
      border-radius: 50%;
    }

    /* 視訊上下分割畫面 */
    .ph-video-root {
      flex: 1;
      display: flex;
      flex-direction: column;
      position: relative;
      overflow: hidden;
      background: #0a0a0d;
    }

    .ph-video-half {
      flex: 1;
      position: relative;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      background: radial-gradient(circle at center, #1d1b24 0%, #0d0d12 100%);
    }

    .ph-video-half + .ph-video-half {
      border-top: 1px solid rgba(255, 255, 255, 0.14);
    }

    .ph-video-half img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .ph-video-tag {
      position: absolute;
      left: 12px;
      bottom: 12px;
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(14, 14, 18, 0.65);
      border: 1px solid rgba(255, 255, 255, 0.16);
      font-size: 12px;
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
    }

    .ph-video-top-activity {
      position: absolute;
      top: 10px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 4;
      padding: 5px 13px;
      border-radius: 999px;
      background: rgba(16, 16, 20, 0.72);
      border: 1px solid var(--ph-accent);
      color: #fff;
      font-size: 12px;
      cursor: pointer;
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
    }

    .ph-video-controls {
      flex-shrink: 0;
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 14px;
      padding: 12px 16px;
      background: rgba(14, 14, 18, 0.92);
      border-top: 1px solid rgba(255, 255, 255, 0.08);
    }

    .ph-call-circle {
      width: 46px;
      height: 46px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.18);
      background: rgba(255, 255, 255, 0.1);
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      font-size: 13px;
    }

    .ph-call-circle.hangup {
      background: #ff453a;
      border-color: #ff453a;
      width: 52px;
      height: 52px;
    }

    /* 訊息介面 */
    .ph-msg-wrap {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .ph-msg-status-bar {
      flex-shrink: 0;
      padding: 7px 14px;
      font-size: 12px;
      color: rgba(255, 255, 255, 0.75);
      background: rgba(255, 255, 255, 0.04);
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .ph-msg-list {
      flex: 1;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      padding: 14px 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .ph-msg-item {
      display: flex;
      flex-direction: column;
      max-width: 82%;
      position: relative;
      border-radius: 14px;
      padding: 2px;
      transition: background 0.18s ease, outline 0.18s ease;
    }

    .ph-msg-item.me {
      align-self: flex-end;
      align-items: flex-end;
    }

    .ph-msg-item.yanyu {
      align-self: flex-start;
      align-items: flex-start;
    }

    .ph-msg-item.selectable {
      cursor: pointer;
      padding: 5px 7px;
      border: 1px dashed rgba(255, 255, 255, 0.16);
    }

    .ph-msg-item.selected {
      background: var(--ph-soft);
      border: 1px solid var(--ph-accent);
    }

    .ph-bubble {
      padding: 9px 13px;
      border-radius: 17px;
      font-size: 14px;
      line-height: 1.55;
      word-break: break-word;
      white-space: pre-wrap;
    }

    .ph-msg-item.me .ph-bubble {
      background: var(--ph-bubble-me);
      color: #fff;
      border-bottom-right-radius: 5px;
    }

    .ph-msg-item.yanyu .ph-bubble {
      background: rgba(255, 255, 255, 0.12);
      color: #f6f4f0;
      border-bottom-left-radius: 5px;
    }

    .ph-msg-img {
      max-width: 210px;
      max-height: 240px;
      border-radius: 13px;
      display: block;
      margin-bottom: 4px;
      object-fit: cover;
    }

    .ph-msg-meta {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 10px;
      color: rgba(255, 255, 255, 0.45);
      margin-top: 3px;
      padding: 0 4px;
    }

    .ph-msg-del-btn {
      background: transparent;
      border: none;
      color: rgba(255, 160, 154, 0.72);
      font-size: 10px;
      cursor: pointer;
      padding: 0;
    }

    .ph-msg-inputbar {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 9px 12px;
      background: rgba(18, 18, 22, 0.96);
      border-top: 1px solid rgba(255, 255, 255, 0.08);
    }

    .ph-select-bar {
      flex-shrink: 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding: 10px 12px;
      background: rgba(28, 24, 34, 0.96);
      border-top: 1px solid var(--ph-accent);
    }

    /* 手機內部子彈窗（例如重要事件編輯器、視訊活動選擇、照片管理） */
    .ph-sheet-backdrop {
      position: absolute;
      inset: 0;
      z-index: 20;
      background: rgba(0, 0, 0, 0.68);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      display: none;
      align-items: flex-end;
      justify-content: center;
    }

    .ph-sheet-backdrop.open {
      display: flex;
    }

    .ph-sheet {
      width: 100%;
      max-height: 82%;
      background: #1a1a20;
      border-top: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 22px 22px 0 0;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .ph-sheet-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 14px 16px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }

    .ph-sheet-body {
      padding: 14px 16px 24px;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
    }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     4. 全場景手機未讀紅點同步系統
     ========================= */
  function attachBadgeToTrigger(el) {
    if (!el || el.nodeType !== 1) return;
    if (getComputedStyle(el).position === 'static') {
      el.style.position = 'relative';
    }
    let badge = el.querySelector(':scope > .ph-global-badge');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'ph-global-badge';
      if (!el.classList.contains('hotspot')) {
        badge.classList.add('corner');
      }
      el.appendChild(badge);
    }
    badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
    badge.classList.toggle('show', unreadCount > 0);
  }

  function syncAllPhoneBadges() {
    // 自動掃描客廳、房間、以及未來出門/約會裡的所有手機按鈕
    const selectors = '[data-module="phone"], #brHotspotNightstand, [data-phone-trigger]';
    document.querySelectorAll(selectors).forEach((el) => {
      attachBadgeToTrigger(el);
      if (el.hasAttribute('data-phone-trigger') && !el.dataset.phBound) {
        el.dataset.phBound = '1';
        el.addEventListener('click', () => openPhone());
      }
    });

    // 手機內主畫面與 Dock 的訊息 App 紅點
    document.querySelectorAll('.ph-msg-app-badge').forEach((badge) => {
      badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
      badge.classList.toggle('show', unreadCount > 0);
    });
  }

  function setPhoneUnreadCount(nextCount) {
    unreadCount = Math.max(0, Number(nextCount) || 0);
    localStorage.setItem(KEYS.unread, String(unreadCount));
    syncAllPhoneBadges();
    app.emit('phone:unread_change', { unreadCount });
  }

  // 監聽動態插入的新畫面（例如之後載入的 outside.js 或約會介面）
  const domObserver = new MutationObserver(() => {
    syncAllPhoneBadges();
  });
  domObserver.observe(document.body, { childList: true, subtree: true });

  /* =========================
     5. 建立虛擬手機 DOM 結構
     ========================= */
  const phoneOverlay = document.createElement('div');
  phoneOverlay.id = 'virtualPhoneOverlay';
  phoneOverlay.className = 'ph-overlay';
  phoneOverlay.innerHTML = `
    <div class="ph-wallpaper" id="phWallpaper"></div>
    <div class="ph-wallpaper-scrim"></div>

    <div class="ph-shell">
      <!-- iPhone 頂部狀態列 -->
      <div class="ph-statusbar">
        <div class="ph-status-left">
          <span id="phClock">--:--</span>
          <button class="ph-putdown-btn" id="phPutDownBtn" type="button">收起手機</button>
        </div>
        <div class="ph-status-right">
          <span>5G</span>
          <span class="ph-battery"><span class="ph-battery-fill"></span></span>
        </div>
      </div>

      <!-- 手機主畫面 -->
      <div class="ph-home" id="phHome">
        <div class="ph-home-top">
          <div class="ph-widget">
            <div>
              <div class="ph-widget-date" id="phWidgetMonth">--</div>
              <div class="ph-widget-bigday" id="phWidgetDay">--</div>
              <div class="ph-widget-sub" id="phWidgetNextEvent">今天暫時沒有排定行程</div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:12px; color:var(--ph-accent);" id="phWidgetPresence">在家</div>
              <div class="ph-muted" id="phWidgetWeather">晴朗</div>
            </div>
          </div>

          <!-- App 圖示格（iPhone 桌面排版） -->
          <div class="ph-app-grid">
            <button class="ph-app-btn" type="button" data-open-app="earrings">
              <span class="ph-app-icon">
                <svg viewBox="0 0 24 24">
                  <path d="M12 3a3 3 0 0 1 3 3c0 1.4-1 2.2-1.8 3.2L12 11l-1.2-1.8C10 8.2 9 7.4 9 6a3 3 0 0 1 3-3z"/>
                  <path d="M12 11v3"/>
                  <polygon points="12 14 15.5 17.5 12 21 8.5 17.5 12 14"/>
                </svg>
              </span>
              <span class="ph-app-name">耳環挑選</span>
            </button>

            <button class="ph-app-btn" type="button" data-open-app="expenses">
              <span class="ph-app-icon">
                <svg viewBox="0 0 24 24">
                  <rect x="3" y="5" width="18" height="14" rx="3"/>
                  <path d="M3 10h18"/>
                  <path d="M7 15h4"/>
                </svg>
              </span>
              <span class="ph-app-name">記帳</span>
            </button>

            <button class="ph-app-btn" type="button" data-open-app="calendar">
              <span class="ph-app-icon">
                <svg viewBox="0 0 24 24">
                  <rect x="3" y="4" width="18" height="17" rx="3"/>
                  <path d="M16 2v4M8 2v4M3 10h18"/>
                </svg>
              </span>
              <span class="ph-app-name">行事曆</span>
            </button>

            <button class="ph-app-btn" type="button" data-open-app="settings">
              <span class="ph-app-icon">
                <svg viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="3"/>
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
                </svg>
              </span>
              <span class="ph-app-name">設定</span>
            </button>
          </div>
        </div>

        <!-- 底部 Dock 列（最常點的訊息、視訊、行事曆、記帳） -->
        <div class="ph-dock-wrap">
          <div class="ph-dock">
            <button class="ph-app-btn" type="button" data-open-app="messages" aria-label="訊息">
              <span class="ph-app-icon">
                <svg viewBox="0 0 24 24">
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
                </svg>
                <span class="ph-icon-badge ph-msg-app-badge">0</span>
              </span>
              <span class="ph-app-name">訊息</span>
            </button>

            <button class="ph-app-btn" type="button" data-open-app="video" aria-label="視訊">
              <span class="ph-app-icon">
                <svg viewBox="0 0 24 24">
                  <polygon points="23 7 16 12 23 17 23 7"/>
                  <rect x="1" y="5" width="15" height="14" rx="2.5"/>
                </svg>
              </span>
              <span class="ph-app-name">視訊</span>
            </button>

            <button class="ph-app-btn" type="button" data-open-app="earrings" aria-label="耳環挑選">
              <span class="ph-app-icon">
                <svg viewBox="0 0 24 24">
                  <path d="M12 3a3 3 0 0 1 3 3c0 1.4-1 2.2-1.8 3.2L12 11l-1.2-1.8C10 8.2 9 7.4 9 6a3 3 0 0 1 3-3z"/>
                  <path d="M12 11v3"/>
                  <polygon points="12 14 15.5 17.5 12 21 8.5 17.5 12 14"/>
                </svg>
              </span>
              <span class="ph-app-name">耳環</span>
            </button>

            <button class="ph-app-btn" type="button" data-open-app="settings" aria-label="設定">
              <span class="ph-app-icon">
                <svg viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="3"/>
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
                </svg>
              </span>
              <span class="ph-app-name">設定</span>
            </button>
          </div>
        </div>
      </div>

      <!-- 單一 App 內容容器 -->
      <div class="ph-app-view" id="phAppView"></div>

      <!-- 手機內部共用底部 Sheet 彈窗（重要事件編輯、視訊照片與活動管理） -->
      <div class="ph-sheet-backdrop" id="phSheetBackdrop">
        <div class="ph-sheet">
          <div class="ph-sheet-head">
            <strong id="phSheetTitle" style="font-size:15px;">標題</strong>
            <button class="ph-nav-btn" type="button" id="phSheetClose">關閉</button>
          </div>
          <div class="ph-sheet-body" id="phSheetBody"></div>
        </div>
      </div>

      <!-- 底部 Home 條 -->
      <div class="ph-homebar-wrap" id="phHomeBar" title="回到桌面 / 收起手機">
        <div class="ph-homebar"></div>
      </div>
    </div>
  `;
  document.body.appendChild(phoneOverlay);

  const phWallpaper = document.getElementById('phWallpaper');
  const phClock = document.getElementById('phClock');
  const phAppView = document.getElementById('phAppView');
  const phSheetBackdrop = document.getElementById('phSheetBackdrop');
  const phSheetTitle = document.getElementById('phSheetTitle');
  const phSheetBody = document.getElementById('phSheetBody');

  function openSheet(title, renderFn) {
    phSheetTitle.textContent = title;
    phSheetBody.innerHTML = '';
    renderFn(phSheetBody);
    phSheetBackdrop.classList.add('open');
  }

  function closeSheet() {
    phSheetBackdrop.classList.remove('open');
  }

  document.getElementById('phSheetClose').addEventListener('click', closeSheet);
  phSheetBackdrop.addEventListener('click', (e) => {
    if (e.target === phSheetBackdrop) closeSheet();
  });

  /* =========================
     6. 主題、桌布與狀態列同步
     ========================= */
  function applyPhoneTheme() {
    const t = THEMES[phoneSettings.theme] || THEMES.lavender;
    phoneOverlay.style.setProperty('--ph-accent', t.accent);
    phoneOverlay.style.setProperty('--ph-accent-strong', t.accentStrong);
    phoneOverlay.style.setProperty('--ph-soft', t.soft);
    phoneOverlay.style.setProperty('--ph-icon-bg', t.iconBg);
    phoneOverlay.style.setProperty('--ph-icon-fg', t.iconFg);
    phoneOverlay.style.setProperty('--ph-bubble-me', t.bubbleMe);
  }

  async function applyPhoneWallpaper() {
    if (!phoneSettings.hasWallpaper) {
      phWallpaper.style.backgroundImage = 'none';
      phWallpaper.style.backgroundColor = '#000000';
      return;
    }
    const dataUrl = await getImageAsset('phone_wallpaper');
    if (dataUrl) {
      phWallpaper.style.backgroundImage = `url("${dataUrl}")`;
    } else {
      phWallpaper.style.backgroundImage = 'none';
      phWallpaper.style.backgroundColor = '#000000';
    }
  }

  function updatePhoneHomeWidget() {
    const env = app.getEnvState();
    const mins = typeof env.minutes === 'number' ? env.minutes : (new Date().getHours() * 60 + new Date().getMinutes());
    phClock.textContent = `${pad2(Math.floor(mins / 60) % 24)}:${pad2(Math.floor(mins % 60))}`;

    const now = new Date();
    const weekdays = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
    document.getElementById('phWidgetMonth').textContent = `${now.getFullYear()}年${now.getMonth() + 1}月 · ${weekdays[now.getDay()]}`;
    document.getElementById('phWidgetDay').textContent = `${now.getDate()}日`;

    const todayStr = formatDateYMD(now);
    const todayEvts = calendarEvents
      .filter((e) => e.date === todayStr)
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    const nextEl = document.getElementById('phWidgetNextEvent');
    if (todayEvts.length) {
      const first = todayEvts[0];
      nextEl.textContent = `今天 ${first.time ? first.time + ' ' : ''}${first.title}${todayEvts.length > 1 ? ` 等 ${todayEvts.length} 項` : ''}`;
    } else {
      nextEl.textContent = '今天暫時沒有排定行程';
    }

    const p = app.getPresence();
    const jMap = { home: '在家中', away: '獨自外出中', together: '和晏聿出門中' };
    document.getElementById('phWidgetPresence').textContent = jMap[p.jichu?.mode] || '在家中';

    const wMap = { clear: '晴朗', rain: '細雨', fog: '微霧', snow: '飄雪' };
    document.getElementById('phWidgetWeather').textContent = wMap[env.weather] || '晴朗';
  }

  /* =========================
     7. 關閉視訊時自動關掉環境音
     ========================= */
  function stopAllAmbientAudio() {
    document.querySelectorAll('#audioPool audio').forEach((audioEl) => {
      if (!audioEl.paused) {
        audioEl.pause();
      }
    });
  }

  function leaveCurrentApp() {
    if (activeApp === 'video') {
      videoState.started = false;
      stopAllAmbientAudio();
      app.showToast('已結束視訊並關閉環境音');
    }
    if (activeApp === 'messages') {
      msgUi.selectMode = false;
      msgUi.rangeStart = null;
      msgUi.rangeEnd = null;
    }
    closeSheet();
    activeApp = null;
    phAppView.classList.remove('open');
    phAppView.innerHTML = '';
    updatePhoneHomeWidget();
  }

  function openApp(name) {
    if (activeApp === 'video' && name !== 'video') {
      videoState.started = false;
      stopAllAmbientAudio();
    }
    closeSheet();
    activeApp = name;
    phAppView.classList.add('open');

    if (name === 'settings') renderSettingsApp();
    else if (name === 'earrings') renderEarringsApp();
    else if (name === 'expenses') renderExpensesApp();
    else if (name === 'calendar') renderCalendarApp();
    else if (name === 'video') renderVideoApp();
    else if (name === 'messages') {
      setPhoneUnreadCount(0);
      renderMessagesApp();
    }
  }

  function openPhone(initialApp = null) {
    isPhoneOpen = true;
    applyPhoneTheme();
    applyPhoneWallpaper();
    updatePhoneHomeWidget();
    syncAllPhoneBadges();
    phoneOverlay.classList.add('open');
    if (initialApp) openApp(initialApp);
  }

  function closePhone() {
    if (activeApp === 'video') {
      videoState.started = false;
      stopAllAmbientAudio();
    }
    closeSheet();
    activeApp = null;
    phAppView.classList.remove('open');
    phAppView.innerHTML = '';
    isPhoneOpen = false;
    phoneOverlay.classList.remove('open');
  }

  document.getElementById('phPutDownBtn').addEventListener('click', closePhone);
  document.getElementById('phHomeBar').addEventListener('click', () => {
    if (activeApp) leaveCurrentApp();
    else closePhone();
  });

  phoneOverlay.querySelectorAll('[data-open-app]').forEach((btn) => {
    btn.addEventListener('click', () => openApp(btn.dataset.openApp));
  });

  /* =========================
     8. App 1：設定（桌布、主題色、完整打包與匯入）
     ========================= */
  async function exportAllPhoneData() {
    app.showToast('正在打包所有手機資料與照片...');
    const images = {};
    const keysToCollect = [];

    if (phoneSettings.hasWallpaper) keysToCollect.push('phone_wallpaper');
    if (videoData.hasJichuPhoto) keysToCollect.push('phone_video_jichu');
    (videoData.yanyuPhotos || []).forEach((k) => keysToCollect.push(k));
    earrings.forEach((e) => { if (e.imageKey) keysToCollect.push(e.imageKey); });
    messages.forEach((m) => { if (m.imageKey) keysToCollect.push(m.imageKey); });

    for (const k of new Set(keysToCollect)) {
      const val = await getImageAsset(k);
      if (val) images[k] = val;
    }

    const bundle = {
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        settings: phoneSettings,
        earrings,
        expenses,
        expenseYanyuNotes,
        calendarEvents,
        videoData,
        messages,
        importantEvents
      },
      images
    };

    const blob = new Blob([JSON.stringify(bundle)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const now = new Date();
    a.href = url;
    a.download = `cabin-phone-backup-${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    app.showToast('手機資料已打包下載');
  }

  async function importAllPhoneData(file) {
    try {
      const text = await file.text();
      const bundle = JSON.parse(text);
      if (!bundle || !bundle.data) throw new Error('檔案格式不正確');

      const d = bundle.data;
      if (d.settings) { phoneSettings = d.settings; saveJSON(KEYS.settings, phoneSettings); }
      if (Array.isArray(d.earrings)) { earrings = d.earrings; saveJSON(KEYS.earrings, earrings); }
      if (Array.isArray(d.expenses)) { expenses = d.expenses; saveJSON(KEYS.expenses, expenses); }
      if (d.expenseYanyuNotes) { expenseYanyuNotes = d.expenseYanyuNotes; saveJSON(KEYS.expenseNotes, expenseYanyuNotes); }
      if (Array.isArray(d.calendarEvents)) { calendarEvents = d.calendarEvents; saveJSON(KEYS.calendar, calendarEvents); }
      if (d.videoData) { videoData = d.videoData; saveJSON(KEYS.video, videoData); }
      if (Array.isArray(d.messages)) { messages = d.messages; saveJSON(KEYS.messages, messages); }
      if (Array.isArray(d.importantEvents)) { importantEvents = d.importantEvents; saveJSON(KEYS.events, importantEvents); }

      if (bundle.images && typeof bundle.images === 'object') {
        for (const [k, val] of Object.entries(bundle.images)) {
          if (typeof val === 'string') {
            await saveImageAsset(k, val);
          }
        }
      }

      applyPhoneTheme();
      await applyPhoneWallpaper();
      updatePhoneHomeWidget();
      if (activeApp === 'settings') renderSettingsApp();
      app.showToast('手機資料與照片已全部還原');
    } catch (err) {
      app.showToast(`匯入失敗：${err.message}`);
    }
  }

  function renderSettingsApp() {
    phAppView.innerHTML = `
      <div class="ph-nav">
        <button class="ph-nav-btn" type="button" id="phBackHome">‹ 主畫面</button>
        <div class="ph-nav-title">設定</div>
        <div style="width:52px;"></div>
      </div>
      <div class="ph-content">
        <div class="ph-card">
          <div class="ph-card-title">手機桌布</div>
          <div class="ph-row">
            <label class="ph-btn primary" style="cursor:pointer;">
              選擇桌布照片
              <input type="file" id="phWallpaperInput" accept="image/*" hidden />
            </label>
            <button class="ph-btn" type="button" id="phResetWallpaper">恢復預設純黑</button>
          </div>
          <div class="ph-muted" style="margin-top:8px;">未設定時預設為純黑色，更換後會永久保存在裝置裡。</div>
        </div>

        <div class="ph-card">
          <div class="ph-card-title">主題顏色（套用全部 App 與介面）</div>
          <div class="ph-theme-grid" id="phThemeGrid">
            ${Object.entries(THEMES).map(([id, t]) => `
              <button class="ph-theme-chip ${phoneSettings.theme === id ? 'active' : ''}" type="button" data-theme="${id}">
                <span class="ph-swatch" style="background:${t.accent};"></span>
                <span>${t.name}</span>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="ph-card">
          <div class="ph-card-title">資料打包與還原</div>
          <div class="ph-row">
            <button class="ph-btn primary" type="button" id="phExportAll">打包整個手機資料</button>
            <label class="ph-btn" style="cursor:pointer;">
              匯入備份檔
              <input type="file" id="phImportAll" accept="application/json" hidden />
            </label>
          </div>
          <div class="ph-muted" style="margin-top:8px;">
            會將所有 App 的內容（桌布、耳環照片、記帳、行事曆、視訊照片、訊息紀錄與晏聿重要事件）一次打包成一份檔案。
          </div>
        </div>
      </div>
    `;

    document.getElementById('phBackHome').addEventListener('click', leaveCurrentApp);

    document.getElementById('phWallpaperInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await compressImageToDataUrl(file, 1280, 0.85);
        await saveImageAsset('phone_wallpaper', dataUrl);
        phoneSettings.hasWallpaper = true;
        saveJSON(KEYS.settings, phoneSettings);
        await applyPhoneWallpaper();
        app.showToast('手機桌布已更新');
      } catch {
        app.showToast('桌布讀取失敗');
      } finally {
        e.target.value = '';
      }
    });

    document.getElementById('phResetWallpaper').addEventListener('click', async () => {
      phoneSettings.hasWallpaper = false;
      saveJSON(KEYS.settings, phoneSettings);
      await deleteImageAsset('phone_wallpaper');
      await applyPhoneWallpaper();
      app.showToast('已恢復純黑桌布');
    });

    document.getElementById('phThemeGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-theme]');
      if (!btn) return;
      phoneSettings.theme = btn.dataset.theme;
      saveJSON(KEYS.settings, phoneSettings);
      applyPhoneTheme();
      renderSettingsApp();
    });

    document.getElementById('phExportAll').addEventListener('click', exportAllPhoneData);
    document.getElementById('phImportAll').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (file) await importAllPhoneData(file);
      e.target.value = '';
    });
  }

  /* =========================
     9. App 2：耳環挑選器
     ========================= */
  async function generateYanyuEarringComment(earring) {
    // 優先呼叫之後建立的 yanyu.js
    if (window.CabinYanyu && typeof window.CabinYanyu.commentOnEarring === 'function') {
      try {
        return await window.CabinYanyu.commentOnEarring(earring);
      } catch {}
    }

    const cfg = app.getApiConfig();
    if (cfg.apiKey) {
      try {
        const reply = await app.callAI({
          systemPrompt: '你是晏聿，35歲，霽初的年上伴侶，溫柔細膩、理性高情商。現在霽初剛用耳環挑選器選好一副耳環。請只對「這副耳環戴在她耳邊的感覺」給出一到兩句自然、有溫度的評價。絕對不要建議衣服穿搭，語氣自然貼近不要像客服。',
          messages: [{ role: 'user', content: `我剛抽中這副耳環${earring.name ? `（${earring.name}）` : ''}，你覺得怎麼樣？` }],
          temperature: 0.85
        });
        if (reply) return reply;
      } catch {}
    }

    const fallbacks = [
      '這副襯你耳朵的線條很好看，側過臉的時候光會落得剛剛好。',
      '就選這副吧，你戴起來一定很安靜又耐看。',
      '這副挺適合今天的，低頭的時候耳畔晃一下會很好看。',
      '選得不錯，等會兒出門前我幫你看看扣緊了沒。'
    ];
    return fallbacks[Math.floor(Math.random() * fallbacks.length)];
  }

  async function renderEarringsApp() {
    const unworn = earrings.filter((e) => !e.worn);
    const worn = earrings.filter((e) => e.worn);

    phAppView.innerHTML = `
      <div class="ph-nav">
        <button class="ph-nav-btn" type="button" id="phBackHome">‹ 主畫面</button>
        <div class="ph-nav-title">耳環挑選器</div>
        <label class="ph-nav-btn" style="cursor:pointer;">
          ＋照片
          <input type="file" id="phEarringUpload" accept="image/*" multiple hidden />
        </label>
      </div>
      <div class="ph-content">
        <div class="ph-row" style="margin-bottom:14px;">
          <button class="ph-btn primary" type="button" id="phPickEarringBtn" style="flex:1; padding:12px;">
            幫我挑一副耳環（未戴過 ${unworn.length}）
          </button>
        </div>

        <div id="phPickedArea"></div>

        <div class="ph-card">
          <div class="ph-card-title">還沒戴過（${unworn.length}）</div>
          <div class="ph-earring-grid" id="phUnwornGrid"></div>
          ${unworn.length === 0 ? '<div class="ph-muted">目前沒有照片，點右上角「＋照片」把耳環放進來。</div>' : ''}
        </div>

        <div class="ph-card">
          <div class="ph-card-title">已經戴過（${worn.length}）</div>
          <div class="ph-earring-grid" id="phWornGrid"></div>
          ${worn.length === 0 ? '<div class="ph-muted">挑中的耳環會移到這裡，全部輪完一次後就會一起回來。</div>' : ''}
        </div>
      </div>
    `;

    document.getElementById('phBackHome').addEventListener('click', leaveCurrentApp);

    // 渲染剛剛挑中的耳環與晏聿評價
    if (lastPickedEarring) {
      const pickedArea = document.getElementById('phPickedArea');
      const imgUrl = await getImageAsset(lastPickedEarring.imageKey);
      pickedArea.innerHTML = `
        <div class="ph-picked-card">
          <img src="${imgUrl}" alt="選中的耳環" />
          <div style="flex:1; min-width:0;">
            <div style="font-size:12px; color:var(--ph-accent); font-weight:600; margin-bottom:4px;">這次挑中這副 · 晏聿說</div>
            <div id="phYanyuEarringComment" style="font-size:13px; line-height:1.6;">${escapeHtml(lastPickedEarring.comment || '正在看這副耳環...')}</div>
          </div>
        </div>
      `;
    }

    async function fillGrid(gridEl, list, isWorn) {
      for (const item of list) {
        const src = await getImageAsset(item.imageKey);
        const card = document.createElement('div');
        card.className = 'ph-earring-item';
        card.innerHTML = `
          <img src="${src}" alt="耳環" />
          <div class="ph-earring-actions">
            <button class="ph-mini-icon-btn" type="button" data-move="${item.id}" title="${isWorn ? '移回未戴過' : '移到已戴過'}">
              ${isWorn ? '↑ 未戴' : '↓ 已戴'}
            </button>
            <button class="ph-mini-icon-btn del" type="button" data-del="${item.id}" title="刪除照片">✕</button>
          </div>
        `;
        gridEl.appendChild(card);
      }
    }

    await fillGrid(document.getElementById('phUnwornGrid'), unworn, false);
    await fillGrid(document.getElementById('phWornGrid'), worn, true);

    document.getElementById('phEarringUpload').addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      for (const file of files) {
        const id = uid('ear');
        const imageKey = `phone_earring_${id}`;
        const dataUrl = await compressImageToDataUrl(file, 720, 0.8);
        await saveImageAsset(imageKey, dataUrl);
        earrings.push({
          id,
          imageKey,
          name: file.name.replace(/\.[^/.]+$/, ''),
          worn: false,
          createdAt: Date.now()
        });
      }
      saveJSON(KEYS.earrings, earrings);
      app.showToast(`已新增 ${files.length} 副耳環`);
      renderEarringsApp();
    });

    document.getElementById('phPickEarringBtn').addEventListener('click', async () => {
      if (!earrings.length) {
        app.showToast('請先點右上角放入耳環照片');
        return;
      }

      let pool = earrings.filter((e) => !e.worn);
      if (!pool.length) {
        earrings.forEach((e) => { e.worn = false; });
        pool = earrings;
      }

      const chosen = pool[Math.floor(Math.random() * pool.length)];
      chosen.worn = true;

      // 檢查是否全部都輪過一次，如果是就全部一起回到未戴過
      const remaining = earrings.filter((e) => !e.worn);
      let cycleReset = false;
      if (remaining.length === 0 && earrings.length > 0) {
        earrings.forEach((e) => { e.worn = false; });
        cycleReset = true;
      }

      saveJSON(KEYS.earrings, earrings);
      lastPickedEarring = { ...chosen, comment: '晏聿正在看這副耳環...' };
      await renderEarringsApp();

      if (cycleReset) {
        app.showToast('這輪全部耳環都輪過一次了，已自動全部回到「未戴過」');
      }

      const comment = await generateYanyuEarringComment(chosen);
      if (lastPickedEarring && lastPickedEarring.id === chosen.id) {
        lastPickedEarring.comment = comment;
        const el = document.getElementById('phYanyuEarringComment');
        if (el) el.textContent = comment;
      }
      app.emit('phone:earring_picked', { earring: chosen, comment, cycleReset });
    });

    phAppView.addEventListener('click', async (e) => {
      const moveBtn = e.target.closest('[data-move]');
      if (moveBtn) {
        const target = earrings.find((x) => x.id === moveBtn.dataset.move);
        if (target) {
          target.worn = !target.worn;
          saveJSON(KEYS.earrings, earrings);
          renderEarringsApp();
        }
        return;
      }
      const delBtn = e.target.closest('[data-del]');
      if (delBtn) {
        const idx = earrings.findIndex((x) => x.id === delBtn.dataset.del);
        if (idx >= 0) {
          const [removed] = earrings.splice(idx, 1);
          await deleteImageAsset(removed.imageKey);
          if (lastPickedEarring?.id === removed.id) lastPickedEarring = null;
          saveJSON(KEYS.earrings, earrings);
          renderEarringsApp();
          app.showToast('已刪除這張耳環照片');
        }
      }
    });
  }

  /* =========================
     10. App 3：記帳（現金/刷卡 + 4分類 + 前後2個月 + 月結與晏聿回饋）
     ========================= */
  function getMonthExpenseStats(ym) {
    const list = expenses
      .filter((e) => (e.date || '').startsWith(ym))
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt);

    let total = 0;
    let cash = 0;
    let card = 0;
    const byCat = { 食費: 0, 娛樂: 0, 必須: 0, 固定: 0 };

    list.forEach((item) => {
      const amt = Number(item.amount) || 0;
      total += amt;
      if (item.method === 'card') card += amt;
      else cash += amt;
      if (byCat[item.category] !== undefined) byCat[item.category] += amt;
    });

    return { ym, list, total, cash, card, byCat };
  }

  async function generateYanyuExpenseComment(ym) {
    const stats = getMonthExpenseStats(ym);
    if (window.CabinYanyu && typeof window.CabinYanyu.commentOnExpenses === 'function') {
      try {
        const txt = await window.CabinYanyu.commentOnExpenses(stats);
        if (txt) {
          expenseYanyuNotes[ym] = txt;
          saveJSON(KEYS.expenseNotes, expenseYanyuNotes);
          return txt;
        }
      } catch {}
    }

    const cfg = app.getApiConfig();
    if (cfg.apiKey) {
      try {
        const summary = `${ym} 總花費 ${stats.total} 元（現金 ${stats.cash}、刷卡 ${stats.card}）。分類：食費 ${stats.byCat.食費}、娛樂 ${stats.byCat.娛樂}、必須 ${stats.byCat.必須}、固定 ${stats.byCat.固定}。最近幾筆：${stats.list.slice(0, 6).map((x) => `${x.category}${x.note ? '(' + x.note + ')' : ''}${x.amount}元`).join('、') || '尚無紀錄'}`;
        const reply = await app.callAI({
          systemPrompt: '你是晏聿，35歲，霽初的年上伴侶，溫柔、理性、不說教也不敷衍。看到霽初這個月的記帳月結後，用自然有溫度的口吻說一兩句關心或輕輕調侃的話（不要像理財專員，也不要長篇大論）。',
          messages: [{ role: 'user', content: `這是我這個月的花銷：${summary}` }],
          temperature: 0.85
        });
        if (reply) {
          expenseYanyuNotes[ym] = reply;
          saveJSON(KEYS.expenseNotes, expenseYanyuNotes);
          return reply;
        }
      } catch {}
    }

    let fallback = '這個月還沒開始記第一筆呢，慢慢來就好。';
    if (stats.total > 0) {
      if (stats.byCat.娛樂 > stats.byCat.食費 && stats.byCat.娛樂 > 2000) {
        fallback = `這個月娛樂花得比吃飯多了一點，買到喜歡的東西開心嗎？記得三餐也要好好吃。`;
      } else if (stats.card > stats.cash * 2) {
        fallback = `這個月刷卡比較多，下個月帳單來的時候別自己偷偷皺眉，有什麼我陪你一起看。`;
      } else {
        fallback = `這個月總共花了 ${stats.total.toLocaleString()} 元，收支看起來挺穩的，辛苦記帳了。`;
      }
    }
    expenseYanyuNotes[ym] = fallback;
    saveJSON(KEYS.expenseNotes, expenseYanyuNotes);
    return fallback;
  }

  function renderExpensesApp() {
    const allowedMonths = getAllowedMonths();
    if (!allowedMonths.some((m) => m.ym === expenseMonthYM)) {
      expenseMonthYM = formatMonthYM(new Date());
    }

    const stats = getMonthExpenseStats(expenseMonthYM);
    const defaultDate = expenseMonthYM === formatMonthYM(new Date())
      ? formatDateYMD(new Date())
      : `${expenseMonthYM}-01`;

    phAppView.innerHTML = `
      <div class="ph-nav">
        <button class="ph-nav-btn" type="button" id="phBackHome">‹ 主畫面</button>
        <div class="ph-nav-title">記帳</div>
        <div style="width:52px;"></div>
      </div>
      <div class="ph-content">
        <!-- 前後兩個月切換 -->
        <div class="ph-month-tabs" id="phExpMonthTabs">
          ${allowedMonths.map((m) => `
            <button class="ph-month-tab ${m.ym === expenseMonthYM ? 'active' : ''}" type="button" data-ym="${m.ym}">
              ${m.shortLabel}
            </button>
          `).join('')}
        </div>

        <!-- 當月月結卡片 -->
        <div class="ph-card">
          <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-bottom:12px;">
            <div>
              <div class="ph-card-title" style="margin-bottom:2px;">${expenseMonthYM} 月結支出</div>
              <div style="font-size:26px; font-weight:700;">$${stats.total.toLocaleString()}</div>
            </div>
            <div style="text-align:right; font-size:12px;">
              <div><span class="ph-pay-badge cash">現金</span> $${stats.cash.toLocaleString()}</div>
              <div style="margin-top:4px;"><span class="ph-pay-badge card">刷卡</span> $${stats.card.toLocaleString()}</div>
            </div>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px 14px; margin-bottom:12px;">
            ${EXPENSE_CATEGORIES.map((cat) => {
              const val = stats.byCat[cat] || 0;
              const pct = stats.total > 0 ? Math.round((val / stats.total) * 100) : 0;
              return `
                <div>
                  <div style="display:flex; justify-content:space-between; font-size:12px;">
                    <span>${cat}</span>
                    <span>$${val.toLocaleString()}</span>
                  </div>
                  <div class="ph-exp-bar-track">
                    <div class="ph-exp-bar-fill" style="width:${pct}%;"></div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <!-- 晏聿看到花銷後想說的話 -->
          <div style="padding:10px 12px; border-radius:12px; background:var(--ph-soft); border:1px solid rgba(255,255,255,0.08);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
              <span style="font-size:11px; color:var(--ph-accent); font-weight:600;">晏聿看了月結後說</span>
              <button class="ph-btn sm" type="button" id="phRefreshExpYanyu">聽聽他說</button>
            </div>
            <div id="phExpYanyuText" style="font-size:13px; line-height:1.6;">
              ${escapeHtml(expenseYanyuNotes[expenseMonthYM] || '點「聽聽他說」，看看晏聿對這個月花銷的想法。')}
            </div>
          </div>
        </div>

        <!-- 新增一筆花費 -->
        <div class="ph-card">
          <div class="ph-card-title">記一筆</div>
          <div class="ph-row" style="margin-bottom:8px;">
            <button class="ph-btn sm soft" type="button" data-pay="cash" id="phPayCash">現金</button>
            <button class="ph-btn sm" type="button" data-pay="card" id="phPayCard">刷卡</button>
            <input class="ph-input" id="phExpDate" type="date" value="${defaultDate}" style="flex:1; padding:6px 10px; font-size:12px;" />
          </div>
          <div class="ph-row" style="margin-bottom:8px;" id="phCatRow">
            ${EXPENSE_CATEGORIES.map((c, idx) => `
              <button class="ph-btn sm ${idx === 0 ? 'soft' : ''}" type="button" data-cat="${c}">${c}</button>
            `).join('')}
          </div>
          <div class="ph-row" style="margin-bottom:8px;">
            <input class="ph-input" id="phExpAmount" type="number" inputmode="numeric" placeholder="金額" style="width:110px;" />
            <input class="ph-input" id="phExpNote" type="text" placeholder="備註（例如：晚餐、書）" style="flex:1;" />
          </div>
          <button class="ph-btn primary" type="button" id="phAddExpBtn" style="width:100%;">加入這筆紀錄</button>
        </div>

        <!-- 本月明細 -->
        <div class="ph-card">
          <div class="ph-card-title">本月明細（${stats.list.length} 筆）</div>
          ${stats.list.length === 0
            ? '<div class="ph-muted">這個月還沒有花費紀錄。</div>'
            : stats.list.map((item) => `
              <div class="ph-list-row">
                <div>
                  <div style="font-size:13px; display:flex; align-items:center; gap:6px;">
                    <span class="ph-pay-badge ${item.method === 'card' ? 'card' : 'cash'}">${item.method === 'card' ? '刷卡' : '現金'}</span>
                    <span>${escapeHtml(item.category)}</span>
                    ${item.note ? `<span class="ph-muted">· ${escapeHtml(item.note)}</span>` : ''}
                  </div>
                  <div class="ph-muted" style="font-size:11px; margin-top:2px;">${escapeHtml(item.date)}</div>
                </div>
                <div style="display:flex; align-items:center; gap:8px;">
                  <strong style="font-size:14px;">$${Number(item.amount).toLocaleString()}</strong>
                  <button class="ph-btn sm danger" type="button" data-del-exp="${item.id}">刪</button>
                </div>
              </div>
            `).join('')}
        </div>
      </div>
    `;

    let selectedPay = 'cash';
    let selectedCat = EXPENSE_CATEGORIES[0];

    document.getElementById('phBackHome').addEventListener('click', leaveCurrentApp);

    document.getElementById('phExpMonthTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ym]');
      if (!btn) return;
      expenseMonthYM = btn.dataset.ym;
      renderExpensesApp();
    });

    const cashBtn = document.getElementById('phPayCash');
    const cardBtn = document.getElementById('phPayCard');
    cashBtn.addEventListener('click', () => {
      selectedPay = 'cash';
      cashBtn.classList.add('soft');
      cardBtn.classList.remove('soft');
    });
    cardBtn.addEventListener('click', () => {
      selectedPay = 'card';
      cardBtn.classList.add('soft');
      cashBtn.classList.remove('soft');
    });

    document.getElementById('phCatRow').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      selectedCat = btn.dataset.cat;
      document.querySelectorAll('#phCatRow [data-cat]').forEach((b) => {
        b.classList.toggle('soft', b === btn);
      });
    });

    document.getElementById('phAddExpBtn').addEventListener('click', () => {
      const amount = Number(document.getElementById('phExpAmount').value);
      const date = document.getElementById('phExpDate').value || defaultDate;
      const note = document.getElementById('phExpNote').value.trim();
      if (!amount || amount <= 0) {
        app.showToast('請輸入正確的金額');
        return;
      }
      const entry = {
        id: uid('exp'),
        method: selectedPay,
        category: selectedCat,
        amount,
        note,
        date,
        createdAt: Date.now()
      };
      expenses.push(entry);
      saveJSON(KEYS.expenses, expenses);
      expenseMonthYM = date.slice(0, 7);
      app.emit('phone:expense_change', { entry, stats: getMonthExpenseStats(expenseMonthYM) });
      app.showToast('已記下一筆花費');
      renderExpensesApp();
    });

    document.getElementById('phRefreshExpYanyu').addEventListener('click', async () => {
      const el = document.getElementById('phExpYanyuText');
      if (el) el.textContent = '晏聿正在看這個月的帳本...';
      const txt = await generateYanyuExpenseComment(expenseMonthYM);
      if (el) el.textContent = txt;
    });

    phAppView.querySelectorAll('[data-del-exp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        expenses = expenses.filter((x) => x.id !== btn.dataset.delExp);
        saveJSON(KEYS.expenses, expenses);
        app.emit('phone:expense_change', { stats: getMonthExpenseStats(expenseMonthYM) });
        renderExpensesApp();
      });
    });
  }

  /* =========================
     11. App 4：行事曆（前後2個月 + 顏色/標題/時間）
     ========================= */
  function renderCalendarApp() {
    const allowedMonths = getAllowedMonths();
    if (!allowedMonths.some((m) => m.ym === calendarMonthYM)) {
      calendarMonthYM = formatMonthYM(new Date());
    }

    const [yStr, mStr] = calendarMonthYM.split('-');
    const year = Number(yStr);
    const monthIdx = Number(mStr) - 1;
    const firstDay = new Date(year, monthIdx, 1).getDay();
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
    const todayStr = formatDateYMD(new Date());

    if (!calendarSelectedDate.startsWith(calendarMonthYM)) {
      calendarSelectedDate = todayStr.startsWith(calendarMonthYM) ? todayStr : `${calendarMonthYM}-01`;
    }

    const dayEvents = calendarEvents
      .filter((ev) => ev.date === calendarSelectedDate)
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''));

    let cellsHtml = '';
    for (let i = 0; i < firstDay; i++) {
      cellsHtml += `<div></div>`;
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${calendarMonthYM}-${pad2(d)}`;
      const evts = calendarEvents.filter((ev) => ev.date === dateStr);
      const cls = [
        'ph-cal-cell',
        dateStr === todayStr ? 'today' : '',
        dateStr === calendarSelectedDate ? 'selected' : ''
      ].join(' ');
      const dots = evts.slice(0, 3).map((ev) => `<span class="ph-cal-dot" style="background:${ev.color || '#f08ca8'};"></span>`).join('');
      cellsHtml += `
        <button class="${cls}" type="button" data-cal-date="${dateStr}">
          <span>${d}</span>
          <span class="ph-cal-dots">${dots}</span>
        </button>
      `;
    }

    phAppView.innerHTML = `
      <div class="ph-nav">
        <button class="ph-nav-btn" type="button" id="phBackHome">‹ 主畫面</button>
        <div class="ph-nav-title">行事曆</div>
        <div style="width:52px;"></div>
      </div>
      <div class="ph-content">
        <div class="ph-month-tabs" id="phCalMonthTabs">
          ${allowedMonths.map((m) => `
            <button class="ph-month-tab ${m.ym === calendarMonthYM ? 'active' : ''}" type="button" data-ym="${m.ym}">
              ${m.shortLabel}
            </button>
          `).join('')}
        </div>

        <div class="ph-card">
          <div class="ph-card-title">${year}年${monthIdx + 1}月</div>
          <div class="ph-cal-weekdays">
            <span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span>
          </div>
          <div class="ph-cal-grid" id="phCalGrid">${cellsHtml}</div>
        </div>

        <div class="ph-card">
          <div class="ph-card-title">${calendarSelectedDate} 的行程</div>
          ${dayEvents.length === 0
            ? '<div class="ph-muted" style="margin-bottom:10px;">這天還沒有行程。</div>'
            : dayEvents.map((ev) => `
              <div class="ph-list-row">
                <div style="display:flex; align-items:center; gap:9px;">
                  <span style="width:10px; height:10px; border-radius:50%; background:${ev.color}; flex-shrink:0;"></span>
                  <div>
                    <div style="font-size:14px;">${escapeHtml(ev.title)}</div>
                    <div class="ph-muted" style="font-size:11px;">${ev.time ? escapeHtml(ev.time) : '全天'}</div>
                  </div>
                </div>
                <button class="ph-btn sm danger" type="button" data-del-ev="${ev.id}">刪</button>
              </div>
            `).join('')}
        </div>

        <div class="ph-card">
          <div class="ph-card-title">新增行程到 ${calendarSelectedDate}</div>
          <div class="ph-row" style="margin-bottom:10px;" id="phCalColors">
            ${CALENDAR_COLORS.map((c, idx) => `
              <button class="ph-btn sm ${idx === 0 ? 'soft' : ''}" type="button" data-color="${c.hex}" style="display:inline-flex; align-items:center; gap:5px;">
                <span style="width:10px; height:10px; border-radius:50%; background:${c.hex};"></span>
                <span>${c.label}</span>
              </button>
            `).join('')}
          </div>
          <div class="ph-row" style="margin-bottom:8px;">
            <input class="ph-input" id="phCalTitle" type="text" placeholder="行程標題" style="flex:1;" />
            <input class="ph-input" id="phCalTime" type="time" style="width:118px;" />
          </div>
          <button class="ph-btn primary" type="button" id="phAddCalBtn" style="width:100%;">儲存行程</button>
        </div>
      </div>
    `;

    let selectedColor = CALENDAR_COLORS[0].hex;

    document.getElementById('phBackHome').addEventListener('click', leaveCurrentApp);

    document.getElementById('phCalMonthTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ym]');
      if (!btn) return;
      calendarMonthYM = btn.dataset.ym;
      renderCalendarApp();
    });

    document.getElementById('phCalGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cal-date]');
      if (!btn) return;
      calendarSelectedDate = btn.dataset.calDate;
      renderCalendarApp();
    });

    document.getElementById('phCalColors').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-color]');
      if (!btn) return;
      selectedColor = btn.dataset.color;
      document.querySelectorAll('#phCalColors [data-color]').forEach((b) => {
        b.classList.toggle('soft', b === btn);
      });
    });

    document.getElementById('phAddCalBtn').addEventListener('click', () => {
      const title = document.getElementById('phCalTitle').value.trim();
      const time = document.getElementById('phCalTime').value;
      if (!title) {
        app.showToast('請填寫行程標題');
        return;
      }
      const ev = {
        id: uid('cal'),
        date: calendarSelectedDate,
        title,
        time,
        color: selectedColor,
        createdAt: Date.now()
      };
      calendarEvents.push(ev);
      saveJSON(KEYS.calendar, calendarEvents);
      updatePhoneHomeWidget();
      app.emit('phone:calendar_change', { events: calendarEvents, added: ev });
      app.showToast('已加入行事曆，晏聿也會知道');
      renderCalendarApp();
    });

    phAppView.querySelectorAll('[data-del-ev]').forEach((btn) => {
      btn.addEventListener('click', () => {
        calendarEvents = calendarEvents.filter((x) => x.id !== btn.dataset.delEv);
        saveJSON(KEYS.calendar, calendarEvents);
        updatePhoneHomeWidget();
        app.emit('phone:calendar_change', { events: calendarEvents });
        renderCalendarApp();
      });
    });
  }

  /* =========================
     12. App 5：視訊（外出閱讀區，上下分割 + 隨機抽圖 + 環境音連動）
     ========================= */
  function pickRandomYanyuVideoPhoto() {
    const list = videoData.yanyuPhotos || [];
    if (!list.length) return '';
    return list[Math.floor(Math.random() * list.length)];
  }

  function openVideoPhotoManager() {
    openSheet('管理視訊畫面照片', async (body) => {
      const yList = videoData.yanyuPhotos || [];
      body.innerHTML = `
        <div class="ph-card">
          <div class="ph-card-title">晏聿的視訊照片（每次點開視訊隨機抽一張）</div>
          <div class="ph-row" style="margin-bottom:10px;">
            <label class="ph-btn primary sm" style="cursor:pointer;">
              ＋ 新增晏聿照片（可多選）
              <input type="file" id="phVidYanyuInput" accept="image/*" multiple hidden />
            </label>
          </div>
          <div class="ph-earring-grid" id="phVidYanyuGrid"></div>
          ${yList.length === 0 ? '<div class="ph-muted">還沒放照片，放多張後每次打視訊都會隨機抽一張。</div>' : ''}
        </div>

        <div class="ph-card">
          <div class="ph-card-title">我的視訊畫面照片</div>
          <div class="ph-row">
            <label class="ph-btn primary sm" style="cursor:pointer;">
              選擇我的照片
              <input type="file" id="phVidJichuInput" accept="image/*" hidden />
            </label>
            <button class="ph-btn sm danger" type="button" id="phVidClearJichu">清除我的照片</button>
          </div>
        </div>
      `;

      const grid = body.querySelector('#phVidYanyuGrid');
      for (const key of yList) {
        const src = await getImageAsset(key);
        const item = document.createElement('div');
        item.className = 'ph-earring-item';
        item.innerHTML = `
          <img src="${src}" alt="晏聿視訊照" />
          <div class="ph-earring-actions" style="justify-content:flex-end;">
            <button class="ph-mini-icon-btn del" type="button" data-del-vy="${key}">✕</button>
          </div>
        `;
        grid.appendChild(item);
      }

      body.querySelector('#phVidYanyuInput').addEventListener('change', async (e) => {
        const files = Array.from(e.target.files || []);
        for (const f of files) {
          const k = `phone_video_yanyu_${uid('vy')}`;
          const dataUrl = await compressImageToDataUrl(f, 960, 0.82);
          await saveImageAsset(k, dataUrl);
          videoData.yanyuPhotos.push(k);
        }
        saveJSON(KEYS.video, videoData);
        if (!videoState.currentYanyuPhotoKey) videoState.currentYanyuPhotoKey = pickRandomYanyuVideoPhoto();
        app.showToast(`已新增 ${files.length} 張晏聿視訊照片`);
        openVideoPhotoManager();
        if (videoState.started) renderVideoScreen();
      });

      body.querySelector('#phVidJichuInput').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const dataUrl = await compressImageToDataUrl(file, 960, 0.82);
        await saveImageAsset('phone_video_jichu', dataUrl);
        videoData.hasJichuPhoto = true;
        saveJSON(KEYS.video, videoData);
        app.showToast('已更新你的視訊照片');
        if (videoState.started) renderVideoScreen();
      });

      body.querySelector('#phVidClearJichu').addEventListener('click', async () => {
        videoData.hasJichuPhoto = false;
        saveJSON(KEYS.video, videoData);
        await deleteImageAsset('phone_video_jichu');
        app.showToast('已清除你的視訊照片');
        if (videoState.started) renderVideoScreen();
      });

      grid.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-del-vy]');
        if (!btn) return;
        const key = btn.dataset.delVy;
        videoData.yanyuPhotos = videoData.yanyuPhotos.filter((k) => k !== key);
        await deleteImageAsset(key);
        if (videoState.currentYanyuPhotoKey === key) {
          videoState.currentYanyuPhotoKey = pickRandomYanyuVideoPhoto();
        }
        saveJSON(KEYS.video, videoData);
        openVideoPhotoManager();
        if (videoState.started) renderVideoScreen();
      });
    });
  }

  function renderVideoActivityPicker() {
    const presets = ['一起讀書', '發呆', '看動漫'];
    phAppView.innerHTML = `
      <div class="ph-nav">
        <button class="ph-nav-btn" type="button" id="phBackHome">‹ 主畫面</button>
        <div class="ph-nav-title">視訊陪伴</div>
        <button class="ph-nav-btn" type="button" id="phVidPhotosBtn">照片</button>
      </div>
      <div class="ph-content">
        <div class="ph-card">
          <div class="ph-card-title">這次視訊要做什麼？</div>
          <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:12px;">
            ${presets.map((act) => `
              <button class="ph-btn ${videoState.activity === act ? 'soft' : ''}" type="button" data-pick-act="${act}" style="padding:12px; text-align:left;">
                ${act}
              </button>
            `).join('')}
            <button class="ph-btn ${!presets.includes(videoState.activity) ? 'soft' : ''}" type="button" id="phActOtherBtn" style="padding:12px; text-align:left;">
              其他（自己打字）
            </button>
          </div>
          <div id="phCustomActBox" style="display:${!presets.includes(videoState.activity) ? 'block' : 'none'}; margin-bottom:12px;">
            <input class="ph-input" id="phCustomActInput" type="text" placeholder="想和晏聿一起做什麼？" value="${!presets.includes(videoState.activity) ? escapeHtml(videoState.activity) : ''}" />
          </div>
          <button class="ph-btn primary" type="button" id="phStartVideoBtn" style="width:100%; padding:12px;">接通視訊</button>
        </div>
        <div class="ph-muted" style="text-align:center;">
          每次接通會從你放的晏聿照片裡隨機抽一張；掛斷視訊時會自動關閉環境音。
        </div>
      </div>
    `;

    let chosenActivity = videoState.activity || '一起讀書';
    let isOther = !presets.includes(chosenActivity);

    document.getElementById('phBackHome').addEventListener('click', leaveCurrentApp);
    document.getElementById('phVidPhotosBtn').addEventListener('click', openVideoPhotoManager);

    phAppView.querySelectorAll('[data-pick-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chosenActivity = btn.dataset.pickAct;
        isOther = false;
        document.getElementById('phCustomActBox').style.display = 'none';
        phAppView.querySelectorAll('[data-pick-act]').forEach((b) => b.classList.toggle('soft', b === btn));
        document.getElementById('phActOtherBtn').classList.remove('soft');
      });
    });

    document.getElementById('phActOtherBtn').addEventListener('click', (e) => {
      isOther = true;
      document.getElementById('phCustomActBox').style.display = 'block';
      phAppView.querySelectorAll('[data-pick-act]').forEach((b) => b.classList.remove('soft'));
      e.currentTarget.classList.add('soft');
      document.getElementById('phCustomActInput').focus();
    });

    document.getElementById('phStartVideoBtn').addEventListener('click', () => {
      if (isOther) {
        const custom = document.getElementById('phCustomActInput').value.trim();
        chosenActivity = custom || '安靜陪著彼此';
      }
      videoState.activity = chosenActivity;
      videoState.started = true;
      videoState.currentYanyuPhotoKey = pickRandomYanyuVideoPhoto();
      videoData.lastActivity = chosenActivity;
      saveJSON(KEYS.video, videoData);
      app.emit('phone:video_start', { activity: chosenActivity });
      renderVideoScreen();
    });
  }

  async function renderVideoScreen() {
    const ySrc = videoState.currentYanyuPhotoKey ? await getImageAsset(videoState.currentYanyuPhotoKey) : '';
    const jSrc = videoData.hasJichuPhoto ? await getImageAsset('phone_video_jichu') : '';

    phAppView.innerHTML = `
      <div class="ph-video-root">
        <button class="ph-video-top-activity" id="phChangeActBtn" type="button">
          正在一起：${escapeHtml(videoState.activity)} ▾
        </button>

        <!-- 上方：晏聿視訊畫面 -->
        <div class="ph-video-half">
          ${ySrc
            ? `<img src="${ySrc}" alt="晏聿視訊畫面" />`
            : `<div class="ph-muted" style="text-align:center; padding:18px;">還沒有放晏聿的視訊照片<br>點下方「照片」可放入多張隨機顯示</div>`}
          <span class="ph-video-tag">晏聿</span>
        </div>

        <!-- 下方：我的視訊畫面 -->
        <div class="ph-video-half">
          ${jSrc
            ? `<img src="${jSrc}" alt="我的視訊畫面" />`
            : `<div class="ph-muted" style="text-align:center; padding:18px;">還沒有放自己的視訊照片<br>點下方「照片」上傳</div>`}
          <span class="ph-video-tag">霽初</span>
        </div>

        <!-- 底部控制列：環境音 / 掛斷 / 照片管理 -->
        <div class="ph-video-controls">
          <button class="ph-call-circle" id="phVidAudioBtn" type="button" title="環境音（支援背景播放）">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="M9 18V5l12-2v13"/>
              <circle cx="6" cy="18" r="3"/>
              <circle cx="18" cy="16" r="3"/>
            </svg>
          </button>

          <button class="ph-call-circle hangup" id="phVidHangupBtn" type="button" title="結束視訊並關閉環境音">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/>
              <line x1="23" y1="1" x2="1" y2="23"/>
            </svg>
          </button>

          <button class="ph-call-circle" id="phVidPhotoBtn" type="button" title="設定視訊照片">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <rect x="3" y="3" width="18" height="18" rx="3"/>
              <circle cx="8.5" cy="8.5" r="1.5"/>
              <path d="M21 15l-5-5L5 21"/>
            </svg>
          </button>
        </div>
      </div>
    `;

    document.getElementById('phChangeActBtn').addEventListener('click', () => {
      videoState.started = false;
      renderVideoActivityPicker();
    });

    // 開啟共用環境音視窗（支援背景鎖屏播放）
    document.getElementById('phVidAudioBtn').addEventListener('click', () => {
      document.getElementById('audioModal')?.classList.add('open');
    });

    document.getElementById('phVidPhotoBtn').addEventListener('click', openVideoPhotoManager);

    document.getElementById('phVidHangupBtn').addEventListener('click', () => {
      leaveCurrentApp();
    });
  }

  function renderVideoApp() {
    videoState.started = false;
    renderVideoActivityPicker();
  }

  /* =========================
     13. App 6：訊息 + 區間整理儲存重要事件 + 重要事件編輯器
     ========================= */
  function openImportantEventsEditor() {
    openSheet('晏聿的重要事件記錄', (body) => {
      const renderList = () => {
        body.innerHTML = `
          <div class="ph-card">
            <div class="ph-card-title">手動新增一則重要事件</div>
            <textarea class="ph-textarea" id="phNewEventInput" rows="2" placeholder="輸入想讓晏聿記住的事..."></textarea>
            <button class="ph-btn primary sm" type="button" id="phAddEventBtn" style="margin-top:8px;">新增事件</button>
          </div>
          <div id="phEventsListWrap">
            ${importantEvents.length === 0
              ? '<div class="ph-muted" style="text-align:center; padding:16px 0;">還沒有重要事件紀錄，可以在訊息裡點「儲存」挑選一段對話自動整理。</div>'
              : importantEvents.map((ev) => `
                <div class="ph-card" data-ev-card="${ev.id}">
                  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                    <span class="ph-muted" style="font-size:11px;">${escapeHtml(ev.date || '')} · ${ev.source === 'messages' ? '來自訊息' : '手動紀錄'}</span>
                    <button class="ph-btn sm danger" type="button" data-del-ie="${ev.id}">刪除</button>
                  </div>
                  <textarea class="ph-textarea" rows="2" data-edit-ie="${ev.id}">${escapeHtml(ev.summary)}</textarea>
                  <div style="display:flex; justify-content:flex-end; margin-top:6px;">
                    <button class="ph-btn sm soft" type="button" data-save-ie="${ev.id}">儲存修改</button>
                  </div>
                </div>
              `).join('')}
          </div>
        `;

        body.querySelector('#phAddEventBtn').addEventListener('click', () => {
          const txt = body.querySelector('#phNewEventInput').value.trim();
          if (!txt) return;
          importantEvents.unshift({
            id: uid('evt'),
            date: formatDateYMD(new Date()),
            summary: txt,
            source: 'manual',
            createdAt: Date.now()
          });
          saveJSON(KEYS.events, importantEvents);
          app.emit('yanyu:events_change', importantEvents);
          app.showToast('已加入重要事件');
          renderList();
        });

        body.querySelectorAll('[data-save-ie]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.saveIe;
            const ta = body.querySelector(`[data-edit-ie="${id}"]`);
            const target = importantEvents.find((x) => x.id === id);
            if (target && ta) {
              target.summary = ta.value.trim();
              saveJSON(KEYS.events, importantEvents);
              app.emit('yanyu:events_change', importantEvents);
              app.showToast('已儲存修改');
            }
          });
        });

        body.querySelectorAll('[data-del-ie]').forEach((btn) => {
          btn.addEventListener('click', () => {
            importantEvents = importantEvents.filter((x) => x.id !== btn.dataset.delIe);
            saveJSON(KEYS.events, importantEvents);
            app.emit('yanyu:events_change', importantEvents);
            app.showToast('已刪除該事件');
            renderList();
          });
        });
      };

      renderList();
    });
  }

  async function summarizeSelectedRange(startIdx, endIdx) {
    const min = Math.min(startIdx, endIdx);
    const max = Math.max(startIdx, endIdx);
    const slice = messages.slice(min, max + 1);
    if (!slice.length) return;

    const transcript = slice
      .map((m) => `${m.sender === 'me' ? '霽初' : '晏聿'}：${m.text || (m.imageKey ? '[傳送了一張圖片]' : '')}`)
      .join('\n');

    let summary = '';
    if (window.CabinYanyu && typeof window.CabinYanyu.summarizeEvent === 'function') {
      try { summary = await window.CabinYanyu.summarizeEvent(transcript); } catch {}
    }

    if (!summary && app.getApiConfig().apiKey) {
      try {
        summary = await app.callAI({
          systemPrompt: '請把以下霽初與晏聿的對話片段，整理成一到兩句簡潔、有重點的「重要事件備忘」（第三人稱或晏聿視角皆可，不要條列、不要超過70字），方便日後回憶。',
          messages: [{ role: 'user', content: transcript }],
          temperature: 0.4
        });
      } catch {}
    }

    if (!summary) {
      const compact = slice.map((m) => m.text).filter(Boolean).join('；');
      summary = compact.length > 68 ? `${compact.slice(0, 68)}...` : (compact || '兩人傳了照片聊了一陣子。');
    }

    importantEvents.unshift({
      id: uid('evt'),
      date: formatDateYMD(new Date()),
      summary: summary.trim(),
      source: 'messages',
      createdAt: Date.now()
    });
    saveJSON(KEYS.events, importantEvents);
    app.emit('yanyu:events_change', importantEvents);

    msgUi.selectMode = false;
    msgUi.rangeStart = null;
    msgUi.rangeEnd = null;
    app.showToast('已整理成重要事件並存入記憶');
    renderMessagesApp();
    openImportantEventsEditor();
  }

  async function requestYanyuMessageReply(userText, hasImage) {
    if (window.CabinYanyu && typeof window.CabinYanyu.replyToPhoneMessage === 'function') {
      try {
        return await window.CabinYanyu.replyToPhoneMessage({
          text: userText,
          hasImage,
          history: messages.slice(-14),
          presence: app.getPresence()
        });
      } catch {}
    }

    const cfg = app.getApiConfig();
    if (!cfg.apiKey) {
      return '（還沒在主畫面設定 API Key，之後設定好並接上 yanyu.js 就能直接回覆你。）';
    }

    const p = app.getPresence();
    const recentEvents = importantEvents.slice(0, 6).map((e) => `- ${e.date}: ${e.summary}`).join('\n');
    const history = messages.slice(-12).map((m) => ({
      role: m.sender === 'me' ? 'user' : 'assistant',
      content: m.text || (m.imageKey ? '[傳了一張照片]' : '')
    }));

    return await app.callAI({
      systemPrompt: `你是晏聿，35歲，霽初的年上伴侶，溫柔引導、理性高情商。現在你們正用手機傳訊息（霽初狀態：${p.jichu?.location || '未知'}；晏聿狀態：${p.yanyu?.location || '未知'}）。請用自然像真人傳手機訊息的簡短語氣回覆，不要長篇大論。\n重要記憶：\n${recentEvents || '暫無'}`,
      messages: history,
      temperature: 0.85
    });
  }

  async function renderMessagesApp(scrollToBottom = true) {
    const p = app.getPresence();
    const statusHint = (p.jichu?.mode === 'home' && p.yanyu?.mode === 'home')
      ? '兩人都在家裡 · 也可以傳訊息留話'
      : `霽初：${p.jichu?.location || '在家'} ｜ 晏聿：${p.yanyu?.location || '在家'}`;

    const minSel = msgUi.rangeStart !== null && msgUi.rangeEnd !== null ? Math.min(msgUi.rangeStart, msgUi.rangeEnd) : -1;
    const maxSel = msgUi.rangeStart !== null && msgUi.rangeEnd !== null ? Math.max(msgUi.rangeStart, msgUi.rangeEnd) : -1;
    const selCount = minSel >= 0 ? (maxSel - minSel + 1) : 0;

    phAppView.innerHTML = `
      <div class="ph-nav">
        <button class="ph-nav-btn" type="button" id="phBackHome">‹ 主畫面</button>
        <div class="ph-nav-title">晏聿</div>
        <div class="ph-nav-right">
          <button class="ph-nav-btn" type="button" id="phToggleSelectBtn">${msgUi.selectMode ? '取消' : '儲存'}</button>
          <button class="ph-nav-btn" type="button" id="phOpenEventsBtn" title="晏聿的重要事件記錄">記憶</button>
        </div>
      </div>

      <div class="ph-msg-wrap">
        <div class="ph-msg-status-bar">
          <span>${escapeHtml(statusHint)}</span>
          ${msgUi.selectMode ? '<span style="color:var(--ph-accent);">請點頭尾兩則對話</span>' : ''}
        </div>

        <div class="ph-msg-list" id="phMsgList"></div>

        ${msgUi.selectMode ? `
          <div class="ph-select-bar">
            <div style="font-size:12px;">
              ${selCount > 0 ? `已選第 ${minSel + 1} ～ ${maxSel + 1} 則（共 ${selCount} 則）` : '先點起始那則，再點結束那則'}
            </div>
            <button class="ph-btn primary sm" type="button" id="phConfirmSaveRange" ${selCount === 0 || msgUi.summarizing ? 'disabled' : ''}>
              ${msgUi.summarizing ? '整理中...' : '存為重要事件'}
            </button>
          </div>
        ` : `
          <div class="ph-msg-inputbar">
            <label class="ph-btn sm" style="cursor:pointer; padding:8px 10px;" title="傳送圖片">
              ＋圖
              <input type="file" id="phMsgImgInput" accept="image/*" hidden />
            </label>
            <input class="ph-input" id="phMsgInput" type="text" placeholder="傳訊息給晏聿..." style="flex:1; padding:9px 12px;" />
            <button class="ph-btn primary sm" type="button" id="phMsgSendBtn" style="padding:9px 14px;" ${msgUi.sending ? 'disabled' : ''}>傳送</button>
          </div>
        `}
      </div>
    `;

    document.getElementById('phBackHome').addEventListener('click', leaveCurrentApp);
    document.getElementById('phOpenEventsBtn').addEventListener('click', openImportantEventsEditor);
    document.getElementById('phToggleSelectBtn').addEventListener('click', () => {
      msgUi.selectMode = !msgUi.selectMode;
      msgUi.rangeStart = null;
      msgUi.rangeEnd = null;
      renderMessagesApp(false);
    });

    const listEl = document.getElementById('phMsgList');
    for (let i = 0; i < messages.length; i++) {
      const m = messages[i];
      const isSelected = msgUi.selectMode && minSel >= 0 && i >= minSel && i <= maxSel;
      const item = document.createElement('div');
      item.className = `ph-msg-item ${m.sender === 'me' ? 'me' : 'yanyu'} ${msgUi.selectMode ? 'selectable' : ''} ${isSelected ? 'selected' : ''}`;
      item.dataset.idx = String(i);

      let imgHtml = '';
      if (m.imageKey) {
        const src = await getImageAsset(m.imageKey);
        if (src) imgHtml = `<img class="ph-msg-img" src="${src}" alt="圖片訊息" />`;
      }

      item.innerHTML = `
        ${imgHtml}
        ${m.text ? `<div class="ph-bubble">${escapeHtml(m.text)}</div>` : ''}
        <div class="ph-msg-meta">
          <span>#${i + 1} · ${formatTimeHM(m.time)}</span>
          ${!msgUi.selectMode ? `<button class="ph-msg-del-btn" type="button" data-del-msg="${m.id}">刪除</button>` : ''}
        </div>
      `;

      if (msgUi.selectMode) {
        item.addEventListener('click', () => {
          if (msgUi.rangeStart === null) {
            msgUi.rangeStart = i;
            msgUi.rangeEnd = i;
          } else if (msgUi.rangeStart === msgUi.rangeEnd && i !== msgUi.rangeStart) {
            msgUi.rangeEnd = i;
          } else {
            msgUi.rangeStart = i;
            msgUi.rangeEnd = i;
          }
          renderMessagesApp(false);
        });
      }

      listEl.appendChild(item);
    }

    if (scrollToBottom) {
      requestAnimationFrame(() => {
        listEl.scrollTop = listEl.scrollHeight;
      });
    }

    if (msgUi.selectMode) {
      document.getElementById('phConfirmSaveRange')?.addEventListener('click', async () => {
        if (minSel < 0 || msgUi.summarizing) return;
        msgUi.summarizing = true;
        renderMessagesApp(false);
        try {
          await summarizeSelectedRange(minSel, maxSel);
        } finally {
          msgUi.summarizing = false;
        }
      });
      return;
    }

    // 單則刪除訊息
    listEl.querySelectorAll('[data-del-msg]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = btn.dataset.delMsg;
        const idx = messages.findIndex((m) => m.id === id);
        if (idx >= 0) {
          const [removed] = messages.splice(idx, 1);
          if (removed.imageKey) await deleteImageAsset(removed.imageKey);
          saveJSON(KEYS.messages, messages);
          renderMessagesApp(false);
        }
      });
    });

    async function sendUserMessage(text, imageKey = '') {
      if (!text && !imageKey) return;
      const myMsg = {
        id: uid('msg'),
        sender: 'me',
        text,
        imageKey,
        time: Date.now()
      };
      messages.push(myMsg);
      saveJSON(KEYS.messages, messages);
      app.emit('phone:message_sent', myMsg);

      msgUi.sending = true;
      await renderMessagesApp(true);

      try {
        const reply = await requestYanyuMessageReply(text, Boolean(imageKey));
        if (reply) {
          const yMsg = {
            id: uid('msg'),
            sender: 'yanyu',
            text: reply,
            imageKey: '',
            time: Date.now()
          };
          messages.push(yMsg);
          saveJSON(KEYS.messages, messages);
          if (!isPhoneOpen || activeApp !== 'messages') {
            setPhoneUnreadCount(unreadCount + 1);
          }
        }
      } catch (err) {
        app.showToast(`回覆失敗：${err.message}`);
      } finally {
        msgUi.sending = false;
        if (activeApp === 'messages') renderMessagesApp(true);
      }
    }

    const inputEl = document.getElementById('phMsgInput');
    document.getElementById('phMsgSendBtn').addEventListener('click', () => {
      const text = inputEl.value.trim();
      if (!text) return;
      inputEl.value = '';
      sendUserMessage(text);
    });

    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        const text = inputEl.value.trim();
        if (!text) return;
        inputEl.value = '';
        sendUserMessage(text);
      }
    });

    document.getElementById('phMsgImgInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const imageKey = `phone_msg_img_${uid('img')}`;
        const dataUrl = await compressImageToDataUrl(file, 960, 0.8);
        await saveImageAsset(imageKey, dataUrl);
        await sendUserMessage('', imageKey);
      } catch {
        app.showToast('圖片傳送失敗');
      } finally {
        e.target.value = '';
      }
    });
  }

  /* =========================
     14. 註冊模組與對外接口（給 yanyu.js / outside.js / status.js 使用）
     ========================= */
  app.registerModule('phone', {
    title: '手機',
    open(_mount, { params, close }) {
      close();
      openPhone(params?.app || null);
    }
  });

  app.on('env:change', () => {
    if (isPhoneOpen) updatePhoneHomeWidget();
  });

  app.on('presence:change', () => {
    if (isPhoneOpen) updatePhoneHomeWidget();
  });

  setInterval(() => {
    if (isPhoneOpen) updatePhoneHomeWidget();
  }, 30000);

  window.CabinPhone = {
    open: openPhone,
    close: closePhone,
    openApp,
    syncBadges: syncAllPhoneBadges,
    getUnreadCount: () => unreadCount,
    setUnreadCount: setPhoneUnreadCount,

    // 讓 yanyu.js 主動發訊息並亮起全場景手機提示紅點
    receiveYanyuMessage({ text = '', imageKey = '', markUnread = true } = {}) {
      if (!text && !imageKey) return null;
      const msg = {
        id: uid('msg'),
        sender: 'yanyu',
        text,
        imageKey,
        time: Date.now()
      };
      messages.push(msg);
      saveJSON(KEYS.messages, messages);

      if (isPhoneOpen && activeApp === 'messages') {
        renderMessagesApp(true);
      } else if (markUnread) {
        setPhoneUnreadCount(unreadCount + 1);
      }
      app.emit('phone:message_received', msg);
      return msg;
    },

    // 讓 yanyu.js 讀取記帳、行事曆、耳環、訊息與重要事件
    getExpenses: (ym) => (ym ? getMonthExpenseStats(ym) : { all: [...expenses], currentMonth: getMonthExpenseStats(formatMonthYM(new Date())) }),
    getCalendarEvents: (dateStr) => (dateStr ? calendarEvents.filter((e) => e.date === dateStr) : [...calendarEvents]),
    getEarrings: () => [...earrings],
    getMessages: (limit = 20) => messages.slice(-limit),
    getImportantEvents: () => [...importantEvents],
    addImportantEvent(summary, source = 'yanyu') {
      if (!summary) return;
      importantEvents.unshift({
        id: uid('evt'),
        date: formatDateYMD(new Date()),
        summary: String(summary).trim(),
        source,
        createdAt: Date.now()
      });
      saveJSON(KEYS.events, importantEvents);
      app.emit('yanyu:events_change', importantEvents);
    },
    openImportantEvents() {
      if (!isPhoneOpen) openPhone('messages');
      openImportantEventsEditor();
    }
  };

  /* =========================
     15. 初始化啟動
     ========================= */
  applyPhoneTheme();
  applyPhoneWallpaper();
  syncAllPhoneBadges();
})();
