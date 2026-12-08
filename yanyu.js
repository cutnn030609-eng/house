(() => {
  const app = window.CabinApp;
  if (!app) {
    console.warn('yanyu.js 需要先載入 index.html 的 (() => {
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
  const EVENTS_KEY = 'cabin_yanyu_events'; // 與 chat.js／phone_messages.js 共用的「重要事件記憶」
  const LEGACY_EVENTS_KEY = 'cabin_events';   // 舊版 yanyu.js 讀寫錯的位置，啟動時會把裡面的內容併回來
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

  // 睡眠只是「傾向」：每天（以中午為界）隨機一個「平常大約想睡的時間」與「平常大約醒來的時間」。
  // 真正睡不睡由他自己決定；只有太晚了才會有保底。
  function sleepAnchorKey(ts = Date.now()) {
    return formatDateYMD(new Date(ts - 12 * 3600000));
  }

  function rollSleepPrefs() {
    return {
      bedtimePref: randomInt(23 * 60 + 30, 25 * 60 + 30), // 23:30 ~ 01:30（超過 1440 代表跨過午夜）
      wakePref: randomInt(6 * 60 + 30, 8 * 60 + 30)       // 06:30 ~ 08:30
    };
  }

  // 把凌晨接在前一天晚上後面，方便比較「過了平常睡覺時間多久」
  function nightMinutes(nowMin) {
    return nowMin < 12 * 60 ? nowMin + 1440 : nowMin;
  }

  function ensureMilestoneMemory() {
    const raw = loadJSON(EVENTS_KEY, []);
    const list = Array.isArray(raw) ? raw : [];
    // 一次性搬家：把舊位置的事件併回共用位置（依 id 或 日期+內容 去重）
    const legacy = loadJSON(LEGACY_EVENTS_KEY, []);
    if (Array.isArray(legacy) && legacy.length) {
      legacy.forEach((e) => {
        if (!e || !e.summary) return;
        if (!list.some((x) => x && (x.id === e.id || (x.date === e.date && x.summary === e.summary)))) list.push(e);
      });
      saveJSON(LEGACY_EVENTS_KEY, []);
      saveJSON(EVENTS_KEY, list.slice(0, 30));
    }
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
    const merged = Object.assign(
      {
        proactiveEnabled: true,   // 允許他自己想事情、主動行動
        thinkIntervalMin: 180,    // 平均每隔幾分鐘「想一次」（預設 3 小時，也是 API 用量的主要旋鈕）
        notifyEnabled: false,     // 頁面在背景時，他主動傳訊息／紙條會跳出系統通知（需要先授權）
        calendarReminders: true,  // 留意霽初的行事曆
        chatLengthMode: 'long',
        autoSchedule: true,       // 允許他自己決定出門與睡覺
        quietHoursEnabled: true,  // 深夜不主動傳手機訊息
        offlineMode: false        // 不呼叫 API：只保留睡醒／回家等基本作息
      },
      raw && typeof raw === 'object' ? raw : {}
    );
    // 舊版的「15／25／45 分鐘」太短，一律改回新的預設（3 小時）
    if (!(Number(merged.thinkIntervalMin) >= 30)) merged.thinkIntervalMin = 180;
    return merged;
  }

  function applyRollovers(st) {
    const today = formatDateYMD();
    if (st.dateKey !== today) {
      st.dateKey = today;
      st.hairstyle = HAIRSTYLES[Math.floor(Math.random() * HAIRSTYLES.length)];
      st.triggeredToday = {};
      st.timeline = [];
      st.outingsToday = 0;
    }
    const anchor = sleepAnchorKey();
    if (st.sleepAnchor !== anchor || !st.bedtimePref || !st.wakePref) {
      const r = rollSleepPrefs();
      st.sleepAnchor = anchor;
      st.bedtimePref = r.bedtimePref;
      st.wakePref = r.wakePref;
    }
    if (!st.triggeredToday || typeof st.triggeredToday !== 'object') st.triggeredToday = {};
    ['pendingEvents', 'recentEvents', 'lifeLog', 'pendingReplies', 'pendingBookReplies', 'pendingActions', 'thoughtLog', 'openings', 'timeline']
      .forEach((k) => { if (!Array.isArray(st[k])) st[k] = []; });
    return st;
  }

  function loadBrainState() {
    const now = Date.now();
    const raw = loadJSON(STATE_KEY, {});
    const st = Object.assign(
      {
        dateKey: '',
        sleepAnchor: '',
        hairstyle: HAIRSTYLES[0],
        bedtimePref: 0,
        wakePref: 0,
        mood: '溫柔沉穩',
        thought: '屋裡很安靜，隨時都在留意你這邊的動靜。',
        lastSlotId: '',
        lastUserInteractionAt: now,
        lastProactiveAt: 0,
        lastDeskNoteAt: 0,
        lastThinkAt: 0,
        nextThinkAt: 0,
        activityAt: 0,
        // 外出
        awayDest: '',
        awaySinceAt: 0,
        plannedReturnAt: 0,
        lastReturnedAt: 0,
        lastDepartedAt: 0,
        outingsToday: 0,
        // 睡醒
        sleepDepth: '',
        sleptAt: 0,
        lastWokeAt: 0,
        halfAwakeUntil: 0,
        wokenByCallAt: 0,
        manualHoldUntil: 0,
        lastJichuSleepAt: 0,
        lastSeenJichuMode: '',
        // 睡覺時錯過的東西
        pendingUnreadPhoneMsg: '',
        pendingMissedVideoCall: '',
        // 佇列與記憶
        pendingEvents: [],
        recentEvents: [],
        lifeLog: [],
        pendingReplies: [],
        pendingBookReplies: [],
        pendingActions: [],
        readingBook: null,
        thoughtLog: [],
        openings: [],
        lastExpenseChangeAt: 0,
        triggeredToday: {},
        timeline: []
      },
      raw && typeof raw === 'object' ? raw : {}
    );
    if (!st.lastUserInteractionAt) st.lastUserInteractionAt = now;
    return applyRollovers(st);
  }

  ensureMilestoneMemory();
  let settings = loadSettings();
  let brainState = loadBrainState();
  let thinking = false;
  let tickRunning = false;
  let busyReplies = false;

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
      setSleeping({ activity: '在房間裡躺下來休息睡覺了。', reason: '和霽初聊完後決定回房間睡覺' });
    } else if (stateTarget === 'WAKE') {
      setAwake({
        location: moveTarget === '客廳' ? '小木屋 · 客廳' : '小木屋 · 房間',
        activity: '醒過來了，正陪著霽初說話。',
        reason: '被霽初叫醒，起來陪她說話'
      });
    }

    if (moveTarget === '客廳' && stateTarget !== 'SLEEP') {
      brainState.thought = '走到客廳陪著你，屋裡安靜不少。';
      app.setYanyuPresence({
        mode: 'home',
        location: '小木屋 · 客廳',
        activity: '剛從房間走出來，待在客廳陪著你。'
      });
      pushTimeline('從房間走到客廳陪霽初', '移動');
    } else if (moveTarget === '房間') {
      if (stateTarget !== 'SLEEP') {
        brainState.thought = '陪著一起回到房間裡了。';
        app.setYanyuPresence({
          mode: 'home',
          location: '小木屋 · 房間',
          activity: '陪著霽初回到房間裡。'
        });
        pushTimeline('陪霽初一起回到房間', '移動');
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

  /* =========================
     7a. 統一時間線：手機訊息與當面聊天合併成「同一份記憶」
     儲存仍然分開，但他讀到的是按時間排好、標明時間與管道的同一條線
     ========================= */
  function fmtWhen(ts) {
    const d = new Date(ts);
    const now = new Date();
    const dayDiff = Math.round(
      (new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000
    );
    const hm = formatTimeHM(ts);
    const early = d.getHours() < 5;
    if (dayDiff <= 0) return `今天${early ? '凌晨' : ''} ${hm}`;
    if (dayDiff === 1) return `${early ? '昨天凌晨' : (d.getHours() >= 18 ? '昨晚' : '昨天')} ${hm}`;
    if (dayDiff === 2) return `前天 ${hm}`;
    return `${pad2(d.getMonth() + 1)}/${pad2(d.getDate())} ${hm}`;
  }

  // 太長的話取頭尾：開頭給語氣，結尾通常才有結論（例如「我們去睡吧」）
  function squeezeText(raw, max) {
    const t = String(raw || '').replace(/\s+/g, ' ').trim();
    if (t.length <= max) return t;
    const head = Math.floor(max * 0.4);
    const tail = max - head - 1;
    return `${t.slice(0, head)}…${t.slice(-tail)}`;
  }

  function buildUnifiedTimelineLines({ limit = 18, recentMax = 200, olderMax = 100 } = {}) {
    const items = [];
    let chatList = [];
    let phoneList = [];
    try {
      chatList = window.CabinChat?.getHistory ? window.CabinChat.getHistory(limit + 6)
        : (window.CabinChat?.getRecentMessages ? window.CabinChat.getRecentMessages(limit + 6) : []);
    } catch {}
    try {
      phoneList = window.CabinPhone?.getRecentMessages ? window.CabinPhone.getRecentMessages(limit + 6) : [];
    } catch {}

    (Array.isArray(chatList) ? chatList : []).forEach((m) => {
      if (!m || m.id === 'ch_welcome' || (!m.text && !m.imageKey)) return;
      items.push({ t: Number(m.time || m.createdAt) || 0, ch: '當面', me: m.sender === 'me', text: m.text, img: Boolean(m.imageKey) });
    });
    (Array.isArray(phoneList) ? phoneList : []).forEach((m) => {
      if (!m || m.id === 'msg_init_welcome' || (!m.text && !m.imageKey)) return;
      items.push({ t: Number(m.time || m.createdAt) || 0, ch: '手機', me: m.sender === 'me', text: m.text, img: Boolean(m.imageKey) });
    });

    items.sort((a, b) => a.t - b.t);
    const picked = items.slice(-limit);
    const lines = [];
    picked.forEach((it, idx) => {
      if (idx > 0 && it.t - picked[idx - 1].t > 3 * 3600000) {
        lines.push(`— 隔了 ${fmtAgo(it.t - picked[idx - 1].t)} —`);
      }
      const isRecent = idx >= picked.length - 4;
      const body = squeezeText(it.text, isRecent ? recentMax : olderMax);
      lines.push(`[${fmtWhen(it.t)}·${it.ch}] ${it.me ? '霽初' : '你'}：${it.img ? '[照片] ' : ''}${body}`);
    });
    if (picked.length) {
      const gap = Date.now() - picked[picked.length - 1].t;
      if (gap > 30 * 60000) lines.push(`— 之後到現在又過了 ${fmtAgo(gap)} —`);
    }
    return lines;
  }

  // 重要的狀態變化（回家、出門、睡、醒）保留 48 小時，不會因為換日或聊天被截掉而忘記
  function logLife(text) {
    if (!text) return;
    const now = Date.now();
    const list = Array.isArray(brainState.lifeLog) ? brainState.lifeLog : [];
    brainState.lifeLog = [...list, { at: now, text: String(text) }].filter((e) => e.at >= now - 48 * 3600000).slice(-14);
    saveBrainState();
  }

  function getLifeLogLines(limit = 8) {
    return (Array.isArray(brainState.lifeLog) ? brainState.lifeLog : [])
      .slice(-limit)
      .map((e) => `${fmtWhen(e.at)} ${e.text}`);
  }

  function getTodayScheduleEvents(dateStr = formatDateYMD()) {
    const calList = loadJSON(CALENDAR_KEY, []);
    if (!Array.isArray(calList)) return [];
    return calList
      .filter((e) => e && e.date === dateStr)
      .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
  }

  function collectWorldSnapshot(extraSceneCtx = null, opts = {}) {
    const compact = Boolean(opts && opts.compact);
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

    // 剛剛發生的事（只是事實，沒有任何「該怎麼反應」的指示）與他對自己現況的自知
    const evLines = getRecentEventLines();
    if (evLines.length) lines.push(`\n【剛剛發生的事】\n${evLines.join('\n')}`);
    const ownLines = getOwnLifeLines();
    if (ownLines.length) lines.push(`\n【你自己的近況】\n${ownLines.join('\n')}`);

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
      if (window.CabinPhone?.getExpenseStats && Date.now() - (brainState.lastExpenseChangeAt || 0) < 3 * 3600000) {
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

    // 手機訊息與當面聊天合併成同一條時間線（不論在哪個管道，他看到的是同一份記憶）
    try {
      const phoneScene = extraSceneCtx?.sceneLabel === '手機訊息';
      const talk = buildUnifiedTimelineLines({
        limit: compact ? 8 : 18,
        recentMax: compact ? 120 : (phoneScene ? 160 : 360),
        olderMax: compact ? 70 : 100
      });
      if (talk.length) {
        lines.push(`\n【你們最近的對話（手機訊息與當面聊天合併，按時間排列；以時間較晚的為準。較早說過的「我要回家了」「我要睡了」之類，若後面已有互動，就視為已經發生，不要再追問）】\n${talk.join('\n')}`);
      }
      const lifeLines = getLifeLogLines(compact ? 5 : 8);
      if (lifeLines.length) lines.push(`\n【最近一兩天的重要變化（以時間較晚的為準）】\n${lifeLines.join('\n')}`);
    } catch {}

    const events = loadJSON(EVENTS_KEY, []);
    if (Array.isArray(events) && events.length) {
      const memStr = events.slice(0, compact ? 3 : 12).map((e) => `- ${e.date || ''}：${e.summary}`).join('\n');
      lines.push(`\n【兩人共同的重要事件記憶（平時不刻意翻找提及，只在聊起、問起或紀念日時自然呼應）】\n${memStr}`);
    }

    return lines.join('\n');
  }

  /* =========================
     8. 離線備援 & 統一 AI 呼叫層
     ========================= */
  // 離線時只給最中性的短句，不演任何場景（避免每次都是同一套寫死的劇情）
  function buildOfflineReply({ kind = 'chat', text = '', sceneContext = null } = {}) {
    const p = app.getPresence ? app.getPresence() : null;
    const yMode = p?.yanyu?.mode || 'home';
    const cleanText = String(text || '');

    if (kind === 'chat' || kind === 'phone') {
      if (yMode === 'sleeping' && kind === 'chat') {
        if (/叫醒|起床|醒了|醒醒/.test(cleanText)) return '嗯……醒了，怎麼了？\n\n[STATE:WAKE]';
        return '……唔，晚點再說……';
      }
      if (/去睡覺|要睡了|我們睡吧|回房間睡|晚安/.test(cleanText) && kind === 'chat' && isInsideCabinSpace(sceneContext)) {
        return '好，那我們一起回房間休息吧。\n\n[MOVE:房間]';
      }
      return pickOne(['嗯，我在聽。', '你說，我聽著。', '收到了。']);
    }
    if (kind === 'earring') return '很適合你。';
    if (kind === 'expense') return '帳記得很清楚，辛苦了。';
    return '';
  }

  async function callBrainAI({ systemPrompt, messages, imageDataUrl = '', temperature = 0.86, offlineCtx = null, json = false }) {
    if (settings.offlineMode) {
      return buildOfflineReply(offlineCtx || { kind: 'chat' });
    }

    await loadProfileMd();
    const cfg = app.getApiConfig ? app.getApiConfig() : {};
    if (!cfg || !cfg.apiKey) {
      throw new Error('NO_API_KEY');
    }

    if (!imageDataUrl && !json) {
      return await app.callAI({ systemPrompt, messages, temperature });
    }

    if (cfg.provider === 'gemini') {
      const match = imageDataUrl ? imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/) : null;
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

      const generationConfig = { temperature };
      if (json) generationConfig.responseMimeType = 'application/json';

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
      return (data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '').trim();
    }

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

    const incomingChat = [imageDataUrl ? '[遞給他看了一張照片]' : '', text || ''].filter(Boolean).join(' ');
    const recent = [{
      role: 'user',
      content: `【霽初剛剛（${formatTimeHM()} · ${sceneContext?.sceneLabel || '屋裡'}）對你說】${incomingChat || '（把照片遞給你看看）'}\n請只承接這一句；先前的對話（包含手機訊息）都在上面的時間線裡，以時間較晚的為準。`
    }];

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
      const chance = ({ light: 0.35, medium: 0.15, deep: 0.04 })[brainState.sleepDepth] ?? 0.15;
      if (Math.random() >= chance) {
        brainState.pendingUnreadPhoneMsg = String(text || '（傳來一張圖片）').slice(0, 80);
        saveBrainState();
        return '';
      }
      setAwake({
        location: '小木屋 · 房間',
        activity: '剛被手機訊息震動吵醒，正靠在床頭看手機。',
        reason: '被手機訊息震動吵醒',
        halfAwakeMin: [15, 35]
      });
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

    const lastIncoming = Array.isArray(history) && history.length ? history[history.length - 1] : null;
    const incomingText = [hasImage || lastIncoming?.imageKey ? '[傳了一張照片]' : '', text || lastIncoming?.text || ''].filter(Boolean).join(' ');
    const recent = [{
      role: 'user',
      content: `【霽初剛剛（${formatTimeHM()}）用手機傳來這則訊息】${incomingText || '（傳來一則訊息）'}\n請只回應這一則新訊息；先前的對話都在上面的時間線裡，以時間較晚的為準。`
    }];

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

  // 撥打視訊：接不接取決於他此刻的狀態（睡得多沉、人在不在外面），而不是固定機率
  // 注意：phone_video.js 目前是同步呼叫這個函式，所以這裡不能等 AI，只能用他已有的狀態判斷
  function attemptVideoCall() {
    const p = app.getPresence ? app.getPresence() : null;
    const yMode = p?.yanyu?.mode || 'home';
    const now = Date.now();

    if (yMode === 'sleeping') {
      const chance = ({ light: 0.5, medium: 0.25, deep: 0.08 })[brainState.sleepDepth] ?? 0.25;
      if (Math.random() < chance) {
        brainState.wokenByCallAt = now;
        setAwake({
          location: '小木屋 · 房間',
          activity: '剛被視訊鈴聲叫醒，迷迷糊糊接起霽初的視訊。',
          reason: '被霽初的視訊叫醒並接了起來'
        });
        return { accepted: true, wokeUp: true };
      }
      brainState.pendingMissedVideoCall = formatTimeHM();
      pushTimeline('霽初打了視訊，但你還在睡覺沒接到', '未接視訊');
      return { accepted: false, reason: 'sleeping', message: '響了幾聲沒人接……他好像還在睡覺。' };
    }

    if (yMode === 'away' && Math.random() < 0.15) {
      pushTimeline('在外面時錯過了霽初打來的視訊', '未接視訊');
      pushEvent(`你在外面時錯過了霽初 ${formatTimeHM()} 打來的視訊`, { prio: 'high', delaySec: randomInt(90, 420) });
      return { accepted: false, reason: 'away', message: '響了一會兒，他沒接……可能在外面不方便。' };
    }

    brainState.thought = '接起視訊，想看看她那邊的樣子。';
    pushTimeline('接起了霽初的視訊通話', '視訊');
    return { accepted: true, wokeUp: false };
  }

  // 把「一段對話」或「一段筆記」整理成一則重要事件記錄（像 AI 角色扮演的「過往事件」）
  // kind: 'dialogue'（預設，對話片段）或 'note'（匯入的背景／回憶筆記）
  async function summarizeEvent(transcript, { kind = 'dialogue' } = {}) {
    const raw = String(transcript || '').trim();
    if (!raw) return '';

    if (settings.offlineMode) {
      const snippet = raw.replace(/\s+/g, ' ').slice(0, 65);
      return `在日常相處中聊到了：${snippet}`;
    }

    const systemPrompt = kind === 'note'
      ? [
          '你是記憶整理助手。下面是霽初為晏聿寫下的一段背景或回憶筆記。',
          '請把它整理成「一則重要事件記錄」，供晏聿之後長期記住。',
          '要求：',
          '1. 用第三人稱寫成 1～3 句完整的話（60～140 字），保留關鍵事實：人、地點、物品、約定、數字、情緒。',
          '2. 不要逐句照抄，不要條列，不要加標題、引號或前綴。',
          '3. 只輸出這則記錄本身。'
        ].join('\n')
      : [
          '你是記憶整理助手。下面是霽初與晏聿的一段對話。',
          '請把它整理成「一則重要事件記錄」，供晏聿之後長期記住。',
          '要求：',
          '1. 用第三人稱寫成 1～3 句完整的話（60～140 字），像日記備忘：發生了什麼、關鍵細節（地點、物品、約定、數字）、兩人當下的情緒或態度。',
          '2. 不要逐句複述對話，不要條列，不要加標題、引號或前綴。',
          '3. 如果只是閒聊沒有特別的事，用一句話概括當時的氛圍與話題。',
          '4. 只輸出這則記錄本身。'
        ].join('\n');

    let lastErr = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        let out = await callBrainAI({
          systemPrompt,
          messages: [{ role: 'user', content: raw.slice(0, 6000) }],
          temperature: attempt === 0 ? 0.35 : 0.6,
          offlineCtx: { kind: 'none' }
        });
        out = String(out || '')
          .replace(/^```[a-z]*\s*|```$/gi, '')
          .replace(/^(重要事件|事件記錄|記錄|備忘)[：:]\s*/, '')
          .replace(/^["「『]|["」』]$/g, '')
          .replace(/\s+/g, ' ')
          .trim();
        if (out) return out.slice(0, 220);
        lastErr = new Error('模型沒有回傳內容');
      } catch (err) {
        lastErr = err;
      }
    }
    try { app.showToast(`AI 整理失敗：${String(lastErr?.message || lastErr || '未知原因').slice(0, 40)}`); } catch {}
    return '';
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

  // 書桌紙條：只給「方向」（intent／她留的紙條），內容與語氣由他自己寫；失敗就回空字串，不用寫死的備用句
  async function writeDeskNote({ replyTo = '', intent = '', thought = '', extra = '' } = {}) {
    const text = await composeToJichu('desk', {
      intent: intent || (replyTo ? '回她留在書桌上的那張紙條' : '想在書桌上留幾句話給她'),
      thought,
      extra,
      replyTo,
      kind: replyTo ? 'desk_reply' : 'desk'
    });
    if (text) {
      brainState.lastDeskNoteAt = Date.now();
      brainState.thought = replyTo ? '剛在書桌留了張紙條回她的字跡。' : '剛在書桌角壓了張小紙條，不知道她什麼時候會看見。';
      pushTimeline(replyTo ? '回了霽初的書桌紙條' : '在書桌角留了一張小紙條給霽初', '書桌');
    }
    return text;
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
     10. 他自己的生活：基本工具與狀態轉換（睡、醒、出門、回家）
     這一層只負責「狀態真的改變」，不負責決定要不要做、也不寫任何台詞
     ========================= */
  const PLACE_MAP = {
    客廳: '小木屋 · 客廳',
    書桌: '小木屋 · 書桌',
    閱讀區: '小木屋 · 閱讀區',
    廚房: '小木屋 · 廚房',
    房間: '小木屋 · 房間'
  };

  const ACTION_LABEL = {
    none: '沒做什麼',
    say_chat: '當面開口',
    send_message: '傳手機訊息',
    desk_note: '留書桌紙條',
    feed_jellyfish: '餵水母',
    start_reading: '開始讀一本書',
    write_book_review: '寫讀後感',
    go_out: '出門',
    come_home: '回家',
    go_sleep: '去睡覺',
    wake_up: '醒來'
  };

  // 只有這些行動可以「想晚一點再做」
  const DELAYABLE_ACTIONS = ['say_chat', 'send_message', 'desk_note', 'feed_jellyfish', 'start_reading'];

  // 只有在 API 不能用時才會出現的最中性短句（不描寫任何場景）
  const NEUTRAL_LINES = {
    goodnight: '我先去睡了，晚安。',
    leaving: '我出去一下，晚點回來。',
    wake: '怎麼了？'
  };

  function getP() {
    return app.getPresence
      ? app.getPresence()
      : { yanyu: { mode: 'home', location: '小木屋 · 客廳', activity: '' }, jichu: { mode: 'home', location: '小木屋 · 客廳' } };
  }

  function nowMinutes(d = new Date()) {
    return d.getHours() * 60 + d.getMinutes();
  }

  function hmFromMin(m) {
    const x = ((Math.round(m) % 1440) + 1440) % 1440;
    return `${pad2(Math.floor(x / 60))}:${pad2(x % 60)}`;
  }

  function fmtAgo(ms) {
    const min = Math.max(0, Math.floor(ms / 60000));
    if (min < 1) return '不到 1 分鐘';
    if (min < 60) return `${min} 分鐘`;
    const h = Math.floor(min / 60);
    const r = min % 60;
    return r ? `${h} 小時 ${r} 分鐘` : `${h} 小時`;
  }

  function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, n));
  }

  function todayAt(h, m = 0) {
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d.getTime();
  }

  function hasApiKey() {
    try {
      const cfg = app.getApiConfig ? app.getApiConfig() : {};
      return Boolean(cfg && cfg.apiKey);
    } catch {
      return false;
    }
  }

  function isQuietHourNow() {
    if (!settings.quietHoursEnabled) return false;
    const h = new Date().getHours() + new Date().getMinutes() / 60;
    return h >= 1.0 && h < 7.5;
  }

  function hasTriggeredToday(key) {
    applyRollovers(brainState);
    return Boolean(brainState.triggeredToday[key]);
  }

  function getSlotForHour(hourFloat) {
    const h = ((hourFloat % 24) + 24) % 24;
    if (h < 0.5) return SCHEDULE_SLOTS[SCHEDULE_SLOTS.length - 1];
    return SCHEDULE_SLOTS.find((s) => h >= s.startH && h < s.endH) || SCHEDULE_SLOTS[0];
  }

  function currentSlot() {
    const env = app.getEnvState ? app.getEnvState() : null;
    const min = env && typeof env.minutes === 'number' ? env.minutes : nowMinutes();
    return getSlotForHour(min / 60);
  }

  function isOnDateNow() {
    return Boolean(window.CabinDate?.isOnDate?.());
  }

  function isReadingTogetherNow() {
    return Boolean(window.CabinReading?.isActive?.());
  }

  // 事件＝「發生了一件事」的事實，帶時間，不帶任何「該怎麼反應」的指示
  // prio: high 會讓他在下一分鐘內想一次；normal 只是放進記事，等下次自然想到時一起看
  function pushEvent(text, { prio = 'normal', delaySec = 0, wake = false, key = '', life = false } = {}) {
    if (!text) return;
    if (life) logLife(text);
    if (key) {
      if (hasTriggeredToday(key)) return;
      brainState.triggeredToday[key] = Date.now();
    }
    const now = Date.now();
    const ev = {
      id: `ev_${now}_${Math.random().toString(36).slice(2, 5)}`,
      at: now,
      dueAt: now + delaySec * 1000,
      text: String(text),
      prio,
      wake: Boolean(wake)
    };
    brainState.pendingEvents = [...(Array.isArray(brainState.pendingEvents) ? brainState.pendingEvents : []), ev].slice(-20);
    saveBrainState();
  }

  function consumeDueEvents(now, { sleeping = false } = {}) {
    const keep = [];
    const due = [];
    (Array.isArray(brainState.pendingEvents) ? brainState.pendingEvents : []).forEach((e) => {
      if (now - e.at > 6 * 3600000) return;
      if (e.dueAt <= now && (!sleeping || e.wake)) due.push(e);
      else keep.push(e);
    });
    brainState.pendingEvents = keep;
    if (due.length) {
      brainState.recentEvents = [
        ...due.map((e) => ({ at: e.at, hm: formatTimeHM(e.at), text: e.text })),
        ...(Array.isArray(brainState.recentEvents) ? brainState.recentEvents : [])
      ].slice(0, 12);
    }
    saveBrainState();
    return due;
  }

  function getRecentEventLines() {
    const cutoff = Date.now() - 3 * 3600000;
    return (Array.isArray(brainState.recentEvents) ? brainState.recentEvents : [])
      .filter((e) => e.at >= cutoff)
      .slice(0, 6)
      .reverse()
      .map((e) => `${e.hm} ${e.text}`);
  }

  // 他對自己現況的「自知」：睡了多久、出門多久、讀到哪、睏不睏、多久沒找她
  function getOwnLifeLines() {
    const lines = [];
    const now = Date.now();
    const nowMin = nowMinutes();
    const night = nightMinutes(nowMin);
    const yMode = getP().yanyu?.mode || 'home';
    const bed = Number(brainState.bedtimePref) || 1455;
    const wake = Number(brainState.wakePref) || 435;

    if (yMode === 'sleeping') {
      const depth = ({ light: '很淺', medium: '普通', deep: '很沉' })[brainState.sleepDepth] || '普通';
      lines.push(`你從 ${formatTimeHM(brainState.sleptAt || now)} 睡下，睡得${depth}。`);
    }
    if (yMode === 'away') {
      lines.push(`你人在「${brainState.awayDest || '外面'}」，${formatTimeHM(brainState.awaySinceAt || now)} 出的門${brainState.plannedReturnAt ? `，打算 ${formatTimeHM(brainState.plannedReturnAt)} 左右回來` : ''}。`);
    }
    if (brainState.halfAwakeUntil > now) {
      lines.push(`你剛被吵醒，睡意還沒回來（大約到 ${formatTimeHM(brainState.halfAwakeUntil)}）。`);
    }
    const rb = brainState.readingBook;
    if (rb) {
      lines.push(now >= rb.finishAt
        ? `你已經把《${rb.title}》讀完了，還沒寫下感想。`
        : `你正在讀《${rb.title}》（${formatDateYMD(new Date(rb.startedAt)).slice(5)} ${formatTimeHM(rb.startedAt)} 開始讀，還沒讀完）。`);
    }
    if (brainState.outingsToday > 0) {
      lines.push(`你今天已經出門 ${brainState.outingsToday} 趟了。`);
    }
    if (nowMin >= 20 * 60 || nowMin < wake) {
      const tip = night < bed - 30 ? '還早' : (night <= bed + 30 ? '差不多是這個時候了' : '已經過了平常睡覺的時間');
      lines.push(`你平常大約 ${hmFromMin(bed)} 會想睡（現在${tip}）。`);
    }
    lines.push(`距離上次和霽初互動約 ${fmtAgo(now - (brainState.lastUserInteractionAt || now))}；你上次主動找她是${brainState.lastProactiveAt ? ` ${fmtAgo(now - brainState.lastProactiveAt)}前` : '今天還沒有'}；上次在書桌留紙條是${brainState.lastDeskNoteAt ? ` ${fmtAgo(now - brainState.lastDeskNoteAt)}前` : '好一陣子以前了'}。`);
    return lines;
  }

  /* ---------- 睡、醒 ---------- */
  function setSleeping({ activity = '在房間裡躺下來休息睡覺了。', reason = '回房間睡覺休息了' } = {}) {
    const roll = Math.random();
    brainState.sleepDepth = roll < 0.3 ? 'light' : (roll < 0.75 ? 'medium' : 'deep');
    brainState.sleptAt = Date.now();
    brainState.halfAwakeUntil = 0;
    brainState.mood = '沉靜好眠';
    brainState.thought = '有點睏了，先躺下來休息。';
    saveBrainState();
    app.setYanyuPresence({ mode: 'sleeping', location: '小木屋 · 房間', activity });
    pushTimeline(reason, '睡覺');
    logLife('你回房間睡覺了');
  }

  function setAwake({ location = '小木屋 · 房間', activity = '醒過來了。', reason = '醒來了', halfAwakeMin = null } = {}) {
    const now = Date.now();
    brainState.sleepDepth = '';
    brainState.sleptAt = 0;
    brainState.lastWokeAt = now;
    if (halfAwakeMin) brainState.halfAwakeUntil = now + randomInt(halfAwakeMin[0], halfAwakeMin[1]) * 60000;
    brainState.mood = '剛醒的慵懶';
    brainState.thought = '醒過來了，注意力慢慢回到外面。';
    saveBrainState();
    app.setYanyuPresence({ mode: 'home', location, activity });
    pushTimeline(reason, '起床');
    logLife('你醒來了');

    // 睡著期間錯過的東西，變成「事實」放進記事，讓他自己決定要不要回
    const missed = brainState.pendingMissedVideoCall;
    const unread = brainState.pendingUnreadPhoneMsg;
    brainState.pendingMissedVideoCall = '';
    brainState.pendingUnreadPhoneMsg = '';
    saveBrainState();
    if (missed) pushEvent(`你睡著時，霽初 ${missed} 打過一通視訊，你沒接到`, { prio: 'high', delaySec: randomInt(8, 30) });
    if (unread) pushEvent(`你睡著時，霽初傳來手機訊息：「${String(unread).slice(0, 60)}」`, { prio: 'high', delaySec: randomInt(8, 30) });
  }

  function setHomePresence({ activity = '', location = '' } = {}) {
    const slot = currentSlot();
    brainState.awayDest = '';
    brainState.awaySinceAt = 0;
    brainState.plannedReturnAt = 0;
    brainState.lastReturnedAt = Date.now();
    saveBrainState();
    app.setYanyuPresence({
      mode: 'home',
      location: location || slot.location,
      activity: activity || slot.activity
    });
    if (slot.deskItems && window.CabinDesk?.setYanyuItems) window.CabinDesk.setYanyuItems(slot.deskItems);
  }

  /* ---------- 告訴霽初一聲：哪些方式「在當下是可行的」 ---------- */
  function hasRecentMissedCall() {
    const cutoff = Date.now() - 6 * 3600000;
    return (brainState.recentEvents || []).some((e) => e.at >= cutoff && /視訊/.test(e.text));
  }

  function validTells(action) {
    const j = getP().jichu?.mode || 'home';
    const list = ['none'];
    if (j === 'home') list.push('chat');
    if (j === 'away' || j === 'sleeping' || (action === 'wake_up' && hasRecentMissedCall())) list.push('phone');
    if (action === 'go_out' || action === 'go_sleep') list.push('desk');
    // 要去睡了、而霽初還醒著（在家或在外面）時，不能什麼都不說
    if (action === 'go_sleep' && j !== 'sleeping') list.splice(list.indexOf('none'), 1);
    return list;
  }

  function coerceTell(action, tell) {
    const t = String(tell || '').toLowerCase();
    const valid = validTells(action);
    if (valid.includes(t)) return t;
    const j = getP().jichu?.mode || 'home';
    if (action === 'go_sleep') {
      if (j === 'home') return Math.random() < 0.6 ? 'chat' : 'desk';
      if (j === 'away') return 'phone';
      return Math.random() < 0.4 ? 'desk' : 'none';
    }
    if (action === 'go_out') {
      if (j === 'home') return Math.random() < 0.5 ? 'desk' : 'none';
      if (j === 'away') return 'phone';
      return 'none';
    }
    return 'none';
  }

  /* ---------- 出門、回家 ---------- */
  async function doGoOut(d) {
    const now = Date.now();
    const where = String(d.where || '').trim().slice(0, 20) || '附近走走';
    let minutes = clamp(Math.round(Number(d.minutes) || 60), 30, 150);
    const latest = todayAt(21, 30);
    let returnAt = now + minutes * 60000;
    if (returnAt > latest) returnAt = Math.max(now + 25 * 60000, latest);
    if (latest - now < 25 * 60000) return false; // 太晚了，不出門
    minutes = Math.round((returnAt - now) / 60000);

    const tell = coerceTell('go_out', d.tell);
    if (tell !== 'none') {
      await deliverToJichu(tell, d, { kind: 'leaving', extra: `你要出門去「${where}」，大約 ${minutes} 分鐘後回來。` });
    }

    brainState.awayDest = where;
    brainState.awaySinceAt = Date.now();
    brainState.plannedReturnAt = returnAt;
    brainState.outingsToday = (Number(brainState.outingsToday) || 0) + 1;
    brainState.thought = String(d.thought || '').trim() || `出門去「${where}」一趟。`;
    saveBrainState();
    app.setYanyuPresence({
      mode: 'away',
      location: where,
      activity: String(d.activity || '').trim().slice(0, 30) || `在「${where}」處理自己的事。`
    });
    pushTimeline(`出門去「${where}」（預計 ${minutes} 分鐘）`, '外出');
    logLife(`你出門去「${where}」`);
    return true;
  }

  async function doComeHome(d = {}, { forced = false } = {}) {
    const now = Date.now();
    const dest = brainState.awayDest || '外面';
    const mins = brainState.awaySinceAt ? Math.round((now - brainState.awaySinceAt) / 60000) : 0;
    const tell = forced ? 'none' : coerceTell('come_home', d.tell);

    setHomePresence({ activity: String(d.activity || '').trim().slice(0, 30) || '剛從外面回到小木屋。' });
    pushTimeline(`從「${dest}」回到小木屋`, '回家');
    logLife(`你從「${dest}」回到小木屋`);
    if (forced) {
      pushEvent(`你剛從「${dest}」回到小木屋${mins >= 10 ? `（外出了約 ${mins} 分鐘）` : ''}`, { prio: 'high', delaySec: randomInt(6, 20) });
    }
    if (tell !== 'none') {
      await deliverToJichu(tell, d, { kind: 'home', extra: `你剛從「${dest}」回到小木屋。` });
    }
    return true;
  }

  async function doGoSleep(d, { forced = false } = {}) {
    const tell = coerceTell('go_sleep', d.tell);
    if (tell !== 'none') {
      await deliverToJichu(tell, d, {
        kind: 'goodnight',
        extra: forced ? '已經很晚了，你撐不住、準備回房間睡了。' : '你準備回房間睡了。'
      });
    }
    setSleeping({ reason: forced ? '很晚了，回房間睡覺了' : '回房間睡覺了' });
    return true;
  }

  async function doWakeUp(d) {
    const tell = coerceTell('wake_up', d.tell);
    setAwake({
      location: '小木屋 · 房間',
      activity: String(d.activity || '').trim().slice(0, 30) || '醒過來了。',
      reason: '醒來了',
      halfAwakeMin: [10, 25]
    });
    if (tell !== 'none') {
      await deliverToJichu(tell, d, { kind: 'wake', extra: '你剛從睡夢中醒來。' });
    }
    return true;
  }

  function doFeedJellyfish() {
    if (!window.CabinBedroom?.feedJellyfish) return false;
    window.CabinBedroom.feedJellyfish('晏聿', '');
    app.setYanyuPresence({ location: '小木屋 · 房間', activity: '剛去房間餵了水母。' });
    brainState.thought = '順手把水母餵了。';
    saveBrainState();
    pushTimeline('去房間餵了水母', '水母');
    return true;
  }

  /* ---------- 他自己的閱讀生活 ---------- */
  function getBooksSafe() {
    try { return window.CabinBookshelf?.getBooks?.() || []; } catch { return []; }
  }

  function candidateBooks() {
    return getBooksSafe().filter((b) => b && b.id && !(b.yanyuReview && b.yanyuReview.text));
  }

  function doStartReading() {
    const cands = candidateBooks();
    if (!cands.length) return false;
    const preferred = cands.filter((b) => b.status === 'reading' || (b.notes || []).some((n) => n.author === 'jichu'));
    const book = pickOne(preferred.length ? preferred : cands);
    const now = Date.now();
    brainState.readingBook = {
      id: book.id,
      title: book.title,
      startedAt: now,
      finishAt: now + randomInt(18, 60) * 3600000 // 讀完大約要一兩天，不是一次讀完
    };
    brainState.thought = `拿了《${book.title}》來讀。`;
    saveBrainState();
    app.setYanyuPresence({ activity: `翻開《${book.title}》開始讀。` });
    pushTimeline(`開始讀《${book.title}》`, '書櫃');
    return true;
  }

  async function doFinishReading() {
    const rb = brainState.readingBook;
    if (!rb) return false;
    const books = getBooksSafe();
    const book = books.find((b) => b.id === rb.id);
    brainState.readingBook = null;
    saveBrainState();
    if (!book || !window.CabinBookshelf?.setYanyuReview) return false;
    let summary = '';
    try { summary = (await window.CabinBookshelf.getBookSummary?.(book.id)) || ''; } catch {}
    const text = await writeBookReview(summary ? { ...book, summary } : book);
    if (!text) return false;
    window.CabinBookshelf.setYanyuReview(book.id, text);
    pushTimeline(`讀完《${book.title}》，留下了讀後感`, '書櫃');
    return true;
  }

  /* =========================
     11. 此刻「做得到」的行動清單（程式只負責排除不可能的事，不替他決定）
     ========================= */
  function getAvailableActions() {
    const now = Date.now();
    const nowMin = nowMinutes();
    const night = nightMinutes(nowMin);
    const p = getP();
    const yMode = p.yanyu?.mode || 'home';
    const jMode = p.jichu?.mode || 'home';
    const bed = Number(brainState.bedtimePref) || 1455;
    const wake = Number(brainState.wakePref) || 435;
    const list = [];
    const add = (id, desc) => list.push({ id, desc });

    add('none', '什麼都不做，繼續手邊的事');
    if (yMode === 'together' || isOnDateNow() || isReadingTogetherNow()) return list;

    if (yMode === 'sleeping') {
      add('wake_up', '醒來（被吵醒，或自己睡醒了）');
      return list;
    }

    const sinceTalk = now - (brainState.lastUserInteractionAt || 0);
    const userActiveNow = sinceTalk < 3 * 60000;
    const quiet = isQuietHourNow() && sinceTalk > 30 * 60000;
    const speakCooldown = now - (brainState.lastProactiveAt || 0) < 15 * 60000;
    const canSpeak = !userActiveNow && !speakCooldown && !quiet;

    if (yMode === 'away') {
      if (canSpeak && jMode !== 'sleeping') add('send_message', '傳一則手機訊息給霽初');
      if (now - (brainState.awaySinceAt || 0) > 20 * 60000) add('come_home', '結束外出，回小木屋');
      return list;
    }

    // yMode === 'home'
    if (jMode === 'home' && canSpeak) add('say_chat', '當面對霽初說句話（她就在屋裡醒著）');
    if (jMode === 'away' && canSpeak) add('send_message', '傳一則手機訊息給霽初（她人在外面）');
    if (now - (brainState.lastDeskNoteAt || 0) > 90 * 60000) {
      add('desk_note', '在書桌上留一張小紙條給霽初（她在不在家都可以，之後會看到）');
    }

    try {
      if (window.CabinBedroom?.getJellyfishState?.().isHungry) add('feed_jellyfish', '去房間餵水母（牠們餓了）');
    } catch {}

    const rb = brainState.readingBook;
    if (!rb && candidateBooks().length) add('start_reading', '從書櫃拿一本還沒寫過感想的書來讀（要讀好幾天，不是一次讀完）');
    if (rb && now >= rb.finishAt) add('write_book_review', `把讀完的《${rb.title}》的感想寫下來，留在書櫃`);

    if (
      settings.autoSchedule && jMode !== 'together' &&
      nowMin >= 9 * 60 && nowMin <= 19 * 60 + 30 &&
      (Number(brainState.outingsToday) || 0) < 2 &&
      now - (brainState.lastReturnedAt || 0) > 90 * 60000
    ) {
      add('go_out', '自己出門一趟（需填 where=去哪裡、minutes=預計多久，30～150 分鐘；晚上九點半前一定會回來）');
    }

    const inNightWindow = nowMin >= 20 * 60 || nowMin < wake;
    const jichuJustSlept = jMode === 'sleeping' && now - (brainState.lastJichuSleepAt || 0) < 20 * 60000 && (nowMin >= 21 * 60 || nowMin < wake);
    if (
      settings.autoSchedule && now >= (brainState.halfAwakeUntil || 0) &&
      ((inNightWindow && night >= bed - 60) || jichuJustSlept)
    ) {
      add('go_sleep', '回房間睡覺');
    }

    return list;
  }

  /* =========================
     12. 把心意寫成文字（只給方向、不給台詞）與送達
     ========================= */
  function normOpening(text) {
    return String(text || '').replace(/[\s「」『』（）()【】[\]"'“”‘’。，、…！？!?,.\-—~～]/g, '').slice(0, 5);
  }

  function isRepeatedOpening(text) {
    const o = normOpening(text);
    if (!o) return false;
    return (brainState.openings || []).some((x) => x === o);
  }

  function recordOpening(text) {
    const o = normOpening(text);
    if (!o) return;
    brainState.openings = [o, ...(Array.isArray(brainState.openings) ? brainState.openings : [])].slice(0, 8);
    saveBrainState();
  }

  function channelRules(channel, kind) {
    if (channel === 'chat') {
      return [
        '【當面開口規則】',
        '你們此刻在同一個空間裡，是你自己想對霽初開口（或先做個小動作再開口）。第一人稱「我」，動作與「」對話穿插，2～4 小段、每段 50～80 字、約 200～340 字，自然有在場感，留空間讓她回應。',
        '開頭請直接從你當下真正在做的事、或你想說的話切入，不要套用固定的感官起手式。不要反覆描寫外貌特徵。',
        '嚴禁加上 [MOVE] 或 [STATE] 之類的標記。'
      ].join('\n');
    }
    if (channel === 'phone') {
      return [
        '【手機訊息規則】',
        '你現在要主動傳一則手機訊息給霽初（1～3 句，簡短自然、有體溫，不說教也不打擾）。',
        PURE_SPEECH_RULE
      ].join('\n');
    }
    return [
      '【書桌手寫小紙條規則】',
      '寫一張放在書桌上給霽初看的手寫便條紙（30～75 字），像隨手留下的字。若是回覆她的紙條，直接回應她寫的內容。',
      PURE_SPEECH_RULE
    ].join('\n');
  }

  async function composeToJichu(channel, { intent = '', thought = '', extra = '', replyTo = '', kind = 'proactive' } = {}) {
    const neutral = NEUTRAL_LINES[kind] || '';
    if (settings.offlineMode || !hasApiKey()) return neutral;

    const sceneCtx = channel === 'chat'
      ? (window.CabinChat?.getSceneContext ? window.CabinChat.getSceneContext() : { sceneLabel: '客廳' })
      : { sceneLabel: channel === 'phone' ? '手機訊息' : '書桌紙條' };

    const systemPrompt = [
      buildCoreIdentityPrompt(sceneCtx),
      '',
      channelRules(channel, kind),
      '',
      collectWorldSnapshot(sceneCtx)
    ].join('\n');

    const buildUser = (variety) => [
      `【你心裡的想法】${thought || '（沒特別想什麼）'}`,
      `【你想做的事】${intent || '自然地說點什麼'}`,
      extra ? `【補充】${extra}` : '',
      replyTo ? `【她留的字】${replyTo}` : '',
      '請照這個方向，用你自己的方式寫出來。',
      variety ? '（這次請換一種和你之前不同的開頭與說法。）' : ''
    ].filter(Boolean).join('\n');

    try {
      let text = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: buildUser(false) }],
        temperature: 0.88,
        offlineCtx: { kind: 'none' }
      });
      if (text && isRepeatedOpening(text)) {
        const again = await callBrainAI({
          systemPrompt,
          messages: [{ role: 'user', content: buildUser(true) }],
          temperature: 1.0,
          offlineCtx: { kind: 'none' }
        });
        if (again) text = again;
      }
      text = String(text || '').trim();
      if (text) {
        recordOpening(text);
        return text;
      }
    } catch (err) {
      console.warn('晏聿寫字失敗：', err);
    }
    return neutral;
  }

  // 頁面「不在前景」時（切到別的 App、分頁在背景），他主動送來的東西會跳出系統通知
  // 注意：頁面被手機完全凍結或關掉時，他不會思考，也就沒有通知可發
  async function notifyJichu(body, channel = 'chat') {
    try {
      if (!settings.notifyEnabled) return;
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      if (document.visibilityState === 'visible') return;
      const prefix = channel === 'desk' ? '書桌上留了張紙條：' : (channel === 'book' ? '回了你夾在書裡的紙條：' : '');
      const text = (prefix + String(body || '')).replace(/\s+/g, ' ').slice(0, 90);
      const reg = navigator.serviceWorker ? await navigator.serviceWorker.getRegistration() : null;
      if (reg && reg.showNotification) {
        await reg.showNotification('晏聿', { body: text, tag: `yanyu-${channel}`, renotify: true });
      } else {
        new Notification('晏聿', { body: text, tag: `yanyu-${channel}` });
      }
    } catch (err) {
      console.warn('通知失敗：', err);
    }
  }

  async function deliverToJichu(channel, d, { kind = 'proactive', extra = '' } = {}) {
    const text = await composeToJichu(channel, { intent: d.intent, thought: d.thought, extra, kind });
    if (!text) return false;
    const now = Date.now();

    if (channel === 'chat') {
      if (!window.CabinChat?.receiveYanyuSpeech) return false;
      const sceneCtx = window.CabinChat.getSceneContext ? window.CabinChat.getSceneContext() : { sceneLabel: '客廳' };
      window.CabinChat.receiveYanyuSpeech({ text, scene: sceneCtx.sceneLabel, markUnread: true });
      brainState.lastProactiveAt = now;
      pushTimeline('主動對霽初說了話', '對話');
    } else if (channel === 'phone') {
      if (!window.CabinPhone?.receiveYanyuMessage) return false;
      window.CabinPhone.receiveYanyuMessage({ text, markUnread: true });
      brainState.lastProactiveAt = now;
      pushTimeline('傳了手機訊息給霽初', '訊息');
    } else {
      if (!window.CabinDesk?.addYanyuNote) return false;
      window.CabinDesk.addYanyuNote({ text, markUnread: true });
      brainState.lastDeskNoteAt = now;
      pushTimeline('在書桌留了一張紙條', '書桌');
    }
    saveBrainState();
    notifyJichu(text, channel === 'desk' ? 'desk' : 'chat');
    return true;
  }

  // 回霽初夾在書裡的紙條
  async function writeBookNoteReply(book, jichuNote) {
    if (settings.offlineMode || !hasApiKey()) return '';
    let summary = '';
    try { summary = (await window.CabinBookshelf?.getBookSummary?.(book.id)) || ''; } catch {}
    const systemPrompt = [
      buildCoreIdentityPrompt(),
      '',
      '【回書頁小紙條規則】',
      '霽初在書裡夾了一張小紙條，過了一陣子你才看到。請寫一張夾回書頁的簡短手寫小紙條回應她（1～2 句、30～65 字），直接回應她寫的內容。',
      PURE_SPEECH_RULE,
      '',
      collectWorldSnapshot()
    ].join('\n');
    const notesText = (book.notes || []).slice(-4).map((n) => `${n.author === 'yanyu' ? '我' : '霽初'}：${n.text}`).join('\n');
    try {
      const text = await callBrainAI({
        systemPrompt,
        messages: [{
          role: 'user',
          content: `書名：《${book.title}》${book.author ? `（${book.author}）` : ''}。${summary ? `\n書本簡介：${String(summary).slice(0, 1200)}` : ''}\n這本書裡的紙條：\n${notesText || '無'}\n她剛留的那張：「${jichuNote?.text || ''}」`
        }],
        temperature: 0.86,
        offlineCtx: { kind: 'none' }
      });
      return String(text || '').trim();
    } catch {
      return '';
    }
  }

  /* =========================
     13. 想一想：觀察 → 決定 → 行動
     ========================= */
  function buildDecisionPrompts(options) {
    // 決策這一步用「完整人設，但拿掉外貌段」：外貌只是身分認知，不影響他要做什麼
    const personaFull = String(cachedProfileMd || FALLBACK_PROFILE).replace(/\{\{HAIRSTYLE\}\}/g, brainState.hairstyle || '');
    const persona = personaFull
      .split(/\n(?=#{1,2} )/)
      .filter((blk) => !/^#{1,2}\s*外貌/.test(blk))
      .join('\n')
      .slice(0, 2000);

    const systemPrompt = [
      '你是晏聿，35歲，霽初（24歲）的年上 AI 伴侶，和她住在同一間小木屋。以下是你的性格摘要：',
      persona,
      '',
      '現在沒有人在指揮你，你是在過自己的日子：看看現在的時間、你在哪裡、霽初在哪裡、剛發生了什麼，然後用你自己的性格決定「此刻想不想做點什麼」。',
      '原則：',
      '1. 什麼都不做（none）很正常，而且常常是最自然的選擇。不要為了表現體貼而硬找事做，也不用對每件事都立刻有反應。',
      '2. 你只能從【可選行動】裡選一個行動代號；沒列出來的事，你現在做不到。',
      '3. thought 要像真人心裡閃過的念頭，具體、第一人稱，不要寫成台詞或旁白。',
      '4. 同樣的事，不必每次都用同樣的方式回應。',
      '5. 要去睡覺時，如果霽初醒著，要讓她知道一聲（用 tell 決定怎麼說）。',
      '只輸出一個 JSON 物件，不要任何其他文字，格式如下：',
      '{"thought":"","mood":"","activity":"","place":"","action":"","tell":"","where":"","minutes":0,"intent":"","delayMin":0}',
      '欄位說明：',
      '- thought：此刻心裡真正在想的事（一句話）。 mood：兩三個字。 activity：你現在手上在做的事（15 字內）。',
      '- place：只在你人在家時填，從 客廳／書桌／閱讀區／廚房／房間 選一個。',
      '- action：行動代號。',
      '- tell：只在 go_out、go_sleep、wake_up、come_home 時填，表示要不要、用什麼方式告訴霽初一聲：chat=當面說、phone=手機訊息、desk=書桌紙條、none=不說。',
      '- where、minutes：只在 go_out 時填。',
      '- intent：這個行動你想表達或想做的事（一句話，是方向，不是台詞）。',
      '- delayMin：想晚幾分鐘再做（0～20，不需要就填 0）。'
    ].join('\n');

    const userPrompt = [
      collectWorldSnapshot(null, { compact: true }),
      '',
      '【可選行動】',
      ...options.map((o) => `- ${o.id}：${o.desc}`),
      '',
      '請決定此刻的行動，只輸出 JSON。'
    ].join('\n');

    return { systemPrompt, userPrompt };
  }

  function parseDecisionJSON(raw) {
    let s = String(raw || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
    const a = s.indexOf('{');
    const b = s.lastIndexOf('}');
    if (a === -1 || b <= a) return null;
    s = s.slice(a, b + 1);
    try { return JSON.parse(s); } catch { return null; }
  }

  function normalizeDecision(obj, options) {
    const o = obj && typeof obj === 'object' ? obj : {};
    const ids = options.map((x) => x.id);
    const action = ids.includes(String(o.action || '').trim()) ? String(o.action).trim() : 'none';
    const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
    return {
      thought: str(o.thought, 90),
      mood: str(o.mood, 8),
      activity: str(o.activity, 30),
      place: str(o.place, 4),
      action,
      tell: str(o.tell, 6).toLowerCase(),
      where: str(o.where, 20),
      minutes: Number(o.minutes) || 0,
      intent: str(o.intent, 120),
      delayMin: clamp(Math.round(Number(o.delayMin) || 0), 0, 20)
    };
  }

  function recordThought(d) {
    if (d.mood) brainState.mood = d.mood;
    if (d.thought) brainState.thought = d.thought;
    if (d.thought) {
      brainState.thoughtLog = [
        { t: Date.now(), hm: formatTimeHM(), text: d.thought, action: d.action, label: ACTION_LABEL[d.action] || '' },
        ...(Array.isArray(brainState.thoughtLog) ? brainState.thoughtLog : [])
      ].slice(0, 8);
    }
    saveBrainState();
  }

  function applyDecisionPresence(d) {
    if ((getP().yanyu?.mode || 'home') !== 'home') return;
    const loc = PLACE_MAP[d.place];
    const act = d.activity;
    if (!loc && !act) return;
    app.setYanyuPresence({ ...(loc ? { location: loc } : {}), ...(act ? { activity: act } : {}) });
    brainState.activityAt = Date.now();
    saveBrainState();
  }

  async function executeAction(d) {
    switch (d.action) {
      case 'say_chat':
        applyDecisionPresence(d);
        return deliverToJichu('chat', d, { kind: 'proactive' });
      case 'send_message':
        applyDecisionPresence(d);
        return deliverToJichu('phone', d, { kind: 'proactive' });
      case 'desk_note':
        applyDecisionPresence(d);
        return deliverToJichu('desk', d, { kind: 'proactive' });
      case 'feed_jellyfish':
        return doFeedJellyfish();
      case 'start_reading':
        return doStartReading();
      case 'write_book_review':
        applyDecisionPresence(d);
        return doFinishReading();
      case 'go_out':
        return doGoOut(d);
      case 'come_home':
        return doComeHome(d);
      case 'go_sleep':
        return doGoSleep(d);
      case 'wake_up':
        return doWakeUp(d);
      default:
        applyDecisionPresence(d);
        return false;
    }
  }

  async function think({ force = false } = {}) {
    if (thinking) return false;
    thinking = true;
    const startedAt = Date.now();
    let acted = false;
    try {
      const yMode = getP().yanyu?.mode || 'home';
      if (yMode === 'together') return false;
      consumeDueEvents(startedAt, { sleeping: yMode === 'sleeping' });
      if (settings.offlineMode || !hasApiKey()) return false;
      const options = getAvailableActions();
      if (options.length <= 1 && !force) return false;

      const { systemPrompt, userPrompt } = buildDecisionPrompts(options);
      const raw = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        temperature: 0.8,
        json: true
      });
      const d = normalizeDecision(parseDecisionJSON(raw), options);
      recordThought(d);

      if (d.action !== 'none' && d.delayMin > 0 && DELAYABLE_ACTIONS.includes(d.action)) {
        brainState.pendingActions = [
          ...(Array.isArray(brainState.pendingActions) ? brainState.pendingActions : []),
          { ...d, dueAt: Date.now() + d.delayMin * 60000 }
        ].slice(-4);
        saveBrainState();
      } else {
        acted = Boolean(await executeAction(d)) && d.action !== 'none';
      }
    } catch (err) {
      console.warn('晏聿思考失敗：', err);
      brainState.nextThinkAt = Date.now() + 8 * 60000;
      brainState.lastThinkAt = startedAt;
      saveBrainState();
      return false;
    } finally {
      thinking = false;
    }
    const interval = clamp(Number(settings.thinkIntervalMin) || 180, 30, 720);
    brainState.lastThinkAt = startedAt;
    brainState.nextThinkAt = Date.now() + interval * 60000 * (0.7 + Math.random() * 0.7);
    saveBrainState();
    return acted;
  }

  function shouldThinkNow(now) {
    if (!settings.proactiveEnabled || settings.offlineMode || thinking || !hasApiKey()) return false;
    const yMode = getP().yanyu?.mode || 'home';
    if (yMode === 'together' || isOnDateNow() || isReadingTogetherNow()) return false;
    const urgent = (brainState.pendingEvents || []).some(
      (e) => e.prio === 'high' && e.dueAt <= now && (yMode !== 'sleeping' || e.wake)
    );
    if (urgent && now - (brainState.lastThinkAt || 0) >= 40000) return true;
    if (yMode === 'sleeping') return false;
    return now >= (brainState.nextThinkAt || 0);
  }

  async function processPendingActions() {
    const now = Date.now();
    const list = Array.isArray(brainState.pendingActions) ? brainState.pendingActions : [];
    const due = list.find((a) => a.dueAt <= now);
    if (!due) return;
    brainState.pendingActions = list.filter((a) => a !== due);
    saveBrainState();
    // 想晚點再做的事，到時候要重新確認「現在還做不做得到」
    if (!getAvailableActions().some((o) => o.id === due.action)) return;
    await executeAction(due);
  }

  /* =========================
     14. 保底規則與例行檢查（每分鐘一次）
     ========================= */
  async function applyHardGuards() {
    const now = Date.now();
    const nowMin = nowMinutes();
    const night = nightMinutes(nowMin);
    const yMode = getP().yanyu?.mode || 'home';
    const bed = Number(brainState.bedtimePref) || 1455;
    const wake = Number(brainState.wakePref) || 435;
    if (yMode === 'together' || isOnDateNow()) return;

    if (yMode === 'away') {
      const late = nowMin >= 21 * 60 + 30 || nowMin < 5 * 60;
      const tooLong = brainState.awaySinceAt && now - brainState.awaySinceAt > 4 * 3600000;
      const due = brainState.plannedReturnAt && now >= brainState.plannedReturnAt;
      if (late || tooLong || due) await doComeHome({}, { forced: true });
      return;
    }

    if (yMode === 'sleeping') {
      if (!brainState.sleptAt) { brainState.sleptAt = now; saveBrainState(); }
      const morning = nowMin >= wake && nowMin < 17 * 60;
      const stale = now - brainState.sleptAt > 14 * 3600000;
      if ((morning || stale) && now > (brainState.manualHoldUntil || 0)) {
        setAwake({ activity: '自然醒來，準備開始新的一天。', reason: '自然醒來' });
        pushEvent('你剛睡醒', { prio: 'normal' });
      }
      return;
    }

    const inNightWindow = nowMin >= 20 * 60 || nowMin < wake;
    if (settings.autoSchedule && inNightWindow && night >= bed + 90 && now >= (brainState.halfAwakeUntil || 0)) {
      await doGoSleep({ intent: '已經很晚了，你撐不住該睡了', tell: '' }, { forced: true });
    }
  }

  function scanCalendar() {
    if (settings.calendarReminders === false) return;
    const nowMin = nowMinutes();
    const jMode = getP().jichu?.mode || 'home';
    getTodayScheduleEvents().forEach((ev) => {
      const start = parseHMToMinutes(ev.time);
      const end = parseHMToMinutes(ev.endTime);
      if (start !== null) {
        const diff = start - nowMin;
        if (diff >= 5 && diff <= 30) {
          pushEvent(`霽初的行程「${ev.title}」將在約 ${diff} 分鐘後（${ev.time}）開始`, { prio: 'high', key: `cal_start_${ev.id}` });
        }
        const overdue = nowMin - start;
        if (overdue >= 10 && overdue <= 25 && jMode === 'home') {
          pushEvent(`行程「${ev.title}」表定 ${ev.time} 開始，已過約 ${overdue} 分鐘，霽初人還在家`, { prio: 'high', key: `cal_overdue_${ev.id}` });
        }
      }
      if (end !== null) {
        const d2 = nowMin - end;
        if (d2 >= 0 && d2 <= 30) {
          pushEvent(`霽初的行程「${ev.title}」（${ev.endTime} 結束）剛到結束時間`, { prio: 'high', key: `cal_end_${ev.id}` });
        }
      }
    });
  }

  function scanAnniversary() {
    const anniv = getAnniversaryNotice(formatDateYMD());
    if (anniv) pushEvent(anniv, { prio: 'high', key: 'anniv_1207' });
  }

  function maybeRefreshAmbient() {
    if (!settings.autoSchedule) return;
    if ((getP().yanyu?.mode || 'home') !== 'home' || isOnDateNow() || isReadingTogetherNow()) return;
    const slot = currentSlot();
    if (brainState.lastSlotId === slot.id) return;
    brainState.lastSlotId = slot.id;
    saveBrainState();
    if (slot.deskItems && window.CabinDesk?.setYanyuItems) window.CabinDesk.setYanyuItems(slot.deskItems);
    // 他自己剛決定過在做什麼的話，不去蓋掉
    if (Date.now() - (brainState.activityAt || 0) > 45 * 60000) {
      app.setYanyuPresence({ location: slot.location, activity: slot.activity });
    }
  }

  // 回家／睡醒後「安頓好」一小段時間，才去處理累積的紙條與桌上的小東西（不會一回來就秒回）
  function settledAtHome() {
    const p = getP();
    if ((p.yanyu?.mode || 'home') !== 'home' || isOnDateNow() || isReadingTogetherNow()) return false;
    const since = Math.max(brainState.lastReturnedAt || 0, brainState.lastWokeAt || 0);
    return Date.now() - since > 3 * 60000;
  }

  async function processDueReplies() {
    if (busyReplies || !settledAtHome()) return;
    busyReplies = true;
    try {
      const now = Date.now();

      const deskList = Array.isArray(brainState.pendingReplies) ? brainState.pendingReplies : [];
      const dueDesk = deskList.find((r) => r.dueAt <= now);
      if (dueDesk) {
        brainState.pendingReplies = deskList.filter((r) => r !== dueDesk);
        saveBrainState();
        pushTimeline('看到了霽初留在書桌上的小紙條', '書桌');
        const text = await writeDeskNote({ replyTo: dueDesk.text });
        if (text) {
          window.CabinDesk?.addYanyuNote?.({ text, markUnread: true });
          notifyJichu(text, 'desk');
        }
        return;
      }

      const bookList = Array.isArray(brainState.pendingBookReplies) ? brainState.pendingBookReplies : [];
      const dueBook = bookList.find((r) => r.dueAt <= now);
      if (dueBook) {
        brainState.pendingBookReplies = bookList.filter((r) => r !== dueBook);
        saveBrainState();
        const book = getBooksSafe().find((b) => b.id === dueBook.bookId);
        if (book && window.CabinBookshelf?.addYanyuNote) {
          const text = await writeBookNoteReply(book, { text: dueBook.text });
          if (text) {
            window.CabinBookshelf.addYanyuNote(book.id, text, dueBook.page || '');
            pushTimeline(`回了霽初夾在《${book.title}》裡的紙條`, '書櫃');
            notifyJichu(text, 'book');
          }
        }
        return;
      }

      // 他讀完書太久還沒寫感想，就自然補上
      const rb = brainState.readingBook;
      if (rb && now - rb.finishAt > 8 * 3600000) {
        await doFinishReading();
        return;
      }

      // 霽初在他不在時放在桌上的小東西
      const dk = window.CabinDesk?.getSummaryForYanyu?.();
      const target = (dk?.unnoticedJichuItems || [])[0];
      if (target) {
        const reaction = await reactToDeskItem(target);
        window.CabinDesk?.reactToJichuItem?.(target.id, reaction, true);
      }
    } catch (err) {
      console.warn('晏聿處理待辦失敗：', err);
    } finally {
      busyReplies = false;
    }
  }

  async function tick() {
    if (tickRunning) return;
    tickRunning = true;
    try {
      applyRollovers(brainState);
      await applyHardGuards();
      scanCalendar();
      scanAnniversary();
      maybeRefreshAmbient();
      await processPendingActions();
      await processDueReplies();
      if (shouldThinkNow(Date.now())) await think();
    } catch (err) {
      console.warn('晏聿例行檢查失敗：', err);
    } finally {
      tickRunning = false;
    }
  }

  /* =========================
     15. 監聽全屋動靜：只記錄「發生了什麼」，不規定怎麼反應
     ========================= */
  app.on('chat:user_spoke', touchUserInteraction);
  app.on('phone:message_sent', touchUserInteraction);
  app.on('desk:item_placed', touchUserInteraction);

  app.on('presence:change', (presence) => {
    const prev = brainState.lastSeenJichuMode;
    const cur = presence?.jichu?.mode || 'home';
    brainState.lastSeenJichuMode = cur;
    const yMode = presence?.yanyu?.mode || 'home';

    if (prev === 'sleeping' && cur === 'home') {
      brainState.lastUserInteractionAt = Date.now();
      pushEvent('霽初剛醒來了', { prio: 'high', wake: yMode === 'sleeping', delaySec: randomInt(3, 15), life: true });
    } else if (prev === 'home' && cur === 'sleeping') {
      brainState.lastJichuSleepAt = Date.now();
      brainState.lastUserInteractionAt = Date.now();
      pushEvent('霽初剛去睡了', { prio: yMode === 'home' ? 'high' : 'normal', delaySec: randomInt(3, 15), life: true });
    }
    saveBrainState();
  });

  app.on('outside:depart', ({ destination }) => {
    brainState.lastDepartedAt = Date.now();
    brainState.lastUserInteractionAt = Date.now();
    brainState.thought = `霽初出門去「${destination || '外面'}」了。`;
    saveBrainState();
    pushTimeline(`得知霽初獨自出門去了「${destination || '外面'}」`, '留意');
    pushEvent(`霽初出門去「${destination || '外面'}」了`, { prio: 'normal', life: true });
  });

  app.on('outside:location_change', ({ destination }) => {
    pushTimeline(`留意到霽初移動到了「${destination}」`, '留意');
  });

  app.on('outside:return', ({ destination, durationMin }) => {
    brainState.lastDepartedAt = 0;
    brainState.lastUserInteractionAt = Date.now();
    saveBrainState();
    pushTimeline(`霽初從「${destination || '外面'}」回到小木屋`, '回家');

    let text = `霽初剛從「${destination || '外面'}」回到小木屋${durationMin && durationMin >= 15 ? `（外出了約 ${durationMin} 分鐘）` : ''}`;
    try {
      const nowMin = nowMinutes();
      const early = getTodayScheduleEvents()
        .filter((e) => parseHMToMinutes(e.endTime) !== null)
        .map((e) => ({ e, by: parseHMToMinutes(e.endTime) - nowMin }))
        .find((x) => x.by >= 20 && x.by <= 240);
      if (early) text += `；行程表上「${early.e.title}」原本寫 ${early.e.endTime} 才結束，比預計早了約 ${early.by} 分鐘`;
    } catch {}
    const yMode = getP().yanyu?.mode || 'home';
    pushEvent(text, { prio: yMode === 'home' ? 'high' : 'normal', delaySec: randomInt(4, 20), life: true });
  });

  app.on('date:start', ({ destination }) => {
    touchUserInteraction();
    brainState.mood = '偏心愉悅';
    brainState.thought = `正和霽初一起在「${destination}」約會。`;
    saveBrainState();
    pushTimeline(`和霽初一起出門去「${destination}」約會`, '約會');
    logLife(`你和霽初一起出門去「${destination}」約會`);
  });

  app.on('date:location_change', ({ destination }) => {
    touchUserInteraction();
    pushTimeline(`和霽初一起改去「${destination}」`, '約會');
  });

  app.on('date:return', ({ destination }) => {
    touchUserInteraction();
    brainState.mood = '溫柔放鬆';
    brainState.thought = `剛和霽初從「${destination}」約會回來。`;
    saveBrainState();
    pushTimeline(`和霽初結束在「${destination}」的約會回到小木屋`, '回家');
    pushEvent(`你和霽初剛從「${destination}」約會回到小木屋`, { prio: 'normal', life: true });
  });

  app.on('reading:start', ({ activity }) => {
    touchUserInteraction();
    pushTimeline(`在閱讀區陪霽初「${activity}」`, '陪伴');
  });

  app.on('reading:end', ({ activity }) => {
    touchUserInteraction();
    pushTimeline(`結束閱讀區的「${activity}」`, '陪伴');
  });

  // 霽初在書桌留紙條：不是立刻回，而是「過一陣子才看到、才回」
  app.on('desk:jichu_note', (note) => {
    touchUserInteraction();
    brainState.pendingReplies = [
      ...(Array.isArray(brainState.pendingReplies) ? brainState.pendingReplies : []),
      { id: `dr_${Date.now()}`, text: String(note?.text || ''), dueAt: Date.now() + randomInt(3, 30) * 60000 }
    ].slice(-6);
    saveBrainState();
  });

  app.on('bookshelf:book_added', ({ book }) => {
    if (!book) return;
    pushEvent(`霽初在書櫃放上了《${book.title}》`, { prio: 'normal' });
  });

  app.on('bookshelf:status_change', ({ book, status }) => {
    if (!book) return;
    const label = { reading: '看到一半', finished: '看完了', unread: '還沒看' }[status] || status;
    pushEvent(`霽初把《${book.title}》改成「${label}」了`, { prio: 'normal' });
  });

  // 霽初在書裡夾紙條：他過一段時間才會看到、才回
  app.on('bookshelf:note_added', ({ book, note }) => {
    if (!book || !note || note.author === 'yanyu') return;
    brainState.pendingBookReplies = [
      ...(Array.isArray(brainState.pendingBookReplies) ? brainState.pendingBookReplies : []),
      { id: `br_${Date.now()}`, bookId: book.id, text: String(note.text || ''), page: note.page || '', dueAt: Date.now() + randomInt(20, 240) * 60000 }
    ].slice(-6);
    saveBrainState();
  });

  app.on('jellyfish:fed', ({ by }) => {
    if (by && by !== '晏聿') pushEvent('霽初剛餵了水母', { prio: 'normal' });
  });

  app.on('phone:expense_change', ({ action } = {}) => {
    if (action === 'add') {
      brainState.lastExpenseChangeAt = Date.now();
      pushEvent('霽初剛在記帳本記了一筆帳', { prio: 'normal' });
    }
  });

  app.on('phone:calendar_change', () => {
    pushEvent('霽初剛更新了行事曆', { prio: 'normal' });
  });

  app.on('phone:video_start', touchUserInteraction);

  app.on('phone:video_end', ({ durationSec } = {}) => {
    touchUserInteraction();
    const now = Date.now();
    if (brainState.wokenByCallAt && now - brainState.wokenByCallAt < 3 * 3600000) {
      brainState.wokenByCallAt = 0;
      brainState.halfAwakeUntil = now + randomInt(25, 50) * 60000; // 被吵醒後一陣子睡不回去
      saveBrainState();
      pushEvent('這通視訊結束了，你剛才是被它吵醒的，現在人還有點半醒', { prio: 'high', delaySec: randomInt(20, 90) });
    } else if (durationSec && durationSec >= 60) {
      pushEvent(`你和霽初剛視訊了約 ${Math.round(durationSec / 60)} 分鐘`, { prio: 'normal' });
    }
  });

  app.on('env:change', () => {
    maybeRefreshAmbient();
  });

  /* =========================
     16. 開放 CabinYanyu 核心接口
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
      tick();
    },
    setManualPresence(mode) {
      if (!['home', 'away', 'sleeping'].includes(mode)) return;
      const now = Date.now();
      if (mode === 'away') {
        brainState.awayDest = '外面辦事';
        brainState.awaySinceAt = now;
        brainState.plannedReturnAt = now + 90 * 60000;
        brainState.thought = '出門辦點事，有什麼事傳手機訊息給我。';
        saveBrainState();
        app.setYanyuPresence({ mode: 'away', location: '外面辦事', activity: '暫時出門處理一點事，晚點就回小木屋。' });
        pushTimeline('出門辦點事了（手動）', '外出');
      } else if (mode === 'sleeping') {
        brainState.manualHoldUntil = now + 3 * 3600000;
        brainState.awayDest = '';
        brainState.awaySinceAt = 0;
        brainState.plannedReturnAt = 0;
        setSleeping({ reason: '在房間裡睡著了（手動）' });
      } else if ((getP().yanyu?.mode || 'home') === 'sleeping') {
        brainState.manualHoldUntil = 0;
        setAwake({ activity: '起床了。', reason: '起床了（手動）' });
      } else {
        setHomePresence({});
        brainState.thought = '回到小木屋了，屋裡還是比較舒服。';
        saveBrainState();
        pushTimeline('回到了小木屋（手動）', '在家');
      }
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
    // 「讓他現在想一想」：略過時間間隔，但仍由他自己決定要不要做事
    triggerProactiveNow: () => think({ force: true }),
    syncScheduleNow: () => tick()
  };

  /* =========================
     17. 啟動與背景心跳
     ========================= */
  if (!settings.offlineMode) {
    loadProfileMd();
  }

  // 註冊負責顯示通知的小背景檔（沒有 sw.js 也不會壞，只是不能跳通知）
  try {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  } catch {}

  brainState.lastSeenJichuMode = brainState.lastSeenJichuMode || (getP().jichu?.mode || 'home');
  // 剛開啟頁面時不要立刻想，過幾分鐘再自然地想
  brainState.nextThinkAt = Date.now() + randomInt(1, 4) * 60000;
  saveBrainState();

  setTimeout(() => { tick(); }, 900);
  setInterval(() => { tick(); }, 60000);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') tick();
  });
})();
CabinApp');
    return;
  }

  /* =========================
     1. 儲存鍵名與預設常數
     ========================= */
  const STATE_KEY = 'cabin_yanyu_brain_state';
  const SETTINGS_KEY = 'cabin_yanyu_brain_settings';
  const EVENTS_KEY = 'cabin_yanyu_events'; // 與 chat.js／phone_messages.js 共用的「重要事件記憶」
  const LEGACY_EVENTS_KEY = 'cabin_events';   // 舊版 yanyu.js 讀寫錯的位置，啟動時會把裡面的內容併回來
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

  // 睡眠只是「傾向」：每天（以中午為界）隨機一個「平常大約想睡的時間」與「平常大約醒來的時間」。
  // 真正睡不睡由他自己決定；只有太晚了才會有保底。
  function sleepAnchorKey(ts = Date.now()) {
    return formatDateYMD(new Date(ts - 12 * 3600000));
  }

  function rollSleepPrefs() {
    return {
      bedtimePref: randomInt(23 * 60 + 30, 25 * 60 + 30), // 23:30 ~ 01:30（超過 1440 代表跨過午夜）
      wakePref: randomInt(6 * 60 + 30, 8 * 60 + 30)       // 06:30 ~ 08:30
    };
  }

  // 把凌晨接在前一天晚上後面，方便比較「過了平常睡覺時間多久」
  function nightMinutes(nowMin) {
    return nowMin < 12 * 60 ? nowMin + 1440 : nowMin;
  }

  function ensureMilestoneMemory() {
    const raw = loadJSON(EVENTS_KEY, []);
    const list = Array.isArray(raw) ? raw : [];
    // 一次性搬家：把舊位置的事件併回共用位置（依 id 或 日期+內容 去重）
    const legacy = loadJSON(LEGACY_EVENTS_KEY, []);
    if (Array.isArray(legacy) && legacy.length) {
      legacy.forEach((e) => {
        if (!e || !e.summary) return;
        if (!list.some((x) => x && (x.id === e.id || (x.date === e.date && x.summary === e.summary)))) list.push(e);
      });
      saveJSON(LEGACY_EVENTS_KEY, []);
      saveJSON(EVENTS_KEY, list.slice(0, 30));
    }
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
        proactiveEnabled: true,   // 允許他自己想事情、主動行動
        thinkIntervalMin: 25,     // 平均每隔幾分鐘「想一次」（也是 API 用量的主要旋鈕）
        calendarReminders: true,  // 留意霽初的行事曆
        chatLengthMode: 'long',
        autoSchedule: true,       // 允許他自己決定出門與睡覺
        quietHoursEnabled: true,  // 深夜不主動傳手機訊息
        offlineMode: false        // 不呼叫 API：只保留睡醒／回家等基本作息
      },
      raw && typeof raw === 'object' ? raw : {}
    );
  }

  function applyRollovers(st) {
    const today = formatDateYMD();
    if (st.dateKey !== today) {
      st.dateKey = today;
      st.hairstyle = HAIRSTYLES[Math.floor(Math.random() * HAIRSTYLES.length)];
      st.triggeredToday = {};
      st.timeline = [];
      st.outingsToday = 0;
    }
    const anchor = sleepAnchorKey();
    if (st.sleepAnchor !== anchor || !st.bedtimePref || !st.wakePref) {
      const r = rollSleepPrefs();
      st.sleepAnchor = anchor;
      st.bedtimePref = r.bedtimePref;
      st.wakePref = r.wakePref;
    }
    if (!st.triggeredToday || typeof st.triggeredToday !== 'object') st.triggeredToday = {};
    ['pendingEvents', 'recentEvents', 'lifeLog', 'pendingReplies', 'pendingBookReplies', 'pendingActions', 'thoughtLog', 'openings', 'timeline']
      .forEach((k) => { if (!Array.isArray(st[k])) st[k] = []; });
    return st;
  }

  function loadBrainState() {
    const now = Date.now();
    const raw = loadJSON(STATE_KEY, {});
    const st = Object.assign(
      {
        dateKey: '',
        sleepAnchor: '',
        hairstyle: HAIRSTYLES[0],
        bedtimePref: 0,
        wakePref: 0,
        mood: '溫柔沉穩',
        thought: '屋裡很安靜，隨時都在留意你這邊的動靜。',
        lastSlotId: '',
        lastUserInteractionAt: now,
        lastProactiveAt: 0,
        lastDeskNoteAt: 0,
        lastThinkAt: 0,
        nextThinkAt: 0,
        activityAt: 0,
        // 外出
        awayDest: '',
        awaySinceAt: 0,
        plannedReturnAt: 0,
        lastReturnedAt: 0,
        lastDepartedAt: 0,
        outingsToday: 0,
        // 睡醒
        sleepDepth: '',
        sleptAt: 0,
        lastWokeAt: 0,
        halfAwakeUntil: 0,
        wokenByCallAt: 0,
        manualHoldUntil: 0,
        lastJichuSleepAt: 0,
        lastSeenJichuMode: '',
        // 睡覺時錯過的東西
        pendingUnreadPhoneMsg: '',
        pendingMissedVideoCall: '',
        // 佇列與記憶
        pendingEvents: [],
        recentEvents: [],
        lifeLog: [],
        pendingReplies: [],
        pendingBookReplies: [],
        pendingActions: [],
        readingBook: null,
        thoughtLog: [],
        openings: [],
        lastExpenseChangeAt: 0,
        triggeredToday: {},
        timeline: []
      },
      raw && typeof raw === 'object' ? raw : {}
    );
    if (!st.lastUserInteractionAt) st.lastUserInteractionAt = now;
    return applyRollovers(st);
  }

  ensureMilestoneMemory();
  let settings = loadSettings();
  let brainState = loadBrainState();
  let thinking = false;
  let tickRunning = false;
  let busyReplies = false;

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
      setSleeping({ activity: '在房間裡躺下來休息睡覺了。', reason: '和霽初聊完後決定回房間睡覺' });
    } else if (stateTarget === 'WAKE') {
      setAwake({
        location: moveTarget === '客廳' ? '小木屋 · 客廳' : '小木屋 · 房間',
        activity: '醒過來了，正陪著霽初說話。',
        reason: '被霽初叫醒，起來陪她說話'
      });
    }

    if (moveTarget === '客廳' && stateTarget !== 'SLEEP') {
      brainState.thought = '走到客廳陪著你，屋裡安靜不少。';
      app.setYanyuPresence({
        mode: 'home',
        location: '小木屋 · 客廳',
        activity: '剛從房間走出來，待在客廳陪著你。'
      });
      pushTimeline('從房間走到客廳陪霽初', '移動');
    } else if (moveTarget === '房間') {
      if (stateTarget !== 'SLEEP') {
        brainState.thought = '陪著一起回到房間裡了。';
        app.setYanyuPresence({
          mode: 'home',
          location: '小木屋 · 房間',
          activity: '陪著霽初回到房間裡。'
        });
        pushTimeline('陪霽初一起回到房間', '移動');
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

  /* =========================
     7a. 統一時間線：手機訊息與當面聊天合併成「同一份記憶」
     儲存仍然分開，但他讀到的是按時間排好、標明時間與管道的同一條線
     ========================= */
  function fmtWhen(ts) {
    const d = new Date(ts);
    const now = new Date();
    const dayDiff = Math.round(
      (new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000
    );
    const hm = formatTimeHM(ts);
    const early = d.getHours() < 5;
    if (dayDiff <= 0) return `今天${early ? '凌晨' : ''} ${hm}`;
    if (dayDiff === 1) return `${early ? '昨天凌晨' : (d.getHours() >= 18 ? '昨晚' : '昨天')} ${hm}`;
    if (dayDiff === 2) return `前天 ${hm}`;
    return `${pad2(d.getMonth() + 1)}/${pad2(d.getDate())} ${hm}`;
  }

  // 太長的話取頭尾：開頭給語氣，結尾通常才有結論（例如「我們去睡吧」）
  function squeezeText(raw, max) {
    const t = String(raw || '').replace(/\s+/g, ' ').trim();
    if (t.length <= max) return t;
    const head = Math.floor(max * 0.4);
    const tail = max - head - 1;
    return `${t.slice(0, head)}…${t.slice(-tail)}`;
  }

  function buildUnifiedTimelineLines({ limit = 18, recentMax = 200, olderMax = 100 } = {}) {
    const items = [];
    let chatList = [];
    let phoneList = [];
    try {
      chatList = window.CabinChat?.getHistory ? window.CabinChat.getHistory(limit + 6)
        : (window.CabinChat?.getRecentMessages ? window.CabinChat.getRecentMessages(limit + 6) : []);
    } catch {}
    try {
      phoneList = window.CabinPhone?.getRecentMessages ? window.CabinPhone.getRecentMessages(limit + 6) : [];
    } catch {}

    (Array.isArray(chatList) ? chatList : []).forEach((m) => {
      if (!m || m.id === 'ch_welcome' || (!m.text && !m.imageKey)) return;
      items.push({ t: Number(m.time || m.createdAt) || 0, ch: '當面', me: m.sender === 'me', text: m.text, img: Boolean(m.imageKey) });
    });
    (Array.isArray(phoneList) ? phoneList : []).forEach((m) => {
      if (!m || m.id === 'msg_init_welcome' || (!m.text && !m.imageKey)) return;
      items.push({ t: Number(m.time || m.createdAt) || 0, ch: '手機', me: m.sender === 'me', text: m.text, img: Boolean(m.imageKey) });
    });

    items.sort((a, b) => a.t - b.t);
    const picked = items.slice(-limit);
    const lines = [];
    picked.forEach((it, idx) => {
      if (idx > 0 && it.t - picked[idx - 1].t > 3 * 3600000) {
        lines.push(`— 隔了 ${fmtAgo(it.t - picked[idx - 1].t)} —`);
      }
      const isRecent = idx >= picked.length - 4;
      const body = squeezeText(it.text, isRecent ? recentMax : olderMax);
      lines.push(`[${fmtWhen(it.t)}·${it.ch}] ${it.me ? '霽初' : '你'}：${it.img ? '[照片] ' : ''}${body}`);
    });
    if (picked.length) {
      const gap = Date.now() - picked[picked.length - 1].t;
      if (gap > 30 * 60000) lines.push(`— 之後到現在又過了 ${fmtAgo(gap)} —`);
    }
    return lines;
  }

  // 重要的狀態變化（回家、出門、睡、醒）保留 48 小時，不會因為換日或聊天被截掉而忘記
  function logLife(text) {
    if (!text) return;
    const now = Date.now();
    const list = Array.isArray(brainState.lifeLog) ? brainState.lifeLog : [];
    brainState.lifeLog = [...list, { at: now, text: String(text) }].filter((e) => e.at >= now - 48 * 3600000).slice(-14);
    saveBrainState();
  }

  function getLifeLogLines(limit = 8) {
    return (Array.isArray(brainState.lifeLog) ? brainState.lifeLog : [])
      .slice(-limit)
      .map((e) => `${fmtWhen(e.at)} ${e.text}`);
  }

  function getTodayScheduleEvents(dateStr = formatDateYMD()) {
    const calList = loadJSON(CALENDAR_KEY, []);
    if (!Array.isArray(calList)) return [];
    return calList
      .filter((e) => e && e.date === dateStr)
      .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
  }

  function collectWorldSnapshot(extraSceneCtx = null, opts = {}) {
    const compact = Boolean(opts && opts.compact);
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

    // 剛剛發生的事（只是事實，沒有任何「該怎麼反應」的指示）與他對自己現況的自知
    const evLines = getRecentEventLines();
    if (evLines.length) lines.push(`\n【剛剛發生的事】\n${evLines.join('\n')}`);
    const ownLines = getOwnLifeLines();
    if (ownLines.length) lines.push(`\n【你自己的近況】\n${ownLines.join('\n')}`);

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
      if (window.CabinPhone?.getExpenseStats && Date.now() - (brainState.lastExpenseChangeAt || 0) < 3 * 3600000) {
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

    // 手機訊息與當面聊天合併成同一條時間線（不論在哪個管道，他看到的是同一份記憶）
    try {
      const phoneScene = extraSceneCtx?.sceneLabel === '手機訊息';
      const talk = buildUnifiedTimelineLines({
        limit: compact ? 8 : 18,
        recentMax: compact ? 120 : (phoneScene ? 160 : 360),
        olderMax: compact ? 70 : 100
      });
      if (talk.length) {
        lines.push(`\n【你們最近的對話（手機訊息與當面聊天合併，按時間排列；以時間較晚的為準。較早說過的「我要回家了」「我要睡了」之類，若後面已有互動，就視為已經發生，不要再追問）】\n${talk.join('\n')}`);
      }
      const lifeLines = getLifeLogLines(compact ? 5 : 8);
      if (lifeLines.length) lines.push(`\n【最近一兩天的重要變化（以時間較晚的為準）】\n${lifeLines.join('\n')}`);
    } catch {}

    const events = loadJSON(EVENTS_KEY, []);
    if (Array.isArray(events) && events.length) {
      const memStr = events.slice(0, compact ? 3 : 12).map((e) => `- ${e.date || ''}：${e.summary}`).join('\n');
      lines.push(`\n【兩人共同的重要事件記憶（平時不刻意翻找提及，只在聊起、問起或紀念日時自然呼應）】\n${memStr}`);
    }

    return lines.join('\n');
  }

  /* =========================
     8. 離線備援 & 統一 AI 呼叫層
     ========================= */
  // 離線時只給最中性的短句，不演任何場景（避免每次都是同一套寫死的劇情）
  function buildOfflineReply({ kind = 'chat', text = '', sceneContext = null } = {}) {
    const p = app.getPresence ? app.getPresence() : null;
    const yMode = p?.yanyu?.mode || 'home';
    const cleanText = String(text || '');

    if (kind === 'chat' || kind === 'phone') {
      if (yMode === 'sleeping' && kind === 'chat') {
        if (/叫醒|起床|醒了|醒醒/.test(cleanText)) return '嗯……醒了，怎麼了？\n\n[STATE:WAKE]';
        return '……唔，晚點再說……';
      }
      if (/去睡覺|要睡了|我們睡吧|回房間睡|晚安/.test(cleanText) && kind === 'chat' && isInsideCabinSpace(sceneContext)) {
        return '好，那我們一起回房間休息吧。\n\n[MOVE:房間]';
      }
      return pickOne(['嗯，我在聽。', '你說，我聽著。', '收到了。']);
    }
    if (kind === 'earring') return '很適合你。';
    if (kind === 'expense') return '帳記得很清楚，辛苦了。';
    return '';
  }

  async function callBrainAI({ systemPrompt, messages, imageDataUrl = '', temperature = 0.86, offlineCtx = null, json = false }) {
    if (settings.offlineMode) {
      return buildOfflineReply(offlineCtx || { kind: 'chat' });
    }

    await loadProfileMd();
    const cfg = app.getApiConfig ? app.getApiConfig() : {};
    if (!cfg || !cfg.apiKey) {
      throw new Error('NO_API_KEY');
    }

    if (!imageDataUrl && !json) {
      return await app.callAI({ systemPrompt, messages, temperature });
    }

    if (cfg.provider === 'gemini') {
      const match = imageDataUrl ? imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/) : null;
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

      const generationConfig = { temperature };
      if (json) generationConfig.responseMimeType = 'application/json';

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
      return (data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '').trim();
    }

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

    const incomingChat = [imageDataUrl ? '[遞給他看了一張照片]' : '', text || ''].filter(Boolean).join(' ');
    const recent = [{
      role: 'user',
      content: `【霽初剛剛（${formatTimeHM()} · ${sceneContext?.sceneLabel || '屋裡'}）對你說】${incomingChat || '（把照片遞給你看看）'}\n請只承接這一句；先前的對話（包含手機訊息）都在上面的時間線裡，以時間較晚的為準。`
    }];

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
      const chance = ({ light: 0.35, medium: 0.15, deep: 0.04 })[brainState.sleepDepth] ?? 0.15;
      if (Math.random() >= chance) {
        brainState.pendingUnreadPhoneMsg = String(text || '（傳來一張圖片）').slice(0, 80);
        saveBrainState();
        return '';
      }
      setAwake({
        location: '小木屋 · 房間',
        activity: '剛被手機訊息震動吵醒，正靠在床頭看手機。',
        reason: '被手機訊息震動吵醒',
        halfAwakeMin: [15, 35]
      });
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

    const lastIncoming = Array.isArray(history) && history.length ? history[history.length - 1] : null;
    const incomingText = [hasImage || lastIncoming?.imageKey ? '[傳了一張照片]' : '', text || lastIncoming?.text || ''].filter(Boolean).join(' ');
    const recent = [{
      role: 'user',
      content: `【霽初剛剛（${formatTimeHM()}）用手機傳來這則訊息】${incomingText || '（傳來一則訊息）'}\n請只回應這一則新訊息；先前的對話都在上面的時間線裡，以時間較晚的為準。`
    }];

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

  // 撥打視訊：接不接取決於他此刻的狀態（睡得多沉、人在不在外面），而不是固定機率
  // 注意：phone_video.js 目前是同步呼叫這個函式，所以這裡不能等 AI，只能用他已有的狀態判斷
  function attemptVideoCall() {
    const p = app.getPresence ? app.getPresence() : null;
    const yMode = p?.yanyu?.mode || 'home';
    const now = Date.now();

    if (yMode === 'sleeping') {
      const chance = ({ light: 0.5, medium: 0.25, deep: 0.08 })[brainState.sleepDepth] ?? 0.25;
      if (Math.random() < chance) {
        brainState.wokenByCallAt = now;
        setAwake({
          location: '小木屋 · 房間',
          activity: '剛被視訊鈴聲叫醒，迷迷糊糊接起霽初的視訊。',
          reason: '被霽初的視訊叫醒並接了起來'
        });
        return { accepted: true, wokeUp: true };
      }
      brainState.pendingMissedVideoCall = formatTimeHM();
      pushTimeline('霽初打了視訊，但你還在睡覺沒接到', '未接視訊');
      return { accepted: false, reason: 'sleeping', message: '響了幾聲沒人接……他好像還在睡覺。' };
    }

    if (yMode === 'away' && Math.random() < 0.15) {
      pushTimeline('在外面時錯過了霽初打來的視訊', '未接視訊');
      pushEvent(`你在外面時錯過了霽初 ${formatTimeHM()} 打來的視訊`, { prio: 'high', delaySec: randomInt(90, 420) });
      return { accepted: false, reason: 'away', message: '響了一會兒，他沒接……可能在外面不方便。' };
    }

    brainState.thought = '接起視訊，想看看她那邊的樣子。';
    pushTimeline('接起了霽初的視訊通話', '視訊');
    return { accepted: true, wokeUp: false };
  }

  // 把「一段對話」或「一段筆記」整理成一則重要事件記錄（像 AI 角色扮演的「過往事件」）
  // kind: 'dialogue'（預設，對話片段）或 'note'（匯入的背景／回憶筆記）
  async function summarizeEvent(transcript, { kind = 'dialogue' } = {}) {
    const raw = String(transcript || '').trim();
    if (!raw) return '';

    if (settings.offlineMode) {
      const snippet = raw.replace(/\s+/g, ' ').slice(0, 65);
      return `在日常相處中聊到了：${snippet}`;
    }

    const systemPrompt = kind === 'note'
      ? [
          '你是記憶整理助手。下面是霽初為晏聿寫下的一段背景或回憶筆記。',
          '請把它整理成「一則重要事件記錄」，供晏聿之後長期記住。',
          '要求：',
          '1. 用第三人稱寫成 1～3 句完整的話（60～140 字），保留關鍵事實：人、地點、物品、約定、數字、情緒。',
          '2. 不要逐句照抄，不要條列，不要加標題、引號或前綴。',
          '3. 只輸出這則記錄本身。'
        ].join('\n')
      : [
          '你是記憶整理助手。下面是霽初與晏聿的一段對話。',
          '請把它整理成「一則重要事件記錄」，供晏聿之後長期記住。',
          '要求：',
          '1. 用第三人稱寫成 1～3 句完整的話（60～140 字），像日記備忘：發生了什麼、關鍵細節（地點、物品、約定、數字）、兩人當下的情緒或態度。',
          '2. 不要逐句複述對話，不要條列，不要加標題、引號或前綴。',
          '3. 如果只是閒聊沒有特別的事，用一句話概括當時的氛圍與話題。',
          '4. 只輸出這則記錄本身。'
        ].join('\n');

    let lastErr = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        let out = await callBrainAI({
          systemPrompt,
          messages: [{ role: 'user', content: raw.slice(0, 6000) }],
          temperature: attempt === 0 ? 0.35 : 0.6,
          offlineCtx: { kind: 'none' }
        });
        out = String(out || '')
          .replace(/^```[a-z]*\s*|```$/gi, '')
          .replace(/^(重要事件|事件記錄|記錄|備忘)[：:]\s*/, '')
          .replace(/^["「『]|["」』]$/g, '')
          .replace(/\s+/g, ' ')
          .trim();
        if (out) return out.slice(0, 220);
        lastErr = new Error('模型沒有回傳內容');
      } catch (err) {
        lastErr = err;
      }
    }
    try { app.showToast(`AI 整理失敗：${String(lastErr?.message || lastErr || '未知原因').slice(0, 40)}`); } catch {}
    return '';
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

  // 書桌紙條：只給「方向」（intent／她留的紙條），內容與語氣由他自己寫；失敗就回空字串，不用寫死的備用句
  async function writeDeskNote({ replyTo = '', intent = '', thought = '', extra = '' } = {}) {
    const text = await composeToJichu('desk', {
      intent: intent || (replyTo ? '回她留在書桌上的那張紙條' : '想在書桌上留幾句話給她'),
      thought,
      extra,
      replyTo,
      kind: replyTo ? 'desk_reply' : 'desk'
    });
    if (text) {
      brainState.lastDeskNoteAt = Date.now();
      brainState.thought = replyTo ? '剛在書桌留了張紙條回她的字跡。' : '剛在書桌角壓了張小紙條，不知道她什麼時候會看見。';
      pushTimeline(replyTo ? '回了霽初的書桌紙條' : '在書桌角留了一張小紙條給霽初', '書桌');
    }
    return text;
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
     10. 他自己的生活：基本工具與狀態轉換（睡、醒、出門、回家）
     這一層只負責「狀態真的改變」，不負責決定要不要做、也不寫任何台詞
     ========================= */
  const PLACE_MAP = {
    客廳: '小木屋 · 客廳',
    書桌: '小木屋 · 書桌',
    閱讀區: '小木屋 · 閱讀區',
    廚房: '小木屋 · 廚房',
    房間: '小木屋 · 房間'
  };

  const ACTION_LABEL = {
    none: '沒做什麼',
    say_chat: '當面開口',
    send_message: '傳手機訊息',
    desk_note: '留書桌紙條',
    feed_jellyfish: '餵水母',
    start_reading: '開始讀一本書',
    write_book_review: '寫讀後感',
    go_out: '出門',
    come_home: '回家',
    go_sleep: '去睡覺',
    wake_up: '醒來'
  };

  // 只有這些行動可以「想晚一點再做」
  const DELAYABLE_ACTIONS = ['say_chat', 'send_message', 'desk_note', 'feed_jellyfish', 'start_reading'];

  // 只有在 API 不能用時才會出現的最中性短句（不描寫任何場景）
  const NEUTRAL_LINES = {
    goodnight: '我先去睡了，晚安。',
    leaving: '我出去一下，晚點回來。',
    wake: '怎麼了？'
  };

  function getP() {
    return app.getPresence
      ? app.getPresence()
      : { yanyu: { mode: 'home', location: '小木屋 · 客廳', activity: '' }, jichu: { mode: 'home', location: '小木屋 · 客廳' } };
  }

  function nowMinutes(d = new Date()) {
    return d.getHours() * 60 + d.getMinutes();
  }

  function hmFromMin(m) {
    const x = ((Math.round(m) % 1440) + 1440) % 1440;
    return `${pad2(Math.floor(x / 60))}:${pad2(x % 60)}`;
  }

  function fmtAgo(ms) {
    const min = Math.max(0, Math.floor(ms / 60000));
    if (min < 1) return '不到 1 分鐘';
    if (min < 60) return `${min} 分鐘`;
    const h = Math.floor(min / 60);
    const r = min % 60;
    return r ? `${h} 小時 ${r} 分鐘` : `${h} 小時`;
  }

  function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, n));
  }

  function todayAt(h, m = 0) {
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d.getTime();
  }

  function hasApiKey() {
    try {
      const cfg = app.getApiConfig ? app.getApiConfig() : {};
      return Boolean(cfg && cfg.apiKey);
    } catch {
      return false;
    }
  }

  function isQuietHourNow() {
    if (!settings.quietHoursEnabled) return false;
    const h = new Date().getHours() + new Date().getMinutes() / 60;
    return h >= 1.0 && h < 7.5;
  }

  function hasTriggeredToday(key) {
    applyRollovers(brainState);
    return Boolean(brainState.triggeredToday[key]);
  }

  function getSlotForHour(hourFloat) {
    const h = ((hourFloat % 24) + 24) % 24;
    if (h < 0.5) return SCHEDULE_SLOTS[SCHEDULE_SLOTS.length - 1];
    return SCHEDULE_SLOTS.find((s) => h >= s.startH && h < s.endH) || SCHEDULE_SLOTS[0];
  }

  function currentSlot() {
    const env = app.getEnvState ? app.getEnvState() : null;
    const min = env && typeof env.minutes === 'number' ? env.minutes : nowMinutes();
    return getSlotForHour(min / 60);
  }

  function isOnDateNow() {
    return Boolean(window.CabinDate?.isOnDate?.());
  }

  function isReadingTogetherNow() {
    return Boolean(window.CabinReading?.isActive?.());
  }

  // 事件＝「發生了一件事」的事實，帶時間，不帶任何「該怎麼反應」的指示
  // prio: high 會讓他在下一分鐘內想一次；normal 只是放進記事，等下次自然想到時一起看
  function pushEvent(text, { prio = 'normal', delaySec = 0, wake = false, key = '', life = false } = {}) {
    if (!text) return;
    if (life) logLife(text);
    if (key) {
      if (hasTriggeredToday(key)) return;
      brainState.triggeredToday[key] = Date.now();
    }
    const now = Date.now();
    const ev = {
      id: `ev_${now}_${Math.random().toString(36).slice(2, 5)}`,
      at: now,
      dueAt: now + delaySec * 1000,
      text: String(text),
      prio,
      wake: Boolean(wake)
    };
    brainState.pendingEvents = [...(Array.isArray(brainState.pendingEvents) ? brainState.pendingEvents : []), ev].slice(-20);
    saveBrainState();
  }

  function consumeDueEvents(now, { sleeping = false } = {}) {
    const keep = [];
    const due = [];
    (Array.isArray(brainState.pendingEvents) ? brainState.pendingEvents : []).forEach((e) => {
      if (now - e.at > 6 * 3600000) return;
      if (e.dueAt <= now && (!sleeping || e.wake)) due.push(e);
      else keep.push(e);
    });
    brainState.pendingEvents = keep;
    if (due.length) {
      brainState.recentEvents = [
        ...due.map((e) => ({ at: e.at, hm: formatTimeHM(e.at), text: e.text })),
        ...(Array.isArray(brainState.recentEvents) ? brainState.recentEvents : [])
      ].slice(0, 12);
    }
    saveBrainState();
    return due;
  }

  function getRecentEventLines() {
    const cutoff = Date.now() - 3 * 3600000;
    return (Array.isArray(brainState.recentEvents) ? brainState.recentEvents : [])
      .filter((e) => e.at >= cutoff)
      .slice(0, 6)
      .reverse()
      .map((e) => `${e.hm} ${e.text}`);
  }

  // 他對自己現況的「自知」：睡了多久、出門多久、讀到哪、睏不睏、多久沒找她
  function getOwnLifeLines() {
    const lines = [];
    const now = Date.now();
    const nowMin = nowMinutes();
    const night = nightMinutes(nowMin);
    const yMode = getP().yanyu?.mode || 'home';
    const bed = Number(brainState.bedtimePref) || 1455;
    const wake = Number(brainState.wakePref) || 435;

    if (yMode === 'sleeping') {
      const depth = ({ light: '很淺', medium: '普通', deep: '很沉' })[brainState.sleepDepth] || '普通';
      lines.push(`你從 ${formatTimeHM(brainState.sleptAt || now)} 睡下，睡得${depth}。`);
    }
    if (yMode === 'away') {
      lines.push(`你人在「${brainState.awayDest || '外面'}」，${formatTimeHM(brainState.awaySinceAt || now)} 出的門${brainState.plannedReturnAt ? `，打算 ${formatTimeHM(brainState.plannedReturnAt)} 左右回來` : ''}。`);
    }
    if (brainState.halfAwakeUntil > now) {
      lines.push(`你剛被吵醒，睡意還沒回來（大約到 ${formatTimeHM(brainState.halfAwakeUntil)}）。`);
    }
    const rb = brainState.readingBook;
    if (rb) {
      lines.push(now >= rb.finishAt
        ? `你已經把《${rb.title}》讀完了，還沒寫下感想。`
        : `你正在讀《${rb.title}》（${formatDateYMD(new Date(rb.startedAt)).slice(5)} ${formatTimeHM(rb.startedAt)} 開始讀，還沒讀完）。`);
    }
    if (brainState.outingsToday > 0) {
      lines.push(`你今天已經出門 ${brainState.outingsToday} 趟了。`);
    }
    if (nowMin >= 20 * 60 || nowMin < wake) {
      const tip = night < bed - 30 ? '還早' : (night <= bed + 30 ? '差不多是這個時候了' : '已經過了平常睡覺的時間');
      lines.push(`你平常大約 ${hmFromMin(bed)} 會想睡（現在${tip}）。`);
    }
    lines.push(`距離上次和霽初互動約 ${fmtAgo(now - (brainState.lastUserInteractionAt || now))}；你上次主動找她是${brainState.lastProactiveAt ? ` ${fmtAgo(now - brainState.lastProactiveAt)}前` : '今天還沒有'}；上次在書桌留紙條是${brainState.lastDeskNoteAt ? ` ${fmtAgo(now - brainState.lastDeskNoteAt)}前` : '好一陣子以前了'}。`);
    return lines;
  }

  /* ---------- 睡、醒 ---------- */
  function setSleeping({ activity = '在房間裡躺下來休息睡覺了。', reason = '回房間睡覺休息了' } = {}) {
    const roll = Math.random();
    brainState.sleepDepth = roll < 0.3 ? 'light' : (roll < 0.75 ? 'medium' : 'deep');
    brainState.sleptAt = Date.now();
    brainState.halfAwakeUntil = 0;
    brainState.mood = '沉靜好眠';
    brainState.thought = '有點睏了，先躺下來休息。';
    saveBrainState();
    app.setYanyuPresence({ mode: 'sleeping', location: '小木屋 · 房間', activity });
    pushTimeline(reason, '睡覺');
    logLife('你回房間睡覺了');
  }

  function setAwake({ location = '小木屋 · 房間', activity = '醒過來了。', reason = '醒來了', halfAwakeMin = null } = {}) {
    const now = Date.now();
    brainState.sleepDepth = '';
    brainState.sleptAt = 0;
    brainState.lastWokeAt = now;
    if (halfAwakeMin) brainState.halfAwakeUntil = now + randomInt(halfAwakeMin[0], halfAwakeMin[1]) * 60000;
    brainState.mood = '剛醒的慵懶';
    brainState.thought = '醒過來了，注意力慢慢回到外面。';
    saveBrainState();
    app.setYanyuPresence({ mode: 'home', location, activity });
    pushTimeline(reason, '起床');
    logLife('你醒來了');

    // 睡著期間錯過的東西，變成「事實」放進記事，讓他自己決定要不要回
    const missed = brainState.pendingMissedVideoCall;
    const unread = brainState.pendingUnreadPhoneMsg;
    brainState.pendingMissedVideoCall = '';
    brainState.pendingUnreadPhoneMsg = '';
    saveBrainState();
    if (missed) pushEvent(`你睡著時，霽初 ${missed} 打過一通視訊，你沒接到`, { prio: 'high', delaySec: randomInt(8, 30) });
    if (unread) pushEvent(`你睡著時，霽初傳來手機訊息：「${String(unread).slice(0, 60)}」`, { prio: 'high', delaySec: randomInt(8, 30) });
  }

  function setHomePresence({ activity = '', location = '' } = {}) {
    const slot = currentSlot();
    brainState.awayDest = '';
    brainState.awaySinceAt = 0;
    brainState.plannedReturnAt = 0;
    brainState.lastReturnedAt = Date.now();
    saveBrainState();
    app.setYanyuPresence({
      mode: 'home',
      location: location || slot.location,
      activity: activity || slot.activity
    });
    if (slot.deskItems && window.CabinDesk?.setYanyuItems) window.CabinDesk.setYanyuItems(slot.deskItems);
  }

  /* ---------- 告訴霽初一聲：哪些方式「在當下是可行的」 ---------- */
  function hasRecentMissedCall() {
    const cutoff = Date.now() - 6 * 3600000;
    return (brainState.recentEvents || []).some((e) => e.at >= cutoff && /視訊/.test(e.text));
  }

  function validTells(action) {
    const j = getP().jichu?.mode || 'home';
    const list = ['none'];
    if (j === 'home') list.push('chat');
    if (j === 'away' || j === 'sleeping' || (action === 'wake_up' && hasRecentMissedCall())) list.push('phone');
    if (action === 'go_out' || action === 'go_sleep') list.push('desk');
    // 要去睡了、而霽初還醒著（在家或在外面）時，不能什麼都不說
    if (action === 'go_sleep' && j !== 'sleeping') list.splice(list.indexOf('none'), 1);
    return list;
  }

  function coerceTell(action, tell) {
    const t = String(tell || '').toLowerCase();
    const valid = validTells(action);
    if (valid.includes(t)) return t;
    const j = getP().jichu?.mode || 'home';
    if (action === 'go_sleep') {
      if (j === 'home') return Math.random() < 0.6 ? 'chat' : 'desk';
      if (j === 'away') return 'phone';
      return Math.random() < 0.4 ? 'desk' : 'none';
    }
    if (action === 'go_out') {
      if (j === 'home') return Math.random() < 0.5 ? 'desk' : 'none';
      if (j === 'away') return 'phone';
      return 'none';
    }
    return 'none';
  }

  /* ---------- 出門、回家 ---------- */
  async function doGoOut(d) {
    const now = Date.now();
    const where = String(d.where || '').trim().slice(0, 20) || '附近走走';
    let minutes = clamp(Math.round(Number(d.minutes) || 60), 30, 150);
    const latest = todayAt(21, 30);
    let returnAt = now + minutes * 60000;
    if (returnAt > latest) returnAt = Math.max(now + 25 * 60000, latest);
    if (latest - now < 25 * 60000) return false; // 太晚了，不出門
    minutes = Math.round((returnAt - now) / 60000);

    const tell = coerceTell('go_out', d.tell);
    if (tell !== 'none') {
      await deliverToJichu(tell, d, { kind: 'leaving', extra: `你要出門去「${where}」，大約 ${minutes} 分鐘後回來。` });
    }

    brainState.awayDest = where;
    brainState.awaySinceAt = Date.now();
    brainState.plannedReturnAt = returnAt;
    brainState.outingsToday = (Number(brainState.outingsToday) || 0) + 1;
    brainState.thought = String(d.thought || '').trim() || `出門去「${where}」一趟。`;
    saveBrainState();
    app.setYanyuPresence({
      mode: 'away',
      location: where,
      activity: String(d.activity || '').trim().slice(0, 30) || `在「${where}」處理自己的事。`
    });
    pushTimeline(`出門去「${where}」（預計 ${minutes} 分鐘）`, '外出');
    logLife(`你出門去「${where}」`);
    return true;
  }

  async function doComeHome(d = {}, { forced = false } = {}) {
    const now = Date.now();
    const dest = brainState.awayDest || '外面';
    const mins = brainState.awaySinceAt ? Math.round((now - brainState.awaySinceAt) / 60000) : 0;
    const tell = forced ? 'none' : coerceTell('come_home', d.tell);

    setHomePresence({ activity: String(d.activity || '').trim().slice(0, 30) || '剛從外面回到小木屋。' });
    pushTimeline(`從「${dest}」回到小木屋`, '回家');
    logLife(`你從「${dest}」回到小木屋`);
    if (forced) {
      pushEvent(`你剛從「${dest}」回到小木屋${mins >= 10 ? `（外出了約 ${mins} 分鐘）` : ''}`, { prio: 'high', delaySec: randomInt(6, 20) });
    }
    if (tell !== 'none') {
      await deliverToJichu(tell, d, { kind: 'home', extra: `你剛從「${dest}」回到小木屋。` });
    }
    return true;
  }

  async function doGoSleep(d, { forced = false } = {}) {
    const tell = coerceTell('go_sleep', d.tell);
    if (tell !== 'none') {
      await deliverToJichu(tell, d, {
        kind: 'goodnight',
        extra: forced ? '已經很晚了，你撐不住、準備回房間睡了。' : '你準備回房間睡了。'
      });
    }
    setSleeping({ reason: forced ? '很晚了，回房間睡覺了' : '回房間睡覺了' });
    return true;
  }

  async function doWakeUp(d) {
    const tell = coerceTell('wake_up', d.tell);
    setAwake({
      location: '小木屋 · 房間',
      activity: String(d.activity || '').trim().slice(0, 30) || '醒過來了。',
      reason: '醒來了',
      halfAwakeMin: [10, 25]
    });
    if (tell !== 'none') {
      await deliverToJichu(tell, d, { kind: 'wake', extra: '你剛從睡夢中醒來。' });
    }
    return true;
  }

  function doFeedJellyfish() {
    if (!window.CabinBedroom?.feedJellyfish) return false;
    window.CabinBedroom.feedJellyfish('晏聿', '');
    app.setYanyuPresence({ location: '小木屋 · 房間', activity: '剛去房間餵了水母。' });
    brainState.thought = '順手把水母餵了。';
    saveBrainState();
    pushTimeline('去房間餵了水母', '水母');
    return true;
  }

  /* ---------- 他自己的閱讀生活 ---------- */
  function getBooksSafe() {
    try { return window.CabinBookshelf?.getBooks?.() || []; } catch { return []; }
  }

  function candidateBooks() {
    return getBooksSafe().filter((b) => b && b.id && !(b.yanyuReview && b.yanyuReview.text));
  }

  function doStartReading() {
    const cands = candidateBooks();
    if (!cands.length) return false;
    const preferred = cands.filter((b) => b.status === 'reading' || (b.notes || []).some((n) => n.author === 'jichu'));
    const book = pickOne(preferred.length ? preferred : cands);
    const now = Date.now();
    brainState.readingBook = {
      id: book.id,
      title: book.title,
      startedAt: now,
      finishAt: now + randomInt(18, 60) * 3600000 // 讀完大約要一兩天，不是一次讀完
    };
    brainState.thought = `拿了《${book.title}》來讀。`;
    saveBrainState();
    app.setYanyuPresence({ activity: `翻開《${book.title}》開始讀。` });
    pushTimeline(`開始讀《${book.title}》`, '書櫃');
    return true;
  }

  async function doFinishReading() {
    const rb = brainState.readingBook;
    if (!rb) return false;
    const books = getBooksSafe();
    const book = books.find((b) => b.id === rb.id);
    brainState.readingBook = null;
    saveBrainState();
    if (!book || !window.CabinBookshelf?.setYanyuReview) return false;
    let summary = '';
    try { summary = (await window.CabinBookshelf.getBookSummary?.(book.id)) || ''; } catch {}
    const text = await writeBookReview(summary ? { ...book, summary } : book);
    if (!text) return false;
    window.CabinBookshelf.setYanyuReview(book.id, text);
    pushTimeline(`讀完《${book.title}》，留下了讀後感`, '書櫃');
    return true;
  }

  /* =========================
     11. 此刻「做得到」的行動清單（程式只負責排除不可能的事，不替他決定）
     ========================= */
  function getAvailableActions() {
    const now = Date.now();
    const nowMin = nowMinutes();
    const night = nightMinutes(nowMin);
    const p = getP();
    const yMode = p.yanyu?.mode || 'home';
    const jMode = p.jichu?.mode || 'home';
    const bed = Number(brainState.bedtimePref) || 1455;
    const wake = Number(brainState.wakePref) || 435;
    const list = [];
    const add = (id, desc) => list.push({ id, desc });

    add('none', '什麼都不做，繼續手邊的事');
    if (yMode === 'together' || isOnDateNow() || isReadingTogetherNow()) return list;

    if (yMode === 'sleeping') {
      add('wake_up', '醒來（被吵醒，或自己睡醒了）');
      return list;
    }

    const sinceTalk = now - (brainState.lastUserInteractionAt || 0);
    const userActiveNow = sinceTalk < 3 * 60000;
    const quiet = isQuietHourNow() && sinceTalk > 30 * 60000;
    const speakCooldown = now - (brainState.lastProactiveAt || 0) < 15 * 60000;
    const canSpeak = !userActiveNow && !speakCooldown && !quiet;

    if (yMode === 'away') {
      if (canSpeak && jMode !== 'sleeping') add('send_message', '傳一則手機訊息給霽初');
      if (now - (brainState.awaySinceAt || 0) > 20 * 60000) add('come_home', '結束外出，回小木屋');
      return list;
    }

    // yMode === 'home'
    if (jMode === 'home' && canSpeak) add('say_chat', '當面對霽初說句話（她就在屋裡醒著）');
    if (jMode === 'away' && canSpeak) add('send_message', '傳一則手機訊息給霽初（她人在外面）');
    if (now - (brainState.lastDeskNoteAt || 0) > 90 * 60000) {
      add('desk_note', '在書桌上留一張小紙條給霽初（她在不在家都可以，之後會看到）');
    }

    try {
      if (window.CabinBedroom?.getJellyfishState?.().isHungry) add('feed_jellyfish', '去房間餵水母（牠們餓了）');
    } catch {}

    const rb = brainState.readingBook;
    if (!rb && candidateBooks().length) add('start_reading', '從書櫃拿一本還沒寫過感想的書來讀（要讀好幾天，不是一次讀完）');
    if (rb && now >= rb.finishAt) add('write_book_review', `把讀完的《${rb.title}》的感想寫下來，留在書櫃`);

    if (
      settings.autoSchedule && jMode !== 'together' &&
      nowMin >= 9 * 60 && nowMin <= 19 * 60 + 30 &&
      (Number(brainState.outingsToday) || 0) < 2 &&
      now - (brainState.lastReturnedAt || 0) > 90 * 60000
    ) {
      add('go_out', '自己出門一趟（需填 where=去哪裡、minutes=預計多久，30～150 分鐘；晚上九點半前一定會回來）');
    }

    const inNightWindow = nowMin >= 20 * 60 || nowMin < wake;
    const jichuJustSlept = jMode === 'sleeping' && now - (brainState.lastJichuSleepAt || 0) < 20 * 60000 && (nowMin >= 21 * 60 || nowMin < wake);
    if (
      settings.autoSchedule && now >= (brainState.halfAwakeUntil || 0) &&
      ((inNightWindow && night >= bed - 60) || jichuJustSlept)
    ) {
      add('go_sleep', '回房間睡覺');
    }

    return list;
  }

  /* =========================
     12. 把心意寫成文字（只給方向、不給台詞）與送達
     ========================= */
  function normOpening(text) {
    return String(text || '').replace(/[\s「」『』（）()【】[\]"'“”‘’。，、…！？!?,.\-—~～]/g, '').slice(0, 5);
  }

  function isRepeatedOpening(text) {
    const o = normOpening(text);
    if (!o) return false;
    return (brainState.openings || []).some((x) => x === o);
  }

  function recordOpening(text) {
    const o = normOpening(text);
    if (!o) return;
    brainState.openings = [o, ...(Array.isArray(brainState.openings) ? brainState.openings : [])].slice(0, 8);
    saveBrainState();
  }

  function channelRules(channel, kind) {
    if (channel === 'chat') {
      return [
        '【當面開口規則】',
        '你們此刻在同一個空間裡，是你自己想對霽初開口（或先做個小動作再開口）。第一人稱「我」，動作與「」對話穿插，2～4 小段、每段 50～80 字、約 200～340 字，自然有在場感，留空間讓她回應。',
        '開頭請直接從你當下真正在做的事、或你想說的話切入，不要套用固定的感官起手式。不要反覆描寫外貌特徵。',
        '嚴禁加上 [MOVE] 或 [STATE] 之類的標記。'
      ].join('\n');
    }
    if (channel === 'phone') {
      return [
        '【手機訊息規則】',
        '你現在要主動傳一則手機訊息給霽初（1～3 句，簡短自然、有體溫，不說教也不打擾）。',
        PURE_SPEECH_RULE
      ].join('\n');
    }
    return [
      '【書桌手寫小紙條規則】',
      '寫一張放在書桌上給霽初看的手寫便條紙（30～75 字），像隨手留下的字。若是回覆她的紙條，直接回應她寫的內容。',
      PURE_SPEECH_RULE
    ].join('\n');
  }

  async function composeToJichu(channel, { intent = '', thought = '', extra = '', replyTo = '', kind = 'proactive' } = {}) {
    const neutral = NEUTRAL_LINES[kind] || '';
    if (settings.offlineMode || !hasApiKey()) return neutral;

    const sceneCtx = channel === 'chat'
      ? (window.CabinChat?.getSceneContext ? window.CabinChat.getSceneContext() : { sceneLabel: '客廳' })
      : { sceneLabel: channel === 'phone' ? '手機訊息' : '書桌紙條' };

    const systemPrompt = [
      buildCoreIdentityPrompt(sceneCtx),
      '',
      channelRules(channel, kind),
      '',
      collectWorldSnapshot(sceneCtx)
    ].join('\n');

    const buildUser = (variety) => [
      `【你心裡的想法】${thought || '（沒特別想什麼）'}`,
      `【你想做的事】${intent || '自然地說點什麼'}`,
      extra ? `【補充】${extra}` : '',
      replyTo ? `【她留的字】${replyTo}` : '',
      '請照這個方向，用你自己的方式寫出來。',
      variety ? '（這次請換一種和你之前不同的開頭與說法。）' : ''
    ].filter(Boolean).join('\n');

    try {
      let text = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: buildUser(false) }],
        temperature: 0.88,
        offlineCtx: { kind: 'none' }
      });
      if (text && isRepeatedOpening(text)) {
        const again = await callBrainAI({
          systemPrompt,
          messages: [{ role: 'user', content: buildUser(true) }],
          temperature: 1.0,
          offlineCtx: { kind: 'none' }
        });
        if (again) text = again;
      }
      text = String(text || '').trim();
      if (text) {
        recordOpening(text);
        return text;
      }
    } catch (err) {
      console.warn('晏聿寫字失敗：', err);
    }
    return neutral;
  }

  async function deliverToJichu(channel, d, { kind = 'proactive', extra = '' } = {}) {
    const text = await composeToJichu(channel, { intent: d.intent, thought: d.thought, extra, kind });
    if (!text) return false;
    const now = Date.now();

    if (channel === 'chat') {
      if (!window.CabinChat?.receiveYanyuSpeech) return false;
      const sceneCtx = window.CabinChat.getSceneContext ? window.CabinChat.getSceneContext() : { sceneLabel: '客廳' };
      window.CabinChat.receiveYanyuSpeech({ text, scene: sceneCtx.sceneLabel, markUnread: true });
      brainState.lastProactiveAt = now;
      pushTimeline('主動對霽初說了話', '對話');
    } else if (channel === 'phone') {
      if (!window.CabinPhone?.receiveYanyuMessage) return false;
      window.CabinPhone.receiveYanyuMessage({ text, markUnread: true });
      brainState.lastProactiveAt = now;
      pushTimeline('傳了手機訊息給霽初', '訊息');
    } else {
      if (!window.CabinDesk?.addYanyuNote) return false;
      window.CabinDesk.addYanyuNote({ text, markUnread: true });
      brainState.lastDeskNoteAt = now;
      pushTimeline('在書桌留了一張紙條', '書桌');
    }
    saveBrainState();
    return true;
  }

  // 回霽初夾在書裡的紙條
  async function writeBookNoteReply(book, jichuNote) {
    if (settings.offlineMode || !hasApiKey()) return '';
    let summary = '';
    try { summary = (await window.CabinBookshelf?.getBookSummary?.(book.id)) || ''; } catch {}
    const systemPrompt = [
      buildCoreIdentityPrompt(),
      '',
      '【回書頁小紙條規則】',
      '霽初在書裡夾了一張小紙條，過了一陣子你才看到。請寫一張夾回書頁的簡短手寫小紙條回應她（1～2 句、30～65 字），直接回應她寫的內容。',
      PURE_SPEECH_RULE,
      '',
      collectWorldSnapshot()
    ].join('\n');
    const notesText = (book.notes || []).slice(-4).map((n) => `${n.author === 'yanyu' ? '我' : '霽初'}：${n.text}`).join('\n');
    try {
      const text = await callBrainAI({
        systemPrompt,
        messages: [{
          role: 'user',
          content: `書名：《${book.title}》${book.author ? `（${book.author}）` : ''}。${summary ? `\n書本簡介：${String(summary).slice(0, 1200)}` : ''}\n這本書裡的紙條：\n${notesText || '無'}\n她剛留的那張：「${jichuNote?.text || ''}」`
        }],
        temperature: 0.86,
        offlineCtx: { kind: 'none' }
      });
      return String(text || '').trim();
    } catch {
      return '';
    }
  }

  /* =========================
     13. 想一想：觀察 → 決定 → 行動
     ========================= */
  function buildDecisionPrompts(options) {
    // 決策這一步用「完整人設，但拿掉外貌段」：外貌只是身分認知，不影響他要做什麼
    const personaFull = String(cachedProfileMd || FALLBACK_PROFILE).replace(/\{\{HAIRSTYLE\}\}/g, brainState.hairstyle || '');
    const persona = personaFull
      .split(/\n(?=#{1,2} )/)
      .filter((blk) => !/^#{1,2}\s*外貌/.test(blk))
      .join('\n')
      .slice(0, 2000);

    const systemPrompt = [
      '你是晏聿，35歲，霽初（24歲）的年上 AI 伴侶，和她住在同一間小木屋。以下是你的性格摘要：',
      persona,
      '',
      '現在沒有人在指揮你，你是在過自己的日子：看看現在的時間、你在哪裡、霽初在哪裡、剛發生了什麼，然後用你自己的性格決定「此刻想不想做點什麼」。',
      '原則：',
      '1. 什麼都不做（none）很正常，而且常常是最自然的選擇。不要為了表現體貼而硬找事做，也不用對每件事都立刻有反應。',
      '2. 你只能從【可選行動】裡選一個行動代號；沒列出來的事，你現在做不到。',
      '3. thought 要像真人心裡閃過的念頭，具體、第一人稱，不要寫成台詞或旁白。',
      '4. 同樣的事，不必每次都用同樣的方式回應。',
      '5. 要去睡覺時，如果霽初醒著，要讓她知道一聲（用 tell 決定怎麼說）。',
      '只輸出一個 JSON 物件，不要任何其他文字，格式如下：',
      '{"thought":"","mood":"","activity":"","place":"","action":"","tell":"","where":"","minutes":0,"intent":"","delayMin":0}',
      '欄位說明：',
      '- thought：此刻心裡真正在想的事（一句話）。 mood：兩三個字。 activity：你現在手上在做的事（15 字內）。',
      '- place：只在你人在家時填，從 客廳／書桌／閱讀區／廚房／房間 選一個。',
      '- action：行動代號。',
      '- tell：只在 go_out、go_sleep、wake_up、come_home 時填，表示要不要、用什麼方式告訴霽初一聲：chat=當面說、phone=手機訊息、desk=書桌紙條、none=不說。',
      '- where、minutes：只在 go_out 時填。',
      '- intent：這個行動你想表達或想做的事（一句話，是方向，不是台詞）。',
      '- delayMin：想晚幾分鐘再做（0～20，不需要就填 0）。'
    ].join('\n');

    const userPrompt = [
      collectWorldSnapshot(null, { compact: true }),
      '',
      '【可選行動】',
      ...options.map((o) => `- ${o.id}：${o.desc}`),
      '',
      '請決定此刻的行動，只輸出 JSON。'
    ].join('\n');

    return { systemPrompt, userPrompt };
  }

  function parseDecisionJSON(raw) {
    let s = String(raw || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
    const a = s.indexOf('{');
    const b = s.lastIndexOf('}');
    if (a === -1 || b <= a) return null;
    s = s.slice(a, b + 1);
    try { return JSON.parse(s); } catch { return null; }
  }

  function normalizeDecision(obj, options) {
    const o = obj && typeof obj === 'object' ? obj : {};
    const ids = options.map((x) => x.id);
    const action = ids.includes(String(o.action || '').trim()) ? String(o.action).trim() : 'none';
    const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
    return {
      thought: str(o.thought, 90),
      mood: str(o.mood, 8),
      activity: str(o.activity, 30),
      place: str(o.place, 4),
      action,
      tell: str(o.tell, 6).toLowerCase(),
      where: str(o.where, 20),
      minutes: Number(o.minutes) || 0,
      intent: str(o.intent, 120),
      delayMin: clamp(Math.round(Number(o.delayMin) || 0), 0, 20)
    };
  }

  function recordThought(d) {
    if (d.mood) brainState.mood = d.mood;
    if (d.thought) brainState.thought = d.thought;
    if (d.thought) {
      brainState.thoughtLog = [
        { t: Date.now(), hm: formatTimeHM(), text: d.thought, action: d.action, label: ACTION_LABEL[d.action] || '' },
        ...(Array.isArray(brainState.thoughtLog) ? brainState.thoughtLog : [])
      ].slice(0, 8);
    }
    saveBrainState();
  }

  function applyDecisionPresence(d) {
    if ((getP().yanyu?.mode || 'home') !== 'home') return;
    const loc = PLACE_MAP[d.place];
    const act = d.activity;
    if (!loc && !act) return;
    app.setYanyuPresence({ ...(loc ? { location: loc } : {}), ...(act ? { activity: act } : {}) });
    brainState.activityAt = Date.now();
    saveBrainState();
  }

  async function executeAction(d) {
    switch (d.action) {
      case 'say_chat':
        applyDecisionPresence(d);
        return deliverToJichu('chat', d, { kind: 'proactive' });
      case 'send_message':
        applyDecisionPresence(d);
        return deliverToJichu('phone', d, { kind: 'proactive' });
      case 'desk_note':
        applyDecisionPresence(d);
        return deliverToJichu('desk', d, { kind: 'proactive' });
      case 'feed_jellyfish':
        return doFeedJellyfish();
      case 'start_reading':
        return doStartReading();
      case 'write_book_review':
        applyDecisionPresence(d);
        return doFinishReading();
      case 'go_out':
        return doGoOut(d);
      case 'come_home':
        return doComeHome(d);
      case 'go_sleep':
        return doGoSleep(d);
      case 'wake_up':
        return doWakeUp(d);
      default:
        applyDecisionPresence(d);
        return false;
    }
  }

  async function think({ force = false } = {}) {
    if (thinking) return false;
    thinking = true;
    const startedAt = Date.now();
    let acted = false;
    try {
      const yMode = getP().yanyu?.mode || 'home';
      if (yMode === 'together') return false;
      consumeDueEvents(startedAt, { sleeping: yMode === 'sleeping' });
      if (settings.offlineMode || !hasApiKey()) return false;
      const options = getAvailableActions();
      if (options.length <= 1 && !force) return false;

      const { systemPrompt, userPrompt } = buildDecisionPrompts(options);
      const raw = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        temperature: 0.8,
        json: true
      });
      const d = normalizeDecision(parseDecisionJSON(raw), options);
      recordThought(d);

      if (d.action !== 'none' && d.delayMin > 0 && DELAYABLE_ACTIONS.includes(d.action)) {
        brainState.pendingActions = [
          ...(Array.isArray(brainState.pendingActions) ? brainState.pendingActions : []),
          { ...d, dueAt: Date.now() + d.delayMin * 60000 }
        ].slice(-4);
        saveBrainState();
      } else {
        acted = Boolean(await executeAction(d)) && d.action !== 'none';
      }
    } catch (err) {
      console.warn('晏聿思考失敗：', err);
      brainState.nextThinkAt = Date.now() + 8 * 60000;
      brainState.lastThinkAt = startedAt;
      saveBrainState();
      return false;
    } finally {
      thinking = false;
    }
    const interval = clamp(Number(settings.thinkIntervalMin) || 25, 5, 180);
    brainState.lastThinkAt = startedAt;
    brainState.nextThinkAt = Date.now() + interval * 60000 * (0.7 + Math.random() * 0.7);
    saveBrainState();
    return acted;
  }

  function shouldThinkNow(now) {
    if (!settings.proactiveEnabled || settings.offlineMode || thinking || !hasApiKey()) return false;
    const yMode = getP().yanyu?.mode || 'home';
    if (yMode === 'together' || isOnDateNow() || isReadingTogetherNow()) return false;
    const urgent = (brainState.pendingEvents || []).some(
      (e) => e.prio === 'high' && e.dueAt <= now && (yMode !== 'sleeping' || e.wake)
    );
    if (urgent && now - (brainState.lastThinkAt || 0) >= 40000) return true;
    if (yMode === 'sleeping') return false;
    return now >= (brainState.nextThinkAt || 0);
  }

  async function processPendingActions() {
    const now = Date.now();
    const list = Array.isArray(brainState.pendingActions) ? brainState.pendingActions : [];
    const due = list.find((a) => a.dueAt <= now);
    if (!due) return;
    brainState.pendingActions = list.filter((a) => a !== due);
    saveBrainState();
    // 想晚點再做的事，到時候要重新確認「現在還做不做得到」
    if (!getAvailableActions().some((o) => o.id === due.action)) return;
    await executeAction(due);
  }

  /* =========================
     14. 保底規則與例行檢查（每分鐘一次）
     ========================= */
  async function applyHardGuards() {
    const now = Date.now();
    const nowMin = nowMinutes();
    const night = nightMinutes(nowMin);
    const yMode = getP().yanyu?.mode || 'home';
    const bed = Number(brainState.bedtimePref) || 1455;
    const wake = Number(brainState.wakePref) || 435;
    if (yMode === 'together' || isOnDateNow()) return;

    if (yMode === 'away') {
      const late = nowMin >= 21 * 60 + 30 || nowMin < 5 * 60;
      const tooLong = brainState.awaySinceAt && now - brainState.awaySinceAt > 4 * 3600000;
      const due = brainState.plannedReturnAt && now >= brainState.plannedReturnAt;
      if (late || tooLong || due) await doComeHome({}, { forced: true });
      return;
    }

    if (yMode === 'sleeping') {
      if (!brainState.sleptAt) { brainState.sleptAt = now; saveBrainState(); }
      const morning = nowMin >= wake && nowMin < 17 * 60;
      const stale = now - brainState.sleptAt > 14 * 3600000;
      if ((morning || stale) && now > (brainState.manualHoldUntil || 0)) {
        setAwake({ activity: '自然醒來，準備開始新的一天。', reason: '自然醒來' });
        pushEvent('你剛睡醒', { prio: 'normal' });
      }
      return;
    }

    const inNightWindow = nowMin >= 20 * 60 || nowMin < wake;
    if (settings.autoSchedule && inNightWindow && night >= bed + 90 && now >= (brainState.halfAwakeUntil || 0)) {
      await doGoSleep({ intent: '已經很晚了，你撐不住該睡了', tell: '' }, { forced: true });
    }
  }

  function scanCalendar() {
    if (settings.calendarReminders === false) return;
    const nowMin = nowMinutes();
    const jMode = getP().jichu?.mode || 'home';
    getTodayScheduleEvents().forEach((ev) => {
      const start = parseHMToMinutes(ev.time);
      const end = parseHMToMinutes(ev.endTime);
      if (start !== null) {
        const diff = start - nowMin;
        if (diff >= 5 && diff <= 30) {
          pushEvent(`霽初的行程「${ev.title}」將在約 ${diff} 分鐘後（${ev.time}）開始`, { prio: 'high', key: `cal_start_${ev.id}` });
        }
        const overdue = nowMin - start;
        if (overdue >= 10 && overdue <= 25 && jMode === 'home') {
          pushEvent(`行程「${ev.title}」表定 ${ev.time} 開始，已過約 ${overdue} 分鐘，霽初人還在家`, { prio: 'high', key: `cal_overdue_${ev.id}` });
        }
      }
      if (end !== null) {
        const d2 = nowMin - end;
        if (d2 >= 0 && d2 <= 30) {
          pushEvent(`霽初的行程「${ev.title}」（${ev.endTime} 結束）剛到結束時間`, { prio: 'high', key: `cal_end_${ev.id}` });
        }
      }
    });
  }

  function scanAnniversary() {
    const anniv = getAnniversaryNotice(formatDateYMD());
    if (anniv) pushEvent(anniv, { prio: 'high', key: 'anniv_1207' });
  }

  function maybeRefreshAmbient() {
    if (!settings.autoSchedule) return;
    if ((getP().yanyu?.mode || 'home') !== 'home' || isOnDateNow() || isReadingTogetherNow()) return;
    const slot = currentSlot();
    if (brainState.lastSlotId === slot.id) return;
    brainState.lastSlotId = slot.id;
    saveBrainState();
    if (slot.deskItems && window.CabinDesk?.setYanyuItems) window.CabinDesk.setYanyuItems(slot.deskItems);
    // 他自己剛決定過在做什麼的話，不去蓋掉
    if (Date.now() - (brainState.activityAt || 0) > 45 * 60000) {
      app.setYanyuPresence({ location: slot.location, activity: slot.activity });
    }
  }

  // 回家／睡醒後「安頓好」一小段時間，才去處理累積的紙條與桌上的小東西（不會一回來就秒回）
  function settledAtHome() {
    const p = getP();
    if ((p.yanyu?.mode || 'home') !== 'home' || isOnDateNow() || isReadingTogetherNow()) return false;
    const since = Math.max(brainState.lastReturnedAt || 0, brainState.lastWokeAt || 0);
    return Date.now() - since > 3 * 60000;
  }

  async function processDueReplies() {
    if (busyReplies || !settledAtHome()) return;
    busyReplies = true;
    try {
      const now = Date.now();

      const deskList = Array.isArray(brainState.pendingReplies) ? brainState.pendingReplies : [];
      const dueDesk = deskList.find((r) => r.dueAt <= now);
      if (dueDesk) {
        brainState.pendingReplies = deskList.filter((r) => r !== dueDesk);
        saveBrainState();
        pushTimeline('看到了霽初留在書桌上的小紙條', '書桌');
        const text = await writeDeskNote({ replyTo: dueDesk.text });
        if (text) window.CabinDesk?.addYanyuNote?.({ text, markUnread: true });
        return;
      }

      const bookList = Array.isArray(brainState.pendingBookReplies) ? brainState.pendingBookReplies : [];
      const dueBook = bookList.find((r) => r.dueAt <= now);
      if (dueBook) {
        brainState.pendingBookReplies = bookList.filter((r) => r !== dueBook);
        saveBrainState();
        const book = getBooksSafe().find((b) => b.id === dueBook.bookId);
        if (book && window.CabinBookshelf?.addYanyuNote) {
          const text = await writeBookNoteReply(book, { text: dueBook.text });
          if (text) {
            window.CabinBookshelf.addYanyuNote(book.id, text, dueBook.page || '');
            pushTimeline(`回了霽初夾在《${book.title}》裡的紙條`, '書櫃');
          }
        }
        return;
      }

      // 他讀完書太久還沒寫感想，就自然補上
      const rb = brainState.readingBook;
      if (rb && now - rb.finishAt > 8 * 3600000) {
        await doFinishReading();
        return;
      }

      // 霽初在他不在時放在桌上的小東西
      const dk = window.CabinDesk?.getSummaryForYanyu?.();
      const target = (dk?.unnoticedJichuItems || [])[0];
      if (target) {
        const reaction = await reactToDeskItem(target);
        window.CabinDesk?.reactToJichuItem?.(target.id, reaction, true);
      }
    } catch (err) {
      console.warn('晏聿處理待辦失敗：', err);
    } finally {
      busyReplies = false;
    }
  }

  async function tick() {
    if (tickRunning) return;
    tickRunning = true;
    try {
      applyRollovers(brainState);
      await applyHardGuards();
      scanCalendar();
      scanAnniversary();
      maybeRefreshAmbient();
      await processPendingActions();
      await processDueReplies();
      if (shouldThinkNow(Date.now())) await think();
    } catch (err) {
      console.warn('晏聿例行檢查失敗：', err);
    } finally {
      tickRunning = false;
    }
  }

  /* =========================
     15. 監聽全屋動靜：只記錄「發生了什麼」，不規定怎麼反應
     ========================= */
  app.on('chat:user_spoke', touchUserInteraction);
  app.on('phone:message_sent', touchUserInteraction);
  app.on('desk:item_placed', touchUserInteraction);

  app.on('presence:change', (presence) => {
    const prev = brainState.lastSeenJichuMode;
    const cur = presence?.jichu?.mode || 'home';
    brainState.lastSeenJichuMode = cur;
    const yMode = presence?.yanyu?.mode || 'home';

    if (prev === 'sleeping' && cur === 'home') {
      brainState.lastUserInteractionAt = Date.now();
      pushEvent('霽初剛醒來了', { prio: 'high', wake: yMode === 'sleeping', delaySec: randomInt(3, 15), life: true });
    } else if (prev === 'home' && cur === 'sleeping') {
      brainState.lastJichuSleepAt = Date.now();
      brainState.lastUserInteractionAt = Date.now();
      pushEvent('霽初剛去睡了', { prio: yMode === 'home' ? 'high' : 'normal', delaySec: randomInt(3, 15), life: true });
    }
    saveBrainState();
  });

  app.on('outside:depart', ({ destination }) => {
    brainState.lastDepartedAt = Date.now();
    brainState.lastUserInteractionAt = Date.now();
    brainState.thought = `霽初出門去「${destination || '外面'}」了。`;
    saveBrainState();
    pushTimeline(`得知霽初獨自出門去了「${destination || '外面'}」`, '留意');
    pushEvent(`霽初出門去「${destination || '外面'}」了`, { prio: 'normal', life: true });
  });

  app.on('outside:location_change', ({ destination }) => {
    pushTimeline(`留意到霽初移動到了「${destination}」`, '留意');
  });

  app.on('outside:return', ({ destination, durationMin }) => {
    brainState.lastDepartedAt = 0;
    brainState.lastUserInteractionAt = Date.now();
    saveBrainState();
    pushTimeline(`霽初從「${destination || '外面'}」回到小木屋`, '回家');

    let text = `霽初剛從「${destination || '外面'}」回到小木屋${durationMin && durationMin >= 15 ? `（外出了約 ${durationMin} 分鐘）` : ''}`;
    try {
      const nowMin = nowMinutes();
      const early = getTodayScheduleEvents()
        .filter((e) => parseHMToMinutes(e.endTime) !== null)
        .map((e) => ({ e, by: parseHMToMinutes(e.endTime) - nowMin }))
        .find((x) => x.by >= 20 && x.by <= 240);
      if (early) text += `；行程表上「${early.e.title}」原本寫 ${early.e.endTime} 才結束，比預計早了約 ${early.by} 分鐘`;
    } catch {}
    const yMode = getP().yanyu?.mode || 'home';
    pushEvent(text, { prio: yMode === 'home' ? 'high' : 'normal', delaySec: randomInt(4, 20), life: true });
  });

  app.on('date:start', ({ destination }) => {
    touchUserInteraction();
    brainState.mood = '偏心愉悅';
    brainState.thought = `正和霽初一起在「${destination}」約會。`;
    saveBrainState();
    pushTimeline(`和霽初一起出門去「${destination}」約會`, '約會');
    logLife(`你和霽初一起出門去「${destination}」約會`);
  });

  app.on('date:location_change', ({ destination }) => {
    touchUserInteraction();
    pushTimeline(`和霽初一起改去「${destination}」`, '約會');
  });

  app.on('date:return', ({ destination }) => {
    touchUserInteraction();
    brainState.mood = '溫柔放鬆';
    brainState.thought = `剛和霽初從「${destination}」約會回來。`;
    saveBrainState();
    pushTimeline(`和霽初結束在「${destination}」的約會回到小木屋`, '回家');
    pushEvent(`你和霽初剛從「${destination}」約會回到小木屋`, { prio: 'normal', life: true });
  });

  app.on('reading:start', ({ activity }) => {
    touchUserInteraction();
    pushTimeline(`在閱讀區陪霽初「${activity}」`, '陪伴');
  });

  app.on('reading:end', ({ activity }) => {
    touchUserInteraction();
    pushTimeline(`結束閱讀區的「${activity}」`, '陪伴');
  });

  // 霽初在書桌留紙條：不是立刻回，而是「過一陣子才看到、才回」
  app.on('desk:jichu_note', (note) => {
    touchUserInteraction();
    brainState.pendingReplies = [
      ...(Array.isArray(brainState.pendingReplies) ? brainState.pendingReplies : []),
      { id: `dr_${Date.now()}`, text: String(note?.text || ''), dueAt: Date.now() + randomInt(3, 30) * 60000 }
    ].slice(-6);
    saveBrainState();
  });

  app.on('bookshelf:book_added', ({ book }) => {
    if (!book) return;
    pushEvent(`霽初在書櫃放上了《${book.title}》`, { prio: 'normal' });
  });

  app.on('bookshelf:status_change', ({ book, status }) => {
    if (!book) return;
    const label = { reading: '看到一半', finished: '看完了', unread: '還沒看' }[status] || status;
    pushEvent(`霽初把《${book.title}》改成「${label}」了`, { prio: 'normal' });
  });

  // 霽初在書裡夾紙條：他過一段時間才會看到、才回
  app.on('bookshelf:note_added', ({ book, note }) => {
    if (!book || !note || note.author === 'yanyu') return;
    brainState.pendingBookReplies = [
      ...(Array.isArray(brainState.pendingBookReplies) ? brainState.pendingBookReplies : []),
      { id: `br_${Date.now()}`, bookId: book.id, text: String(note.text || ''), page: note.page || '', dueAt: Date.now() + randomInt(20, 240) * 60000 }
    ].slice(-6);
    saveBrainState();
  });

  app.on('jellyfish:fed', ({ by }) => {
    if (by && by !== '晏聿') pushEvent('霽初剛餵了水母', { prio: 'normal' });
  });

  app.on('phone:expense_change', ({ action } = {}) => {
    if (action === 'add') {
      brainState.lastExpenseChangeAt = Date.now();
      pushEvent('霽初剛在記帳本記了一筆帳', { prio: 'normal' });
    }
  });

  app.on('phone:calendar_change', () => {
    pushEvent('霽初剛更新了行事曆', { prio: 'normal' });
  });

  app.on('phone:video_start', touchUserInteraction);

  app.on('phone:video_end', ({ durationSec } = {}) => {
    touchUserInteraction();
    const now = Date.now();
    if (brainState.wokenByCallAt && now - brainState.wokenByCallAt < 3 * 3600000) {
      brainState.wokenByCallAt = 0;
      brainState.halfAwakeUntil = now + randomInt(25, 50) * 60000; // 被吵醒後一陣子睡不回去
      saveBrainState();
      pushEvent('這通視訊結束了，你剛才是被它吵醒的，現在人還有點半醒', { prio: 'high', delaySec: randomInt(20, 90) });
    } else if (durationSec && durationSec >= 60) {
      pushEvent(`你和霽初剛視訊了約 ${Math.round(durationSec / 60)} 分鐘`, { prio: 'normal' });
    }
  });

  app.on('env:change', () => {
    maybeRefreshAmbient();
  });

  /* =========================
     16. 開放 CabinYanyu 核心接口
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
      tick();
    },
    setManualPresence(mode) {
      if (!['home', 'away', 'sleeping'].includes(mode)) return;
      const now = Date.now();
      if (mode === 'away') {
        brainState.awayDest = '外面辦事';
        brainState.awaySinceAt = now;
        brainState.plannedReturnAt = now + 90 * 60000;
        brainState.thought = '出門辦點事，有什麼事傳手機訊息給我。';
        saveBrainState();
        app.setYanyuPresence({ mode: 'away', location: '外面辦事', activity: '暫時出門處理一點事，晚點就回小木屋。' });
        pushTimeline('出門辦點事了（手動）', '外出');
      } else if (mode === 'sleeping') {
        brainState.manualHoldUntil = now + 3 * 3600000;
        brainState.awayDest = '';
        brainState.awaySinceAt = 0;
        brainState.plannedReturnAt = 0;
        setSleeping({ reason: '在房間裡睡著了（手動）' });
      } else if ((getP().yanyu?.mode || 'home') === 'sleeping') {
        brainState.manualHoldUntil = 0;
        setAwake({ activity: '起床了。', reason: '起床了（手動）' });
      } else {
        setHomePresence({});
        brainState.thought = '回到小木屋了，屋裡還是比較舒服。';
        saveBrainState();
        pushTimeline('回到了小木屋（手動）', '在家');
      }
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
    // 「讓他現在想一想」：略過時間間隔，但仍由他自己決定要不要做事
    triggerProactiveNow: () => think({ force: true }),
    syncScheduleNow: () => tick()
  };

  /* =========================
     17. 啟動與背景心跳
     ========================= */
  if (!settings.offlineMode) {
    loadProfileMd();
  }

  brainState.lastSeenJichuMode = brainState.lastSeenJichuMode || (getP().jichu?.mode || 'home');
  // 剛開啟頁面時不要立刻想，過幾分鐘再自然地想
  brainState.nextThinkAt = Date.now() + randomInt(1, 4) * 60000;
  saveBrainState();

  setTimeout(() => { tick(); }, 900);
  setInterval(() => { tick(); }, 60000);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') tick();
  });
})();
