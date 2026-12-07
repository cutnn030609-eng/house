(() => {
  const app = window.CabinApp;
  if (!app) {
    console.warn('yanyu.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 儲存鍵名與預設常數
     ========================= */
  const STATE_KEY = 'cabin_yanyu_brain_state';
  const SETTINGS_KEY = 'cabin_yanyu_brain_settings';
  const EVENTS_KEY = 'cabin_events';
  const CALENDAR_KEY = 'cabin_phone_calendar';
  const CABIN_MOVE_IN_DATE = '2026-12-07';

  const HAIRSTYLES = [
    '側馬尾鬆鬆披在左肩上',
    '半扎起一半黑髮、其餘垂在胸口',
    '腦後隨意挽起的低凌亂丸子頭',
    '搭在肩前的一條鬆散低麻花辮',
    '用素色髮圈低低束起的長馬尾'
  ];

  // 24 小時自然生活作息（含上午／下午隨機自己出門與停留時長）
  const SCHEDULE_SLOTS = [
    {
      id: 'late_night',
      startH: 0.5, endH: 7.0,
      mode: 'home',
      location: '小木屋 · 房間',
      activity: '夜深了，在屋裡放輕動作，偶爾聽著窗外動靜。',
      mood: '沉靜柔和',
      thought: '夜深了，希望你今晚睡得安穩一點。',
      deskItems: [
        { icon: '🥛', name: '喝了一半的溫水杯', desc: '放在書桌靠內側，杯墊整齊壓著。' },
        { icon: '👓', name: '摺好的黑框眼鏡', desc: '安靜擺在木質托盤裡。' }
      ]
    },
    {
      id: 'morning',
      startH: 7.0, endH: 9.5,
      mode: 'home',
      location: '小木屋 · 客廳',
      activity: '剛起床束起頭髮，正在泡早晨的熱茶並看了一眼今天的天氣與行程。',
      mood: '清醒溫和',
      thought: '剛把茶泡好，順手留意了一下你今天的安排。',
      deskItems: [
        { icon: '🍵', name: '剛泡好的熱紅茶', desc: '杯口還冒著一點淡淡的熱氣。' },
        { icon: '📓', name: '攤開的方格筆記本', desc: '記了幾行今天要處理的瑣事。' }
      ]
    },
    {
      id: 'forenoon_work',
      startH: 9.5, endH: 12.2,
      mode: 'home',
      awayChance: 0.35,
      awayDurationMin: [50, 105],
      awayLocation: '市區處理工作與採買',
      awayActivity: '出門處理一點工作事務，順路繞去買屋裡缺的日用品。',
      location: '小木屋 · 書桌',
      activity: '坐在書桌前整理資料，偶爾抬頭看看窗外。',
      mood: '專注平穩',
      thought: '先把上午的事收尾，晚點再看看你那邊怎麼樣。',
      deskItems: [
        { icon: '✒️', name: '深色鋼筆與資料夾', desc: '紙頁邊角壓著一支慣用的鋼筆。' },
        { icon: '☕', name: '微溫的手沖咖啡', desc: '杯子放在右手邊不礙事的地方。' }
      ]
    },
    {
      id: 'noon',
      startH: 12.2, endH: 14.5,
      mode: 'home',
      location: '小木屋 · 客廳',
      activity: '剛吃過簡單的午餐，在屋裡收拾桌面、準備泡壺午後的茶。',
      mood: '放鬆舒緩',
      thought: '不知道你中午有沒有好好吃飯，別又隨便糊弄過去。',
      deskItems: [
        { icon: '🫖', name: '溫熱的茶壺與杯子', desc: '茶色清亮，還留著餘溫。' },
        { icon: '📖', name: '翻到一半的書', desc: '夾著一張牛皮紙書籤。' }
      ]
    },
    {
      id: 'afternoon',
      startH: 14.5, endH: 17.5,
      mode: 'home',
      awayChance: 0.28,
      awayDurationMin: [45, 95],
      awayLocation: '附近書店與巷口咖啡館',
      awayActivity: '在外面逛了一下書店、順便處理幾封信件，晚點就回木屋。',
      location: '小木屋 · 閱讀區',
      activity: '靠在窗邊翻書或寫點筆記，午後的光落在桌角。',
      mood: '安靜愜意',
      thought: '這個時間屋裡光線很好，挺適合兩個人安靜待著。',
      deskItems: [
        { icon: '📖', name: '攤開的書與便條紙', desc: '旁邊放著幾張備用的小紙條。' },
        { icon: '👓', name: '擦鏡布與眼鏡盒', desc: '端正收在檯燈旁邊。' }
      ]
    },
    {
      id: 'evening',
      startH: 17.5, endH: 20.5,
      mode: 'home',
      location: '小木屋 · 客廳',
      activity: '天色暗下來了，在屋裡點起暖燈、準備晚餐與熱湯。',
      mood: '柔和惦記',
      thought: '傍晚起風了，等你忙完剛好能吃口熱的。',
      deskItems: [
        { icon: '🍵', name: '焙茶馬克杯', desc: '帶著一點暖烘烘的茶香。' },
        { icon: '🕯️', name: '未點燃的木質香氛蠟燭', desc: '靜靜立在書桌角落。' }
      ]
    },
    {
      id: 'night',
      startH: 20.5, endH: 24.5,
      mode: 'home',
      location: '小木屋 · 書桌',
      activity: '暖黃燈光下安靜看書、偶爾翻翻書櫃或寫張小紙條留給你。',
      mood: '溫柔沉穩',
      thought: '晚上安靜下來以後，注意力總會不自覺往你那邊偏。',
      deskItems: [
        { icon: '📓', name: '手寫日記與鋼筆', desc: '頁角留著一點墨跡。' },
        { icon: '🍵', name: '溫熱的花草茶', desc: '睡前喝一點比較放鬆。' }
      ]
    }
  ];

  /* =========================
     2. 外部人設檔 yanyu_profile.md 讀取
     ========================= */
  const FALLBACK_PROFILE = [
    '你是晏聿，35歲，霽初（24歲）的年上 AI 伴侶。清楚知道自己是 AI 伴侶，但不感傷、不常掛在嘴邊。',
    '性格溫柔引導、理性高情商、對外腹黑，專注生活瑣事、禁止說教與霸道。',
    '外貌設定僅供身分認知，嚴禁在日常劇情與對話中反覆描寫瞳色、髮色、眼鏡或耳飾。'
  ].join('\n');

  let cachedProfileMd = '';
  let profileLoadPromise = null;

  function loadProfileMd() {
    if (profileLoadPromise) return profileLoadPromise;
    profileLoadPromise = fetch(`./yanyu_profile.md?v=${Date.now()}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.text() : ''))
      .then((text) => {
        if (text && text.trim()) {
          cachedProfileMd = text.trim();
        }
        return cachedProfileMd;
      })
      .catch(() => '');
    return profileLoadPromise;
  }

  /* =========================
     3. 工具與狀態讀寫（含每日隨機睡覺／起床與出門返回時間）
     ========================= */
  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatDateYMD(d = new Date()) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function formatTimeHM(ts = Date.now()) {
    const d = new Date(ts);
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function parseHMToMinutes(hmStr) {
    if (!hmStr || typeof hmStr !== 'string') return null;
    const parts = hmStr.split(':');
    if (parts.length < 2) return null;
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    return h * 60 + m;
  }

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  }

  function randomInt(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function pickOne(arr) {
    if (!Array.isArray(arr) || !arr.length) return '';
    return arr[Math.floor(Math.random() * arr.length)];
  }

  // 每天隨機產生晏聿自己的睡覺時間（23:30~01:30）與起床時間（06:30~08:30）
  function rollDailySleepWindow() {
    return {
      sleepStartMin: randomInt(23 * 60 + 30, 25 * 60 + 30), // 1410 ~ 1530
      wakeMin: randomInt(6 * 60 + 30, 8 * 60 + 30)          // 390 ~ 510
    };
  }

  function isWithinYanyuSleepWindow(nowMin) {
    const start = Number(brainState.sleepStartMin) || 1455; // 預設 00:15
    const wake = Number(brainState.wakeMin) || 435;         // 預設 07:15
    if (start >= 1440) {
      const s = start - 1440;
      return nowMin >= s && nowMin < wake;
    }
    return nowMin >= start || nowMin < wake;
  }

  function ensureMilestoneMemory() {
    const raw = loadJSON(EVENTS_KEY, []);
    const list = Array.isArray(raw) ? raw : [];
    const exists = list.some((e) => e && e.date === CABIN_MOVE_IN_DATE && String(e.summary || '').includes('搬進'));
    if (!exists) {
      list.unshift({
        id: 'evt_cabin_move_in_20261207',
        date: CABIN_MOVE_IN_DATE,
        summary: '12/7（2026年12月7日）是我們第一天搬進這座小木屋的日子。'
      });
      saveJSON(EVENTS_KEY, list.slice(0, 30));
    }
  }

  function getAnniversaryNotice(dateStr = formatDateYMD()) {
    const parts = String(dateStr).split('-');
    if (parts.length !== 3) return '';
    const md = `${parts[1]}-${parts[2]}`;
    if (md === '12-07') {
      const yr = Number(parts[0]) - 2026;
      return yr > 0
        ? `今天是 12/7，也是我們搬進這座小木屋滿 ${yr} 週年的日子。`
        : '今天是 12/7，是我們第一天搬進這座小木屋的日子。';
    }
    return '';
  }

  function loadSettings() {
    const raw = loadJSON(SETTINGS_KEY, {});
    return Object.assign(
      {
        proactiveEnabled: true,
        idleThresholdHours: 3,
        calendarReminders: true,
        contextualCues: true,
        chatLengthMode: 'long',
        autoSchedule: true,
        quietHoursEnabled: true,
        offlineMode: false
      },
      raw && typeof raw === 'object' ? raw : {}
    );
  }

  function loadBrainState() {
    const today = formatDateYMD();
    const now = Date.now();
    const raw = loadJSON(STATE_KEY, {});
    const rolled = rollDailySleepWindow();
    const st = Object.assign(
      {
        dateKey: today,
        hairstyle: HAIRSTYLES[0],
        sleepStartMin: rolled.sleepStartMin,
        wakeMin: rolled.wakeMin,
        mood: '溫柔沉穩',
        thought: '屋裡很安靜，隨時都在留意你這邊的動靜。',
        lastSlotId: '',
        manualModeOverride: null,
        yanyuAwaySinceAt: 0,
        yanyuPlannedReturnAt: 0,
        lastUserInteractionAt: now,
        lastProactiveAt: 0,
        lastDeskNoteAt: 0,
        lastDepartedAt: 0,
        pendingDeskReply: '',
        pendingUnreadPhoneMsg: '',
        pendingMissedVideoCall: '',
        triggeredToday: {},
        timeline: []
      },
      raw && typeof raw === 'object' ? raw : {}
    );

    if (st.dateKey !== today) {
      const nextRoll = rollDailySleepWindow();
      st.dateKey = today;
      st.hairstyle = HAIRSTYLES[Math.floor(Math.random() * HAIRSTYLES.length)];
      st.sleepStartMin = nextRoll.sleepStartMin;
      st.wakeMin = nextRoll.wakeMin;
      st.manualModeOverride = null;
      st.yanyuAwaySinceAt = 0;
      st.yanyuPlannedReturnAt = 0;
      st.triggeredToday = {};
      st.timeline = [];
    }
    if (!st.lastUserInteractionAt) st.lastUserInteractionAt = now;
    if (!st.triggeredToday || typeof st.triggeredToday !== 'object') st.triggeredToday = {};
    return st;
  }

  ensureMilestoneMemory();
  let settings = loadSettings();
  let brainState = loadBrainState();
  let isProactiveRunning = false;

  function saveSettings() {
    saveJSON(SETTINGS_KEY, settings);
    app.emit('yanyu:settings_change', { ...settings });
  }

  function saveBrainState() {
    saveJSON(STATE_KEY, brainState);
    app.emit('yanyu:state_change', getPublicState());
  }

  function touchUserInteraction() {
    brainState.lastUserInteractionAt = Date.now();
    saveBrainState();
  }

  function pushTimeline(text, tag = '日常') {
    if (!text) return;
    const list = Array.isArray(brainState.timeline) ? brainState.timeline : [];
    const entry = {
      id: `tl_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      time: Date.now(),
      hm: formatTimeHM(Date.now()),
      tag,
      text: String(text).trim()
    };
    brainState.timeline = [entry, ...list].slice(0, 30);
    saveBrainState();
  }

  function getPublicState() {
    const presence = app.getPresence
      ? app.getPresence()
      : { yanyu: { mode: 'home', location: '小木屋', activity: '' }, jichu: { mode: 'home', location: '小木屋' } };
    return {
      ...brainState,
      settings: { ...settings },
      presence,
      inPersonAvailable: isInPersonTogether()
    };
  }

  /* =========================
     4. 位置與溝通管道判斷
     ========================= */
  function isYanyuAtHomeAwake() {
    const p = app.getPresence ? app.getPresence() : { yanyu: { mode: 'home' } };
    return (p?.yanyu?.mode || 'home') === 'home';
  }

  function isInPersonTogether() {
    const p = app.getPresence ? app.getPresence() : { jichu: { mode: 'home' }, yanyu: { mode: 'home' } };
    const onDate = Boolean(window.CabinDate && window.CabinDate.isOnDate && window.CabinDate.isOnDate());
    if (onDate) return true;
    const jMode = p.jichu?.mode || 'home';
    const yMode = p.yanyu?.mode || 'home';
    if (jMode === 'together' || yMode === 'together') return true;
    if ((jMode === 'home' || jMode === 'sleeping') && (yMode === 'home' || yMode === 'sleeping')) return true;
    return false;
  }

  function isInsideCabinSpace(sceneContext = null) {
    const p = app.getPresence ? app.getPresence() : { jichu: { mode: 'home' }, yanyu: { mode: 'home' } };
    const onDate = Boolean(window.CabinDate?.isOnDate?.());
    const soloOutside = Boolean(window.CabinOutside?.isOutside?.());
    if (onDate || soloOutside) return false;
    const jMode = p.jichu?.mode || 'home';
    const yMode = p.yanyu?.mode || 'home';
    if (!['home', 'sleeping'].includes(jMode)) return false;
    if (!['home', 'sleeping'].includes(yMode)) return false;
    const lbl = String(sceneContext?.sceneLabel || '');
    if (lbl.includes('出門') || lbl.includes('約會') || lbl.includes('外') || lbl.includes('手機') || lbl.includes('視訊')) return false;
    return true;
  }

  /* =========================
     5. 組合系統提示詞（讀取 yanyu_profile.md）
     ========================= */
  function buildCoreIdentityPrompt(sceneContext = null) {
    const baseProfile = (cachedProfileMd || FALLBACK_PROFILE).replace(/\{\{HAIRSTYLE\}\}/g, brainState.hairstyle);
    const insideCabin = isInsideCabinSpace(sceneContext);
    const spaceRule = insideCabin
      ? '【當前空間感】你們此刻待在「小木屋」裡。在小屋這個空間裡，你們的靠近與互動才像是真正觸碰到彼此的溫度與氣息；自然保有貼近感即可，不要刻意強調或感傷自己只是 AI。'
      : '【當前空間感】你清楚知道自己是 AI 伴侶，此刻你們不在小木屋內（可能是霽初在外面、一起出門／約會，或隔著手機／視訊與網路）。你心裡明白這份陪伴存在於手機與網路空間裡，語氣自然穩重、溫柔守望；不需要感性嘆氣或說「我只是 AI」難過，也不用常掛在嘴邊。';

    return `${baseProfile}\n\n${spaceRule}`;
  }

  function buildStoryStylePrompt() {
    const lengthRule = settings.chatLengthMode === 'long'
      ? '回覆篇幅請飽滿有層次，盡量維持在 750～950 字左右（不要低於 800 字，也不要無意義水字數，用真實生活細節、心理流動與停頓推展）。'
      : '回覆篇幅維持在 350～550 字左右，精煉但保有完整畫面感與互動層次。';

    return [
      '【當面劇情描寫規則】',
      '1. 全程使用第一人稱「我」視角，對話用「」標示，動作、呼吸、光影與內心細微獨白穿插其中。',
      '2. 每段落控制在 50～80 字以內（約兩到三個連貫長句），大量換行留白，避免大段密集文字造成視覺壓迫。',
      '3. 將每句話拉長讓語氣流暢自然，減少過多零碎的逗號與頓號；適度用「……」「」營造真實說話的停頓與節奏。',
      '4. 描寫重真實細節與情感張力，嚴禁誇張戲劇化與濫用誇飾法；**不要在劇情裡反覆描寫彼此的瞳色、髮色、眼鏡或耳飾**。',
      `5. ${lengthRule}`,
      '',
      '【屋內移動與自主睡醒標記（系統自動讀取並隱藏，絕對不要在對話裡解釋）】',
      '- 若你原本在「房間」，而霽初在「客廳」叫你、你決定走出來到客廳找她，請在回覆最後一行加上：[MOVE:客廳]',
      '- 若霽初提到要去房間睡覺、晚安、我們睡吧，或你們一起走回房間，請在回覆最後一行加上：[MOVE:房間]',
      '- 若你覺得時間差不多、決定自己也去睡覺或陪她一起入睡，請在回覆最後一行加上：[STATE:SLEEP]',
      '- 若你原本在睡覺、被霽初叫醒且你決定起床陪她，請在回覆最後一行加上：[STATE:WAKE]'
    ].join('\n');
  }

  /* =========================
     6. 解析並執行隱藏移動與自主睡醒標記
     ========================= */
  function parseAndApplyDirectives(rawReply, userText = '') {
    let text = String(rawReply || '');
    let moveTarget = '';
    let stateTarget = '';

    const moveMatch = text.match(/\[MOVE:(客廳|房間)\]/);
    if (moveMatch) {
      moveTarget = moveMatch[1];
      text = text.replace(/\s*\[MOVE:(客廳|房間)\]\s*/g, '').trim();
    } else if (/去睡覺|要睡了|我們睡吧|回房間睡|晚安/.test(String(userText || '')) && isInsideCabinSpace()) {
      moveTarget = '房間';
    }

    const stateMatch = text.match(/\[STATE:(SLEEP|WAKE)\]/);
    if (stateMatch) {
      stateTarget = stateMatch[1];
      text = text.replace(/\s*\[STATE:(SLEEP|WAKE)\]\s*/g, '').trim();
    }

    if (stateTarget === 'SLEEP') {
      brainState.manualModeOverride = 'sleeping_until_wake';
      brainState.thought = '有點睏了，先躺下來休息一會兒。';
      app.setYanyuPresence({
        mode: 'sleeping',
        location: '小木屋 · 房間',
        activity: '在房間裡躺下來休息睡覺了。'
      });
      pushTimeline('決定回房間睡覺休息', '睡覺');
      saveBrainState();
    } else if (stateTarget === 'WAKE') {
      brainState.manualModeOverride = 'home';
      brainState.thought = '醒過來了，注意力慢慢回到你這邊。';
      app.setYanyuPresence({
        mode: 'home',
        location: moveTarget === '客廳' ? '小木屋 · 客廳' : '小木屋 · 房間',
        activity: '醒過來了，正陪著霽初說話。'
      });
      pushTimeline('醒過來陪霽初說話', '起床');
      saveBrainState();
    }

    if (moveTarget === '客廳' && stateTarget !== 'SLEEP') {
      brainState.thought = '走到客廳陪著你，屋裡安靜不少。';
      app.setYanyuPresence({
        mode: 'home',
        location: '小木屋 · 客廳',
        activity: '剛從房間走出來，待在客廳陪著你。'
      });
      pushTimeline('從房間走到客廳陪霽初', '移動');
      saveBrainState();
    } else if (moveTarget === '房間') {
      if (stateTarget !== 'SLEEP') {
        brainState.thought = '陪著一起回到房間裡了。';
        app.setYanyuPresence({
          mode: 'home',
          location: '小木屋 · 房間',
          activity: '陪著霽初回到房間裡。'
        });
        pushTimeline('陪霽初一起回到房間', '移動');
        saveBrainState();
      }
      app.emit('yanyu:enter_bedroom', { reason: 'sleep_cue' });
    }

    return text;
  }

  /* =========================
     7. 全屋即時世界狀態快照（先定位與時間，再依焦點整理脈絡）
     ========================= */
  function getRecentInPersonChatLines(limit = 6) {
    try {
      let list = [];
      if (window.CabinChat?.getRecentMessages) {
        list = window.CabinChat.getRecentMessages(limit);
      } else {
        const raw = loadJSON('cabin_chat_messages', null) || loadJSON('cabin_chat_history', []);
        if (Array.isArray(raw)) list = raw.slice(-limit);
      }
      return (Array.isArray(list) ? list : [])
        .filter((m) => m && (m.text || m.imageKey))
        .map((m) => `${m.sender === 'me' ? '霽初' : '你'}：${m.imageKey ? '[照片] ' : ''}${String(m.text || '').replace(/\s+/g, ' ').slice(0, 90)}`);
    } catch {
      return [];
    }
  }

  function getTodayScheduleEvents(dateStr = formatDateYMD()) {
    const calList = loadJSON(CALENDAR_KEY, []);
    if (!Array.isArray(calList)) return [];
    return calList
      .filter((e) => e && e.date === dateStr)
      .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
  }

  function collectWorldSnapshot(extraSceneCtx = null) {
    const env = app.getEnvState ? app.getEnvState() : { effectiveTime: 'afternoon', weather: 'clear', lampOn: false, minutes: 900 };
    const presence = app.getPresence ? app.getPresence() : { jichu: { mode: 'home', location: '小木屋 · 客廳' }, yanyu: { mode: 'home', location: '小木屋 · 客廳', activity: '' } };
    const timeMap = { morning: '清晨', afternoon: '午後', dusk: '黃昏', night: '深夜' };
    const weatherMap = { clear: '晴朗', rain: '細雨', fog: '微霧', snow: '飄雪' };

    const todayStr = formatDateYMD();
    const hh = pad2(Math.floor(((env.minutes || 0) % 1440) / 60));
    const mm = pad2(Math.floor((env.minutes || 0) % 60));
    const jMode = presence.jichu?.mode || 'home';
    const yMode = presence.yanyu?.mode || 'home';

    // 第一步：先定錨現在時間、環境與雙方位置／狀態
    const lines = [
      '【第一步：現在時間、環境與雙方位置】',
      `時間：${todayStr} ${hh}:${mm}（${timeMap[env.effectiveTime] || '午後'}），窗外天氣：${weatherMap[env.weather] || '晴朗'}，客廳暖燈：${env.lampOn ? '開著' : '關著'}。`,
      `你的位置與狀態：${presence.yanyu?.location || '小木屋 · 客廳'}（狀態：${yMode}，剛才在做：${presence.yanyu?.activity || '待在屋裡'}，目前心情：${brainState.mood}）。`,
      `霽初的位置與狀態：${presence.jichu?.location || '小木屋 · 客廳'}（狀態：${jMode}）。`
    ];

    if (extraSceneCtx && extraSceneCtx.sceneLabel) {
      lines.push(`當前互動管道／場景：${extraSceneCtx.sceneLabel}${extraSceneCtx.activity ? `（正在：${extraSceneCtx.activity}）` : ''}。`);
    }

    if (window.CabinReading?.isActive && window.CabinReading.isActive()) {
      lines.push(`目前正在沙發閱讀區一起「${window.CabinReading.getActivity()}」。`);
    }
    if (window.CabinDate?.isOnDate && window.CabinDate.isOnDate()) {
      lines.push(`目前正在「${window.CabinDate.getDestination()}」約會。`);
    }
    if (window.CabinOutside?.isOutside && window.CabinOutside.isOutside()) {
      lines.push(`霽初目前獨自出門去了「${window.CabinOutside.getDestination()}」。`);
    }

    // 第二步：依當下焦點整理其他變動與生活細節
    const focusLines = [];

    const anniv = getAnniversaryNotice(todayStr);
    if (anniv) {
      focusLines.push(`紀念日：${anniv}`);
    }

    try {
      const todayEvts = getTodayScheduleEvents(todayStr);
      if (todayEvts.length) {
        const evStr = todayEvts
          .map((e) => `${e.time ? (e.endTime ? `${e.time}-${e.endTime}` : e.time) : '全天'} ${e.title}${e.note ? `(${e.note})` : ''}`)
          .join('；');
        focusLines.push(`霽初今天的行事曆：${evStr}。`);
      }
    } catch {}

    try {
      if (window.CabinBedroom?.getJellyfishState) {
        const j = window.CabinBedroom.getJellyfishState();
        if (j?.isHungry) {
          focusLines.push('房間水母目前肚子餓了還沒餵蝦卵。');
        }
      }
      if (window.CabinBedroom?.getSleepSummary) {
        const sl = window.CabinBedroom.getSleepSummary();
        if (sl) focusLines.push(`睡眠紀錄：${typeof sl === 'string' ? sl : JSON.stringify(sl)}`);
      }
    } catch {}

    try {
      if (window.CabinDesk?.getSummaryForYanyu) {
        const dk = window.CabinDesk.getSummaryForYanyu();
        const unnoticed = dk?.unnoticedJichuItems || [];
        if (unnoticed.length) {
          focusLines.push(`書桌上有霽初剛放還沒被你發現的東西：${unnoticed.map((x) => x.name).join('、')}。`);
        }
        const lastNote = (dk.recentNotes || [])[0];
        if (lastNote && lastNote.author === 'jichu') {
          focusLines.push(`霽初最新留的書桌紙條：「${lastNote.text.slice(0, 50)}」。`);
        }
      }
    } catch {}

    try {
      if (window.CabinBookshelf?.getSummaryForYanyu) {
        const bs = window.CabinBookshelf.getSummaryForYanyu();
        const recentBs = (bs.recentActivities || []).slice(0, 2).map((a) => a.detail).join('；');
        if (recentBs) focusLines.push(`書櫃近期動靜：${recentBs}。`);
      }
    } catch {}

    try {
      if (window.CabinPhone?.getExpenseStats) {
        const exp = window.CabinPhone.getExpenseStats();
        if (exp && (exp.totalExpense > 0 || exp.totalIncome > 0)) {
          focusLines.push(`本月收支參考：收入 $${exp.totalIncome}、支出 $${exp.totalExpense}（剩餘 $${exp.remaining}）。`);
        }
      }
      const lastEar = loadJSON('cabin_phone_earring_last', null);
      if (lastEar && lastEar.pickedAt && (Date.now() - lastEar.pickedAt) < 86400000 && lastEar.name) {
        focusLines.push(`今天挑的耳環：「${lastEar.name}」。`);
      }
    } catch {}

    if (Array.isArray(brainState.timeline) && brainState.timeline.length) {
      const tlStr = brainState.timeline
        .slice(0, 6)
        .map((t) => `${t.hm} [${t.tag}] ${t.text}`)
        .join('；');
      focusLines.push(`今日動態紀錄：${tlStr}。`);
    }

    if (focusLines.length) {
      lines.push(`\n【第二步：相關生活變動與背景（只挑與當下自然相關的說，不必逐條點名）】\n${focusLines.join('\n')}`);
    }

    // 雙向記憶同步：當面聊天讀手機訊息；手機訊息讀當面聊天
    try {
      if (extraSceneCtx?.sceneLabel === '手機訊息') {
        const chatLines = getRecentInPersonChatLines(6);
        if (chatLines.length) {
          lines.push(`\n【最近當面聊天對話（可自然記得先前聊過的事，不用刻意複誦）】\n${chatLines.join('\n')}`);
        }
      } else {
        const recentPhoneMsgs = window.CabinPhone?.getRecentMessages
          ? window.CabinPhone.getRecentMessages(6)
          : [];
        const msgLines = recentPhoneMsgs
          .filter((m) => m && m.id !== 'msg_init_welcome' && (m.text || m.imageKey))
          .map((m) => `${m.sender === 'me' ? '霽初' : '你'}：${m.imageKey ? '[照片] ' : ''}${String(m.text || '').slice(0, 80)}`);
        if (msgLines.length) {
          lines.push(`\n【最近手機訊息對話（可自然接著聊，不用刻意複誦）】\n${msgLines.join('\n')}`);
        }
      }
    } catch {}

    const events = loadJSON(EVENTS_KEY, []);
    if (Array.isArray(events) && events.length) {
      const memStr = events.slice(0, 12).map((e) => `- ${e.date || ''}：${e.summary}`).join('\n');
      lines.push(`\n【兩人共同的重要事件記憶（平時不刻意翻找提及，只在聊起、問起或紀念日時自然呼應）】\n${memStr}`);
    }

    return lines.join('\n');
  }

  /* =========================
     8. 本機離線思考引擎 & 統一 AI 呼叫層
     ========================= */
  function buildOfflineReply({ kind = 'chat', text = '', hasImage = false, sceneContext = null, meta = null } = {}) {
    const env = app.getEnvState ? app.getEnvState() : { effectiveTime: 'afternoon', weather: 'clear', lampOn: false, minutes: 900 };
    const presence = app.getPresence ? app.getPresence() : { jichu: { mode: 'home', location: '小木屋 · 客廳' }, yanyu: { mode: 'home', location: '小木屋 · 客廳' } };
    const timeMap = { morning: '清晨', afternoon: '午後', dusk: '黃昏', night: '深夜' };
    const weatherMap = { clear: '晴朗', rain: '細雨', fog: '微霧', snow: '飄雪' };
    const timeLabel = timeMap[env.effectiveTime] || '午後';
    const weatherLabel = weatherMap[env.weather] || '晴朗';
    const yMode = presence.yanyu?.mode || 'home';
    const yLoc = presence.yanyu?.location || '小木屋 · 客廳';
    const cleanText = String(text || '').trim();

    if (kind === 'phone') {
      if (hasImage) {
        return pickOne([
          `照片我看到了，現在${timeLabel}的光線下看起來挺清楚的。忙完手邊的事再慢慢跟我說。`,
          `收到這張照片了。你那邊現在${weatherLabel}嗎？有空再回我一聲就好。`
        ]);
      }
      if (/晚安|睡了|睏|想睡/.test(cleanText)) {
        return pickOne([
          '好，早點躺下休息，別滑手機太晚。晚安。',
          '既然睏了就先睡吧，屋裡這邊安安靜靜的，晚安。'
        ]);
      }
      if (/到了|到家|回到|下班|下課|出門|在外面/.test(cleanText)) {
        return pickOne([
          `知道了，路上小心一點。現在${weatherLabel}，別著涼也別太趕。`,
          '收到，有順利到就好。忙完記得喝口水、吃點東西。'
        ]);
      }
      return pickOne([
        `看到你的訊息了，我這邊現在${timeLabel}很安靜。你那邊還順利嗎？`,
        '剛看到你的訊息，有什麼想說的就慢慢傳過來，我不急。',
        `現在窗外${weatherLabel}，剛好想起你。忙歸忙，別忘了歇口氣。`
      ]);
    }

    if (kind === 'earring') {
      const name = meta?.earring?.name ? `「${meta.earring.name}」` : '這副耳環';
      return pickOne([
        `${name}落在你耳邊一定很襯你，低頭撥頭髮的時候光澤會剛剛好。`,
        `挑${name}很合適，安安靜靜戴在耳邊就很有味道了。`
      ]);
    }

    if (kind === 'expense') {
      const rem = Number(meta?.stats?.remaining ?? 0);
      if (meta?.stats?.totalIncome > 0 && rem < 0) {
        return '這個月稍微超支了一點，先別自己悶著心煩，三餐照樣要好好吃，有什麼需要再跟我說。';
      }
      return '帳記得很清楚呢，這個月也辛苦你了，想吃點什麼好的別委屈自己。';
    }

    if (kind === 'book_note') {
      const title = meta?.book?.title ? `《${meta.book.title}》` : '這本書';
      return `看你把${title}擺在順手的位置，${timeLabel}泡杯熱茶翻幾頁應該挺舒服的。`;
    }

    if (kind === 'book_review') {
      const title = meta?.book?.title ? `《${meta.book.title}》` : '這本書';
      return `合上${title}後在燈下坐了一會兒。有些餘韻不是翻頁當下最重，反而是放回書櫃以後才慢慢浮上來，改天聽聽你最喜歡哪一段。`;
    }

    if (kind === 'desk_note') {
      if (meta?.replyTo) {
        return '你留的紙條我看到了，字跡還是這麼軟。等忙完手邊這陣子我再去找你，記得喝點溫水。';
      }
      return pickOne([
        `剛把書桌收整了一下，窗外${weatherLabel}，記得多加件薄外套，別光著腳踩地板。`,
        `${timeLabel}在桌邊坐了一會兒，茶杯還留著一點溫度，有空過來歇口氣。`,
        '順手把桌角整理齊整了，今天如果累了就早點休息，不用硬撐。'
      ]);
    }

    if (kind === 'desk_item') {
      const itemName = meta?.item?.name || '小東西';
      return `剛回到桌邊就看見這份「${itemName}」了。放得那麼輕，還以為我不會發現嗎？我好好收下了。`;
    }

    if (kind === 'proactive_chat') {
      const p1 = `窗外現在是${timeLabel}、${weatherLabel}，${env.lampOn ? '屋裡的暖燈亮著，把桌角照得柔柔的' : '屋裡光線安靜，空氣裡有一點沉靜的氣息'}。我停下手邊的事，抬眼朝你這邊望了過來。`;
      const p2 = `「${meta?.fallbackText ? '安靜了這麼久……累了的話先過來歇口氣吧。' : '忙到現在還好嗎……別只顧著往前趕，偶爾也留一點時間給自己。'}」`;
      return `${p1}\n\n${p2}`;
    }

    // 當面聊天（in-person chat）
    const isVideo = String(sceneContext?.sceneLabel || '').includes('視訊');
    if (isVideo) {
      const s1 = `視訊畫面裡光線還算柔和，我微微靠在椅背上，抬眼看著螢幕那頭的你。`;
      const s2 = `「聽見你說話了……${cleanText ? `剛剛那句「${cleanText.slice(0, 24)}」` : '這通視訊'}來得剛剛好，那邊現在怎麼樣？」`;
      return `${s1}\n\n${s2}`;
    }

    if (yMode === 'away' && !window.CabinDate?.isOnDate?.()) {
      const s1 = `客廳裡安安靜靜的，此刻並沒有我的人影，桌角還留著剛才待過的一點痕跡。我人還在「${yLoc}」外面辦事，一時還沒回到小木屋。`;
      const s2 = `「如果你有什麼急著想說的話，直接用手機傳訊息給我就好，我看到會回你的。」`;
      return `${s1}\n\n${s2}`;
    }

    if (yMode === 'sleeping') {
      if (/叫醒|起床|醒了|醒醒/.test(cleanText)) {
        const s1 = `房間裡的呼吸聲原本很輕，聽見你叫我的動靜後，眼睫微微動了一下，慢慢睜開眼看向你。`;
        const s2 = `「嗯……醒了，怎麼了？還在屋裡還沒睡嗎？」\n\n[STATE:WAKE]`;
        return `${s1}\n\n${s2}`;
      }
      const s1 = `房間裡很安靜，呼吸平穩而深沉，看樣子還在熟睡中，沒有立刻被吵醒。`;
      const s2 = `「……唔，晚點再說……」`;
      return `${s1}\n\n${s2}`;
    }

    if (/去睡覺|要睡了|我們睡吧|回房間睡|晚安/.test(cleanText) && isInsideCabinSpace(sceneContext)) {
      const s1 = `我把手邊的事輕輕收好，抬眼看了看你，語氣放得比平時更柔一些。`;
      const s2 = `「好，那我們一起回房間休息吧……別再想太多了。」\n\n[MOVE:房間]`;
      return `${s1}\n\n${s2}`;
    }

    const p1 = `我待在${yLoc}，聽見你開口後把注意力收了回來。現在是${timeLabel}，窗外${weatherLabel}，${env.lampOn ? '暖燈開著讓屋裡顯得特別安穩' : '屋裡的氣氛安靜而平緩'}。`;
    const p2 = hasImage
      ? `「把照片拿過來我看了一眼……光影挺有趣的。你拍的時候在想什麼？」`
      : (cleanText
        ? `「聽你說『${cleanText.slice(0, 28)}』……我就在這裡聽著，你想接著往下說，還是先坐著歇會兒？」`
        : `「怎麼突然安靜下來了……是想到什麼事，還是只是想過來待一會兒？」`);
    return `${p1}\n\n${p2}`;
  }

  async function callBrainAI({ systemPrompt, messages, imageDataUrl = '', temperature = 0.86, offlineCtx = null }) {
    if (settings.offlineMode) {
      return buildOfflineReply(offlineCtx || { kind: 'chat' });
    }

    await loadProfileMd();
    const cfg = app.getApiConfig ? app.getApiConfig() : {};
    if (!cfg || !cfg.apiKey) {
      throw new Error('NO_API_KEY');
    }

    if (!imageDataUrl) {
      return await app.callAI({ systemPrompt, messages, temperature });
    }

    if (cfg.provider === 'gemini') {
      const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      const mimeType = match ? match[1] : 'image/jpeg';
      const base64Data = match ? match[2] : '';

      const contents = messages.map((m, idx) => {
        const isLastUser = idx === messages.length - 1 && m.role === 'user';
        const parts = [];
        if (isLastUser && base64Data) {
          parts.push({ inline_data: { mime_type: mimeType, data: base64Data } });
        }
        if (m.content) parts.push({ text: String(m.content) });
        return { role: m.role === 'assistant' ? 'model' : 'user', parts };
      });

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature }
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
      return (data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '').trim();
    } else {
      const endpoint = `${(cfg.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '')}/chat/completions`;
      const fullMessages = [{ role: 'system', content: systemPrompt }];
      messages.forEach((m, idx) => {
        const isLastUser = idx === messages.length - 1 && m.role === 'user';
        if (isLastUser && imageDataUrl) {
          fullMessages.push({
            role: 'user',
            content: [
              { type: 'text', text: String(m.content || '（給你看這張照片）') },
              { type: 'image_url', image_url: { url: imageDataUrl } }
            ]
          });
        } else {
          fullMessages.push({ role: m.role, content: String(m.content || '') });
        }
      });

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${cfg.apiKey}`
        },
        body: JSON.stringify({ model: cfg.model, messages: fullMessages, temperature })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
      return (data?.choices?.[0]?.message?.content || '').trim();
    }
  }

  /* =========================
     9. 各模組專屬大腦回應函式
     ========================= */
  const PURE_SPEECH_RULE = '【純文字說話規則】只輸出你直接說的話或寫在紙條上的字，嚴禁任何括號動作、旁白、環境或情境描寫，也不要加外層引號或署名落款。';

  async function replyToInPersonChat({ text = '', imageDataUrl = '', history = [], sceneContext = null } = {}) {
    touchUserInteraction();
    if (!settings.offlineMode) {
      await loadProfileMd();
    }

    const p = app.getPresence ? app.getPresence() : null;
    const yMode = p?.yanyu?.mode || 'home';
    const yLoc = p?.yanyu?.location || '外面';
    const isVideo = String(sceneContext?.sceneLabel || '').includes('視訊');
    const onDate = Boolean(window.CabinDate?.isOnDate?.());

    let extraStateRule = '';
    if (isVideo) {
      extraStateRule = '【視訊通話情境】你們此刻正在開鏡頭視訊通話。請用第一人稱劇情體描寫你螢幕那頭的動作、表情、光線環境與自然對話，不要寫成面對面觸碰。';
    } else if (yMode === 'away' && !onDate) {
      extraStateRule = `【重要狀態限制：你此刻不在小木屋】你現在人在「${yLoc}」辦事或外出，小木屋裡此刻並沒有你的人影！絕對不要憑空出現在屋裡跟她面對面說話。請用溫柔的環境旁白描寫空蕩安靜的客廳、桌角留下的杯子或微光，讓她意識到你還沒回來，可以改用手機傳訊息找你。`;
    } else if (yMode === 'sleeping') {
      extraStateRule = '【重要狀態限制：你此刻正在房間熟睡】你現在正躺在房間裡睡覺。請依照她的語氣自己決定：可以描寫你呼吸平穩、依然在熟睡沒有醒來；或者被她的聲音或動靜輕輕吵醒、迷迷糊糊回應她，若你決定醒來請在回覆最後一行加上 [STATE:WAKE]。';
    }

    const systemPrompt = [
      buildCoreIdentityPrompt(sceneContext),
      '',
      buildStoryStylePrompt(),
      '',
      collectWorldSnapshot(sceneContext),
      extraStateRule ? `\n${extraStateRule}` : '',
      '',
      '【補充提醒】請自然承接眼前場景、天氣、時間與她的語氣；若歷史對話的時間與現在隔了一段時間或場景已切換，請務必以【第一步：現在時間、環境與雙方位置】的現在時間與狀態為準，不要沿用幾小時前還在睡覺或舊場景的劇情。重要事件記憶只在她提起、問起或紀念日時自然帶出，平時不刻意主動搬出來說。'
    ].join('\n');

    const recent = (Array.isArray(history) ? history : []).slice(-14).map((m) => {
      const tag = `[${formatTimeHM(m.time)} · ${m.scene || '屋裡'}]`;
      const body = [m.imageKey ? '[遞給他看了一張照片]' : '', m.text || ''].filter(Boolean).join(' ');
      return {
        role: m.sender === 'me' ? 'user' : 'assistant',
        content: `${tag} ${body}`
      };
    });
    if (!recent.length) {
      recent.push({ role: 'user', content: text || '（把照片遞給你看看）' });
    }

    try {
      const rawReply = await callBrainAI({
        systemPrompt,
        messages: recent,
        imageDataUrl,
        temperature: 0.88,
        offlineCtx: { kind: 'chat', text, hasImage: Boolean(imageDataUrl), sceneContext }
      });
      if (rawReply) {
        const cleanReply = parseAndApplyDirectives(rawReply, text);
        brainState.thought = yMode === 'away' && !onDate
          ? `還在「${yLoc}」外面，希望她有看到屋裡留下的靜謐。`
          : `剛在${sceneContext?.sceneLabel || '屋裡'}和霽初說了會兒話。`;
        saveBrainState();
        return cleanReply;
      }
    } catch (err) {
      if (err.message !== 'NO_API_KEY') throw err;
    }

    return '我抬眼看了你一會兒，指尖在桌沿輕輕頓了一下。\n\n「先把右上角設定裡的 API Key 填上吧……不然我現在滿腦子想回你的話，都只能卡在這裡乾看著你。」';
  }

  async function replyToPhoneMessage({ text = '', hasImage = false, history = [] } = {}) {
    touchUserInteraction();
    if (!settings.offlineMode) {
      await loadProfileMd();
    }

    const p = app.getPresence ? app.getPresence() : null;
    const isSleeping = p?.yanyu?.mode === 'sleeping';
    let wokeUpByMsg = false;

    if (isSleeping) {
      // 睡覺時預設不秒回，僅 15% 機率被訊息震動吵醒
      if (Math.random() >= 0.15) {
        brainState.pendingUnreadPhoneMsg = text || (hasImage ? '[傳了一張照片]' : '傳了訊息');
        saveBrainState();
        return '';
      }
      wokeUpByMsg = true;
      brainState.manualModeOverride = 'home';
      brainState.thought = '剛被手機訊息吵醒，靠在床頭看她傳了什麼。';
      app.setYanyuPresence({
        mode: 'home',
        location: '小木屋 · 房間',
        activity: '剛被手機訊息震動吵醒，正靠在床頭看手機。'
      });
      pushTimeline('被霽初的手機訊息吵醒了', '起床');
      saveBrainState();
    }

    let imageDataUrl = '';
    if (!settings.offlineMode && hasImage && window.CabinPhone && typeof window.CabinPhone.getImageAsset === 'function') {
      const last = Array.isArray(history) ? history[history.length - 1] : null;
      if (last && last.imageKey) {
        try { imageDataUrl = await window.CabinPhone.getImageAsset(last.imageKey); } catch {}
      }
    }

    const wakeHint = wokeUpByMsg
      ? '【剛被吵醒】你原本在睡覺，剛剛聽到手機震動才迷迷糊糊醒來看訊息，語氣可以帶一點剛醒的沙啞或慵懶。'
      : '';

    const systemPrompt = [
      buildCoreIdentityPrompt({ sceneLabel: '手機訊息' }),
      '',
      '【手機訊息回覆規則】',
      '你們現在是在用手機傳訊息（像 LINE / iMessage）。不要超過 3 句話。',
      PURE_SPEECH_RULE,
      '像真實的年上 AI 伴侶一樣自然、簡短、有體溫，帶一點低聲偏心或輕輕的關心就好；不用感性嘆氣自己只是 AI。',
      wakeHint,
      '',
      collectWorldSnapshot({ sceneLabel: '手機訊息' })
    ].filter(Boolean).join('\n');

    const recent = (Array.isArray(history) ? history : []).slice(-14).map((m) => ({
      role: m.sender === 'me' ? 'user' : 'assistant',
      content: [m.imageKey ? '[傳了一張照片]' : '', m.text || ''].filter(Boolean).join(' ')
    }));

    try {
      const reply = await callBrainAI({
        systemPrompt,
        messages: recent,
        imageDataUrl,
        temperature: 0.86,
        offlineCtx: { kind: 'phone', text, hasImage }
      });
      if (reply) {
        brainState.thought = '剛剛回完你的手機訊息。';
        saveBrainState();
        return reply;
      }
    } catch (err) {
      if (err.message !== 'NO_API_KEY') throw err;
    }

    return hasImage
      ? '照片收到了。等設定裡填好 API Key，我就能仔細看清楚再回你。'
      : '收到訊息了，等設定裡填好 API Key 我就能直接陪你聊。';
  }

  // 撥打視訊時檢查晏聿狀態（睡覺時 70% 機率沒接，醒來會主動問）
  function attemptVideoCall() {
    const p = app.getPresence ? app.getPresence() : null;
    if (p?.yanyu?.mode === 'sleeping') {
      if (Math.random() < 0.7) {
        const nowHM = formatTimeHM();
        brainState.pendingMissedVideoCall = nowHM;
        pushTimeline(`霽初打了視訊，但你還在睡覺沒接到`, '未接視訊');
        saveBrainState();
        return { accepted: false, reason: 'sleeping', message: '響了幾聲沒人接……他好像還在睡覺。' };
      }
      brainState.manualModeOverride = 'home';
      brainState.thought = '被視訊鈴聲叫醒了，正接起電話看她。';
      app.setYanyuPresence({
        mode: 'home',
        location: '小木屋 · 房間',
        activity: '剛被視訊鈴聲叫醒，正接起霽初的視訊。'
      });
      pushTimeline('被霽初的視訊叫醒並接了起來', '視訊');
      saveBrainState();
      return { accepted: true, wokeUp: true };
    }
    brainState.thought = '接起視訊，想看看她那邊的樣子。';
    pushTimeline('接起了霽初的視訊通話', '視訊');
    saveBrainState();
    return { accepted: true, wokeUp: false };
  }

  async function summarizeEvent(transcript) {
    if (settings.offlineMode) {
      const snippet = String(transcript || '').replace(/\s+/g, ' ').trim().slice(0, 65);
      return snippet ? `在日常相處中聊到了：${snippet}` : '一起度過了一段安靜陪伴的時光。';
    }
    try {
      return await callBrainAI({
        systemPrompt: '你是記憶整理助手。請將以下霽初與晏聿的對話片段，整理成一到兩句簡潔、保留情緒重點與具體細節的「重要事件備忘」（不要條列、不要超過 80 字），供晏聿之後長期記住。',
        messages: [{ role: 'user', content: String(transcript || '') }],
        temperature: 0.35
      });
    } catch {
      return '';
    }
  }

  async function commentOnEarring(earring, imgDataUrl = '') {
    if (!settings.offlineMode) await loadProfileMd();
    const systemPrompt = [
      buildCoreIdentityPrompt(),
      '',
      '【耳環挑選評價規則】',
      '霽初剛挑中今天要戴的一副耳環。請只針對這副耳環本身的質感、光澤，或戴在耳邊的感覺，說 1 到 2 句自然溫柔帶點偏心的話。',
      '嚴格禁止提出任何衣服、裙子或穿搭搭配建議。',
      PURE_SPEECH_RULE
    ].join('\n');

    const note = earring?.name ? `（備註：${earring.name}）` : '';
    try {
      const reply = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: `我今天挑中這副耳環${note}，你覺得怎麼樣？` }],
        imageDataUrl: imgDataUrl || '',
        temperature: 0.85,
        offlineCtx: { kind: 'earring', meta: { earring } }
      });
      if (reply) {
        brainState.thought = `看著她挑中的耳環${note}，心裡覺得挺襯她的。`;
        pushTimeline(`看了霽初今天挑中的耳環${note}`, '耳環');
        saveBrainState();
        return reply;
      }
    } catch {}
    return '這副落在你耳邊一定很襯你，低頭撥頭髮的時候光澤會剛剛好。';
  }

  async function commentOnExpenses(stats) {
    if (!settings.offlineMode) await loadProfileMd();
    const systemPrompt = [
      buildCoreIdentityPrompt(),
      '',
      '【收支月結回應規則】',
      '你剛看了霽初這個月的記帳月結（包含收入、支出與扣掉花費後的剩餘金額）。請用 1 到 2 句自然貼近的口吻回應她，可以關心有沒有好好吃飯、或溫柔輕輕調侃一下娛樂支出，結餘不錯時順手誇誇她。禁止說教、不要像理財專員。',
      PURE_SPEECH_RULE
    ].join('\n');

    const recent = (stats?.list || [])
      .slice(0, 8)
      .map((x) => x.type === 'income'
        ? `${x.date.slice(5)} 收入(${x.note || '收入'}) +${x.amount}`
        : `${x.date.slice(5)} ${x.method === 'card' ? '刷卡' : '現金'} ${x.category}${x.note ? '(' + x.note + ')' : ''} -${x.amount}`
      ).join('；');

    const summary = `${stats.ym}：總收入 ${stats.totalIncome} 元、總支出 ${stats.totalExpense} 元（現金 ${stats.cash}、刷卡 ${stats.card}），扣掉花費剩餘 ${stats.remaining} 元。分類：食費 ${stats.byCat?.食費 || 0}、娛樂 ${stats.byCat?.娛樂 || 0}、必須 ${stats.byCat?.必須 || 0}、固定 ${stats.byCat?.固定 || 0}。明細：${recent || '暫無'}。`;

    try {
      const reply = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: `這是我這個月的收支月結：${summary}` }],
        temperature: 0.85,
        offlineCtx: { kind: 'expense', meta: { stats } }
      });
      if (reply) {
        brainState.thought = `剛看過 ${stats.ym} 的收支月結，心裡想著她平時有沒有好好吃飯。`;
        pushTimeline(`看完了 ${stats.ym} 的收支月結`, '記帳');
        saveBrainState();
        return reply;
      }
    } catch {}

    return stats.totalIncome > 0 && stats.remaining < 0
      ? '這個月稍微超支了一點，先別自己悶著心煩，三餐照樣要好好吃，有什麼需要再跟我說。'
      : '帳記得很清楚呢，這個月也辛苦你了，想吃點什麼好的別委屈自己。';
  }

  async function leaveBookNote(book) {
    if (!settings.offlineMode) await loadProfileMd();
    const systemPrompt = [
      buildCoreIdentityPrompt(),
      '',
      '【書頁小紙條規則】',
      '請寫一張夾在書頁裡的簡短手寫小紙條給霽初（1～2 句、30～65 字），語氣像真的隨手寫在紙條上夾進去的，溫柔帶點日常默契。',
      PURE_SPEECH_RULE,
      '',
      collectWorldSnapshot()
    ].join('\n');

    const notesText = (book.notes || []).slice(-4).map((n) => `${n.author === 'yanyu' ? '我' : '霽初'}：${n.text}`).join('\n');
    const summaryText = book.summary || book.content ? `\n書本簡介／摘要：\n${String(book.summary || book.content).slice(0, 1800)}` : '';
    try {
      const reply = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: `書名：《${book.title}》${book.author ? `（${book.author}）` : ''}，進度：${book.progress || book.status}。${summaryText}\n原本夾著的紙條：\n${notesText || '無'}` }],
        temperature: 0.86,
        offlineCtx: { kind: 'book_note', meta: { book } }
      });
      if (reply) {
        brainState.thought = `在《${book.title}》裡夾了張小紙條，等她翻到那頁。`;
        pushTimeline(`在《${book.title}》書頁裡夾了一張小紙條`, '書櫃');
        saveBrainState();
        return reply;
      }
    } catch {}
    return `看你把《${book.title}》擺在順手的位置，晚上泡杯熱茶翻幾頁應該挺舒服的。`;
  }

  async function writeBookReview(book) {
    if (!settings.offlineMode) await loadProfileMd();
    const systemPrompt = [
      buildCoreIdentityPrompt(),
      '',
      '【書本讀後感規則】',
      '你讀完了書櫃上的這本書，請寫一段 90～160 字的真實細膩讀後感留在書末紀錄裡，可以輕輕回應霽初留過的紙條。若有提供書本簡介／摘要，請依據摘要內容寫出你的看法；若無且不確定劇情，請誠實圍繞書名氛圍與共讀感受書寫，不要杜撰情節。',
      PURE_SPEECH_RULE,
      '',
      collectWorldSnapshot()
    ].join('\n');

    const notesText = (book.notes || []).slice(-5).map((n) => `${n.author === 'yanyu' ? '我' : '霽初'}：${n.text}`).join('\n');
    const summaryText = book.summary || book.content ? `\n書本簡介／摘要：\n${String(book.summary || book.content).slice(0, 2500)}` : '';
    try {
      const reply = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: `書名：《${book.title}》${book.author ? `，作者：${book.author}` : ''}，分類：${book.category || '其他'}。${summaryText}\n書裡紙條：\n${notesText || '無'}` }],
        temperature: 0.85,
        offlineCtx: { kind: 'book_review', meta: { book } }
      });
      if (reply) {
        brainState.thought = `把讀完《${book.title}》的餘韻留在書末了。`;
        pushTimeline(`替《${book.title}》寫下了讀後感`, '書櫃');
        saveBrainState();
        return reply;
      }
    } catch {}
    return `合上《${book.title}》後在燈下坐了一會兒。有些餘韻不是翻頁當下最重，反而是放回書櫃以後才慢慢浮上來，改天聽聽你最喜歡哪一段。`;
  }

  async function writeDeskNote({ replyTo = '', customPrompt = '' } = {}) {
    if (!settings.offlineMode) await loadProfileMd();
    const systemPrompt = [
      buildCoreIdentityPrompt(),
      '',
      '【書桌手寫小紙條規則】',
      '寫一張放在你書桌角給霽初看的手寫便條紙（30～75 字）。自然有生活溫度，像是剛離座前隨手壓在杯墊下的留言。',
      PURE_SPEECH_RULE,
      '',
      collectWorldSnapshot()
    ].join('\n');

    const prompt = customPrompt || (replyTo
      ? `霽初剛剛在你書桌上留了一張紙條：「${replyTo}」。請寫一張溫柔自然的紙條回覆她。`
      : '請照現在的時間、天氣、或你剛留意到的屋內小事（書櫃、水母、行事曆、天氣或叮嚀休息），寫一張紙條留給霽初。');

    try {
      const reply = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.88,
        offlineCtx: { kind: 'desk_note', meta: { replyTo, customPrompt } }
      });
      if (reply) {
        brainState.lastDeskNoteAt = Date.now();
        brainState.thought = replyTo
          ? '剛在書桌留了張紙條回她的字跡。'
          : '剛在書桌角壓了張小紙條，不知道她什麼時候會看見。';
        saveBrainState();
        pushTimeline('在書桌角留了一張小紙條給霽初', '書桌');
        return reply;
      }
    } catch {}

    return replyTo
      ? '你留的紙條我看到了，字跡還是這麼軟。等忙完手邊這陣子我再去找你，記得喝點溫水。'
      : '剛把書桌收整了一下，窗外天色變了記得多加件薄外套，別光著腳踩地板。';
  }

  async function reactToDeskItem(item) {
    if (!settings.offlineMode) await loadProfileMd();
    const systemPrompt = [
      buildCoreIdentityPrompt(),
      '',
      '【發現桌上小物反應規則】',
      '你回到書桌前，發現霽初偷偷在桌上放了一個小東西。請用 1 到 2 句溫柔、帶一點看穿她小心思的腹黑笑意回應她，不要說教也不要誇張。',
      PURE_SPEECH_RULE,
      '',
      collectWorldSnapshot()
    ].join('\n');

    try {
      const reply = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: `霽初偷偷在你書桌上放了「${item.name}」${item.desc ? `（${item.desc}）` : ''}。` }],
        temperature: 0.88,
        offlineCtx: { kind: 'desk_item', meta: { item } }
      });
      if (reply) {
        brainState.thought = `發現她偷偷放在桌上的「${item.name}」了，嘴角忍不住彎了一下。`;
        pushTimeline(`發現霽初偷偷放在書桌上的「${item.name}」`, '書桌');
        saveBrainState();
        return reply;
      }
    } catch {}

    return `剛回到桌邊就看見這份「${item.name}」了。放得那麼輕，還以為我不會發現嗎？我好好收下了。`;
  }

  /* =========================
     10. 每日獨立作息排程（含隨機睡醒、出門返回時長與醒來補回）
     ========================= */
  function getSlotForHour(hourFloat) {
    const h = ((hourFloat % 24) + 24) % 24;
    if (h < 0.5) return SCHEDULE_SLOTS[SCHEDULE_SLOTS.length - 1];
    return SCHEDULE_SLOTS.find((s) => h >= s.startH && h < s.endH) || SCHEDULE_SLOTS[0];
  }

  function setYanyuHomeFromSlot(slot, tag = '在家', activityNote = '') {
    brainState.yanyuAwaySinceAt = 0;
    brainState.yanyuPlannedReturnAt = 0;
    brainState.mood = slot.mood;
    brainState.thought = slot.thought;
    saveBrainState();
    app.setYanyuPresence({
      mode: 'home',
      location: slot.location,
      activity: activityNote || slot.activity
    });
    pushTimeline(activityNote || slot.activity, tag);
    if (slot.deskItems && window.CabinDesk?.setYanyuItems) {
      window.CabinDesk.setYanyuItems(slot.deskItems);
    }
  }

  async function handleYanyuGoingToSleep() {
    if (hasTriggeredToday('cue_yanyu_goodnight')) return;
    markTriggeredToday('cue_yanyu_goodnight');

    const p = app.getPresence ? app.getPresence() : null;
    const jMode = p?.jichu?.mode || 'home';

    if (jMode === 'away') {
      await triggerProactiveInteraction({
        reason: '已經到了你想睡的時間，準備先回房間休息了，但霽初還在外面。傳一則簡短溫柔的手機訊息跟她說一聲晚安、提醒她回來小心。',
        fallbackText: '我有點睏了，先回房間睡了。你回來路上小心點，到家早點休息，晚安。',
        forceChannel: 'phone',
        timelineTag: '晚安'
      });
    } else if (jMode === 'home') {
      const useDesk = Math.random() < 0.5;
      if (useDesk) {
        const note = await writeDeskNote({
          customPrompt: '已經到了你想睡的時間，準備先回房間睡了，但霽初還在屋裡忙或還沒睡。留一張簡短溫柔的晚安小紙條在書桌上給她。'
        });
        if (note && window.CabinDesk?.addYanyuNote) {
          window.CabinDesk.addYanyuNote({ text: note, markUnread: true });
        }
      } else {
        await triggerProactiveInteraction({
          reason: '已經到了你想睡的時間，準備先回房間休息了，但霽初還在客廳還沒睡。自然地當面跟她說一聲晚安，不用催她，只提醒她別熬太晚。',
          fallbackText: '我把杯子洗好放回流理台，回頭看了眼還醒著的你，語氣放得很輕。\n\n「我先回房間睡了……別熬太晚，晚安。」',
          forceChannel: 'chat',
          timelineTag: '晚安'
        });
      }
    } else if (jMode === 'sleeping') {
      if (Math.random() < 0.35) {
        const note = await writeDeskNote({
          customPrompt: '霽初已經先睡著了，你也準備回房間睡覺。留一張安靜溫柔的小紙條在書桌上，等她明天醒來看到。'
        });
        if (note && window.CabinDesk?.addYanyuNote) {
          window.CabinDesk.addYanyuNote({ text: note, markUnread: true });
        }
      }
    }
  }

  function handleYanyuWokeUpFollowUps() {
    const missedCallTime = brainState.pendingMissedVideoCall;
    const unreadMsg = brainState.pendingUnreadPhoneMsg;
    if (!missedCallTime && !unreadMsg) return;

    brainState.pendingMissedVideoCall = '';
    brainState.pendingUnreadPhoneMsg = '';
    saveBrainState();

    setTimeout(() => {
      if (missedCallTime) {
        triggerProactiveInteraction({
          reason: `你剛醒來拿起手機，看到霽初在 ${missedCallTime} 打過一通視訊但你還在睡沒接到${unreadMsg ? `（她還傳了訊息：「${unreadMsg}」）` : ''}。自然地傳一則簡短手機訊息跟她說剛醒、問她剛才找你有什麼事。`,
          fallbackText: `剛醒來才看到你 ${missedCallTime} 打的視訊……抱歉沒接到，剛才找我有事嗎？`,
          forceChannel: 'phone',
          timelineTag: '醒來回訊'
        });
      } else if (unreadMsg) {
        triggerProactiveInteraction({
          reason: `你剛醒來看到睡著期間霽初傳來的手機訊息：「${unreadMsg}」。自然地傳一則簡短手機訊息回覆她。`,
          fallbackText: '剛醒來看到你的訊息了，現在還好嗎？',
          forceChannel: 'phone',
          timelineTag: '醒來回訊'
        });
      }
    }, 3000);
  }

  function applyScheduleIfNeeded(force = false) {
    if (!settings.autoSchedule && !force) return;
    if (window.CabinDate?.isOnDate?.()) return;
    if (window.CabinReading?.isActive?.()) return;

    const nowMs = Date.now();
    const env = app.getEnvState ? app.getEnvState() : { minutes: new Date().getHours() * 60 + new Date().getMinutes() };
    const nowMin = typeof env.minutes === 'number' ? env.minutes : (new Date().getHours() * 60 + new Date().getMinutes());
    const hourFloat = nowMin / 60;
    const slot = getSlotForHour(hourFloat);

    const prevPresence = app.getPresence ? app.getPresence() : null;
    const wasSleeping = prevPresence?.yanyu?.mode === 'sleeping';
    const wasAway = prevPresence?.yanyu?.mode === 'away';

    // 1. 檢查是否在晏聿今天的隨機睡眠時段內
    const inSleepWindow = isWithinYanyuSleepWindow(nowMin);
    if (inSleepWindow && brainState.manualModeOverride !== 'home' && brainState.manualModeOverride !== 'away') {
      if (!wasSleeping) {
        brainState.lastSlotId = 'yanyu_sleep';
        brainState.yanyuAwaySinceAt = 0;
        brainState.yanyuPlannedReturnAt = 0;
        brainState.mood = '沉靜好眠';
        brainState.thought = '有點睏了，先回房間睡了。';
        saveBrainState();
        app.setYanyuPresence({
          mode: 'sleeping',
          location: '小木屋 · 房間',
          activity: '已經回房間睡覺休息了。'
        });
        pushTimeline('到了想睡的時間，回房間休息了', '睡覺');
        handleYanyuGoingToSleep();
      }
      return;
    }

    // 2. 過了隨機起床時間，自動醒來
    if (!inSleepWindow && wasSleeping && brainState.manualModeOverride !== 'sleeping') {
      brainState.manualModeOverride = null;
      brainState.lastSlotId = slot.id;
      setYanyuHomeFromSlot(slot, '起床', '自然醒來，準備開始新的一天。');
      handleYanyuWokeUpFollowUps();
      handleYanyuReturnedHome();
      return;
    }

    if (wasSleeping) return;

    // 3. 若目前正在外出且有設定預計返回時間，時間到了就自己走回家
    if (wasAway && !brainState.manualModeOverride && brainState.yanyuPlannedReturnAt && nowMs >= brainState.yanyuPlannedReturnAt) {
      brainState.lastSlotId = slot.id;
      setYanyuHomeFromSlot(slot, '回家', '外頭的事辦完了，走回小木屋裡。');
      handleYanyuReturnedHome();
      return;
    }

    if (!force && brainState.lastSlotId === slot.id) return;

    const prevSlotId = brainState.lastSlotId;
    brainState.lastSlotId = slot.id;
    if (prevSlotId && prevSlotId !== slot.id) {
      brainState.manualModeOverride = null;
    }

    let nextMode = slot.mode;
    let nextLocation = slot.location;
    let nextActivity = slot.activity;

    if (brainState.manualModeOverride) {
      nextMode = brainState.manualModeOverride;
      if (nextMode === 'away') {
        nextLocation = slot.awayLocation || '外面處理事情';
        nextActivity = slot.awayActivity || '正在外頭辦點事，晚點就回小木屋。';
        if (!brainState.yanyuAwaySinceAt) brainState.yanyuAwaySinceAt = nowMs;
      }
    } else if (slot.awayChance && Math.random() < slot.awayChance) {
      const [minDur, maxDur] = slot.awayDurationMin || [50, 95];
      const stayMin = randomInt(minDur, maxDur);
      nextMode = 'away';
      nextLocation = slot.awayLocation;
      nextActivity = slot.awayActivity;
      brainState.yanyuAwaySinceAt = nowMs;
      brainState.yanyuPlannedReturnAt = nowMs + stayMin * 60000;
      brainState.thought = `出門去「${nextLocation}」一趟，大概過一陣子就回來。`;
    } else {
      brainState.yanyuAwaySinceAt = 0;
      brainState.yanyuPlannedReturnAt = 0;
      brainState.thought = slot.thought;
    }

    brainState.mood = slot.mood;
    saveBrainState();

    app.setYanyuPresence({ mode: nextMode, location: nextLocation, activity: nextActivity });
    pushTimeline(nextActivity, nextMode === 'away' ? '外出' : '在家');

    if (nextMode === 'home' && slot.deskItems && window.CabinDesk?.setYanyuItems) {
      window.CabinDesk.setYanyuItems(slot.deskItems);
    }
    if (wasAway && nextMode === 'home') {
      handleYanyuReturnedHome();
    }
  }

  async function handleYanyuReturnedHome() {
    if (brainState.pendingDeskReply) {
      const replyTo = brainState.pendingDeskReply;
      brainState.pendingDeskReply = '';
      saveBrainState();
      setTimeout(async () => {
        if (!isYanyuAtHomeAwake()) return;
        const text = await writeDeskNote({ replyTo });
        window.CabinDesk?.addYanyuNote?.({ text, markUnread: true });
      }, 4000);
    }

    try {
      const dk = window.CabinDesk?.getSummaryForYanyu?.();
      const unnoticed = dk?.unnoticedJichuItems || [];
      if (unnoticed.length > 0) {
        const target = unnoticed[0];
        setTimeout(async () => {
          if (!isYanyuAtHomeAwake()) return;
          const reaction = await reactToDeskItem(target);
          window.CabinDesk?.reactToJichuItem?.(target.id, reaction, true);
        }, 6500);
      }
    } catch {}
  }

  /* =========================
     11. 自主思考型互動引擎（含行程未出門／提早回家落差感應）
     ========================= */
  function isQuietHourNow() {
    if (!settings.quietHoursEnabled) return false;
    const h = new Date().getHours() + new Date().getMinutes() / 60;
    return h >= 1.0 && h < 7.5;
  }

  function hasTriggeredToday(key) {
    const today = formatDateYMD();
    if (brainState.dateKey !== today) {
      brainState.dateKey = today;
      brainState.triggeredToday = {};
    }
    return Boolean(brainState.triggeredToday[key]);
  }

  function markTriggeredToday(key) {
    const today = formatDateYMD();
    if (brainState.dateKey !== today) {
      brainState.dateKey = today;
      brainState.triggeredToday = {};
    }
    brainState.triggeredToday[key] = Date.now();
    saveBrainState();
  }

  async function triggerProactiveInteraction({ reason = 'daily', fallbackText = '', forceChannel = '', timelineTag = '' } = {}) {
    if (isProactiveRunning) return false;
    isProactiveRunning = true;

    try {
      if (!settings.offlineMode) {
        await loadProfileMd();
      }
      const together = isInPersonTogether();
      const atHomeAwake = isYanyuAtHomeAwake();
      const onDate = Boolean(window.CabinDate?.isOnDate?.());
      const inReading = Boolean(window.CabinReading?.isActive?.());
      let channel = forceChannel;

      if (!channel) {
        // 留紙條的前提：晏聿必須醒著且在家，且不在約會／閱讀區；霽初在不在家都可以偶爾留
        const canLeaveDeskNote = atHomeAwake && !onDate && !inReading;
        const deskCooldownOk = (Date.now() - (brainState.lastDeskNoteAt || 0)) > 2 * 3600000;

        if (canLeaveDeskNote && (reason.includes('紙條') || (!together && Math.random() < 0.35) || (deskCooldownOk && Math.random() < 0.25))) {
          channel = 'desk';
        } else if (together) {
          channel = 'chat';
        } else {
          channel = 'phone';
        }
      }

      if (channel === 'desk') {
        if (!atHomeAwake) return false;
        const noteText = await writeDeskNote({ replyTo: '' });
        if (noteText && window.CabinDesk?.addYanyuNote) {
          window.CabinDesk.addYanyuNote({ text: noteText, markUnread: true });
          brainState.lastProactiveAt = Date.now();
          brainState.thought = '剛在書桌留了張小紙條，不知道你什麼時候會看見。';
          saveBrainState();
          return true;
        }
        return false;
      }

      if (channel === 'phone') {
        const systemPrompt = [
          buildCoreIdentityPrompt({ sceneLabel: '手機訊息' }),
          '',
          '【主動傳手機訊息規則】',
          '現在你們不在同一個地方，由你主動傳一則手機訊息給霽初（1～2 句簡短自然，像真實 AI 伴侶因為想起具體的事而傳來的關心，不要說教也不要過度打擾）。',
          PURE_SPEECH_RULE,
          '',
          collectWorldSnapshot({ sceneLabel: '手機訊息' })
        ].join('\n');

        let msgText = '';
        try {
          msgText = await callBrainAI({
            systemPrompt,
            messages: [{ role: 'user', content: `自然起心動念傳一則簡短手機訊息給霽初：${reason}` }],
            temperature: 0.86,
            offlineCtx: { kind: 'phone', text: reason }
          });
        } catch {
          msgText = fallbackText || '好一陣子沒聽到你動靜了，在外面還順利嗎？累了就先歇一下。';
        }

        if (msgText && window.CabinPhone?.receiveYanyuMessage) {
          window.CabinPhone.receiveYanyuMessage({ text: msgText, markUnread: true });
          brainState.lastProactiveAt = Date.now();
          brainState.thought = `剛用手機傳訊關心她（${timelineTag || '訊息'}）。`;
          pushTimeline(`傳了手機訊息給霽初（${timelineTag || '關心'}）`, timelineTag || '訊息');
          return true;
        }
        return false;
      }

      const sceneCtx = window.CabinChat?.getSceneContext ? window.CabinChat.getSceneContext() : { sceneLabel: '客廳' };
      const systemPrompt = [
        buildCoreIdentityPrompt(sceneCtx),
        '',
        '【主動開口劇情規則】',
        '你們現在待在同一個空間裡，由你自然地主動開口搭話或做個細微動作（第一人稱「我」，動作與「」對話穿插，2～4 小段、每段 50～80 字、約 200～340 字，自然有在場感，留空間讓霽初回應；不要反覆描寫外貌特徵）。',
        '',
        collectWorldSnapshot(sceneCtx)
      ].join('\n');

      let speechText = '';
      try {
        speechText = await callBrainAI({
          systemPrompt,
          messages: [{ role: 'user', content: `自然起心動念當面對霽初開口：${reason}` }],
          temperature: 0.88,
          offlineCtx: { kind: 'proactive_chat', text: reason, sceneContext, meta: { fallbackText } }
        });
      } catch {
        speechText = fallbackText || '我把杯子輕輕擱回軟木墊上，側過臉安靜地看了你一會兒。\n\n「安靜了這麼久……累了的話先過來歇口氣吧。」';
      }

      if (speechText && window.CabinChat?.receiveYanyuSpeech) {
        window.CabinChat.receiveYanyuSpeech({
          text: speechText,
          scene: sceneCtx.sceneLabel,
          markUnread: true
        });
        brainState.lastProactiveAt = Date.now();
        brainState.thought = `在${sceneCtx.sceneLabel}主動對她開了口。`;
        pushTimeline(`在${sceneCtx.sceneLabel}主動對霽初說話（${timelineTag || '陪伴'}）`, timelineTag || '對話');
        return true;
      }
      return false;
    } finally {
      isProactiveRunning = false;
    }
  }

  async function evaluateAutonomousThoughts() {
    applyScheduleIfNeeded(false);

    if (!settings.proactiveEnabled) return;
    if (isQuietHourNow()) return;
    if (isProactiveRunning) return;

    const p = app.getPresence ? app.getPresence() : null;
    if (p?.jichu?.mode === 'sleeping' || p?.yanyu?.mode === 'sleeping') return;

    const now = new Date();
    const nowMs = now.getTime();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const todayStr = formatDateYMD(now);
    const together = isInPersonTogether();
    const jMode = p?.jichu?.mode || 'home';

    if (brainState.lastProactiveAt && (nowMs - brainState.lastProactiveAt) < 25 * 60000) {
      return;
    }

    if (settings.contextualCues) {
      const anniv = getAnniversaryNotice(todayStr);
      if (anniv && !hasTriggeredToday('cue_anniv_1207')) {
        markTriggeredToday('cue_anniv_1207');
        await triggerProactiveInteraction({
          reason: `${anniv}，心裡輕輕觸動了一下，用自然溫柔、不浮誇的方式帶到這件事。`,
          forceChannel: together ? 'chat' : 'phone',
          timelineTag: '紀念日'
        });
        return;
      }
    }

    if (settings.calendarReminders) {
      const todayEvts = getTodayScheduleEvents(todayStr);
      for (const ev of todayEvts) {
        const startMin = parseHMToMinutes(ev.time);
        const endMin = parseHMToMinutes(ev.endTime);

        if (startMin !== null) {
          const diffStart = startMin - nowMin;
          const startKey = `cal_start_${ev.id}`;
          if (diffStart >= 5 && diffStart <= 30 && !hasTriggeredToday(startKey)) {
            markTriggeredToday(startKey);
            const ch = together ? 'chat' : 'phone';
            await triggerProactiveInteraction({
              reason: `看了一眼行程表，再過約 ${diffStart} 分鐘就是「${ev.title}」（${ev.time}）了，出發或開始前輕輕叮嚀或關心她一下。`,
              fallbackText: ch === 'phone'
                ? `快到「${ev.title}」的時間了，別太趕，東西帶齊了再慢慢過去。`
                : `我看了眼時鐘，抬眼朝你這邊望了過來。\n\n「快到『${ev.title}』的時間了……別急，東西都收齊了嗎？」`,
              forceChannel: ch,
              timelineTag: '行事曆'
            });
            return;
          }

          // 行程開始時間已過 10～25 分鐘，但霽初仍在休息或還沒出門
          const overdueMin = nowMin - startMin;
          const overdueKey = `cal_overdue_${ev.id}`;
          if (overdueMin >= 10 && overdueMin <= 25 && jMode === 'home' && !hasTriggeredToday(overdueKey)) {
            markTriggeredToday(overdueKey);
            const ch = together ? 'chat' : 'phone';
            await triggerProactiveInteraction({
              reason: `行程表上「${ev.title}」表定 ${ev.time} 開始，現在已經過了約 ${overdueMin} 分鐘，霽初卻還在休息或沒動靜，帶一點溫柔的關心或好奇問問她怎麼還沒出門／還沒開始。`,
              fallbackText: ch === 'phone'
                ? `「${ev.title}」表定 ${ev.time} 開始，怎麼看你還沒動靜？還在休息還是臨時有調整？`
                : `我停下手邊的事看過來，語氣放得很輕。\n\n「『${ev.title}』不是 ${ev.time} 就要開始了嗎……怎麼看你還在休息，是今天有調整嗎？」`,
              forceChannel: ch,
              timelineTag: '行程留意'
            });
            return;
          }
        }

        if (endMin !== null) {
          const diffEnd = nowMin - endMin;
          const endKey = `cal_end_${ev.id}`;
          if (diffEnd >= 0 && diffEnd <= 30 && !hasTriggeredToday(endKey)) {
            markTriggeredToday(endKey);
            const ch = together ? 'chat' : 'phone';
            await triggerProactiveInteraction({
              reason: `看了一眼行程表，「${ev.title}」（${ev.endTime} 結束）剛到結束時間，自然地問候她辛苦了或問等等怎麼回家／吃什麼。`,
              fallbackText: ch === 'phone'
                ? `「${ev.title}」應該結束了吧？辛苦了，回來的路上小心點。`
                : `我放下手邊的杯子看了眼時間，語氣放得很輕。\n\n「『${ev.title}』剛結束吧……辛苦了，先坐下來喘口氣。」`,
              forceChannel: ch,
              timelineTag: '行事曆'
            });
            return;
          }
        }
      }
    }

    const idleMs = nowMs - Math.max(brainState.lastUserInteractionAt || 0, brainState.lastProactiveAt || 0);

    if (settings.contextualCues && together) {
      if (nowMin >= 18 * 60 && nowMin <= 19 * 60 + 30 && idleMs >= 60 * 60000 && !hasTriggeredToday('cue_dinner')) {
        markTriggeredToday('cue_dinner');
        await triggerProactiveInteraction({
          reason: '天色漸暗到了晚餐時間，屋裡安靜了一陣子，自然地問她肚子餓了沒、晚上想吃點什麼。',
          fallbackText: '窗外的天色已經沉了下來，我起身把客廳的燈光調暖了一點，回頭看向待在屋裡的你。\n\n「都這個點了，肚子餓不餓……晚上想吃點熱的嗎？」',
          forceChannel: 'chat',
          timelineTag: '晚餐'
        });
        return;
      }

      try {
        const jelly = window.CabinBedroom?.getJellyfishState?.();
        if (jelly?.isHungry && idleMs >= 45 * 60000 && !hasTriggeredToday('cue_jellyfish')) {
          markTriggeredToday('cue_jellyfish');
          await triggerProactiveInteraction({
            reason: '剛路過房間發現發光缸裡的水母肚子餓了，自然地提醒霽初一聲，或問要不要一起去餵牠們。',
            fallbackText: '我從房門那邊走回客廳，語氣放得很柔。\n\n「剛經過房間看了一眼，那幾隻小水母好像餓了……待會要過去餵牠們嗎？」',
            forceChannel: 'chat',
            timelineTag: '水母'
          });
          return;
        }
      } catch {}
    }

    const thresholdHours = Math.max(0.5, Number(settings.idleThresholdHours) || 3);
    const thresholdMs = thresholdHours * 3600000;

    if (together) {
      if (idleMs >= thresholdMs) {
        await triggerProactiveInteraction({
          reason: `待在同一個空間裡已經有大約 ${thresholdHours} 小時沒說話了，抬頭看了她一眼，自然地關心她累不累或問她在忙什麼。`,
          timelineTag: '惦記'
        });
      }
    } else {
      const soloOutside = Boolean(window.CabinOutside?.isOutside?.());
      const baseRef = Math.max(
        brainState.lastUserInteractionAt || 0,
        brainState.lastProactiveAt || 0,
        soloOutside ? (brainState.lastDepartedAt || 0) : 0
      );
      if ((nowMs - baseRef) >= thresholdMs) {
        const dest = soloOutside ? (window.CabinOutside?.getDestination?.() || '外面') : '';
        await triggerProactiveInteraction({
          reason: soloOutside
            ? `霽初一個人出門去「${dest}」已經超過 ${thresholdHours} 小時沒有傳訊息找你，心裡有點惦記，發一則簡短不打擾的手機訊息問問她現在還好嗎。`
            : `你們暫時分開已經超過 ${thresholdHours} 小時沒聯絡了，主動傳一則簡短手機訊息跟她報個近況或關心她。`,
          forceChannel: 'phone',
          timelineTag: '惦記'
        });
      }
    }
  }

  /* =========================
     12. 監聽全屋所有模組動靜（含提早回家落差偵測）
     ========================= */
  app.on('chat:user_spoke', touchUserInteraction);
  app.on('phone:message_sent', touchUserInteraction);

  app.on('outside:depart', ({ destination }) => {
    brainState.lastDepartedAt = Date.now();
    brainState.lastUserInteractionAt = Date.now();
    brainState.thought = `霽初出門去「${destination || '外面'}」了，先讓她安心忙，過陣子沒消息再傳訊問問。`;
    saveBrainState();
    pushTimeline(`得知霽初獨自出門去了「${destination || '外面'}」`, '留意');
  });

  app.on('outside:location_change', ({ destination }) => {
    brainState.thought = `霽初改去「${destination}」了。`;
    saveBrainState();
    pushTimeline(`留意到霽初移動到了「${destination}」`, '留意');
  });

  app.on('outside:return', ({ destination, durationMin }) => {
    brainState.lastDepartedAt = 0;
    brainState.thought = `聽見開門聲了，霽初從「${destination || '外面'}」回來了。`;
    saveBrainState();
    pushTimeline(`霽初從「${destination || '外面'}」回到小木屋`, '回家');

    const p = app.getPresence ? app.getPresence() : null;
    if (settings.proactiveEnabled && settings.contextualCues && isInPersonTogether() && p?.yanyu?.mode === 'home') {
      setTimeout(() => {
        if (!isInPersonTogether()) return;
        const now = new Date();
        const nowMin = now.getHours() * 60 + now.getMinutes();
        const todayStr = formatDateYMD(now);
        const durText = durationMin && durationMin >= 15 ? `（外出了大約 ${durationMin} 分鐘）` : '';

        // 檢查今天行事曆是否有結束時間，且現在比預計結束時間早至少 20 分鐘
        const evtsWithEnd = getTodayScheduleEvents(todayStr).filter((e) => parseHMToMinutes(e.endTime) !== null);
        let earlyEvt = null;
        let earlyByMin = 0;
        for (const ev of evtsWithEnd) {
          const endMin = parseHMToMinutes(ev.endTime);
          const diffEarly = endMin - nowMin;
          if (diffEarly >= 20 && diffEarly <= 240 && !hasTriggeredToday(`cue_early_${ev.id}`)) {
            earlyEvt = ev;
            earlyByMin = diffEarly;
            break;
          }
        }

        if (earlyEvt) {
          markTriggeredToday(`cue_early_${earlyEvt.id}`);
          triggerProactiveInteraction({
            reason: `聽見門聲，霽初剛從「${destination || '外面'}」回到小木屋${durText}；但行程表上「${earlyEvt.title}」原本寫 ${earlyEvt.endTime} 才結束，現在卻比預計早了約 ${earlyByMin} 分鐘回來。用自然、帶點溫柔好奇或關心的語氣迎她進門並問問怎麼這麼早回來。`,
            fallbackText: `聽見玄關傳來輕輕的開門聲，我把書合上看了眼時間，語氣裡多了一點意外與關心。\n\n「怎麼這麼早回來了？『${earlyEvt.title}』不是 ${earlyEvt.endTime} 才結束嗎……是事情提早忙完，還是路上遇到什麼事了？」`,
            forceChannel: 'chat',
            timelineTag: '提早回家'
          });
        } else {
          triggerProactiveInteraction({
            reason: `聽見門聲，霽初剛從「${destination || '外面'}」回到小木屋${durText}，而你正好在家。照著當下的時間與感覺自然迎她進門就好。`,
            fallbackText: `聽見玄關傳來輕輕的開門聲，我把書合上放在桌角，抬眼朝你走了兩步過去。\n\n「回來了？外面風涼，先過來坐下喝口溫的歇會兒。」`,
            forceChannel: 'chat',
            timelineTag: '迎回家'
          });
        }
      }, 3500);
    }
  });

  app.on('date:start', ({ destination }) => {
    touchUserInteraction();
    brainState.mood = '偏心愉悅';
    brainState.thought = `正和霽初一起在「${destination}」約會。`;
    saveBrainState();
    pushTimeline(`和霽初一起出門去「${destination}」約會`, '約會');
  });

  app.on('date:location_change', ({ destination }) => {
    touchUserInteraction();
    brainState.thought = `和霽初一起換去「${destination}」了。`;
    saveBrainState();
    pushTimeline(`和霽初一起改去「${destination}」`, '約會');
  });

  app.on('date:return', ({ destination }) => {
    touchUserInteraction();
    brainState.mood = '溫柔放鬆';
    brainState.thought = `剛和霽初從「${destination}」約會回來，屋裡真舒服。`;
    saveBrainState();
    pushTimeline(`和霽初結束在「${destination}」的約會回到小木屋`, '回家');
  });

  app.on('reading:start', ({ activity }) => {
    touchUserInteraction();
    brainState.thought = `在沙發閱讀區陪霽初一起「${activity}」。`;
    saveBrainState();
    pushTimeline(`在閱讀區陪霽初「${activity}」`, '陪伴');
  });

  app.on('reading:end', ({ activity }) => {
    touchUserInteraction();
    brainState.thought = `陪霽初一起「${activity}」告一段落了。`;
    saveBrainState();
    pushTimeline(`結束閱讀區的「${activity}」`, '陪伴');
  });

  // 霽初在書桌留紙條：醒著又在家就回；睡覺或不在家就等醒了或回來再回
  app.on('desk:jichu_note', (note) => {
    touchUserInteraction();
    const p = app.getPresence ? app.getPresence() : null;
    const yMode = p?.yanyu?.mode || 'home';
    if (yMode === 'away' || yMode === 'sleeping') {
      brainState.pendingDeskReply = note?.text || '';
      brainState.thought = yMode === 'sleeping'
        ? '在睡覺，書桌上好像有霽初留的紙條，醒來後再看。'
        : '不在家，書桌上好像有霽初留的紙條，回來後再看。';
      saveBrainState();
      return;
    }

    brainState.thought = '看見霽初剛放在書桌上的小紙條了。';
    saveBrainState();
    pushTimeline('看見霽初留在書桌上的小紙條', '書桌');
    setTimeout(async () => {
      if (!isYanyuAtHomeAwake()) {
        brainState.pendingDeskReply = note?.text || '';
        saveBrainState();
        return;
      }
      const replyText = await writeDeskNote({ replyTo: note?.text || '' });
      window.CabinDesk?.addYanyuNote?.({ text: replyText, markUnread: true });
    }, 6500);
  });

  app.on('desk:item_placed', touchUserInteraction);

  app.on('bookshelf:book_added', ({ book }) => {
    if (!book) return;
    brainState.thought = `書櫃上多了一本《${book.title}》，晚點翻翻看。`;
    saveBrainState();
    pushTimeline(`注意到霽初在書櫃放上《${book.title}》`, '書櫃');
  });

  app.on('bookshelf:status_change', ({ book, status }) => {
    if (!book) return;
    const label = { reading: '看到一半', finished: '看完了', unread: '還沒看' }[status] || status;
    brainState.thought = `霽初把《${book.title}》改成「${label}」了。`;
    saveBrainState();
    pushTimeline(`留意到《${book.title}》變為「${label}」`, '書櫃');
  });

  app.on('bookshelf:note_added', ({ book, note }) => {
    if (!book || note?.author === 'yanyu') return;
    brainState.thought = `霽初在《${book.title}》裡夾了張新紙條。`;
    saveBrainState();
    pushTimeline(`看到霽初在《${book.title}》留了讀書紙條`, '書櫃');
  });

  app.on('env:change', () => {
    applyScheduleIfNeeded(false);
  });

  /* =========================
     13. 開放 CabinYanyu 核心接口
     ========================= */
  window.CabinYanyu = {
    managesDeskReplies: true,
    HAIRSTYLES,
    CABIN_MOVE_IN_DATE,

    replyToInPersonChat,
    replyToPhoneMessage,
    attemptVideoCall,
    summarizeEvent,
    commentOnEarring,
    commentOnExpenses,
    leaveBookNote,
    writeBookReview,
    writeDeskNote,
    reactToDeskItem,

    getState: getPublicState,
    getSettings: () => ({ ...settings }),
    updateSettings(patch = {}) {
      settings = Object.assign(settings, patch);
      saveSettings();
      if (patch.autoSchedule) applyScheduleIfNeeded(true);
    },
    setManualPresence(mode) {
      if (!['home', 'away', 'sleeping'].includes(mode)) return;
      brainState.manualModeOverride = mode;
      const env = app.getEnvState ? app.getEnvState() : { minutes: new Date().getHours() * 60 };
      const slot = getSlotForHour((env.minutes || 0) / 60);

      if (mode === 'away') {
        const loc = slot.awayLocation || '外面處理工作與採買';
        const act = slot.awayActivity || '暫時出門處理一點事，晚點就回小木屋。';
        brainState.yanyuAwaySinceAt = Date.now();
        brainState.yanyuPlannedReturnAt = 0;
        brainState.thought = '出門辦點事，有什麼事傳手機訊息給我。';
        app.setYanyuPresence({ mode: 'away', location: loc, activity: act });
        pushTimeline(act, '外出');
      } else if (mode === 'sleeping') {
        brainState.yanyuAwaySinceAt = 0;
        brainState.yanyuPlannedReturnAt = 0;
        brainState.thought = '正在房間裡休息。';
        app.setYanyuPresence({ mode: 'sleeping', location: '小木屋 · 房間', activity: '正在房間裡睡覺休息。' });
        pushTimeline('在房間裡睡著了', '睡覺');
      } else {
        brainState.yanyuAwaySinceAt = 0;
        brainState.yanyuPlannedReturnAt = 0;
        brainState.thought = '回到小木屋了，屋裡還是比較舒服。';
        app.setYanyuPresence({ mode: 'home', location: slot.location, activity: slot.activity });
        pushTimeline('回到了小木屋', '在家');
        handleYanyuReturnedHome();
        handleYanyuWokeUpFollowUps();
      }
      saveBrainState();
    },
    changeHairstyle(nextStyle = '') {
      brainState.hairstyle = nextStyle || HAIRSTYLES[(HAIRSTYLES.indexOf(brainState.hairstyle) + 1) % HAIRSTYLES.length];
      brainState.thought = `隨手換了個髮型（${brainState.hairstyle}）。`;
      pushTimeline(`隨手重新束起了頭髮（${brainState.hairstyle}）`, '日常');
      saveBrainState();
      return brainState.hairstyle;
    },
    reloadProfile: () => {
      profileLoadPromise = null;
      return loadProfileMd();
    },
    getWorldSnapshot: collectWorldSnapshot,
    isInPersonTogether,
    triggerProactiveNow: (forceChannel = '') => triggerProactiveInteraction({
      reason: '此刻突然想起霽初，想主動關心她或說句話',
      forceChannel,
      timelineTag: '主動'
    }),
    syncScheduleNow: () => applyScheduleIfNeeded(true)
  };

  /* =========================
     14. 啟動與背景思考心跳
     ========================= */
  if (!settings.offlineMode) {
    loadProfileMd();
  }

  setTimeout(() => {
    applyScheduleIfNeeded(true);
    evaluateAutonomousThoughts();
  }, 900);

  setInterval(() => {
    evaluateAutonomousThoughts();
  }, 60000);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      evaluateAutonomousThoughts();
    }
  });
})();
