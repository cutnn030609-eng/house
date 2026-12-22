(() => {
  'use strict';

  const app = window.CabinApp;
  if (!app) {
    console.warn('attic.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 常數、預設設定與狀態讀寫
     ========================= */
  const MODULE_NAME = 'attic';
  const CFG_KEY = 'cabin_attic_config';
  const STATE_KEY = 'cabin_attic_state';
  const LISTS_KEY = 'cabin_attic_lists';
  const PICK_KEY = 'cabin_attic_monthly_picks';
  const BG_DB_KEY = 'attic_bg_blob';
  const SCREEN_BG_DB_KEY = 'attic_screen_bg_blob';
  const COVER_DB_PREFIX = 'attic_movie_cover_';
  const STYLE_ID = 'cabin-attic-styles';

  const MODE_META = {
    anime: { label: '追動漫', verb: '看動漫', placeholder: '例如：葬送的芙莉蓮、排球少年...' },
    movie: { label: '看電影', verb: '看電影', placeholder: '例如：絕命終結站、星際效應...' },
    game:  { label: '打遊戲', verb: '打遊戲', placeholder: '例如：薩爾達傳說、雙人成行...' }
  };

  const COZY_ACTIONS = [
    {
      id: 'snack',
      icon: '🍿',
      label: '拿零食',
      lines: [
        '抓了一小把爆米花，順手把碗往他那邊推過去一點。',
        '拆了桌上的點心，趁畫面切換的時候塞了一塊到他手邊。',
        '一邊盯著螢幕一邊伸手摸洋芋片，差點跟他的手指撞在一起。'
      ]
    },
    {
      id: 'drink',
      icon: '☕',
      label: '遞熱飲',
      lines: [
        '端起矮桌上溫熱的馬克杯抿了一口，又把另一杯推到他面前。',
        '替彼此續了點熱茶，杯口冒出來的暖氣把閣樓烘得更舒服了。',
        '把手心貼在溫熱的杯壁上取暖，順便提醒他茶快涼了。'
      ]
    },
    {
      id: 'cuddle',
      icon: '🧣',
      label: '貼貼蓋毯',
      lines: [
        '把針織毛毯拉高蓋過膝蓋，悄悄往他肩膀那邊靠過去一點。',
        '往懶人骨頭深處窩進去，順手把毛毯另一角分給身邊的他。',
        '調整了個最舒服的姿勢靠著他，閣樓裡只剩下投影機輕微的運轉聲。'
      ]
    },
    {
      id: 'rest',
      icon: '⏸',
      label: '中場休息',
      lines: [
        '先按了暫停，伸了個大大的懶腰，順便讓眼睛從螢幕移開喘口氣。',
        '暫停畫面稍微休息幾分鐘，靠在抱枕上聊了兩句剛剛的劇情。',
        '放下手把甩了甩手腕，打算喝口水再繼續下一回合。'
      ]
    }
  ];

  const LIGHTING_STOPS = [
    { h: 0.0,  dark: 0.56, r: 14, g: 16, b: 30, tint: [22, 34, 68, 0.16] },
    { h: 5.0,  dark: 0.46, r: 16, g: 20, b: 36, tint: [38, 52, 88, 0.14] },
    { h: 6.5,  dark: 0.20, r: 34, g: 26, b: 32, tint: [255, 206, 152, 0.14] },
    { h: 8.5,  dark: 0.05, r: 28, g: 22, b: 18, tint: [255, 232, 196, 0.05] },
    { h: 12.0, dark: 0.02, r: 20, g: 16, b: 12, tint: [255, 242, 220, 0.00] },
    { h: 15.0, dark: 0.06, r: 24, g: 18, b: 14, tint: [255, 220, 174, 0.05] },
    { h: 16.8, dark: 0.20, r: 42, g: 24, b: 16, tint: [242, 152, 82, 0.16] },
    { h: 18.0, dark: 0.34, r: 34, g: 20, b: 24, tint: [228, 118, 68, 0.18] },
    { h: 19.3, dark: 0.46, r: 18, g: 16, b: 30, tint: [42, 40, 76, 0.15] },
    { h: 21.0, dark: 0.54, r: 14, g: 16, b: 30, tint: [22, 34, 68, 0.16] },
    { h: 24.0, dark: 0.56, r: 14, g: 16, b: 30, tint: [22, 34, 68, 0.16] }
  ];

  function getCurrentMonthKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function formatMonthLabel(monthKey) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(monthKey || ''));
    if (!m) return `${new Date().getMonth() + 1}月`;
    return `${m[1]}年${Number(m[2])}月`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function sampleLighting(hourFloat) {
    const h = ((hourFloat % 24) + 24) % 24;
    for (let i = 0; i < LIGHTING_STOPS.length - 1; i++) {
      const a = LIGHTING_STOPS[i];
      const b = LIGHTING_STOPS[i + 1];
      if (h >= a.h && h <= b.h) {
        const t = (h - a.h) / (b.h - a.h || 1);
        return {
          dark: lerp(a.dark, b.dark, t),
          r: Math.round(lerp(a.r, b.r, t)),
          g: Math.round(lerp(a.g, b.g, t)),
          b: Math.round(lerp(a.b, b.b, t)),
          tint: [
            Math.round(lerp(a.tint[0], b.tint[0], t)),
            Math.round(lerp(a.tint[1], b.tint[1], t)),
            Math.round(lerp(a.tint[2], b.tint[2], t)),
            lerp(a.tint[3], b.tint[3], t)
          ]
        };
      }
    }
    return LIGHTING_STOPS[0];
  }

  function compressImageToBlob(file, maxSide = 1600, quality = 0.85) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onerror = () => resolve(file);
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve(file);
        img.onload = () => {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w <= maxSide && h <= maxSide) {
            resolve(file);
            return;
          }
          if (w >= h) {
            h = Math.round((h * maxSide) / w);
            w = maxSide;
          } else {
            w = Math.round((w * maxSide) / h);
            h = maxSide;
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          canvas.toBlob((blob) => resolve(blob || file), 'image/jpeg', quality);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function getDeadlineInfo(dueDateStr, isDone) {
    if (!dueDateStr) return null;
    const parts = String(dueDateStr).split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
    const due = new Date(parts[0], parts[1] - 1, parts[2]);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.round((due.getTime() - today.getTime()) / 86400000);
    const md = `${parts[1]}/${parts[2]}`;

    if (isDone) return { text: `${md} 目標 · 已達成`, cls: 'done', diffDays };
    if (diffDays < 0) return { text: `已逾期 ${Math.abs(diffDays)} 天`, cls: 'overdue', diffDays };
    if (diffDays === 0) return { text: `今天截止 (${md})`, cls: 'urgent', diffDays };
    if (diffDays <= 3) return { text: `剩 ${diffDays} 天 (${md})`, cls: 'urgent', diffDays };
    if (diffDays <= 7) return { text: `剩 ${diffDays} 天 (${md})`, cls: 'soon', diffDays };
    return { text: `${md} 前（剩 ${diffDays} 天）`, cls: 'normal', diffDays };
  }

  function loadConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem(CFG_KEY) || '{}');
      return Object.assign({ lampMode: 'auto' }, saved && typeof saved === 'object' ? saved : {});
    } catch {
      return { lampMode: 'auto' };
    }
  }

  function saveConfig(cfg) {
    try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch {}
  }

  function loadRuntimeState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STATE_KEY) || '{}');
      return Object.assign({
        active: false,
        mode: 'anime',
        title: '',
        startedAt: 0,
        lastCozyAction: null,
        lastSessionSummary: null
      }, saved && typeof saved === 'object' ? saved : {});
    } catch {
      return {
        active: false,
        mode: 'anime',
        title: '',
        startedAt: 0,
        lastCozyAction: null,
        lastSessionSummary: null
      };
    }
  }

  function saveRuntimeState(st) {
    try { localStorage.setItem(STATE_KEY, JSON.stringify(st)); } catch {}
  }

  function loadLists() {
    try {
      const saved = JSON.parse(localStorage.getItem(LISTS_KEY) || '{}');
      return {
        anime: Array.isArray(saved?.anime) ? saved.anime : [],
        movie: Array.isArray(saved?.movie) ? saved.movie : [],
        game:  Array.isArray(saved?.game)  ? saved.game  : []
      };
    } catch {
      return { anime: [], movie: [], game: [] };
    }
  }

  function saveLists(data) {
    try { localStorage.setItem(LISTS_KEY, JSON.stringify(data)); } catch {}
    app.emit('attic:lists_change', getListsSnapshot());
  }

  function loadMonthlyPicks() {
    try {
      const saved = JSON.parse(localStorage.getItem(PICK_KEY) || '{}');
      return saved && typeof saved === 'object' ? saved : {};
    } catch {
      return {};
    }
  }

  function saveMonthlyPicks(picks) {
    try { localStorage.setItem(PICK_KEY, JSON.stringify(picks)); } catch {}
  }

  let config = loadConfig();
  let runtime = loadRuntimeState();
  let listsData = loadLists();
  let monthlyPicks = loadMonthlyPicks();

  // 電影 DVD 封面快取（ObjectURL）
  const movieCoverUrls = new Map();

  async function ensureMovieCoverUrl(itemId) {
    if (!itemId) return '';
    if (movieCoverUrls.has(itemId)) return movieCoverUrls.get(itemId);
    try {
      const blob = await app.db.get('kv', COVER_DB_PREFIX + itemId);
      if (blob instanceof Blob) {
        const url = URL.createObjectURL(blob);
        movieCoverUrls.set(itemId, url);
        return url;
      }
    } catch {}
    return '';
  }

  async function saveMovieCoverBlob(itemId, file) {
    if (!itemId || !file) return '';
    const blob = await compressImageToBlob(file, 720, 0.82);
    await app.db.set('kv', blob, COVER_DB_PREFIX + itemId);
    if (movieCoverUrls.has(itemId)) {
      URL.revokeObjectURL(movieCoverUrls.get(itemId));
    }
    const url = URL.createObjectURL(blob);
    movieCoverUrls.set(itemId, url);
    return url;
  }

  async function deleteMovieCoverBlob(itemId) {
    if (!itemId) return;
    try { await app.db.delete('kv', COVER_DB_PREFIX + itemId); } catch {}
    if (movieCoverUrls.has(itemId)) {
      URL.revokeObjectURL(movieCoverUrls.get(itemId));
      movieCoverUrls.delete(itemId);
    }
  }

  function getListsSnapshot() {
    return {
      anime: listsData.anime.slice(),
      movie: listsData.movie.slice(),
      game: listsData.game.slice()
    };
  }

  function isLampLit(env) {
    if (config.lampMode === 'on') return true;
    if (config.lampMode === 'off') return false;
    const slot = env?.effectiveTime || 'afternoon';
    const mins = typeof env?.minutes === 'number' ? env.minutes : (new Date().getHours() * 60 + new Date().getMinutes());
    const h = mins / 60;
    return slot === 'dusk' || slot === 'night' || h >= 16.8 || h < 6.5;
  }

  /* =========================
     2. 注入閣樓專屬樣式
     ========================= */
  document.getElementById(STYLE_ID)?.remove();
  const styleEl = document.createElement('style');
  styleEl.id = STYLE_ID;
  styleEl.textContent = `
    body.in-attic-screen #btnChat {
      display: none !important;
    }

    .at-overlay {
      position: fixed;
      inset: 0;
      z-index: 19;
      display: none;
      overflow: hidden;
      background: radial-gradient(circle at center, #241912 0%, #100c09 100%);
      color: #f6ece0;
      font-family: "Noto Serif TC", "PingFang TC", "Hiragino Sans CNS", "Microsoft JhengHei", sans-serif;
    }

    .at-overlay.open { display: block; }

    .at-viewport {
      position: relative;
      width: 100%;
      height: 100dvh;
      overflow-x: auto;
      overflow-y: hidden;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: none;
      display: flex;
      align-items: center;
      cursor: grab;
    }

    .at-viewport::-webkit-scrollbar { display: none; }
    .at-viewport.dragging { cursor: grabbing; }

    .at-stage {
      position: relative;
      flex: 0 0 auto;
      height: 100dvh;
      width: calc(100dvh * 9 / 16);
      margin: 0 auto;
      overflow: hidden;
      background: #1a130e;
      box-shadow: 0 0 60px rgba(0, 0, 0, 0.72);
    }

    .at-bg {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: fill;
      pointer-events: none;
      user-select: none;
      -webkit-user-drag: none;
    }

    .at-empty-bg {
      position: absolute;
      inset: 0;
      z-index: 2;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      padding: 28px;
      text-align: center;
      color: #cbbba7;
      background: radial-gradient(circle at 50% 35%, #2e2218 0%, #140f0b 100%);
    }

    .at-empty-bg.hidden { display: none; }

    .at-atmo-layer {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 3;
      transition: background 0.65s ease, opacity 0.65s ease;
    }

    .at-atmo-grade { mix-blend-mode: multiply; }

    .at-lamp-glow {
      background:
        radial-gradient(ellipse 34% 28% at 46.5% 47%, rgba(255, 206, 128, 0.50) 0%, rgba(235, 166, 82, 0.18) 46%, rgba(235, 166, 82, 0) 78%),
        radial-gradient(ellipse 42% 28% at 76% 45%, rgba(255, 218, 162, 0.24) 0%, rgba(196, 178, 224, 0.08) 54%, rgba(235, 166, 82, 0) 80%),
        radial-gradient(circle 16% at 24% 27%, rgba(255, 214, 144, 0.22) 0%, rgba(255, 198, 118, 0) 74%),
        radial-gradient(circle 16% at 54% 34%, rgba(255, 214, 144, 0.22) 0%, rgba(255, 198, 118, 0) 74%),
        radial-gradient(circle 18% at 86% 24%, rgba(255, 214, 144, 0.24) 0%, rgba(255, 198, 118, 0) 74%),
        radial-gradient(ellipse 46% 30% at 62% 68%, rgba(255, 198, 124, 0.16) 0%, rgba(235, 166, 82, 0) 76%);
      mix-blend-mode: screen;
      opacity: 0;
    }

    .at-hotspot {
      position: absolute;
      z-index: 6;
      border: none;
      background: transparent;
      cursor: pointer;
      padding: 0;
      border-radius: 16px;
      touch-action: manipulation;
    }

    .at-hotspot:hover,
    .at-hotspot:focus-visible {
      outline: none;
      background: rgba(255, 226, 182, 0.05);
    }

    .at-dot {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: rgba(255, 236, 206, 0.92);
      box-shadow: 0 0 9px rgba(255, 214, 150, 0.78);
      transform: translate(-50%, -50%) scale(1);
      animation: atPulse 2.8s infinite ease-in-out;
      pointer-events: none;
    }

    .at-label {
      position: absolute;
      left: 50%;
      top: calc(50% + 13px);
      transform: translateX(-50%);
      white-space: nowrap;
      font-size: 11px;
      letter-spacing: 0.08em;
      color: #f6ece0;
      background: rgba(20, 15, 12, 0.78);
      border: 1px solid rgba(250, 226, 196, 0.24);
      padding: 2px 9px;
      border-radius: 999px;
      pointer-events: none;
      opacity: 0.92;
      transition: opacity 0.2s ease;
    }

    body.hide-hints .at-dot,
    body.hide-hints .at-label { opacity: 0; animation: none; }
    body.hide-hints .at-hotspot:hover .at-label { opacity: 0.92; }

    @keyframes atPulse {
      0%, 100% { transform: translate(-50%, -50%) scale(0.92); opacity: 0.72; }
      50%      { transform: translate(-50%, -50%) scale(1.28); opacity: 1; }
    }

    .at-lamp-btn {
      position: absolute;
      left: 46.5%;
      top: 47%;
      transform: translate(-50%, -50%);
      z-index: 7;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 1px solid rgba(250, 226, 196, 0.22);
      background: rgba(20, 15, 12, 0.74);
      color: rgba(245, 232, 216, 0.8);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      touch-action: manipulation;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.38);
      transition: background 0.2s ease, border-color 0.2s ease, transform 0.12s ease, box-shadow 0.2s ease;
    }

    .at-lamp-btn:active { transform: translate(-50%, -50%) scale(0.92); }
    .at-lamp-btn.on {
      border-color: rgba(245, 198, 128, 0.82);
      background: rgba(66, 45, 24, 0.88);
      color: #ffe4ac;
      box-shadow: 0 0 16px rgba(242, 184, 96, 0.45);
    }

    .at-bottom-bar {
      position: absolute;
      left: 14px;
      right: 14px;
      bottom: calc(16px + env(safe-area-inset-bottom, 0px));
      z-index: 12;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      pointer-events: none;
    }

    .at-bottom-group {
      display: flex;
      align-items: center;
      gap: 7px;
      pointer-events: auto;
    }

    .at-pill {
      height: 34px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 0 13px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.2);
      background: rgba(20, 15, 12, 0.76);
      color: #f6ece0;
      font-size: 12px;
      font-family: inherit;
      letter-spacing: 0.06em;
      cursor: pointer;
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.34);
      transition: background 0.16s ease, border-color 0.16s ease, transform 0.12s ease;
    }

    .at-pill:hover {
      background: rgba(36, 26, 19, 0.9);
      border-color: rgba(229, 169, 103, 0.46);
    }
    .at-pill:active { transform: scale(0.95); }

    /* =========================
       投影幕互動陪伴全螢幕畫面
       ========================= */
    .at-screen-overlay {
      position: fixed;
      inset: 0;
      z-index: 19;
      background: linear-gradient(180deg, #1d1612 0%, #0e0a08 100%);
      color: #f8f2ea;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "PingFang TC", "Noto Sans TC", sans-serif;
      display: none;
      flex-direction: column;
      justify-content: flex-end;
      overflow: hidden;
    }

    .at-screen-overlay.open { display: flex; }

    .at-screen-bg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.4s ease;
      z-index: 0;
    }

    .at-screen-bg.loaded { opacity: 1; }

    .at-screen-scrim {
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
      background: linear-gradient(
        180deg,
        rgba(12, 9, 8, 0.42) 0%,
        rgba(12, 9, 8, 0.08) 36%,
        rgba(12, 9, 8, 0.18) 64%,
        rgba(10, 8, 7, 0.68) 100%
      );
    }

    .at-screen-empty-hint {
      position: absolute;
      left: 50%;
      top: 44%;
      transform: translate(-50%, -50%);
      z-index: 4;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      padding: 16px 20px;
      border-radius: 16px;
      background: rgba(24, 17, 13, 0.62);
      border: 1px solid rgba(250, 226, 196, 0.2);
      color: rgba(255, 244, 232, 0.86);
      font-size: 13px;
      text-align: center;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }

    .at-screen-empty-hint.hidden { display: none; }

    .at-whisper {
      position: absolute;
      left: 50%;
      bottom: calc(198px + env(safe-area-inset-bottom, 0px));
      transform: translateX(-50%) translateY(10px);
      max-width: min(360px, calc(100vw - 32px));
      padding: 10px 16px;
      border-radius: 16px;
      background: rgba(22, 16, 13, 0.88);
      border: 1px solid rgba(229, 169, 103, 0.48);
      color: #f8efe4;
      font-size: 13px;
      line-height: 1.65;
      text-align: center;
      z-index: 8;
      opacity: 0;
      pointer-events: none;
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      transition: opacity 0.26s ease, transform 0.26s ease;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
    }

    .at-whisper.show { opacity: 1; transform: translateX(-50%) translateY(0); }

    .at-screen-lower-controls {
      position: relative;
      z-index: 5;
      width: 100%;
      max-width: 440px;
      margin: 0 auto;
      padding: 0 18px 8px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
    }

    .at-activity-pill {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 6px 14px;
      border-radius: 999px;
      border: 1px solid rgba(246, 214, 173, 0.34);
      background: rgba(24, 17, 13, 0.56);
      color: rgba(255, 244, 232, 0.94);
      font-size: 12.5px;
      font-family: inherit;
      letter-spacing: 0.05em;
      white-space: nowrap;
      max-width: 88vw;
      overflow: hidden;
      text-overflow: ellipsis;
      cursor: pointer;
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.28);
    }

    .at-activity-pill:active { transform: scale(0.96); }

    .at-warm-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #e5a967;
      box-shadow: 0 0 8px rgba(229, 169, 103, 0.85);
      flex-shrink: 0;
    }

    .at-cozy-row {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 8px;
      width: 100%;
    }

    .at-cozy-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 7px 12px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.22);
      background: rgba(24, 18, 14, 0.54);
      color: #f6ece0;
      font-size: 12px;
      font-family: inherit;
      letter-spacing: 0.04em;
      cursor: pointer;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
      transition: background 0.16s ease, border-color 0.16s ease, transform 0.12s ease;
    }

    .at-cozy-btn:hover {
      background: rgba(48, 34, 24, 0.72);
      border-color: rgba(229, 169, 103, 0.55);
    }
    .at-cozy-btn:active { transform: scale(0.94); }

    .at-screen-bottom-bar {
      position: relative;
      z-index: 5;
      width: 100%;
      max-width: 440px;
      margin: 0 auto;
      padding: 8px 18px calc(28px + env(safe-area-inset-bottom, 0px));
      display: grid;
      grid-template-columns: 1fr 1.25fr 1fr;
      gap: 10px;
    }

    .at-action-btn {
      height: 50px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.24);
      background: rgba(24, 18, 14, 0.58);
      color: #f9f3eb;
      font-size: 14px;
      font-weight: 500;
      font-family: inherit;
      letter-spacing: 0.06em;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      cursor: pointer;
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.36);
      transition: background 0.2s ease, border-color 0.2s ease, transform 0.15s ease;
    }

    .at-action-btn:hover { background: rgba(42, 31, 24, 0.76); }
    .at-action-btn:active { transform: scale(0.96); }
    .at-action-btn.chat-btn {
      background: rgba(229, 169, 103, 0.28);
      border-color: rgba(242, 198, 142, 0.62);
      color: #fff6e8;
    }
    .at-action-btn.chat-btn:hover { background: rgba(229, 169, 103, 0.4); }
    .at-action-btn.phone-btn {
      border-color: rgba(156, 180, 244, 0.36);
      color: #e4ecff;
    }
    .at-action-btn svg {
      width: 16px;
      height: 16px;
      stroke: currentColor;
      fill: none;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
      flex-shrink: 0;
    }

    /* =========================
       彈窗共用
       ========================= */
    .at-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 55;
      background: rgba(10, 7, 5, 0.74);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }

    .at-modal-backdrop.open { display: flex; }
    #atticDetailModal { z-index: 62; }

    .at-tab-row {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 7px;
      margin-bottom: 12px;
    }

    .at-tab-btn {
      padding: 9px 6px;
      border-radius: 12px;
      border: 1px solid rgba(250, 226, 196, 0.14);
      background: rgba(255, 255, 255, 0.035);
      color: #dfd0be;
      font-size: 13px;
      font-family: inherit;
      letter-spacing: 0.05em;
      cursor: pointer;
      transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
    }

    .at-tab-btn.active {
      background: rgba(229, 169, 103, 0.22);
      border-color: rgba(229, 169, 103, 0.76);
      color: #fff6e8;
      font-weight: 600;
    }

    .at-chip-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
    }

    .at-chip {
      padding: 5px 10px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.16);
      background: rgba(255, 255, 255, 0.045);
      color: #e8d9c7;
      font-size: 11.5px;
      font-family: inherit;
      cursor: pointer;
      transition: background 0.15s ease, border-color 0.15s ease;
    }

    .at-chip.active,
    .at-chip:hover {
      background: rgba(229, 169, 103, 0.24);
      border-color: rgba(229, 169, 103, 0.72);
      color: #fff5e6;
    }

    .at-ai-box {
      margin-top: 10px;
      padding: 11px 13px;
      border-radius: 12px;
      background: rgba(54, 38, 25, 0.45);
      border: 1px solid rgba(229, 169, 103, 0.36);
      font-size: 12.5px;
      line-height: 1.7;
      color: #f4e6d5;
      display: none;
    }

    .at-ai-box.show { display: block; }

    /* 本月精選卡片（緊湊質感版） */
    .at-monthly-card {
      padding: 12px 13px;
      border-radius: 14px;
      background: linear-gradient(135deg, rgba(58, 40, 26, 0.56) 0%, rgba(24, 17, 13, 0.8) 100%);
      border: 1px solid rgba(229, 169, 103, 0.32);
      margin-bottom: 12px;
    }

    .at-monthly-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 5px;
    }

    .at-monthly-badge {
      font-size: 11px;
      color: #e5a967;
      letter-spacing: 0.06em;
    }

    .at-monthly-title {
      font-size: 14.5px;
      font-weight: 600;
      color: #fff3e2;
      margin-bottom: 4px;
    }

    .at-monthly-reason {
      font-size: 12px;
      line-height: 1.65;
      color: #dfd0be;
      margin-bottom: 8px;
    }

    /* 工具列：篩選 + 隱藏式「＋ 新增」按鈕 */
    .at-toolbar-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 10px;
      flex-wrap: wrap;
    }

    .at-filter-pills {
      display: flex;
      align-items: center;
      gap: 5px;
      flex-wrap: wrap;
    }

    .at-toggle-add-btn {
      padding: 5px 12px;
      border-radius: 999px;
      border: 1px solid rgba(229, 169, 103, 0.6);
      background: rgba(229, 169, 103, 0.18);
      color: #fff2de;
      font-size: 12px;
      font-weight: 500;
      font-family: inherit;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s ease, transform 0.12s ease;
    }

    .at-toggle-add-btn:active { transform: scale(0.95); }

    /* 隱藏式新增抽屜 */
    .at-add-drawer {
      display: none;
      flex-direction: column;
      gap: 8px;
      padding: 12px;
      border-radius: 14px;
      background: rgba(14, 10, 8, 0.62);
      border: 1px solid rgba(229, 169, 103, 0.28);
      margin-bottom: 12px;
    }

    .at-add-drawer.open { display: flex; }

    .at-add-extra-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
      font-size: 12px;
      color: #d6c5b0;
    }

    .at-date-input {
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(250, 226, 196, 0.22);
      color: #f6ece0;
      border-radius: 9px;
      padding: 6px 10px;
      font-size: 12px;
      font-family: inherit;
    }

    .at-list-meta-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      color: rgba(235, 218, 198, 0.56);
      margin-bottom: 8px;
      padding: 0 2px;
    }

    /* =========================
       1) 動漫清單：手繪感打勾列表
       ========================= */
    .at-anime-paper {
      border-radius: 16px;
      padding: 6px 14px;
      background: linear-gradient(180deg, rgba(252, 244, 228, 0.065) 0%, rgba(244, 232, 210, 0.04) 100%);
      border: 1px dashed rgba(242, 218, 184, 0.24);
      box-shadow: inset 0 1px 0 rgba(255, 248, 234, 0.06);
    }

    .at-anime-row {
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 11px 2px;
      border-bottom: 1px dashed rgba(242, 218, 184, 0.16);
      transition: opacity 0.18s ease;
    }

    .at-anime-row:last-child { border-bottom: none; }
    .at-anime-row.done { opacity: 0.62; }

    .at-fav-btn {
      width: 24px;
      height: 24px;
      border: none;
      background: transparent;
      color: rgba(242, 218, 184, 0.3);
      font-size: 15px;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
      flex-shrink: 0;
      transition: transform 0.14s ease, color 0.16s ease;
    }

    .at-fav-btn:active { transform: scale(0.84); }
    .at-fav-btn.active {
      color: #f08ca8;
      text-shadow: 0 0 8px rgba(240, 140, 168, 0.45);
    }

    /* 手繪感打勾方框 */
    .at-sketch-check {
      width: 21px;
      height: 21px;
      border: 1.8px solid rgba(245, 226, 196, 0.62);
      border-radius: 6px 8px 5px 7px / 7px 5px 8px 6px;
      background: rgba(255, 248, 232, 0.04);
      color: #1c1510;
      font-size: 13px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
      padding: 0;
      transform: rotate(-1.5deg);
      transition: background 0.15s ease, border-color 0.15s ease, transform 0.12s ease;
    }

    .at-sketch-check:active { transform: scale(0.9) rotate(2deg); }
    .at-anime-row.done .at-sketch-check {
      background: #e5b87a;
      border-color: #e5b87a;
    }

    .at-anime-title-btn {
      flex: 1;
      min-width: 0;
      border: none;
      background: transparent;
      text-align: left;
      padding: 2px 0;
      cursor: pointer;
      font-family: inherit;
      color: #f8efe2;
    }

    .at-anime-title-text {
      display: block;
      font-size: 14.5px;
      line-height: 1.4;
      word-break: break-word;
    }

    .at-anime-row.done .at-anime-title-text {
      text-decoration: line-through;
      text-decoration-color: rgba(229, 184, 122, 0.7);
      text-decoration-thickness: 1.6px;
      color: #c8bca8;
    }

    .at-anime-sub {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: 2px;
      font-size: 11px;
      color: rgba(226, 206, 178, 0.62);
    }

    .at-note-dot {
      display: inline-block;
      padding: 0 5px;
      border-radius: 999px;
      background: rgba(229, 169, 103, 0.18);
      color: #f0cfa0;
      font-size: 10px;
    }

    /* =========================
       2) 電影清單：櫃子上的 DVD 盒子展示架
       ========================= */
    .at-dvd-shelf-wrap {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .at-dvd-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px 10px;
      padding: 10px 8px 14px;
      border-radius: 14px;
      background: linear-gradient(180deg, rgba(16, 11, 8, 0.45) 0%, rgba(30, 20, 14, 0.55) 100%);
      border: 1px solid rgba(250, 226, 196, 0.12);
      border-bottom: 6px solid rgba(72, 48, 30, 0.85);
      box-shadow: inset 0 -10px 18px rgba(0, 0, 0, 0.35), 0 6px 14px rgba(0, 0, 0, 0.28);
    }

    .at-dvd-case {
      position: relative;
      aspect-ratio: 2 / 3;
      border-radius: 4px 8px 8px 4px;
      overflow: hidden;
      cursor: pointer;
      border: 1px solid rgba(255, 240, 218, 0.22);
      background: linear-gradient(135deg, #3a2a21 0%, #1c1410 100%);
      box-shadow:
        -3px 0 0 rgba(20, 14, 10, 0.9),
        3px 6px 12px rgba(0, 0, 0, 0.46),
        inset 3px 0 5px rgba(255, 255, 255, 0.14);
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      transition: transform 0.18s ease, box-shadow 0.18s ease;
    }

    .at-dvd-case:active { transform: scale(0.95) translateY(1px); }

    /* DVD 塑膠反光膜 + 書脊壓紋 */
    .at-dvd-case::before {
      content: '';
      position: absolute;
      inset: 0;
      z-index: 2;
      pointer-events: none;
      background:
        linear-gradient(90deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.03) 7%, rgba(0,0,0,0.28) 9%, rgba(255,255,255,0) 15%),
        linear-gradient(125deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0) 38%);
    }

    .at-dvd-cover {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      z-index: 1;
    }

    .at-dvd-placeholder {
      position: absolute;
      inset: 0;
      z-index: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 10px 8px 26px;
      text-align: center;
      background: linear-gradient(160deg, #432f25 0%, #241914 60%, #17100c 100%);
      color: rgba(246, 228, 204, 0.85);
    }

    .at-dvd-placeholder-icon {
      font-size: 20px;
      opacity: 0.45;
      margin-bottom: 6px;
    }

    .at-dvd-caption {
      position: relative;
      z-index: 3;
      padding: 18px 6px 6px;
      background: linear-gradient(180deg, rgba(12, 8, 6, 0) 0%, rgba(12, 8, 6, 0.88) 72%);
      color: #faf3e8;
      font-size: 11px;
      font-weight: 600;
      line-height: 1.3;
      text-align: center;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      word-break: break-word;
    }

    .at-dvd-badge-done {
      position: absolute;
      left: 5px;
      top: 5px;
      z-index: 4;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: #7be0a3;
      color: #122018;
      font-size: 10px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 6px rgba(0,0,0,0.4);
    }

    .at-dvd-fav {
      position: absolute;
      right: 4px;
      top: 4px;
      z-index: 4;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      border: none;
      background: rgba(16, 11, 8, 0.56);
      color: rgba(255, 240, 224, 0.58);
      font-size: 11px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
    }

    .at-dvd-fav.active {
      color: #f08ca8;
      background: rgba(30, 14, 18, 0.78);
    }

    /* =========================
       3) 遊戲清單：期限倒數進度卡
       ========================= */
    .at-game-list {
      display: flex;
      flex-direction: column;
      gap: 9px;
    }

    .at-game-card {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 12px 12px 10px;
      border-radius: 15px;
      background: rgba(255, 255, 255, 0.045);
      border: 1px solid rgba(250, 226, 196, 0.14);
      border-left: 4px solid #7cc0eb;
      cursor: pointer;
      transition: transform 0.14s ease, background 0.16s ease;
    }

    .at-game-card:active { transform: scale(0.985); }
    .at-game-card.urgent { border-left-color: #eba86c; background: rgba(235, 168, 108, 0.08); }
    .at-game-card.overdue { border-left-color: #f07b75; background: rgba(240, 123, 117, 0.08); }
    .at-game-card.done { border-left-color: #7fd1a8; opacity: 0.68; }

    .at-game-main {
      flex: 1;
      min-width: 0;
    }

    .at-game-title {
      font-size: 14px;
      font-weight: 600;
      color: #faf3e8;
      line-height: 1.35;
      word-break: break-word;
    }

    .at-game-card.done .at-game-title {
      text-decoration: line-through;
      color: #b8c6bd;
    }

    .at-game-meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      margin-top: 4px;
    }

    .at-due-pill {
      font-size: 10.5px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
      font-variant-numeric: tabular-nums;
      background: rgba(124, 192, 235, 0.18);
      color: #a8d8f8;
    }

    .at-due-pill.soon { background: rgba(235, 168, 108, 0.22); color: #f6c999; }
    .at-due-pill.urgent { background: rgba(235, 140, 82, 0.28); color: #ffd4ad; }
    .at-due-pill.overdue { background: rgba(240, 123, 117, 0.26); color: #ffb9b5; }
    .at-due-pill.done { background: rgba(127, 209, 168, 0.2); color: #a7e6c5; }

    .at-game-note-preview {
      font-size: 11.5px;
      color: #c2b29f;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 180px;
    }

    /* 通用小按鈕 */
    .at-mini-btn {
      padding: 5px 10px;
      border-radius: 9px;
      border: 1px solid rgba(250, 226, 196, 0.18);
      background: rgba(255, 255, 255, 0.05);
      color: #f2e5d6;
      font-size: 11.5px;
      font-family: inherit;
      cursor: pointer;
    }

    .at-mini-btn:hover { background: rgba(255, 255, 255, 0.12); }
    .at-mini-btn.primary {
      background: rgba(229, 169, 103, 0.22);
      border-color: rgba(229, 169, 103, 0.62);
      color: #fff3e2;
    }
    .at-mini-btn.danger {
      border-color: rgba(217, 122, 108, 0.42);
      color: #f3b2a8;
    }

    /* 作品詳情彈窗 */
    .at-detail-hero {
      display: flex;
      gap: 14px;
      align-items: flex-start;
      margin-bottom: 14px;
    }

    .at-detail-cover-box {
      width: 96px;
      aspect-ratio: 2 / 3;
      border-radius: 8px;
      overflow: hidden;
      flex-shrink: 0;
      border: 1px solid rgba(250, 226, 196, 0.22);
      background: rgba(255, 255, 255, 0.05);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      font-size: 11px;
      color: #cbbba7;
      position: relative;
    }

    .at-detail-cover-box img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .at-item-yanyu {
      padding: 10px 12px;
      border-radius: 10px;
      background: rgba(229, 169, 103, 0.12);
      border-left: 3px solid rgba(229, 169, 103, 0.72);
      font-size: 12.5px;
      line-height: 1.7;
      color: #f4e5d2;
      margin-bottom: 12px;
    }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     3. 建立獨立 DOM
     ========================= */
  document.getElementById('atticSceneOverlay')?.remove();
  document.getElementById('atticScreenOverlay')?.remove();
  document.getElementById('atticPromptModal')?.remove();
  document.getElementById('atticListModal')?.remove();
  document.getElementById('atticDetailModal')?.remove();

  // 3.1 閣樓主場景
  const atticOverlay = document.createElement('div');
  atticOverlay.id = 'atticSceneOverlay';
  atticOverlay.className = 'at-overlay';
  atticOverlay.innerHTML = `
    <div class="at-viewport" id="atViewport">
      <div class="at-stage" id="atStage">
        <img class="at-bg" id="atBgImg" src="./attic.jpg" alt="二樓閣樓影音室" decoding="async" />

        <div class="at-empty-bg hidden" id="atEmptyBg">
          <div style="font-size:15px; color:#f6ece0;">還沒有放二樓閣樓的照片</div>
          <div style="font-size:12px; line-height:1.7;">可以直接在這裡選照片，或把圖片命名為 attic.jpg 放進同資料夾</div>
          <label class="btn primary" style="cursor:pointer;">
            選擇閣樓照片
            <input type="file" id="atEmptyBgInput" accept="image/*" hidden />
          </label>
        </div>

        <div class="at-atmo-layer at-atmo-grade" id="atAtmoGrade"></div>
        <div class="at-atmo-layer" id="atAtmoTint"></div>
        <div class="at-atmo-layer at-lamp-glow" id="atLampGlow"></div>

        <button class="at-hotspot" type="button" id="atBtnShelf"
          style="left: 3%; top: 47%; width: 36%; height: 13%;" aria-label="片單與遊戲清單">
          <span class="at-dot"></span>
          <span class="at-label">清單書櫃</span>
        </button>

        <button class="at-lamp-btn" type="button" id="atLampBtn" aria-label="開關閣樓暖燈與串燈">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 18h6"/>
            <path d="M10 22h4"/>
            <path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>
          </svg>
        </button>

        <button class="at-hotspot" type="button" id="atBtnScreen"
          style="left: 56%; top: 36%; width: 40%; height: 19%;" aria-label="投影幕">
          <span class="at-dot"></span>
          <span class="at-label">投影幕</span>
        </button>

        <button class="at-hotspot" type="button" id="atBtnPhone"
          style="left: 46%; top: 62%; width: 34%; height: 14%;" aria-label="手機">
          <span class="at-dot"></span>
          <span class="at-label">手機</span>
        </button>
      </div>
    </div>

    <div class="at-bottom-bar">
      <div class="at-bottom-group">
        <button class="at-pill" type="button" id="atBtnBackBedroom">↓ 下樓回房間</button>
      </div>
      <div class="at-bottom-group">
        <label class="at-pill" style="cursor:pointer;">
          換閣樓照片
          <input type="file" id="atQuickBgInput" accept="image/*" hidden />
        </label>
      </div>
    </div>
  `;

  // 3.2 投影幕互動全螢幕畫面
  const screenOverlay = document.createElement('div');
  screenOverlay.id = 'atticScreenOverlay';
  screenOverlay.className = 'at-screen-overlay';
  screenOverlay.innerHTML = `
    <img id="atScreenBgImg" class="at-screen-bg" src="./attic_screen.jpg" alt="閣樓影音互動背景" />
    <div class="at-screen-scrim"></div>

    <div class="at-screen-empty-hint hidden" id="atScreenEmptyHint">
      <div>還沒有放觀影／遊戲互動背景照片</div>
      <label class="btn primary" style="cursor:pointer;">
        選擇互動背景照片
        <input type="file" id="atScreenEmptyBgInput" accept="image/*" hidden />
      </label>
    </div>

    <div class="at-whisper" id="atWhisper"></div>

    <div class="at-screen-lower-controls">
      <button class="at-activity-pill" id="atActivityPill" type="button" title="點擊更改作品、模式或更換背景">
        <span class="at-warm-dot"></span>
        <span id="atActivityText">閣樓 · 追動漫</span>
      </button>

      <div class="at-cozy-row" id="atCozyRow">
        ${COZY_ACTIONS.map((a) => `
          <button class="at-cozy-btn" type="button" data-cozy="${a.id}">
            <span>${a.icon}</span>
            <span>${a.label}</span>
          </button>
        `).join('')}
      </div>
    </div>

    <div class="at-screen-bottom-bar">
      <button class="at-action-btn" id="atScreenEndBtn" type="button">
        <svg viewBox="0 0 24 24">
          <path d="M18 6L6 18"/>
          <path d="M6 6l12 12"/>
        </svg>
        <span>結束</span>
      </button>

      <button class="at-action-btn chat-btn" id="atScreenChatBtn" type="button">
        <svg viewBox="0 0 24 24">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
        </svg>
        <span>和他說話</span>
      </button>

      <button class="at-action-btn phone-btn" id="atScreenPhoneBtn" type="button">
        <span>📱</span>
        <span>手機</span>
      </button>
    </div>
  `;

  // 3.3 活動選擇彈窗
  const promptModal = document.createElement('div');
  promptModal.id = 'atticPromptModal';
  promptModal.className = 'at-modal-backdrop';
  promptModal.innerHTML = `
    <div class="modal-card">
      <div class="modal-header">
        <h2 class="modal-title" id="atPromptTitle">今天在閣樓要做什麼？</h2>
        <button class="close-btn" type="button" id="atPromptClose">×</button>
      </div>
      <div class="modal-body">
        <div class="at-tab-row" id="atPromptModeTabs">
          <button class="at-tab-btn active" type="button" data-at-mode="anime">追動漫</button>
          <button class="at-tab-btn" type="button" data-at-mode="movie">看電影</button>
          <button class="at-tab-btn" type="button" data-at-mode="game">打遊戲</button>
        </div>

        <div class="field">
          <label for="atTitleInput" id="atTitleLabel">作品名稱（選填，可從下方待看清單直接點）</label>
          <input class="input" id="atTitleInput" type="text" placeholder="例如：葬送的芙莉蓮、排球少年..." />
          <div class="at-chip-row" id="atQuickListChips"></div>
        </div>

        <div class="row-actions" style="margin-bottom:10px;">
          <button class="btn" type="button" id="atBtnAiPick" style="font-size:12.5px;">✨ 讓晏聿幫我挑一部</button>
          <button class="btn" type="button" id="atBtnOpenListFromPrompt" style="font-size:12.5px;">打開清單書櫃</button>
        </div>
        <div class="at-ai-box" id="atPromptAiBox"></div>

        <div class="row-actions" style="justify-content:space-between; margin-top:16px;">
          <label class="btn" style="cursor:pointer;">
            換互動背景圖
            <input type="file" id="atPromptScreenBgInput" accept="image/*" hidden />
          </label>
          <div class="row-actions">
            <button class="btn" type="button" id="atPromptCancel">取消</button>
            <button class="btn primary" type="button" id="atPromptConfirm">開始</button>
          </div>
        </div>
      </div>
    </div>
  `;

  // 3.4 閣樓清單書櫃彈窗（隱藏式新增＋三大專屬視圖）
  const listModal = document.createElement('div');
  listModal.id = 'atticListModal';
  listModal.className = 'at-modal-backdrop';
  listModal.innerHTML = `
    <div class="modal-card wide">
      <div class="modal-header">
        <h2 class="modal-title">閣樓片單與遊戲清單</h2>
        <button class="close-btn" type="button" id="atListClose">×</button>
      </div>
      <div class="modal-body">
        <div class="at-monthly-card" id="atMonthlyCard"></div>

        <div class="at-tab-row" id="atListTabs">
          <button class="at-tab-btn active" type="button" data-list-tab="anime">動漫清單</button>
          <button class="at-tab-btn" type="button" data-list-tab="movie">電影 DVD</button>
          <button class="at-tab-btn" type="button" data-list-tab="game">遊戲期限</button>
        </div>

        <div class="at-toolbar-row">
          <div class="at-filter-pills" id="atFilterRow">
            <button class="at-chip active" type="button" data-filter="all">全部</button>
            <button class="at-chip" type="button" data-filter="fav">♥ 最愛</button>
            <button class="at-chip" type="button" data-filter="todo">未完成</button>
            <button class="at-chip" type="button" data-filter="done">已打勾</button>
          </div>
          <button class="at-toggle-add-btn" type="button" id="atToggleAddBtn">＋ 新增</button>
        </div>

        <!-- 隱藏式新增抽屜 -->
        <div class="at-add-drawer" id="atAddDrawer">
          <input class="input" id="atNewItemTitle" type="text" placeholder="輸入作品名稱..." />
          <input class="input" id="atNewItemNote" type="text" placeholder="評價或備註（選填）" style="font-size:12.5px; padding:8px 11px;" />
          <div class="at-add-extra-row" id="atAddMovieRow" style="display:none;">
            <span>封面海報（選填）</span>
            <label class="at-mini-btn" style="cursor:pointer;">
              <span id="atDraftCoverLabel">選擇照片</span>
              <input type="file" id="atDraftCoverInput" accept="image/*" hidden />
            </label>
          </div>
          <div class="at-add-extra-row" id="atAddGameRow" style="display:none;">
            <label for="atNewItemDue">目標看完日期（選填）</label>
            <input class="at-date-input" id="atNewItemDue" type="date" />
          </div>
          <div class="row-actions" style="justify-content:flex-end; margin-top:2px;">
            <button class="at-mini-btn" type="button" id="atCancelAddBtn">收起</button>
            <button class="btn primary" type="button" id="atBtnAddItem" style="padding:7px 14px; font-size:12.5px;">加入清單</button>
          </div>
        </div>

        <div class="at-list-meta-bar">
          <span id="atListViewHint">點字看評價 · 左邊愛心收藏</span>
          <span id="atListCountText"></span>
        </div>

        <div id="atListContainer"></div>

        <div class="at-backup-bar" style="margin-top:16px; padding-top:12px; border-top:1px solid rgba(250,226,196,0.12); display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
          <span class="hint-text" style="margin:0; font-size:11px;">文字自動存檔（封面圖存本機）</span>
          <div class="row-actions" style="gap:6px;">
            <button class="at-mini-btn primary" type="button" id="atBtnExportLists">打包匯出</button>
            <label class="at-mini-btn" style="cursor:pointer;">
              匯入還原
              <input type="file" id="atInputImportLists" accept=".json,application/json" hidden />
            </label>
          </div>
        </div>
      </div>
    </div>
  `;

  // 3.5 作品詳情彈窗（點動漫字、DVD 盒、或遊戲卡開啟）
  const detailModal = document.createElement('div');
  detailModal.id = 'atticDetailModal';
  detailModal.className = 'at-modal-backdrop';
  detailModal.innerHTML = `
    <div class="modal-card">
      <div class="modal-header">
        <h2 class="modal-title" id="atDetailHeading">作品詳情</h2>
        <button class="close-btn" type="button" id="atDetailClose">×</button>
      </div>
      <div class="modal-body" id="atDetailBody"></div>
    </div>
  `;

  document.body.appendChild(atticOverlay);
  document.body.appendChild(screenOverlay);
  document.body.appendChild(promptModal);
  document.body.appendChild(listModal);
  document.body.appendChild(detailModal);

  /* =========================
     4. 設定面板加入閣樓背景照片管理
     ========================= */
  const settingsModalBody = document.querySelector('#settingsModal .modal-body');
  if (settingsModalBody && !document.getElementById('atSettingsSection')) {
    const sec = document.createElement('div');
    sec.id = 'atSettingsSection';
    sec.className = 'section-block';
    sec.innerHTML = `
      <h3 class="section-title">二樓閣樓照片</h3>
      <div class="field">
        <label>閣樓主畫面背景</label>
        <div class="row-actions">
          <label class="btn primary" style="cursor:pointer;">
            選擇閣樓照片
            <input type="file" id="atSettingsBgInput" accept="image/*" hidden />
          </label>
          <button class="btn" type="button" id="atSettingsResetBg">恢復預設 (attic.jpg)</button>
        </div>
      </div>
      <div class="field" style="margin-bottom:0;">
        <label>投影互動畫面背景</label>
        <div class="row-actions">
          <label class="btn primary" style="cursor:pointer;">
            選擇互動背景
            <input type="file" id="atSettingsScreenBgInput" accept="image/*" hidden />
          </label>
          <button class="btn" type="button" id="atSettingsResetScreenBg">恢復預設 (attic_screen.jpg)</button>
        </div>
      </div>
      <p class="hint-text">照片會存在瀏覽器本機資料庫裡，重整也不會不見。</p>
    `;

    const rdSec = document.getElementById('rdSettingsSection');
    const brSec = document.getElementById('brSettingsSection');
    const firstSec = settingsModalBody.querySelector('.section-block');
    const anchor = rdSec || brSec || firstSec;
    if (anchor && anchor.nextSibling) settingsModalBody.insertBefore(sec, anchor.nextSibling);
    else settingsModalBody.appendChild(sec);
  }

  /* =========================
     5. DOM 參照與執行狀態
     ========================= */
  const atViewport = document.getElementById('atViewport');
  const atStage = document.getElementById('atStage');
  const atBgImg = document.getElementById('atBgImg');
  const atEmptyBg = document.getElementById('atEmptyBg');
  const atAtmoGrade = document.getElementById('atAtmoGrade');
  const atAtmoTint = document.getElementById('atAtmoTint');
  const atLampGlow = document.getElementById('atLampGlow');
  const atLampBtn = document.getElementById('atLampBtn');

  const atScreenBgImg = document.getElementById('atScreenBgImg');
  const atScreenEmptyHint = document.getElementById('atScreenEmptyHint');
  const atActivityText = document.getElementById('atActivityText');
  const atWhisper = document.getElementById('atWhisper');

  const atPromptTitle = document.getElementById('atPromptTitle');
  const atPromptConfirm = document.getElementById('atPromptConfirm');
  const atTitleInput = document.getElementById('atTitleInput');
  const atQuickListChips = document.getElementById('atQuickListChips');
  const atPromptAiBox = document.getElementById('atPromptAiBox');
  const atBtnAiPick = document.getElementById('atBtnAiPick');

  const atMonthlyCard = document.getElementById('atMonthlyCard');
  const atAddDrawer = document.getElementById('atAddDrawer');
  const atToggleAddBtn = document.getElementById('atToggleAddBtn');
  const atNewItemTitle = document.getElementById('atNewItemTitle');
  const atNewItemNote = document.getElementById('atNewItemNote');
  const atNewItemDue = document.getElementById('atNewItemDue');
  const atAddMovieRow = document.getElementById('atAddMovieRow');
  const atAddGameRow = document.getElementById('atAddGameRow');
  const atDraftCoverInput = document.getElementById('atDraftCoverInput');
  const atDraftCoverLabel = document.getElementById('atDraftCoverLabel');
  const atListViewHint = document.getElementById('atListViewHint');
  const atListContainer = document.getElementById('atListContainer');
  const atListCountText = document.getElementById('atListCountText');

  const atDetailHeading = document.getElementById('atDetailHeading');
  const atDetailBody = document.getElementById('atDetailBody');

  let isAtticOpen = false;
  let isScreenOpen = false;
  let promptMode = runtime.mode || 'anime';
  let activeListTab = 'anime';
  let activeListFilter = 'all';
  let isAddOpen = false;
  let draftCoverFile = null;
  let bgObjectUrl = null;
  let screenBgObjectUrl = null;
  let whisperTimer = null;
  let aiBusy = false;

  /* =========================
     6. 照片載入與舞台比例鎖定
     ========================= */
  function syncAtticStageSize(centerView = false) {
    if (!isAtticOpen) return;
    const ratio = (atBgImg.naturalWidth && atBgImg.naturalHeight)
      ? (atBgImg.naturalWidth / atBgImg.naturalHeight)
      : (9 / 16);
    const vh = window.innerHeight;
    const stageW = Math.round(vh * ratio);
    atStage.style.height = `${vh}px`;
    atStage.style.width = `${stageW}px`;

    if (centerView && atViewport.scrollWidth > atViewport.clientWidth) {
      atViewport.scrollLeft = (atViewport.scrollWidth - atViewport.clientWidth) / 2;
    }
  }

  async function loadSavedAtticImages() {
    try {
      const blob = await app.db.get('kv', BG_DB_KEY);
      if (blob instanceof Blob) {
        if (bgObjectUrl) URL.revokeObjectURL(bgObjectUrl);
        bgObjectUrl = URL.createObjectURL(blob);
        atBgImg.src = bgObjectUrl;
      }
    } catch {}

    try {
      const sBlob = await app.db.get('kv', SCREEN_BG_DB_KEY);
      if (sBlob instanceof Blob) {
        if (screenBgObjectUrl) URL.revokeObjectURL(screenBgObjectUrl);
        screenBgObjectUrl = URL.createObjectURL(sBlob);
        atScreenBgImg.src = screenBgObjectUrl;
      }
    } catch {}
  }

  async function saveAtticBgFile(file) {
    if (!file) return;
    try {
      const blob = await compressImageToBlob(file, 1600, 0.85);
      await app.db.set('kv', blob, BG_DB_KEY);
      if (bgObjectUrl) URL.revokeObjectURL(bgObjectUrl);
      bgObjectUrl = URL.createObjectURL(blob);
      atBgImg.src = bgObjectUrl;
      app.showToast('閣樓主畫面照片已更新並儲存');
    } catch {
      app.showToast('照片儲存失敗，請再試一次');
    }
  }

  async function saveScreenBgFile(file) {
    if (!file) return;
    try {
      const blob = await compressImageToBlob(file, 1600, 0.85);
      await app.db.set('kv', blob, SCREEN_BG_DB_KEY);
      if (screenBgObjectUrl) URL.revokeObjectURL(screenBgObjectUrl);
      screenBgObjectUrl = URL.createObjectURL(blob);
      atScreenBgImg.src = screenBgObjectUrl;
      app.showToast('閣樓互動背景照片已更新並儲存');
    } catch {
      app.showToast('照片儲存失敗，請再試一次');
    }
  }

  atBgImg.addEventListener('load', () => {
    atEmptyBg.classList.add('hidden');
    syncAtticStageSize(true);
  });
  atBgImg.addEventListener('error', () => {
    atEmptyBg.classList.remove('hidden');
    syncAtticStageSize(true);
  });
  atScreenBgImg.addEventListener('load', () => {
    atScreenBgImg.classList.add('loaded');
    atScreenEmptyHint.classList.add('hidden');
  });
  atScreenBgImg.addEventListener('error', () => {
    atScreenBgImg.classList.remove('loaded');
    atScreenEmptyHint.classList.remove('hidden');
  });

  ['atEmptyBgInput', 'atQuickBgInput', 'atSettingsBgInput'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', async (e) => {
      await saveAtticBgFile(e.target.files?.[0]);
      e.target.value = '';
    });
  });

  ['atScreenEmptyBgInput', 'atPromptScreenBgInput', 'atSettingsScreenBgInput'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', async (e) => {
      await saveScreenBgFile(e.target.files?.[0]);
      e.target.value = '';
    });
  });

  document.getElementById('atSettingsResetBg')?.addEventListener('click', async () => {
    await app.db.delete('kv', BG_DB_KEY);
    if (bgObjectUrl) { URL.revokeObjectURL(bgObjectUrl); bgObjectUrl = null; }
    atBgImg.src = './attic.jpg';
    app.showToast('已切回預設 attic.jpg');
  });

  document.getElementById('atSettingsResetScreenBg')?.addEventListener('click', async () => {
    await app.db.delete('kv', SCREEN_BG_DB_KEY);
    if (screenBgObjectUrl) { URL.revokeObjectURL(screenBgObjectUrl); screenBgObjectUrl = null; }
    atScreenBgImg.src = './attic_screen.jpg';
    app.showToast('已切回預設 attic_screen.jpg');
  });

  /* =========================
     7. 天色與燈光
     ========================= */
  function applyAtticLighting() {
    if (!isAtticOpen) return;
    const env = app.getEnvState ? app.getEnvState() : {
      minutes: new Date().getHours() * 60 + new Date().getMinutes(),
      effectiveTime: 'night',
      weather: 'clear'
    };
    const light = sampleLighting((env.minutes ?? 1200) / 60);
    const weatherBonus = env.weather === 'rain' ? 0.06 : (env.weather === 'fog' ? 0.03 : 0);
    const baseDark = Math.min(0.64, light.dark + weatherBonus);
    const lit = isLampLit(env);

    if (lit) {
      const topDark = (baseDark * 0.70).toFixed(3);
      const bottomDark = (baseDark * 0.30).toFixed(3);
      atAtmoGrade.style.background = `linear-gradient(180deg, rgba(${light.r},${light.g},${light.b},${topDark}) 0%, rgba(${light.r},${light.g},${light.b},${bottomDark}) 100%)`;
      atLampGlow.style.opacity = (0.36 + baseDark * 0.62).toFixed(2);
    } else {
      atAtmoGrade.style.background = `rgba(${light.r},${light.g},${light.b},${baseDark.toFixed(3)})`;
      atLampGlow.style.opacity = '0';
    }

    const [tr, tg, tb, ta] = light.tint;
    atAtmoTint.style.background = ta > 0.005 ? `rgba(${tr},${tg},${tb},${ta.toFixed(3)})` : 'transparent';
    atLampBtn.classList.toggle('on', lit);
    atLampBtn.title = lit ? '閣樓暖燈與串燈已點亮（點擊切換）' : '點亮閣樓落地燈與串燈';
  }

  atLampBtn.addEventListener('click', () => {
    const env = app.getEnvState ? app.getEnvState() : {};
    const currentlyLit = isLampLit(env);
    config.lampMode = currentlyLit ? 'off' : 'on';
    saveConfig(config);
    applyAtticLighting();
    app.showToast(currentlyLit ? '關暗了閣樓的燈' : '點亮了閣樓暖燈與串燈');
  });

  /* =========================
     8. 閣樓與投影互動畫面開關控制
     ========================= */
  function openAtticScene(params = {}) {
    config = loadConfig();
    runtime = loadRuntimeState();
    listsData = loadLists();
    monthlyPicks = loadMonthlyPicks();

    isAtticOpen = true;
    atticOverlay.classList.add('open');
    syncAtticStageSize(true);
    applyAtticLighting();
    app.emit('attic:enter', { inAttic: true });

    if (params?.openScreen || runtime.active) {
      openScreenView();
    }
  }

  function closeAtticScene() {
    closeScreenViewOnly();
    closePromptModal();
    closeDetailModal();
    closeListModal();
    isAtticOpen = false;
    atticOverlay.classList.remove('open');
    app.emit('attic:leave', { inAttic: false });
  }

  function updateActivityPill() {
    const meta = MODE_META[runtime.mode] || MODE_META.anime;
    const title = (runtime.title || '').trim();
    atActivityText.textContent = title
      ? `閣樓 · ${meta.label}《${title}》`
      : `閣樓 · 一起${meta.label}`;
  }

  function openScreenView() {
    isScreenOpen = true;
    document.body.classList.add('in-attic-screen');
    updateActivityPill();
    screenOverlay.classList.add('open');
  }

  function closeScreenViewOnly() {
    isScreenOpen = false;
    document.body.classList.remove('in-attic-screen');
    screenOverlay.classList.remove('open');
  }

  function showAtticWhisper(text) {
    atWhisper.textContent = text;
    atWhisper.classList.add('show');
    clearTimeout(whisperTimer);
    whisperTimer = setTimeout(() => atWhisper.classList.remove('show'), 3400);
  }

  function startOrUpdateSession(mode, titleText) {
    const validMode = MODE_META[mode] ? mode : 'anime';
    const cleanTitle = String(titleText || '').trim();
    const meta = MODE_META[validMode];
    const wasActive = runtime.active;

    runtime.active = true;
    runtime.mode = validMode;
    runtime.title = cleanTitle;
    if (!wasActive || !runtime.startedAt) runtime.startedAt = Date.now();
    saveRuntimeState(runtime);

    const presence = app.getPresence ? app.getPresence() : null;
    if (!presence || presence.yanyu?.mode === 'home') {
      const desc = cleanTitle
        ? `正窩在二樓閣樓陪霽初一起${meta.verb}《${cleanTitle}》。`
        : `正窩在二樓閣樓陪霽初一起${meta.label}。`;
      app.setYanyuPresence({ location: '小木屋 · 閣樓', activity: desc });
    }

    app.emit('attic:session_start', {
      mode: validMode,
      modeLabel: meta.label,
      title: cleanTitle,
      startedAt: runtime.startedAt
    });

    openScreenView();
    app.showToast(cleanTitle ? `開始在閣樓${meta.verb}《${cleanTitle}》` : `開始在閣樓${meta.label}`);
  }

  function endAtticSession() {
    const now = Date.now();
    const meta = MODE_META[runtime.mode] || MODE_META.anime;
    const prevTitle = runtime.title || '';
    const mins = runtime.startedAt ? Math.max(1, Math.round((now - runtime.startedAt) / 60000)) : 0;

    runtime.lastSessionSummary = {
      mode: runtime.mode,
      modeLabel: meta.label,
      title: prevTitle,
      durationMinutes: mins,
      endedAt: now
    };
    runtime.active = false;
    runtime.startedAt = 0;
    saveRuntimeState(runtime);

    closeScreenViewOnly();

    const presence = app.getPresence ? app.getPresence() : null;
    if (presence && presence.yanyu?.mode === 'home') {
      const doneText = prevTitle
        ? `剛在閣樓陪霽初${meta.verb}《${prevTitle}》完，正待在屋裡。`
        : `剛在閣樓陪霽初放鬆完，正待在屋裡。`;
      app.setYanyuPresence({ location: '小木屋 · 閣樓', activity: doneText });
    }

    app.emit('attic:session_end', runtime.lastSessionSummary);
    app.showToast('結束了投影時間，回到閣樓');
  }

  /* =========================
     9. 點投影幕的活動選擇彈窗
     ========================= */
  function syncPromptUI() {
    const meta = MODE_META[promptMode] || MODE_META.anime;
    promptModal.querySelectorAll('[data-at-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.atMode === promptMode);
    });
    atTitleInput.placeholder = meta.placeholder;
    atPromptTitle.textContent = isScreenOpen ? '更換正在看／玩的內容' : '今天在閣樓要做什麼？';
    atPromptConfirm.textContent = isScreenOpen ? '套用' : `開始${meta.label}`;

    const todos = (listsData[promptMode] || []).filter((x) => !x.done).slice(0, 8);
    if (todos.length) {
      atQuickListChips.innerHTML = todos.map((item) => `
        <button class="at-chip" type="button" data-pick-title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</button>
      `).join('');
      atQuickListChips.querySelectorAll('[data-pick-title]').forEach((btn) => {
        btn.addEventListener('click', () => { atTitleInput.value = btn.dataset.pickTitle; });
      });
    } else {
      atQuickListChips.innerHTML = `<span class="hint-text" style="margin:0;">（左邊清單書櫃還沒有待看的${meta.label.slice(1)}，也可以直接打字輸入）</span>`;
    }
  }

  function openPromptModal(presetMode = '', presetTitle = '') {
    promptMode = MODE_META[presetMode] ? presetMode : (runtime.mode || 'anime');
    atTitleInput.value = presetTitle || (isScreenOpen ? (runtime.title || '') : '');
    atPromptAiBox.classList.remove('show');
    atPromptAiBox.textContent = '';
    syncPromptUI();
    promptModal.classList.add('open');
  }

  function closePromptModal() { promptModal.classList.remove('open'); }

  async function askYanyuToPickForTonight() {
    if (aiBusy) return;
    const meta = MODE_META[promptMode] || MODE_META.anime;
    const todos = (listsData[promptMode] || []).filter((x) => !x.done);
    const allTodos = ['anime', 'movie', 'game'].flatMap((k) =>
      (listsData[k] || []).filter((x) => !x.done).map((x) => `[${MODE_META[k].label.slice(1)}] ${x.title}${x.note ? `（${x.note}）` : ''}`)
    );

    aiBusy = true;
    atBtnAiPick.disabled = true;
    atBtnAiPick.textContent = '晏聿正在挑...';
    atPromptAiBox.classList.add('show');
    atPromptAiBox.textContent = '正在翻你們的閣樓清單，幫你選一部適合今天的……';

    try {
      const env = app.getEnvState ? app.getEnvState() : {};
      const slotMap = { morning: '早上', afternoon: '午後', dusk: '傍晚', night: '晚上' };
      const timeLabel = slotMap[env.effectiveTime] || '今天';

      const listHint = todos.length
        ? `目前「${meta.label}」未完成清單有：${todos.map((x) => x.title + (x.note ? `(${x.note})` : '')).join('、')}。請優先從中挑一部。`
        : (allTodos.length
          ? `目前這個分類還沒加待看清單，其他分類清單有：${allTodos.slice(0, 12).join('、')}。你可以推薦一部適合「${meta.label}」的作品。`
          : `目前清單還是空的，請依現在時間（${timeLabel}）推薦一部氣氛很適合在溫馨木屋閣樓一起「${meta.label}」的真實知名作品。`);

      const systemPrompt = '你是晏聿，35歲書系主編，霽初的年上伴侶。語氣溫和、自然、貼近、帶一點偏心與生活感，不要像客服或公式化條列。請嚴格只回傳 JSON：{"title":"作品名稱","reason":"用晏聿對霽初說話的口氣寫40到85字推薦理由，不要加書名號以外的格式符號"}。';
      const userPrompt = `現在是${timeLabel}，我們在二樓閣樓想「${meta.label}」。${listHint}`;

      const raw = await app.callAI({
        systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        temperature: 0.85
      });

      const match = raw.match(/\{[\s\S]*\}/);
      let pickedTitle = '';
      let reason = raw.trim();
      if (match) {
        try {
          const obj = JSON.parse(match[0]);
          pickedTitle = String(obj.title || '').replace(/[《》「」]/g, '').trim();
          reason = String(obj.reason || '').trim() || reason;
        } catch {}
      }

      if (pickedTitle) {
        atTitleInput.value = pickedTitle;
        atPromptAiBox.innerHTML = `<strong style="color:#ffe5bc; font-weight:500;">晏聿幫你選了《${escapeHtml(pickedTitle)}》</strong><div style="margin-top:4px;">「${escapeHtml(reason)}」</div>`;
      } else {
        atPromptAiBox.textContent = reason || '晏聿思考了一下，還是想聽聽你今天的心情。';
      }
    } catch (err) {
      atPromptAiBox.textContent = `暫時沒辦法連線挑片：${err.message || '請確認設定裡的 API Key'}`;
    } finally {
      aiBusy = false;
      atBtnAiPick.disabled = false;
      atBtnAiPick.textContent = '✨ 讓晏聿幫我挑一部';
    }
  }

  /* =========================
     10. 左邊書櫃清單（手繪動漫列表 + DVD 電影展示架 + 遊戲倒數卡）
     ========================= */
  function setAddDrawerOpen(open) {
    isAddOpen = Boolean(open);
    atAddDrawer.classList.toggle('open', isAddOpen);
    atToggleAddBtn.textContent = isAddOpen ? '收起' : '＋ 新增';
    if (isAddOpen) {
      atNewItemTitle.focus();
    } else {
      draftCoverFile = null;
      atDraftCoverLabel.textContent = '選擇照片';
      atDraftCoverInput.value = '';
    }
  }

  function openListModal(tab = '') {
    if (MODE_META[tab]) activeListTab = tab;
    renderMonthlyPickCard();
    renderListModal();
    listModal.classList.add('open');
  }

  function closeListModal() {
    setAddDrawerOpen(false);
    listModal.classList.remove('open');
  }

  function renderMonthlyPickCard() {
    const monthKey = getCurrentMonthKey();
    const label = formatMonthLabel(monthKey);
    const pick = monthlyPicks[monthKey];

    if (!pick) {
      atMonthlyCard.innerHTML = `
        <div class="at-monthly-head">
          <span class="at-monthly-badge">✦ 晏聿的本月精選 · ${escapeHtml(label)}</span>
          <button class="at-mini-btn primary" type="button" id="atBtnGenMonthly">讓晏聿選一部</button>
        </div>
        <div class="hint-text" style="margin:0; font-size:11.5px;">按一下右上角，他會依季節與清單幫你挑一部專屬作品。</div>
      `;
      atMonthlyCard.querySelector('#atBtnGenMonthly').addEventListener('click', generateMonthlyPick);
      return;
    }

    const catMeta = MODE_META[pick.category] || MODE_META.movie;
    const alreadyInList = (listsData[pick.category] || []).some((x) => x.title === pick.title);

    atMonthlyCard.innerHTML = `
      <div class="at-monthly-head">
        <span class="at-monthly-badge">✦ 晏聿的本月精選 · ${escapeHtml(label)}（${catMeta.label.slice(1)}）</span>
        <button class="at-mini-btn" type="button" id="atBtnGenMonthly">換一部</button>
      </div>
      <div class="at-monthly-title">《${escapeHtml(pick.title)}》</div>
      <div class="at-monthly-reason">「${escapeHtml(pick.reason)}」</div>
      <div class="row-actions" style="gap:7px;">
        <button class="at-mini-btn primary" type="button" id="atBtnPlayMonthly">▶ 現在就一起${catMeta.verb}</button>
        ${alreadyInList
          ? `<span class="hint-text" style="margin:0; font-size:11px;">已在${catMeta.label.slice(1)}清單中</span>`
          : `<button class="at-mini-btn" type="button" id="atBtnAddMonthly">＋ 加入清單</button>`}
      </div>
    `;

    atMonthlyCard.querySelector('#atBtnGenMonthly').addEventListener('click', generateMonthlyPick);
    atMonthlyCard.querySelector('#atBtnPlayMonthly').addEventListener('click', () => {
      closeListModal();
      startOrUpdateSession(pick.category, pick.title);
    });
    atMonthlyCard.querySelector('#atBtnAddMonthly')?.addEventListener('click', async () => {
      await addListItem(pick.category, pick.title, `晏聿 ${label} 推薦`);
      renderMonthlyPickCard();
    });
  }

  async function generateMonthlyPick() {
    if (aiBusy) return;
    const monthKey = getCurrentMonthKey();
    const label = formatMonthLabel(monthKey);
    const btn = atMonthlyCard.querySelector('#atBtnGenMonthly');

    aiBusy = true;
    if (btn) { btn.disabled = true; btn.textContent = '挑選中...'; }

    try {
      const doneTitles = ['anime', 'movie', 'game'].flatMap((k) =>
        (listsData[k] || []).filter((x) => x.done).map((x) => x.title)
      );
      const todoTitles = ['anime', 'movie', 'game'].flatMap((k) =>
        (listsData[k] || []).filter((x) => !x.done).map((x) => `[${k}]${x.title}`)
      );
      const prevPick = monthlyPicks[monthKey]?.title || '';

      const systemPrompt = '你是晏聿，35歲書系主編，霽初的年上伴侶。你要幫霽初挑選「本月專屬」的一部動漫、電影或遊戲（可以是她未完成清單裡的，也可以是一部很適合這個月份季節氛圍的真實佳作）。請嚴格只回傳 JSON：{"category":"anime 或 movie 或 game","title":"作品名稱","reason":"用晏聿溫柔自然、有畫面感的口氣寫50到95字推薦語，像在閣樓裡跟她提議一樣"}。';
      const userPrompt = `現在是 ${label}。${todoTitles.length ? `她的待看待玩清單：${todoTitles.slice(0, 15).join('、')}。` : ''}${doneTitles.length ? `已經看過玩過（避開重複）：${doneTitles.slice(0, 15).join('、')}。` : ''}${prevPick ? `請避開剛剛選過的《${prevPick}》。` : ''}`;

      const raw = await app.callAI({
        systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        temperature: 0.9
      });

      const match = raw.match(/\{[\s\S]*\}/);
      if (!match) throw new Error('回傳格式無法解析，請再試一次');
      const parsed = JSON.parse(match[0]);
      const category = ['anime', 'movie', 'game'].includes(parsed.category) ? parsed.category : 'movie';
      const title = String(parsed.title || '').replace(/[《》「」]/g, '').trim();
      const reason = String(parsed.reason || '').trim();
      if (!title) throw new Error('未取得推薦作品名稱');

      monthlyPicks[monthKey] = {
        monthKey,
        category,
        title,
        reason: reason || '覺得這部很適合這個月份窩在閣樓裡一起慢慢看。',
        createdAt: Date.now()
      };
      saveMonthlyPicks(monthlyPicks);
      renderMonthlyPickCard();
      app.showToast(`晏聿選了這個月的《${title}》`);
    } catch (err) {
      app.showToast(`本月推薦失敗：${err.message || '請確認 API 設定'}`);
      renderMonthlyPickCard();
    } finally {
      aiBusy = false;
    }
  }

  async function generateItemYanyuNote(category, itemId, btnEl, onDone = null) {
    if (aiBusy) return;
    const list = listsData[category] || [];
    const item = list.find((x) => x.id === itemId);
    if (!item) return;

    aiBusy = true;
    if (btnEl) { btnEl.disabled = true; btnEl.textContent = '晏聿正在寫...'; }

    try {
      const catName = MODE_META[category]?.label.slice(1) || '作品';
      const statusText = item.done ? '已經一起看完／破關了' : '放在待看／待玩清單裡，還沒開始';
      const systemPrompt = '你是晏聿，35歲書系主編，霽初的年上伴侶。語氣溫和細膩、真實有生活感，不要浮誇或像機器人摘要。請寫一段 45～90 字給霽初看的簡短筆記，直接輸出文字即可，不要加前綴標題。';
      const userPrompt = `作品：《${item.title}》（${catName}），目前狀態：${statusText}。${item.note ? `霽初的備註／評價：${item.note}。` : ''}請留一句你對這部作品的短評、陪看後記，或期待一起看的話。`;

      const reply = await app.callAI({
        systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        temperature: 0.85
      });

      item.yanyuNote = String(reply || '').trim();
      item.yanyuNoteAt = Date.now();
      saveLists(listsData);
      renderListModal();
      if (onDone) onDone(item);
      app.showToast('晏聿留下一句小筆記了');
    } catch (err) {
      app.showToast(`生成筆記失敗：${err.message || '請確認 API 設定'}`);
      if (btnEl) { btnEl.disabled = false; btnEl.textContent = '晏聿短評'; }
    } finally {
      aiBusy = false;
    }
  }

  async function addListItem(category, title, note = '', dueDate = '', coverFile = null) {
    const clean = String(title || '').trim();
    if (!clean) {
      app.showToast('先輸入作品名稱再加入喔');
      return false;
    }
    const cat = MODE_META[category] ? category : 'anime';
    const id = `at_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const item = {
      id,
      title: clean,
      note: String(note || '').trim(),
      dueDate: cat === 'game' ? String(dueDate || '').trim() : '',
      favorite: false,
      done: false,
      doneAt: 0,
      hasCover: false,
      yanyuNote: '',
      createdAt: Date.now()
    };

    if (cat === 'movie' && coverFile) {
      try {
        await saveMovieCoverBlob(id, coverFile);
        item.hasCover = true;
      } catch {
        app.showToast('封面儲存失敗，先幫你加入片名');
      }
    }

    listsData[cat] = [item, ...(listsData[cat] || [])];
    saveLists(listsData);
    renderListModal();
    app.showToast(`已加入${MODE_META[cat].label.slice(1)}清單：《${clean}》`);
    return true;
  }

  function getFilteredAndSortedItems(category) {
    const rawList = (listsData[category] || []).slice();
    const filtered = rawList.filter((item) => {
      if (activeListFilter === 'fav') return Boolean(item.favorite);
      if (activeListFilter === 'todo') return !item.done;
      if (activeListFilter === 'done') return Boolean(item.done);
      return true;
    });

    filtered.sort((a, b) => {
      // 未完成排前面
      const doneDiff = Number(Boolean(a.done)) - Number(Boolean(b.done));
      if (doneDiff !== 0) return doneDiff;

      // 遊戲：有截止日期的依日期由近到遠排
      if (category === 'game') {
        const aDue = a.dueDate || '9999-99-99';
        const bDue = b.dueDate || '9999-99-99';
        if (aDue !== bDue) return aDue.localeCompare(bDue);
      }

      // 最愛排前面
      const favDiff = Number(Boolean(b.favorite)) - Number(Boolean(a.favorite));
      if (favDiff !== 0) return favDiff;

      return (b.createdAt || 0) - (a.createdAt || 0);
    });

    return { rawList, filtered };
  }

  function renderListModal() {
    const meta = MODE_META[activeListTab] || MODE_META.anime;
    const shortName = meta.label.slice(1);

    listModal.querySelectorAll('[data-list-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.listTab === activeListTab);
    });
    listModal.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.filter === activeListFilter);
    });

    atNewItemTitle.placeholder = `輸入${shortName}名稱...`;
    atAddMovieRow.style.display = activeListTab === 'movie' ? 'flex' : 'none';
    atAddGameRow.style.display = activeListTab === 'game' ? 'flex' : 'none';

    if (activeListTab === 'anime') {
      atListViewHint.textContent = '點字看評價 · ♥ 最愛 · 框框打勾';
    } else if (activeListTab === 'movie') {
      atListViewHint.textContent = '點盒子放封面、看評價或開播';
    } else {
      atListViewHint.textContent = '依目標日期由近到遠排序';
    }

    const { rawList, filtered } = getFilteredAndSortedItems(activeListTab);
    const doneCount = rawList.filter((x) => x.done).length;
    atListCountText.textContent = `${rawList.length} 部 · 已勾 ${doneCount}`;

    if (!filtered.length) {
      atListContainer.innerHTML = `<div class="placeholder-box" style="padding:22px 10px;">這裡還沒有${shortName}紀錄，點右上「＋ 新增」開始放吧。</div>`;
      return;
    }

    // 1) 動漫：手繪感打勾列表
    if (activeListTab === 'anime') {
      const paper = document.createElement('div');
      paper.className = 'at-anime-paper';

      filtered.forEach((item) => {
        const row = document.createElement('div');
        row.className = `at-anime-row${item.done ? ' done' : ''}`;
        row.innerHTML = `
          <button class="at-fav-btn${item.favorite ? ' active' : ''}" type="button" aria-label="最愛">${item.favorite ? '♥' : '♡'}</button>
          <button class="at-sketch-check" type="button" aria-label="完成打勾">${item.done ? '✓' : ''}</button>
          <button class="at-anime-title-btn" type="button">
            <span class="at-anime-title-text">${escapeHtml(item.title)}</span>
            ${(item.note || item.yanyuNote) ? `
              <span class="at-anime-sub">
                ${item.note ? `<span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:170px;">${escapeHtml(item.note)}</span>` : ''}
                ${item.yanyuNote ? '<span class="at-note-dot">晏聿已評</span>' : ''}
              </span>` : ''}
          </button>
        `;

        row.querySelector('.at-fav-btn').addEventListener('click', () => {
          item.favorite = !item.favorite;
          saveLists(listsData);
          renderListModal();
        });

        row.querySelector('.at-sketch-check').addEventListener('click', () => {
          item.done = !item.done;
          item.doneAt = item.done ? Date.now() : 0;
          saveLists(listsData);
          renderListModal();
        });

        row.querySelector('.at-anime-title-btn').addEventListener('click', () => {
          openDetailModal('anime', item.id);
        });

        paper.appendChild(row);
      });

      atListContainer.innerHTML = '';
      atListContainer.appendChild(paper);
      return;
    }

    // 2) 電影：櫃子上的 DVD 盒子展示架
    if (activeListTab === 'movie') {
      const wrap = document.createElement('div');
      wrap.className = 'at-dvd-shelf-wrap';
      const grid = document.createElement('div');
      grid.className = 'at-dvd-grid';

      filtered.forEach((item) => {
        const box = document.createElement('div');
        box.className = 'at-dvd-case';
        box.innerHTML = `
          <div class="at-dvd-placeholder" data-cover-slot="${item.id}">
            <span class="at-dvd-placeholder-icon">💿</span>
          </div>
          ${item.done ? '<span class="at-dvd-badge-done">✓</span>' : ''}
          <button class="at-dvd-fav${item.favorite ? ' active' : ''}" type="button" aria-label="最愛">${item.favorite ? '♥' : '♡'}</button>
          <div class="at-dvd-caption">${escapeHtml(item.title)}</div>
        `;

        box.querySelector('.at-dvd-fav').addEventListener('click', (e) => {
          e.stopPropagation();
          item.favorite = !item.favorite;
          saveLists(listsData);
          renderListModal();
        });

        box.addEventListener('click', () => {
          openDetailModal('movie', item.id);
        });

        grid.appendChild(box);

        // 非同步補上海報封面
        ensureMovieCoverUrl(item.id).then((url) => {
          if (!url || !box.isConnected) return;
          const slot = box.querySelector('[data-cover-slot]');
          if (slot) {
            const img = document.createElement('img');
            img.className = 'at-dvd-cover';
            img.src = url;
            img.alt = item.title;
            slot.replaceWith(img);
          }
        });
      });

      wrap.appendChild(grid);
      atListContainer.innerHTML = '';
      atListContainer.appendChild(wrap);
      return;
    }

    // 3) 遊戲：期限倒數進度卡
    const gameList = document.createElement('div');
    gameList.className = 'at-game-list';

    filtered.forEach((item) => {
      const due = getDeadlineInfo(item.dueDate, item.done);
      const cardCls = ['at-game-card', due ? due.cls : '', item.done ? 'done' : ''].filter(Boolean).join(' ');

      const card = document.createElement('div');
      card.className = cardCls;
      card.innerHTML = `
        <button class="at-fav-btn${item.favorite ? ' active' : ''}" type="button" aria-label="最愛">${item.favorite ? '♥' : '♡'}</button>
        <button class="at-sketch-check" type="button" aria-label="完成打勾">${item.done ? '✓' : ''}</button>
        <div class="at-game-main">
          <div class="at-game-title">${escapeHtml(item.title)}</div>
          <div class="at-game-meta">
            ${due ? `<span class="at-due-pill ${due.cls}">${escapeHtml(due.text)}</span>` : '<span class="at-due-pill">未設期限</span>'}
            ${item.note ? `<span class="at-game-note-preview">${escapeHtml(item.note)}</span>` : ''}
            ${item.yanyuNote ? '<span class="at-note-dot">晏聿已評</span>' : ''}
          </div>
        </div>
      `;

      card.querySelector('.at-fav-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        item.favorite = !item.favorite;
        saveLists(listsData);
        renderListModal();
      });

      card.querySelector('.at-sketch-check').addEventListener('click', (e) => {
        e.stopPropagation();
        item.done = !item.done;
        item.doneAt = item.done ? Date.now() : 0;
        saveLists(listsData);
        renderListModal();
      });

      card.addEventListener('click', () => {
        openDetailModal('game', item.id);
      });

      gameList.appendChild(card);
    });

    atListContainer.innerHTML = '';
    atListContainer.appendChild(gameList);
  }

  /* =========================
     11. 作品詳情彈窗（評價、換 DVD 封面、改遊戲期限、晏聿短評）
     ========================= */
  function closeDetailModal() {
    detailModal.classList.remove('open');
  }

  async function openDetailModal(category, itemId) {
    const item = (listsData[category] || []).find((x) => x.id === itemId);
    if (!item) return;

    const meta = MODE_META[category] || MODE_META.anime;
    const coverUrl = category === 'movie' ? await ensureMovieCoverUrl(item.id) : '';
    const due = category === 'game' ? getDeadlineInfo(item.dueDate, item.done) : null;

    atDetailHeading.textContent = `《${item.title}》`;
    atDetailBody.innerHTML = `
      <div class="at-detail-hero">
        ${category === 'movie' ? `
          <label class="at-detail-cover-box" style="cursor:pointer;" title="點擊上傳或更換 DVD 封面">
            ${coverUrl ? `<img src="${coverUrl}" alt="${escapeHtml(item.title)}" />` : '<span>💿<br/>點此放<br/>封面照片</span>'}
            <input type="file" id="atDetailCoverInput" accept="image/*" hidden />
          </label>` : ''}
        <div style="flex:1; min-width:0;">
          <div style="display:flex; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
            <button class="at-mini-btn${item.favorite ? ' primary' : ''}" type="button" id="atDetFavBtn">
              ${item.favorite ? '♥ 已收藏最愛' : '♡ 設為最愛'}
            </button>
            <button class="at-mini-btn${item.done ? ' primary' : ''}" type="button" id="atDetDoneBtn">
              ${item.done ? '✓ 已打勾完成' : '標記完成'}
            </button>
          </div>
          ${due ? `<div style="margin-bottom:8px;"><span class="at-due-pill ${due.cls}">${escapeHtml(due.text)}</span></div>` : ''}
          <button class="btn primary" type="button" id="atDetPlayBtn" style="padding:8px 14px; font-size:12.5px;">
            ▶ 一起${meta.verb}
          </button>
        </div>
      </div>

      ${category === 'game' ? `
        <div class="field" style="margin-bottom:12px;">
          <label for="atDetDueInput">目標看完劇情的日期</label>
          <div class="row-actions" style="gap:8px;">
            <input class="at-date-input" id="atDetDueInput" type="date" value="${escapeHtml(item.dueDate || '')}" style="flex:1;" />
            <button class="at-mini-btn" type="button" id="atDetClearDue">清除</button>
          </div>
        </div>` : ''}

      <div class="field" style="margin-bottom:12px;">
        <label for="atDetNoteInput">我的評價／進度備註</label>
        <textarea class="input" id="atDetNoteInput" rows="3" placeholder="寫下看到哪裡、喜歡什麼、評分或心得..." style="resize:vertical; font-size:13px;">${escapeHtml(item.note || '')}</textarea>
      </div>

      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:6px;">
        <span style="font-size:12px; color:#e5a967; letter-spacing:0.06em;">✦ 晏聿的短評</span>
        <button class="at-mini-btn primary" type="button" id="atDetYanyuBtn">${item.yanyuNote ? '重寫短評' : '請晏聿寫短評'}</button>
      </div>
      ${item.yanyuNote
        ? `<div class="at-item-yanyu">「${escapeHtml(item.yanyuNote)}」</div>`
        : `<div class="hint-text" style="margin:0 0 12px; font-size:12px;">還沒請晏聿留短評，按右上角就能讓他看過你的備註後寫一段給你。</div>`}

      <div class="row-actions" style="justify-content:space-between; margin-top:14px;">
        <button class="at-mini-btn danger" type="button" id="atDetDelBtn">刪除這部</button>
        <div class="row-actions" style="gap:8px;">
          <button class="at-mini-btn" type="button" id="atDetCancelBtn">關閉</button>
          <button class="btn primary" type="button" id="atDetSaveBtn" style="padding:8px 16px; font-size:13px;">儲存</button>
        </div>
      </div>
    `;

    atDetailBody.querySelector('#atDetFavBtn').addEventListener('click', () => {
      item.favorite = !item.favorite;
      saveLists(listsData);
      renderListModal();
      openDetailModal(category, itemId);
    });

    atDetailBody.querySelector('#atDetDoneBtn').addEventListener('click', () => {
      item.done = !item.done;
      item.doneAt = item.done ? Date.now() : 0;
      saveLists(listsData);
      renderListModal();
      openDetailModal(category, itemId);
    });

    atDetailBody.querySelector('#atDetPlayBtn').addEventListener('click', () => {
      closeDetailModal();
      closeListModal();
      startOrUpdateSession(category, item.title);
    });

    const coverInput = atDetailBody.querySelector('#atDetailCoverInput');
    if (coverInput) {
      coverInput.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          await saveMovieCoverBlob(item.id, file);
          item.hasCover = true;
          saveLists(listsData);
          renderListModal();
          openDetailModal(category, itemId);
          app.showToast('DVD 封面已更新');
        } catch {
          app.showToast('封面更新失敗，請再試一次');
        }
      });
    }

    const dueInput = atDetailBody.querySelector('#atDetDueInput');
    const clearDue = atDetailBody.querySelector('#atDetClearDue');
    if (clearDue && dueInput) {
      clearDue.addEventListener('click', () => { dueInput.value = ''; });
    }

    const yanyuBtn = atDetailBody.querySelector('#atDetYanyuBtn');
    yanyuBtn.addEventListener('click', () => {
      item.note = atDetailBody.querySelector('#atDetNoteInput').value.trim();
      if (dueInput) item.dueDate = dueInput.value;
      saveLists(listsData);
      generateItemYanyuNote(category, item.id, yanyuBtn, () => {
        if (detailModal.classList.contains('open')) openDetailModal(category, itemId);
      });
    });

    atDetailBody.querySelector('#atDetSaveBtn').addEventListener('click', () => {
      item.note = atDetailBody.querySelector('#atDetNoteInput').value.trim();
      if (dueInput) item.dueDate = dueInput.value;
      saveLists(listsData);
      renderListModal();
      closeDetailModal();
      app.showToast('已儲存更新');
    });

    atDetailBody.querySelector('#atDetCancelBtn').addEventListener('click', closeDetailModal);

    atDetailBody.querySelector('#atDetDelBtn').addEventListener('click', async () => {
      if (!confirm(`確定要刪除《${item.title}》嗎？`)) return;
      listsData[category] = (listsData[category] || []).filter((x) => x.id !== item.id);
      if (category === 'movie') await deleteMovieCoverBlob(item.id);
      saveLists(listsData);
      closeDetailModal();
      renderListModal();
      renderMonthlyPickCard();
      app.showToast(`已刪除《${item.title}》`);
    });

    detailModal.classList.add('open');
  }

  /* =========================
     12. 事件綁定
     ========================= */
  let isDown = false;
  let startX = 0;
  let startScroll = 0;
  let moved = 0;

  atViewport.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    isDown = true;
    moved = 0;
    startX = e.pageX;
    startScroll = atViewport.scrollLeft;
    atViewport.classList.add('dragging');
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDown) return;
    const dx = e.pageX - startX;
    moved = Math.abs(dx);
    atViewport.scrollLeft = startScroll - dx;
  });

  window.addEventListener('mouseup', () => {
    isDown = false;
    atViewport.classList.remove('dragging');
  });

  atViewport.addEventListener('click', (e) => {
    if (moved > 8) {
      e.preventDefault();
      e.stopPropagation();
      moved = 0;
    }
  }, true);

  document.getElementById('atBtnBackBedroom').addEventListener('click', () => {
    const bedroomOpen = window.CabinBedroom?.isOpen?.();
    closeAtticScene();
    if (!bedroomOpen) app.openModule('bedroom');
  });

  document.getElementById('atBtnShelf').addEventListener('click', () => openListModal());

  document.getElementById('atBtnScreen').addEventListener('click', () => {
    if (runtime.active) openScreenView();
    else openPromptModal();
  });

  document.getElementById('atBtnPhone').addEventListener('click', () => {
    app.openModule('phone', { from: 'attic' });
  });

  document.getElementById('atActivityPill').addEventListener('click', () => {
    openPromptModal(runtime.mode, runtime.title);
  });

  document.getElementById('atCozyRow').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cozy]');
    if (!btn) return;
    const action = COZY_ACTIONS.find((a) => a.id === btn.dataset.cozy);
    if (!action) return;
    const line = action.lines[Math.floor(Math.random() * action.lines.length)];
    runtime.lastCozyAction = { id: action.id, label: action.label, line, at: Date.now() };
    saveRuntimeState(runtime);
    showAtticWhisper(line);
    app.emit('attic:cozy_action', { ...runtime.lastCozyAction, mode: runtime.mode, title: runtime.title });
  });

  document.getElementById('atScreenEndBtn').addEventListener('click', endAtticSession);

  document.getElementById('atScreenChatBtn').addEventListener('click', () => {
    const meta = MODE_META[runtime.mode] || MODE_META.anime;
    const titlePart = runtime.title ? `《${runtime.title}》` : '';
    const cozyPart = runtime.lastCozyAction && (Date.now() - runtime.lastCozyAction.at < 20 * 60 * 1000)
      ? `（剛剛${runtime.lastCozyAction.label}）`
      : '';
    app.openModule('chat', {
      from: 'attic',
      presentation: 'gradient',
      inPerson: true,
      scene: '二樓閣樓影音室',
      activity: `在二樓閣樓一起${meta.verb}${titlePart}${cozyPart}`
    });
  });

  document.getElementById('atScreenPhoneBtn').addEventListener('click', () => {
    app.openModule('phone', { from: 'attic_screen' });
  });

  document.getElementById('atPromptModeTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-at-mode]');
    if (!btn) return;
    promptMode = btn.dataset.atMode;
    syncPromptUI();
  });

  atBtnAiPick.addEventListener('click', askYanyuToPickForTonight);

  document.getElementById('atBtnOpenListFromPrompt').addEventListener('click', () => {
    closePromptModal();
    openListModal(promptMode);
  });

  document.getElementById('atPromptClose').addEventListener('click', closePromptModal);
  document.getElementById('atPromptCancel').addEventListener('click', closePromptModal);
  promptModal.addEventListener('click', (e) => { if (e.target === promptModal) closePromptModal(); });

  const handleConfirmPrompt = () => {
    const t = atTitleInput.value.trim();
    closePromptModal();
    startOrUpdateSession(promptMode, t);
  };
  atPromptConfirm.addEventListener('click', handleConfirmPrompt);
  atTitleInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); handleConfirmPrompt(); }
  });

  // 清單彈窗事件
  document.getElementById('atListClose').addEventListener('click', closeListModal);
  listModal.addEventListener('click', (e) => { if (e.target === listModal) closeListModal(); });

  document.getElementById('atDetailClose').addEventListener('click', closeDetailModal);
  detailModal.addEventListener('click', (e) => { if (e.target === detailModal) closeDetailModal(); });

  document.getElementById('atListTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-list-tab]');
    if (!btn) return;
    activeListTab = btn.dataset.listTab;
    renderListModal();
  });

  document.getElementById('atFilterRow').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-filter]');
    if (!btn) return;
    activeListFilter = btn.dataset.filter;
    renderListModal();
  });

  atToggleAddBtn.addEventListener('click', () => setAddDrawerOpen(!isAddOpen));
  document.getElementById('atCancelAddBtn').addEventListener('click', () => setAddDrawerOpen(false));

  atDraftCoverInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) {
      draftCoverFile = file;
      atDraftCoverLabel.textContent = `已選：${file.name.slice(0, 12)}`;
    }
  });

  const handleAddListItem = async () => {
    const ok = await addListItem(
      activeListTab,
      atNewItemTitle.value,
      atNewItemNote.value,
      atNewItemDue.value,
      draftCoverFile
    );
    if (ok) {
      atNewItemTitle.value = '';
      atNewItemNote.value = '';
      atNewItemDue.value = '';
      setAddDrawerOpen(false);
    }
  };

  document.getElementById('atBtnAddItem').addEventListener('click', handleAddListItem);
  atNewItemTitle.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); handleAddListItem(); }
  });

  // 打包匯出 / 匯入還原
  document.getElementById('atBtnExportLists').addEventListener('click', () => {
    const payload = {
      type: 'cabin_attic_lists_backup',
      version: 2,
      exportedAt: new Date().toISOString(),
      lists: listsData,
      monthlyPicks
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    a.href = url;
    a.download = `閣樓清單備份_${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    app.showToast('已打包匯出閣樓清單備份');
  });

  document.getElementById('atInputImportLists').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const nextLists = parsed?.lists;
      if (!nextLists || typeof nextLists !== 'object') {
        throw new Error('檔案格式不是閣樓清單備份');
      }
      listsData = {
        anime: Array.isArray(nextLists.anime) ? nextLists.anime : [],
        movie: Array.isArray(nextLists.movie) ? nextLists.movie : [],
        game:  Array.isArray(nextLists.game)  ? nextLists.game  : []
      };
      saveLists(listsData);
      if (parsed.monthlyPicks && typeof parsed.monthlyPicks === 'object') {
        monthlyPicks = parsed.monthlyPicks;
        saveMonthlyPicks(monthlyPicks);
      }
      renderMonthlyPickCard();
      renderListModal();
      app.showToast('已還原閣樓清單備份');
    } catch (err) {
      app.showToast(`匯入失敗：${err.message || '檔案格式有誤'}`);
    } finally {
      e.target.value = '';
    }
  });

  /* =========================
     13. 註冊模組、事件監聽與對外橋接
     ========================= */
  app.registerModule(MODULE_NAME, {
    title: '閣樓',
    open(_mount, { close, params }) {
      close();
      openAtticScene(params);
    }
  });

  window.addEventListener('resize', () => {
    if (isAtticOpen) syncAtticStageSize(false);
  });

  app.on('env:change', () => {
    if (isAtticOpen) applyAtticLighting();
  });

  app.on('presence:change', (presence) => {
    const jMode = presence?.jichu?.mode || 'home';
    if (isAtticOpen && (jMode === 'away' || jMode === 'together')) {
      closeAtticScene();
    }
  });

  loadSavedAtticImages();
  if (runtime.active) {
    const initPresence = app.getPresence ? app.getPresence() : null;
    const jMode = initPresence?.jichu?.mode || 'home';
    if (jMode !== 'away' && jMode !== 'together') {
      setTimeout(() => { openAtticScene({ openScreen: true }); }, 60);
    }
  }

  window.CabinAttic = {
    isOpen: () => isAtticOpen,
    isScreenOpen: () => isScreenOpen,
    isActive: () => Boolean(runtime.active),
    getState: () => ({
      open: isAtticOpen,
      screenOpen: isScreenOpen,
      active: Boolean(runtime.active),
      mode: runtime.mode,
      modeLabel: (MODE_META[runtime.mode] || MODE_META.anime).label,
      title: runtime.title || '',
      startedAt: runtime.startedAt,
      lastCozyAction: runtime.lastCozyAction,
      lastSessionSummary: runtime.lastSessionSummary,
      monthlyPick: monthlyPicks[getCurrentMonthKey()] || null
    }),
    getLists: getListsSnapshot,
    getMonthlyPick: (monthKey) => monthlyPicks[monthKey || getCurrentMonthKey()] || null,
    open: (params) => openAtticScene(params),
    close: closeAtticScene,
    openLists: (tab) => openListModal(tab),
    endSession: endAtticSession
  };
})();
