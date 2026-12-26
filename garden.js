(() => {
  'use strict';

  const app = window.CabinApp;
  if (!app) {
    console.warn('garden.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 常數、預設月份與狀態讀寫
     ========================= */
  const MODULE_NAME = 'garden';
  const CFG_KEY = 'cabin_garden_config';
  const STATE_KEY = 'cabin_garden_state';
  const CARRY_NOTE_KEY = 'cabin_garden_carry_note';
  const CHAIR_BG_DB_KEY = 'garden_chair_bg_blob';
  const STYLE_ID = 'cabin-garden-styles';

  const READING_PRESETS = ['一起讀書', '看小說', '發呆', '聽音樂看書'];

  const DEFAULT_MONTHS = [
    { month: 1,  cn: '一月',   label: '寒梅初綻',   flowerName: '寒梅',     line: '指尖拂過枝頭薄霜，聞到一點清冷的甜香。' },
    { month: 2,  cn: '二月',   label: '早春山茶',   flowerName: '早春山茶', line: '花苞上還沾著露水，安安靜靜地等著開。' },
    { month: 3,  cn: '三月',   label: '微風櫻落',   flowerName: '春櫻',     line: '風一吹，有幾片花瓣慢悠悠落進了石板縫裡。' },
    { month: 4,  cn: '四月',   label: '紫藤花架',   flowerName: '紫藤花',   line: '藤架垂下來的地方，空氣裡都是甜甜的味道。' },
    { month: 5,  cn: '五月',   label: '初夏薔薇',   flowerName: '薔薇',     line: '剛曬過太陽的花瓣暖烘烘的，摸起來很軟。' },
    { month: 6,  cn: '六月',   label: '雨後繡球',   flowerName: '繡球花',   line: '雨停之後，藍紫色的花球顯得特別乾淨。' },
    { month: 7,  cn: '七月',   label: '仲夏茉莉',   flowerName: '茉莉',     line: '傍晚風涼下來的時候，香味會特別明顯。' },
    { month: 8,  cn: '八月',   label: '盛夏向陽',   flowerName: '夏花',     line: '陽光亮得有點晃眼，連花都懶洋洋地垂著葉子。' },
    { month: 9,  cn: '九月',   label: '秋風桂香',   flowerName: '桂花',     line: '還沒走到花叢邊，就先聞到一點桂花的甜。' },
    { month: 10, cn: '十月',   label: '秋菊微涼',   flowerName: '秋菊',     line: '秋風有點涼了，花瓣邊緣被吹得輕輕晃動。' },
    { month: 11, cn: '十一月', label: '晚秋紅葉',   flowerName: '楓葉',     line: '拾起一片落在地上的紅葉，先夾進書頁裡。' },
    { month: 12, cn: '十二月', label: '雪裡紅山茶', flowerName: '紅白山茶', line: '輕輕拍掉山茶花瓣上的積雪，紅白相映特別好看。' }
  ];

  const LIGHTING_STOPS = [
    { h: 0.0,  dark: 0.62, r: 14, g: 18, b: 36, tint: [24, 38, 74, 0.18] },
    { h: 5.0,  dark: 0.50, r: 16, g: 22, b: 42, tint: [42, 58, 96, 0.16] },
    { h: 6.5,  dark: 0.20, r: 34, g: 28, b: 36, tint: [255, 206, 152, 0.16] },
    { h: 8.5,  dark: 0.04, r: 28, g: 24, b: 22, tint: [255, 232, 196, 0.05] },
    { h: 12.0, dark: 0.00, r: 18, g: 14, b: 12, tint: [255, 244, 224, 0.00] },
    { h: 15.0, dark: 0.04, r: 24, g: 18, b: 14, tint: [255, 222, 178, 0.05] },
    { h: 16.8, dark: 0.18, r: 42, g: 24, b: 16, tint: [242, 152, 82, 0.18] },
    { h: 18.0, dark: 0.34, r: 34, g: 20, b: 24, tint: [228, 118, 68, 0.20] },
    { h: 19.3, dark: 0.50, r: 18, g: 18, b: 34, tint: [46, 44, 82, 0.17] },
    { h: 21.0, dark: 0.60, r: 14, g: 18, b: 36, tint: [24, 38, 74, 0.18] },
    { h: 24.0, dark: 0.62, r: 14, g: 18, b: 36, tint: [24, 38, 74, 0.18] }
  ];

  function createDefaultConfig() {
    const months = {};
    DEFAULT_MONTHS.forEach((m) => {
      months[m.month] = { label: m.label, flowerName: m.flowerName, line: m.line };
    });
    return {
      monthMode: 'auto',     // 'auto' | 'manual'
      previewMonth: new Date().getMonth() + 1,
      lanternMode: 'auto',   // 'auto' | 'on' | 'off'
      iphoneShortcutName: '小木屋鬧鐘',
      months
    };
  }

  function loadConfig() {
    const def = createDefaultConfig();
    try {
      const saved = JSON.parse(localStorage.getItem(CFG_KEY) || '{}');
      const merged = Object.assign({}, def, saved);
      merged.months = Object.assign({}, def.months);
      if (saved && saved.months && typeof saved.months === 'object') {
        for (let i = 1; i <= 12; i++) {
          if (saved.months[i]) {
            merged.months[i] = Object.assign({}, def.months[i], saved.months[i]);
          }
        }
      }
      if (!['auto', 'manual'].includes(merged.monthMode)) merged.monthMode = 'auto';
      const pm = Number(merged.previewMonth);
      merged.previewMonth = Number.isFinite(pm) && pm >= 1 && pm <= 12 ? pm : (new Date().getMonth() + 1);
      if (!['auto', 'on', 'off'].includes(merged.lanternMode)) merged.lanternMode = 'auto';
      if (typeof merged.iphoneShortcutName !== 'string' || !merged.iphoneShortcutName.trim()) {
        merged.iphoneShortcutName = '小木屋鬧鐘';
      }
      return merged;
    } catch {
      return def;
    }
  }

  function saveConfig(cfg) {
    try {
      localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
    } catch (e) {
      console.warn('[garden] 儲存設定失敗：', e);
    }
  }

  function loadRuntimeState() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STATE_KEY) || '{}');
      return Object.assign({
        chairActivity: null, // null | 'reading' | 'nap'
        reading: {
          active: false,
          activity: '一起讀書',
          startedAt: 0
        },
        nap: {
          active: false,
          startedAt: 0,
          alarmTime: '',
          alarmTimestamp: 0,
          webAlarmEnabled: true,
          ringing: false
        },
        lastFlowerInteraction: null,
        lastSessionSummary: null
      }, parsed && typeof parsed === 'object' ? parsed : {});
    } catch {
      return {
        chairActivity: null,
        reading: { active: false, activity: '一起讀書', startedAt: 0 },
        nap: { active: false, startedAt: 0, alarmTime: '', alarmTimestamp: 0, webAlarmEnabled: true, ringing: false },
        lastFlowerInteraction: null,
        lastSessionSummary: null
      };
    }
  }

  function saveRuntimeState(st) {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(st));
    } catch (e) {
      console.warn('[garden] 儲存狀態失敗：', e);
    }
  }

  let config = loadConfig();
  let runtime = loadRuntimeState();

  function getEffectiveMonth() {
    if (config.monthMode === 'manual') return config.previewMonth;
    return new Date().getMonth() + 1;
  }

  function getMonthMeta(monthNum) {
    const m = Math.max(1, Math.min(12, Number(monthNum) || (new Date().getMonth() + 1)));
    const base = DEFAULT_MONTHS[m - 1];
    const custom = config.months[m] || {};
    return {
      month: m,
      cn: base.cn,
      label: (custom.label || base.label).trim(),
      flowerName: (custom.flowerName || base.flowerName).trim(),
      line: (custom.line || base.line).trim()
    };
  }

  function getMonthDbKey(monthNum) {
    return `garden_bg_month_${monthNum}`;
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

  function isLanternLit(env) {
    if (config.lanternMode === 'on') return true;
    if (config.lanternMode === 'off') return false;
    const slot = env?.effectiveTime || 'afternoon';
    const mins = typeof env?.minutes === 'number' ? env.minutes : (new Date().getHours() * 60 + new Date().getMinutes());
    const h = mins / 60;
    return slot === 'dusk' || slot === 'night' || h >= 17.0 || h < 6.2;
  }

  function formatClockHHMM(dateObj) {
    const d = dateObj || new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function computeNextTimestampForHHMM(hhmm) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
    if (!m) return 0;
    const hh = Number(m[1]);
    const mm = Number(m[2]);
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return 0;
    const now = new Date();
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0, 0);
    if (target.getTime() <= now.getTime() + 1000) {
      target.setDate(target.getDate() + 1);
    }
    return target.getTime();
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

  function collectBookshelfTitles() {
    const titles = [];
    const seen = new Set();
    const candidateKeys = ['cabin_bookshelf_books', 'cabin_bookshelf_data', 'cabin_books', 'bookshelf_books'];
    for (const k of candidateKeys) {
      try {
        const raw = localStorage.getItem(k);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.books) ? parsed.books : []);
        list.forEach((b) => {
          const title = (typeof b === 'string' ? b : (b?.title || b?.name || '')).trim();
          if (title && !seen.has(title)) {
            seen.add(title);
            titles.push(title);
          }
        });
      } catch {}
    }
    return titles;
  }

  /* =========================
     2. 超吵網頁電子鬧鐘引擎（Web Audio API）
     ========================= */
  let alarmAudioCtx = null;
  let alarmInterval = null;
  let alarmVibeInterval = null;
  let alarmCheckTimer = null;
  let alarmPreviewTimeout = null;

  function ensureAudioCtx() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!alarmAudioCtx) alarmAudioCtx = new Ctx();
    if (alarmAudioCtx.state === 'suspended') {
      alarmAudioCtx.resume().catch(() => {});
    }
    return alarmAudioCtx;
  }

  function playPiercingBurst() {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    for (let i = 0; i < 4; i++) {
      const t0 = now + i * 0.14;
      const dur = 0.095;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'square';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(i % 2 === 0 ? 1760 : 2093, t0);
      osc2.frequency.setValueAtTime(i % 2 === 0 ? 2637 : 3136, t0);

      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(0.42, t0 + 0.01);
      gain.gain.setValueAtTime(0.42, t0 + dur - 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(t0);
      osc2.start(t0);
      osc1.stop(t0 + dur + 0.01);
      osc2.stop(t0 + dur + 0.01);
    }
  }

  function startAlarmSound() {
    stopAlarmSound();
    playPiercingBurst();
    alarmInterval = setInterval(playPiercingBurst, 820);
    if (navigator.vibrate) {
      try {
        navigator.vibrate([300, 150, 300, 150, 400]);
        alarmVibeInterval = setInterval(() => {
          try { navigator.vibrate([300, 150, 300, 150, 400]); } catch {}
        }, 1600);
      } catch {}
    }
  }

  function stopAlarmSound() {
    if (alarmInterval) {
      clearInterval(alarmInterval);
      alarmInterval = null;
    }
    if (alarmVibeInterval) {
      clearInterval(alarmVibeInterval);
      alarmVibeInterval = null;
    }
    if (alarmPreviewTimeout) {
      clearTimeout(alarmPreviewTimeout);
      alarmPreviewTimeout = null;
    }
    if (navigator.vibrate) {
      try { navigator.vibrate(0); } catch {}
    }
  }

  function previewAlarmSound() {
    ensureAudioCtx();
    stopAlarmSound();
    playPiercingBurst();
    alarmPreviewTimeout = setTimeout(() => {
      playPiercingBurst();
    }, 820);
  }

  function triggerIphoneAlarmShortcut(hhmm) {
    const name = (config.iphoneShortcutName || '小木屋鬧鐘').trim();
    const timeText = hhmm || formatClockHHMM(new Date(Date.now() + 30 * 60 * 1000));
    const url = `shortcuts://run-shortcut?name=${encodeURIComponent(name)}&input=text&text=${encodeURIComponent(timeText)}`;
    window.location.href = url;
  }

  /* =========================
     3. 注入樣式（對齊 reading.js 獨立圖層與乾淨底欄）
     ========================= */
  document.getElementById(STYLE_ID)?.remove();
  const styleEl = document.createElement('style');
  styleEl.id = STYLE_ID;
  styleEl.textContent = `
    /* 進入吊椅模式時隱藏頂部 HUD 的聊天按鈕，改由畫面下方的「和他說話」負責 */
    body.garden-chair-open #btnChat {
      display: none !important;
    }

    /* 花園全螢幕主場景：獨立圖層 z-index 19（在客廳之上，低於頂部 HUD(20)、手機(45)、聊天與系統彈窗） */
    .gd-overlay {
      position: fixed;
      inset: 0;
      z-index: 19;
      display: none;
      overflow: hidden;
      background: radial-gradient(circle at center, #221913 0%, #100c09 100%);
      color: #f6ece0;
      font-family: "Noto Serif TC", "PingFang TC", "Hiragino Sans CNS", "Microsoft JhengHei", sans-serif;
    }

    .gd-overlay.open {
      display: block;
    }

    .gd-viewport {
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

    .gd-viewport::-webkit-scrollbar {
      display: none;
    }

    .gd-viewport.dragging {
      cursor: grabbing;
    }

    .gd-stage {
      position: relative;
      flex: 0 0 auto;
      height: 100dvh;
      width: calc(100dvh * 9 / 16);
      margin: 0 auto;
      overflow: hidden;
      background: #1a130e;
      box-shadow: 0 0 60px rgba(0, 0, 0, 0.7);
    }

    .gd-bg-img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: fill;
      pointer-events: none;
      user-select: none;
      -webkit-user-drag: none;
    }

    .gd-empty-bg {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      padding: 28px;
      text-align: center;
      background: radial-gradient(circle at 50% 35%, #2e241b 0%, #140f0b 100%);
      color: #cbbba7;
      z-index: 2;
    }

    .gd-empty-bg.hidden {
      display: none;
    }

    .gd-atmo-layer {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 3;
      transition: background 0.65s ease, opacity 0.65s ease;
    }

    .gd-atmo-grade {
      mix-blend-mode: multiply;
    }

    /* 桌上提燈 + 木柱壁燈 + 屋簷小串燈暖黃微光 */
    .gd-lantern-glow {
      background:
        radial-gradient(ellipse 34% 28% at 91% 66%, rgba(255, 206, 126, 0.56) 0%, rgba(238, 166, 78, 0.22) 45%, rgba(238, 166, 78, 0) 78%),
        radial-gradient(ellipse 26% 24% at 25% 23%, rgba(255, 208, 134, 0.44) 0%, rgba(235, 164, 82, 0.16) 46%, rgba(235, 164, 82, 0) 76%),
        radial-gradient(circle 16% at 34% 15%, rgba(255, 214, 144, 0.28) 0%, rgba(255, 198, 118, 0) 74%),
        radial-gradient(circle 16% at 50% 12%, rgba(255, 214, 144, 0.28) 0%, rgba(255, 198, 118, 0) 74%),
        radial-gradient(circle 18% at 63% 10%, rgba(255, 214, 144, 0.30) 0%, rgba(255, 198, 118, 0) 74%),
        radial-gradient(circle 18% at 90% 4%,  rgba(255, 214, 144, 0.30) 0%, rgba(255, 198, 118, 0) 74%),
        radial-gradient(ellipse 46% 36% at 72% 76%, rgba(255, 196, 118, 0.20) 0%, rgba(235, 164, 82, 0) 76%);
      mix-blend-mode: screen;
      opacity: 0;
    }

    .gd-weather-canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 4;
    }

    /* 互動熱區 */
    .gd-hotspot {
      position: absolute;
      z-index: 6;
      border: none;
      background: transparent;
      cursor: pointer;
      padding: 0;
      border-radius: 16px;
      touch-action: manipulation;
    }

    .gd-hotspot:hover,
    .gd-hotspot:focus-visible {
      outline: none;
      background: rgba(255, 226, 182, 0.05);
    }

    .gd-dot {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: rgba(255, 236, 206, 0.92);
      box-shadow: 0 0 9px rgba(255, 214, 150, 0.78);
      transform: translate(-50%, -50%) scale(1);
      animation: gdPulse 2.8s infinite ease-in-out;
      pointer-events: none;
    }

    .gd-label {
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

    body.hide-hints .gd-dot,
    body.hide-hints .gd-label {
      opacity: 0;
      animation: none;
    }

    body.hide-hints .gd-hotspot:hover .gd-label {
      opacity: 0.92;
    }

    @keyframes gdPulse {
      0%, 100% { transform: translate(-50%, -50%) scale(0.92); opacity: 0.72; }
      50%      { transform: translate(-50%, -50%) scale(1.28); opacity: 1; }
    }

    /* 桌上提燈開關按鈕 */
    .gd-lantern-btn {
      position: absolute;
      left: 90.5%;
      top: 66.5%;
      transform: translate(-50%, -50%);
      z-index: 7;
      width: 36px;
      height: 36px;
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

    .gd-lantern-btn:active {
      transform: translate(-50%, -50%) scale(0.92);
    }

    .gd-lantern-btn.on {
      border-color: rgba(245, 198, 128, 0.82);
      background: rgba(66, 45, 24, 0.88);
      color: #ffe4ac;
      box-shadow: 0 0 16px rgba(242, 184, 96, 0.45);
    }

    /* 花園底部控制列 */
    .gd-bottom-bar {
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

    .gd-bottom-group {
      display: flex;
      align-items: center;
      gap: 7px;
      pointer-events: auto;
    }

    .gd-pill {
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

    .gd-pill:hover {
      background: rgba(36, 26, 19, 0.9);
      border-color: rgba(229, 169, 103, 0.46);
    }

    .gd-pill:active {
      transform: scale(0.95);
    }

    .gd-month-tag {
      font-size: 11px;
      color: #ead7c2;
      padding: 0 11px;
    }

    /* 花叢互動輕語泡 */
    .gd-whisper {
      position: absolute;
      left: 50%;
      bottom: calc(64px + env(safe-area-inset-bottom, 0px));
      transform: translateX(-50%) translateY(10px);
      max-width: min(360px, calc(100vw - 32px));
      padding: 10px 16px;
      border-radius: 16px;
      background: rgba(24, 18, 14, 0.9);
      border: 1px solid rgba(229, 169, 103, 0.45);
      color: #f8efe4;
      font-size: 13px;
      line-height: 1.65;
      text-align: center;
      z-index: 16;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.28s ease, transform 0.28s ease;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
    }

    .gd-whisper.show {
      opacity: 1;
      transform: translateX(-50%) translateY(0);
    }

    /* =========================
       吊椅乾淨全螢幕場景（與 reading.js 完全同款排版）
       ========================= */
    .gd-chair-overlay {
      position: fixed;
      inset: 0;
      z-index: 19;
      background: linear-gradient(180deg, #211914 0%, #120d0a 100%);
      color: #f8f2ea;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "PingFang TC", "Noto Sans TC", sans-serif;
      display: none;
      flex-direction: column;
      justify-content: flex-end;
      overflow: hidden;
    }

    .gd-chair-overlay.open {
      display: flex;
    }

    .gd-chair-bg {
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

    .gd-chair-bg.loaded {
      opacity: 1;
    }

    .gd-chair-scrim {
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
      background: linear-gradient(
        180deg,
        rgba(14, 10, 8, 0.42) 0%,
        rgba(14, 10, 8, 0.08) 36%,
        rgba(14, 10, 8, 0.12) 66%,
        rgba(14, 10, 8, 0.56) 100%
      );
      transition: background 0.45s ease;
    }

    .gd-chair-overlay.napping .gd-chair-scrim {
      background: linear-gradient(
        180deg,
        rgba(10, 12, 22, 0.50) 0%,
        rgba(10, 12, 22, 0.16) 36%,
        rgba(10, 12, 22, 0.22) 66%,
        rgba(8, 10, 18, 0.68) 100%
      );
    }

    /* 未放吊椅背景圖時才出現的小提示，放圖後完全隱藏 */
    .gd-chair-empty-hint {
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      z-index: 4;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      padding: 16px 20px;
      border-radius: 16px;
      background: rgba(24, 17, 13, 0.58);
      border: 1px solid rgba(250, 226, 196, 0.18);
      color: rgba(255, 244, 232, 0.84);
      font-size: 13px;
      text-align: center;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }

    .gd-chair-empty-hint.hidden {
      display: none;
    }

    /* 底部按鈕上方的小狀態膠囊（點可改活動／調鬧鐘／換圖，不擋畫面） */
    .gd-chair-activity-pill {
      position: absolute;
      left: 50%;
      bottom: calc(96px + env(safe-area-inset-bottom, 0px));
      transform: translateX(-50%);
      z-index: 6;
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
      max-width: 86vw;
      overflow: hidden;
      text-overflow: ellipsis;
      cursor: pointer;
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.28);
    }

    .gd-chair-activity-pill:active {
      transform: translateX(-50%) scale(0.96);
    }

    .gd-chair-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #e5a967;
      box-shadow: 0 0 8px rgba(229, 169, 103, 0.85);
      flex-shrink: 0;
    }

    .gd-chair-overlay.napping .gd-chair-dot {
      background: #9cb4f4;
      box-shadow: 0 0 8px rgba(156, 180, 244, 0.85);
    }

    /* 最底部兩顆按鈕：結束 & 和他說話（與 reading.js 完全同規格） */
    .gd-chair-bottom-bar {
      position: relative;
      z-index: 5;
      width: 100%;
      max-width: 420px;
      margin: 0 auto;
      padding: 16px 24px calc(30px + env(safe-area-inset-bottom, 0px));
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
    }

    .gd-chair-action-btn {
      position: relative;
      height: 52px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.24);
      background: rgba(24, 18, 14, 0.56);
      color: #f9f3eb;
      font-size: 15px;
      font-weight: 500;
      font-family: inherit;
      letter-spacing: 0.08em;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      cursor: pointer;
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.36);
      transition: background 0.2s ease, border-color 0.2s ease, transform 0.15s ease;
    }

    .gd-chair-action-btn:hover {
      background: rgba(42, 31, 24, 0.74);
    }

    .gd-chair-action-btn:active {
      transform: scale(0.96);
    }

    .gd-chair-action-btn.chat-btn {
      background: rgba(229, 169, 103, 0.28);
      border-color: rgba(242, 198, 142, 0.62);
      color: #fff6e8;
    }

    .gd-chair-action-btn.chat-btn:hover {
      background: rgba(229, 169, 103, 0.4);
    }

    .gd-chair-action-btn svg {
      width: 17px;
      height: 17px;
      stroke: currentColor;
      fill: none;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
      flex-shrink: 0;
    }

    /* =========================
       吊椅選擇彈窗 & 花園設定彈窗（掛在 body 上，z-index: 55）
       ========================= */
    .gd-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 55;
      background: rgba(10, 7, 5, 0.72);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }

    .gd-modal-backdrop.open {
      display: flex;
    }

    .gd-mode-tabs {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-bottom: 14px;
    }

    .gd-mode-tab {
      padding: 14px 12px;
      border-radius: 14px;
      border: 1px solid rgba(250, 226, 196, 0.16);
      background: rgba(255, 255, 255, 0.04);
      color: #f6ece0;
      font-family: inherit;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      transition: background 0.16s ease, border-color 0.16s ease;
    }

    .gd-mode-tab.active {
      background: rgba(229, 169, 103, 0.22);
      border-color: rgba(229, 169, 103, 0.76);
      color: #fff4e4;
    }

    .gd-mode-tab-title {
      font-size: 14.5px;
      font-weight: 500;
      letter-spacing: 0.06em;
    }

    .gd-mode-tab-sub {
      font-size: 11px;
      color: #c6b5a2;
    }

    .gd-chip-row {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
      margin-top: 8px;
    }

    .gd-chip {
      padding: 6px 11px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.18);
      background: rgba(255, 255, 255, 0.05);
      color: #f2e5d6;
      font-size: 12px;
      font-family: inherit;
      cursor: pointer;
      transition: background 0.15s ease, border-color 0.15s ease;
    }

    .gd-chip.active,
    .gd-chip:hover {
      background: rgba(229, 169, 103, 0.24);
      border-color: rgba(229, 169, 103, 0.72);
      color: #fff5e6;
    }

    /* 12 個月卡片網格 */
    .gd-month-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(185px, 1fr));
      gap: 10px;
    }

    .gd-month-card {
      background: rgba(15, 11, 8, 0.6);
      border: 1px solid rgba(250, 226, 196, 0.14);
      border-radius: 14px;
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .gd-month-card.current {
      border-color: rgba(229, 169, 103, 0.72);
      background: rgba(50, 35, 23, 0.5);
    }

    .gd-month-thumb {
      position: relative;
      width: 100%;
      aspect-ratio: 16 / 10;
      border-radius: 9px;
      overflow: hidden;
      background: rgba(34, 25, 19, 0.85);
      border: 1px dashed rgba(250, 226, 196, 0.18);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #9e8d7b;
      font-size: 11px;
    }

    .gd-month-thumb img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .gd-month-badge {
      position: absolute;
      top: 6px;
      left: 6px;
      padding: 2px 7px;
      border-radius: 999px;
      background: rgba(16, 12, 9, 0.82);
      color: #f6ece0;
      font-size: 11px;
    }

    .gd-mini-input {
      width: 100%;
      padding: 6px 8px;
      border-radius: 8px;
      border: 1px solid rgba(250, 226, 196, 0.14);
      background: rgba(12, 9, 7, 0.65);
      color: #f6ece0;
      font-size: 12px;
      font-family: inherit;
      outline: none;
    }

    .gd-mini-input:focus {
      border-color: #e5a967;
    }

    /* 超吵鬧鐘響鈴覆蓋層 */
    .gd-alarm-overlay {
      position: fixed;
      inset: 0;
      z-index: 95;
      background: rgba(12, 8, 6, 0.84);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      backdrop-filter: blur(8px);
    }

    .gd-alarm-card {
      width: min(360px, 100%);
      padding: 26px 20px;
      border-radius: 22px;
      background: rgba(34, 22, 16, 0.96);
      border: 1px solid rgba(229, 169, 103, 0.78);
      text-align: center;
      box-shadow: 0 20px 56px rgba(0, 0, 0, 0.66);
      animation: gdShake 0.42s infinite ease-in-out;
    }

    @keyframes gdShake {
      0%, 100% { transform: translateX(0); }
      25% { transform: translateX(-4px) rotate(-0.6deg); }
      75% { transform: translateX(4px) rotate(0.6deg); }
    }

    .gd-alarm-icon {
      font-size: 40px;
      margin-bottom: 8px;
    }

    .gd-alarm-title {
      font-size: 18px;
      font-weight: 500;
      letter-spacing: 0.08em;
      color: #fff3e2;
    }

    .gd-alarm-sub {
      font-size: 13px;
      color: #d6c2ae;
      margin: 8px 0 18px;
    }

    .gd-alarm-actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    /* 抱回房間溫柔過場層 */
    .gd-carry-veil {
      position: fixed;
      inset: 0;
      z-index: 98;
      background: rgba(12, 10, 14, 0.92);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 28px;
      opacity: 0;
      transition: opacity 0.45s ease;
    }

    .gd-carry-veil.show {
      opacity: 1;
    }

    .gd-carry-text {
      max-width: 360px;
      text-align: center;
    }

    .gd-carry-title {
      font-size: 17px;
      letter-spacing: 0.12em;
      color: #f6e7d4;
      margin-bottom: 10px;
    }

    .gd-carry-sub {
      font-size: 13px;
      line-height: 1.85;
      color: #cab9a8;
    }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     4. 建立獨立 DOM（花園場景、吊椅場景、選擇彈窗、設定彈窗）
     ========================= */
  document.getElementById('gardenSceneOverlay')?.remove();
  document.getElementById('gardenChairOverlay')?.remove();
  document.getElementById('gardenChairPromptModal')?.remove();
  document.getElementById('gardenSettingsModal')?.remove();

  // 4.1 花園主場景 Overlay
  const gardenOverlay = document.createElement('div');
  gardenOverlay.id = 'gardenSceneOverlay';
  gardenOverlay.className = 'gd-overlay';
  gardenOverlay.innerHTML = `
    <div class="gd-viewport" id="gdViewport">
      <div class="gd-stage" id="gdStage">
        <img class="gd-bg-img" id="gdBgImg" alt="季節花園" decoding="async" />

        <div class="gd-empty-bg hidden" id="gdEmptyBg">
          <div id="gdEmptyMonthTitle" style="font-size:15px; color:#f6ece0;">還沒放入這個月的花園照片</div>
          <div style="font-size:12px; line-height:1.7;">點右下角「花園設定」放進 1～12 月照片，就會自動隨月份換季。</div>
          <button class="btn primary" type="button" id="gdEmptyOpenSettings">前往放照片</button>
        </div>

        <div class="gd-atmo-layer gd-atmo-grade" id="gdAtmoGrade"></div>
        <div class="gd-atmo-layer" id="gdAtmoTint"></div>
        <div class="gd-atmo-layer gd-lantern-glow" id="gdLanternGlow"></div>

        <canvas class="gd-weather-canvas" id="gdWeatherCanvas"></canvas>

        <!-- 左側藤編吊椅熱區 -->
        <button class="gd-hotspot" type="button" id="gdBtnChair"
          style="left: 2%; top: 34%; width: 34%; height: 48%;" aria-label="吊椅">
          <span class="gd-dot"></span>
          <span class="gd-label">吊椅</span>
        </button>

        <!-- 季節花叢小互動熱區 -->
        <button class="gd-hotspot" type="button" id="gdBtnFlower"
          style="left: 37%; top: 53%; width: 25%; height: 19%;" aria-label="季節花叢">
          <span class="gd-dot"></span>
          <span class="gd-label" id="gdFlowerLabel">紅白山茶</span>
        </button>

        <!-- 右下角木桌手機熱區 -->
        <button class="gd-hotspot" type="button" id="gdBtnPhone"
          style="left: 64%; top: 74%; width: 22%; height: 16%;" aria-label="手機">
          <span class="gd-dot"></span>
          <span class="gd-label">手機</span>
        </button>

             <!-- 花園門口：出門熱區 -->
     <button class="gd-hotspot" type="button" id="gdBtnGoOut"
       style="left: 61%; top: 38%; width: 19%; height: 17%;" aria-label="出門">
       <span class="gd-dot"></span>
       <span class="gd-label">出門</span>
     </button>

        <!-- 右下角桌上提燈暖光開關 -->
        <button class="gd-lantern-btn" type="button" id="gdLanternBtn" aria-label="開關花園提燈與串燈">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 18h6"/>
            <path d="M10 22h4"/>
            <path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>
          </svg>
        </button>
      </div>
    </div>

    <div class="gd-bottom-bar">
      <div class="gd-bottom-group">
        <button class="gd-pill" type="button" id="gdBtnBackCabin">← 回到客廳</button>
        <button class="gd-pill gd-month-tag" type="button" id="gdMonthTag" title="點擊查看或切換月份">十二月 · 雪裡紅山茶</button>
      </div>
      <div class="gd-bottom-group">
        <button class="gd-pill" type="button" id="gdBtnSettings">花園設定</button>
      </div>
    </div>

    <div class="gd-whisper" id="gdWhisper"></div>
  `;

  // 4.2 吊椅乾淨全螢幕場景 Overlay（無中間大彈窗，完全比照 reading.js）
  const chairOverlay = document.createElement('div');
  chairOverlay.id = 'gardenChairOverlay';
  chairOverlay.className = 'gd-chair-overlay';
  chairOverlay.innerHTML = `
    <img id="gdChairBgImg" class="gd-chair-bg" src="./garden_chair.jpg" alt="吊椅背景" />
    <div class="gd-chair-scrim"></div>

    <!-- 未設定吊椅照片時才顯示 -->
    <div class="gd-chair-empty-hint hidden" id="gdChairEmptyHint">
      <div>還沒有設定吊椅背景照片</div>
      <label class="btn primary" style="cursor:pointer;">
        選擇背景照片
        <input type="file" id="gdChairEmptyBgInput" accept="image/*" hidden />
      </label>
    </div>

    <!-- 底部按鈕上方的小狀態膠囊（點可改活動／調鬧鐘／換照片） -->
    <button class="gd-chair-activity-pill" id="gdChairActivityPill" type="button" title="點擊更改活動、調整鬧鐘或更換背景">
      <span class="gd-chair-dot"></span>
      <span id="gdChairActivityText">花園吊椅 · 一起讀書</span>
    </button>

    <!-- 最下方兩顆按鈕：結束 & 和他說話 -->
    <div class="gd-chair-bottom-bar">
      <button class="gd-chair-action-btn" id="gdChairEndBtn" type="button">
        <svg viewBox="0 0 24 24">
          <path d="M18 6L6 18"/>
          <path d="M6 6l12 12"/>
        </svg>
        <span>結束</span>
      </button>

      <button class="gd-chair-action-btn chat-btn" id="gdChairChatBtn" type="button">
        <svg viewBox="0 0 24 24">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
        </svg>
        <span>和他說話</span>
      </button>
    </div>
  `;

  // 4.3 點吊椅（或點狀態膠囊）時的設定彈窗
  const chairPromptModal = document.createElement('div');
  chairPromptModal.id = 'gardenChairPromptModal';
  chairPromptModal.className = 'gd-modal-backdrop';
  chairPromptModal.innerHTML = `
    <div class="modal-card">
      <div class="modal-header">
        <h2 class="modal-title" id="gdPromptTitle">花園吊椅要做什麼？</h2>
        <button class="close-btn" type="button" id="gdPromptClose">×</button>
      </div>
      <div class="modal-body">
        <div class="gd-mode-tabs">
          <button class="gd-mode-tab active" type="button" id="gdTabReading" data-mode="reading">
            <span class="gd-mode-tab-title">讀書</span>
            <span class="gd-mode-tab-sub">像閱讀區一樣安靜陪伴</span>
          </button>
          <button class="gd-mode-tab" type="button" id="gdTabNap" data-mode="nap">
            <span class="gd-mode-tab-title">小睡</span>
            <span class="gd-mode-tab-sub">設鬧鐘在吊椅打個盹</span>
          </button>
        </div>

        <!-- 讀書設定區 -->
        <div id="gdReadingConfigArea">
          <div class="field">
            <label for="gdReadingActInput">現在想做什麼／看哪本書？</label>
            <input class="input" id="gdReadingActInput" type="text" placeholder="例如：一起讀書、看《我是貓》、聽雨發呆..." />
            <div class="gd-chip-row" id="gdReadingPresetRow"></div>
            <div class="gd-chip-row" id="gdReadingBooksRow"></div>
          </div>
        </div>

        <!-- 小睡鬧鐘設定區 -->
        <div id="gdNapConfigArea" style="display:none;">
          <div class="field">
            <label for="gdAlarmTimeInput">醒來時間</label>
            <input class="input" id="gdAlarmTimeInput" type="time" />
            <div class="gd-chip-row">
              <button class="gd-chip" type="button" data-add-min="15">+15 分</button>
              <button class="gd-chip" type="button" data-add-min="30">+30 分</button>
              <button class="gd-chip" type="button" data-add-min="45">+45 分</button>
              <button class="gd-chip" type="button" data-add-min="60">+1 小時</button>
            </div>
          </div>

          <div class="field">
            <label style="display:flex; align-items:center; gap:8px; color:var(--warm-text, #f6ece0); cursor:pointer; font-size:13px;">
              <input type="checkbox" id="gdWebAlarmToggle" checked />
              <span>開啟超吵網頁電子鬧鐘（時間到連續大聲響鈴）</span>
            </label>
            <div class="row-actions" style="margin-top:8px;">
              <button class="btn" type="button" id="gdPreviewAlarmBtn" style="font-size:12px;">試聽鬧鐘聲音</button>
              <button class="btn" type="button" id="gdIphoneAlarmBtn" style="font-size:12px;">用 iPhone 捷徑設鬧鐘</button>
            </div>
            <p class="hint-text">若沒被鬧鐘吵醒、一直睡到晏聿睡覺時間，他會自動把你抱回房間床上。</p>
          </div>
        </div>

        <div class="row-actions" style="justify-content:space-between; margin-top:16px;">
          <label class="btn" style="cursor:pointer;">
            換吊椅照片
            <input type="file" id="gdPromptChairBgInput" accept="image/*" hidden />
          </label>
          <div class="row-actions">
            <button class="btn" type="button" id="gdPromptCancel">取消</button>
            <button class="btn primary" type="button" id="gdPromptConfirm">開始</button>
          </div>
        </div>
      </div>
    </div>
  `;

  // 4.4 花園設定彈窗（12 個月背景格子）
  const settingsModal = document.createElement('div');
  settingsModal.id = 'gardenSettingsModal';
  settingsModal.className = 'gd-modal-backdrop';
  settingsModal.innerHTML = `
    <div class="modal-card wide">
      <div class="modal-header">
        <h2 class="modal-title">花園設定</h2>
        <button class="close-btn" type="button" id="gdCloseSettings">×</button>
      </div>
      <div class="modal-body" id="gdSettingsBody"></div>
    </div>
  `;

  document.body.appendChild(gardenOverlay);
  document.body.appendChild(chairOverlay);
  document.body.appendChild(chairPromptModal);
  document.body.appendChild(settingsModal);

  /* =========================
     5. 執行期狀態變數
     ========================= */
  let isGardenOpen = false;
  let isChairOpen = false;
  let isSettingsOpen = false;
  let isPromptOpen = false;
  let promptMode = 'reading'; // 'reading' | 'nap'
  let currentBgObjectUrl = null;
  let currentChairBgObjectUrl = null;
  let weatherRafId = null;
  let weatherParticles = [];
  let weatherW = 320;
  let weatherH = 480;
  let whisperTimer = null;
  let settingsThumbUrls = [];
  let lastKnownYanyuMode = null;
  let carryInProgress = false;

  const gdViewport = document.getElementById('gdViewport');
  const gdStage = document.getElementById('gdStage');
  const gdBgImg = document.getElementById('gdBgImg');
  const gdEmptyBg = document.getElementById('gdEmptyBg');
  const gdWeatherCanvas = document.getElementById('gdWeatherCanvas');
  const gdAtmoGrade = document.getElementById('gdAtmoGrade');
  const gdAtmoTint = document.getElementById('gdAtmoTint');
  const gdLanternGlow = document.getElementById('gdLanternGlow');
  const gdLanternBtn = document.getElementById('gdLanternBtn');
  const gdMonthTag = document.getElementById('gdMonthTag');
  const gdFlowerLabel = document.getElementById('gdFlowerLabel');
  const gdEmptyMonthTitle = document.getElementById('gdEmptyMonthTitle');
  const gdWhisper = document.getElementById('gdWhisper');

  const gdChairBgImg = document.getElementById('gdChairBgImg');
  const gdChairEmptyHint = document.getElementById('gdChairEmptyHint');
  const gdChairActivityText = document.getElementById('gdChairActivityText');

  /* =========================
     6. 舞台縮放、光影與全螢幕天氣粒子
     ========================= */
  function syncGardenStageSize(centerView = false) {
    if (!isGardenOpen) return;
    const ratio = (gdBgImg.naturalWidth && gdBgImg.naturalHeight)
      ? (gdBgImg.naturalWidth / gdBgImg.naturalHeight)
      : (9 / 16);
    const vh = window.innerHeight;
    const stageW = Math.round(vh * ratio);
    gdStage.style.height = `${vh}px`;
    gdStage.style.width = `${stageW}px`;

    resizeGardenWeatherCanvas();

    if (centerView && gdViewport.scrollWidth > gdViewport.clientWidth) {
      gdViewport.scrollLeft = (gdViewport.scrollWidth - gdViewport.clientWidth) / 2;
    }
  }

  function resizeGardenWeatherCanvas() {
    if (!isGardenOpen) return;
    const rect = gdStage.getBoundingClientRect();
    weatherW = Math.max(120, Math.round(rect.width));
    weatherH = Math.max(120, Math.round(rect.height));
    gdWeatherCanvas.width = weatherW;
    gdWeatherCanvas.height = weatherH;
    resetGardenWeatherParticles();
  }

  function resetGardenWeatherParticles() {
    weatherParticles = [];
    const env = app.getEnvState ? app.getEnvState() : { weather: 'clear', effectiveTime: 'afternoon' };
    const w = env.weather || 'clear';

    if (w === 'rain') {
      for (let i = 0; i < 72; i++) {
        weatherParticles.push({
          x: Math.random() * weatherW,
          y: Math.random() * weatherH,
          len: 10 + Math.random() * 14,
          vx: -1.1 - Math.random() * 0.7,
          vy: 8.5 + Math.random() * 5.0,
          a: 0.18 + Math.random() * 0.24
        });
      }
    } else if (w === 'snow') {
      for (let i = 0; i < 65; i++) {
        weatherParticles.push({
          x: Math.random() * weatherW,
          y: Math.random() * weatherH,
          r: 1.2 + Math.random() * 2.3,
          vx: -0.35 + Math.random() * 0.7,
          vy: 0.55 + Math.random() * 1.0,
          phase: Math.random() * Math.PI * 2,
          a: 0.42 + Math.random() * 0.42
        });
      }
    } else if (w === 'fog') {
      for (let i = 0; i < 8; i++) {
        weatherParticles.push({
          x: Math.random() * weatherW,
          y: weatherH * (0.15 + Math.random() * 0.65),
          r: weatherW * (0.24 + Math.random() * 0.18),
          vx: 0.15 + Math.random() * 0.18,
          a: 0.07 + Math.random() * 0.06
        });
      }
    } else {
      for (let i = 0; i < 24; i++) {
        weatherParticles.push({
          x: Math.random() * weatherW,
          y: weatherH * (0.04 + Math.random() * 0.45),
          r: 0.8 + Math.random() * 1.2,
          phase: Math.random() * Math.PI * 2,
          speed: 0.015 + Math.random() * 0.02
        });
      }
    }
  }

  function shouldAnimateGardenWeather() {
    if (!isGardenOpen || isChairOpen || isSettingsOpen || isPromptOpen) return false;
    if (document.visibilityState !== 'visible') return false;
    if (document.body.classList.contains('chat-open')) return false;
    const env = app.getEnvState ? app.getEnvState() : { weather: 'clear', effectiveTime: 'afternoon' };
    if (env.weather === 'clear' && env.effectiveTime !== 'night') return false;
    return true;
  }

  function syncGardenWeatherLoop() {
    if (shouldAnimateGardenWeather()) {
      if (!weatherRafId) {
        weatherRafId = requestAnimationFrame(renderGardenWeatherFrame);
      }
    } else {
      if (weatherRafId) {
        cancelAnimationFrame(weatherRafId);
        weatherRafId = null;
      }
      const ctx = gdWeatherCanvas.getContext('2d');
      ctx && ctx.clearRect(0, 0, weatherW, weatherH);
    }
  }

  function renderGardenWeatherFrame() {
    weatherRafId = null;
    if (!shouldAnimateGardenWeather()) return;
    const ctx = gdWeatherCanvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, weatherW, weatherH);
    const env = app.getEnvState ? app.getEnvState() : { weather: 'clear', effectiveTime: 'afternoon' };
    const w = env.weather || 'clear';

    if (w === 'rain') {
      ctx.lineWidth = 1.0;
      for (const p of weatherParticles) {
        ctx.strokeStyle = `rgba(216, 234, 252, ${p.a})`;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.vx * 1.4, p.y + p.len);
        ctx.stroke();
        p.x += p.vx;
        p.y += p.vy;
        if (p.y > weatherH || p.x < -12) {
          p.x = Math.random() * (weatherW + 30);
          p.y = -12;
        }
      }
    } else if (w === 'snow') {
      for (const p of weatherParticles) {
        p.phase += 0.02;
        p.x += p.vx + Math.sin(p.phase) * 0.35;
        p.y += p.vy;
        if (p.y > weatherH) {
          p.y = -5;
          p.x = Math.random() * weatherW;
        }
        ctx.fillStyle = `rgba(245, 248, 255, ${p.a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (w === 'fog') {
      for (const p of weatherParticles) {
        p.x += p.vx;
        if (p.x - p.r > weatherW) p.x = -p.r;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, `rgba(222, 232, 242, ${p.a})`);
        g.addColorStop(1, 'rgba(222, 232, 242, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (env.effectiveTime === 'night') {
      for (const p of weatherParticles) {
        p.phase += p.speed;
        const alpha = 0.16 + 0.48 * (0.5 + 0.5 * Math.sin(p.phase));
        ctx.fillStyle = `rgba(255, 244, 210, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    weatherRafId = requestAnimationFrame(renderGardenWeatherFrame);
  }

  function applyGardenEnvironment() {
    if (!isGardenOpen) return;
    const env = app.getEnvState ? app.getEnvState() : {
      minutes: new Date().getHours() * 60 + new Date().getMinutes(),
      effectiveTime: 'afternoon',
      weather: 'clear'
    };
    const light = sampleLighting((env.minutes ?? 900) / 60);
    const weatherBonus = env.weather === 'rain' ? 0.08 : (env.weather === 'fog' ? 0.04 : 0);
    const baseDark = Math.min(0.68, light.dark + weatherBonus);
    const lit = isLanternLit(env);

    if (lit) {
      const topDark = (baseDark * 0.72).toFixed(3);
      const bottomDark = (baseDark * 0.34).toFixed(3);
      gdAtmoGrade.style.background = `linear-gradient(180deg, rgba(${light.r},${light.g},${light.b},${topDark}) 0%, rgba(${light.r},${light.g},${light.b},${bottomDark}) 100%)`;
    } else {
      gdAtmoGrade.style.background = `rgba(${light.r},${light.g},${light.b},${baseDark.toFixed(3)})`;
    }

    const [tr, tg, tb, ta] = light.tint;
    gdAtmoTint.style.background = ta > 0.005 ? `rgba(${tr},${tg},${tb},${ta.toFixed(3)})` : 'transparent';

    gdLanternGlow.style.opacity = lit ? (0.34 + baseDark * 0.62).toFixed(2) : '0';
    gdLanternBtn.classList.toggle('on', lit);
    gdLanternBtn.title = lit ? '提燈與串燈已點亮（點擊切換）' : '點亮桌上提燈與串燈';

    resetGardenWeatherParticles();
    syncGardenWeatherLoop();
  }

  /* =========================
     7. 圖片載入（12 個月自動切換 + 吊椅照片）
     ========================= */
  async function loadCurrentMonthBg() {
    const monthNum = getEffectiveMonth();
    const meta = getMonthMeta(monthNum);

    gdMonthTag.textContent = `${meta.cn} · ${meta.label}`;
    gdFlowerLabel.textContent = meta.flowerName;
    gdEmptyMonthTitle.textContent = `還沒放入「${meta.cn}」的花園照片`;

    if (currentBgObjectUrl) {
      URL.revokeObjectURL(currentBgObjectUrl);
      currentBgObjectUrl = null;
    }

    try {
      const blob = await app.db.get('kv', getMonthDbKey(monthNum));
      if (blob instanceof Blob) {
        currentBgObjectUrl = URL.createObjectURL(blob);
        gdBgImg.src = currentBgObjectUrl;
        gdEmptyBg.classList.add('hidden');
        return;
      }
    } catch (err) {
      console.warn('[garden] 讀取月份圖片失敗：', err);
    }

    gdBgImg.dataset.fallbackStep = 'month';
    gdBgImg.src = `./garden_${monthNum}.jpg`;
  }

  async function loadChairBg() {
    if (currentChairBgObjectUrl) {
      URL.revokeObjectURL(currentChairBgObjectUrl);
      currentChairBgObjectUrl = null;
    }
    try {
      const blob = await app.db.get('kv', CHAIR_BG_DB_KEY);
      if (blob instanceof Blob) {
        currentChairBgObjectUrl = URL.createObjectURL(blob);
        gdChairBgImg.src = currentChairBgObjectUrl;
        return;
      }
    } catch {}
    gdChairBgImg.src = './garden_chair.jpg';
  }

  async function saveChairBgFile(file) {
    if (!file) return;
    try {
      const blob = await compressImageToBlob(file, 1600, 0.85);
      await app.db.set('kv', blob, CHAIR_BG_DB_KEY);
      await loadChairBg();
      app.showToast('吊椅背景照片已更新並儲存');
    } catch {
      app.showToast('吊椅照片儲存失敗，請再試一次');
    }
  }

  gdBgImg.addEventListener('load', () => {
    gdEmptyBg.classList.add('hidden');
    syncGardenStageSize(true);
  });

  gdBgImg.addEventListener('error', () => {
    if (gdBgImg.dataset.fallbackStep === 'month') {
      gdBgImg.dataset.fallbackStep = 'default';
      gdBgImg.src = './garden.jpg';
      return;
    }
    gdEmptyBg.classList.remove('hidden');
    syncGardenStageSize(true);
  });

  gdChairBgImg.addEventListener('load', () => {
    gdChairBgImg.classList.add('loaded');
    gdChairEmptyHint.classList.add('hidden');
  });

  gdChairBgImg.addEventListener('error', () => {
    gdChairBgImg.classList.remove('loaded');
    gdChairEmptyHint.classList.remove('hidden');
  });

  /* =========================
     8. 花園與吊椅開關控制（獨立圖層，開手機／聊天關閉後絕不跳出花園）
     ========================= */
  function openGardenScreen(params = {}) {
    config = loadConfig();
    runtime = loadRuntimeState();
    isGardenOpen = true;
    gardenOverlay.classList.add('open');

    loadCurrentMonthBg();
    applyGardenEnvironment();
    syncGardenStageSize(true);

    if (params?.openChair || runtime.reading.active || runtime.nap.active) {
      openChairScreen();
    }
  }

  function closeGardenScreen() {
    closeChairScreenOnly();
    closeChairPrompt();
    closeSettingsModal();
    document.getElementById('gardenGoOutModal')?.classList.remove('open');
    isGardenOpen = false;
    gardenOverlay.classList.remove('open');
    syncGardenWeatherLoop();
  }

  function updateChairActivityPill() {
    if (runtime.chairActivity === 'nap' && runtime.nap.active) {
      const alarmStr = runtime.nap.alarmTime ? ` · 鬧鐘 ${runtime.nap.alarmTime}` : '';
      gdChairActivityText.textContent = `花園吊椅 · 小睡中${alarmStr}`;
      chairOverlay.classList.add('napping');
    } else {
      const act = (runtime.reading.activity || '一起讀書').trim();
      gdChairActivityText.textContent = `花園吊椅 · ${act}`;
      chairOverlay.classList.remove('napping');
    }
  }

  function openChairScreen() {
    isChairOpen = true;
    document.body.classList.add('garden-chair-open');
    updateChairActivityPill();
    chairOverlay.classList.add('open');
    loadChairBg();
    syncGardenWeatherLoop();
  }

  function closeChairScreenOnly() {
    isChairOpen = false;
    document.body.classList.remove('garden-chair-open');
    chairOverlay.classList.remove('open', 'napping');
    syncGardenWeatherLoop();
  }

  /* =========================
     9. 吊椅選擇彈窗（讀書 / 小睡鬧鐘）
     ========================= */
  const gdPromptTitle = document.getElementById('gdPromptTitle');
  const gdPromptConfirm = document.getElementById('gdPromptConfirm');
  const gdTabReading = document.getElementById('gdTabReading');
  const gdTabNap = document.getElementById('gdTabNap');
  const gdReadingConfigArea = document.getElementById('gdReadingConfigArea');
  const gdNapConfigArea = document.getElementById('gdNapConfigArea');
  const gdReadingActInput = document.getElementById('gdReadingActInput');
  const gdReadingPresetRow = document.getElementById('gdReadingPresetRow');
  const gdReadingBooksRow = document.getElementById('gdReadingBooksRow');
  const gdAlarmTimeInput = document.getElementById('gdAlarmTimeInput');
  const gdWebAlarmToggle = document.getElementById('gdWebAlarmToggle');

  function syncPromptModeUI() {
    const isNap = promptMode === 'nap';
    gdTabReading.classList.toggle('active', !isNap);
    gdTabNap.classList.toggle('active', isNap);
    gdReadingConfigArea.style.display = isNap ? 'none' : 'block';
    gdNapConfigArea.style.display = isNap ? 'block' : 'none';
    gdPromptConfirm.textContent = isChairOpen ? '套用' : (isNap ? '開始小睡' : '開始讀書');
  }

  function openChairPrompt(defaultMode = '') {
    isPromptOpen = true;
    promptMode = defaultMode || (runtime.chairActivity === 'nap' ? 'nap' : 'reading');
    gdPromptTitle.textContent = isChairOpen ? '調整吊椅活動或鬧鐘' : '花園吊椅要做什麼？';

    // 讀書預設按鈕與書櫃快捷
    gdReadingActInput.value = runtime.reading.activity || '一起讀書';
    gdReadingPresetRow.innerHTML = READING_PRESETS.map((act) => `
      <button class="gd-chip" type="button" data-rd-preset="${escapeHtml(act)}">${escapeHtml(act)}</button>
    `).join('');
    gdReadingPresetRow.querySelectorAll('[data-rd-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        gdReadingActInput.value = btn.dataset.rdPreset;
      });
    });

    const books = collectBookshelfTitles();
    if (books.length) {
      gdReadingBooksRow.innerHTML = books.slice(0, 6).map((b) => `
        <button class="gd-chip" type="button" data-rd-book="${escapeHtml(b)}">《${escapeHtml(b)}》</button>
      `).join('');
      gdReadingBooksRow.querySelectorAll('[data-rd-book]').forEach((btn) => {
        btn.addEventListener('click', () => {
          gdReadingActInput.value = `看《${btn.dataset.rdBook}》`;
        });
      });
    } else {
      gdReadingBooksRow.innerHTML = '';
    }

    // 小睡鬧鐘預設時間
    gdAlarmTimeInput.value = runtime.nap.alarmTime || formatClockHHMM(new Date(Date.now() + 30 * 60 * 1000));
    gdWebAlarmToggle.checked = runtime.nap.webAlarmEnabled !== false;

    syncPromptModeUI();
    chairPromptModal.classList.add('open');
    syncGardenWeatherLoop();
  }

  function closeChairPrompt() {
    isPromptOpen = false;
    stopAlarmSound();
    chairPromptModal.classList.remove('open');
    syncGardenWeatherLoop();
  }

  function startOrUpdateChairReading(activityText) {
    const act = String(activityText || '').trim() || '一起讀書';
    const wasNap = runtime.nap.active;
    if (wasNap) {
      stopAlarmSound();
      removeGlobalAlarmBanner();
      runtime.nap = {
        active: false,
        startedAt: 0,
        alarmTime: '',
        alarmTimestamp: 0,
        webAlarmEnabled: runtime.nap.webAlarmEnabled,
        ringing: false
      };
      if (app.getPresence?.()?.jichu?.mode === 'sleeping') {
        app.setJichuPresence('home', false);
      }
    }

    runtime.chairActivity = 'reading';
    runtime.reading = {
      active: true,
      activity: act,
      startedAt: runtime.reading.active && runtime.reading.startedAt ? runtime.reading.startedAt : Date.now()
    };
    saveRuntimeState(runtime);

    app.emit('garden:reading_start', { activity: act });
    openChairScreen();
    app.showToast(`開始在花園吊椅「${act}」`);
  }

  function startOrUpdateChairNap(alarmHHMM, webAlarmEnabled) {
    ensureAudioCtx();
    const ts = alarmHHMM ? computeNextTimestampForHHMM(alarmHHMM) : 0;

    runtime.reading = { active: false, activity: runtime.reading.activity || '一起讀書', startedAt: 0 };
    runtime.chairActivity = 'nap';
    runtime.nap = {
      active: true,
      startedAt: runtime.nap.active && runtime.nap.startedAt ? runtime.nap.startedAt : Date.now(),
      alarmTime: alarmHHMM || '',
      alarmTimestamp: ts,
      webAlarmEnabled: Boolean(webAlarmEnabled),
      ringing: false
    };
    saveRuntimeState(runtime);

    app.setJichuPresence('sleeping', false);
    app.emit('garden:nap_start', { alarmTime: runtime.nap.alarmTime });
    openChairScreen();
    app.showToast(alarmHHMM ? `已在吊椅開始小睡，鬧鐘設在 ${alarmHHMM}` : '已在吊椅開始小睡');
  }

  function endChairSession(extra = {}) {
    const now = Date.now();
    if (runtime.chairActivity === 'nap' || runtime.nap.active) {
      stopAlarmSound();
      removeGlobalAlarmBanner();
      const mins = runtime.nap.startedAt ? Math.max(1, Math.round((now - runtime.nap.startedAt) / 60000)) : 0;
      runtime.lastSessionSummary = {
        type: 'nap',
        durationMinutes: mins,
        wakeReason: extra.wakeReason || 'manual',
        at: now
      };
      runtime.nap = {
        active: false,
        startedAt: 0,
        alarmTime: '',
        alarmTimestamp: 0,
        webAlarmEnabled: runtime.nap.webAlarmEnabled,
        ringing: false
      };
      runtime.chairActivity = null;
      saveRuntimeState(runtime);

      if (app.getPresence?.()?.jichu?.mode === 'sleeping') {
        app.setJichuPresence('home', false);
      }
      app.emit('garden:nap_end', runtime.lastSessionSummary);
      app.showToast('結束小睡，回到花園');
    } else {
      const mins = runtime.reading.startedAt ? Math.max(1, Math.round((now - runtime.reading.startedAt) / 60000)) : 0;
      runtime.lastSessionSummary = {
        type: 'reading',
        activity: runtime.reading.activity || '一起讀書',
        durationMinutes: mins,
        at: now
      };
      runtime.reading = { active: false, activity: runtime.reading.activity || '一起讀書', startedAt: 0 };
      runtime.chairActivity = null;
      saveRuntimeState(runtime);
      app.emit('garden:reading_end', runtime.lastSessionSummary);
      app.showToast('結束吊椅閱讀，回到花園');
    }

    closeChairScreenOnly();
  }

  /* =========================
     10. 全域小睡鬧鐘響鈴 & 睡過頭抱回房間彩蛋
     ========================= */
  function showGlobalAlarmBanner() {
    if (document.getElementById('gardenGlobalAlarmOverlay')) return;
    const banner = document.createElement('div');
    banner.id = 'gardenGlobalAlarmOverlay';
    banner.className = 'gd-alarm-overlay';
    banner.innerHTML = `
      <div class="gd-alarm-card">
        <div class="gd-alarm-icon">⏰</div>
        <div class="gd-alarm-title">小睡時間到啦！</div>
        <div class="gd-alarm-sub">快起床，別再賴在吊椅上了（${escapeHtml(runtime.nap.alarmTime || formatClockHHMM())}）</div>
        <div class="gd-alarm-actions">
          <button class="btn primary" type="button" id="gdBtnStopAlarmNow" style="padding:12px 18px; font-size:14px;">我醒了 · 關閉鬧鐘</button>
          <button class="btn" type="button" id="gdBtnSnooze5">再賴 5 分鐘</button>
        </div>
      </div>
    `;
    document.body.appendChild(banner);

    banner.querySelector('#gdBtnStopAlarmNow').addEventListener('click', () => {
      endChairSession({ wakeReason: 'alarm' });
    });

    banner.querySelector('#gdBtnSnooze5').addEventListener('click', () => {
      stopAlarmSound();
      const nextTs = Date.now() + 5 * 60 * 1000;
      runtime.nap.ringing = false;
      runtime.nap.alarmTimestamp = nextTs;
      runtime.nap.alarmTime = formatClockHHMM(new Date(nextTs));
      saveRuntimeState(runtime);
      removeGlobalAlarmBanner();
      if (isChairOpen) updateChairActivityPill();
      app.showToast(`已延後 5 分鐘（${runtime.nap.alarmTime} 再叫你）`);
    });
  }

  function removeGlobalAlarmBanner() {
    document.getElementById('gardenGlobalAlarmOverlay')?.remove();
  }

  function triggerNapAlarm() {
    runtime.nap.ringing = true;
    saveRuntimeState(runtime);
    if (runtime.nap.webAlarmEnabled) {
      startAlarmSound();
    }
    showGlobalAlarmBanner();
  }

  function startBackgroundAlarmWatcher() {
    if (alarmCheckTimer) return;
    alarmCheckTimer = setInterval(() => {
      if (!runtime.nap.active || !runtime.nap.alarmTimestamp || runtime.nap.ringing) return;
      if (Date.now() >= runtime.nap.alarmTimestamp) {
        triggerNapAlarm();
      }
    }, 1000);
  }

  function triggerCarryBackToBedroom(reasonText = '') {
    if (carryInProgress || !runtime.nap.active) return;
    carryInProgress = true;

    stopAlarmSound();
    removeGlobalAlarmBanner();

    const now = Date.now();
    const napMinutes = runtime.nap.startedAt ? Math.max(1, Math.round((now - runtime.nap.startedAt) / 60000)) : 0;
    const notePayload = {
      at: now,
      napMinutes,
      month: getEffectiveMonth(),
      monthLabel: getMonthMeta(getEffectiveMonth()).label,
      message: reasonText || '看你在花園吊椅上睡到這麼晚還沒醒，外面起風了，怕你著涼就先把你抱回房間床上了。',
      unread: true
    };

    try {
      localStorage.setItem(CARRY_NOTE_KEY, JSON.stringify(notePayload));
    } catch {}

    runtime.chairActivity = null;
    runtime.nap = {
      active: false,
      startedAt: 0,
      alarmTime: '',
      alarmTimestamp: 0,
      webAlarmEnabled: runtime.nap.webAlarmEnabled,
      ringing: false
    };
    runtime.lastSessionSummary = {
      type: 'nap_carried_to_bedroom',
      at: now,
      durationMinutes: napMinutes
    };
    saveRuntimeState(runtime);

    const veil = document.createElement('div');
    veil.className = 'gd-carry-veil';
    veil.innerHTML = `
      <div class="gd-carry-text">
        <div class="gd-carry-title">外面起風了……</div>
        <div class="gd-carry-sub">晏聿輕手輕腳將你從花園吊椅上抱起，帶回房間的床上蓋好被子。</div>
      </div>
    `;
    document.body.appendChild(veil);
    requestAnimationFrame(() => veil.classList.add('show'));

    app.emit('garden:carried_to_bedroom', notePayload);

    setTimeout(() => {
      closeGardenScreen();
      app.setJichuPresence('sleeping', false);
      app.openModule('bedroom', { carriedFromGarden: true, carryNote: notePayload });
      setTimeout(() => {
        veil.classList.remove('show');
        setTimeout(() => {
          veil.remove();
          carryInProgress = false;
        }, 450);
      }, 350);
    }, 1500);
  }

  /* =========================
     11. 花園設定彈窗（12 個月背景格子 + 標籤 + 吊椅照片 + 捷徑）
     ========================= */
  function revokeSettingsThumbs() {
    settingsThumbUrls.forEach((u) => URL.revokeObjectURL(u));
    settingsThumbUrls = [];
  }

  async function openSettingsModal() {
    isSettingsOpen = true;
    settingsModal.classList.add('open');
    syncGardenWeatherLoop();
    await renderSettingsModalBody();
  }

  function closeSettingsModal() {
    isSettingsOpen = false;
    revokeSettingsThumbs();
    settingsModal.classList.remove('open');
    syncGardenWeatherLoop();
  }

  async function renderSettingsModalBody() {
    const body = document.getElementById('gdSettingsBody');
    if (!body) return;
    revokeSettingsThumbs();

    const activeMonth = getEffectiveMonth();
    const realMonth = new Date().getMonth() + 1;

    body.innerHTML = `
      <div class="section-block">
        <h3 class="section-title">月份切換與燈光模式</h3>
        <div class="row-actions" style="margin-bottom:10px;">
          <button class="gd-chip ${config.monthMode === 'auto' ? 'active' : ''}" type="button" id="gdModeAuto">自動跟隨現在月份（${realMonth}月）</button>
          <button class="gd-chip ${config.monthMode === 'manual' ? 'active' : ''}" type="button" id="gdModeManual">手動預覽指定月份</button>
        </div>
        <div class="gd-chip-row" style="display:${config.monthMode === 'manual' ? 'flex' : 'none'}; margin-bottom:10px;">
          ${DEFAULT_MONTHS.map((m) => `
            <button class="gd-chip ${config.previewMonth === m.month ? 'active' : ''}" type="button" data-preview-m="${m.month}">${m.month}月</button>
          `).join('')}
        </div>
        <div class="row-actions">
          <span style="font-size:12px; color:#c8b6a2;">提燈與串燈：</span>
          <button class="gd-chip ${config.lanternMode === 'auto' ? 'active' : ''}" type="button" data-lantern="auto">傍晚自動點亮</button>
          <button class="gd-chip ${config.lanternMode === 'on' ? 'active' : ''}" type="button" data-lantern="on">常亮</button>
          <button class="gd-chip ${config.lanternMode === 'off' ? 'active' : ''}" type="button" data-lantern="off">關閉</button>
        </div>
      </div>

      <div class="section-block">
        <h3 class="section-title">12 個月季節花園背景與花叢文案</h3>
        <p class="hint-text" style="margin:0 0 12px 0;">每個月放一張照片就會自動依現實月份切換，標籤與點花叢的互動短句也可以隨時修改。</p>
        <div class="gd-month-grid" id="gdMonthGrid"></div>
      </div>

      <div class="section-block">
        <h3 class="section-title">吊椅專屬背景圖 ＆ iPhone 鬧鐘捷徑</h3>
        <div class="row-actions" style="margin-bottom:12px;">
          <label class="btn primary" style="cursor:pointer;">
            選擇吊椅背景圖
            <input type="file" id="gdSettingsChairBg" accept="image/*" hidden />
          </label>
          <button class="btn" type="button" id="gdResetChairBg">清除吊椅背景</button>
        </div>
        <div class="field" style="margin-bottom:0;">
          <label for="gdShortcutNameInput">iPhone 捷徑名稱（用來一鍵開啟手機鬧鐘）</label>
          <div class="row-actions">
            <input class="input" id="gdShortcutNameInput" type="text" style="flex:1;" value="${escapeHtml(config.iphoneShortcutName)}" />
            <button class="btn primary" type="button" id="gdSaveShortcutName">儲存</button>
          </div>
          <p class="hint-text">在 iPhone「捷徑」App 新增同名捷徑，加入「從輸入取得日期」→「加入鬧鐘」動作，點網頁按鈕就能直接設定手機鬧鐘。</p>
        </div>
      </div>
    `;

    body.querySelector('#gdModeAuto').addEventListener('click', () => {
      config.monthMode = 'auto';
      saveConfig(config);
      loadCurrentMonthBg();
      renderSettingsModalBody();
    });

    body.querySelector('#gdModeManual').addEventListener('click', () => {
      config.monthMode = 'manual';
      saveConfig(config);
      loadCurrentMonthBg();
      renderSettingsModalBody();
    });

    body.querySelectorAll('[data-preview-m]').forEach((btn) => {
      btn.addEventListener('click', () => {
        config.monthMode = 'manual';
        config.previewMonth = Number(btn.dataset.previewM);
        saveConfig(config);
        loadCurrentMonthBg();
        renderSettingsModalBody();
      });
    });

    body.querySelectorAll('[data-lantern]').forEach((btn) => {
      btn.addEventListener('click', () => {
        config.lanternMode = btn.dataset.lantern;
        saveConfig(config);
        applyGardenEnvironment();
        renderSettingsModalBody();
      });
    });

    body.querySelector('#gdSettingsChairBg').addEventListener('change', async (e) => {
      await saveChairBgFile(e.target.files?.[0]);
      e.target.value = '';
    });

    body.querySelector('#gdResetChairBg').addEventListener('click', async () => {
      await app.db.delete('kv', CHAIR_BG_DB_KEY);
      await loadChairBg();
      app.showToast('已清除吊椅自訂背景');
    });

    body.querySelector('#gdSaveShortcutName').addEventListener('click', () => {
      const val = body.querySelector('#gdShortcutNameInput').value.trim() || '小木屋鬧鐘';
      config.iphoneShortcutName = val;
      saveConfig(config);
      app.showToast(`已儲存捷徑名稱：${val}`);
    });

    const grid = body.querySelector('#gdMonthGrid');
    for (let m = 1; m <= 12; m++) {
      const meta = getMonthMeta(m);
      const card = document.createElement('div');
      card.className = `gd-month-card${m === activeMonth ? ' current' : ''}`;

      let thumbHtml = `<span>尚未放照片</span>`;
      try {
        const blob = await app.db.get('kv', getMonthDbKey(m));
        if (blob instanceof Blob) {
          const url = URL.createObjectURL(blob);
          settingsThumbUrls.push(url);
          thumbHtml = `<img src="${url}" alt="${meta.cn}花園" />`;
        }
      } catch {}

      card.innerHTML = `
        <div class="gd-month-thumb">
          ${thumbHtml}
          <span class="gd-month-badge">${meta.cn}${m === activeMonth ? ' · 顯示中' : ''}</span>
        </div>
        <div class="row-actions" style="gap:6px;">
          <label class="btn primary" style="flex:1; text-align:center; padding:6px 8px; font-size:12px; cursor:pointer;">
            選照片
            <input type="file" accept="image/*" hidden data-upload-m="${m}" />
          </label>
          <button class="btn" type="button" style="padding:6px 8px; font-size:12px;" data-clear-m="${m}">清除</button>
        </div>
        <input class="gd-mini-input" type="text" data-label-m="${m}" placeholder="月度標籤（如：雪裡紅山茶）" value="${escapeHtml(meta.label)}" />
        <input class="gd-mini-input" type="text" data-flower-m="${m}" placeholder="花叢按鈕名（如：紅白山茶）" value="${escapeHtml(meta.flowerName)}" />
        <input class="gd-mini-input" type="text" data-line-m="${m}" placeholder="點花叢時的互動短句" value="${escapeHtml(meta.line)}" />
      `;

      card.querySelector(`[data-upload-m="${m}"]`).addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const blob = await compressImageToBlob(file, 1600, 0.85);
        await app.db.set('kv', blob, getMonthDbKey(m));
        if (m === getEffectiveMonth()) await loadCurrentMonthBg();
        app.showToast(`已儲存 ${meta.cn} 的花園照片`);
        await renderSettingsModalBody();
      });

      card.querySelector(`[data-clear-m="${m}"]`).addEventListener('click', async () => {
        await app.db.delete('kv', getMonthDbKey(m));
        if (m === getEffectiveMonth()) await loadCurrentMonthBg();
        app.showToast(`已清除 ${meta.cn} 的照片`);
        await renderSettingsModalBody();
      });

      const syncTextField = (fieldKey, val) => {
        if (!config.months[m]) config.months[m] = {};
        config.months[m][fieldKey] = val.trim();
        saveConfig(config);
        if (m === getEffectiveMonth()) {
          const updated = getMonthMeta(m);
          gdMonthTag.textContent = `${updated.cn} · ${updated.label}`;
          gdFlowerLabel.textContent = updated.flowerName;
        }
      };

      card.querySelector(`[data-label-m="${m}"]`).addEventListener('change', (e) => syncTextField('label', e.target.value));
      card.querySelector(`[data-flower-m="${m}"]`).addEventListener('change', (e) => syncTextField('flowerName', e.target.value));
      card.querySelector(`[data-line-m="${m}"]`).addEventListener('change', (e) => syncTextField('line', e.target.value));

      grid.appendChild(card);
    }
  }

  /* =========================
     12. 事件綁定（拖曳、互動熱區、吊椅按鈕、設定）
     ========================= */
  let isDown = false;
  let startX = 0;
  let startScroll = 0;
  let moved = 0;

  gdViewport.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    isDown = true;
    moved = 0;
    startX = e.pageX;
    startScroll = gdViewport.scrollLeft;
    gdViewport.classList.add('dragging');
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDown) return;
    const dx = e.pageX - startX;
    moved = Math.abs(dx);
    gdViewport.scrollLeft = startScroll - dx;
  });

  window.addEventListener('mouseup', () => {
    isDown = false;
    gdViewport.classList.remove('dragging');
  });

  gdViewport.addEventListener('click', (e) => {
    if (moved > 8) {
      e.preventDefault();
      e.stopPropagation();
      moved = 0;
    }
  }, true);

  function showGardenWhisper(text) {
    gdWhisper.textContent = text;
    gdWhisper.classList.add('show');
    clearTimeout(whisperTimer);
    whisperTimer = setTimeout(() => gdWhisper.classList.remove('show'), 3200);
  }

  document.getElementById('gdBtnBackCabin').addEventListener('click', closeGardenScreen);
  document.getElementById('gdBtnSettings').addEventListener('click', openSettingsModal);
  document.getElementById('gdMonthTag').addEventListener('click', openSettingsModal);
  document.getElementById('gdEmptyOpenSettings').addEventListener('click', openSettingsModal);
  document.getElementById('gdCloseSettings').addEventListener('click', closeSettingsModal);
  settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) closeSettingsModal();
  });

  document.getElementById('gdBtnChair').addEventListener('click', () => {
    if (runtime.reading.active || runtime.nap.active) {
      openChairScreen();
    } else {
      openChairPrompt();
    }
  });

  document.getElementById('gdBtnFlower').addEventListener('click', () => {
    const monthNum = getEffectiveMonth();
    const meta = getMonthMeta(monthNum);
    runtime.lastFlowerInteraction = {
      month: monthNum,
      flowerName: meta.flowerName,
      line: meta.line,
      at: Date.now()
    };
    saveRuntimeState(runtime);
    showGardenWhisper(meta.line);
    app.emit('garden:flower_touch', runtime.lastFlowerInteraction);
  });

  // 打開手機時：花園保持在底層 z-index 19，收起手機後就會直接回到花園！
  document.getElementById('gdBtnPhone').addEventListener('click', () => {
    app.openModule('phone');
  });

    // 花園門口：出門二選一彈窗（左：約會／右：自己出門）
  document.getElementById('gardenGoOutModal')?.remove();
  const goOutModal = document.createElement('div');
  goOutModal.id = 'gardenGoOutModal';
  goOutModal.className = 'gd-modal-backdrop';
  goOutModal.innerHTML = `
    <div class="modal-card">
      <div class="modal-header">
        <h2 class="modal-title">要出門嗎？</h2>
        <button class="close-btn" type="button" id="gdCloseGoOut">×</button>
      </div>
      <div class="modal-body">
        <div class="gd-mode-tabs" style="margin-bottom:0;">
          <button class="gd-mode-tab" type="button" id="gdChooseDate"
            style="padding:18px 12px; gap:6px; border-color:rgba(244, 151, 182, 0.36); background:rgba(244, 151, 182, 0.08);">
            <span class="status-light together"></span>
            <span class="gd-mode-tab-title">約會</span>
            <span class="gd-mode-tab-sub">跟晏聿一起出門</span>
          </button>
          <button class="gd-mode-tab" type="button" id="gdChooseSolo"
            style="padding:18px 12px; gap:6px;">
            <span class="status-light away"></span>
            <span class="gd-mode-tab-title">自己出門</span>
            <span class="gd-mode-tab-sub">獨自去辦事或逛逛</span>
          </button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(goOutModal);

  const closeGoOutModal = () => {
    goOutModal.classList.remove('open');
    syncGardenWeatherLoop();
  };

  document.getElementById('gdBtnGoOut').addEventListener('click', () => {
    goOutModal.classList.add('open');
    syncGardenWeatherLoop();
  });

  goOutModal.querySelector('#gdCloseGoOut').addEventListener('click', closeGoOutModal);
  goOutModal.addEventListener('click', (e) => {
    if (e.target === goOutModal) closeGoOutModal();
  });

  goOutModal.querySelector('#gdChooseDate').addEventListener('click', () => {
    closeGoOutModal();
    app.setJichuPresence('together', true);
  });

  goOutModal.querySelector('#gdChooseSolo').addEventListener('click', () => {
    closeGoOutModal();
    app.setJichuPresence('away', true);
  });

  gdLanternBtn.addEventListener('click', () => {
    const env = app.getEnvState ? app.getEnvState() : {};
    const currentlyLit = isLanternLit(env);
    config.lanternMode = currentlyLit ? 'off' : 'on';
    saveConfig(config);
    applyGardenEnvironment();
    app.showToast(currentlyLit ? '熄掉了花園提燈與串燈' : '點亮了桌上提燈與屋簷小燈');
  });

  // 吊椅場景互動按鈕
  document.getElementById('gdChairEmptyBgInput').addEventListener('change', async (e) => {
    await saveChairBgFile(e.target.files?.[0]);
    e.target.value = '';
  });

  document.getElementById('gdChairActivityPill').addEventListener('click', () => {
    openChairPrompt();
  });

  document.getElementById('gdChairEndBtn').addEventListener('click', () => {
    endChairSession({ wakeReason: 'manual' });
  });

  document.getElementById('gdChairChatBtn').addEventListener('click', () => {
    const actText = runtime.chairActivity === 'nap'
      ? `在花園吊椅上小睡${runtime.nap.alarmTime ? `（鬧鐘 ${runtime.nap.alarmTime}）` : ''}`
      : `在花園吊椅上「${runtime.reading.activity || '一起讀書'}」`;

    app.openModule('chat', {
      from: 'garden',
      presentation: 'gradient',
      inPerson: true,
      scene: '花園 · 吊椅',
      activity: actText
    });
  });

  // 吊椅選擇彈窗事件
  gdTabReading.addEventListener('click', () => {
    promptMode = 'reading';
    syncPromptModeUI();
  });

  gdTabNap.addEventListener('click', () => {
    promptMode = 'nap';
    syncPromptModeUI();
  });

  chairPromptModal.querySelectorAll('[data-add-min]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mins = Number(btn.dataset.addMin) || 30;
      gdAlarmTimeInput.value = formatClockHHMM(new Date(Date.now() + mins * 60 * 1000));
    });
  });

  document.getElementById('gdPreviewAlarmBtn').addEventListener('click', () => {
    previewAlarmSound();
    app.showToast('已試播超吵鬧鐘聲');
  });

  document.getElementById('gdIphoneAlarmBtn').addEventListener('click', () => {
    triggerIphoneAlarmShortcut(gdAlarmTimeInput.value);
  });

  document.getElementById('gdPromptChairBgInput').addEventListener('change', async (e) => {
    await saveChairBgFile(e.target.files?.[0]);
    e.target.value = '';
  });

  document.getElementById('gdPromptClose').addEventListener('click', closeChairPrompt);
  document.getElementById('gdPromptCancel').addEventListener('click', closeChairPrompt);
  chairPromptModal.addEventListener('click', (e) => {
    if (e.target === chairPromptModal) closeChairPrompt();
  });

  const handleConfirmChairPrompt = () => {
    if (promptMode === 'nap') {
      const timeVal = gdAlarmTimeInput.value;
      const webOn = gdWebAlarmToggle.checked;
      closeChairPrompt();
      startOrUpdateChairNap(timeVal, webOn);
    } else {
      const actVal = gdReadingActInput.value.trim();
      closeChairPrompt();
      startOrUpdateChairReading(actVal);
    }
  };

  gdPromptConfirm.addEventListener('click', handleConfirmChairPrompt);
  gdReadingActInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleConfirmChairPrompt();
    }
  });

  /* =========================
     13. 註冊模組、事件監聽與全域橋接
     ========================= */
  app.registerModule(MODULE_NAME, {
    title: '花園',
    open(_mount, { close, params }) {
      // 比照 reading.js：先關掉共用 moduleModal，再開啟花園獨立圖層
      close();
      openGardenScreen(params);
    }
  });

  window.addEventListener('resize', () => {
    if (isGardenOpen) syncGardenStageSize(false);
  });

  document.addEventListener('visibilitychange', syncGardenWeatherLoop);

  app.on('env:change', () => {
    if (isGardenOpen) applyGardenEnvironment();
  });

  app.on('chat:open', syncGardenWeatherLoop);
  app.on('chat:close', syncGardenWeatherLoop);

  const initPresence = app.getPresence ? app.getPresence() : null;
  lastKnownYanyuMode = initPresence?.yanyu?.mode || null;

  app.on('presence:change', (presence) => {
    const jMode = presence?.jichu?.mode || 'home';
    const nextYanyuMode = presence?.yanyu?.mode || null;

    // 霽初出門或約會時自動收起花園
    if (isGardenOpen && (jMode === 'away' || jMode === 'together')) {
      closeGardenScreen();
    }

    // 睡過頭抱回房間彩蛋：霽初還在吊椅小睡，而晏聿進入睡覺狀態
    if (nextYanyuMode === 'sleeping' && lastKnownYanyuMode !== 'sleeping') {
      if (runtime.nap.active) {
        triggerCarryBackToBedroom();
      }
    }
    lastKnownYanyuMode = nextYanyuMode;
  });

  app.on('yanyu:carry_to_bedroom', (payload) => {
    if (runtime.nap.active) {
      triggerCarryBackToBedroom(payload?.message || '');
    }
  });

  startBackgroundAlarmWatcher();
  loadChairBg();
  // 重整網頁後，若正在花園吊椅讀書或小睡，自動恢復並鎖在吊椅畫面
  if (runtime.reading.active || runtime.nap.active) {
    const jMode = initPresence?.jichu?.mode || 'home';
    if (jMode !== 'away' && jMode !== 'together') {
      setTimeout(() => {
        openGardenScreen({ openChair: true });
      }, 60);
    }
  }

  window.CabinGarden = {
    isOpen: () => isGardenOpen,
    isChairOpen: () => isChairOpen,
    isNapping: () => Boolean(runtime.nap.active),
    isReading: () => Boolean(runtime.reading.active),
    getMonthTheme(monthNum) {
      return getMonthMeta(monthNum || getEffectiveMonth());
    },
    getState() {
      return {
        open: isGardenOpen,
        chairOpen: isChairOpen,
        month: getEffectiveMonth(),
        theme: getMonthMeta(getEffectiveMonth()),
        lanternMode: config.lanternMode,
        reading: { ...runtime.reading },
        nap: { ...runtime.nap },
        lastFlowerInteraction: runtime.lastFlowerInteraction,
        lastSessionSummary: runtime.lastSessionSummary
      };
    },
    open: (params) => openGardenScreen(params),
    close: closeGardenScreen,
    carryToBedroom: (reasonText) => triggerCarryBackToBedroom(reasonText),
    consumeCarryNote() {
      try {
        const raw = localStorage.getItem(CARRY_NOTE_KEY);
        if (!raw) return null;
        const note = JSON.parse(raw);
        if (note && note.unread) {
          note.unread = false;
          localStorage.setItem(CARRY_NOTE_KEY, JSON.stringify(note));
        }
        return note;
      } catch {
        return null;
      }
    }
  };
})();
