(() => {
  'use strict';

  const MODULE_NAME = 'garden';
  const CFG_KEY = 'cabin_garden_config';
  const STATE_KEY = 'cabin_garden_state';
  const CARRY_NOTE_KEY = 'cabin_garden_carry_note';
  const STYLE_ID = 'cabin-garden-styles';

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

  /* =========================
     1. 儲存與設定讀寫
     ========================= */
  function createDefaultConfig() {
    const months = {};
    DEFAULT_MONTHS.forEach((m) => {
      months[m.month] = {
        label: m.label,
        flowerName: m.flowerName,
        line: m.line
      };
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
        chairActivity: null,     // null | 'reading' | 'nap'
        reading: {
          active: false,
          bookTitle: '',
          startedAt: 0,
          accumulatedSec: 0,
          paused: false,
          note: ''
        },
        nap: {
          active: false,
          startedAt: 0,
          alarmTime: '',         // 'HH:MM'
          alarmTimestamp: 0,
          webAlarmEnabled: true,
          ringing: false
        },
        lastFlowerInteraction: null,
        lastSessionSummary: null
      }, parsed);
    } catch {
      return {
        chairActivity: null,
        reading: { active: false, bookTitle: '', startedAt: 0, accumulatedSec: 0, paused: false, note: '' },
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

  const CHAIR_BG_DB_KEY = 'garden_chair_bg_blob';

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

  function formatDuration(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const hh = Math.floor(s / 3600);
    const mm = Math.floor((s % 3600) / 60);
    const ss = s % 60;
    if (hh > 0) {
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
    }
    return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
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
     2. 吵死人的網頁電子鬧鐘引擎（Web Audio API）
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

    // 4 連急促雙頻方波／鋸齒波蜂鳴，穿透力極強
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

  /* =========================
     3. 全域小睡鬧鐘背景監看 & 被抱回房間彩蛋掛鉤
     ========================= */
  let mounted = false;
  let rootEl = null;
  let chairOpen = false;
  let settingsOpen = false;
  let currentBgObjectUrl = null;
  let currentChairBgObjectUrl = null;
  let activeApp = null;
  let activeClose = null;
  let weatherRafId = null;
  let weatherParticles = [];
  let weatherW = 320;
  let weatherH = 480;
  let uiTickTimer = null;
  let lastKnownYanyuMode = null;
  let carryInProgress = false;

  function showGlobalAlarmBanner() {
    let banner = document.getElementById('gardenGlobalAlarmOverlay');
    if (banner) return;
    banner = document.createElement('div');
    banner.id = 'gardenGlobalAlarmOverlay';
    banner.className = 'gd-alarm-overlay';
    banner.innerHTML = `
      <div class="gd-alarm-card">
        <div class="gd-alarm-icon">⏰</div>
        <div class="gd-alarm-title">小睡時間到啦！</div>
        <div class="gd-alarm-sub">快起床，別再賴在吊椅上了（${escapeHtml(runtime.nap.alarmTime || formatClockHHMM())}）</div>
        <div class="gd-alarm-actions">
          <button class="gd-btn gd-btn-primary gd-btn-lg" type="button" id="gdBtnStopAlarmNow">我醒了 · 關閉鬧鐘</button>
          <button class="gd-btn" type="button" id="gdBtnSnooze5">再賴 5 分鐘</button>
        </div>
      </div>
    `;
    document.body.appendChild(banner);

    banner.querySelector('#gdBtnStopAlarmNow').addEventListener('click', () => {
      dismissNapAlarm(true);
    });
    banner.querySelector('#gdBtnSnooze5').addEventListener('click', () => {
      stopAlarmSound();
      const nextTs = Date.now() + 5 * 60 * 1000;
      const nextD = new Date(nextTs);
      runtime.nap.ringing = false;
      runtime.nap.alarmTimestamp = nextTs;
      runtime.nap.alarmTime = formatClockHHMM(nextD);
      saveRuntimeState(runtime);
      removeGlobalAlarmBanner();
      if (mounted) renderChairView();
      window.CabinApp?.showToast?.(`已延後 5 分鐘（${runtime.nap.alarmTime} 再叫你）`);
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
    if (mounted) renderChairView();
  }

  function dismissNapAlarm(finishNap = false) {
    stopAlarmSound();
    removeGlobalAlarmBanner();
    runtime.nap.ringing = false;
    if (finishNap) {
      finishChairActivity('nap', { wakeReason: 'alarm' });
    } else {
      saveRuntimeState(runtime);
      if (mounted) renderChairView();
    }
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
    if (carryInProgress) return;
    if (!runtime.nap.active) return;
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

    // 顯示溫柔過場，隨即切換回房間並維持睡覺狀態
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

    const app = window.CabinApp;
    if (app) {
      app.emit('garden:carried_to_bedroom', notePayload);
    }

    setTimeout(() => {
      if (app) {
        app.setJichuPresence('sleeping', false);
        app.openModule('bedroom', { carriedFromGarden: true, carryNote: notePayload });
      }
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
     4. 樣式注入
     ========================= */
  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      body.garden-chair-open #btnChat {
        display: none !important;
      }

      .gd-root {
        position: relative;
        width: 100%;
        height: 100dvh;
        overflow: hidden;
        background: radial-gradient(circle at center, #221913 0%, #100c09 100%);
        color: #f6ece0;
        font-family: "Noto Serif TC", "PingFang TC", "Hiragino Sans CNS", "Microsoft JhengHei", sans-serif;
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

      /* 提燈 + 木柱壁燈 + 屋簷串燈暖黃暈光 */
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

      /* 底部浮動控制列（回客廳、月度標籤、花園設定） */
      .gd-bottom-bar {
        position: fixed;
        left: 14px;
        right: 14px;
        bottom: calc(16px + env(safe-area-inset-bottom, 0px));
        z-index: 18;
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
        position: fixed;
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
        z-index: 25;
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
         吊椅視角全螢幕層
         ========================= */
      .gd-chair-view {
        position: fixed;
        inset: 0;
        z-index: 30;
        display: none;
        flex-direction: column;
        justify-content: space-between;
        background: #140f0b;
      }

      .gd-chair-view.open {
        display: flex;
      }

      .gd-chair-bg-wrap {
        position: absolute;
        inset: 0;
        overflow: hidden;
        z-index: 0;
      }

      .gd-chair-bg-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
        user-select: none;
        -webkit-user-drag: none;
      }

      .gd-chair-fallback {
        position: absolute;
        inset: 0;
        background:
          radial-gradient(circle at 28% 24%, rgba(229, 169, 103, 0.22) 0%, rgba(229, 169, 103, 0) 52%),
          radial-gradient(circle at 75% 75%, rgba(164, 118, 76, 0.16) 0%, rgba(20, 15, 11, 0) 60%),
          linear-gradient(180deg, #271d16 0%, #15100c 100%);
      }

      .gd-chair-scrim {
        position: absolute;
        inset: 0;
        background: linear-gradient(180deg, rgba(12, 9, 7, 0.42) 0%, rgba(12, 9, 7, 0.18) 45%, rgba(12, 9, 7, 0.72) 100%);
        pointer-events: none;
        z-index: 1;
        transition: background 0.5s ease;
      }

      .gd-chair-view.napping .gd-chair-scrim {
        background: linear-gradient(180deg, rgba(10, 11, 20, 0.58) 0%, rgba(10, 12, 22, 0.44) 48%, rgba(8, 10, 18, 0.82) 100%);
      }

      .gd-chair-content {
        position: relative;
        z-index: 3;
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: calc(68px + env(safe-area-inset-top, 0px)) 18px 18px;
        overflow-y: auto;
      }

      .gd-chair-panel {
        width: min(400px, 100%);
        background: rgba(24, 18, 14, 0.82);
        border: 1px solid rgba(250, 226, 196, 0.2);
        border-radius: 22px;
        padding: 20px 18px;
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        box-shadow: 0 18px 44px rgba(0, 0, 0, 0.5);
      }

      .gd-chair-title {
        margin: 0 0 6px 0;
        font-size: 16px;
        font-weight: 500;
        letter-spacing: 0.08em;
        color: #f9efe3;
      }

      .gd-chair-sub {
        margin: 0 0 16px 0;
        font-size: 12px;
        line-height: 1.65;
        color: #c8b6a2;
      }

      .gd-choice-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
      }

      .gd-choice-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 20px 12px;
        border-radius: 16px;
        border: 1px solid rgba(250, 226, 196, 0.2);
        background: rgba(16, 12, 9, 0.58);
        color: #f8efe4;
        font-family: inherit;
        cursor: pointer;
        transition: background 0.16s ease, border-color 0.16s ease, transform 0.12s ease;
      }

      .gd-choice-card:hover {
        background: rgba(54, 38, 25, 0.72);
        border-color: rgba(229, 169, 103, 0.65);
      }

      .gd-choice-card:active {
        transform: scale(0.97);
      }

      .gd-choice-emoji {
        font-size: 24px;
        line-height: 1;
      }

      .gd-choice-name {
        font-size: 14px;
        letter-spacing: 0.08em;
      }

      .gd-choice-desc {
        font-size: 11px;
        color: #bfb09e;
      }

      .gd-field {
        margin-bottom: 12px;
      }

      .gd-field label {
        display: block;
        font-size: 12px;
        color: #c8b6a2;
        margin-bottom: 6px;
      }

      .gd-input, .gd-select, .gd-textarea {
        width: 100%;
        padding: 10px 12px;
        border-radius: 11px;
        border: 1px solid rgba(250, 226, 196, 0.2);
        background: rgba(12, 9, 7, 0.66);
        color: #f6ece0;
        font-size: 14px;
        font-family: inherit;
        outline: none;
      }

      .gd-textarea {
        resize: vertical;
        min-height: 68px;
        line-height: 1.6;
      }

      .gd-input:focus, .gd-select:focus, .gd-textarea:focus {
        border-color: #e5a967;
      }

      .gd-preset-row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 8px;
      }

      .gd-chip {
        padding: 6px 10px;
        border-radius: 999px;
        border: 1px solid rgba(250, 226, 196, 0.18);
        background: rgba(255, 255, 255, 0.05);
        color: #efe2d3;
        font-size: 12px;
        font-family: inherit;
        cursor: pointer;
      }

      .gd-chip.active, .gd-chip:hover {
        background: rgba(229, 169, 103, 0.24);
        border-color: rgba(229, 169, 103, 0.72);
      }

      .gd-timer-display {
        text-align: center;
        padding: 12px 0 8px;
      }

      .gd-timer-big {
        font-size: 40px;
        font-variant-numeric: tabular-nums;
        letter-spacing: 0.06em;
        color: #fff2e1;
        text-shadow: 0 4px 18px rgba(0, 0, 0, 0.45);
      }

      .gd-timer-meta {
        font-size: 12px;
        color: #cdbba7;
        margin-top: 6px;
      }

      .gd-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }

      .gd-btn {
        padding: 9px 14px;
        border-radius: 11px;
        border: 1px solid rgba(250, 226, 196, 0.2);
        background: rgba(255, 255, 255, 0.06);
        color: #f6ece0;
        font-size: 13px;
        font-family: inherit;
        cursor: pointer;
        transition: background 0.16s ease, border-color 0.16s ease, transform 0.1s ease;
      }

      .gd-btn:hover {
        background: rgba(255, 255, 255, 0.13);
      }

      .gd-btn:active {
        transform: scale(0.97);
      }

      .gd-btn-primary {
        background: rgba(229, 169, 103, 0.24);
        border-color: rgba(229, 169, 103, 0.76);
        color: #fff4e4;
      }

      .gd-btn-primary:hover {
        background: rgba(229, 169, 103, 0.36);
      }

      .gd-btn-danger {
        border-color: rgba(217, 122, 108, 0.48);
        color: #f3b2a8;
      }

      .gd-btn-lg {
        padding: 11px 20px;
        font-size: 14px;
      }

      /* 吊椅模式最下方：固定兩顆按鈕（結束 ＆ 和他說話） */
      .gd-chair-footer {
        position: relative;
        z-index: 4;
        padding: 14px 18px calc(22px + env(safe-area-inset-bottom, 0px));
        display: flex;
        justify-content: center;
        gap: 12px;
      }

      .gd-chair-footer .gd-footer-btn {
        min-width: 128px;
        height: 42px;
        border-radius: 999px;
        border: 1px solid rgba(250, 226, 196, 0.24);
        background: rgba(22, 16, 12, 0.84);
        color: #f6ece0;
        font-size: 13px;
        font-family: inherit;
        letter-spacing: 0.08em;
        cursor: pointer;
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.4);
        transition: background 0.16s ease, border-color 0.16s ease, transform 0.12s ease;
      }

      .gd-chair-footer .gd-footer-btn.primary {
        background: rgba(229, 169, 103, 0.26);
        border-color: rgba(229, 169, 103, 0.78);
        color: #fff4e4;
      }

      .gd-chair-footer .gd-footer-btn:active {
        transform: scale(0.96);
      }

      /* =========================
         花園設定彈窗（12 個月背景格子）
         ========================= */
      .gd-modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 80;
        background: rgba(10, 7, 5, 0.76);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 14px;
      }

      .gd-modal-backdrop.open {
        display: flex;
      }

      .gd-modal-card {
        width: min(680px, 100%);
        max-height: 88dvh;
        display: flex;
        flex-direction: column;
        background: rgba(27, 20, 16, 0.97);
        border: 1px solid rgba(250, 226, 196, 0.18);
        border-radius: 20px;
        overflow: hidden;
        box-shadow: 0 22px 54px rgba(0, 0, 0, 0.62);
      }

      .gd-modal-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 14px 18px;
        border-bottom: 1px solid rgba(250, 226, 196, 0.12);
      }

      .gd-modal-head h3 {
        margin: 0;
        font-size: 15px;
        font-weight: 500;
        letter-spacing: 0.08em;
      }

      .gd-close-x {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        border: 1px solid rgba(250, 226, 196, 0.18);
        background: rgba(255, 255, 255, 0.05);
        color: #f6ece0;
        font-size: 17px;
        cursor: pointer;
      }

      .gd-modal-body {
        padding: 16px 18px 22px;
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
      }

      .gd-sec {
        margin-bottom: 18px;
        padding-bottom: 18px;
        border-bottom: 1px solid rgba(250, 226, 196, 0.1);
      }

      .gd-sec:last-child {
        margin-bottom: 0;
        padding-bottom: 0;
        border-bottom: none;
      }

      .gd-sec-title {
        font-size: 12px;
        color: #e5a967;
        letter-spacing: 0.1em;
        margin: 0 0 10px 0;
      }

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

      .gd-hint {
        font-size: 12px;
        color: #bca995;
        line-height: 1.65;
        margin: 6px 0 0 0;
      }

      /* 吵死人鬧鐘響鈴覆蓋層 */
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

      /* 抱回房間溫柔轉場層 */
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
    document.head.appendChild(style);
  }

  /* =========================
     5. 舞台縮放、光影與全螢幕天氣粒子
     ========================= */
  function syncGardenStageSize(centerView = false) {
    if (!mounted || !rootEl) return;
    const viewport = rootEl.querySelector('#gdViewport');
    const stage = rootEl.querySelector('#gdStage');
    const img = rootEl.querySelector('#gdBgImg');
    if (!viewport || !stage || !img) return;

    const ratio = (img.naturalWidth && img.naturalHeight)
      ? (img.naturalWidth / img.naturalHeight)
      : (9 / 16);
    const vh = window.innerHeight;
    const stageW = Math.round(vh * ratio);
    stage.style.height = `${vh}px`;
    stage.style.width = `${stageW}px`;

    resizeGardenWeatherCanvas();

    if (centerView && viewport.scrollWidth > viewport.clientWidth) {
      viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
    }
  }

  function resizeGardenWeatherCanvas() {
    if (!mounted || !rootEl) return;
    const canvas = rootEl.querySelector('#gdWeatherCanvas');
    const stage = rootEl.querySelector('#gdStage');
    if (!canvas || !stage) return;
    const rect = stage.getBoundingClientRect();
    weatherW = Math.max(120, Math.round(rect.width));
    weatherH = Math.max(120, Math.round(rect.height));
    canvas.width = weatherW;
    canvas.height = weatherH;
    resetGardenWeatherParticles();
  }

  function resetGardenWeatherParticles() {
    weatherParticles = [];
    const env = activeApp?.getEnvState?.() || { weather: 'clear', effectiveTime: 'afternoon' };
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
    if (!mounted || !rootEl) return false;
    if (document.visibilityState !== 'visible') return false;
    if (chairOpen || settingsOpen) return false;
    const env = activeApp?.getEnvState?.() || { weather: 'clear', effectiveTime: 'afternoon' };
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
      const canvas = rootEl?.querySelector('#gdWeatherCanvas');
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx && ctx.clearRect(0, 0, weatherW, weatherH);
      }
    }
  }

  function renderGardenWeatherFrame() {
    weatherRafId = null;
    if (!shouldAnimateGardenWeather()) return;
    const canvas = rootEl?.querySelector('#gdWeatherCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, weatherW, weatherH);
    const env = activeApp?.getEnvState?.() || { weather: 'clear', effectiveTime: 'afternoon' };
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
    if (!mounted || !rootEl) return;
    const env = activeApp?.getEnvState?.() || {
      minutes: new Date().getHours() * 60 + new Date().getMinutes(),
      effectiveTime: 'afternoon',
      weather: 'clear'
    };
    const light = sampleLighting((env.minutes ?? 900) / 60);
    const weatherBonus = env.weather === 'rain' ? 0.08 : (env.weather === 'fog' ? 0.04 : 0);
    const baseDark = Math.min(0.68, light.dark + weatherBonus);
    const lit = isLanternLit(env);

    const gradeEl = rootEl.querySelector('#gdAtmoGrade');
    const tintEl = rootEl.querySelector('#gdAtmoTint');
    const glowEl = rootEl.querySelector('#gdLanternGlow');
    const lanternBtn = rootEl.querySelector('#gdLanternBtn');

    if (gradeEl) {
      if (lit) {
        const topDark = (baseDark * 0.72).toFixed(3);
        const bottomDark = (baseDark * 0.34).toFixed(3);
        gradeEl.style.background = `linear-gradient(180deg, rgba(${light.r},${light.g},${light.b},${topDark}) 0%, rgba(${light.r},${light.g},${light.b},${bottomDark}) 100%)`;
      } else {
        gradeEl.style.background = `rgba(${light.r},${light.g},${light.b},${baseDark.toFixed(3)})`;
      }
    }

    if (tintEl) {
      const [tr, tg, tb, ta] = light.tint;
      tintEl.style.background = ta > 0.005 ? `rgba(${tr},${tg},${tb},${ta.toFixed(3)})` : 'transparent';
    }

    if (glowEl) {
      // 晚上或暗天色時小燈光暈會更柔和明顯；白天手動開也會有淡淡暖光
      glowEl.style.opacity = lit ? (0.34 + baseDark * 0.62).toFixed(2) : '0';
    }

    if (lanternBtn) {
      lanternBtn.classList.toggle('on', lit);
      lanternBtn.title = lit ? '提燈與串燈已點亮（點擊切換）' : '點亮桌上提燈與串燈';
    }

    resetGardenWeatherParticles();
    syncGardenWeatherLoop();
  }

  /* =========================
     6. 圖片載入（依 12 個月自動切換 + 吊椅圖）
     ========================= */
  async function loadCurrentMonthBg() {
    if (!mounted || !rootEl) return;
    const monthNum = getEffectiveMonth();
    const meta = getMonthMeta(monthNum);

    const imgEl = rootEl.querySelector('#gdBgImg');
    const emptyEl = rootEl.querySelector('#gdEmptyBg');
    const monthTagEl = rootEl.querySelector('#gdMonthTag');
    const flowerLabelEl = rootEl.querySelector('#gdFlowerLabel');
    const emptyMonthTitle = rootEl.querySelector('#gdEmptyMonthTitle');

    if (monthTagEl) {
      monthTagEl.textContent = `${meta.cn} · ${meta.label}`;
    }
    if (flowerLabelEl) {
      flowerLabelEl.textContent = meta.flowerName;
    }
    if (emptyMonthTitle) {
      emptyMonthTitle.textContent = `還沒放入「${meta.cn}」的花園照片`;
    }

    if (currentBgObjectUrl) {
      URL.revokeObjectURL(currentBgObjectUrl);
      currentBgObjectUrl = null;
    }

    try {
      const blob = await activeApp?.db?.get?.('kv', getMonthDbKey(monthNum));
      if (blob instanceof Blob) {
        currentBgObjectUrl = URL.createObjectURL(blob);
        imgEl.src = currentBgObjectUrl;
        emptyEl.classList.add('hidden');
        return;
      }
    } catch (err) {
      console.warn('[garden] 讀取月份圖片失敗：', err);
    }

    // 若 IndexedDB 還沒放圖，嘗試載入資料夾預設圖 ./garden_<month>.jpg
    imgEl.dataset.fallbackStep = 'month';
    imgEl.src = `./garden_${monthNum}.jpg`;
  }

  async function loadChairBg() {
    if (!mounted || !rootEl) return;
    const imgEl = rootEl.querySelector('#gdChairBgImg');
    const fallbackEl = rootEl.querySelector('#gdChairFallback');
    if (!imgEl || !fallbackEl) return;

    if (currentChairBgObjectUrl) {
      URL.revokeObjectURL(currentChairBgObjectUrl);
      currentChairBgObjectUrl = null;
    }

    try {
      const blob = await activeApp?.db?.get?.('kv', CHAIR_BG_DB_KEY);
      if (blob instanceof Blob) {
        currentChairBgObjectUrl = URL.createObjectURL(blob);
        imgEl.style.display = 'block';
        imgEl.src = currentChairBgObjectUrl;
        fallbackEl.style.display = 'none';
        return;
      }
    } catch {}

    imgEl.style.display = 'block';
    imgEl.src = './garden_chair.jpg';
  }

  /* =========================
     7. 吊椅讀書與小睡流程
     ========================= */
  let chairStep = 'choose'; // 'choose' | 'setup_reading' | 'setup_nap' | 'active_reading' | 'active_nap'

  function openChairView() {
    if (!mounted || !rootEl) return;
    chairOpen = true;
    document.body.classList.add('garden-chair-open');
    rootEl.querySelector('#gdChairView')?.classList.add('open');
    syncGardenWeatherLoop();

    if (runtime.reading.active) {
      chairStep = 'active_reading';
    } else if (runtime.nap.active) {
      chairStep = 'active_nap';
    } else {
      chairStep = 'choose';
    }

    loadChairBg();
    renderChairView();
  }

  function closeChairViewOnly() {
    chairOpen = false;
    document.body.classList.remove('garden-chair-open');
    rootEl?.querySelector('#gdChairView')?.classList.remove('open', 'napping');
    syncGardenWeatherLoop();
  }

  function getReadingElapsedSec() {
    const r = runtime.reading;
    if (!r.active) return 0;
    if (r.paused || !r.startedAt) return r.accumulatedSec || 0;
    return (r.accumulatedSec || 0) + Math.floor((Date.now() - r.startedAt) / 1000);
  }

  function startReadingSession(bookTitle) {
    runtime.chairActivity = 'reading';
    runtime.reading = {
      active: true,
      bookTitle: (bookTitle || '').trim() || '手邊的書',
      startedAt: Date.now(),
      accumulatedSec: 0,
      paused: false,
      note: ''
    };
    saveRuntimeState(runtime);
    chairStep = 'active_reading';
    activeApp?.emit?.('garden:reading_start', { bookTitle: runtime.reading.bookTitle });
    renderChairView();
  }

  function startNapSession(alarmHHMM, webAlarmEnabled) {
    ensureAudioCtx();
    const ts = alarmHHMM ? computeNextTimestampForHHMM(alarmHHMM) : 0;
    runtime.chairActivity = 'nap';
    runtime.nap = {
      active: true,
      startedAt: Date.now(),
      alarmTime: alarmHHMM || '',
      alarmTimestamp: ts,
      webAlarmEnabled: Boolean(webAlarmEnabled),
      ringing: false
    };
    saveRuntimeState(runtime);
    chairStep = 'active_nap';

    activeApp?.setJichuPresence?.('sleeping', false);
    activeApp?.emit?.('garden:nap_start', { alarmTime: runtime.nap.alarmTime });
    renderChairView();
    activeApp?.showToast?.(alarmHHMM ? `已在吊椅上開始小睡，鬧鐘設在 ${alarmHHMM}` : '已在吊椅上開始小睡');
  }

  function finishChairActivity(type, extra = {}) {
    const now = Date.now();
    if (type === 'reading') {
      const sec = getReadingElapsedSec();
      runtime.lastSessionSummary = {
        type: 'reading',
        bookTitle: runtime.reading.bookTitle,
        durationMinutes: Math.max(1, Math.round(sec / 60)),
        note: runtime.reading.note || '',
        at: now
      };
      runtime.reading = { active: false, bookTitle: '', startedAt: 0, accumulatedSec: 0, paused: false, note: '' };
      if (runtime.chairActivity === 'reading') runtime.chairActivity = null;
      saveRuntimeState(runtime);
      activeApp?.emit?.('garden:reading_end', runtime.lastSessionSummary);
      activeApp?.showToast?.(`結束閱讀（共 ${formatDuration(sec)}）`);
    } else if (type === 'nap') {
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
      if (runtime.chairActivity === 'nap') runtime.chairActivity = null;
      saveRuntimeState(runtime);

      const presence = activeApp?.getPresence?.();
      if (presence?.jichu?.mode === 'sleeping') {
        activeApp?.setJichuPresence?.('home', false);
      }
      activeApp?.emit?.('garden:nap_end', runtime.lastSessionSummary);
      activeApp?.showToast?.('小睡結束，伸個懶腰吧');
    }

    chairStep = 'choose';
    if (mounted) closeChairViewOnly();
  }

  function openGardenChatFromChair() {
    const modeLabel = chairStep === 'active_nap'
      ? `正在花園吊椅上小睡（鬧鐘 ${runtime.nap.alarmTime || '未設定'}）`
      : chairStep === 'active_reading'
        ? `正在花園吊椅上看《${runtime.reading.bookTitle}》`
        : '正窩在花園吊椅上';

    const payload = {
      source: 'garden',
      scene: '花園 · 吊椅',
      contextHint: modeLabel
    };

    if (window.CabinChat && typeof window.CabinChat.open === 'function') {
      window.CabinChat.open(payload);
      return;
    }
    activeApp?.openModule?.('chat', payload);
  }

  function triggerIphoneAlarmShortcut(hhmm) {
    const name = (config.iphoneShortcutName || '小木屋鬧鐘').trim();
    const timeText = hhmm || formatClockHHMM(new Date(Date.now() + 30 * 60 * 1000));
    const url = `shortcuts://run-shortcut?name=${encodeURIComponent(name)}&input=text&text=${encodeURIComponent(timeText)}`;
    window.location.href = url;
  }

  function renderChairView() {
    if (!mounted || !rootEl) return;
    const viewEl = rootEl.querySelector('#gdChairView');
    const bodyEl = rootEl.querySelector('#gdChairContent');
    const footerEl = rootEl.querySelector('#gdChairFooter');
    if (!viewEl || !bodyEl || !footerEl) return;

    viewEl.classList.toggle('napping', chairStep === 'active_nap');

    if (chairStep === 'choose') {
      bodyEl.innerHTML = `
        <div class="gd-chair-panel">
          <h3 class="gd-chair-title">花園吊椅</h3>
          <p class="gd-chair-sub">裹上毛毯窩進吊椅裡，現在想做什麼？</p>
          <div class="gd-choice-grid">
            <button class="gd-choice-card" type="button" id="gdPickReading">
              <span class="gd-choice-emoji">📖</span>
              <span class="gd-choice-name">讀書</span>
              <span class="gd-choice-desc">安靜看書與計時</span>
            </button>
            <button class="gd-choice-card" type="button" id="gdPickNap">
              <span class="gd-choice-emoji">💤</span>
              <span class="gd-choice-name">小睡</span>
              <span class="gd-choice-desc">設定鬧鐘打個盹</span>
            </button>
          </div>
          <div class="gd-row" style="justify-content:space-between; margin-top:14px;">
            <label class="gd-btn" style="cursor:pointer; font-size:12px;">
              更換吊椅背景圖
              <input type="file" id="gdQuickChairBgInput" accept="image/*" hidden />
            </label>
            <button class="gd-btn" type="button" id="gdBackToGarden" style="font-size:12px;">回到花園</button>
          </div>
        </div>
      `;
      footerEl.innerHTML = '';
      footerEl.style.display = 'none';

      bodyEl.querySelector('#gdPickReading').addEventListener('click', () => {
        chairStep = 'setup_reading';
        renderChairView();
      });
      bodyEl.querySelector('#gdPickNap').addEventListener('click', () => {
        chairStep = 'setup_nap';
        renderChairView();
      });
      bodyEl.querySelector('#gdBackToGarden').addEventListener('click', closeChairViewOnly);
      bodyEl.querySelector('#gdQuickChairBgInput').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const blob = await compressImageToBlob(file, 1600, 0.85);
        await activeApp?.db?.set?.('kv', blob, CHAIR_BG_DB_KEY);
        await loadChairBg();
        activeApp?.showToast?.('吊椅背景圖已更新');
        e.target.value = '';
      });
      return;
    }

    if (chairStep === 'setup_reading') {
      const shelfBooks = collectBookshelfTitles();
      const chipsHtml = shelfBooks.length
        ? `<div class="gd-preset-row">${shelfBooks.slice(0, 8).map((t) => `<button class="gd-chip" type="button" data-book="${escapeHtml(t)}">${escapeHtml(t)}</button>`).join('')}</div>`
        : '';

      bodyEl.innerHTML = `
        <div class="gd-chair-panel">
          <h3 class="gd-chair-title">在吊椅上讀書</h3>
          <p class="gd-chair-sub">挑一本要看的書，開始後會安靜幫你計時陪伴。</p>
          <div class="gd-field">
            <label for="gdBookInput">書名（選填）</label>
            <input class="gd-input" id="gdBookInput" type="text" placeholder="輸入書名，或點下方書櫃裡的書" value="${escapeHtml(runtime.reading.bookTitle || '')}" />
            ${chipsHtml}
          </div>
          <div class="gd-row" style="justify-content:flex-end; margin-top:14px;">
            <button class="gd-btn" type="button" id="gdReadingCancel">返回</button>
            <button class="gd-btn gd-btn-primary" type="button" id="gdReadingBegin">開始讀書</button>
          </div>
        </div>
      `;
      footerEl.innerHTML = '';
      footerEl.style.display = 'none';

      const inputEl = bodyEl.querySelector('#gdBookInput');
      bodyEl.querySelectorAll('[data-book]').forEach((btn) => {
        btn.addEventListener('click', () => {
          inputEl.value = btn.dataset.book;
        });
      });
      bodyEl.querySelector('#gdReadingCancel').addEventListener('click', () => {
        chairStep = 'choose';
        renderChairView();
      });
      bodyEl.querySelector('#gdReadingBegin').addEventListener('click', () => {
        startReadingSession(inputEl.value);
      });
      return;
    }

    if (chairStep === 'setup_nap') {
      const defaultWake = formatClockHHMM(new Date(Date.now() + 30 * 60 * 1000));
      const webOn = runtime.nap.webAlarmEnabled !== false;

      bodyEl.innerHTML = `
        <div class="gd-chair-panel">
          <h3 class="gd-chair-title">在吊椅上小睡</h3>
          <p class="gd-chair-sub">設好醒來時間，如果真的睡過頭到了晚安時間，晏聿會把你抱回房間。</p>

          <div class="gd-field">
            <label for="gdAlarmTimeInput">醒來時間</label>
            <input class="gd-input" id="gdAlarmTimeInput" type="time" value="${escapeHtml(runtime.nap.alarmTime || defaultWake)}" />
            <div class="gd-preset-row">
              <button class="gd-chip" type="button" data-add-min="15">+15 分</button>
              <button class="gd-chip" type="button" data-add-min="30">+30 分</button>
              <button class="gd-chip" type="button" data-add-min="45">+45 分</button>
              <button class="gd-chip" type="button" data-add-min="60">+1 小時</button>
            </div>
          </div>

          <div class="gd-field">
            <label style="display:flex; align-items:center; gap:8px; color:#f6ece0; cursor:pointer; font-size:13px;">
              <input type="checkbox" id="gdWebAlarmToggle" ${webOn ? 'checked' : ''} />
              <span>開啟超吵網頁電子鬧鐘（時間到連續大聲響鈴）</span>
            </label>
            <div class="gd-row" style="margin-top:8px;">
              <button class="gd-btn" type="button" id="gdPreviewAlarm" style="font-size:12px;">試聽鬧鐘聲音</button>
              <button class="gd-btn" type="button" id="gdOpenIphoneAlarm" style="font-size:12px;">用 iPhone 捷徑設鬧鐘</button>
            </div>
            <p class="gd-hint">註：網頁鬧鐘需保持頁面開啟；若要鎖屏穩響，可點「用 iPhone 捷徑設鬧鐘」（捷徑名稱可在花園設定修改）。</p>
          </div>

          <div class="gd-row" style="justify-content:flex-end; margin-top:14px;">
            <button class="gd-btn" type="button" id="gdNapCancel">返回</button>
            <button class="gd-btn gd-btn-primary" type="button" id="gdNapBegin">開始小睡</button>
          </div>
        </div>
      `;
      footerEl.innerHTML = '';
      footerEl.style.display = 'none';

      const timeInput = bodyEl.querySelector('#gdAlarmTimeInput');
      const webToggle = bodyEl.querySelector('#gdWebAlarmToggle');

      bodyEl.querySelectorAll('[data-add-min]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mins = Number(btn.dataset.addMin) || 30;
          timeInput.value = formatClockHHMM(new Date(Date.now() + mins * 60 * 1000));
        });
      });

      bodyEl.querySelector('#gdPreviewAlarm').addEventListener('click', () => {
        previewAlarmSound();
        activeApp?.showToast?.('已試播超吵鬧鐘聲');
      });

      bodyEl.querySelector('#gdOpenIphoneAlarm').addEventListener('click', () => {
        triggerIphoneAlarmShortcut(timeInput.value);
      });

      bodyEl.querySelector('#gdNapCancel').addEventListener('click', () => {
        stopAlarmSound();
        chairStep = 'choose';
        renderChairView();
      });

      bodyEl.querySelector('#gdNapBegin').addEventListener('click', () => {
        stopAlarmSound();
        startNapSession(timeInput.value, webToggle.checked);
      });
      return;
    }

    if (chairStep === 'active_reading') {
      const elapsed = getReadingElapsedSec();
      bodyEl.innerHTML = `
        <div class="gd-chair-panel">
          <div style="font-size:12px; color:#e5a967; letter-spacing:0.1em; text-align:center;">花園吊椅 · 閱讀中</div>
          <div style="font-size:15px; color:#f9efe3; text-align:center; margin-top:6px;">《${escapeHtml(runtime.reading.bookTitle)}》</div>
          <div class="gd-timer-display">
            <div class="gd-timer-big" id="gdReadingClock">${formatDuration(elapsed)}</div>
            <div class="gd-timer-meta">${runtime.reading.paused ? '已暫停計時' : '安靜陪伴閱讀中'}</div>
          </div>
          <div class="gd-row" style="justify-content:center; margin-bottom:12px;">
            <button class="gd-btn" type="button" id="gdToggleReadingPause">${runtime.reading.paused ? '繼續計時' : '暫停計時'}</button>
          </div>
          <div class="gd-field" style="margin-bottom:0;">
            <label for="gdReadingNote">隨手記一句心得（可留白）</label>
            <textarea class="gd-textarea" id="gdReadingNote" placeholder="看到哪一段想記下來...">${escapeHtml(runtime.reading.note || '')}</textarea>
          </div>
        </div>
      `;

      footerEl.style.display = 'flex';
      footerEl.innerHTML = `
        <button class="gd-footer-btn" type="button" id="gdFooterEnd">結束</button>
        <button class="gd-footer-btn primary" type="button" id="gdFooterChat">和他說話</button>
      `;

      bodyEl.querySelector('#gdToggleReadingPause').addEventListener('click', () => {
        if (runtime.reading.paused) {
          runtime.reading.startedAt = Date.now();
          runtime.reading.paused = false;
        } else {
          runtime.reading.accumulatedSec = getReadingElapsedSec();
          runtime.reading.startedAt = 0;
          runtime.reading.paused = true;
        }
        saveRuntimeState(runtime);
        renderChairView();
      });

      bodyEl.querySelector('#gdReadingNote').addEventListener('input', (e) => {
        runtime.reading.note = e.target.value;
        saveRuntimeState(runtime);
      });

      footerEl.querySelector('#gdFooterEnd').addEventListener('click', () => finishChairActivity('reading'));
      footerEl.querySelector('#gdFooterChat').addEventListener('click', openGardenChatFromChair);
      return;
    }

    if (chairStep === 'active_nap') {
      const remainSec = runtime.nap.alarmTimestamp
        ? Math.max(0, Math.ceil((runtime.nap.alarmTimestamp - Date.now()) / 1000))
        : 0;
      const alarmInfo = runtime.nap.alarmTime
        ? `鬧鐘設定：${runtime.nap.alarmTime}${remainSec > 0 ? `（還有 ${formatDuration(remainSec)}）` : '（時間已到）'}`
        : '未設定網頁鬧鐘 · 安心小睡中';

      bodyEl.innerHTML = `
        <div class="gd-chair-panel" style="text-align:center;">
          <div style="font-size:12px; color:#9cb4f4; letter-spacing:0.12em;">花園吊椅 · 小睡中</div>
          <div class="gd-timer-display">
            <div class="gd-timer-big" id="gdNapNowClock">${formatClockHHMM()}</div>
            <div class="gd-timer-meta" id="gdNapRemainText">${escapeHtml(alarmInfo)}</div>
          </div>
          <div class="gd-row" style="justify-content:center; margin-top:8px;">
            <button class="gd-btn" type="button" id="gdActiveIphoneBtn" style="font-size:12px;">開啟 iPhone 鬧鐘捷徑</button>
          </div>
        </div>
      `;

      footerEl.style.display = 'flex';
      footerEl.innerHTML = `
        <button class="gd-footer-btn" type="button" id="gdFooterEnd">結束</button>
        <button class="gd-footer-btn primary" type="button" id="gdFooterChat">和他說話</button>
      `;

      bodyEl.querySelector('#gdActiveIphoneBtn').addEventListener('click', () => {
        triggerIphoneAlarmShortcut(runtime.nap.alarmTime);
      });
      footerEl.querySelector('#gdFooterEnd').addEventListener('click', () => finishChairActivity('nap', { wakeReason: 'manual' }));
      footerEl.querySelector('#gdFooterChat').addEventListener('click', openGardenChatFromChair);
    }
  }

  function tickChairTimers() {
    if (!mounted || !rootEl || !chairOpen) return;
    if (chairStep === 'active_reading' && !runtime.reading.paused) {
      const el = rootEl.querySelector('#gdReadingClock');
      if (el) el.textContent = formatDuration(getReadingElapsedSec());
    }
    if (chairStep === 'active_nap') {
      const nowEl = rootEl.querySelector('#gdNapNowClock');
      const remEl = rootEl.querySelector('#gdNapRemainText');
      if (nowEl) nowEl.textContent = formatClockHHMM();
      if (remEl && runtime.nap.alarmTime) {
        const remainSec = runtime.nap.alarmTimestamp
          ? Math.max(0, Math.ceil((runtime.nap.alarmTimestamp - Date.now()) / 1000))
          : 0;
        remEl.textContent = `鬧鐘設定：${runtime.nap.alarmTime}${remainSec > 0 ? `（還有 ${formatDuration(remainSec)}）` : '（時間已到）'}`;
      }
    }
  }

  /* =========================
     8. 花園設定彈窗（12 個月背景格子 + 標籤 + 吊椅圖 + 捷徑）
     ========================= */
  let settingsThumbUrls = [];

  function revokeSettingsThumbs() {
    settingsThumbUrls.forEach((u) => URL.revokeObjectURL(u));
    settingsThumbUrls = [];
  }

  async function openSettingsModal() {
    if (!mounted || !rootEl) return;
    settingsOpen = true;
    const modal = rootEl.querySelector('#gdSettingsModal');
    modal.classList.add('open');
    syncGardenWeatherLoop();
    await renderSettingsModalBody();
  }

  function closeSettingsModal() {
    settingsOpen = false;
    revokeSettingsThumbs();
    rootEl?.querySelector('#gdSettingsModal')?.classList.remove('open');
    syncGardenWeatherLoop();
  }

  async function renderSettingsModalBody() {
    if (!mounted || !rootEl) return;
    const body = rootEl.querySelector('#gdSettingsBody');
    if (!body) return;
    revokeSettingsThumbs();

    const activeMonth = getEffectiveMonth();
    const realMonth = new Date().getMonth() + 1;

    body.innerHTML = `
      <div class="gd-sec">
        <h4 class="gd-sec-title">月份切換與燈光模式</h4>
        <div class="gd-row" style="margin-bottom:10px;">
          <button class="gd-chip ${config.monthMode === 'auto' ? 'active' : ''}" type="button" id="gdModeAuto">自動跟隨現在月份（${realMonth}月）</button>
          <button class="gd-chip ${config.monthMode === 'manual' ? 'active' : ''}" type="button" id="gdModeManual">手動預覽指定月份</button>
        </div>
        <div class="gd-row" id="gdManualMonthPicker" style="display:${config.monthMode === 'manual' ? 'flex' : 'none'}; margin-bottom:10px;">
          ${DEFAULT_MONTHS.map((m) => `
            <button class="gd-chip ${config.previewMonth === m.month ? 'active' : ''}" type="button" data-preview-m="${m.month}">${m.month}月</button>
          `).join('')}
        </div>
        <div class="gd-row">
          <span style="font-size:12px; color:#c8b6a2;">提燈與串燈：</span>
          <button class="gd-chip ${config.lanternMode === 'auto' ? 'active' : ''}" type="button" data-lantern="auto">傍晚自動點亮</button>
          <button class="gd-chip ${config.lanternMode === 'on' ? 'active' : ''}" type="button" data-lantern="on">常亮</button>
          <button class="gd-chip ${config.lanternMode === 'off' ? 'active' : ''}" type="button" data-lantern="off">關閉</button>
        </div>
      </div>

      <div class="gd-sec">
        <h4 class="gd-sec-title">12 個月季節花園背景與花叢文案</h4>
        <p class="gd-hint" style="margin-bottom:12px;">每個月放一張照片就會自動依現實月份切換，標籤與點花叢的互動短句也可以隨時改成你喜歡的樣子。</p>
        <div class="gd-month-grid" id="gdMonthGrid"></div>
      </div>

      <div class="gd-sec">
        <h4 class="gd-sec-title">吊椅專屬背景圖 ＆ iPhone 鬧鐘捷徑</h4>
        <div class="gd-row" style="margin-bottom:12px;">
          <label class="gd-btn gd-btn-primary" style="cursor:pointer;">
            選擇吊椅背景圖
            <input type="file" id="gdSettingsChairBg" accept="image/*" hidden />
          </label>
          <button class="gd-btn" type="button" id="gdResetChairBg">清除吊椅背景</button>
        </div>
        <div class="gd-field" style="margin-bottom:0;">
          <label for="gdShortcutNameInput">iPhone 捷徑名稱（用來一鍵開啟手機鬧鐘）</label>
          <div class="gd-row">
            <input class="gd-input" id="gdShortcutNameInput" type="text" style="flex:1;" value="${escapeHtml(config.iphoneShortcutName)}" />
            <button class="gd-btn gd-btn-primary" type="button" id="gdSaveShortcutName">儲存</button>
          </div>
          <p class="gd-hint">在 iPhone「捷徑」App 新增一個同名捷徑，加入「從輸入取得日期」→「加入鬧鐘」動作，點網頁按鈕就能把設好的時間直接丟給手機鬧鐘。</p>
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
      const file = e.target.files?.[0];
      if (!file) return;
      const blob = await compressImageToBlob(file, 1600, 0.85);
      await activeApp?.db?.set?.('kv', blob, CHAIR_BG_DB_KEY);
      if (chairOpen) await loadChairBg();
      activeApp?.showToast?.('吊椅背景圖已儲存');
      e.target.value = '';
    });

    body.querySelector('#gdResetChairBg').addEventListener('click', async () => {
      await activeApp?.db?.delete?.('kv', CHAIR_BG_DB_KEY);
      if (chairOpen) await loadChairBg();
      activeApp?.showToast?.('已清除吊椅自訂背景');
    });

    body.querySelector('#gdSaveShortcutName').addEventListener('click', () => {
      const val = body.querySelector('#gdShortcutNameInput').value.trim() || '小木屋鬧鐘';
      config.iphoneShortcutName = val;
      saveConfig(config);
      activeApp?.showToast?.(`已儲存捷徑名稱：${val}`);
    });

    // 建立 12 個月卡片
    const grid = body.querySelector('#gdMonthGrid');
    for (let m = 1; m <= 12; m++) {
      const meta = getMonthMeta(m);
      const card = document.createElement('div');
      card.className = `gd-month-card${m === activeMonth ? ' current' : ''}`;

      let thumbHtml = `<span>尚未放照片</span>`;
      try {
        const blob = await activeApp?.db?.get?.('kv', getMonthDbKey(m));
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
        <div class="gd-row" style="gap:6px;">
          <label class="gd-btn gd-btn-primary" style="flex:1; text-align:center; padding:6px 8px; font-size:12px; cursor:pointer;">
            選照片
            <input type="file" accept="image/*" hidden data-upload-m="${m}" />
          </label>
          <button class="gd-btn" type="button" style="padding:6px 8px; font-size:12px;" data-clear-m="${m}">清除</button>
        </div>
        <input class="gd-mini-input" type="text" data-label-m="${m}" placeholder="月度標籤（如：雪裡紅山茶）" value="${escapeHtml(meta.label)}" />
        <input class="gd-mini-input" type="text" data-flower-m="${m}" placeholder="花叢按鈕名（如：紅白山茶）" value="${escapeHtml(meta.flowerName)}" />
        <input class="gd-mini-input" type="text" data-line-m="${m}" placeholder="點花叢時的互動短句" value="${escapeHtml(meta.line)}" />
      `;

      card.querySelector(`[data-upload-m="${m}"]`).addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const blob = await compressImageToBlob(file, 1600, 0.85);
        await activeApp?.db?.set?.('kv', blob, getMonthDbKey(m));
        if (m === getEffectiveMonth()) await loadCurrentMonthBg();
        activeApp?.showToast?.(`已儲存 ${meta.cn} 的花園照片`);
        await renderSettingsModalBody();
      });

      card.querySelector(`[data-clear-m="${m}"]`).addEventListener('click', async () => {
        await activeApp?.db?.delete?.('kv', getMonthDbKey(m));
        if (m === getEffectiveMonth()) await loadCurrentMonthBg();
        activeApp?.showToast?.(`已清除 ${meta.cn} 的照片`);
        await renderSettingsModalBody();
      });

      const syncTextField = (fieldKey, val) => {
        if (!config.months[m]) config.months[m] = {};
        config.months[m][fieldKey] = val.trim();
        saveConfig(config);
        if (m === getEffectiveMonth()) {
          const updated = getMonthMeta(m);
          const tagEl = rootEl.querySelector('#gdMonthTag');
          const flEl = rootEl.querySelector('#gdFlowerLabel');
          if (tagEl) tagEl.textContent = `${updated.cn} · ${updated.label}`;
          if (flEl) flEl.textContent = updated.flowerName;
        }
      };

      card.querySelector(`[data-label-m="${m}"]`).addEventListener('change', (e) => syncTextField('label', e.target.value));
      card.querySelector(`[data-flower-m="${m}"]`).addEventListener('change', (e) => syncTextField('flowerName', e.target.value));
      card.querySelector(`[data-line-m="${m}"]`).addEventListener('change', (e) => syncTextField('line', e.target.value));

      grid.appendChild(card);
    }
  }

  /* =========================
     9. 花叢互動輕語
     ========================= */
  let whisperTimer = null;

  function showGardenWhisper(text) {
    if (!mounted || !rootEl) return;
    const el = rootEl.querySelector('#gdWhisper');
    if (!el) return;
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(whisperTimer);
    whisperTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  function handleFlowerClick() {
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
    activeApp?.emit?.('garden:flower_touch', runtime.lastFlowerInteraction);
  }

  /* =========================
     10. 主模組開啟與卸載
     ========================= */
  function bindStageDrag(viewport) {
    let isDown = false;
    let startX = 0;
    let startScroll = 0;
    let moved = 0;

    const onMove = (e) => {
      if (!isDown) return;
      const dx = e.pageX - startX;
      moved = Math.abs(dx);
      viewport.scrollLeft = startScroll - dx;
    };
    const onUp = () => {
      isDown = false;
      viewport.classList.remove('dragging');
    };

    viewport.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      isDown = true;
      moved = 0;
      startX = e.pageX;
      startScroll = viewport.scrollLeft;
      viewport.classList.add('dragging');
    });
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    viewport.addEventListener('click', (e) => {
      if (moved > 8) {
        e.preventDefault();
        e.stopPropagation();
        moved = 0;
      }
    }, true);

    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }

  let cleanupDrag = null;
  let onResizeBound = null;
  let onVisBound = null;

  function openGarden(container, { app, close, params } = {}) {
    injectStyles();
    config = loadConfig();
    runtime = loadRuntimeState();
    activeApp = app || window.CabinApp;
    activeClose = close;
    mounted = true;
    chairOpen = false;
    settingsOpen = false;

    activeApp?.setKeepTopHud?.(true);

    container.style.padding = '0';
    container.style.overflow = 'hidden';

    rootEl = document.createElement('div');
    rootEl.className = 'gd-root';
    rootEl.innerHTML = `
      <div class="gd-viewport" id="gdViewport">
        <div class="gd-stage" id="gdStage">
          <img class="gd-bg-img" id="gdBgImg" alt="季節花園" decoding="async" />

          <div class="gd-empty-bg hidden" id="gdEmptyBg">
            <div id="gdEmptyMonthTitle" style="font-size:15px; color:#f6ece0;">還沒放入這個月的花園照片</div>
            <div style="font-size:12px; line-height:1.7;">點右下角「花園設定」放進 1～12 月照片，就會自動隨月份換季。</div>
            <button class="gd-btn gd-btn-primary" type="button" id="gdEmptyOpenSettings">前往放照片</button>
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

      <!-- 底部極簡控制列 -->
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

      <!-- 吊椅全螢幕視角 -->
      <div class="gd-chair-view" id="gdChairView">
        <div class="gd-chair-bg-wrap">
          <div class="gd-chair-fallback" id="gdChairFallback"></div>
          <img class="gd-chair-bg-img" id="gdChairBgImg" alt="吊椅視角" style="display:none;" />
        </div>
        <div class="gd-chair-scrim"></div>
        <div class="gd-chair-content" id="gdChairContent"></div>
        <div class="gd-chair-footer" id="gdChairFooter"></div>
      </div>

      <!-- 花園設定彈窗 -->
      <div class="gd-modal-backdrop" id="gdSettingsModal">
        <div class="gd-modal-card">
          <div class="gd-modal-head">
            <h3>花園設定</h3>
            <button class="gd-close-x" type="button" id="gdCloseSettings">×</button>
          </div>
          <div class="gd-modal-body" id="gdSettingsBody"></div>
        </div>
      </div>
    `;

    container.innerHTML = '';
    container.appendChild(rootEl);

    const bgImg = rootEl.querySelector('#gdBgImg');
    const emptyBg = rootEl.querySelector('#gdEmptyBg');
    const chairBgImg = rootEl.querySelector('#gdChairBgImg');
    const chairFallback = rootEl.querySelector('#gdChairFallback');

    bgImg.addEventListener('load', () => {
      emptyBg.classList.add('hidden');
      syncGardenStageSize(true);
    });

    bgImg.addEventListener('error', () => {
      if (bgImg.dataset.fallbackStep === 'month') {
        bgImg.dataset.fallbackStep = 'default';
        bgImg.src = './garden.jpg';
        return;
      }
      emptyBg.classList.remove('hidden');
      syncGardenStageSize(true);
    });

    chairBgImg.addEventListener('load', () => {
      chairFallback.style.display = 'none';
      chairBgImg.style.display = 'block';
    });

    chairBgImg.addEventListener('error', () => {
      chairBgImg.style.display = 'none';
      chairFallback.style.display = 'block';
    });

    cleanupDrag = bindStageDrag(rootEl.querySelector('#gdViewport'));

    rootEl.querySelector('#gdBtnBackCabin').addEventListener('click', () => {
      if (typeof activeClose === 'function') activeClose();
    });
    rootEl.querySelector('#gdBtnSettings').addEventListener('click', openSettingsModal);
    rootEl.querySelector('#gdMonthTag').addEventListener('click', openSettingsModal);
    rootEl.querySelector('#gdEmptyOpenSettings').addEventListener('click', openSettingsModal);
    rootEl.querySelector('#gdCloseSettings').addEventListener('click', closeSettingsModal);
    rootEl.querySelector('#gdSettingsModal').addEventListener('click', (e) => {
      if (e.target.id === 'gdSettingsModal') closeSettingsModal();
    });

    rootEl.querySelector('#gdBtnChair').addEventListener('click', openChairView);
    rootEl.querySelector('#gdBtnFlower').addEventListener('click', handleFlowerClick);
    rootEl.querySelector('#gdBtnPhone').addEventListener('click', () => {
      activeApp?.openModule?.('phone');
    });

    rootEl.querySelector('#gdLanternBtn').addEventListener('click', () => {
      const env = activeApp?.getEnvState?.();
      const currentlyLit = isLanternLit(env);
      config.lanternMode = currentlyLit ? 'off' : 'on';
      saveConfig(config);
      applyGardenEnvironment();
      activeApp?.showToast?.(currentlyLit ? '熄掉了花園提燈與串燈' : '點亮了桌上提燈與屋簷小燈');
    });

    onResizeBound = () => syncGardenStageSize(false);
    onVisBound = () => syncGardenWeatherLoop();
    window.addEventListener('resize', onResizeBound);
    document.addEventListener('visibilitychange', onVisBound);

    uiTickTimer = setInterval(tickChairTimers, 1000);

    loadCurrentMonthBg();
    applyGardenEnvironment();

    // 若原本正在吊椅讀書或小睡（例如去聊天室聊完回來），自動接回吊椅視角
    if (params?.openChair || runtime.reading.active || runtime.nap.active) {
      openChairView();
    }
  }

  function closeGarden() {
    mounted = false;
    chairOpen = false;
    settingsOpen = false;
    document.body.classList.remove('garden-chair-open');
    activeApp?.setKeepTopHud?.(false);

    if (weatherRafId) {
      cancelAnimationFrame(weatherRafId);
      weatherRafId = null;
    }
    if (uiTickTimer) {
      clearInterval(uiTickTimer);
      uiTickTimer = null;
    }
    if (cleanupDrag) {
      cleanupDrag();
      cleanupDrag = null;
    }
    if (onResizeBound) {
      window.removeEventListener('resize', onResizeBound);
      onResizeBound = null;
    }
    if (onVisBound) {
      document.removeEventListener('visibilitychange', onVisBound);
      onVisBound = null;
    }
    if (currentBgObjectUrl) {
      URL.revokeObjectURL(currentBgObjectUrl);
      currentBgObjectUrl = null;
    }
    if (currentChairBgObjectUrl) {
      URL.revokeObjectURL(currentChairBgObjectUrl);
      currentChairBgObjectUrl = null;
    }
    revokeSettingsThumbs();
    rootEl = null;
  }

  /* =========================
     11. 註冊模組與全域橋接（給 yanyu.js 讀取）
     ========================= */
  function initGardenModule() {
    const app = window.CabinApp;
    if (!app) return;

    startBackgroundAlarmWatcher();

    app.registerModule(MODULE_NAME, {
      title: '花園',
      fullscreen: true,
      hideHeader: true,
      open: openGarden,
      close: closeGarden
    });

    app.on('env:change', () => {
      if (mounted) applyGardenEnvironment();
    });

    // 監聽晏聿狀態：若霽初還在花園小睡，而晏聿進入睡覺排程 → 觸發抱回房間彩蛋
    const initPresence = app.getPresence?.();
    lastKnownYanyuMode = initPresence?.yanyu?.mode || null;

    app.on('presence:change', (presence) => {
      const nextYanyuMode = presence?.yanyu?.mode || null;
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

    window.CabinGarden = {
      getMonthTheme(monthNum) {
        return getMonthMeta(monthNum || getEffectiveMonth());
      },
      getState() {
        return {
          month: getEffectiveMonth(),
          theme: getMonthMeta(getEffectiveMonth()),
          lanternMode: config.lanternMode,
          reading: { ...runtime.reading },
          nap: { ...runtime.nap },
          lastFlowerInteraction: runtime.lastFlowerInteraction,
          lastSessionSummary: runtime.lastSessionSummary
        };
      },
      isNapping() {
        return Boolean(runtime.nap.active);
      },
      isReading() {
        return Boolean(runtime.reading.active);
      },
      carryToBedroom(reasonText) {
        triggerCarryBackToBedroom(reasonText);
      },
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
  }

  if (window.CabinApp) {
    initGardenModule();
  } else {
    window.addEventListener('DOMContentLoaded', initGardenModule);
  }
})();
