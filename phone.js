(() => {
  const app = window.CabinApp;
  if (!app) {
    console.warn('phone.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 主題配色與共用工具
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
      return raw ? JSON.parse(raw) : fallback;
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
    const div = document.createElement('div');
    div.textContent = String(str ?? '');
    return div.innerHTML
      .replace(/"/g, '\u0026quot;')
      .replace(/'/g, '\u0026#39;');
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
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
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
     2. 注入手機外殼與共用 CSS
     ========================= */
  const oldStyle = document.getElementById('phone-shell-styles');
  if (oldStyle) oldStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'phone-shell-styles';
  styleEl.textContent = `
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
    }
    .ph-global-badge.show { display: inline-block; }
    .ph-global-badge.corner { top: -5px; right: -5px; left: auto; }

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
      display: none;
      flex-direction: column;
      overflow: hidden;
    }
    .ph-overlay.open {
      display: flex;
    }

    .ph-wallpaper {
      position: absolute;
      inset: 0;
      background-color: #000000;
      background-size: cover;
      background-position: center;
      z-index: 0;
      pointer-events: none;
    }
    .ph-wallpaper-scrim {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(0, 0, 0, 0.34) 0%, rgba(0, 0, 0, 0.08) 40%, rgba(0, 0, 0, 0.36) 100%);
      z-index: 1;
      pointer-events: none;
    }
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

    .ph-statusbar {
      position: relative;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: calc(18px + env(safe-area-inset-top, 0px)) 20px 10px;
      font-size: 14px;
      font-weight: 600;
      z-index: 30;
    }
    .ph-status-left { display: flex; align-items: center; gap: 10px; }
    .ph-putdown-btn {
      position: relative;
      z-index: 31;
      border: 1px solid rgba(255, 255, 255, 0.28);
      background: rgba(255, 255, 255, 0.16);
      color: #fff;
      font-size: 12px;
      font-weight: 500;
      padding: 6px 12px;
      border-radius: 999px;
      cursor: pointer;
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
    }
    .ph-putdown-btn:active {
      transform: scale(0.95);
      background: rgba(255, 255, 255, 0.28);
    }
    .ph-status-right { display: flex; align-items: center; gap: 6px; font-size: 12px; opacity: 0.92; }
    .ph-battery {
      width: 22px; height: 11px;
      border: 1.5px solid rgba(255, 255, 255, 0.85);
      border-radius: 3px; padding: 1.5px;
      position: relative; display: inline-flex; align-items: center;
    }
    .ph-battery::after {
      content: ""; position: absolute; right: -3.5px;
      width: 2px; height: 5px; border-radius: 0 1px 1px 0;
      background: rgba(255, 255, 255, 0.8);
    }
    .ph-battery-fill { width: 82%; height: 100%; border-radius: 1.5px; background: #fff; }

    .ph-stage-body {
      position: relative;
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .ph-home {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 12px 22px 10px;
      overflow-y: auto;
    }
    .ph-home-top { display: flex; flex-direction: column; gap: 22px; }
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
    .ph-widget-date { font-size: 12px; color: var(--ph-accent); font-weight: 600; letter-spacing: 0.06em; }
    .ph-widget-bigday { font-size: 26px; font-weight: 600; margin-top: 2px; }
    .ph-widget-sub { font-size: 12px; color: rgba(255, 255, 255, 0.72); margin-top: 4px; }

    .ph-app-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px 14px; justify-items: center; }
    .ph-app-btn {
      position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px;
      background: transparent; border: none; padding: 0; color: #fff; cursor: pointer; width: 66px;
    }
    .ph-app-btn:active .ph-app-icon { transform: scale(0.9); filter: brightness(0.9); }
    .ph-app-icon {
      position: relative; width: 58px; height: 58px; border-radius: 15px;
      background: var(--ph-icon-bg); color: var(--ph-icon-fg);
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.45);
      transition: transform 0.16s ease;
    }
    .ph-app-icon svg { width: 28px; height: 28px; stroke: currentColor; fill: none; stroke-width: 1.85; stroke-linecap: round; stroke-linejoin: round; }
    .ph-app-name { font-size: 11px; text-shadow: 0 1px 4px rgba(0, 0, 0, 0.78); white-space: nowrap; }

    .ph-icon-badge {
      position: absolute; top: -5px; right: -5px;
      min-width: 20px; height: 20px; padding: 0 5px; border-radius: 999px;
      background: #ff3b30; color: #fff; font-size: 11px; font-weight: 700;
      line-height: 20px; text-align: center; display: none;
    }
    .ph-icon-badge.show { display: inline-block; }

    .ph-dock-wrap { display: flex; flex-direction: column; align-items: center; gap: 12px; margin-top: 16px; }
    .ph-dock {
      width: 100%; padding: 12px 16px; border-radius: 26px;
      background: rgba(255, 255, 255, 0.14);
      border: 1px solid rgba(255, 255, 255, 0.16);
      backdrop-filter: blur(22px);
      -webkit-backdrop-filter: blur(22px);
      display: flex; justify-content: space-around; align-items: center;
    }
    .ph-dock .ph-app-name { display: none; }
    .ph-dock .ph-app-btn { width: auto; }

    .ph-homebar-wrap {
      position: relative;
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      padding: 8px 16px calc(12px + env(safe-area-inset-bottom, 0px));
      z-index: 30;
    }
    .ph-homebar-btn {
      border: none;
      background: rgba(255, 255, 255, 0.12);
      color: rgba(255, 255, 255, 0.86);
      font-size: 12px;
      font-family: inherit;
      letter-spacing: 0.08em;
      padding: 6px 26px;
      border-radius: 999px;
      cursor: pointer;
    }
    .ph-homebar-btn:active {
      background: rgba(255, 255, 255, 0.24);
    }

    .ph-app-view {
      position: absolute;
      inset: 0;
      z-index: 8;
      background: #121216;
      display: none;
      flex-direction: column;
      border-radius: 18px 18px 0 0;
      overflow: hidden;
    }
    .ph-app-view.open { display: flex; }
    .ph-nav {
      flex-shrink: 0; display: flex; align-items: center; justify-content: space-between;
      padding: 8px 14px 10px; border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      background: rgba(18, 18, 22, 0.92); min-height: 46px;
    }
    .ph-nav-btn {
      background: transparent; border: none; color: var(--ph-accent);
      font-size: 14px; font-family: inherit; cursor: pointer; padding: 4px 6px;
      display: inline-flex; align-items: center; gap: 4px;
    }
    .ph-nav-title { font-size: 16px; font-weight: 600; }
    .ph-nav-right { display: flex; align-items: center; gap: 6px; }
    .ph-content { flex: 1; overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 14px 16px 24px; }

    /* 各小 App 共用元件樣式 */
    .ph-card {
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.09);
      border-radius: 16px; padding: 14px; margin-bottom: 14px;
    }
    .ph-card-title { font-size: 12px; color: var(--ph-accent); font-weight: 600; letter-spacing: 0.06em; margin: 0 0 10px 0; }
    .ph-btn {
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.08);
      color: #f7f5f2; padding: 9px 14px; border-radius: 12px;
      font-size: 13px; font-family: inherit; cursor: pointer;
    }
    .ph-btn:active { transform: scale(0.97); }
    .ph-btn.primary { background: var(--ph-accent-strong); border-color: var(--ph-accent); color: #16141a; font-weight: 600; }
    .ph-btn.soft { background: var(--ph-soft); border-color: var(--ph-accent); color: var(--ph-accent); }
    .ph-btn.danger { border-color: rgba(255, 105, 97, 0.45); color: #ff9c96; }
    .ph-btn.sm { padding: 5px 10px; font-size: 12px; border-radius: 9px; }
    .ph-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .ph-input, .ph-select, .ph-textarea {
      width: 100%; padding: 10px 12px; border-radius: 11px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(0, 0, 0, 0.36); color: #fff;
      font-size: 14px; font-family: inherit; outline: none;
    }
    .ph-input:focus, .ph-textarea:focus { border-color: var(--ph-accent); }
    .ph-muted { font-size: 12px; color: rgba(255, 255, 255, 0.56); line-height: 1.6; }
    .ph-month-tabs { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; margin-bottom: 14px; }
    .ph-month-tab {
      padding: 8px 4px; border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(255, 255, 255, 0.04);
      color: rgba(255, 255, 255, 0.72); font-size: 12px; cursor: pointer; text-align: center;
    }
    .ph-month-tab.active { background: var(--ph-soft); border-color: var(--ph-accent); color: #fff; font-weight: 600; }
    .ph-list-row {
      display: flex; justify-content: space-between; align-items: center; gap: 10px;
      padding: 10px 0; border-bottom: 1px solid rgba(255, 255, 255, 0.07);
    }
    .ph-list-row:last-child { border-bottom: none; }

    /* 手機內部共用底部 Sheet 彈窗 */
    .ph-sheet-backdrop {
      position: absolute; inset: 0; z-index: 20;
      background: rgba(0, 0, 0, 0.68);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      display: none; align-items: flex-end; justify-content: center;
    }
    .ph-sheet-backdrop.open { display: flex; }
    .ph-sheet {
      width: 100%; max-height: 82%; background: #1a1a20;
      border-top: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 22px 22px 0 0; display: flex; flex-direction: column; overflow: hidden;
    }
    .ph-sheet-head {
      display: flex; justify-content: space-between; align-items: center;
      padding: 14px 16px; border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .ph-sheet-body { padding: 14px 16px 24px; overflow-y: auto; -webkit-overflow-scrolling: touch; }
    /* 打開任一 App 時：隱藏手機狀態列與底部按鈕，讓 App 變成滿版全螢幕 */
    .ph-overlay.app-open .ph-statusbar,
    .ph-overlay.app-open .ph-homebar-wrap {
      display: none;
    }

    .ph-overlay.app-open .ph-app-view {
      border-radius: 0;
    }

    /* 幫頂部導覽列補上 iPhone 瀏海／動態島的安全距離，才不會擋到「‹ 主畫面」 */
    .ph-overlay.app-open .ph-nav {
      padding-top: calc(10px + env(safe-area-inset-top, 0px));
    }

    /* 底部內容區補一點安全留白，滑到底比較好按 */
    .ph-overlay.app-open .ph-content {
      padding-bottom: calc(24px + env(safe-area-inset-bottom, 0px));
    }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     3. 建立手機桌面 DOM
     ========================= */
  const oldOverlay = document.getElementById('virtualPhoneOverlay');
  if (oldOverlay) oldOverlay.remove();

  const phoneOverlay = document.createElement('div');
  phoneOverlay.id = 'virtualPhoneOverlay';
  phoneOverlay.className = 'ph-overlay';
  phoneOverlay.innerHTML = `
    <div class="ph-wallpaper" id="phWallpaper"></div>
    <div class="ph-wallpaper-scrim"></div>

    <div class="ph-shell">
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

      <div class="ph-stage-body">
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

            <div class="ph-app-grid">
              <button class="ph-app-btn" type="button" data-open-app="earrings">
                <span class="ph-app-icon">
                  <svg viewBox="0 0 24 24"><path d="M12 3a3 3 0 0 1 3 3c0 1.4-1 2.2-1.8 3.2L12 11l-1.2-1.8C10 8.2 9 7.4 9 6a3 3 0 0 1 3-3z"/><path d="M12 11v3"/><polygon points="12 14 15.5 17.5 12 21 8.5 17.5 12 14"/></svg>
                </span>
                <span class="ph-app-name">耳環挑選</span>
              </button>

              <button class="ph-app-btn" type="button" data-open-app="expenses">
                <span class="ph-app-icon">
                  <svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18"/><path d="M7 15h4"/></svg>
                </span>
                <span class="ph-app-name">記帳</span>
              </button>

              <button class="ph-app-btn" type="button" data-open-app="calendar">
                <span class="ph-app-icon">
                  <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                </span>
                <span class="ph-app-name">行事曆</span>
              </button>

              <button class="ph-app-btn" type="button" data-open-app="settings">
                <span class="ph-app-icon">
                  <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                </span>
                <span class="ph-app-name">設定</span>
              </button>
              <button class="ph-app-btn" type="button" data-open-app="map">
             <span class="ph-app-icon">
               <svg viewBox="0 0 24 24"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>
             </span>
             <span class="ph-app-name">地圖</span>
           </button>
            </div>
          </div>

          <div class="ph-dock-wrap">
            <div class="ph-dock">
              <button class="ph-app-btn" type="button" data-open-app="messages" aria-label="訊息">
                <span class="ph-app-icon">
                  <svg viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
                  <span class="ph-icon-badge ph-msg-app-badge">0</span>
                </span>
                <span class="ph-app-name">訊息</span>
              </button>

              <button class="ph-app-btn" type="button" data-open-app="video" aria-label="視訊">
                <span class="ph-app-icon">
                  <svg viewBox="0 0 24 24"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2.5"/></svg>
                </span>
                <span class="ph-app-name">視訊</span>
              </button>

              <button class="ph-app-btn" type="button" data-open-app="earrings" aria-label="耳環">
                <span class="ph-app-icon">
                  <svg viewBox="0 0 24 24"><path d="M12 3a3 3 0 0 1 3 3c0 1.4-1 2.2-1.8 3.2L12 11l-1.2-1.8C10 8.2 9 7.4 9 6a3 3 0 0 1 3-3z"/><path d="M12 11v3"/><polygon points="12 14 15.5 17.5 12 21 8.5 17.5 12 14"/></svg>
                </span>
                <span class="ph-app-name">耳環</span>
              </button>

              <button class="ph-app-btn" type="button" data-open-app="settings" aria-label="設定">
                <span class="ph-app-icon">
                  <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                </span>
                <span class="ph-app-name">設定</span>
              </button>
            </div>
          </div>
        </div>

        <div class="ph-app-view" id="phAppView"></div>

        <div class="ph-sheet-backdrop" id="phSheetBackdrop">
          <div class="ph-sheet">
            <div class="ph-sheet-head">
              <strong id="phSheetTitle" style="font-size:15px;">標題</strong>
              <button class="ph-nav-btn" type="button" id="phSheetClose">關閉</button>
            </div>
            <div class="ph-sheet-body" id="phSheetBody"></div>
          </div>
        </div>
      </div>

      <div class="ph-homebar-wrap">
        <button class="ph-homebar-btn" id="phHomeBarBtn" type="button">收起手機</button>
      </div>
    </div>
  `;
  document.body.appendChild(phoneOverlay);

  /* =========================
     4. 外殼核心邏輯與小 App 掛載機制
     ========================= */
  const subApps = new Map();
  let isPhoneOpen = false;
  let activeApp = null;
  let unreadCount = Number(localStorage.getItem(KEYS.unread) || 0) || 0;

  const phWallpaper = document.getElementById('phWallpaper');
  const phClock = document.getElementById('phClock');
  const phAppView = document.getElementById('phAppView');
  const phSheetBackdrop = document.getElementById('phSheetBackdrop');
  const phSheetTitle = document.getElementById('phSheetTitle');
  const phSheetBody = document.getElementById('phSheetBody');
  const phHomeBarBtn = document.getElementById('phHomeBarBtn');

  function updateBottomBarLabel() {
    if (phHomeBarBtn) {
      phHomeBarBtn.textContent = activeApp ? '回手機主畫面' : '收起手機';
    }
  }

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

  function applyPhoneTheme() {
    const settings = Object.assign({ theme: 'lavender' }, loadJSON(KEYS.settings, {}));
    const t = THEMES[settings.theme] || THEMES.lavender;
    phoneOverlay.style.setProperty('--ph-accent', t.accent);
    phoneOverlay.style.setProperty('--ph-accent-strong', t.accentStrong);
    phoneOverlay.style.setProperty('--ph-soft', t.soft);
    phoneOverlay.style.setProperty('--ph-icon-bg', t.iconBg);
    phoneOverlay.style.setProperty('--ph-icon-fg', t.iconFg);
    phoneOverlay.style.setProperty('--ph-bubble-me', t.bubbleMe);
  }

  async function applyPhoneWallpaper() {
    const settings = Object.assign({ hasWallpaper: false }, loadJSON(KEYS.settings, {}));
    if (!settings.hasWallpaper) {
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
    const env = app.getEnvState ? app.getEnvState() : { weather: 'clear' };
    const mins = typeof env.minutes === 'number' ? env.minutes : (new Date().getHours() * 60 + new Date().getMinutes());
    phClock.textContent = `${pad2(Math.floor(mins / 60) % 24)}:${pad2(Math.floor(mins % 60))}`;

    const now = new Date();
    const weekdays = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
    document.getElementById('phWidgetMonth').textContent = `${now.getFullYear()}年${now.getMonth() + 1}月 · ${weekdays[now.getDay()]}`;
    document.getElementById('phWidgetDay').textContent = `${now.getDate()}日`;

    const cal = loadJSON(KEYS.calendar, []);
    const todayStr = formatDateYMD(now);
    const todayEvts = Array.isArray(cal)
      ? cal.filter((e) => e.date === todayStr).sort((a, b) => (a.time || '').localeCompare(b.time || ''))
      : [];
    const nextEl = document.getElementById('phWidgetNextEvent');
    if (todayEvts.length) {
      const first = todayEvts[0];
      nextEl.textContent = `今天 ${first.time ? first.time + ' ' : ''}${first.title}${todayEvts.length > 1 ? ` 等 ${todayEvts.length} 項` : ''}`;
    } else {
      nextEl.textContent = '今天暫時沒有排定行程';
    }

    const p = app.getPresence ? app.getPresence() : { jichu: { mode: 'home' } };
    const jMap = { home: '在家中', away: '獨自外出中', together: '和晏聿出門中' };
    document.getElementById('phWidgetPresence').textContent = jMap[p.jichu?.mode] || '在家中';
    const wMap = { clear: '晴朗', rain: '細雨', fog: '微霧', snow: '飄雪' };
    document.getElementById('phWidgetWeather').textContent = wMap[env.weather] || '晴朗';
  }

  function syncAllPhoneBadges() {
    const selectors = '[data-module="phone"], #brHotspotNightstand, [data-phone-trigger]';
    document.querySelectorAll(selectors).forEach((el) => {
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
      let badge = el.querySelector(':scope > .ph-global-badge');
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'ph-global-badge';
        if (!el.classList.contains('hotspot')) badge.classList.add('corner');
        el.appendChild(badge);
      }
      badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
      badge.classList.toggle('show', unreadCount > 0);
    });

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

  function leaveCurrentApp() {
    if (activeApp) {
      const handler = subApps.get(activeApp);
      if (handler && typeof handler.onClose === 'function') {
        try { handler.onClose(); } catch (e) { console.error(e); }
      }
    }
    closeSheet();
    activeApp = null;
    phAppView.classList.remove('open');
    phoneOverlay.classList.remove('app-open');
    phAppView.innerHTML = '';
    updateBottomBarLabel();
    try { updatePhoneHomeWidget(); } catch {}
  }

  function openApp(name) {
    if (activeApp && activeApp !== name) leaveCurrentApp();
    closeSheet();
    activeApp = name;
    phAppView.classList.add('open');
    phoneOverlay.classList.add('app-open');
    updateBottomBarLabel();

    const handler = subApps.get(name);
    if (handler && typeof handler.render === 'function') {
      handler.render(phAppView);
    } else {
      phAppView.innerHTML = `
        <div class="ph-nav">
          <button class="ph-nav-btn" type="button" id="phFallbackBack">‹ 主畫面</button>
          <div class="ph-nav-title">${escapeHtml(name)}</div>
          <div style="width:52px;"></div>
        </div>
        <div class="ph-content">
          <div class="ph-card" style="text-align:center; padding:24px 14px;">
            <div class="ph-muted">這個 App 的檔案（<code>phone_${escapeHtml(name)}.js</code>）還沒上傳到 GitHub 喔。</div>
          </div>
        </div>
      `;
      document.getElementById('phFallbackBack')?.addEventListener('click', leaveCurrentApp);
    }
  }

  function openPhone(initialApp = null) {
    isPhoneOpen = true;
    phoneOverlay.style.display = 'flex';
    phoneOverlay.classList.add('open');
    try {
      applyPhoneTheme();
      applyPhoneWallpaper();
      updatePhoneHomeWidget();
      syncAllPhoneBadges();
      updateBottomBarLabel();
      if (initialApp) openApp(initialApp);
    } catch (e) {
      console.error('openPhone error:', e);
    }
  }

  function closePhone() {
    isPhoneOpen = false;
    phoneOverlay.classList.remove('open');
    phoneOverlay.style.display = 'none';
    try {
      leaveCurrentApp();
    } catch (e) {
      console.error('closePhone error:', e);
    }
  }

  document.getElementById('phPutDownBtn').addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    closePhone();
  });

  phHomeBarBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (activeApp) leaveCurrentApp();
    else closePhone();
  });

  phoneOverlay.querySelectorAll('[data-open-app]').forEach((btn) => {
    btn.addEventListener('click', () => openApp(btn.dataset.openApp));
  });

  app.registerModule('phone', {
    title: '手機',
    open(_mount, { params, close }) {
      close();
      openPhone(params?.app || null);
    }
  });

  app.on('env:change', () => { if (isPhoneOpen) updatePhoneHomeWidget(); });
  app.on('presence:change', () => { if (isPhoneOpen) updatePhoneHomeWidget(); });
  setInterval(() => { if (isPhoneOpen) updatePhoneHomeWidget(); }, 30000);

  /* =========================
     5. 開放給 6 個小 App 與 yanyu.js 使用的共用核心
     ========================= */
  window.CabinPhone = {
    THEMES,
    KEYS,
    registerApp(name, handler) {
      subApps.set(name, handler);
    },
    open: openPhone,
    close: closePhone,
    openApp,
    leaveApp: leaveCurrentApp,
    isOpen: () => isPhoneOpen,
    getActiveApp: () => activeApp,
    openSheet,
    closeSheet,
    applyTheme: applyPhoneTheme,
    applyWallpaper: applyPhoneWallpaper,
    updateWidget: updatePhoneHomeWidget,
    syncBadges: syncAllPhoneBadges,
    getUnreadCount: () => unreadCount,
    setUnreadCount: setPhoneUnreadCount,

    loadJSON,
    saveJSON,
    uid,
    escapeHtml,
    pad2,
    formatTimeHM,
    formatDateYMD,
    formatMonthYM,
    getAllowedMonths,
    compressImageToDataUrl,
    saveImageAsset,
    getImageAsset,
    deleteImageAsset,

    getExpenses: (ym) => {
      const list = loadJSON(KEYS.expenses, []);
      if (!ym) return list;
      return list.filter((e) => (e.date || '').startsWith(ym));
    },
    getCalendarEvents: (dateStr) => {
      const list = loadJSON(KEYS.calendar, []);
      return dateStr ? list.filter((e) => e.date === dateStr) : list;
    },
    getEarrings: () => loadJSON(KEYS.earrings, []),
    getMessages: (limit = 20) => loadJSON(KEYS.messages, []).slice(-limit),
    getImportantEvents: () => loadJSON(KEYS.events, []),
    addImportantEvent(summary, source = 'yanyu') {
      if (!summary) return;
      const list = loadJSON(KEYS.events, []);
      list.unshift({
        id: uid('evt'),
        date: formatDateYMD(new Date()),
        summary: String(summary).trim(),
        source,
        createdAt: Date.now()
      });
      saveJSON(KEYS.events, list);
      app.emit('yanyu:events_change', list);
    }
  };

  applyPhoneTheme();
  applyPhoneWallpaper();
  syncAllPhoneBadges();
})();
