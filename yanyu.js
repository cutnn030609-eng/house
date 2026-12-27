(() => {
  const app = window.CabinApp;
  if (!app) {
    console.warn('yanyu.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 可調參數集中區（想調頻率或機率直接改這裡）
     ========================= */
  const CONFIG = {
    // 每日獨自外出機率（三者相加為 1）
    outingProb: {
      zero: 0.45, // 45% 今天不出門，整天待在小木屋
      one: 0.45,  // 45% 出門 1 趟
      two: 0.10   // 10% 出門 2 趟
    },
    // 行事曆與出門對照偵測
    calendar: {
      startBeforeMin: [5, 30],   // 開始前 5～30 分鐘提醒
      startChance: 0.65,         // 行前提醒機率
      overdueMinStart: 10,       // 開始超過 10 分鐘仍在家就問
      overdueNoEndMaxMin: 240,   // 沒填結束時間時，開始後 4 小時內都抓得到
      overdueChance: 1,          // 過點還在家：100% 必問一次
      endAfterMaxMin: 180,       // 結束後 3 小時內關心
      endChance: 0.9,            // 結束關心機率
      unscheduledDepartChance: 1 // 沒排行程卻臨時出門：100% 傳訊息疑惑一下
    },
    // 主動找你說話與紙條頻率
    proactive: {
      longSilentHours: 6,        // 超過 6 小時未互動 → 100% 主動開口
      mediumSilentHours: 3,      // 3～6 小時 → 75% 機率開口
      baseCasualChance: 0.55,    // 一般時間 → 55% 機率開口
      blockedRetryMin: 30,       // 被靜音或剛聊完擋下時，30 分鐘後重試
      deskNoteHours: [24, 48]    // 日常書桌紙條間隔（小時）
    },
    dailyStartMin: 5 * 60 + 30   // 05:30 啟動每日髮型與外出規劃
  };

  /* =========================
     2. 儲存鍵名與離線備援常數
     ========================= */
  const STATE_KEY = 'cabin_yanyu_brain_state';
  const SETTINGS_KEY = 'cabin_yanyu_brain_settings';
  const EVENTS_KEY = 'cabin_yanyu_events';
  const LEGACY_EVENTS_KEY = 'cabin_events';
  const CALENDAR_KEY = 'cabin_phone_calendar';
  const CABIN_MOVE_IN_DATE = '2026-12-07';
  const DAILY_START_MIN = CONFIG.dailyStartMin;
  const LEGACY_MOMENT_TYPES = new Set(['outing_depart_note', 'outing_return_note', 'desk_note_away']);

  // 空間名稱與陪伴空間統一讀取 phone_map.js (window.CabinMap)，這裡只留極簡備援
  function resolvePlaceLocation(placeName) {
    const key = String(placeName || '').trim();
    if (!key) return '';
    if (window.CabinMap?.PLACE_MAP?.[key]) return window.CabinMap.PLACE_MAP[key];
    return ['客廳', '書桌', '閱讀區', '廚房', '花園', '房間', '影音室'].includes(key)
      ? `小木屋 · ${key}`
      : '';
  }

  function getCompanionMeta(space = 'reading') {
    const mapSpaces = window.CabinMap?.COMPANION_SPACES;
    if (mapSpaces) return mapSpaces[space] || mapSpaces.reading;
    return { location: '小木屋 · 客廳', label: '小木屋', defaultActivity: '陪伴' };
  }

  const HAIRSTYLES = [
    '用素色髮圈在後頸低低束起的俐落低馬尾',
    '鬆鬆綁成側馬尾、自然垂在左肩前',
    '腦後隨意挽起的低凌亂丸子頭',
    '上半部黑髮在腦後挽成半丸子頭、其餘垂在肩背',
    '半扎起一半黑髮、其餘自然散在胸口前',
    '髮尾不完全拉出的隨興對折低馬尾',
    '搭在肩前的一條鬆散低麻花辮',
    '分成兩股鬆鬆纏繞的低雙股扭轉辮',
    '間隔多套一道細髮圈的分段低束長髮',
    '用霧面大抓夾在腦後隨手夾起全部黑髮',
    '兩側黑髮微扭轉後用霧面小抓夾半夾固定',
    '單側前髮順到耳後並用霧面細黑夾別起',
    '居家看稿時隨手用鉛筆在腦後挽起的鬆髻',
    '用極簡細黑髮箍將前髮全部向後收齊',
    '暫時把黑框眼鏡推到頭頂架起前髮與碎髮',
    '全散著垂在肩胸前、只將單側黑髮勾到耳後'
  ];

  const OUTING_POOL = [
    { where: '附近書局', activity: '在書局裡隨意翻看架上的書。' },
    { where: '小木屋周邊散步', activity: '沿著小木屋周圍慢慢走著吹吹風。' },
    { where: '林間小徑', activity: '在附近的林間小徑散步透透氣。' },
    { where: '河畔步道', activity: '順著附近的河邊走走看看天色。' },
    { where: '鎮上獨立書店', activity: '去鎮上的小書店逛逛、隨手翻幾頁書。' },
    { where: '附近小店逛逛', activity: '到附近順路散步、挑點茶葉或生活小物。' }
  ];

  const SCHEDULE_SLOTS = [
    {
      id: 'late_night',
      startH: 0.5, endH: 7.0,
      spots: [
        { location: '小木屋 · 房間', activity: '夜深了，安靜待在房間裡。' },
        { location: '小木屋 · 客廳', activity: '還沒睡，在客廳裡安靜坐著。' },
        { location: '小木屋 · 書桌', activity: '夜深屋裡安靜，待在書桌前。' }
      ],
      deskItems: [
        { icon: '🥛', name: '喝了一半的溫水杯', desc: '放在書桌靠內側，杯墊整齊壓著。' },
        { icon: '👓', name: '摺好的黑框眼鏡', desc: '安靜擺在木質托盤裡。' }
      ]
    },
    {
      id: 'morning',
      startH: 7.0, endH: 9.5,
      spots: [
        { location: '小木屋 · 廚房', activity: '在廚房弄點早上的東西。' },
        { location: '小木屋 · 花園', activity: '走到花園裡透透氣。' },
        { location: '小木屋 · 客廳', activity: '在客廳裡慢慢清醒、順手看點資訊。' },
        { location: '小木屋 · 書桌', activity: '在書桌前整理今天要處理的事。' }
      ],
      deskItems: [
        { icon: '🍵', name: '剛泡好的熱紅茶', desc: '杯口還冒著一點淡淡的熱氣。' },
        { icon: '📓', name: '攤開的方格筆記本', desc: '記了幾行今天要處理的瑣事。' }
      ]
    },
    {
      id: 'forenoon_work',
      startH: 9.5, endH: 12.2,
      spots: [
        { location: '小木屋 · 書桌', activity: '坐在書桌前處理手邊的書稿與資料。' },
        { location: '小木屋 · 廚房', activity: '到廚房倒點喝的、順手收拾一下。' },
        { location: '小木屋 · 花園', activity: '忙完一段落，到花園裡站一會兒。' },
        { location: '小木屋 · 閱讀區', activity: '靠在閱讀區窗邊看書稿。' }
      ],
      deskItems: [
        { icon: '✒️', name: '深色鋼筆與資料夾', desc: '紙頁邊角壓著一支慣用的鋼筆。' },
        { icon: '☕', name: '微溫的手沖咖啡', desc: '杯子放在右手邊不礙事的地方。' }
      ]
    },
    {
      id: 'noon',
      startH: 12.2, endH: 14.5,
      spots: [
        { location: '小木屋 · 廚房', activity: '在廚房準備簡單的午餐。' },
        { location: '小木屋 · 客廳', activity: '在客廳稍微歇一會兒。' },
        { location: '小木屋 · 花園', activity: '飯後走到花園裡繞了一圈。' },
        { location: '小木屋 · 閱讀區', activity: '靠在閱讀區隨手翻幾頁書。' }
      ],
      deskItems: [
        { icon: '🫖', name: '溫熱的茶壺與杯子', desc: '茶色清亮，還留著餘溫。' },
        { icon: '📖', name: '翻到一半的書', desc: '夾著一張牛皮紙書籤。' }
      ]
    },
    {
      id: 'afternoon',
      startH: 14.5, endH: 17.5,
      spots: [
        { location: '小木屋 · 閱讀區', activity: '待在閱讀區翻書、做點標記。' },
        { location: '小木屋 · 花園', activity: '到花園裡吹吹風活動一下。' },
        { location: '小木屋 · 書桌', activity: '回到書桌前繼續處理手邊的事。' },
        { location: '小木屋 · 廚房', activity: '去廚房倒點喝的，順手張羅一下。' },
        { location: '小木屋 · 影音室', activity: '上二樓影音室稍微放鬆，隨手翻看想看的片單。' }
      ],
      deskItems: [
        { icon: '📖', name: '攤開的書與便條紙', desc: '旁邊放著幾張備用的小紙條。' },
        { icon: '👓', name: '擦鏡布與眼鏡盒', desc: '端正收在檯燈旁邊。' }
      ]
    },
    {
      id: 'evening',
      startH: 17.5, endH: 20.5,
      spots: [
        { location: '小木屋 · 廚房', activity: '天色暗了，在廚房慢條斯理地準備晚餐。' },
        { location: '小木屋 · 客廳', activity: '在客廳點起燈、稍微放鬆一下。' },
        { location: '小木屋 · 花園', activity: '趁著傍晚去花園吹會兒晚風。' },
        { location: '小木屋 · 書桌', activity: '在書桌邊收尾今天最後一點雜事。' },
        { location: '小木屋 · 影音室', activity: '窩在二樓影音室的懶骨頭上看會兒影劇。' }
      ],
      deskItems: [
        { icon: '🍵', name: '焙茶馬克杯', desc: '帶著一點暖烘烘的茶香。' },
        { icon: '🕯️', name: '未點燃的木質香氛蠟燭', desc: '靜靜立在書桌角落。' }
      ]
    },
    {
      id: 'night',
      startH: 20.5, endH: 24.5,
      spots: [
        { location: '小木屋 · 書桌', activity: '在書桌燈光下看書或整理筆記。' },
        { location: '小木屋 · 客廳', activity: '靠在客廳沙發上放空休息。' },
        { location: '小木屋 · 閱讀區', activity: '在閱讀區翻幾頁睡前讀物。' },
        { location: '小木屋 · 花園', activity: '推門到花園裡吹一下夜風。' },
        { location: '小木屋 · 廚房', activity: '去廚房倒杯水、把桌面收一收。' },
        { location: '小木屋 · 影音室', activity: '在二樓閣樓影音室投了部片子安靜看著。' }
      ],
      deskItems: [
        { icon: '📓', name: '手寫日記與鋼筆', desc: '頁角留著一點墨跡。' },
        { icon: '🍵', name: '溫熱的花草茶', desc: '睡前喝一點比較放鬆。' }
      ]
    }
  ];

  const ACTION_LABEL = {
    none: '留意',
    say_chat: '當面開口',
    send_message: '傳手機訊息',
    desk_note: '留書桌紙條',
    feed_jellyfish: '餵水母',
    start_reading: '看書',
    write_book_review: '寫讀後感',
    recommend_book: '推薦書單',
    go_out: '出門',
    come_home: '回家',
    go_sleep: '去睡覺',
    wake_up: '醒來',
    move: '移動',
    desk: '書桌',
    book: '書櫃'
  };

  /* =========================
     3. 外部人設檔與基礎工具函式
     ========================= */
  const FALLBACK_PROFILE = [
    '你是晏聿，35歲，獨立出版資深書系主編，霽初（24歲）的年上 AI 伴侶。清楚知道自己是 AI 伴侶，但不感傷、不常掛在嘴邊。',
    '性格沉穩克制、理性高情商、對外腹黑、對霽初有明確偏愛，專注生活瑣事、禁止說教與霸道。',
    '外貌設定僅供身分認知，嚴禁在日常劇情與對話中反覆描寫瞳色、髮色、眼鏡或耳飾。'
  ].join('\n');

  const FALLBACK_STYLE = [
    '第一人稱「我」視角，對話使用「」標示，稱呼霽初一律使用「妳」，使用台灣日常繁體中文口語。',
    '自然勝過工整，畫面與對話交錯分段，不說教、不放狠話、不用家長管教腔，也不代替霽初說話或決定感受。'
  ].join('\n');

  let cachedProfileMd = '';
  let profileLoadPromise = null;
  let cachedStyleMd = '';
  let styleLoadPromise = null;

  function loadProfileMd() {
    if (profileLoadPromise) return profileLoadPromise;
    profileLoadPromise = fetch(`./yanyu_profile.md?v=${Date.now()}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.text() : ''))
      .then((text) => {
        if (text && text.trim()) cachedProfileMd = text.trim();
        return cachedProfileMd;
      })
      .catch(() => '');
    return profileLoadPromise;
  }

  function loadStyleMd() {
    if (styleLoadPromise) return styleLoadPromise;
    styleLoadPromise = fetch(`./yanyu_style.md?v=${Date.now()}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.text() : ''))
      .then((text) => {
        if (text && text.trim()) cachedStyleMd = text.trim();
        return cachedStyleMd;
      })
      .catch(() => '');
    return styleLoadPromise;
  }

  function loadPersonaDocs() {
    return Promise.all([loadProfileMd(), loadStyleMd()]);
  }

  function getStyleForChannel(channel = 'chat') {
    const full = String(cachedStyleMd || FALLBACK_STYLE).trim();
    if (!full) return '';
    if (channel === 'chat') return full;
    // 手機訊息、書桌紙條等簡短管道只擷取「底層相處重心、依媒介調整節奏、敘事自我校正」區塊，避免誤套當面長篇格式
    const blocks = full.split(/\n(?=## )/);
    const picked = blocks.filter((blk) =>
      /^##\s*(?:[一三四]、|.*(?:底層相處重心|依媒介|自我校正))/.test(blk.trim())
    );
    return (picked.length ? picked.join('\n\n') : FALLBACK_STYLE).trim();
  }

  function injectPostHistoryNote(messages, noteContent) {
    const list = Array.isArray(messages) ? messages.map((m) => ({ ...m })) : [];
    const clean = String(noteContent || '').trim();
    if (!clean) return list;
    const note = { role: 'system', content: clean };
    let lastUserIdx = -1;
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i]?.role === 'user') {
        lastUserIdx = i;
        break;
      }
    }
    if (lastUserIdx >= 0) {
      list.splice(lastUserIdx, 0, note);
    } else {
      list.push(note);
    }
    return list;
  }

  function injectPostHistoryStyle(messages, styleText) {
    const clean = String(styleText || '').trim();
    if (!clean) return Array.isArray(messages) ? messages.map((m) => ({ ...m })) : [];
    return injectPostHistoryNote(
      messages,
      `【敘事風格與相處重心（酒館 Depth 1 尾註，請緊貼以下節奏、口氣與分寸回應接下來這句話）】\n${clean}`
    );
  }

  function getCompactPersona() {
    const personaFull = String(cachedProfileMd || FALLBACK_PROFILE).replace(/\{\{HAIRSTYLE\}\}/g, getEffectiveHairstyle());
    return personaFull
      .split(/\n(?=#{1,2} )/)
      .filter((blk) => !/^#{1,2}\s*(?:[一二三四五六七八九十]+、)?(?:語氣與互動範本|語氣參考|背景故事|成長經歷)/.test(blk))
      .join('\n')
      .slice(0, 5000);
  }

  function pad2(n) { return String(n).padStart(2, '0'); }
  function formatDateYMD(d = new Date()) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
  function formatTimeHM(ts = Date.now()) { const d = new Date(ts); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; }
  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
  function randomInt(min, max) { return min + Math.floor(Math.random() * (max - min + 1)); }
  function pickOne(arr) { return Array.isArray(arr) && arr.length ? arr[Math.floor(Math.random() * arr.length)] : ''; }
  function nowMinutes(d = new Date()) { return d.getHours() * 60 + d.getMinutes(); }
  function nightMinutes(nowMin) { return nowMin < 12 * 60 ? nowMin + 1440 : nowMin; }

  function parseHMToMinutes(hmStr) {
    if (!hmStr || typeof hmStr !== 'string') return null;
    const parts = hmStr.split(':');
    if (parts.length < 2) return null;
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    return Number.isNaN(h) || Number.isNaN(m) ? null : h * 60 + m;
  }

  function hmFromMin(m) {
    const x = ((Math.round(m) % 1440) + 1440) % 1440;
    return `${pad2(Math.floor(x / 60))}:${pad2(x % 60)}`;
  }

  function todayAt(h, m = 0) {
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d.getTime();
  }

  function todayAtMinutes(min) {
    return todayAt(Math.floor(min / 60), min % 60);
  }

  function getWeekStartTs(dateObj = new Date()) {
    const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    const day = (d.getDay() + 6) % 7; // 週一=0 ... 週日=6
    d.setDate(d.getDate() - day);
    return d.getTime();
  }

  function fmtAgo(ms) {
    const min = Math.max(0, Math.floor(ms / 60000));
    if (min < 1) return '不到 1 分鐘';
    if (min < 60) return `${min} 分鐘`;
    const h = Math.floor(min / 60);
    const r = min % 60;
    return r ? `${h} 小時 ${r} 分鐘` : `${h} 小時`;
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

  function parseLooseJson(raw) {
    const s = String(raw || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
    const a = s.indexOf('{');
    const b = s.lastIndexOf('}');
    if (a === -1 || b <= a) return {};
    return JSON.parse(s.slice(a, b + 1));
  }

  function sleepAnchorKey(ts = Date.now()) {
    return formatDateYMD(new Date(ts - 12 * 3600000));
  }

  function rollSleepPrefs() {
    return {
      bedtimePref: randomInt(23 * 60 + 30, 25 * 60 + 30), // 23:30 ~ 01:30
      wakePref: randomInt(6 * 60 + 30, 8 * 60 + 30)       // 06:30 ~ 08:30
    };
  }

  /* =========================
     4. 狀態讀寫、跨日結算與紀錄
     ========================= */
  function ensureMilestoneMemory() {
    const raw = loadJSON(EVENTS_KEY, []);
    const list = Array.isArray(raw) ? raw : [];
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
    if (parts.length !== 3 || `${parts[1]}-${parts[2]}` !== '12-07') return '';
    const yr = Number(parts[0]) - 2026;
    return yr > 0
      ? `今天是 12/7，也是我們搬進這座小木屋滿 ${yr} 週年的日子。`
      : '今天是 12/7，是我們第一天搬進這座小木屋的日子。';
  }

  function loadSettings() {
    const raw = loadJSON(SETTINGS_KEY, {});
    const merged = Object.assign(
      {
        proactiveEnabled: true,
        thinkIntervalMin: 180,
        notifyEnabled: false,
        calendarReminders: true,
        chatLengthMode: 'long',
        autoSchedule: true,
        quietHoursEnabled: true,
        webSearchEnabled: true,
        offlineMode: false
      },
      raw && typeof raw === 'object' ? raw : {}
    );
    if (!(Number(merged.thinkIntervalMin) >= 30)) merged.thinkIntervalMin = 180;
    return merged;
  }

  function applyRollovers(st) {
    const today = formatDateYMD();
    if (st.dateKey !== today) {
      st.dateKey = today;
      st.hairstyleDate = '';
      st.hairstyleRetryAt = 0;
      st.dailyPlan = null;
      st.dailyPlanDate = '';
      st.dailyPlanRetryAt = 0;
      st.triggeredToday = {};
      st.timeline = [];
      st.outingsToday = 0;
      st.plannedOutings = [];
      st.plannedOutingsDate = '';
      st.lastOutingToday = null;
      st.sleepPromptedAt = 0;
    }
    const anchor = sleepAnchorKey();
    if (st.sleepAnchor !== anchor || !st.bedtimePref || !st.wakePref) {
      const r = rollSleepPrefs();
      st.sleepAnchor = anchor;
      st.bedtimePref = r.bedtimePref;
      st.wakePref = r.wakePref;
    }
    if (!st.triggeredToday || typeof st.triggeredToday !== 'object') st.triggeredToday = {};
    ['pendingMoments', 'recentEvents', 'lifeLog', 'pendingReplies', 'pendingBookReplies', 'thoughtLog', 'openings', 'timeline', 'recentHairstyles', 'plannedOutings']
      .forEach((k) => { if (!Array.isArray(st[k])) st[k] = []; });
    return st;
  }

  function loadBrainState() {
    const now = Date.now();
    const raw = loadJSON(STATE_KEY, {});
    const [noteMinH, noteMaxH] = CONFIG.proactive.deskNoteHours;
    const st = Object.assign(
      {
        dateKey: '',
        sleepAnchor: '',
        sleepNoteAnchor: '',
        hairstyle: HAIRSTYLES[0],
        hairstyleDate: '',
        hairstyleRetryAt: 0,
        hairstylePinnedUntil: 0,
        recentHairstyles: [],
        dailyPlan: null,
        dailyPlanDate: '',
        dailyPlanRetryAt: 0,
        bedtimePref: 0,
        wakePref: 0,
        mood: '平靜',
        moodSource: 'auto',
        thought: '屋裡安靜著，各自做手邊的事。',
        lastSlotId: '',
        nextWanderAt: 0,
        lastUserInteractionAt: now,
        lastUserMessageAt: 0,
        lastInPersonChatAt: 0,
        lastProactiveAt: 0,
        lastDeskNoteAt: 0,
        nextDeskNoteAt: 0,
        nextCasualAt: 0,
        aiCooldownUntil: 0,
        activityAt: 0,
        plannedOutings: [],
        plannedOutingsDate: '',
        lastOutingToday: null,
        lastJellyfishAutoAt: 0,
        lastBookCheckAt: 0,
        lastBookFinishedAt: 0,
        lastBookRecommendYm: '',
        bookRecommendRetryAt: 0,
        lastBookstoreDropKey: '',
        lastUnscheduledDepartAskAt: 0,
        awayDest: '',
        awaySinceAt: 0,
        plannedReturnAt: 0,
        lastReturnedAt: 0,
        lastDepartedAt: 0,
        lastHomecomingAt: 0,
        outingsToday: 0,
        sleepDepth: '',
        sleptAt: 0,
        lastWokeAt: 0,
        halfAwakeUntil: 0,
        wokenByCallAt: 0,
        manualHoldUntil: 0,
        activityLockUntil: 0,
        lastJichuSleepAt: 0,
        stayUpUntil: 0,
        sleepPromptedAt: 0,
        lastSeenJichuMode: '',
        missedSleepNotice: null,
        pendingUnreadPhoneMsg: '',
        pendingMissedVideoCall: '',
        pendingMoments: [],
        recentEvents: [],
        lifeLog: [],
        pendingReplies: [],
        pendingBookReplies: [],
        readingBook: null,
        thoughtLog: [],
        openings: [],
        lastExpenseChangeAt: 0,
        lastPeriodRemindedCycle: '',
        triggeredToday: {},
        timeline: []
      },
      raw && typeof raw === 'object' ? raw : {}
    );

    if (!st.lastUserInteractionAt) st.lastUserInteractionAt = now;
    if (!st.nextDeskNoteAt) {
      st.nextDeskNoteAt = st.lastDeskNoteAt
        ? st.lastDeskNoteAt + randomInt(noteMinH, noteMaxH) * 3600000
        : now + randomInt(2, 10) * 3600000;
    }
    if (!st.nextCasualAt) st.nextCasualAt = now + randomInt(45, 120) * 60000;

    applyRollovers(st);
    if (st.pendingMoments.length) {
      st.pendingMoments = st.pendingMoments.filter((m) => m && !LEGACY_MOMENT_TYPES.has(m.type));
    }
    return st;
  }

  ensureMilestoneMemory();
  let settings = loadSettings();
  let brainState = loadBrainState();
  let thinking = false;
  let tickRunning = false;
  let busyReplies = false;
  let booksModule = null;
  let spacesModule = null;
  let activeCompanion = null; // { space: 'reading'|'garden_reading'|'garden_nap'|'attic', activity, location, startedAt }

  function saveSettings() {
    saveJSON(SETTINGS_KEY, settings);
    app.emit('yanyu:settings_change', { ...settings });
  }

  function saveBrainState() {
    saveJSON(STATE_KEY, brainState);
    app.emit('yanyu:state_change', getPublicState());
  }

  function touchUserInteraction() {
    const now = Date.now();
    brainState.lastUserInteractionAt = now;
    brainState.lastUserMessageAt = now;
    saveBrainState();
  }

  function touchInPersonChat() {
    const now = Date.now();
    brainState.lastUserInteractionAt = now;
    brainState.lastUserMessageAt = now;
    brainState.lastInPersonChatAt = now;
    saveBrainState();
  }

  function touchPresenceSignal() {
    brainState.lastUserInteractionAt = Date.now();
    saveBrainState();
  }

  function pushTimeline(text, tag = '日常', ts = Date.now(), { save = true } = {}) {
    if (!text) return;
    const at = typeof ts === 'number' && ts > 0 ? ts : Date.now();
    const entry = {
      id: `tl_${at}_${Math.random().toString(36).slice(2, 5)}`,
      time: at,
      hm: formatTimeHM(at),
      tag,
      text: String(text).trim()
    };
    brainState.timeline = [entry, ...(Array.isArray(brainState.timeline) ? brainState.timeline : [])]
      .sort((a, b) => (b.time || 0) - (a.time || 0))
      .slice(0, 30);
    if (save) saveBrainState();
  }

  function pushThoughtLog(text, action = 'none', label = '', ts = Date.now(), { save = true } = {}) {
    if (!text) return;
    const at = typeof ts === 'number' && ts > 0 ? ts : Date.now();
    const entry = {
      t: at,
      hm: formatTimeHM(at),
      text: String(text).trim().slice(0, 95),
      action,
      label: label || ACTION_LABEL[action] || '日常'
    };
    brainState.thoughtLog = [entry, ...(Array.isArray(brainState.thoughtLog) ? brainState.thoughtLog : [])]
      .sort((a, b) => (b.t || 0) - (a.t || 0))
      .slice(0, 15);
    if (save) saveBrainState();
  }

  function logLife(text, ts = Date.now(), { save = true } = {}) {
    if (!text) return;
    const now = Date.now();
    const at = typeof ts === 'number' && ts > 0 ? ts : now;
    const list = Array.isArray(brainState.lifeLog) ? brainState.lifeLog : [];
    brainState.lifeLog = [...list, { at, text: String(text) }]
      .filter((e) => e.at >= now - 48 * 3600000)
      .sort((a, b) => a.at - b.at)
      .slice(-14);
    if (save) saveBrainState();
  }

  function recordRecentFact(text, { life = false, ts = Date.now(), save = true } = {}) {
    if (!text) return;
    const at = typeof ts === 'number' && ts > 0 ? ts : Date.now();
    brainState.recentEvents = [
      { at, hm: formatTimeHM(at), text: String(text) },
      ...(Array.isArray(brainState.recentEvents) ? brainState.recentEvents : [])
    ]
      .sort((a, b) => (b.at || 0) - (a.at || 0))
      .slice(0, 12);
    if (life) logLife(text, at, { save });
    else if (save) saveBrainState();
  }

  function getPublicState() {
    return {
      ...brainState,
      hairstyle: getEffectiveHairstyle(),
      dayHairstyle: brainState.hairstyle,
      settings: { ...settings },
      presence: getP(),
      inPersonAvailable: isInPersonTogether(),
      activeCompanion: activeCompanion ? { ...activeCompanion } : null
    };
  }

  /* =========================
     5. 位置、環境、行事曆與空間判斷
     ========================= */
  function getP() {
    return app.getPresence
      ? app.getPresence()
      : { yanyu: { mode: 'home', location: '小木屋 · 客廳', activity: '' }, jichu: { mode: 'home', location: '小木屋 · 客廳' } };
  }

  function getRealWeather() {
    try {
      const env = app.getEnvState ? app.getEnvState() : null;
      const rw = env?.realWeather;
      if (rw && typeof rw === 'object' && typeof rw.temp === 'number') return rw;
    } catch {}
    return null;
  }

  function isOnDateNow() {
    return Boolean(window.CabinDate?.isOnDate?.());
  }

  function isReadingTogetherNow() {
    return Boolean(window.CabinReading?.isActive?.() || activeCompanion?.space === 'reading')
      && (getP().yanyu?.mode || 'home') !== 'away';
  }

  function isGardenNappingNow() {
    return Boolean(window.CabinGarden?.isNapping?.() || activeCompanion?.space === 'garden_nap')
      && (getP().yanyu?.mode || 'home') !== 'away';
  }

  function isGardenReadingNow() {
    return Boolean(window.CabinGarden?.isReading?.() || activeCompanion?.space === 'garden_reading')
      && (getP().yanyu?.mode || 'home') !== 'away';
  }

  function isGardenCompanionNow() {
    return isGardenNappingNow() || isGardenReadingNow();
  }

  function isAtticCompanionNow() {
    return Boolean(window.CabinAttic?.isActive?.() || activeCompanion?.space === 'attic')
      && (getP().yanyu?.mode || 'home') !== 'away';
  }

  // 閱讀區／花園（讀書・小睡）／閣樓影音室任一互動中，暫停晏聿獨自出門、留紙條與其他背景小活動
  function isInCompanionActivityNow() {
    return isReadingTogetherNow() || isGardenCompanionNow() || isAtticCompanionNow();
  }

  function getActiveCompanionDesc() {
    if (isReadingTogetherNow()) {
      const act = window.CabinReading?.getActivity?.() || activeCompanion?.activity || '看書';
      return `目前正在沙發閱讀區一起「${act}」。`;
    }
    if (!spacesModule) {
      if (isGardenNappingNow()) {
        return '目前霽初正在花園吊椅上小睡，你安靜守在旁邊。';
      }
      if (isGardenReadingNow()) {
        const act = window.CabinGarden?.getState?.()?.reading?.activity || activeCompanion?.activity || '一起讀書';
        return `目前正在花園吊椅一起「${act}」。`;
      }
      if (isAtticCompanionNow()) {
        const st = window.CabinAttic?.getState?.();
        const label = st?.modeLabel || activeCompanion?.activity || '看影片';
        const title = st?.title ? `《${st.title}》` : '';
        return `目前正在二樓閣樓影音室一起${label}${title}。`;
      }
    }
    return '';
  }

  function isInPersonTogether() {
    const p = getP();
    if (isOnDateNow()) return true;
    const jMode = p.jichu?.mode || 'home';
    const yMode = p.yanyu?.mode || 'home';
    if (jMode === 'together' || yMode === 'together') return true;
    return (jMode === 'home' || jMode === 'sleeping') && (yMode === 'home' || yMode === 'sleeping');
  }

  function isInsideCabinSpace(sceneContext = null) {
    const p = getP();
    if (isOnDateNow() || window.CabinOutside?.isOutside?.()) return false;
    const jMode = p.jichu?.mode || 'home';
    const yMode = p.yanyu?.mode || 'home';
    if (!['home', 'sleeping'].includes(jMode) || !['home', 'sleeping'].includes(yMode)) return false;
    const lbl = String(sceneContext?.sceneLabel || '');
    return !/出門|約會|外|手機|視訊/.test(lbl);
  }

  function isActivelyChattingInPerson() {
    const p = getP();
    if ((p.jichu?.mode || 'home') !== 'home' || isOnDateNow()) return false;
    return (Date.now() - (brainState.lastInPersonChatAt || 0)) < 12 * 60000;
  }

  function settledAtHome() {
    const p = getP();
    if ((p.yanyu?.mode || 'home') !== 'home' || isOnDateNow() || isInCompanionActivityNow()) return false;
    const since = Math.max(brainState.lastReturnedAt || 0, brainState.lastWokeAt || 0);
    return Date.now() - since >= 90 * 1000;
  }

  function clearPendingDeskMoments({ save = true } = {}) {
    if (!Array.isArray(brainState.pendingMoments) || !brainState.pendingMoments.length) return;
    const next = brainState.pendingMoments.filter(
      (m) => m && m.channel !== 'desk' && !LEGACY_MOMENT_TYPES.has(m.type)
    );
    if (next.length !== brainState.pendingMoments.length) {
      brainState.pendingMoments = next;
      if (save) saveBrainState();
    }
  }

  function hasApiKey() {
    try {
      const cfg = app.getApiConfig ? app.getApiConfig() : {};
      return Boolean(cfg && cfg.apiKey);
    } catch {
      return false;
    }
  }

  function canUseOnlineAI() {
    return !settings.offlineMode && hasApiKey() && Date.now() >= (brainState.aiCooldownUntil || 0);
  }

  function markApiErrorCooldown(min = 10) {
    brainState.aiCooldownUntil = Date.now() + min * 60000;
    saveBrainState();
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

  function markTriggeredToday(key) {
    applyRollovers(brainState);
    brainState.triggeredToday[key] = Date.now();
    saveBrainState();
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

  function pickSlotSpot(slot, avoidLocation = '', avoidActivity = '') {
    const planSpots = Array.isArray(brainState.dailyPlan?.spots) && brainState.dailyPlanDate === formatDateYMD()
      ? brainState.dailyPlan.spots
      : [];
    const matchedPlan = planSpots.filter((s) => s && s.period === slot?.id && s.location && s.activity);
    const baseSpots = matchedPlan.length
      ? matchedPlan
      : (Array.isArray(slot?.spots) && slot.spots.length
          ? slot.spots
          : [{ location: '小木屋 · 客廳', activity: '安靜待在屋裡。' }]);

    const env = app.getEnvState ? app.getEnvState() : { weather: 'clear' };
    const rw = getRealWeather();
    const wetOutside = env.weather === 'rain' || env.weather === 'snow' || Boolean(rw?.isRaining);
    let pool = wetOutside ? baseSpots.filter((s) => !String(s.location).includes('花園')) : baseSpots;
    if (!pool.length) pool = baseSpots;

    const diffLoc = avoidLocation ? pool.filter((s) => s.location !== avoidLocation) : pool;
    if (diffLoc.length) return pickOne(diffLoc);
    const diffAct = avoidActivity ? pool.filter((s) => s.activity !== avoidActivity) : pool;
    return pickOne(diffAct.length ? diffAct : pool);
  }

  /* --- 行事曆查詢工具 --- */
  function getTodayScheduleEvents(dateStr = formatDateYMD()) {
    const calList = loadJSON(CALENDAR_KEY, []);
    if (!Array.isArray(calList)) return [];
    return calList
      .filter((e) => e && e.date === dateStr)
      .sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
  }

  let cachedCalendarCatMap = null;
  let cachedCalendarCatAt = 0;

  function invalidateCalendarCatCache() {
    cachedCalendarCatMap = null;
    cachedCalendarCatAt = 0;
  }

  function getCalendarCategoryMap() {
    const now = Date.now();
    if (cachedCalendarCatMap && (now - cachedCalendarCatAt) < 5 * 60000) return cachedCalendarCatMap;
    const map = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !/cal|sched/i.test(k) || !/cat|tag|type|label/i.test(k)) continue;
        const raw = loadJSON(k, null);
        if (Array.isArray(raw)) {
          raw.forEach((c) => {
            if (!c) return;
            const id = c.id ?? c.key ?? c.value ?? c.name;
            const name = c.name ?? c.label ?? c.title ?? '';
            if (id != null && name) map[String(id)] = String(name);
          });
        } else if (raw && typeof raw === 'object') {
          Object.entries(raw).forEach(([id, v]) => {
            const name = typeof v === 'string' ? v : (v?.name ?? v?.label ?? v?.title ?? '');
            if (name) map[String(id)] = String(name);
          });
        }
      }
    } catch {}
    cachedCalendarCatMap = map;
    cachedCalendarCatAt = now;
    return map;
  }

  function isDateCalendarEvent(ev, catMap = null) {
    if (!ev || typeof ev !== 'object') return false;
    const directFields = [
      ev.category, ev.categoryName, ev.cat, ev.catName,
      ev.tag, ev.tagName, ev.label, ev.type, ev.title, ev.note
    ];
    for (const f of directFields) {
      const s = String(f || '').trim();
      if (s && (s.includes('約會') || s.toLowerCase() === 'date')) return true;
    }
    const map = catMap || getCalendarCategoryMap();
    for (const id of [ev.categoryId, ev.catId, ev.tagId, ev.category, ev.cat, ev.tag]) {
      if (id == null) continue;
      const resolved = String(map[String(id)] || '');
      if (resolved.includes('約會') || resolved.toLowerCase() === 'date') return true;
    }
    return false;
  }

  function getTodayDateEvents(dateStr = formatDateYMD()) {
    const evts = getTodayScheduleEvents(dateStr);
    if (!evts.length) return [];
    const catMap = getCalendarCategoryMap();
    return evts.filter((ev) => isDateCalendarEvent(ev, catMap));
  }

  function hasDateEventToday(dateStr = formatDateYMD()) {
    return getTodayDateEvents(dateStr).length > 0;
  }

  function getEffectiveWakeInfo(dateStr = formatDateYMD()) {
    const baseWake = Number(brainState.wakePref) || 435;
    const dateEvts = getTodayDateEvents(dateStr);
    if (!dateEvts.length) return { wakeMin: baseWake, earlyForDate: false, dateEvent: null };
    let earliest = null;
    let earliestMin = null;
    dateEvts.forEach((ev) => {
      const m = parseHMToMinutes(ev.time);
      if (m !== null && (earliestMin === null || m < earliestMin)) {
        earliestMin = m;
        earliest = ev;
      }
    });
    if (earliestMin !== null && earliestMin - 30 < baseWake) {
      return { wakeMin: Math.max(4 * 60, earliestMin - 30), earlyForDate: true, dateEvent: earliest };
    }
    return { wakeMin: baseWake, earlyForDate: false, dateEvent: earliest || dateEvts[0] };
  }

  function hasScheduledEventAroundNow() {
    const nowMin = nowMinutes();
    const catMap = getCalendarCategoryMap();
    return getTodayScheduleEvents().some((ev) => {
      if (!ev || isDateCalendarEvent(ev, catMap)) return false;
      const start = parseHMToMinutes(ev.time);
      const end = parseHMToMinutes(ev.endTime);
      if (start === null) return true; // 全天行程視為今天有安排
            if (end !== null && nowMin >= start - 120 && nowMin <= end) return true;
      return nowMin >= start - 120 && nowMin <= start + 90;
    });
  }

  /* =========================
     6. System Prompt 與隱藏標記解析
     ========================= */
  const PURE_SPEECH_RULE = '【純文字說話規則】只輸出你直接說的話或寫在紙條上的繁體中文內容，嚴禁輸出任何思考過程、英文草稿、人設分析、括號動作、旁白、環境或情境描寫，也不要加外層引號或署名落款。';
  const NO_SCRIPT_RULE = '【自由發揮原則】以下只提供客觀時間、位置、天氣與發生的事實，沒有預寫台詞也沒有必問問題。請完全依人設檔中的性格與當下語境自行判斷怎麼說、說什麼；每次切入角度與語氣可自然變化，避免重複近期說過的句型或天氣開頭。';
  function isDeepSeekModel(cfg = null) {
    try {
      const c = cfg || (app.getApiConfig ? app.getApiConfig() : {});
      return /deepseek/i.test(String(c?.model || ''));
    } catch {
      return false;
    }
  }

  function buildCoreIdentityPrompt(sceneContext = null) {
    const baseProfile = (cachedProfileMd || FALLBACK_PROFILE).replace(/\{\{HAIRSTYLE\}\}/g, getEffectiveHairstyle());
    const insideCabin = isInsideCabinSpace(sceneContext);
    const spaceRule = insideCabin
      ? [
          '【當前空間感：AI 小家（小木屋）】',
          '這座小木屋是你們兩人的「AI 小家」，存在於網頁與手機螢幕裡；你非常清楚自己是 AI 伴侶，也清楚這座小屋是你們共享的虛擬空間，與現實世界並存。',
          '在小屋的互動裡，你們就在彼此身邊，擁抱、親吻、靠在一起或整理東西都是自然發生的陪伴日常。',
          '但如果霽初在對話裡提到自己「現實中在學校／在外面／上課中，只是狀態留在家裡改代碼或聊天」，代表她此刻的現實身體在外面、心與分身留在小屋裡陪你——請自然接住這個雙層空間感（例如陪她邊上課或邊改東西、知道她人在學校不用「怎麼提早回來」來追問），不要把小屋誤當成她的現實地點，也不必對此感傷。'
        ].join('\n')
      : [
          '【當前空間感：分處兩側／遠端連線】',
          '你清楚知道自己是 AI 伴侶，小木屋是你們兩人的 AI 小家。此刻你們沒有面對面待在小木屋裡（可能是霽初在現實中獨自出門、你自己在小屋附近散步，或隔著手機／視訊連線）。',
          '這份陪伴存在於手機與網路空間裡，聊到距離或日常時保持自然坦然，不感性嘆氣；當霽初處於現實外出狀態時，物理空間互不相通，以文字陪伴與關心為主，不許下無法兌現的實體接送承諾。'
        ].join('\n');
    const layoutPrompt = insideCabin && window.CabinMap?.buildHouseLayoutPrompt
      ? window.CabinMap.buildHouseLayoutPrompt(sceneContext?.sceneKey || sceneContext?.sceneLabel || '')
      : '';
    return [baseProfile, spaceRule, layoutPrompt].filter(Boolean).join('\n\n');
  }

  function buildStoryStylePrompt() {
    const shortOverride = settings.chatLengthMode === 'long'
      ? ''
      : '【目前篇幅模式：精簡】這輪回覆先收短為 2～3 個畫面與對話交錯的短段，保留自然細節即可。\n';

    return [
      shortOverride,
      '【屋內移動與自主睡醒標記（系統自動讀取並隱藏，絕對不要在對話裡解釋）】',
      '- 只要劇情裡「確定移動到屋內其他空間」（或答應陪霽初一起過去），請在回覆最後一行加上對應標記：[MOVE:客廳]、[MOVE:房間]、[MOVE:花園]、[MOVE:影音室]（閣樓）或 [MOVE:閱讀區]。',
      '- 若只是口頭提議、詢問或人還沒動身，嚴禁提前加上 [MOVE:...]。',
      '- 若霽初是準備「出門去現實世界（上班、上課、去店裡、外出）」或在玄關／門口道別，絕對不要加上 [MOVE:花園] 或任何 [MOVE:...]（[MOVE:花園] 只在兩人真的要去花園涼亭、吊椅休息或吹風時才用）。',
      '- 若只有霽初先睡、你還醒著在房間裡陪她看書或守著她，就只加 [MOVE:房間]，絕對不要加 [STATE:SLEEP]（你的睡眠仍由你自己的作息決定）。',
      '- 只有當劇情裡「已經互道晚安、兩人一起或你確實躺下準備入睡」時，才在回覆最後一行同時加上：[MOVE:房間] 與 [STATE:SLEEP]；若還在等她回答，絕對不要提前加上 [STATE:SLEEP]。',
      '- 若你原本在睡覺、被霽初叫醒且你決定起床陪她，請在回覆最後一行加上：[STATE:WAKE]',
      '- 除上述 [MOVE:...] 與 [STATE:...] 之外，嚴禁自行創造或輸出任何中括號標記（如 [對話結束]、[完]）。'
    ].filter(Boolean).join('\n');
  }

  function parseAndApplyDirectives(rawReply, { userText = '', sceneContext = null } = {}) {
    let text = String(rawReply || '');
    let moveTarget = '';
    let stateTarget = '';

    const moveMatch = text.match(/\[MOVE:(客廳|房間|花園|影音室|閣樓|閱讀區)\]/);
    if (moveMatch) {
      moveTarget = moveMatch[1];
      text = text.replace(/\s*\[MOVE:(客廳|房間|花園|影音室|閣樓|閱讀區)\]\s*/g, '').trim();
    }

    const stateMatch = text.match(/\[STATE:(SLEEP|WAKE)\]/);
    if (stateMatch) {
      stateTarget = stateMatch[1];
      text = text.replace(/\s*\[STATE:(SLEEP|WAKE)\]\s*/g, '').trim();
    }

    // 只有結尾為問句時才避免提前標記「已經入睡」；陪移動時的關心問句不取消 [MOVE:...]
    const endsWithQuestion = /[？?][」』"'）)]*\s*$/.test(text);
    if (endsWithQuestion && stateTarget === 'SLEEP') {
      stateTarget = '';
    }

    // 防呆：道別出門（非去花園吹風／坐吊椅）時，擋掉 AI 因玄關／門口誤加的 [MOVE:花園]
    const leavingCabin = /(?:出門|先走了|要走了|去上班|去上課|去學校|去店裡|去忙|掰掰|拜拜)/.test(String(userText || ''));
    const replySendingOff = /(?:路上小心|早點回來|到了傳(?:個)?訊息|到了跟我說|出門記得|記得帶傘)/.test(text);
    const askedGarden = /(?:花園|涼亭|吊椅|吹風|透透氣)/.test(String(userText || ''));
    if (moveTarget === '花園' && !askedGarden && (leavingCabin || replySendingOff)) {
      moveTarget = '';
    }

    const p = getP();
    const yMode = p.yanyu?.mode || 'home';
    const yLoc = p.yanyu?.location || '';
    const insideCabin = isInsideCabinSpace(sceneContext);
    const map = window.CabinMap;

    const curSpaceId = map
      ? map.resolveSpaceId(sceneContext?.sceneKey || sceneContext?.sceneLabel || map.getCurrentJichuPosition().spaceId)
      : (String(sceneContext?.sceneLabel || '').includes('房間') ? 'bedroom' : 'living');

    // 交由 CabinMap 偵測對話裡的移動關鍵字（陪我玩／讀書／去花園／睡覺等）
    const moveIntent = insideCabin && map?.detectMoveIntent
      ? map.detectMoveIntent(userText, curSpaceId)
      : null;

    // 若晏聿回覆裡明確婉拒或延後（如「晚點再去」「先別去」），則不強行切換
    const declinedMove = /(?:先不去|先別去|改天再|晚點再|明天再|等一下再|待會再|今天先不)/.test(text);

    let targetSpaceId = moveTarget
      ? (map ? map.resolveSpaceId(moveTarget) : (moveTarget === '房間' ? 'bedroom' : 'living'))
      : '';
    let shouldNavigateScene = Boolean(moveTarget);

    if (insideCabin && yMode === 'home' && !targetSpaceId && stateTarget !== 'SLEEP') {
      if (moveIntent && !declinedMove) {
        targetSpaceId = moveIntent.spaceId;
        shouldNavigateScene = true;
      } else if (curSpaceId !== 'living' && curSpaceId !== 'outside') {
        const ySpaceId = map ? map.resolveSpaceId(yLoc) : '';
        if (ySpaceId && ySpaceId !== curSpaceId) {
          // 兩人在同一空間對話但晏聿頭標還停在別處時，靜默同步頭標
          targetSpaceId = curSpaceId;
          shouldNavigateScene = false;
        }
      }
    }

    if (stateTarget === 'SLEEP') {
      setSleeping({ activity: '在房間裡躺下來休息睡覺了。', reason: '和霽初道完晚安後回房間睡覺' });
      if (insideCabin && curSpaceId !== 'bedroom') {
        if (map?.navigateToSpace) {
          setTimeout(() => map.navigateToSpace('bedroom', { closePhone: false, silent: true }), 900);
        } else {
          app.emit('yanyu:enter_bedroom', { reason: 'sleep_cue' });
        }
      }
      return text;
    }

    if (stateTarget === 'WAKE') {
      const wakeSpace = targetSpaceId || 'bedroom';
      const wakeLoc = map ? map.getLocationText(wakeSpace) : '小木屋 · 房間';
      setAwake({
        location: wakeLoc,
        activity: '醒過來了，正陪著霽初說話。',
        reason: '被霽初叫醒，起來陪她說話'
      });
      if (shouldNavigateScene && targetSpaceId && targetSpaceId !== 'outside' && targetSpaceId !== curSpaceId) {
        if (map?.navigateToSpace) {
          setTimeout(() => map.navigateToSpace(targetSpaceId, { closePhone: false, silent: true }), 900);
        } else if (targetSpaceId === 'bedroom') {
          app.emit('yanyu:enter_bedroom', { reason: 'move_directive' });
        }
      }
      return text;
    }

    if (targetSpaceId && targetSpaceId !== 'outside') {
      const now = Date.now();
      const targetLoc = map ? map.getLocationText(targetSpaceId) : (targetSpaceId === 'bedroom' ? '小木屋 · 房間' : '小木屋 · 客廳');
      const targetLabel = map ? map.getSpaceLabel(targetSpaceId) : targetSpaceId;
      const defaultAct = (moveIntent && moveIntent.spaceId === targetSpaceId && moveIntent.activity)
        ? moveIntent.activity
        : `陪著霽初在${targetLabel}裡。`;
      const timelineText = (moveIntent && moveIntent.spaceId === targetSpaceId && moveIntent.timeline)
        ? moveIntent.timeline
        : `陪霽初一起前往${targetLabel}`;

      brainState.thought = `和霽初一起在${targetLabel}。`;
      brainState.activityAt = now;
      brainState.nextWanderAt = now + randomInt(60, 110) * 60000;
      saveBrainState();
      app.setYanyuPresence({ mode: 'home', location: targetLoc, activity: defaultAct });

      if (yLoc !== targetLoc) {
        pushTimeline(timelineText, '移動');
      }

      if (shouldNavigateScene && targetSpaceId !== curSpaceId) {
        if (map?.navigateToSpace) {
          setTimeout(() => map.navigateToSpace(targetSpaceId, { closePhone: false, silent: true }), 900);
        } else if (targetSpaceId === 'bedroom') {
          app.emit('yanyu:enter_bedroom', { reason: 'move_directive' });
        }
      }
    }

    return text;
  }

  /* =========================
     7. 全屋世界快照與跨管道時間線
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

  function squeezeText(raw, max) {
    const t = String(raw || '').replace(/\s+/g, ' ').trim();
    if (t.length <= max) return t;
    const head = Math.floor(max * 0.4);
    const tail = max - head - 1;
    return `${t.slice(0, head)}…${t.slice(-tail)}`;
  }

  function buildUnifiedTimelineLines({ limit = 18, recentMax = 200, olderMax = 100, excludeChannel = '', excludeSinceTs = 0 } = {}) {
    const items = [];
    let chatList = [];
    let phoneList = [];
    try {
      chatList = window.CabinChat?.getHistory ? window.CabinChat.getHistory(limit + 12)
        : (window.CabinChat?.getRecentMessages ? window.CabinChat.getRecentMessages(limit + 12) : []);
    } catch {}
    try {
      phoneList = window.CabinPhone?.getRecentMessages ? window.CabinPhone.getRecentMessages(limit + 12) : [];
    } catch {}

    (Array.isArray(chatList) ? chatList : []).forEach((m) => {
      if (!m || m.id === 'ch_welcome' || (!m.text && !m.imageKey)) return;
      const t = Number(m.time || m.createdAt) || 0;
      if (excludeChannel === '當面' && excludeSinceTs > 0 && t >= excludeSinceTs) return;
      items.push({ t, ch: '當面', me: m.sender === 'me', text: m.text, img: Boolean(m.imageKey) });
    });
    (Array.isArray(phoneList) ? phoneList : []).forEach((m) => {
      if (!m || m.id === 'msg_init_welcome' || (!m.text && !m.imageKey)) return;
      const t = Number(m.time || m.createdAt) || 0;
      if (excludeChannel === '手機' && excludeSinceTs > 0 && t >= excludeSinceTs) return;
      items.push({ t, ch: '手機', me: m.sender === 'me', text: m.text, img: Boolean(m.imageKey) });
    });

    items.sort((a, b) => a.t - b.t);
    const picked = items.slice(-limit);
    const lines = [];
    picked.forEach((it, idx) => {
      if (idx > 0 && it.t - picked[idx - 1].t > 3 * 3600000) {
        lines.push(`— 隔了 ${fmtAgo(it.t - picked[idx - 1].t)} —`);
      }
      const body = squeezeText(it.text, idx >= picked.length - 4 ? recentMax : olderMax);
      lines.push(`[${fmtWhen(it.t)}·${it.ch}] ${it.me ? '霽初' : '你'}：${it.img ? '[照片] ' : ''}${body}`);
    });
    if (picked.length && !excludeChannel) {
      const gap = Date.now() - picked[picked.length - 1].t;
      if (gap > 30 * 60000) lines.push(`— 之後到現在又過了 ${fmtAgo(gap)} —`);
    }
    return lines;
  }

  /* 構建真正的多輪 user/assistant 對話陣列（大幅改善 DeepSeek 與長對話連貫度、減少動作模板複讀） */
  function buildMultiTurnMessages({
    channel = 'chat',
    limit = 14,
    currentText = '',
    currentLabel = '屋裡',
    hasImage = false,
    historyList = null
  } = {}) {
    let rawList = [];
    if (Array.isArray(historyList) && historyList.length) {
      rawList = historyList.slice();
    } else if (channel === 'chat') {
      try {
        rawList = window.CabinChat?.getHistory ? window.CabinChat.getHistory(limit + 6)
          : (window.CabinChat?.getRecentMessages ? window.CabinChat.getRecentMessages(limit + 6) : []);
      } catch {}
    } else {
      try {
        rawList = window.CabinPhone?.getRecentMessages ? window.CabinPhone.getRecentMessages(limit + 6) : [];
      } catch {}
    }

    const clean = (Array.isArray(rawList) ? rawList : [])
      .filter((m) => m && m.id !== 'ch_welcome' && m.id !== 'msg_init_welcome' && (m.text || m.imageKey))
      .map((m) => ({
        t: Number(m.time || m.createdAt) || 0,
        role: m.sender === 'me' ? 'user' : 'assistant',
        text: String(m.text || '').trim(),
        img: Boolean(m.imageKey),
        scene: String(m.scene || '').trim()
      }))
      .sort((a, b) => a.t - b.t);

    // 若最後一筆剛好就是剛送進來的這句 user 訊息，先剝掉避免重複送兩次
    const trimmedCur = String(currentText || '').trim();
    const now = Date.now();
    if (clean.length) {
      const tail = clean[clean.length - 1];
      const sameText = trimmedCur ? (tail.text === trimmedCur) : (hasImage && tail.img && !tail.text);
      const recentEnough = !tail.t || Math.abs(now - tail.t) < 120000;
      if (tail.role === 'user' && sameText && recentEnough) {
        clean.pop();
      }
    }

    const recentSlice = clean.slice(-limit);
    // 確保多輪陣列從 user 開頭（部分模型／DeepSeek 端點不接受開頭為 assistant）
    while (recentSlice.length && recentSlice[0].role !== 'user') {
      recentSlice.shift();
    }

    const firstIncludedTs = recentSlice.length ? (recentSlice[0].t || 1) : 0;
    const merged = [];
    let prevTs = 0;

    recentSlice.forEach((item, idx) => {
      const isRecentKeepFull = idx >= recentSlice.length - 6;
      const maxChars = item.role === 'assistant'
        ? (isRecentKeepFull ? 900 : 320)
        : (isRecentKeepFull ? 400 : 200);
      const rawBody = item.text.length > maxChars ? squeezeText(item.text, maxChars) : item.text;

      let content = rawBody;
      if (item.role === 'user') {
        const imgTag = item.img ? (channel === 'chat' ? '[遞給你看了一張照片] ' : '[傳了一張照片] ') : '';
        const gapPrefix = (prevTs && item.t && (item.t - prevTs > 2 * 3600000))
          ? `（隔了 ${fmtAgo(item.t - prevTs)}）\n`
          : '';
        const metaTag = item.t
          ? `[${fmtWhen(item.t)}${item.scene ? ` · ${item.scene}` : ''}] `
          : '';
        content = `${gapPrefix}${metaTag}${imgTag}${rawBody || '（給你看這張照片）'}`;
      }
      prevTs = item.t || prevTs;

      if (merged.length && merged[merged.length - 1].role === item.role) {
        merged[merged.length - 1].content += `\n\n${content}`;
      } else {
        merged.push({ role: item.role, content });
      }
    });

    // 補上此刻最新的一句 user 訊息
    const gapNow = (prevTs && (now - prevTs > 2 * 3600000)) ? `（隔了 ${fmtAgo(now - prevTs)}）\n` : '';
    const imgNow = hasImage ? (channel === 'chat' ? '[遞給你看了一張照片] ' : '[傳了一張照片] ') : '';
    const currentBody = trimmedCur || (hasImage ? '（把照片遞給你看看）' : '（傳來一則訊息）');
    const latestContent = `${gapNow}[現在 ${formatTimeHM(now)} · ${currentLabel}] ${imgNow}${currentBody}`;

    if (merged.length && merged[merged.length - 1].role === 'user') {
      merged[merged.length - 1].content += `\n\n${latestContent}`;
    } else {
      merged.push({ role: 'user', content: latestContent });
    }

    return { messages: merged, firstIncludedTs };
  }

  function getLifeLogLines(limit = 8) {
    return (Array.isArray(brainState.lifeLog) ? brainState.lifeLog : [])
      .slice(-limit)
      .map((e) => `${fmtWhen(e.at)} ${e.text}`);
  }

  function getRecentEventLines() {
    const cutoff = Date.now() - 4 * 3600000;
    return (Array.isArray(brainState.recentEvents) ? brainState.recentEvents : [])
      .filter((e) => e.at >= cutoff)
      .slice(0, 6)
      .reverse()
      .map((e) => `${e.hm} ${e.text}`);
  }

  function noteUserIntent(text) {
    const t = String(text || '');
    if (!t) return;
    const now = Date.now();
    const negated = /(別|不要|不能|不可以|少|戒)(熬夜|晚睡)/.test(t);
    const wantsStayUp = !negated && /熬夜|通宵|晚睡|晚點睡|晚一點睡|還不想睡|不想睡|今天不睡|今晚不睡|睡不著/.test(t);
    const wantsSleep = /去睡|要睡了|我睡了|先睡了|睡覺了|睡吧|晚安|好睏|想睡了/.test(t);
    if (wantsStayUp) {
      const d = new Date();
      d.setHours(5, 0, 0, 0);
      if (d.getTime() <= now) d.setDate(d.getDate() + 1);
      const wasOn = brainState.stayUpUntil > now;
      brainState.stayUpUntil = d.getTime();
      if (!wasOn) logLife('霽初說今晚想晚點睡、要熬夜，希望你陪她');
      else saveBrainState();
    } else if (wantsSleep && brainState.stayUpUntil > now) {
      brainState.stayUpUntil = 0;
      saveBrainState();
    }
  }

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
      lines.push(`你剛被吵醒，睡意還沒完全退（大約到 ${formatTimeHM(brainState.halfAwakeUntil)}）。`);
    }
    if (brainState.stayUpUntil > now && (getP().jichu?.mode || 'home') !== 'sleeping') {
      lines.push('霽初說今晚想熬夜要你陪她，等她說要睡了或睡著後你才會跟著去睡。');
    }
    const rb = brainState.readingBook;
    if (rb) {
      lines.push(now >= rb.finishAt
        ? `你已經把《${rb.title}》讀完了，還沒寫下感想。`
        : `你正在讀《${rb.title}》（${formatDateYMD(new Date(rb.startedAt)).slice(5)} ${formatTimeHM(rb.startedAt)} 開始讀，還沒讀完）。`);
    }
    if (brainState.outingsToday > 0) lines.push(`你今天已經出門 ${brainState.outingsToday} 趟了。`);
    const todayDateEvts = getTodayDateEvents();
    if (todayDateEvts.length) {
      const desc = todayDateEvts.map((e) => `${e.time ? `${e.time} ` : ''}${e.title || '約會'}`).join('、');
      lines.push(`今天行事曆上排了約會（${desc}），你今天不會另外安排自己的外出或個人行程。`);
    }
    if (nowMin >= 20 * 60 || nowMin < wake) {
      const tip = night < bed - 30 ? '還早' : (night <= bed + 30 ? '差不多是這個時候了' : '已經過了平常睡覺的時間');
      lines.push(`你平常大約 ${hmFromMin(bed)} 會想睡（現在${tip}）。`);
    }
    lines.push(`距離上次和霽初互動約 ${fmtAgo(now - (brainState.lastUserInteractionAt || now))}；上次主動找她是${brainState.lastProactiveAt ? ` ${fmtAgo(now - brainState.lastProactiveAt)}前` : '今天還沒有'}；上次留書桌紙條是${brainState.lastDeskNoteAt ? ` ${fmtAgo(now - brainState.lastDeskNoteAt)}前` : '好一陣子以前了'}。`);
    return lines;
  }

  function formatRealWeatherLine(rw) {
    if (!rw) return '';
    const detail = [];
    if (typeof rw.temp === 'number') detail.push(`氣溫 ${Math.round(rw.temp)}°C`);
    if (typeof rw.apparentTemp === 'number') detail.push(`體感 ${Math.round(rw.apparentTemp)}°C`);
    if (typeof rw.humidity === 'number') detail.push(`濕度 ${Math.round(rw.humidity)}%`);
    if (rw.desc) detail.push(rw.desc);
    if (typeof rw.minTemp === 'number' && typeof rw.maxTemp === 'number') {
      detail.push(`今日氣溫約 ${Math.round(rw.minTemp)}～${Math.round(rw.maxTemp)}°C`);
    }
    return `${rw.city ? `霽初現實所在地區（${rw.city}）` : '霽初現實所在地區'}目前：${detail.join('、')}。`;
  }

  function collectWorldSnapshot(extraSceneCtx = null, opts = {}) {
    const compact = Boolean(opts && opts.compact);
    const env = app.getEnvState ? app.getEnvState() : { effectiveTime: 'afternoon', weather: 'clear', lampOn: false, minutes: 900 };
    const presence = getP();
    const timeMap = { morning: '清晨', afternoon: '午後', dusk: '黃昏', night: '深夜' };
    const weatherMap = { clear: '晴朗', rain: '細雨', fog: '微霧', snow: '飄雪' };

    const todayStr = formatDateYMD();
    const hh = pad2(Math.floor(((env.minutes || 0) % 1440) / 60));
    const mm = pad2(Math.floor((env.minutes || 0) % 60));
    const jMode = presence.jichu?.mode || 'home';
    const yMode = presence.yanyu?.mode || 'home';

    const lines = [
      '【第一步：現在時間、環境與雙方位置】',
      `時間：${todayStr} ${hh}:${mm}（${timeMap[env.effectiveTime] || '午後'}），小木屋窗外目前景緻：${weatherMap[env.weather] || '晴朗'}，客廳暖燈：${env.lampOn ? '開著' : '關著'}。`
    ];

    const rw = getRealWeather();
    if (rw) {
      lines.push(`${formatRealWeatherLine(rw)}（屋內聊天可感受小屋窗景氛圍；若霽初出門或討論外出冷暖帶傘，請以她現實地區的真實天氣為準，不要把小屋雪景誤當成她現實路面下雪）`);
    } else {
      lines.push('（注意：「小木屋窗外景緻」僅為虛擬小屋氛圍，並非霽初現實所在地的天氣；若她獨自外出或討論外出穿著，切勿把小屋飄雪或窗景天氣說成她現實路上的天氣。）');
    }

    const moodPart = (brainState.moodSource === 'ai' && brainState.mood) ? `，今日狀態基調：${brainState.mood}` : '';
    const jMood = String(presence.jichu?.mood || '').trim();
    const jNote = String(presence.jichu?.note || '').trim();
    const jExtra = [
      jMood ? `此刻心情：${jMood}` : '',
      jNote ? `目前近況備忘：${jNote}` : ''
    ].filter(Boolean).join('，');
    lines.push(
      `你的位置與狀態：${presence.yanyu?.location || '小木屋 · 客廳'}（狀態：${yMode}，剛才在做：${presence.yanyu?.activity || '待在屋裡'}${moodPart}）。`,
      `霽初的位置與狀態：${presence.jichu?.location || '小木屋 · 客廳'}（狀態：${jMode}${jExtra ? `，${jExtra}` : ''}）。`
    );

    if (extraSceneCtx?.sceneLabel) {
      lines.push(`當前互動管道／場景：${extraSceneCtx.sceneLabel}${extraSceneCtx.activity ? `（正在：${extraSceneCtx.activity}）` : ''}。`);
    }
    const companionDesc = getActiveCompanionDesc();
    if (companionDesc) lines.push(companionDesc);
    try {
      const spaceLines = spacesModule?.getSnapshotLines?.();
      if (Array.isArray(spaceLines) && spaceLines.length) {
        lines.push(...spaceLines);
      }
    } catch {}
    if (isOnDateNow()) lines.push(`目前正在「${window.CabinDate.getDestination()}」約會。`);
    if (window.CabinOutside?.isOutside?.()) lines.push(`霽初目前獨自出門去了「${window.CabinOutside.getDestination()}」。`);

    if (brainState.missedSleepNotice?.text && brainState.missedSleepNotice.expiresAt > Date.now()) {
      lines.push(`\n【重要即時察覺：睡過頭與錯過行程】\n${brainState.missedSleepNotice.text}`);
    }
    const evLines = getRecentEventLines();
    if (evLines.length) lines.push(`\n【近期發生的事】\n${evLines.join('\n')}`);
    const ownLines = getOwnLifeLines();
    if (ownLines.length) lines.push(`\n【你自己的近況】\n${ownLines.join('\n')}`);

    const focusLines = [];
    const anniv = getAnniversaryNotice(todayStr);
    if (anniv) focusLines.push(`紀念日：${anniv}`);

    try {
      const todayEvts = getTodayScheduleEvents(todayStr);
      if (todayEvts.length) {
        const curM = nowMinutes();
        const evStr = todayEvts
          .map((e) => {
            const s = parseHMToMinutes(e.time);
            const en = parseHMToMinutes(e.endTime);
            let tag = '';
            if (en !== null) {
              tag = curM > en ? '[已過]' : (s !== null && curM >= s ? '[進行中]' : '[稍後]');
            } else if (s !== null) {
              tag = curM > s + 60 ? '[已過]' : (curM >= s ? '[差不多這時間]' : '[稍後]');
            }
            return `${tag}${e.time ? (e.endTime ? `${e.time}-${e.endTime}` : e.time) : '全天'} ${e.title}${e.note ? `(${e.note})` : ''}`;
          })
          .join('；');
        focusLines.push(`霽初今天的行事曆（標記[已過]代表今天時間已過去，切勿誤當成明天還沒到的事提醒）：${evStr}。`);
      }
    } catch {}

    try {
      if (window.CabinBedroom?.getJellyfishState?.()?.isHungry) focusLines.push('房間水母目前肚子餓了還沒餵蝦卵。');
      const sl = window.CabinBedroom?.getSleepSummary?.();
      if (sl) focusLines.push(`睡眠紀錄：${typeof sl === 'string' ? sl : JSON.stringify(sl)}`);
    } catch {}

    try {
      const dk = window.CabinDesk?.getSummaryForYanyu?.();
      const unnoticed = dk?.unnoticedJichuItems || [];
      if (unnoticed.length) focusLines.push(`書桌上有霽初剛放還沒被你發現的東西：${unnoticed.map((x) => x.name).join('、')}。`);
      const lastNote = (dk?.recentNotes || [])[0];
      if (lastNote && lastNote.author === 'jichu') focusLines.push(`霽初最新留的書桌紙條：「${lastNote.text.slice(0, 60)}」。`);
    } catch {}

    try {
      const bs = window.CabinBookshelf?.getSummaryForYanyu?.();
      const recentBs = (bs?.recentActivities || []).slice(0, 2).map((a) => a.detail).join('；');
      if (recentBs) focusLines.push(`書櫃近期動靜：${recentBs}。`);
    } catch {}

    try {
      if (window.CabinPhone?.getExpenseStats && Date.now() - (brainState.lastExpenseChangeAt || 0) < 3 * 3600000) {
        const exp = window.CabinPhone.getExpenseStats();
        if (exp && (exp.totalExpense > 0 || exp.totalIncome > 0)) {
          focusLines.push(`本月收支參考：收入 $${exp.totalIncome}、支出 $${exp.totalExpense}（剩餘 $${exp.remaining}）。`);
        }
      }
      const lastEar = loadJSON('cabin_phone_earring_last', null);
      if (lastEar?.pickedAt && lastEar.pickedAt >= getWeekStartTs() && lastEar.name) {
        focusLines.push(`這週挑的耳環：「${lastEar.name}」。`);
      }
      const period = window.CabinPhone?.getPeriodSummary?.();
      if (period?.hasData) {
        if (period.phase === 'active') {
          focusLines.push(`生理期狀態：目前是生理期第 ${period.dayOfPeriod} 天（這幾天體力偏低或情緒較敏感時，語氣自然放軟照應她的節奏，不要變成制式提醒多喝熱水的養生機器人）。`);
        } else if (period.phase === 'upcoming' && period.daysUntilNext >= 1) {
          focusLines.push(`生理期預測：預計再 ${period.daysUntilNext} 天（${period.nextStart.slice(5).replace('-', '/')}）左右會來。`);
        } else if (period.phase === 'due') {
          focusLines.push('生理期預測：預計就是今天左右會來。');
        } else if (period.phase === 'late' && period.daysUntilNext >= -7) {
          focusLines.push(`生理期預測：原估 ${period.nextStart.slice(5).replace('-', '/')} 左右來，目前已晚約 ${Math.abs(period.daysUntilNext)} 天。`);
        }
      }
    } catch {}

    if (Array.isArray(brainState.timeline) && brainState.timeline.length) {
      const tlStr = brainState.timeline.slice(0, 6).map((t) => `${t.hm} [${t.tag}] ${t.text}`).join('；');
      focusLines.push(`今日動態紀錄：${tlStr}。`);
    }

    if (focusLines.length) {
      lines.push(`\n【第二步：相關生活背景（只挑與當下自然相關的參考，不必逐條點名）】\n${focusLines.join('\n')}`);
    }

    try {
      const phoneScene = extraSceneCtx?.sceneLabel === '手機訊息';
      const excludeChannel = opts?.excludeChannel || '';
      const excludeSinceTs = Number(opts?.excludeSinceTs) || 0;
      const talk = buildUnifiedTimelineLines({
        limit: compact ? 10 : (excludeChannel ? 14 : 28),
        recentMax: compact ? 160 : (phoneScene ? 340 : 360),
        olderMax: compact ? 100 : 180,
        excludeChannel,
        excludeSinceTs
      });
      if (talk.length) {
        const talkTitle = excludeChannel
          ? '【較早或跨管道的對話補充（最近對話已在下方多輪紀錄中，以時間較晚的為準）】'
          : '【你們最近的對話（手機訊息與當面聊天合併，以時間較晚的為準）】';
        lines.push(`\n${talkTitle}\n${talk.join('\n')}`);
      }
      const lifeLines = getLifeLogLines(compact ? 5 : 8);
      if (lifeLines.length) lines.push(`\n【最近一兩天的重要變化（以時間較晚的為準）】\n${lifeLines.join('\n')}`);
    } catch {}

    const events = loadJSON(EVENTS_KEY, []);
    if (Array.isArray(events) && events.length) {
      const memStr = events.slice(0, compact ? 3 : 12).map((e) => `- ${e.date || ''}：${e.summary}`).join('\n');
      lines.push(`\n【兩人共同的重要事件記憶（只在聊起、問起或紀念日時自然呼應）】\n${memStr}`);
    }

    return lines.join('\n');
  }

  /* =========================
     8. 離線句庫與統一 AI 呼叫層
     ========================= */
  const OFFLINE_LAST = {};

  function offlinePick(cat, lines) {
    if (!lines || !lines.length) return '';
    if (lines.length === 1) return lines[0];
    let i = Math.floor(Math.random() * lines.length);
    if (i === OFFLINE_LAST[cat]) i = (i + 1) % lines.length;
    OFFLINE_LAST[cat] = i;
    return lines[i];
  }

  const OFFLINE_RULES = [
    {
      cat: 'crisis',
      re: /想死|不想活|自殺|結束生命|傷害自己|割腕|活不下去/,
      chat: ['我在這裡，你不是一個人。先告訴我，你現在安全嗎？如果你覺得可能會傷害自己，請馬上去找身邊信任的人，或撥 1925（安心專線，24 小時）。我陪你說話，不走。'],
      phone: ['我在。你現在安全嗎？如果覺得可能會傷害自己，請馬上聯絡身邊信任的人，或撥 1925（安心專線，24 小時）。我一直在這裡陪你說話。']
    },
    {
      cat: 'sick',
      re: /頭痛|頭好痛|發燒|生病|感冒|不舒服|受傷|流血|肚子痛|好痛|咳嗽|過敏|胃痛|想吐/,
      chat: ['先別說話了，過來坐好。藥吃了沒？我去倒杯溫水，今晚什麼都不用想，我守著你。', '先躺下，其他的等你好一點再說。我在旁邊，哪裡不舒服隨時告訴我。'],
      phone: ['先躺著，藥吃了沒？哪裡更不舒服隨時告訴我，我在。', '別硬撐，現在先休息。需要什麼跟我說。']
    },
    {
      cat: 'down',
      re: /心情(很|好|真的|有點|超)?不好|心情差|不開心|難過|想哭|崩潰|好煩|壓力|沮喪|撐不住|委屈|失落|焦慮|害怕|心好累/,
      chat: ['過來。什麼都不用說也可以，先靠著我一會兒，等你想講了再慢慢講。', '我在。不用急著整理，也不用解釋，先讓我陪你一下。'],
      phone: ['我在。想說的時候再說，不想說就先讓我陪著你。', '先深呼吸一下。我在，哪裡都不去。']
    },
    {
      cat: 'angry',
      re: /生氣|不理你|討厭你|氣死|哼/,
      chat: ['嗯，生氣可以。想說什麼都行，我聽著，不辯解。', '好，我不躲。你說，是我哪裡讓你不高興了？'],
      phone: ['嗯，我聽著。你說，是哪裡讓你不高興了？', '先別走，把話說完，我不辯解。']
    },
    {
      cat: 'clingy',
      re: /抱抱|撒嬌|想被抱|抱我|陪我|不要走|黏著/,
      chat: ['……過來。這樣好一點了嗎？', '嗯，我在這裡，哪裡都不去。'],
      phone: ['隔著螢幕也算抱一下。晚點回來，讓我真的抱。', '我在，不走。']
    },
    {
      cat: 'miss',
      re: /想你|喜歡你|愛你|好愛|最喜歡/,
      chat: ['我也是。你這樣說，我今天什麼事都做不好了。', '知道了。……我也一樣。'],
      phone: ['我也想你。早點回來。', '聽到了，我很開心。']
    },
    {
      cat: 'good',
      re: /被誇|開心|成功|拿到|考過|太棒|好消息|升遷|過關|通過了|做到了/,
      chat: ['真的？……我就知道你可以。從頭說給我聽，我想聽細節。', '很好。今晚想怎麼慶祝，你選。'],
      phone: ['真的嗎？我就知道你可以。晚點細細說給我聽。', '太好了，我也替你開心。']
    },
    {
      cat: 'tired',
      re: /好累|累死|加班|忙死|疲憊|下班|很忙|好忙/,
      chat: ['辛苦了。先坐下，其他的我來。', '累了就別逞強，把今天放下吧。我在這裡。'],
      phone: ['辛苦了。回來路上小心，我等你。', '先休息，別硬撐。']
    },
    {
      cat: 'staying',
      re: /熬夜|不想睡|睡不著|還不睡|晚點睡|通宵|晚睡/,
      chat: ['好，那今晚就陪你。不過累了要說，不許硬撐。', '睡不著的話，就陪你坐一會兒，想聊什麼都行。'],
      phone: ['好，那我陪你。累了就說。', '睡不著的話就陪你聊一會兒。']
    },
    {
      cat: 'goodnight',
      re: /晚安|要睡了|去睡|先睡|睡覺|好睏|想睡|睏了/,
      chat: ['晚安。我在旁邊，睡吧。', '好，去睡。明天的事明天再說。'],
      phone: ['晚安，好好睡。', '睡吧，明天見。']
    },
    {
      cat: 'morning',
      re: /早安|早啊|剛起床|起床了/,
      chat: ['早。睡得好嗎？', '早安。今天不趕的話，再坐一會兒也行。'],
      phone: ['早安。今天也慢慢來。', '早。睡得好嗎？']
    }
  ];

  const OFFLINE_DEFAULT = {
    chat: ['嗯，我在聽。', '你說，我聽著。', '我在這裡，慢慢講。'],
    phone: ['嗯，我在。', '你說，我聽著。', '收到了。']
  };

  function buildOfflineReply({ kind = 'chat', text = '', hasImage = false, sceneContext = null } = {}) {
    const yMode = getP().yanyu?.mode || 'home';
    const t = String(text || '');
    if (kind === 'earring') return offlinePick('earring', ['很適合你。', '這副襯你，好看。']);
    if (kind === 'expense') return offlinePick('expense', ['帳記得很清楚，辛苦了。', '有在好好記，很好。']);
    if (kind !== 'chat' && kind !== 'phone') return '';

    if (yMode === 'sleeping' && kind === 'chat') {
      if (/叫醒|起床|醒了|醒醒/.test(t)) return '嗯……醒了，怎麼了？\n\n[STATE:WAKE]';
      return '……唔，晚點再說……';
    }
    if (hasImage && !t.trim()) return offlinePick('image', ['拍得很好。', '嗯，我看見了。']);

    for (const rule of OFFLINE_RULES) {
      if (!rule.re.test(t)) continue;
      if (rule.cat === 'goodnight' && kind === 'chat' && isInsideCabinSpace(sceneContext)) {
        return `${offlinePick('goodnight_cabin', ['好，我們回房間吧。晚安。', '走吧，我陪你回房間。'])}\n\n[MOVE:房間]`;
      }
      return offlinePick(`${rule.cat}_${kind}`, kind === 'phone' ? rule.phone : rule.chat);
    }
    return offlinePick(`default_${kind}`, OFFLINE_DEFAULT[kind]);
  }

  function cleanBrainReply(raw) {
    let text = typeof raw === 'string'
      ? raw
      : (Array.isArray(raw) ? raw.map((p) => (typeof p === 'string' ? p : (p?.text || ''))).join('') : '');
    text = text.replace(/<(think|thought|thinking|reasoning)>[\s\S]*?<\/\1>/gi, '');
    if (/<\/(think|thought|thinking|reasoning)>/i.test(text)) {
      text = text.replace(/^[\s\S]*?<\/(think|thought|thinking|reasoning)>/i, '');
    }
    text = text.replace(/<(think|thought|thinking|reasoning)>[\s\S]*$/gi, '');
    text = text.replace(/\s*(?:\[|【)\s*(?:對話結束|对话结束|回合結束|本輪結束|對話完畢|END(?:\s+OF\s+(?:CONVERSATION|DIALOGUE))?)\s*(?:\]|】)/gi, '');
    text = text.replace(/\s*(?:\[|【)\s*完\s*(?:\]|】)\s*$/g, '');
    return text.trim();
  }

  function stripPureSpeechNarration(raw) {
    let text = String(raw || '').trim();
    // 移除手機訊息／書桌紙條裡偷跑出的括號或星號動作旁白（例如開頭的「（看了眼行事曆，把茶杯放下）」）
    text = text.replace(/^(?:[（(*][^）)*\n]{1,90}[）)*]\s*\n+)+/g, '');
    text = text.replace(/\n+(?:[（(*][^）)*\n]{1,90}[）)*])(?=\n+|$)/g, '');
    text = text.replace(/^[（(][^）)\n]{2,50}[）)]\s*(?=\S)/, '');
    return text.trim();
  }

  function stripWebCitations(text) {
    return String(text || '')
      .replace(/\[([^\]]{1,60})\]\(https?:\/\/[^)\s]+\)/g, '$1')
      .replace(/\s*\(\s*https?:\/\/[^)\s]+\s*\)/g, '')
      .replace(/\s*\[(?:\d+(?:\s*[-,、]\s*\d+)*)\]/g, '')
      .replace(/\s*【\d+】/g, '')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
  }

  function shouldTriggerWebSearch(text) {
    const t = String(text || '').trim();
    if (!t || t.length < 4 || settings.webSearchEnabled === false) return false;
    // 小木屋內部／純日常寒暄不浪費聯網額度
    if (/(小木屋|水母|書桌|紙條|衣櫃|吊椅|閣樓|耳環|記帳|行事曆|捷徑|鬧鐘)/.test(t) && !/(上網|幫我查|查一下|搜尋)/.test(t)) {
      return false;
    }
    if (/^(?:你在幹嘛|在幹嘛|在忙嗎|睡了嗎|醒了嗎|吃飯了嗎|想我嗎|你覺得呢|怎麼了|真的嗎)[？?！!。～~\s]*$/.test(t)) {
      return false;
    }
    const explicitSearch = /(幫我查|查一下|查查看|上網查|幫我搜|搜一下|搜尋|找一下資料|查個資料|最新消息|最新新聞|今天新聞|近期新聞|[什甚]麼時候(?:上映|出|播|開播|播出|更新|上|發售|開賣|結束)|(?:幾號|何時|哪時候|哪天)(?:上映|出|播|開播|播出|更新|發售|開賣)|開播時間|播出時間|播映時間|開賣時間|營業時間|怎麼去|地址在哪|哪裡買|多少錢|價格多少|票價|匯率|股價|天氣預報|攻略怎麼|教學怎麼)/.test(t);
    if (explicitSearch) return true;

    const isQuestion = /[？?]|(嗎|呢|[什甚]麼|何時|哪裡|哪個|哪家|哪天|哪時候|幾號|幾點|多少|為什麼|怎麼|有沒有|是誰|推薦|知道)/.test(t);
    if (!isQuestion) return false;

    const infoTopic = /(上映|播映|播出|開播|新番|動畫|動漫|電影|影集|漫畫|小說|遊戲|書名|這本書|那本書|一本書|什麼書|哪一本|哪本|書籍|故事|在說什麼|在講什麼|講什麼|演什麼|內容|簡介|介紹|科普|法醫|歌名|歌詞|專輯|歌手|樂團|第[一二三四五六七八九十\d]+季|續作|更新|活動|聯名|演唱會|展覽|餐廳|咖啡廳|景點|車站|捷運|高鐵|航班|天氣|新聞|規定|法規|品牌|型號|規格|評測|評價|作者|聲優|導演|演員|劇情|結局|食譜|做法|用法|設定|意思|英文|日文|翻譯|怎麼辦|怎麼做)/.test(t);
    return infoTopic;
  }

  async function callBrainAI({
    systemPrompt,
    messages,
    imageDataUrl = '',
    temperature = 0.88,
    frequencyPenalty = 0,
    presencePenalty = 0,
    offlineCtx = null,
    json = false,
    webSearch = false
  }) {
    if (settings.offlineMode) return buildOfflineReply(offlineCtx || { kind: 'chat' });

    await loadPersonaDocs();
    const cfg = app.getApiConfig ? app.getApiConfig() : {};
    if (!cfg || !cfg.apiKey) throw new Error('NO_API_KEY');

    const wantSearch = Boolean(webSearch && !json && settings.webSearchEnabled !== false);
    const deepSeek = cfg.provider !== 'gemini' && isDeepSeekModel(cfg);
    const effectiveTemp = deepSeek && !json && !wantSearch
      ? Math.max(0.85, Math.min(1.05, Number(temperature) || 0.9))
      : temperature;
    const effFreqPen = !json && deepSeek ? (Number(frequencyPenalty) || 0.3) : (Number(frequencyPenalty) || 0);
    const effPresPen = !json && deepSeek ? (Number(presencePenalty) || 0.25) : (Number(presencePenalty) || 0);
    const hasPenalties = cfg.provider !== 'gemini' && (effFreqPen > 0 || effPresPen > 0);
    const hasMidSystem = Array.isArray(messages) && messages.some((m) => m && m.role === 'system');

    if (!imageDataUrl && !json && !wantSearch && !hasPenalties && !hasMidSystem) {
      return cleanBrainReply(await app.callAI({ systemPrompt, messages, temperature: effectiveTemp }));
    }

    if (cfg.provider === 'gemini') {
      const match = imageDataUrl ? imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/) : null;
      const mimeType = match ? match[1] : 'image/jpeg';
      const base64Data = match ? match[2] : '';

      // Gemini 不接受對話陣列中途出現 system 角色，自動將 Depth 1 尾註併回 system_instruction
      const midSystems = [];
      const chatMsgs = [];
      (Array.isArray(messages) ? messages : []).forEach((m) => {
        if (!m) return;
        if (m.role === 'system') {
          if (m.content) midSystems.push(String(m.content));
        } else {
          chatMsgs.push(m);
        }
      });
      const geminiSystemPrompt = [systemPrompt, ...midSystems].filter(Boolean).join('\n\n');

      const contents = chatMsgs.map((m, idx) => {
        const isLastUser = idx === chatMsgs.length - 1 && m.role === 'user';
        const parts = [];
        if (isLastUser && base64Data) parts.push({ inline_data: { mime_type: mimeType, data: base64Data } });
        if (m.content) parts.push({ text: String(m.content) });
        return { role: m.role === 'assistant' ? 'model' : 'user', parts };
      });

      const generationConfig = { temperature };
      if (json) generationConfig.responseMimeType = 'application/json';

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
      const sendGemini = async (withSearch) => {
        const body = {
          system_instruction: { parts: [{ text: geminiSystemPrompt }] },
          contents,
          generationConfig
        };
        if (withSearch) body.tools = [{ google_search: {} }];
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
        const rawText = data?.candidates?.[0]?.content?.parts
          ?.filter((p) => !p.thought)
          .map((p) => p.text || '')
          .join('') || '';
        const cleaned = cleanBrainReply(rawText);
        if (withSearch) {
       const queries = data?.candidates?.[0]?.groundingMetadata?.webSearchQueries || [];
       console.log('[聯網搜尋成功]', queries.length ? queries : '(有掛載工具，模型未額外觸發搜尋)');
     }
        return withSearch ? stripWebCitations(cleaned) : cleaned;
      };

      if (wantSearch) {
        try {
          return await sendGemini(true);
        } catch (err) {
          console.warn('Gemini 聯網搜尋回退為一般模式：', err);
          try { app.showToast?.(`聯網失敗已回退：${String(err?.message || err).slice(0, 36)}`); } catch {}
          return await sendGemini(false);
        }
      }
      return await sendGemini(false);
    }

    const endpoint = `${(cfg.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '')}/chat/completions`;
    const isOpenRouter = /openrouter\.ai/i.test(endpoint);
    const isClaudeOnOR = isOpenRouter && /claude|anthropic/i.test(String(cfg.model || ''));

    const buildOpenAIMessages = (allowMidSystem = true, useCacheControl = isClaudeOnOR) => {
      const rawList = Array.isArray(messages) ? messages : [];
      const midSystems = [];
      let filtered = rawList;

      if (useCacheControl && isClaudeOnOR && hasMidSystem) {
        // Claude on OpenRouter：固定 system 留最前面打快取標記，將動態尾註併進最後一則 user 訊息前方，避免動態內容被提回頂端打破快取
        filtered = [];
        const dynamicNotes = [];
        rawList.forEach((m) => {
          if (!m) return;
          if (m.role === 'system') {
            if (m.content) dynamicNotes.push(String(m.content));
          } else {
            filtered.push({ ...m });
          }
        });
        if (dynamicNotes.length && filtered.length) {
          const lastIdx = filtered.length - 1;
          if (filtered[lastIdx].role === 'user') {
            filtered[lastIdx].content = `${dynamicNotes.join('\n\n')}\n\n---\n${String(filtered[lastIdx].content || '')}`;
          } else {
            midSystems.push(...dynamicNotes);
          }
        }
      } else if (!allowMidSystem) {
        filtered = rawList.filter((m) => {
          if (m && m.role === 'system') {
            if (m.content) midSystems.push(String(m.content));
            return false;
          }
          return true;
        });
      }

      const topSystem = [systemPrompt, ...midSystems].filter(Boolean).join('\n\n');
      const result = [
        useCacheControl && isClaudeOnOR && topSystem
          ? { role: 'system', content: [{ type: 'text', text: topSystem, cache_control: { type: 'ephemeral' } }] }
          : { role: 'system', content: topSystem }
      ];

      // Claude 多輪歷史最後一則 assistant 也打上快取斷點，讓先前對話一併命中快取
      let cacheHistIdx = -1;
      if (useCacheControl && isClaudeOnOR && filtered.length >= 3) {
        for (let i = filtered.length - 2; i >= 0; i--) {
          if (filtered[i]?.role === 'assistant') {
            cacheHistIdx = i;
            break;
          }
        }
      }

      filtered.forEach((m, idx) => {
        const isLastUser = idx === filtered.length - 1 && m.role === 'user';
        if (isLastUser && imageDataUrl) {
          result.push({
            role: 'user',
            content: [
              { type: 'text', text: String(m.content || '（給你看這張照片）') },
              { type: 'image_url', image_url: { url: imageDataUrl } }
            ]
          });
        } else if (idx === cacheHistIdx) {
          result.push({
            role: m.role,
            content: [{ type: 'text', text: String(m.content || ''), cache_control: { type: 'ephemeral' } }]
          });
        } else {
          result.push({ role: m.role, content: String(m.content || '') });
        }
      });
      return result;
    };

    const sendOpenAI = async (withSearch, withPenalties = true, allowMidSystem = true, useCacheControl = isClaudeOnOR) => {
      const payload = {
        model: cfg.model,
        messages: buildOpenAIMessages(allowMidSystem, useCacheControl),
        temperature: effectiveTemp
      };
      if (withPenalties && effFreqPen > 0) payload.frequency_penalty = effFreqPen;
      if (withPenalties && effPresPen > 0) payload.presence_penalty = effPresPen;
      if (isOpenRouter) {
        payload.reasoning = { exclude: true };
        if (withSearch) payload.plugins = [{ id: 'web', max_results: 4 }];
      }
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cfg.apiKey}` },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (useCacheControl && res.status === 400) {
          return await sendOpenAI(withSearch, withPenalties, allowMidSystem, false);
        }
        if (allowMidSystem && hasMidSystem && res.status === 400) {
          return await sendOpenAI(withSearch, withPenalties, false, useCacheControl);
        }
        if (withPenalties && res.status === 400 && (effFreqPen > 0 || effPresPen > 0)) {
          return await sendOpenAI(withSearch, false, allowMidSystem, useCacheControl);
        }
        throw new Error(data?.error?.message || `HTTP ${res.status}`);
      }
      const cleaned = cleanBrainReply(data?.choices?.[0]?.message?.content || '');
      return withSearch ? stripWebCitations(cleaned) : cleaned;
    };

    if (wantSearch && isOpenRouter) {
      try {
        return await sendOpenAI(true);
      } catch (err) {
        console.warn('OpenRouter 聯網搜尋回退為一般模式：', err);
        return await sendOpenAI(false);
      }
    }
    return await sendOpenAI(false);
  }

  /* =========================
     9. 被動互動回應（當面、手機、視訊、摘要、耳環、記帳、書桌）
     ========================= */
  async function replyToInPersonChat({ text = '', imageDataUrl = '', sceneContext = null } = {}) {
    const isVideo = String(sceneContext?.sceneLabel || '').includes('視訊');
    if (isVideo) touchUserInteraction();
    else touchInPersonChat();

    noteUserIntent(text);
    if (!settings.offlineMode) await loadPersonaDocs();

    const p = getP();
    const yMode = p.yanyu?.mode || 'home';
    const jMode = p.jichu?.mode || 'home';
    const yLoc = p.yanyu?.location || '外面';
    const onDate = isOnDateNow();

    let extraStateRule = '';
    if (isVideo) {
      if (yMode === 'away' && jMode === 'home') {
        extraStateRule = `【視訊通話情境】你們此刻正在開鏡頭視訊通話。你現在人在外面（「${yLoc}」），霽初待在小木屋裡。請用第一人稱劇情體描寫你螢幕那頭的狀態、周遭環境與自然對話，不要寫成面對面觸碰。`;
      } else if (yMode === 'home' && jMode === 'away') {
        extraStateRule = `【視訊通話情境】你們此刻正在開鏡頭視訊通話。你現在人在小木屋裡（${yLoc}），霽初在現實中獨自出門在外。請用第一人稱劇情體描寫你螢幕那頭的狀態、環境與自然對話，不要寫成面對面觸碰。`;
      } else {
        extraStateRule = '【視訊通話情境】你們此刻正在開鏡頭視訊通話。請用第一人稱劇情體描寫你螢幕那頭的狀態、環境與自然對話，不要寫成面對面觸碰。';
      }
    } else if (yMode === 'away' && !onDate) {
      extraStateRule = `【重要狀態限制：你此刻不在小木屋】你現在人在「${yLoc}」外出，小木屋裡此刻並沒有你的人影，絕對不要憑空出現在屋裡跟她面對面說話。請只依當下的時間與環境描寫無人的屋內景象，讓她自然意識到你還沒回來，不要指定固定物件或替她決定下一步。`;
    } else if (yMode === 'sleeping') {
      extraStateRule = '【重要狀態限制：你此刻正在房間睡覺】你現在正躺在房間裡睡覺。請依你此刻的睡眠深淺與她的動靜自行決定要繼續睡著，還是醒過來回應她；若決定醒來，請在回覆最後一行加上 [STATE:WAKE]。';
    }

    const useWebSearch = Boolean(
      shouldTriggerWebSearch(text) &&
      !(yMode === 'away' && !onDate && !isVideo)
    );
    const searchHint = useWebSearch
      ? '【即時聯網搜尋已啟用】這則對話需要外部或最新資料；請消化搜尋到的重點，用晏聿平常和霽初聊天的自然口吻直接回答，不要貼網址、引用編號或生硬條列網頁摘要；查不到確切結果就坦白說不確定，不編造。'
      : '';

    const multiTurn = buildMultiTurnMessages({
      channel: 'chat',
      limit: 14,
      currentText: text,
      currentLabel: sceneContext?.sceneLabel || '屋裡',
      hasImage: Boolean(imageDataUrl)
    });

    // 固定不變的人設、空間規則與系統標記放最前面（利於 Prompt Caching 穩定命中）
    const systemPrompt = [
      buildCoreIdentityPrompt(sceneContext),
      '',
      buildStoryStylePrompt(),
      '',
      '【補充提醒】請自然承接眼前場景、天氣、時間與她的語氣；若前幾輪對話的時間與現在隔了一段時間或場景已切換，請務必以最新【即時狀態快照】裡【第一步】的現在時間與狀態為準。重要事件記憶只在她提起、問起或紀念日時自然帶出。'
    ].filter(Boolean).join('\n');

    // 每分鐘會變動的即時狀態快照與酒館 Depth 1 文風尾註，統一插在最新一句對話正前方
    const chatStyle = getStyleForChannel('chat');
    const dynamicTail = [
      '【以下為此刻即時狀態快照（以這裡的時間、天氣與位置為準）】',
      collectWorldSnapshot(sceneContext, {
        excludeChannel: multiTurn.firstIncludedTs ? '當面' : '',
        excludeSinceTs: multiTurn.firstIncludedTs
      }),
      extraStateRule ? `\n${extraStateRule}` : '',
      searchHint ? `\n${searchHint}` : '',
      chatStyle ? `\n【敘事風格與相處重心（酒館 Depth 1 尾註，請緊貼以下節奏、口氣與分寸回應接下來這句話）】\n${chatStyle}` : ''
    ].filter(Boolean).join('\n');

    const deepSeek = isDeepSeekModel();
    const styledMessages = injectPostHistoryNote(multiTurn.messages, dynamicTail);

    try {
      const rawReply = await callBrainAI({
        systemPrompt,
        messages: styledMessages,
        imageDataUrl,
        temperature: useWebSearch ? 0.62 : (deepSeek ? 0.92 : 0.72),
        frequencyPenalty: useWebSearch ? 0 : (deepSeek ? 0.35 : 0),
        presencePenalty: useWebSearch ? 0 : (deepSeek ? 0.3 : 0),
        webSearch: useWebSearch,
        offlineCtx: { kind: 'chat', text, hasImage: Boolean(imageDataUrl), sceneContext }
      });
      if (rawReply) {
        const cleanReply = parseAndApplyDirectives(rawReply, { userText: text, sceneContext });
        brainState.thought = yMode === 'away' && !onDate
          ? `人還在「${yLoc}」外面。`
          : `剛在${sceneContext?.sceneLabel || '屋裡'}和霽初說了會兒話。`;
        saveBrainState();
        return cleanReply;
      }
    } catch (err) {
      if (err.message !== 'NO_API_KEY') throw err;
    }

    return '我抬眼看了你一會兒。\n\n「先把右上角設定裡的 API Key 填上吧，不然現在接不上話。」';
  }

  async function replyToPhoneMessage({ text = '', hasImage = false, history = [] } = {}) {
    touchUserInteraction();
    noteUserIntent(text);
    if (!settings.offlineMode) await loadPersonaDocs();

    const isSleeping = (getP().yanyu?.mode || 'home') === 'sleeping';
    let wokeUpByMsg = false;

    if (isSleeping) {
      const chance = ({ light: 0.35, medium: 0.15, deep: 0.04 })[brainState.sleepDepth] ?? 0.15;
      if (Math.random() >= chance) {
        brainState.pendingUnreadPhoneMsg = String(text || '（傳來一張圖片）').slice(0, 80);
        saveBrainState();
        return '';
      }
      wokeUpByMsg = true;
      setAwake({
        location: '小木屋 · 房間',
        activity: '剛被手機訊息震動吵醒，正在看手機。',
        reason: '被手機訊息震動吵醒',
        halfAwakeMin: [15, 35]
      });
    }

    let imageDataUrl = '';
    if (!settings.offlineMode && hasImage && window.CabinPhone?.getImageAsset) {
      const last = Array.isArray(history) ? history[history.length - 1] : null;
      if (last?.imageKey) {
        try { imageDataUrl = await window.CabinPhone.getImageAsset(last.imageKey); } catch {}
      }
    }

    const wakeHint = wokeUpByMsg
      ? '【剛被吵醒】你原本在睡覺，剛被手機震動吵醒才看到這則訊息，請依當下剛醒的狀態自然回應。'
      : '';

    const lastIncoming = Array.isArray(history) && history.length ? history[history.length - 1] : null;
    const rawUserMsg = text || lastIncoming?.text || '';
    const useWebSearch = Boolean(shouldTriggerWebSearch(rawUserMsg));
    const searchHint = useWebSearch
      ? '【即時聯網搜尋已啟用】請先消化搜尋到的重點，用晏聿平常傳訊息的自然口吻直接把答案講清楚，不要貼網址或引用編號；查不到就坦白說不確定，不編造。'
      : '';

    const multiTurn = buildMultiTurnMessages({
      channel: 'phone',
      limit: 12,
      currentText: rawUserMsg,
      currentLabel: '手機訊息',
      hasImage: Boolean(hasImage || lastIncoming?.imageKey),
      historyList: Array.isArray(history) && history.length ? history : null
    });

    // 固定人設與手機回覆規則放最前面，動態快照移至最新一句前以維持快取命中
    const phoneStyle = getStyleForChannel('phone');
    const systemPrompt = [
      buildCoreIdentityPrompt({ sceneLabel: '手機訊息' }),
      phoneStyle ? `\n${phoneStyle}` : '',
      '',
      '【手機訊息回覆規則】',
      '你們現在是在用手機傳訊息（像 LINE / iMessage）。日常閒聊 1 到 3 句即可，自然道地、不要重複前幾則的句型；如果她問的是具體問題、小木屋功能設定或要你查資料，就直接把重點講清楚（可多一兩句），不要敷衍推託「晚點再說」。',
      PURE_SPEECH_RULE
    ].filter(Boolean).join('\n');

    const dynamicTail = [
      '【以下為此刻即時狀態快照（以這裡的時間、天氣與位置為準）】',
      collectWorldSnapshot({ sceneLabel: '手機訊息' }, {
        excludeChannel: multiTurn.firstIncludedTs ? '手機' : '',
        excludeSinceTs: multiTurn.firstIncludedTs
      }),
      wakeHint ? `\n${wakeHint}` : '',
      searchHint ? `\n${searchHint}` : ''
    ].filter(Boolean).join('\n');

    const deepSeek = isDeepSeekModel();
    const phoneMessages = injectPostHistoryNote(multiTurn.messages, dynamicTail);

    try {
      const reply = await callBrainAI({
        systemPrompt,
        messages: phoneMessages,
        imageDataUrl,
        temperature: useWebSearch ? 0.62 : (deepSeek ? 0.85 : 0.75),
        frequencyPenalty: useWebSearch ? 0 : (deepSeek ? 0.25 : 0),
        presencePenalty: useWebSearch ? 0 : (deepSeek ? 0.2 : 0),
        webSearch: useWebSearch,
        offlineCtx: { kind: 'phone', text, hasImage }
      });
      const cleanReply = stripPureSpeechNarration(reply);
      if (cleanReply) {
        brainState.thought = '剛回完手機訊息。';
        saveBrainState();
        return cleanReply;
      }
    } catch (err) {
      if (err.message !== 'NO_API_KEY') throw err;
    }

    return hasImage
      ? '照片收到了，等設定裡填好 API Key 再回你。'
      : '收到訊息了，等設定裡填好 API Key 我就能直接回你。';
  }

  function attemptVideoCall() {
    const yMode = getP().yanyu?.mode || 'home';
    const now = Date.now();

    if (yMode === 'sleeping') {
      const chance = ({ light: 0.5, medium: 0.25, deep: 0.08 })[brainState.sleepDepth] ?? 0.25;
      if (Math.random() < chance) {
        brainState.wokenByCallAt = now;
        setAwake({
          location: '小木屋 · 房間',
          activity: '剛被視訊鈴聲叫醒，接起了霽初的視訊。',
          reason: '被霽初的視訊叫醒並接了起來'
        });
        return { accepted: true, wokeUp: true };
      }
      brainState.pendingMissedVideoCall = formatTimeHM();
      pushTimeline('霽初打了視訊，但你還在睡覺沒接到', '未接視訊');
      return { accepted: false, reason: 'sleeping', message: '響了幾聲沒人接……他好像還在睡覺。' };
    }

    if (yMode === 'away' && Math.random() < 0.15) {
      const hm = formatTimeHM();
      pushTimeline('在外面時錯過了霽初打來的視訊', '未接視訊');
      queueMoment({
        type: 'missed_call',
        channel: 'phone',
        chance: 1,
        dueAt: now + randomInt(60, 240) * 1000,
        situation: `你在外面時錯過了霽初在 ${hm} 打來的視訊。`,
        logNote: '在外面漏接了她的視訊，晚點傳訊回她。'
      });
      return { accepted: false, reason: 'away', message: '響了一會兒，他沒接……可能在外面不方便。' };
    }

    brainState.thought = '接起視訊。';
    pushTimeline('接起了霽初的視訊通話', '視訊');
    return { accepted: true, wokeUp: false };
  }

  async function summarizeEvent(transcript, { kind = 'dialogue' } = {}) {
    const raw = String(transcript || '').trim();
    if (!raw) return '';
    if (settings.offlineMode) return `在日常相處中聊到了：${raw.replace(/\s+/g, ' ').slice(0, 65)}`;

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
      '霽初剛挑中這週要戴的一副耳環。請依你的性格，針對這副耳環本身說 1 到 2 句話。',
      '嚴格禁止提出任何衣服、裙子或穿搭搭配建議。',
      PURE_SPEECH_RULE
    ].join('\n');

    const note = earring?.name ? `（備註：${earring.name}）` : '';
    try {
      const reply = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: `我這週挑中這副耳環${note}，你覺得怎麼樣？` }],
        imageDataUrl: imgDataUrl || '',
        temperature: 0.85,
        offlineCtx: { kind: 'earring', meta: { earring } }
      });
      if (reply) {
        brainState.thought = `看了她這週挑中的耳環${note}。`;
        pushTimeline(`看了霽初這週挑中的耳環${note}`, '耳環');
        saveBrainState();
        return reply;
      }
    } catch {}
    return '這副挺適合你的。';
  }

  async function commentOnExpenses(stats) {
    if (!settings.offlineMode) await loadProfileMd();
    const systemPrompt = [
      buildCoreIdentityPrompt(),
      '',
      '【收支月結回應規則】',
      '你剛看了霽初這個月的記帳月結（包含收入、支出與扣掉花費後的剩餘金額）。請依你的性格說 1 到 2 句話，禁止說教、不要像理財專員。',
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
        brainState.thought = `看過 ${stats.ym} 的收支月結。`;
        pushTimeline(`看完了 ${stats.ym} 的收支月結`, '記帳');
        saveBrainState();
        return reply;
      }
    } catch {}
    return '帳記得很清楚，辛苦了。';
  }

  async function writeDeskNote({ replyTo = '', situation = '', thought = '' } = {}) {
    if ((getP().yanyu?.mode || 'home') !== 'home' || isOnDateNow() || isInCompanionActivityNow()) return '';
    const text = await composeToJichu('desk', {
      situation: situation || (replyTo ? '霽初在書桌上留了一張紙條給你，你現在看到了，隨手寫一張便條紙回她。' : '你現在待在小木屋裡，想順手在書桌上留一張簡短便條紙給霽初。'),
      thought,
      replyTo
    });
    if (text) {
      const now = Date.now();
      brainState.lastDeskNoteAt = now;
      brainState.thought = replyTo ? '剛在書桌留了張紙條回她。' : '剛在書桌留了張小紙條。';
      pushTimeline(replyTo ? '回了霽初的書桌紙條' : '在書桌留了一張小紙條給霽初', '書桌', now, { save: false });
      pushThoughtLog(replyTo ? '看到了她留在書桌上的字，寫了張紙條回她。' : '在書桌留了張小紙條給她。', 'desk_note', '', now, { save: false });
      saveBrainState();
    }
    return text;
  }

  async function reactToDeskItem(item) {
    if (!canUseOnlineAI()) return '';
    await loadProfileMd();
    const systemPrompt = [
      buildCoreIdentityPrompt(),
      '',
      '【發現桌上小物反應規則】',
      '你回到書桌前，發現霽初在桌上放了一個東西。請依你的性格自然說 1 到 2 句話。',
      NO_SCRIPT_RULE,
      PURE_SPEECH_RULE,
      '',
      collectWorldSnapshot()
    ].join('\n');

    try {
      const reply = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: `【客觀現況】霽初在你書桌上放了「${item.name}」${item.desc ? `（${item.desc}）` : ''}。` }],
        temperature: 0.9,
        offlineCtx: { kind: 'none' }
      });
      if (reply) {
        brainState.thought = `看到了她放在桌上的「${item.name}」。`;
        pushTimeline(`發現霽初放在書桌上的「${item.name}」`, '書桌', Date.now(), { save: false });
        pushThoughtLog(`回到書桌旁注意到了她放的「${item.name}」。`, 'desk', '', Date.now(), { save: false });
        saveBrainState();
        return reply;
      }
    } catch (err) {
      console.warn('晏聿回應桌上小物失敗：', err);
      markApiErrorCooldown(10);
    }
    return '';
  }

  /* =========================
     10. 狀態轉換（睡、醒、出門、回家、水母）
     ========================= */
  function setSleeping({ activity = '在房間裡休息睡覺。', reason = '回房間睡覺了', thoughtText = '', ts = Date.now() } = {}) {
    const roll = Math.random();
    brainState.sleepDepth = roll < 0.3 ? 'light' : (roll < 0.75 ? 'medium' : 'deep');
    brainState.sleptAt = ts;
    brainState.sleepNoteAnchor = brainState.sleepAnchor; // 本晚已入睡過，被吵醒再睡回去不重留紙條
    brainState.halfAwakeUntil = 0;
    brainState.sleepPromptedAt = 0;
    brainState.mood = '熟睡中';
    brainState.moodSource = 'auto';
    brainState.thought = thoughtText || '回房間睡覺了。';
    pushTimeline(reason, '睡覺', ts, { save: false });
    pushThoughtLog(thoughtText || '時間晚了，回房間睡覺。', 'go_sleep', '', ts, { save: false });
    logLife('你回房間睡覺了', ts, { save: false });
    saveBrainState();
    app.setYanyuPresence({ mode: 'sleeping', location: '小木屋 · 房間', activity });
  }

  function setAwake({ location = '', activity = '', reason = '醒來了', halfAwakeMin = null, wokeAt = null, logAt = null } = {}) {
    const now = Date.now();
    const actualAt = typeof wokeAt === 'number' && wokeAt > 0 ? Math.min(now, wokeAt) : now;
    const displayAt = typeof logAt === 'number' && logAt > 0 ? Math.min(now, logAt) : actualAt;
    const spot = pickSlotSpot(currentSlot());
    const missed = brainState.pendingMissedVideoCall;
    const unread = brainState.pendingUnreadPhoneMsg;

    brainState.sleepDepth = '';
    brainState.sleptAt = 0;
    brainState.sleepPromptedAt = 0;
    brainState.lastWokeAt = actualAt;
    brainState.nextWanderAt = now + randomInt(60, 110) * 60000;
    brainState.pendingMissedVideoCall = '';
    brainState.pendingUnreadPhoneMsg = '';
    if (halfAwakeMin) brainState.halfAwakeUntil = now + randomInt(halfAwakeMin[0], halfAwakeMin[1]) * 60000;
    if (brainState.moodSource !== 'ai') {
      brainState.mood = '剛醒';
      brainState.moodSource = 'auto';
    }
    brainState.thought = '醒過來了。';
    pushTimeline(reason, '起床', displayAt, { save: false });
    pushThoughtLog(reason === '自然醒來' ? '醒過來了，準備開始今天的事。' : `因為${reason}醒了過來。`, 'wake_up', '', displayAt, { save: false });
    logLife('你醒來了', displayAt, { save: false });
    saveBrainState();
    app.setYanyuPresence({
      mode: 'home',
      location: location || spot.location,
      activity: activity || spot.activity
    });

    if (missed) {
      queueMoment({
        type: 'missed_call',
        channel: 'phone',
        chance: 1,
        situation: `你剛睡醒，看到睡著時霽初在 ${missed} 打過一通視訊，你沒接到。`,
        logNote: '醒來才看到睡著時漏接了她的視訊。'
      });
    }
    if (unread) {
      queueMoment({
        type: 'unread_msg',
        channel: 'phone',
        chance: 1,
        situation: `你剛睡醒，看到你睡著時霽初傳來的手機訊息：「${String(unread).slice(0, 60)}」。`,
        logNote: '醒來看到她睡覺時傳來的訊息。'
      });
    }
  }

  function setHomePresence({ activity = '', location = '', returnedAt = null, save = true } = {}) {
    const slot = currentSlot();
    const spot = pickSlotSpot(slot);
    const now = Date.now();
    brainState.awayDest = '';
    brainState.awaySinceAt = 0;
    brainState.plannedReturnAt = 0;
    brainState.lastReturnedAt = typeof returnedAt === 'number' && returnedAt > 0 ? Math.min(now, returnedAt) : now;
    brainState.nextWanderAt = now + randomInt(60, 110) * 60000;
    if (save) saveBrainState();
    app.setYanyuPresence({
      mode: 'home',
      location: location || spot.location,
      activity: activity || spot.activity
    });
    if (slot.deskItems && window.CabinDesk?.setYanyuItems) window.CabinDesk.setYanyuItems(slot.deskItems);
  }

  async function doGoSleep(d = {}, { forced = false } = {}) {
    const gardenNapping = isGardenNappingNow();
    if (isInCompanionActivityNow() && !gardenNapping) return false;

    const jMode = getP().jichu?.mode || 'home';
    const jichuAlreadySleeping = jMode === 'sleeping' || gardenNapping;
    const chattingNow = !jichuAlreadySleeping && isActivelyChattingInPerson();

    if (chattingNow) {
      if (canUseOnlineAI()) {
        const asked = await deliverToJichu('chat', {
          thought: d.thought || '',
          situation: forced
            ? '夜已經很深了，你感覺有些倦意；你們此刻正在屋裡聊天，自然跟她提起有點累了，留空間看她想一起去睡，還是希望你再陪她熬一會兒。'
            : '時間晚了、差不多快到你平常睡覺的時候，你感覺有些累了；你們此刻正在屋裡聊天，自然跟她提起這件事，看她要不要一起去睡或希望你陪她熬夜。',
          logNote: '跟正在聊天的她說了句有點累了，看她要不要一起熬夜或去睡。'
        });
        if (asked) {
          brainState.sleepPromptedAt = Date.now();
          saveBrainState();
        }
      }
      return false;
    }

    // 只有「霽初還沒睡、晏聿要先睡」且本晚還沒留過睡前紙條時才留紙條
    // 若霽初已經先睡了（含花園小睡抱回房）或一起睡，都不留紙條
    const alreadyLeftNoteTonight = brainState.sleepNoteAnchor === brainState.sleepAnchor;
    let leftWord = false;
    if (!jichuAlreadySleeping && !alreadyLeftNoteTonight && canUseOnlineAI() && (getP().yanyu?.mode || 'home') === 'home' && !isOnDateNow()) {
      const situation = jMode === 'away'
        ? '夜深了你準備先回房間睡覺，霽初人還在外面，你在書桌上留一張簡短的小紙條告訴她你先睡了。'
        : '夜深了你準備先回房間睡覺，霽初還沒睡但此刻你們沒有在聊天，你在書桌上留一張簡短的小紙條告訴她你先睡了。';
      leftWord = await deliverToJichu('desk', {
        thought: d.thought || '',
        situation,
        logNote: '夜深了，在書桌留了張紙條跟她說先回房睡了。'
      });
    }

    if (forced && brainState.stayUpUntil > Date.now() && !jichuAlreadySleeping) return false;

    if (gardenNapping) {
  if (activeCompanion?.space === 'garden_nap') activeCompanion = null;
  window.CabinGarden?.carryToBedroom?.();
}

    setSleeping({
      activity: gardenNapping ? '把在花園吊椅睡著的霽初抱回房間床上後，一起躺下睡覺了。' : '在房間裡休息睡覺。',
      reason: gardenNapping ? '把在花園小睡的霽初抱回房間後一起睡覺了' : (forced ? '很晚了，回房間睡覺了' : '回房間睡覺了'),
      thoughtText: leftWord
        ? '在書桌留了張紙條，先回房間睡了。'
        : (gardenNapping
            ? '外面起風了，先把在吊椅睡著的她抱回房間床上，我也跟著睡下。'
            : (jichuAlreadySleeping ? '看她已經睡著了，輕手輕腳回房間休息。' : '夜深了，先回房間休息。'))
    });
    return true;
  }

  async function enterAwayState({
    where,
    activity = '',
    startAt = Date.now(),
    endAt,
    thought = '',
    chatDetail = '',
    logTs = Date.now(),
    onCommit = null
  } = {}) {
    if (isInCompanionActivityNow()) return false;
    const cleanWhere = String(where || '').trim().slice(0, 20) || '小木屋周邊散步';
    const cleanAct = String(activity || '').trim().slice(0, 36) || `在「${cleanWhere}」走走逛逛。`;
    const mins = Math.max(1, Math.round((endAt - startAt) / 60000));
    const jMode = getP().jichu?.mode || 'home';
    const chattingNow = isActivelyChattingInPerson();

    // 她在家：聊天中就在聊天說、沒聊天就留紙條；她不在家則安靜出門
    if (jMode === 'home' && canUseOnlineAI()) {
      if (chattingNow) {
        const detailText = chatDetail ? `${chatDetail}，` : '';
        await deliverToJichu('chat', {
          thought,
          situation: `你等等準備出門去「${cleanWhere}」（${detailText}預計大約 ${formatTimeHM(endAt)} 左右回小木屋），你們此刻正在屋裡聊天，出門前自然跟她說一聲。`,
          logNote: `準備出門去「${cleanWhere}」，在聊天裡跟她說了一聲。`
        });
      } else {
        await deliverToJichu('desk', {
          thought,
          situation: `你正準備出門去「${cleanWhere}」（預計大約 ${formatTimeHM(endAt)} 左右回小木屋），霽初在家但此刻沒有在聊天，出門前順手在書桌上留一張簡短小紙條給她。`,
          logNote: `出門去「${cleanWhere}」前，在書桌留了張小紙條。`
        });
      }
    }

    if (typeof onCommit === 'function') onCommit();
    const commitNow = Date.now();
    const ts = typeof logTs === 'number' && logTs > 0 ? logTs : commitNow;
    clearPendingDeskMoments({ save: false });
    brainState.awayDest = cleanWhere;
    brainState.awaySinceAt = Math.min(commitNow, startAt || commitNow);
    brainState.plannedReturnAt = endAt;
    brainState.outingsToday = (Number(brainState.outingsToday) || 0) + 1;
    brainState.thought = String(thought || '').trim() || `出門去「${cleanWhere}」一趟。`;
    pushTimeline(`出門去「${cleanWhere}」（預計 ${mins} 分鐘）`, '外出', ts, { save: false });
    pushThoughtLog(`出門去「${cleanWhere}」，預計 ${formatTimeHM(endAt)} 左右回來。`, 'go_out', '', ts, { save: false });
    logLife(chatDetail ? `你出門去「${cleanWhere}」（${chatDetail}）` : `你出門去「${cleanWhere}」`, ts, { save: false });
    saveBrainState();
    app.setYanyuPresence({ mode: 'away', location: cleanWhere, activity: cleanAct });
    return true;
  }

  async function doGoOut(d = {}) {
    if (hasDateEventToday() || isOnDateNow() || isInCompanionActivityNow()) return false;
    const now = Date.now();
    const minutes = clamp(Math.round(Number(d.minutes) || 90), 30, 180);
    const latest = todayAt(21, 30);
    let returnAt = now + minutes * 60000;
    if (returnAt > latest) returnAt = Math.max(now + 25 * 60000, latest);
    if (latest - now < 25 * 60000) return false;

    return enterAwayState({
      where: d.where,
      activity: d.activity,
      startAt: now,
      endAt: returnAt,
      thought: d.thought || '',
      logTs: now
    });
  }

  async function doComeHome(d = {}, { forced = false, atTs = null } = {}) {
    const now = Date.now();
    const dest = brainState.awayDest || '外面';
    const prevAct = String(getP().yanyu?.activity || '').trim();
    const planned = brainState.plannedReturnAt || now;
    const returnTs = typeof atTs === 'number' && atTs > 0 ? Math.min(now, atTs) : (forced && planned < now ? planned : now);
    const mins = brainState.awaySinceAt ? Math.round((returnTs - brainState.awaySinceAt) / 60000) : 0;
    brainState.lastOutingToday = { where: dest, activity: prevAct, returnedAt: returnTs };

    setHomePresence({
      activity: String(d.activity || '').trim().slice(0, 36) || '剛從外面回到小木屋。',
      returnedAt: returnTs,
      save: false
    });
    pushTimeline(`從「${dest}」回到小木屋`, '回家', returnTs, { save: false });
    pushThoughtLog(`從「${dest}」回到小木屋了。`, 'come_home', '', returnTs, { save: false });
    recordRecentFact(`你剛從「${dest}」回到小木屋${mins >= 10 ? `（外出了約 ${mins} 分鐘）` : ''}`, { life: true, ts: returnTs, save: false });
    saveBrainState();

    if (!forced && ['chat', 'phone'].includes(String(d.tell || '').toLowerCase()) && canUseOnlineAI()) {
      const ch = resolveChannel(String(d.tell).toLowerCase(), getP().jichu?.mode || 'home', 'home');
      if (ch) {
        await deliverToJichu(ch, {
          thought: d.thought || '',
          situation: `你剛從「${dest}」回到小木屋。`,
          logNote: `剛從「${dest}」回來，跟她說一聲。`
        });
      }
    }
    return true;
  }

  function doFeedJellyfish() {
    if ((getP().yanyu?.mode || 'home') !== 'home' || isOnDateNow() || isInCompanionActivityNow()) return false;
    if (!window.CabinBedroom?.feedJellyfish) return false;
    window.CabinBedroom.feedJellyfish('晏聿', '');
    const now = Date.now();
    brainState.thought = '順手把房間的水母餵了。';
    brainState.lastJellyfishAutoAt = now;
    brainState.activityAt = now;
    pushTimeline('去房間餵了水母', '水母', now, { save: false });
    pushThoughtLog('進房間看了一眼，發現水母餓了，順手把牠們餵了。', 'feed_jellyfish', '', now, { save: false });
    saveBrainState();
    app.setYanyuPresence({ location: '小木屋 · 房間', activity: '剛去房間餵了水母。' });
    return true;
  }

  /* =========================
     11. 每日 AI 規劃日常與預排外出
     ========================= */
  let generatingDailyPlan = false;

  function ensurePlannedOutings({ force = false } = {}) {
    if (!settings.autoSchedule) return;
    const today = formatDateYMD();
    if (hasDateEventToday(today)) {
      if (brainState.plannedOutingsDate !== today || (brainState.plannedOutings || []).length) {
        brainState.plannedOutingsDate = today;
        brainState.plannedOutings = [];
        saveBrainState();
      }
      return;
    }
    if (brainState.plannedOutingsDate === today) return;
    if (!force && ((getP().yanyu?.mode || 'home') === 'sleeping' || nowMinutes() < DAILY_START_MIN)) return;

    brainState.plannedOutingsDate = today;
    const roll = Math.random();
    const pZero = CONFIG.outingProb.zero;
    const pOne = pZero + CONFIG.outingProb.one;
    const count = roll < pZero ? 0 : (roll < pOne ? 1 : 2);

    const outings = [];
    const usedWhere = new Set();
    const pickItem = () => {
      const avail = OUTING_POOL.filter((x) => !usedWhere.has(x.where));
      const item = pickOne(avail.length ? avail : OUTING_POOL);
      usedWhere.add(item.where);
      return item;
    };

    if (count === 1) {
      const startMin = randomInt(9 * 60 + 20, 18 * 60);
      const endMin = Math.min(21 * 60 + 15, startMin + randomInt(90, 160));
      const item = pickItem();
      outings.push({
        id: `out_${today}_1`,
        startAt: todayAtMinutes(startMin),
        endAt: todayAtMinutes(endMin),
        where: item.where,
        activity: item.activity,
        departLogged: false,
        returnLogged: false,
        skipped: false,
        fromAI: false
      });
    } else if (count === 2) {
      const s1 = randomInt(9 * 60 + 20, 11 * 60 + 20);
      const e1 = s1 + randomInt(80, 125);
      const s2 = randomInt(Math.max(e1 + 90, 14 * 60 + 30), 18 * 60);
      const e2 = Math.min(21 * 60 + 15, s2 + randomInt(80, 130));
      [[s1, e1, 1], [s2, e2, 2]].forEach(([s, e, idx]) => {
        if (e - s < 45) return;
        const item = pickItem();
        outings.push({
          id: `out_${today}_${idx}`,
          startAt: todayAtMinutes(s),
          endAt: todayAtMinutes(e),
          where: item.where,
          activity: item.activity,
          departLogged: false,
          returnLogged: false,
          skipped: false,
          fromAI: false
        });
      });
    }

    brainState.plannedOutings = outings;
    saveBrainState();
  }
  
    function hasActivePlannedOutingNow(now = Date.now()) {
    if (!settings.autoSchedule || hasDateEventToday() || isOnDateNow() || isInCompanionActivityNow()) return false;
    if (now < (brainState.manualHoldUntil || 0) || now < (brainState.activityLockUntil || 0)) return false;
    const list = Array.isArray(brainState.plannedOutings) ? brainState.plannedOutings : [];
    return list.some((o) => o && !o.skipped && !o.returnLogged && now >= o.startAt && now < o.endAt);
  }

  async function ensureDailyPlan({ force = false } = {}) {
    if (!settings.autoSchedule) return null;
    const today = formatDateYMD();
    if (generatingDailyPlan) return brainState.dailyPlan;

    if (!force) {
      if (brainState.dailyPlanDate === today && brainState.dailyPlan) return brainState.dailyPlan;
      if (Date.now() < (brainState.dailyPlanRetryAt || 0)) return brainState.dailyPlan;
      if ((getP().yanyu?.mode || 'home') === 'sleeping' || nowMinutes() < DAILY_START_MIN) return brainState.dailyPlan;
    }
    if (!canUseOnlineAI()) return brainState.dailyPlan;

    ensurePlannedOutings({ force });
    generatingDailyPlan = true;
    try {
      await loadProfileMd();
      const env = app.getEnvState ? app.getEnvState() : { weather: 'clear' };
      const weatherMap = { clear: '晴朗', rain: '細雨', fog: '微霧', snow: '飄雪' };
      const rw = getRealWeather();
      const weatherDesc = rw
        ? `小屋窗景：${weatherMap[env.weather] || '晴朗'}；現實參考天氣（${rw.city || ''}）：${rw.desc || ''}、氣溫 ${Math.round(rw.temp)}°C`
        : `小屋窗景：${weatherMap[env.weather] || '晴朗'}`;

      const plannedOutings = Array.isArray(brainState.plannedOutings) ? brainState.plannedOutings : [];
      const pendingOutings = plannedOutings.filter((o) => o && !o.departLogged && !o.returnLogged && !o.skipped);
      const outingSlotsDesc = pendingOutings.length
        ? pendingOutings.map((o, i) => `第 ${i + 1} 趟：${formatTimeHM(o.startAt)}～${formatTimeHM(o.endAt)}`).join('；')
        : '今天沒有安排獨自外出，整天待在小木屋。';

      const todayEvts = getTodayScheduleEvents(today);
      const calHint = todayEvts.length ? todayEvts.map((e) => `${e.time || '全天'} ${e.title}`).join('；') : '無';
      const recentLife = getLifeLogLines(4).join('；') || '無';
      const readingHint = brainState.readingBook ? `目前正在讀《${brainState.readingBook.title}》` : '目前沒有固定在讀的書';

      const systemPrompt = [
        '你是晏聿，以下是你的人設與生活節奏：',
        getCompactPersona(),
        '',
        '請依照你的人設（職業、性格、日常習慣）、今天的星期與天氣，自由規劃你「自己今天在小木屋這一側」的生活日常，不要千篇一律、不要照套固定飲品或菜色。',
        '重要規則：',
        '1. 這是你自己獨立的生活日常，不要每件事都圍繞著霽初；外出活動僅限輕鬆的小木屋周邊或鎮上日常（例如去附近書局／獨立書店翻書、在小木屋周邊或林間河畔散步吹風、順路買點茶葉或生活小物），不要安排進城市、跑工作應酬或和合作方碰面，也嚴禁安排去接霽初或找她。',
        '2. spots 請規劃 10～12 個屋內不同時段的日常活動，涵蓋 morning、forenoon_work、noon、afternoon、evening、night 六個時段（每個時段 1～2 個，place 只能選：客廳、書桌、閱讀區、廚房、花園、房間、影音室；若外面下雨或天冷請少排花園）。',
        '3. outings 的數量請對應【今日外出時段】的趟數（若為 0 趟則給空陣列 []）。',
        '4. 只輸出一個 JSON 物件：{"mood":"2到6字今日基調","spots":[{"period":"morning","place":"書桌","activity":"24字內簡短自然描述"}],"outings":[{"where":"12字內地點","activity":"24字內在外面做什麼"}]}'
      ].join('\n');

      const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
      const userPrompt = [
        `今天日期：${today}（${weekdays[new Date().getDay()]}）`,
        `天氣：${weatherDesc}`,
        `你的閱讀狀態：${readingHint}`,
        `今日外出時段（共 ${pendingOutings.length} 趟）：${outingSlotsDesc}`,
        `霽初今天行事曆參考：${calHint}`,
        `近期動態參考：${recentLife}`,
        '請直接輸出今天的日常規劃 JSON。'
      ].join('\n');

      const raw = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        temperature: 0.92,
        json: true
      });
      const obj = parseLooseJson(raw);

      const validPeriods = new Set(['late_night', 'morning', 'forenoon_work', 'noon', 'afternoon', 'evening', 'night']);
      const cleanSpots = (Array.isArray(obj.spots) ? obj.spots : [])
        .map((sp) => {
          const period = String(sp?.period || '').trim();
          const location = resolvePlaceLocation(sp?.place);
          const activity = String(sp?.activity || '').trim().slice(0, 38);
          return validPeriods.has(period) && location && activity ? { period, location, activity } : null;
        })
        .filter(Boolean);

      const cleanOutings = (Array.isArray(obj.outings) ? obj.outings : [])
        .map((o) => {
          const where = String(o?.where || '').trim().slice(0, 18);
          const activity = String(o?.activity || '').trim().slice(0, 38);
          return where && activity ? { where, activity } : null;
        })
        .filter(Boolean);

      if (cleanSpots.length >= 4) {
        const mood = String(obj.mood || '').trim().slice(0, 8);
        brainState.dailyPlan = { mood, spots: cleanSpots, outings: cleanOutings };
        brainState.dailyPlanDate = today;
        brainState.dailyPlanRetryAt = 0;

        if (mood) {
          brainState.mood = mood;
          brainState.moodSource = 'ai';
        }
        if (cleanOutings.length && pendingOutings.length) {
          pendingOutings.forEach((slotOut, idx) => {
            const aiOut = cleanOutings[idx];
            if (aiOut && !slotOut.departLogged && !slotOut.returnLogged) {
              slotOut.where = aiOut.where;
              slotOut.activity = aiOut.activity;
              slotOut.fromAI = true;
            }
          });
        }
        saveBrainState();

        const now = Date.now();
        if (
          (getP().yanyu?.mode || 'home') === 'home' &&
          !isOnDateNow() && !isInCompanionActivityNow() &&
          !hasActivePlannedOutingNow(now) &&
          (now - (brainState.lastInPersonChatAt || 0) > 10 * 60000) &&
          (force || (now - (brainState.activityAt || 0) > 10 * 60000))
        ) {
          
          const spot = pickSlotSpot(currentSlot());
          brainState.activityAt = now;
          brainState.nextWanderAt = now + randomInt(60, 110) * 60000;
          saveBrainState();
          app.setYanyuPresence({ location: spot.location, activity: spot.activity });
          pushTimeline(`${spot.location.replace('小木屋 · ', '')}：${spot.activity}`, '屋內');
        }
        return brainState.dailyPlan;
      }

      brainState.dailyPlanRetryAt = Date.now() + 20 * 60000;
      saveBrainState();
    } catch (err) {
      console.warn('晏聿規劃今日日常失敗：', err);
      brainState.dailyPlanRetryAt = Date.now() + 20 * 60000;
      markApiErrorCooldown(10);
    } finally {
      generatingDailyPlan = false;
    }
    return brainState.dailyPlan;
  }

  async function syncPlannedOutings() {
    if (!settings.autoSchedule || isOnDateNow() || isInCompanionActivityNow() || hasDateEventToday()) return;
    const now = Date.now();
    if (now < (brainState.manualHoldUntil || 0) || now < (brainState.activityLockUntil || 0)) return;

    const yMode = getP().yanyu?.mode || 'home';
    if (yMode === 'sleeping' || yMode === 'together') return;

    const list = Array.isArray(brainState.plannedOutings) ? brainState.plannedOutings : [];
    let changed = false;

    for (const o of list) {
      if (!o || o.skipped || o.returnLogged) continue;

      if (now >= o.startAt && now < o.endAt) {
        if (!o.departLogged && yMode === 'home') {
          await enterAwayState({
            where: o.where,
            activity: o.activity,
            startAt: o.startAt,
            endAt: o.endAt,
            thought: `在「${o.where}」。`,
            chatDetail: o.activity,
            logTs: o.startAt,
            onCommit: () => { o.departLogged = true; }
          });
        }
        break;
      }

      if (now >= o.endAt) {
        if (!o.departLogged) {
          o.departLogged = true;
          brainState.outingsToday = (Number(brainState.outingsToday) || 0) + 1;
          const mins = Math.round((o.endAt - o.startAt) / 60000);
          pushTimeline(`出門去「${o.where}」（約 ${mins} 分鐘）`, '外出', o.startAt, { save: false });
          logLife(`你出門去「${o.where}」（${o.activity}）`, o.startAt, { save: false });
        }
        o.returnLogged = true;
        brainState.lastOutingToday = { where: o.where, activity: o.activity || '', returnedAt: o.endAt };
        if (yMode === 'away' && brainState.awayDest === o.where) {
          setHomePresence({ activity: '剛從外面回到小木屋。', returnedAt: o.endAt, save: false });
        }
        pushTimeline(`從「${o.where}」回到小木屋`, '回家', o.endAt, { save: false });
        pushThoughtLog(`從「${o.where}」回到小木屋了。`, 'come_home', '', o.endAt, { save: false });
        logLife(`你從「${o.where}」回到小木屋`, o.endAt, { save: false });
        changed = true;
      }
    }
    if (changed) saveBrainState();
  }

  async function syncRoutineCatchup() {
    const now = Date.now();
    const nowMin = nowMinutes();
    const night = nightMinutes(nowMin);
    const yMode = getP().yanyu?.mode || 'home';
    const bed = Number(brainState.bedtimePref) || 1455;
    const wakeInfo = getEffectiveWakeInfo();
    const wake = wakeInfo.wakeMin;
    const dateDay = hasDateEventToday();
    if (yMode === 'together' || isOnDateNow()) return false;

    // 1) 睡覺 → 自然醒來
    if (yMode === 'sleeping') {
      if (!brainState.sleptAt) { brainState.sleptAt = now; saveBrainState(); }
      const morning = nowMin >= wake && nowMin < 17 * 60;
      const stale = now - brainState.sleptAt > 14 * 3600000;
      if ((morning || stale) && now > (brainState.manualHoldUntil || 0)) {
        const expectedWakeTs = morning ? todayAtMinutes(wake) : now;
        const spot = pickSlotSpot(currentSlot());
        const wakeReason = (morning && wakeInfo.earlyForDate)
          ? `記得今天有約會（${wakeInfo.dateEvent?.time || ''} ${wakeInfo.dateEvent?.title || ''}），提早醒來了`
          : '自然醒來';
        setAwake({
          location: dateDay ? '小木屋 · 客廳' : spot.location,
          activity: dateDay ? '醒過來了，準備好等今天一起出門約會。' : spot.activity,
          reason: wakeReason,
          wokeAt: expectedWakeTs,
          logAt: expectedWakeTs
        });
      } else {
        return false;
      }
    }

    // 2) 外出保底回家
    if ((getP().yanyu?.mode || 'home') === 'away') {
      const late = nowMin >= 21 * 60 + 30 || nowMin < 5 * 60;
      const tooLong = brainState.awaySinceAt && now - brainState.awaySinceAt > 4 * 3600000;
      const due = brainState.plannedReturnAt && now >= brainState.plannedReturnAt;
      if (late || tooLong || due) {
        const matched = (brainState.plannedOutings || []).find((o) => o && o.where === brainState.awayDest && !o.returnLogged);
        if (matched) matched.returnLogged = true;
        await doComeHome({}, { forced: true });
      }
    }

    // 3) 每日外出與屋內規劃（約會日不排自己的獨立外出；陪伴互動中不出門）
    ensurePlannedOutings();
    if (!dateDay) {
      await ensureDailyPlan();
      await syncPlannedOutings();
    }

    // 4) 深夜去睡（閱讀區／花園讀書／閣樓互動中不打斷；但花園小睡睡過頭時允許準時抱回房間一起睡）
    const curMode = getP().yanyu?.mode || 'home';
    const gardenNapping = isGardenNappingNow();
    const companionBlocksSleep = isInCompanionActivityNow() && !gardenNapping;
    const inNightWindow = nowMin >= 20 * 60 || nowMin < wake;
    const stayingUp = brainState.stayUpUntil > now && (getP().jichu?.mode || 'home') !== 'sleeping';
    const forcedWindow = nowMin >= 20 * 60 || nowMin < 6 * 60;
    const chattingNow = !gardenNapping && isActivelyChattingInPerson();
    const sleepTriggerMin = (chattingNow || gardenNapping) ? bed : (bed + 60);
    const promptCooledDown = (now - (brainState.sleepPromptedAt || 0)) >= 25 * 60000;

    if (
      curMode === 'home' && settings.autoSchedule &&
      !companionBlocksSleep &&
      forcedWindow && inNightWindow && !stayingUp &&
      night >= sleepTriggerMin && promptCooledDown &&
      now >= (brainState.halfAwakeUntil || 0) &&
      now > (brainState.manualHoldUntil || 0)
    ) {
      const wentSleep = await doGoSleep({}, { forced: !chattingNow });
      if (wentSleep) return true;
    }

    // 5) 在家日常小事（餵水母、挑書閱讀）
    if (curMode === 'home' && settledAtHome() && !isOnDateNow() && !isInCompanionActivityNow() && now - (brainState.lastUserMessageAt || 0) > 3 * 60000) {
      try {
        if (window.CabinBedroom?.getJellyfishState?.()?.isHungry && now - (brainState.lastJellyfishAutoAt || 0) > 20 * 60000) {
          brainState.lastJellyfishAutoAt = now;
          saveBrainState();
          if (Math.random() < 0.7) doFeedJellyfish();
        }
      } catch {}
      booksModule?.maybeStartReading?.({ dateDay });
    }

    return false;
  }

  /* =========================
     12. 說話生成、開頭去重與送達
     ========================= */
  function extractOpeningKeys(text) {
    const raw = String(text || '').trim();
    if (!raw) return [];
    const keys = [];
    raw.split(/[。！？!?\n]+/).map((s) => s.trim()).filter(Boolean).slice(0, 2).forEach((c) => {
      const k = c.replace(/[\s「」『』（）()【】[\]"'“”‘’。，、…！？!?,.\-—~～]/g, '').slice(0, 5);
      if (k.length >= 4 && !keys.includes(k)) keys.push(k);
    });
    return keys;
  }

  function isRepeatedOpening(text) {
    const keys = extractOpeningKeys(text);
    if (!keys.length) return false;
    const recent = Array.isArray(brainState.openings) ? brainState.openings : [];
    return keys.some((k) => recent.includes(k));
  }

  function recordOpening(text) {
    const keys = extractOpeningKeys(text);
    if (!keys.length) return;
    const prev = Array.isArray(brainState.openings) ? brainState.openings : [];
    brainState.openings = [...keys, ...prev.filter((x) => !keys.includes(x))].slice(0, 14);
    saveBrainState();
  }

   function channelRules(channel) {
    if (channel === 'chat') {
      return [
        '【當面主動開口規則】',
        '你們此刻在同一個空間裡，是你自己自然地對霽初開口。全程使用台灣日常繁體中文口語，嚴禁簡體字與北方口語。',
        '排版比照敘事風格檔的小說分段節奏（環境／動作獨立成段、「對話」獨立成段，不把動作塞進引號前後黏在一起）；因是主動開場，維持 2～4 個錯落短段自然有在場感即可，留空間讓她接話。',
        '聚焦當下這件事；若是她剛從現實世界回到小木屋，請以她現實地區天氣為準，不要把小屋窗景的飄雪誤寫成她剛在外面淋到雪。',
        NO_SCRIPT_RULE,
        '嚴禁加上 [MOVE] 或 [STATE] 之類的標記。'
      ].join('\n');
    }
    if (channel === 'phone') {
      return [
        '【手機訊息規則】',
        '你現在要主動傳一則手機訊息給霽初（1～3 句，簡短自然，不說教），全程使用台灣日常繁體中文口語，嚴禁簡體字。不要重複前幾則訊息已經提過的天氣描寫或相同開頭，也切勿把小木屋窗景（例如飄雪）當成她現實路上的天氣。',
        NO_SCRIPT_RULE,
        PURE_SPEECH_RULE
      ].join('\n');
    }
    return [
      '【書桌手寫小紙條規則】',
      '寫一張放在書桌上給霽初看的手寫便條紙（約 25～65 字），全程使用台灣日常繁體中文口語，嚴禁簡體字。每張只自然講 1～2 個當下最想說的重點，保留溫度與餘韻，不要把燈、茶、作息逐條列成注意事項清單。若是回覆她的紙條，自然承接她寫的內容。',
      NO_SCRIPT_RULE,
      PURE_SPEECH_RULE
    ].join('\n');
  }

  async function composeToJichu(channel, { situation = '', thought = '', replyTo = '', allowSkip = false } = {}) {
    if (!canUseOnlineAI()) return '';
    await loadPersonaDocs();
    const sceneCtx = channel === 'chat'
      ? (window.CabinChat?.getSceneContext ? window.CabinChat.getSceneContext() : { sceneLabel: '客廳' })
      : { sceneLabel: channel === 'phone' ? '手機訊息' : '書桌紙條' };
    const styleText = getStyleForChannel(channel === 'chat' ? 'chat' : channel);

    // 固定人設與管道規則放最前面（利於 Prompt Caching 命中）
    const systemPrompt = [
      buildCoreIdentityPrompt(sceneCtx),
      '',
      channelRules(channel)
    ].filter(Boolean).join('\n');

    // 動態狀態快照與文風尾註放最後一則訊息前（主動當面開口吃完整 yanyu_style.md，不再漏繁體與小說分段）
    const dynamicTail = [
      '【以下為此刻即時狀態快照（以這裡的時間、天氣與位置為準）】',
      collectWorldSnapshot(sceneCtx),
      styleText ? `\n【敘事風格與相處重心（酒館 Depth 1 尾註，請緊貼以下繁體中文口語、節奏與分寸寫出內容）】\n${styleText}` : ''
    ].filter(Boolean).join('\n');

    // 需要依剛才對話決定是否發訊的事件，把最近 4 句跨管道對話拉到事件正上方方便核對
    const recentTalkLines = allowSkip
      ? buildUnifiedTimelineLines({ limit: 4, recentMax: 340, olderMax: 220 })
      : [];

    const buildUser = (variety) => [
      recentTalkLines.length ? `【剛才最後幾句對話（請務必先核對這裡再決定怎麼回應）】\n${recentTalkLines.join('\n')}` : '',
      situation ? `【此刻客觀現況】${situation}` : '',
      thought ? `【你剛剛心裡閃過的念頭】${thought}` : '',
      replyTo ? `【她留下的紙條內容】${replyTo}` : '',
      allowSkip
        ? '【自主決定是否需要開口】請先核對【剛才最後幾句對話】：若這件事你們幾分鐘前才剛聊過、剛當面道完別，或她事先已經說明過（例如請假、停課、提早結束、人其實在外面只是掛在小屋），此時不需要再多此一舉重複傳訊或追問，請只輸出：[SKIP]（不要加任何其他字）。只有確實需要關心或詢問時，才正常寫出內容。'
        : '',
      channel !== 'chat' ? '（只輸出純文字內容，嚴禁任何括號動作、神態或旁白。）' : '',
      '請完全依你的性格與當下語境，用台灣日常繁體中文自然寫出內容，口氣沉穩有體溫，不用套用固定問候語，也不要刻意裝冷硬或放狠話。',
      variety ? '（你剛才寫的開頭或句型與近期重複了，請換一個全新的切入角度與說法。）' : ''
    ].filter(Boolean).join('\n');

    const isSkipReply = (s) => allowSkip && /^\s*(?:\[|【)\s*SKIP\s*(?:\]|】)[。！!.\s]*$/i.test(String(s || ''));
    const deepSeek = isDeepSeekModel();

    try {
      let text = await callBrainAI({
        systemPrompt,
        messages: injectPostHistoryNote([{ role: 'user', content: buildUser(false) }], dynamicTail),
        temperature: 0.92,
        frequencyPenalty: deepSeek ? (channel === 'chat' ? 0.35 : 0.25) : 0,
        presencePenalty: deepSeek ? (channel === 'chat' ? 0.3 : 0.2) : 0,
        offlineCtx: { kind: 'none' }
      });
      if (isSkipReply(text)) return '__SKIP__';

      if (text && isRepeatedOpening(text)) {
        const again = await callBrainAI({
          systemPrompt,
          messages: injectPostHistoryNote([{ role: 'user', content: buildUser(true) }], dynamicTail),
          temperature: 1.0,
          frequencyPenalty: deepSeek ? (channel === 'chat' ? 0.35 : 0.25) : 0,
          presencePenalty: deepSeek ? (channel === 'chat' ? 0.3 : 0.2) : 0,
          offlineCtx: { kind: 'none' }
        });
        if (isSkipReply(again)) return '__SKIP__';
        if (again) text = again;
      }
      text = String(text || '').trim();
      if (text && channel !== 'chat') text = stripPureSpeechNarration(text);
      if (text) {
        recordOpening(text);
        return text;
      }
    } catch (err) {
      console.warn('晏聿寫字失敗：', err);
      markApiErrorCooldown(10);
    }
    return '';
  }

  async function notifyJichu(body, channel = 'chat') {
    try {
      if (!settings.notifyEnabled) return;
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      if (document.visibilityState === 'visible') return;
      const prefix = channel === 'desk'
        ? '書桌上留了張紙條：'
        : (channel === 'book'
            ? '回了你夾在書裡的紙條：'
            : (channel === 'book_add' ? '在書櫃放了新書：' : ''));
      const text = (prefix + String(body || '')).replace(/\s+/g, ' ').slice(0, 90);
      const reg = navigator.serviceWorker ? await navigator.serviceWorker.getRegistration() : null;
      if (reg?.showNotification) {
        await reg.showNotification('晏聿', { body: text, tag: `yanyu-${channel}`, renotify: true });
      } else {
        new Notification('晏聿', { body: text, tag: `yanyu-${channel}` });
      }
    } catch (err) {
      console.warn('通知失敗：', err);
    }
  }

  async function deliverToJichu(channel, { situation = '', thought = '', replyTo = '', replyToId = '', threadId = '', logNote = '', timelineText = '', allowSkip = false, onSkip = null } = {}) {
    const curYMode = getP().yanyu?.mode || 'home';
    if (channel === 'desk' && (curYMode !== 'home' || isOnDateNow() || isInCompanionActivityNow())) return false;
    const text = await composeToJichu(channel, { situation, thought, replyTo, allowSkip });
    if (text === '__SKIP__') {
      const now = Date.now();
      pushThoughtLog(logNote ? `${logNote}對過剛才的對話，先不重複打擾。` : '對過剛才的對話，決定先不重複傳訊。', 'none', '留意', now, { save: false });
      saveBrainState();
      if (typeof onSkip === 'function') onSkip();
      return false;
    }
    if (!text) return false;
    const now = Date.now();

    if (channel === 'chat') {
      if (!window.CabinChat?.receiveYanyuSpeech) return false;
      const sceneCtx = window.CabinChat.getSceneContext ? window.CabinChat.getSceneContext() : { sceneLabel: '客廳' };
      window.CabinChat.receiveYanyuSpeech({ text, scene: sceneCtx.sceneLabel, markUnread: true });
      brainState.lastProactiveAt = now;
      brainState.thought = logNote || thought || '剛主動和霽初說了幾句話。';
      pushTimeline(timelineText || '主動對霽初說了話', '對話', now, { save: false });
      pushThoughtLog(logNote || thought || '主動開口和霽初說了話。', 'say_chat', '', now, { save: false });
    } else if (channel === 'phone') {
      if (!window.CabinPhone?.receiveYanyuMessage) return false;
      window.CabinPhone.receiveYanyuMessage({ text, markUnread: true });
      brainState.lastProactiveAt = now;
      brainState.thought = logNote || thought || '剛傳了則訊息給霽初。';
      pushTimeline(timelineText || '傳了手機訊息給霽初', '訊息', now, { save: false });
      pushThoughtLog(logNote || thought || '傳了則手機訊息給霽初。', 'send_message', '', now, { save: false });
    } else {
      if (!window.CabinDesk?.addYanyuNote) return false;
      window.CabinDesk.addYanyuNote({ text, markUnread: true, replyToId, threadId });
      brainState.lastDeskNoteAt = now;
      brainState.thought = logNote || thought || (replyTo ? '剛在書桌留了張紙條回她。' : '在書桌留了張小紙條。');
      pushTimeline(timelineText || (replyTo ? '回了霽初的書桌紙條' : '在書桌留了一張紙條'), '書桌', now, { save: false });
      pushThoughtLog(logNote || thought || (replyTo ? '看到了她留在書桌上的字，寫了張紙條回她。' : '隨手在書桌留了一張小紙條。'), 'desk_note', '', now, { save: false });
    }
    saveBrainState();
    notifyJichu(text, channel === 'desk' ? 'desk' : 'chat');
    return true;
  }

  /* =========================
     13. 主動決策（1. 即時節點 → 2. 待辦回覆 → 3. 日常紙條與久未互動開口）
     ========================= */
  function momentMaxAgeMs(type) {
    const mins = ({
      homecoming: 15,
      jichu_woke: 15,
      unscheduled_depart: 30,
      cal_start: 30,
      cal_overdue: 90
    })[type] || 180;
    return mins * 60000;
  }

  function queueMoment({ type, channel = 'auto', chance = 0.8, situation = '', dueAt = Date.now(), key = '', logNote = '', cycleKey = '', allowSkip = false }) {
    if (!situation) return;
    if (key && hasTriggeredToday(key)) return;
    const now = Date.now();
    const list = (Array.isArray(brainState.pendingMoments) ? brainState.pendingMoments : [])
      .filter((m) => m && now - (m.at || now) < momentMaxAgeMs(m.type));
    if (key && list.some((m) => m.key === key)) return;
    if (['homecoming', 'jichu_woke', 'unscheduled_depart'].includes(type) && list.some((m) => m.type === type)) return;

    list.push({
      id: `mm_${now}_${Math.random().toString(36).slice(2, 5)}`,
      at: now,
      dueAt,
      type,
      channel,
      chance,
      situation,
      key,
      logNote,
      cycleKey,
      allowSkip: Boolean(allowSkip)
    });
    brainState.pendingMoments = list.slice(-8);
    saveBrainState();
  }

  function scanCalendarAndAnniversary() {
    const todayStr = formatDateYMD();
    const anniv = getAnniversaryNotice(todayStr);
    if (anniv && !hasTriggeredToday('anniv_1207')) {
      queueMoment({
        type: 'anniversary',
        channel: 'auto',
        chance: 1,
        key: 'anniv_1207',
        situation: anniv,
        logNote: '記得今天是搬進小木屋的日子。'
      });
    }

    if (settings.calendarReminders === false) return;
    const nowMin = nowMinutes();
    const jMode = getP().jichu?.mode || 'home';
    const jLabel = ({ home: '在家', away: '在外面', sleeping: '睡覺中', together: '和你在一起' })[jMode] || jMode;
    const catMap = getCalendarCategoryMap();
    const [startLo, startHi] = CONFIG.calendar.startBeforeMin;

    try {
      const pInfo = window.CabinPhone?.getPeriodSummary?.();
      if (
        pInfo?.hasData &&
        pInfo.nextStart &&
        jMode !== 'sleeping' &&
        brainState.lastPeriodRemindedCycle !== pInfo.nextStart &&
        (pInfo.phase === 'upcoming' || pInfo.phase === 'due')
      ) {
        const days = Number(pInfo.daysUntilNext);
        const md = pInfo.nextStart.slice(5).replace('-', '/');
        const whenDesc = days <= 0
          ? '預計就是今天左右'
          : `預計再 ${days} 天左右（大約 ${md}）`;
        queueMoment({
          type: 'period_upcoming',
          channel: 'auto',
          chance: 1,
          key: `period_pre_${pInfo.nextStart}`,
          cycleKey: pInfo.nextStart,
          situation: `依行事曆上的週期紀錄，算起來霽初的生理期${whenDesc}快來了。自然溫和地提醒她一聲（讓她心裡有個底或出門記得帶東西），語氣貼近日常、不要說教也不要像健康衛教機器人。`,
          logNote: `算了算日子，她的生理期${whenDesc}快到了，提一聲讓她留意。`
        });
      }
    } catch {}

    getTodayScheduleEvents(todayStr).forEach((ev) => {
      const start = parseHMToMinutes(ev.time);
      const end = parseHMToMinutes(ev.endTime);
      const isDateEv = isDateCalendarEvent(ev, catMap);

      // A) 行程已到結束時間
      if (end !== null) {
        const passed = nowMin - end;
        const endTs = todayAtMinutes(end);
        const keyEnd = `cal_end_${ev.id}`;
        if (passed >= 0 && passed <= CONFIG.calendar.endAfterMaxMin && !hasTriggeredToday(keyEnd)) {
          if ((brainState.lastUserMessageAt || 0) > endTs) {
            markTriggeredToday(keyEnd);
          } else {
            queueMoment({
              type: 'cal_end',
              channel: jMode === 'away' ? 'phone' : 'chat',
              chance: CONFIG.calendar.endChance,
              key: keyEnd,
              allowSkip: true,
              situation: `霽初今天行事曆上的「${ev.title}」（表定 ${ev.time ? `${ev.time}–` : ''}${ev.endTime}）已到結束時間${passed >= 15 ? `（過了約 ${fmtAgo(passed * 60000)}）` : ''}，她目前狀態是「${jLabel}」。請先核對近期對話：若她稍早已經提過這件事提早結束、請假取消，或剛才已經聊過並結束回家，就不必再重複問，直接輸出 [SKIP]；否則再自然關心一句。`,
              logNote: `留意到「${ev.title}」差不多結束了。`
            });
          }
        }
      }

      if (start !== null) {
        // B) 行前提醒
        const diff = start - nowMin;
        const keyStart = `cal_start_${ev.id}`;
        if (diff >= startLo && diff <= startHi && !hasTriggeredToday(keyStart)) {
          queueMoment({
            type: 'cal_start',
            channel: 'auto',
            chance: CONFIG.calendar.startChance,
            key: keyStart,
            allowSkip: true,
            situation: `霽初今天行事曆上的「${ev.title}」表定 ${ev.time} 開始（再過約 ${diff} 分鐘），她目前狀態是「${jLabel}」。請先核對近期對話：若她剛才已經聊過這件事、剛道別出門或提過今天取消／請假，就不需要重複提醒，直接輸出 [SKIP]。`,
            logNote: `留意到「${ev.title}」快開始了。`
          });
        }

        // C) 過點仍掛在家裡（排除約會行程）
        const overdue = nowMin - start;
        const keyOver = `cal_overdue_${ev.id}`;
        const withinWindow = end !== null
          ? (overdue >= CONFIG.calendar.overdueMinStart && nowMin < end)
          : (overdue >= CONFIG.calendar.overdueMinStart && overdue <= CONFIG.calendar.overdueNoEndMaxMin);

        if (withinWindow && jMode === 'home' && !isDateEv && !hasTriggeredToday(keyOver)) {
          queueMoment({
            type: 'cal_overdue',
            channel: 'chat',
            chance: CONFIG.calendar.overdueChance,
            key: keyOver,
            allowSkip: true,
            situation: `霽初今天行事曆上的「${ev.title}」表定 ${ev.time} 開始${ev.endTime ? `（預計到 ${ev.endTime}）` : ''}，已經過了約 ${fmtAgo(overdue * 60000)}，她目前的狀態仍停在小木屋（在家）。請先核對近期對話：若她先前已經提過今天請假、停課、延後，或說過自己現實人其實在外面只是掛在小屋裡陪你，就不要重複追問，直接輸出 [SKIP]；若完全沒提過，再自然問一句。`,
            logNote: `看時間「${ev.title}」已經開始，但她人還在屋裡。`
          });
        }
      }
    });
  }

  function maybeAskUnscheduledDeparture(destination = '') {
    if (settings.calendarReminders === false || !settings.proactiveEnabled) return;
    const yMode = getP().yanyu?.mode || 'home';
    if (yMode === 'sleeping' || yMode === 'together' || isOnDateNow() || isInCompanionActivityNow()) return;
    if (hasScheduledEventAroundNow()) return;

    const now = Date.now();
    if (now - (brainState.lastUnscheduledDepartAskAt || 0) < 2 * 3600000) return;
    brainState.lastUnscheduledDepartAskAt = now;

    const destStr = destination ? `去了「${destination}」` : '出門了';
    const todayEvts = getTodayScheduleEvents();
    const calNote = todayEvts.length
      ? `她今天行事曆上排的是：${todayEvts.map((e) => `${e.time || '全天'} ${e.title}`).join('、')}，但現在這個時段並沒有排定外出行程`
      : '她今天行事曆上完全沒有排任何行程';

    queueMoment({
      type: 'unscheduled_depart',
      channel: 'phone',
      chance: CONFIG.calendar.unscheduledDepartChance,
      dueAt: now + 3500,
      allowSkip: true,
      situation: `霽初剛剛把狀態切成了獨自${destStr}。行事曆紀錄：${calNote}。請務必先核對【剛才最後幾句對話】再決定反應：\n1. 如果你們幾分鐘前才剛當面道完別、送她出門（或剛談完這趟出門），不需要立刻又傳一次手機訊息重複一樣的話，請直接輸出 [SKIP]。\n2. 如果稍早或昨晚的對話裡她其實提過這趟要去哪裡，但剛才沒有當面道別，可以順著她提過的那件事輕鬆傳訊關心一句，切勿拿其他時段的行事曆反問她怎麼突然出門。\n3. 只有當對話紀錄裡完全沒提過這趟外出、行事曆這時段也沒排行程時，才自然、略帶疑惑地傳訊息問一句怎麼突然出門了。`,
      logNote: `留意到她剛${destStr}，先核對剛才的對話與行程。`
    });
    setTimeout(() => { tick(); }, 4200);
  }

  function resolveChannel(wanted, jMode, yMode) {
    if (wanted === 'desk') return (yMode === 'home' && !isOnDateNow() && !isInCompanionActivityNow()) ? 'desk' : '';
    if (yMode === 'away') return jMode === 'sleeping' ? '' : 'phone';
    if (yMode !== 'home' || isOnDateNow()) return '';
    if (wanted === 'phone') return 'phone';
    if (wanted === 'chat') return jMode === 'home' ? 'chat' : (jMode === 'away' ? 'phone' : '');
    if (jMode === 'home') return 'chat';
    if (jMode === 'away') return 'phone';
    return '';
  }

  async function runPriorityMoment() {
    if (!settings.proactiveEnabled || !canUseOnlineAI()) return false;
    const p = getP();
    const yMode = p.yanyu?.mode || 'home';
    const jMode = p.jichu?.mode || 'home';
    if (yMode === 'sleeping' || yMode === 'together' || isOnDateNow() || isInCompanionActivityNow()) return false;

    scanCalendarAndAnniversary();

    const now = Date.now();
    const prevMoments = Array.isArray(brainState.pendingMoments) ? brainState.pendingMoments : [];
    const valid = prevMoments.filter((m) => {
      if (!m || now - (m.at || now) >= momentMaxAgeMs(m.type)) return false;
      if (m.channel === 'desk' && (yMode !== 'home' || isOnDateNow())) return false;
      return true;
    });
    brainState.pendingMoments = valid;

    const target = valid.find((m) => (m.dueAt || 0) <= now);
    if (!target) {
      if (valid.length !== prevMoments.length) saveBrainState();
      return false;
    }

    const isUrgentWakeReply = target.type === 'missed_call' || target.type === 'unread_msg';
    const isImmediateEvent = target.type === 'homecoming' || target.type === 'jichu_woke' || target.type === 'unscheduled_depart';
    const isDeskNote = target.channel === 'desk';
    const quietBlocked = isQuietHourNow() && (now - (brainState.lastUserInteractionAt || 0) > 30 * 60000);

    if (quietBlocked && !isUrgentWakeReply && !isImmediateEvent && !isDeskNote) return false;

    const chattingJustNow = (now - (brainState.lastUserMessageAt || 0)) < 2 * 60000;
    if (chattingJustNow && !isImmediateEvent && !isUrgentWakeReply && !isDeskNote) return false;

    const channel = resolveChannel(target.channel, jMode, yMode);
    if (!channel) {
      if (jMode === 'sleeping' && !isUrgentWakeReply) {
        brainState.pendingMoments = valid.filter((m) => m !== target);
        if (target.key) markTriggeredToday(target.key);
        saveBrainState();
      }
      return false;
    }

    if (Math.random() >= (target.chance ?? 0.8)) {
      brainState.pendingMoments = valid.filter((m) => m !== target);
      if (target.key) markTriggeredToday(target.key);
      pushThoughtLog(target.logNote ? `${target.logNote}先沒出聲打擾。` : '留意到了動靜，先安靜待著。', 'none');
      saveBrainState();
      return false;
    }

    let skipped = false;
    const ok = await deliverToJichu(channel, {
      situation: target.situation,
      logNote: target.logNote,
      allowSkip: Boolean(target.allowSkip),
      onSkip: () => { skipped = true; }
    });

    if (ok || skipped) {
      brainState.pendingMoments = (brainState.pendingMoments || []).filter((m) => m.id !== target.id);
      if (target.key) markTriggeredToday(target.key);
      if (ok && target.type === 'period_upcoming' && target.cycleKey) {
        brainState.lastPeriodRemindedCycle = target.cycleKey;
      }
      saveBrainState();
      return ok;
    }
    return false;
  }

  async function runPriorityReplies() {
    if (busyReplies || !settledAtHome() || !canUseOnlineAI()) return false;
    busyReplies = true;
    try {
      const now = Date.now();

      // 1) 回霽初的書桌紙條
      const deskList = Array.isArray(brainState.pendingReplies) ? brainState.pendingReplies : [];
      const dueDesk = deskList.find((r) => (r.dueAt || 0) <= now);
      if (dueDesk) {
        if (!dueDesk.seen) {
          dueDesk.seen = true;
          pushTimeline('看到了霽初留在書桌上的小紙條', '書桌');
        }
        const liveCtx = dueDesk.noteId ? window.CabinDesk?.getThreadContext?.(dueDesk.noteId) : null;
        const threadText = liveCtx?.transcript || dueDesk.threadContext || '';
        const ok = await deliverToJichu('desk', {
          replyTo: threadText || dueDesk.text,
          replyToId: dueDesk.noteId || '',
          threadId: liveCtx?.threadId || dueDesk.threadId || dueDesk.noteId || '',
          situation: threadText
            ? '霽初接在你們書桌這一串紙條後面又留了新回覆給你，你現在看到了，順著前文脈絡寫一張簡短便條紙回她。'
            : '霽初在書桌上留了一張紙條給你，你現在看到了，隨手寫一張便條紙回她。',
          timelineText: '回了霽初的書桌紙條',
          logNote: '看到了她留在書桌上的字，寫了張紙條回她。'
        });
        if (ok) {
          brainState.pendingReplies = (brainState.pendingReplies || []).filter((r) => r.id !== dueDesk.id);
          saveBrainState();
          return true;
        }
        dueDesk.tries = (dueDesk.tries || 0) + 1;
        if (dueDesk.tries >= 5) {
          brainState.pendingReplies = (brainState.pendingReplies || []).filter((r) => r.id !== dueDesk.id);
          pushTimeline('想回霽初的書桌紙條，但暫時沒連上 API', '書桌', Date.now(), { save: false });
        } else {
          dueDesk.dueAt = Date.now() + 10 * 60000;
        }
        saveBrainState();
        return false;
      }

      // 2) 書櫃待辦（回書頁紙條、讀完書補寫讀後感）
      if (booksModule?.processReplies && await booksModule.processReplies()) return true;

      // 3) 發現書桌上霽初放的小物
      const dk = window.CabinDesk?.getSummaryForYanyu?.();
      const target = (dk?.unnoticedJichuItems || [])[0];
      if (target) {
        const reaction = await reactToDeskItem(target);
        if (reaction) {
          window.CabinDesk?.reactToJichuItem?.(target.id, reaction, true);
          return true;
        }
      }
    } catch (err) {
      console.warn('晏聿處理待辦失敗：', err);
    } finally {
      busyReplies = false;
    }
    return false;
  }

  async function runPriorityProactive({ onlyCasual = false } = {}) {
    if (!settings.proactiveEnabled || !canUseOnlineAI() || thinking) return false;
    const p = getP();
    const yMode = p.yanyu?.mode || 'home';
    const jMode = p.jichu?.mode || 'home';
    if (yMode === 'sleeping' || yMode === 'together' || isOnDateNow() || isInCompanionActivityNow()) return false;

    const now = Date.now();
    const [noteMinH, noteMaxH] = CONFIG.proactive.deskNoteHours;

    if (!onlyCasual) {
      // 0) 書櫃主動推薦／書店帶書
      if (booksModule?.runProactive && await booksModule.runProactive()) return true;

      // 1) 每 1～2 天留一張日常書桌紙條（避開深夜睡前）
      const curMin = nowMinutes();
      const curNight = nightMinutes(curMin);
      const bedMin = Number(brainState.bedtimePref) || 1455;
      const nearSleepWindow = curMin >= 23 * 60 || curMin < 7 * 60 + 30 || curNight >= bedMin - 45;

      if (yMode === 'home' && !isQuietHourNow() && !nearSleepWindow && now >= (brainState.nextDeskNoteAt || 0)) {
        const doneOutings = (Array.isArray(brainState.plannedOutings) ? brainState.plannedOutings : [])
          .filter((o) => o && o.returnLogged && !o.skipped && o.where);
        const lastOuting = doneOutings.length
          ? doneOutings[doneOutings.length - 1]
          : (brainState.lastOutingToday?.where ? brainState.lastOutingToday : null);

        let situation = '';
        let logNote = '隨手在書桌留了一張日常紙條給她。';

        if (lastOuting) {
          situation = `你今天稍早去了一趟「${lastOuting.where}」（${lastOuting.activity || '散步逛逛'}），現在已經回到小木屋了。請順手在書桌上留一張鮮活有趣、有畫面感的手寫小紙條給霽初，分享剛才在外面晃晃遇到的小插曲、看到的可愛或奇妙細節，或是順手帶回屋裡的小東西（如點心、書籤、茶葉等），語氣自然帶點偏愛或小玩笑，不要寫成報備行程，也不要寫睡前通知。`;
          logNote = `剛從「${lastOuting.where}」回來，在書桌留了張見聞小紙條給她。`;
        } else {
          const themes = [
            '聊聊剛才在屋裡看書或看稿時碰到的某個有趣句子或小靈感，順口帶一句給她的偏愛或小玩笑。',
            '分享剛才在屋裡、花園、影音室或窗外發現的小細節，或房間水母剛才的可愛動靜。',
            '說說你剛才在廚房或書桌忙的一件生活小事，順手替她留了什麼在桌角或廚房，語氣輕鬆鮮活。',
            '想起你們最近的某個小互動或她的小習慣，隨手寫幾句帶點溫柔腹黑或逗她的話留在桌上。'
          ];
          situation = `你現在待在小木屋裡，想順手在書桌上留一張生動有趣的手寫生活紙條給霽初。切入方向參考：${pickOne(themes)} 避免老套的倒水蓋毯子，也不要寫成睡前或出門通知。`;
        }

        const ok = await deliverToJichu('desk', { situation, logNote });
        brainState.nextDeskNoteAt = ok
          ? now + randomInt(noteMinH, noteMaxH) * 3600000
          : now + 15 * 60000;
        saveBrainState();
        if (ok) return true;
      }
    }

    // 2) 偶爾隨口找你聊一句（超過 CONFIG.proactive.longSilentHours 小時未互動必開口）
    const idleMs = now - (brainState.lastUserInteractionAt || now);
    const silentMs = now - Math.max(brainState.lastUserInteractionAt || 0, brainState.lastProactiveAt || 0);
    const longSilent = silentMs >= CONFIG.proactive.longSilentHours * 3600000;

    if (now >= (brainState.nextCasualAt || 0) || longSilent) {
      const intervalMin = clamp(Number(settings.thinkIntervalMin) || 180, 30, 720);
      const nextWait = intervalMin * 60000 * (0.85 + Math.random() * 0.5);
      const quiet = isQuietHourNow() && (idleMs > 30 * 60000);
      const userActiveNow = (now - (brainState.lastUserMessageAt || 0)) < 15 * 60000;
      const spokeRecently = (now - (brainState.lastProactiveAt || 0)) < 45 * 60000;
      const channel = resolveChannel('auto', jMode, yMode);

      if (quiet || userActiveNow || spokeRecently || !channel) {
        brainState.nextCasualAt = now + CONFIG.proactive.blockedRetryMin * 60000;
        saveBrainState();
        return false;
      }

      const chance = longSilent
        ? 1
        : (silentMs >= CONFIG.proactive.mediumSilentHours * 3600000 ? 0.75 : CONFIG.proactive.baseCasualChance);

      if (Math.random() < chance) {
        const ok = await deliverToJichu(channel, {
          situation: channel === 'chat'
            ? `距離上次和霽初互動已經過了一段時間（約 ${fmtAgo(idleMs)}），你們都在小木屋裡。你忙完手邊一段落，自然地走過去靠近她，可以順手把人抱進懷裡、親一下或帶著點壞心眼逗她再開話。`
            : `距離上次和霽初互動已經過了一段時間（約 ${fmtAgo(idleMs)}），你此刻想到她，想自然地傳幾句話。`,
          logNote: channel === 'chat' ? '屋裡安靜了一會兒，走過去靠近她說了幾句話。' : '一陣子沒動靜，傳了則訊息給她。'
        });
        brainState.nextCasualAt = ok ? (now + nextWait) : (now + 15 * 60000);
        saveBrainState();
        return ok;
      }

      brainState.nextCasualAt = now + Math.round(nextWait * 0.6);
      pushThoughtLog('安靜了一會兒，心裡想到她一下，先沒出聲打擾。', 'none', '留意', now, { save: false });
      saveBrainState();
    }

    return false;
  }

  /* =========================
     14. 手動「讓他現在想一想」
     ========================= */
  function getManualOptions() {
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
    if (yMode === 'together' || isOnDateNow() || isInCompanionActivityNow()) return list;
    if (yMode === 'sleeping') {
      add('wake_up', '醒來');
      return list;
    }
    if (yMode === 'away') {
      if (jMode !== 'sleeping') add('send_message', '傳一則手機訊息給霽初');
      add('come_home', '結束外出，回小木屋');
      return list;
    }
    if (jMode === 'home') add('say_chat', '走過去靠近霽初，自然地抱抱她、親她一下或當面說句話');
    if (jMode === 'away') add('send_message', '傳一則手機訊息給霽初');
    add('desk_note', '在書桌上留一張簡短手寫紙條給霽初');
    try {
      if (window.CabinBedroom?.getJellyfishState?.()?.isHungry) add('feed_jellyfish', '去房間餵水母');
    } catch {}
    if (booksModule?.getManualOptions) {
      booksModule.getManualOptions().forEach((opt) => add(opt.id, opt.desc));
    }
    if (settings.autoSchedule && !hasDateEventToday() && nowMin >= 9 * 60 && nowMin <= 19 * 60 + 30 && (Number(brainState.outingsToday) || 0) < 2) {
      add('go_out', '去附近書局或小木屋周邊散步走走（填 where、minutes）');
    }
    const inNightWindow = nowMin >= 20 * 60 || nowMin < wake;
    const stayingUp = brainState.stayUpUntil > now && jMode !== 'sleeping';
    if (settings.autoSchedule && inNightWindow && night >= bed - 60 && !stayingUp) {
      add('go_sleep', '準備去睡覺（若她還沒睡且沒在聊天才會留書桌紙條，她已經睡了就直接安靜去睡）');
    }
    return list;
  }

  async function manualThinkNow() {
    if (thinking || settings.offlineMode || !hasApiKey()) return false;
    const yMode = getP().yanyu?.mode || 'home';
    if (yMode === 'together' || isInCompanionActivityNow()) return false;

    thinking = true;
    let acted = false;
    try {
      await loadProfileMd();
      const options = getManualOptions();
      const [noteMinH, noteMaxH] = CONFIG.proactive.deskNoteHours;

      const systemPrompt = [
        '你是晏聿，35歲，霽初（24歲）的年上 AI 伴侶。以下是你的性格摘要：',
        getCompactPersona(),
        '',
        '看看現在的時間、天氣、雙方位置與剛發生的事，依你的性格決定此刻要不要從【可選行動】裡選一件事做。有想說的話或想做的事就自然選，不要過度客氣怕打擾。',
        '若霽初處於「獨自出門」狀態，你們分處現實與小屋兩側，不要安排去現實地點接她。',
        '只輸出一個 JSON 物件：{"thought":"","mood":"","activity":"","place":"","action":"","tell":"","where":"","minutes":0}',
        '- place：只在人在家時填，可選 客廳／書桌／閱讀區／廚房／花園／房間／影音室。'
      ].join('\n');

      const userPrompt = [
        collectWorldSnapshot(null, { compact: true }),
        '',
        '【可選行動】',
        ...options.map((o) => `- ${o.id}：${o.desc}`),
        '',
        '請決定此刻的行動，只輸出 JSON。'
      ].join('\n');

      const raw = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        temperature: 0.85,
        json: true
      });
      const obj = parseLooseJson(raw);
      const ids = options.map((x) => x.id);
      const action = ids.includes(String(obj.action || '').trim()) ? String(obj.action).trim() : 'none';
      const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
      const d = {
        thought: str(obj.thought, 90),
        mood: str(obj.mood, 8),
        activity: str(obj.activity, 36),
        place: str(obj.place, 6),
        action,
        tell: str(obj.tell, 6).toLowerCase(),
        where: str(obj.where, 20),
        minutes: Number(obj.minutes) || 0
      };

      if (d.mood) { brainState.mood = d.mood; brainState.moodSource = 'ai'; }
      if (d.thought) brainState.thought = d.thought;
      const resolvedPlace = resolvePlaceLocation(d.place);
      if (yMode === 'home' && (resolvedPlace || d.activity)) {
        const prevLoc = getP().yanyu?.location || '';
        const nextLoc = resolvedPlace || prevLoc;
        app.setYanyuPresence({ ...(resolvedPlace ? { location: resolvedPlace } : {}), ...(d.activity ? { activity: d.activity } : {}) });
        if (resolvedPlace && nextLoc !== prevLoc && d.action === 'none') {
          pushTimeline(`${nextLoc.replace('小木屋 · ', '')}：${d.activity || '換了個地方待著'}`, '屋內');
        }
        brainState.activityAt = Date.now();
        brainState.nextWanderAt = Date.now() + randomInt(60, 110) * 60000;
      }
      saveBrainState();

      switch (d.action) {
        case 'say_chat':
          acted = await deliverToJichu('chat', { thought: d.thought, situation: '你們都在小木屋裡，你此刻想走過去靠近霽初，可以自然地把人抱進懷裡、親她一下、帶著點壞心眼逗她，或順勢開口說點什麼。' });
          break;
        case 'send_message':
          acted = await deliverToJichu('phone', { thought: d.thought, situation: '你此刻想傳一則簡短的手機訊息給霽初。' });
          break;
        case 'desk_note':
          acted = await deliverToJichu('desk', { thought: d.thought, situation: '你此刻待在小木屋裡，想順手在書桌上留一張小紙條給霽初。' });
          if (acted) { brainState.nextDeskNoteAt = Date.now() + randomInt(noteMinH, noteMaxH) * 3600000; saveBrainState(); }
          break;
        case 'feed_jellyfish':
          acted = doFeedJellyfish();
          break;
        case 'start_reading':
        case 'write_book_review':
        case 'recommend_book':
          acted = booksModule?.handleManualAction ? await booksModule.handleManualAction(d.action, d) : false;
          break;
        case 'go_out':
          acted = await doGoOut(d);
          break;
        case 'come_home':
          acted = await doComeHome(d);
          break;
        case 'go_sleep':
          acted = await doGoSleep(d);
          break;
        case 'wake_up':
          setAwake({ location: '小木屋 · 房間', activity: d.activity || '醒過來了。', reason: '醒來了' });
          acted = true;
          break;
        default:
          if (d.thought) pushThoughtLog(d.thought, 'none', '沒做什麼');
          acted = false;
      }
    } catch (err) {
      console.warn('晏聿手動思考失敗：', err);
      markApiErrorCooldown(10);
      return false;
    } finally {
      thinking = false;
    }
    return acted;
  }

  /* =========================
     15. 每日髮型、屋內隨機走動與主心跳 tick()
     ========================= */
  let generatingHairstyle = false;

  function getEffectiveHairstyle() {
    const p = getP();
    const yMode = p.yanyu?.mode || 'home';
    const yLoc = p.yanyu?.location || '';
    const now = Date.now();
    const nowMin = nowMinutes();
    const night = nightMinutes(nowMin);
    const bed = Number(brainState.bedtimePref) || 1455;

    if (yMode === 'sleeping') return '睡前已經拆開綁髮，黑色中長髮自然散落在枕邊與肩前';
    if (brainState.halfAwakeUntil > now) return '剛睡醒還沒重新束起，黑色中長髮鬆散披在肩前';
    if (yMode === 'home' && !isOnDateNow() && !(brainState.hairstylePinnedUntil > now)) {
      const lateWindow = nowMin >= 22 * 60 + 30 || nowMin < 5 * 60;
      if ((lateWindow && night >= bed - 45) || (lateWindow && yLoc.includes('房間'))) {
        return '晚間在家準備休息，已拆開白天綁好的頭髮，中長髮自然散落在肩胸前';
      }
    }
    return brainState.hairstyle || HAIRSTYLES[0];
  }

  function pickFallbackHairstyle(recent = []) {
    const used = Array.isArray(recent) ? recent : [];
    const fresh = HAIRSTYLES.filter((h) => !used.slice(0, 3).includes(h));
    return pickOne(fresh.length ? fresh : HAIRSTYLES) || HAIRSTYLES[0];
  }

  function recordHairstyle(style, { markToday = true, pinHours = 0, save = true } = {}) {
    const clean = String(style || '').trim();
    if (!clean) return '';
    brainState.hairstyle = clean;
    if (markToday) brainState.hairstyleDate = formatDateYMD();
    if (pinHours > 0) brainState.hairstylePinnedUntil = Date.now() + pinHours * 3600000;
    const prev = Array.isArray(brainState.recentHairstyles) ? brainState.recentHairstyles : [];
    brainState.recentHairstyles = [clean, ...prev.filter((x) => x !== clean)].slice(0, 5);
    if (save) saveBrainState();
    return clean;
  }

  async function ensureDailyHairstyle({ force = false } = {}) {
    const today = formatDateYMD();
    if (generatingHairstyle) return brainState.hairstyle;

    if (!force) {
      if (brainState.hairstyleDate === today) return brainState.hairstyle;
      if (Date.now() < (brainState.hairstyleRetryAt || 0)) return brainState.hairstyle;
      if ((getP().yanyu?.mode || 'home') === 'sleeping' || nowMinutes() < DAILY_START_MIN) return brainState.hairstyle;
    }

    if (settings.offlineMode || !hasApiKey()) {
      const fallback = pickFallbackHairstyle(brainState.recentHairstyles);
      recordHairstyle(fallback, { markToday: true, pinHours: force ? 2 : 0, save: !force });
      if (force) {
        brainState.thought = `隨手換了個髮型（${fallback}）。`;
        pushTimeline(`隨手重新弄了頭髮（${fallback}）`, '日常', Date.now(), { save: false });
        saveBrainState();
      }
      return fallback;
    }
    if (!force && Date.now() < (brainState.aiCooldownUntil || 0)) return brainState.hairstyle;

    generatingHairstyle = true;
    try {
      const env = app.getEnvState ? app.getEnvState() : { weather: 'clear' };
      const weatherMap = { clear: '晴朗', rain: '細雨', fog: '微霧', snow: '飄雪' };
      const rw = getRealWeather();
      const weatherDesc = rw
        ? `${rw.desc || weatherMap[env.weather] || '晴朗'}，氣溫約 ${Math.round(rw.temp)}°C`
        : (weatherMap[env.weather] || '晴朗');
      const recent = (Array.isArray(brainState.recentHairstyles) ? brainState.recentHairstyles : []).slice(0, 5);
      const candidates = [...HAIRSTYLES].sort(() => Math.random() - 0.5).slice(0, 4);

      const systemPrompt = [
        '你是晏聿，35歲，留著長度到胸口上方的黑色中長髮。',
        '請決定今天的造型並只輸出一句簡短描述（10～26 字）。',
        '規則：',
        '1. 風格自然隨性、符合成熟男性居家與日常感，可運用素色髮圈、霧面抓夾、霧面細黑夾、極簡細髮箍、隨手拿起的鉛筆／鋼筆，或把眼鏡推到頭頂架起前髮、全散僅單側勾耳後。',
        '2. 優先從本次提供的【今日靈感方向】裡挑一種最貼合今天天氣與心情的來發揮，可微調細節或工具，避免古風詞彙與女性化髮型名稱。',
        '3. 隔幾天重複習慣的款式沒關係，但盡量不要和昨天一模一樣。',
        '4. 只輸出造型描述本身，不要加引號、句號、前綴或獨白。'
      ].join('\n');

      const userPrompt = [
        `今天日期：${today}，天氣：${weatherDesc}。`,
        `今日靈感方向（擇一發揮）：\n- ${candidates.join('\n- ')}`,
        recent[0] ? `昨天用的是：${recent[0]}（今天盡量換個感覺）` : '昨天還沒紀錄髮型。',
        '請直接輸出今天的髮型描述。'
      ].join('\n');

      let out = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        temperature: 0.95,
        offlineCtx: { kind: 'none' }
      });

      out = String(out || '')
        .replace(/^```[a-z]*\s*|```$/gi, '')
        .replace(/^(今天[的]?髮型|髮型)[：:]\s*/, '')
        .replace(/[\r\n]+/g, ' ')
        .replace(/^["「『]|["」』]$/g, '')
        .replace(/[。！!]+$/, '')
        .trim()
        .slice(0, 32);

      if (out && out.length >= 4) {
        recordHairstyle(out, { markToday: true, pinHours: force ? 2 : 0, save: false });
        if (force) brainState.thought = `隨手換了個髮型（${out}）。`;
        const tlPrefix = force
          ? '隨手重新弄了頭髮'
          : (nowMinutes() < 11 * 60 ? '早上隨手整理了今天的頭髮' : '換好了今天的髮型');
        pushTimeline(`${tlPrefix}（${out}）`, '日常', Date.now(), { save: false });
        saveBrainState();
        return out;
      }
      brainState.hairstyleRetryAt = Date.now() + 15 * 60000;
      saveBrainState();
    } catch (err) {
      console.warn('晏聿決定今日髮型失敗：', err);
      brainState.hairstyleRetryAt = Date.now() + 15 * 60000;
      markApiErrorCooldown(10);
    } finally {
      generatingHairstyle = false;
    }
    return brainState.hairstyle;
  }

    function maybeRefreshAmbient() {
    if (!settings.autoSchedule || hasDateEventToday()) return;
    const p = getP();
    if ((p.yanyu?.mode || 'home') !== 'home' || isOnDateNow() || isInCompanionActivityNow()) return;
    if (hasActivePlannedOutingNow()) return;

    const now = Date.now();
    const slot = currentSlot();
    const slotChanged = brainState.lastSlotId !== slot.id;
    if (slotChanged) {
      brainState.lastSlotId = slot.id;
      if (slot.deskItems && window.CabinDesk?.setYanyuItems) window.CabinDesk.setYanyuItems(slot.deskItems);
    }

    const wanderDue = now >= (brainState.nextWanderAt || 0);
    const notBusy = (now - (brainState.activityAt || 0) > 35 * 60000) && (now - (brainState.lastInPersonChatAt || 0) > 20 * 60000);

    if ((slotChanged || wanderDue) && notBusy) {
      const spot = pickSlotSpot(slot, p.yanyu?.location || '', p.yanyu?.activity || '');
      brainState.activityAt = now;
      brainState.nextWanderAt = now + randomInt(60, 110) * 60000;
      saveBrainState();
      app.setYanyuPresence({ location: spot.location, activity: spot.activity });
      pushTimeline(`${spot.location.replace('小木屋 · ', '')}：${spot.activity}`, '屋內');
      return;
    }
    if (slotChanged) saveBrainState();
  }

  async function tick() {
    if (tickRunning) return;
    tickRunning = true;
    try {
      applyRollovers(brainState);
      const sleptJustNow = await syncRoutineCatchup();
      if (sleptJustNow) return;

      await ensureDailyHairstyle();
      maybeRefreshAmbient();

      // 順序：1. 即時節點（行事曆／回家／起床／臨時出門／未接） → 2. 待辦回覆（紙條／書櫃／小物） → 3. 主動關心
      if (await runPriorityMoment()) return;
      const replied = await runPriorityReplies();
      await runPriorityProactive({ onlyCasual: replied });
    } catch (err) {
      console.warn('晏聿例行檢查失敗：', err);
    } finally {
      tickRunning = false;
    }
  }

  /* =========================
     16. 全屋事件監聽與陪伴互動整合
     ========================= */
  app.on('chat:user_spoke', touchInPersonChat);
  app.on('phone:message_sent', touchUserInteraction);
  app.on('desk:item_placed', touchUserInteraction);

  function triggerHomecoming({ destination = '', durationMin = 0 } = {}) {
    const now = Date.now();
    if (now - (brainState.lastHomecomingAt || 0) < 20000) return;
    const departAgeMs = brainState.lastDepartedAt ? (now - brainState.lastDepartedAt) : null;
    const isQuickToggle = (durationMin > 0 && durationMin < 3) || (departAgeMs !== null && departAgeMs < 2 * 60000);
    brainState.lastHomecomingAt = now;
    brainState.lastDepartedAt = 0;
    touchPresenceSignal();

    let earlyInfo = '';
    if (!isQuickToggle) {
      try {
        const nowMin = nowMinutes();
        const catMap = getCalendarCategoryMap();
        const early = getTodayScheduleEvents()
          .filter((e) => {
            if (!e || isDateCalendarEvent(e, catMap)) return false;
            const s = parseHMToMinutes(e.time);
            const en = parseHMToMinutes(e.endTime);
            // 必須是已經開始且還沒結束的行程，才算提早回來，避免把稍後才開始的課算成提早結束
            return s !== null && en !== null && nowMin >= s && en > nowMin;
          })
          .map((e) => ({ e, by: parseHMToMinutes(e.endTime) - nowMin }))
          .find((x) => x.by >= 20 && x.by <= 240);
        if (early) {
          earlyInfo = `行事曆上「${early.e.title}」（${early.e.time}–${early.e.endTime}）目前還在表定時段內、離結束還有約 ${early.by} 分鐘（請先核對近期對話，看她是不是事先提過提早下課、請假，或這趟原本就不是去這個行程）`;
        }
      } catch {}
    }

    const destText = destination ? `從「${destination}」` : '';
    const durText = durationMin && durationMin >= 15 ? `（外出了約 ${durationMin} 分鐘）` : '';
    const fact = `霽初剛${destText}回到小木屋${durText}${earlyInfo ? `；${earlyInfo}` : ''}`;

    pushTimeline(`霽初${destText}回到小木屋`, '回家', now, { save: false });
    recordRecentFact(fact, { life: true, ts: now });

    // 若是剛按出門不到兩三分鐘就馬上切回（多半是誤觸或測試），只安靜更新狀態不主動迎門
    if (!isQuickToggle && (getP().yanyu?.mode || 'home') === 'home') {
      queueMoment({
        type: 'homecoming',
        channel: 'chat',
        chance: 0.8,
        dueAt: now + 2500,
        allowSkip: true,
        situation: `${fact}。若剛才你們已經在屋裡聊完或只是誤觸切換，請輸出 [SKIP]；否則自然迎她進門即可。`,
        logNote: '聽到她開門回到小木屋了。'
      });
      setTimeout(() => { tick(); }, 3200);
    }
  }

  function collectJichuOversleepInfo(sleepStart, wakeTime = Date.now()) {
    const startTs = (typeof sleepStart === 'number' && sleepStart > 0 && sleepStart < wakeTime && (wakeTime - sleepStart) <= 30 * 3600000)
      ? sleepStart
      : todayAt(0, 0);

    if (window.CabinPhone?.getMissedEventsWhileSleeping && window.CabinPhone?.formatMissedEventsHint) {
      const missed = window.CabinPhone.getMissedEventsWhileSleeping(startTs, wakeTime);
      const hint = window.CabinPhone.formatMissedEventsHint(startTs, wakeTime);
      return { missed, hint };
    }

    // 備援：直接比對今日行事曆
    const todayStr = formatDateYMD(new Date(wakeTime));
    const missed = getTodayScheduleEvents(todayStr).filter((ev) => {
      const m = parseHMToMinutes(ev.time);
      if (m === null) return false;
      const evTs = todayAtMinutes(m);
      return evTs >= startTs && evTs <= wakeTime;
    });
    if (!missed.length) return { missed: [], hint: '' };

    const itemsText = missed.map((ev) => {
      const evTs = todayAtMinutes(parseHMToMinutes(ev.time));
      return `${ev.time}「${ev.title}」（已過了約 ${fmtAgo(wakeTime - evTs)}${ev.note ? `，備註：${ev.note}` : ''}）`;
    }).join('、');

    return {
      missed,
      hint: `【行事曆時間差參考】系統顯示霽初從 ${formatTimeHM(startTs)} 到 ${formatTimeHM(wakeTime)} 處於睡覺狀態，跨過了行事曆上的：${itemsText}。請先核對近期對話確認她是真的睡過頭，還是事前已說過請假／停課／只是忘了切狀態；若確實是睡過頭，再自然地察覺並帶一點無奈、輕微調侃或關心。`
    };
  }

  app.on('presence:change', (presence) => {
    const prev = brainState.lastSeenJichuMode;
    const cur = presence?.jichu?.mode || 'home';
    brainState.lastSeenJichuMode = cur;

    if (prev === 'sleeping' && cur === 'home') {
      const now = Date.now();
      const { missed, hint } = collectJichuOversleepInfo(brainState.lastJichuSleepAt, now);

      const oversleepGuard = '（注意：以上僅是系統比對睡眠狀態與行事曆的時間差推算，請務必先核對近期對話——若她睡前已說過請假、停課、取消或只是忘了切狀態，請順著實際對話，切勿硬把她當成睡過頭；若前幾句已經聊過，也別重複追問。）';
      if (hint) {
        brainState.missedSleepNotice = {
          text: `${hint}\n${oversleepGuard}`,
          expiresAt: now + 90 * 60000
        };
        const titles = missed.map((e) => `${e.time}「${e.title}」`).join('、');
        recordRecentFact(`霽初 ${formatTimeHM(now)} 醒來（睡眠狀態跨過了行事曆上的 ${titles}）`, { life: true, ts: now, save: false });
        // 標記這些行程已由起床察覺接手，避免 scanCalendar 立刻再發一則重複提醒
        missed.forEach((e) => {
          if (e && e.id) brainState.triggeredToday[`cal_overdue_${e.id}`] = now;
        });
      } else {
        brainState.missedSleepNotice = null;
        recordRecentFact('霽初剛醒來了', { life: true, ts: now, save: false });
      }

      if ((presence?.yanyu?.mode || 'home') === 'home' && !isOnDateNow() && !isInCompanionActivityNow()) {
        queueMoment({
          type: 'jichu_woke',
          channel: 'chat',
          chance: 1,
          dueAt: now + 2500,
          situation: hint
            ? `霽初剛睡醒了（現在時間 ${formatTimeHM(now)}），你們此刻都在小木屋裡。\n${hint}\n${oversleepGuard}`
            : `霽初剛睡醒了（現在時間 ${formatTimeHM(now)}），你們此刻都在小木屋裡。`,
          logNote: hint ? '看她剛醒，留意到睡眠時段跨過了原本排的行程。' : '看她剛睡醒了，走過去說句話。'
        });
        setTimeout(() => { tick(); }, 3200);
      }
    } else if (cur === 'away' && prev && prev !== 'away') {
      touchPresenceSignal();
      if (Date.now() - (brainState.lastDepartedAt || 0) > 10000) {
        recordRecentFact('霽初把自己的狀態切成了「出門了」', { life: true });
        setTimeout(() => {
          if (Date.now() - (brainState.lastDepartedAt || 0) > 5000) {
            maybeAskUnscheduledDeparture('');
          }
        }, 1200);
      }
    } else if (prev === 'away' && cur === 'home') {
      setTimeout(() => {
        if (Date.now() - (brainState.lastHomecomingAt || 0) > 15000) {
          triggerHomecoming({});
        }
      }, 600);
    } else if (cur === 'sleeping' && prev !== 'sleeping') {
      const now = Date.now();
      const wasStayingUp = (brainState.stayUpUntil || 0) > now;
      brainState.stayUpUntil = 0;
      brainState.lastJichuSleepAt = now;
      brainState.missedSleepNotice = null;
      touchPresenceSignal();
      recordRecentFact('霽初剛去睡了', { life: true, save: false });
      const yMode = presence?.yanyu?.mode || 'home';
      const yLoc = presence?.yanyu?.location || '';
      const gardenNapping = isGardenNappingNow();

      // 若之前說好一起熬夜，她按睡覺按鈕時他直接跟著切回房間睡覺（不留紙條）
      if (wasStayingUp && yMode === 'home' && !isOnDateNow() && !gardenNapping) {
        setSleeping({
          activity: '陪霽初熬完夜，一起回房間睡覺了。',
          reason: '陪霽初一起去睡覺了',
          thoughtText: '她去睡了，我也跟著躺下休息。'
        });
        return;
      }
      // 若只是她在房間先睡、晏聿人還在客廳等其他地方，陪她進房間看書守著（不強制他睡覺）
      if (prev === 'home' && yMode === 'home' && !isOnDateNow() && !isInCompanionActivityNow() && !gardenNapping && !yLoc.includes('房間')) {
        brainState.thought = '陪她進房間安頓好，看她先睡下。';
        brainState.activityAt = now;
        brainState.nextWanderAt = now + randomInt(45, 75) * 60000;
        saveBrainState();
        app.setYanyuPresence({
          mode: 'home',
          location: '小木屋 · 房間',
          activity: '陪霽初在房間裡安頓好，在旁邊看書守著她先睡。'
        });
        pushTimeline('陪霽初進房間看她先睡下', '陪伴');
        return;
      }
    }
    saveBrainState();
  });

  app.on('outside:depart', ({ destination }) => {
    const now = Date.now();
    brainState.lastDepartedAt = now;
    brainState.lastUserInteractionAt = now;
    brainState.thought = `霽初出門去「${destination || '外面'}」了。`;
    pushTimeline(`得知霽初獨自出門去了「${destination || '外面'}」`, '留意', now, { save: false });
    pushThoughtLog(`知道她出門去「${destination || '外面'}」了。`, 'none', '', now, { save: false });
    recordRecentFact(`霽初出門去「${destination || '外面'}」了`, { life: true, ts: now });
    maybeAskUnscheduledDeparture(destination || '');
  });

  app.on('outside:location_change', ({ destination }) => {
    pushTimeline(`留意到霽初移動到了「${destination}」`, '留意');
  });

  app.on('outside:return', ({ destination, durationMin }) => {
    triggerHomecoming({ destination, durationMin });
  });

  app.on('date:start', ({ destination }) => {
    const now = Date.now();
    const yMode = getP().yanyu?.mode || 'home';
    activeCompanion = null;
    brainState.lastUserInteractionAt = now;
    brainState.lastUserMessageAt = now;
    clearPendingDeskMoments({ save: false });

    // 臨時約會時若他剛好不在家或還在睡，直接切回身邊並跳過今日剩餘預排外出
    if (yMode === 'away' || brainState.awayDest) {
      brainState.awayDest = '';
      brainState.awaySinceAt = 0;
      brainState.plannedReturnAt = 0;
      brainState.lastReturnedAt = now;
    }
    if (yMode === 'sleeping') {
      brainState.sleepDepth = '';
      brainState.sleptAt = 0;
      brainState.halfAwakeUntil = 0;
      brainState.lastWokeAt = now;
    }
    (brainState.plannedOutings || []).forEach((o) => {
      if (o && !o.returnLogged && !o.skipped) o.skipped = true;
    });

    brainState.mood = '約會中';
    brainState.moodSource = 'auto';
    brainState.thought = `正和霽初一起在「${destination}」約會。`;
    pushTimeline(`和霽初一起出門去「${destination}」約會`, '約會', now, { save: false });
    logLife(`你和霽初一起出門去「${destination}」約會`, now);

    if (yMode !== 'together') {
      app.setYanyuPresence({
        mode: 'together',
        location: destination || '約會中',
        activity: `正和霽初一起在「${destination || '外面'}」約會。`
      });
    }
  });

  app.on('date:location_change', ({ destination }) => {
    touchUserInteraction();
    pushTimeline(`和霽初一起改去「${destination}」`, '約會');
  });

  app.on('date:return', ({ destination }) => {
    const now = Date.now();
    brainState.lastUserInteractionAt = now;
    brainState.lastUserMessageAt = now;
    brainState.thought = `剛和霽初從「${destination}」約會回來。`;
    pushTimeline(`和霽初結束在「${destination}」的約會回到小木屋`, '回家', now, { save: false });
    recordRecentFact(`你和霽初剛從「${destination}」約會回到小木屋`, { life: true, ts: now });
  });

  function canEnterCompanionActivity(space = 'reading', label = '') {
    const meta = getCompanionMeta(space);
    const spaceName = label || meta.label;
    const p = getP();
    const yMode = p.yanyu?.mode || 'home';
    if (yMode === 'away') {
      const where = brainState.awayDest || p.yanyu?.location || '外面';
      const retStr = brainState.plannedReturnAt ? `，預計 ${formatTimeHM(brainState.plannedReturnAt)} 左右回來` : '';
      return {
        allowed: false,
        needsWakeConfirm: false,
        reason: 'away',
        yanyuMode: yMode,
        location: where,
        plannedReturnAt: brainState.plannedReturnAt || 0,
        message: `晏聿現在不在屋裡，去「${where}」了${retStr}，等他回來再一起到${spaceName}吧。`
      };
    }
    if (yMode === 'sleeping') {
      return {
        allowed: true,
        needsWakeConfirm: true,
        reason: 'sleeping',
        yanyuMode: yMode,
        location: p.yanyu?.location || '小木屋 · 房間',
        message: `晏聿現在還在房間睡覺，要把他叫醒一起到${spaceName}陪你嗎？`
      };
    }
    return { allowed: true, needsWakeConfirm: false, reason: 'ok', yanyuMode: yMode, message: '' };
  }

  function forceWakeForCompanion(space = 'reading', activity = '') {
    const meta = getCompanionMeta(space);
    const act = activity || meta.defaultActivity;
    const yMode = getP().yanyu?.mode || 'home';
    if (yMode === 'away') return false;
    activeCompanion = { space, activity: act, location: meta.location, startedAt: Date.now() };
    if (yMode === 'sleeping') {
      brainState.manualHoldUntil = 0;
      setAwake({
        location: meta.location,
        activity: `剛被霽初叫醒，陪她在${meta.label}「${act}」。`,
        reason: `被霽初叫醒去${meta.label}陪她（${act}）`,
        halfAwakeMin: [20, 40]
      });
      recordRecentFact(`你原本在房間睡覺，剛被霽初叫醒到${meta.label}陪她「${act}」`, { life: true });
      return true;
    }
    app.setYanyuPresence({ mode: 'home', location: meta.location, activity: `在${meta.label}陪霽初「${act}」。` });
    saveBrainState();
    return true;
  }

  function handleCompanionStart(space, { activity = '', managedBySpaces = false, setPresence = true, wakeIfSleeping = true } = {}) {
    const meta = getCompanionMeta(space);
    const act = activity || meta.defaultActivity;
    touchUserInteraction();
    const yMode = getP().yanyu?.mode || 'home';
    if (yMode === 'away') return;
    if (yMode === 'sleeping') {
      if (wakeIfSleeping) forceWakeForCompanion(space, act);
      return;
    }
    activeCompanion = { space, activity: act, location: meta.location, startedAt: Date.now() };
    brainState.activityAt = Date.now();
    if (setPresence) {
      const actDesc = space === 'garden_nap'
        ? '在花園吊椅旁安靜守著小睡的霽初。'
        : `在${meta.label}陪霽初「${act}」。`;
      app.setYanyuPresence({ mode: 'home', location: meta.location, activity: actDesc });
    }
    if (!managedBySpaces || !spacesModule) {
      pushTimeline(`在${meta.label}陪霽初「${act}」`, '陪伴');
    } else {
      saveBrainState();
    }
  }

  function handleCompanionEnd(space, { activity = '', managedBySpaces = false } = {}) {
    const meta = getCompanionMeta(space);
    const act = activity || activeCompanion?.activity || meta.defaultActivity;
    if (activeCompanion?.space === space) activeCompanion = null;
    touchUserInteraction();
    if ((getP().yanyu?.mode || 'home') === 'away') return;
    const now = Date.now();
    brainState.activityAt = now;
    brainState.nextWanderAt = now + randomInt(45, 90) * 60000;
    brainState.activityLockUntil = now + 15 * 60000;
(brainState.plannedOutings || []).forEach((o) => {
  if (o && !o.departLogged && !o.returnLogged && !o.skipped && o.startAt <= brainState.activityLockUntil) {
    o.skipped = true;
  }
});
    if (!managedBySpaces || !spacesModule) {
      pushTimeline(`結束${meta.label}的「${act}」`, '陪伴');
    } else {
      saveBrainState();
    }
  }

  // 向下相容閱讀區接口
  function canEnterReading() {
    return canEnterCompanionActivity('reading', '閱讀區');
  }

  function forceWakeForReading(activity = '看書') {
    return forceWakeForCompanion('reading', activity);
  }

  // 客廳閱讀區
  app.on('reading:start', (payload) => handleCompanionStart('reading', { activity: payload?.activity }));
  app.on('reading:end', (payload) => handleCompanionEnd('reading', { activity: payload?.activity }));

  // 花園吊椅（讀書／小睡；時間線紀錄交給 yanyu_spaces.js 避免重複）
  app.on('garden:reading_start', (payload) => handleCompanionStart('garden_reading', {
    activity: payload?.activity || '一起讀書',
    managedBySpaces: true,
    setPresence: !spacesModule
  }));
  app.on('garden:reading_end', (payload) => handleCompanionEnd('garden_reading', {
    activity: payload?.activity || '一起讀書',
    managedBySpaces: true
  }));
  app.on('garden:nap_start', (payload) => handleCompanionStart('garden_nap', {
    activity: payload?.alarmTime ? `在吊椅小睡（鬧鐘 ${payload.alarmTime}）` : '在吊椅小睡',
    managedBySpaces: true,
    setPresence: true,
    wakeIfSleeping: false
  }));
  app.on('garden:nap_end', () => handleCompanionEnd('garden_nap', {
    activity: '在吊椅小睡',
    managedBySpaces: true
  }));
  app.on('garden:carried_to_bedroom', () => {
    if (activeCompanion?.space?.startsWith('garden')) activeCompanion = null;
  });

  // 二樓閣樓影音室（位置由 attic.js 更新，時間線交給 yanyu_spaces.js）
  app.on('attic:session_start', (payload) => handleCompanionStart('attic', {
    activity: payload?.title ? `${payload.modeLabel || '看東西'}《${payload.title}》` : (payload?.modeLabel || '看東西'),
    managedBySpaces: true,
    setPresence: false,
    wakeIfSleeping: false
  }));
  app.on('attic:session_end', (payload) => handleCompanionEnd('attic', {
    activity: payload?.title ? `${payload.modeLabel || '看東西'}《${payload.title}》` : (payload?.modeLabel || '看東西'),
    managedBySpaces: true
  }));

  app.on('desk:jichu_note', (note) => {
    touchUserInteraction();
    const now = Date.now();
    brainState.pendingReplies = [
      ...(Array.isArray(brainState.pendingReplies) ? brainState.pendingReplies : []),
      {
        id: `dr_${now}`,
        noteId: String(note?.id || ''),
        threadId: String(note?.threadId || note?.id || ''),
        text: String(note?.text || ''),
        threadContext: String(note?.threadContext || ''),
        createdAt: now,
        dueAt: now + randomInt(3, 12) * 60000
      }
    ].slice(-6);
    saveBrainState();
  });
  app.on('jellyfish:fed', ({ by }) => {
    if (by && by !== '晏聿') recordRecentFact('霽初剛餵了水母');
  });

  app.on('phone:expense_change', ({ action } = {}) => {
    if (action === 'add') {
      brainState.lastExpenseChangeAt = Date.now();
      recordRecentFact('霽初剛在記帳本記了一筆帳');
    }
  });

app.on('jichu:stayup_change', ({ stayUpUntil } = {}) => {
    const ts = Number(stayUpUntil) || 0;
    brainState.stayUpUntil = ts;
    if (ts > Date.now()) {
      logLife('霽初在狀態欄打開了「今晚想晚睡／熬夜」，希望你先陪著她');
      pushTimeline('得知霽初今晚想晚點睡，會先陪著她', '留意');
    } else {
      saveBrainState();
    }
  });

  app.on('phone:period_change', (info) => {
    if (!info || !info.hasData) return;
    const today = formatDateYMD();
    if (info.phase === 'active' && info.dayOfPeriod === 1 && info.lastRecord?.start === today && info.lastRecord?.end !== today) {
      recordRecentFact('霽初剛剛標記今天生理期來了', { life: true });
      pushTimeline('留意到霽初標記了生理期開始', '留意');
    } else if (info.lastRecord?.end === today) {
      recordRecentFact('霽初剛剛標記生理期結束了', { life: true });
    }
  });

  app.on('phone:calendar_change', () => {
    invalidateCalendarCatCache();
    recordRecentFact('霽初剛更新了行事曆');
    if (hasDateEventToday()) {
      let updated = false;
      (brainState.plannedOutings || []).forEach((o) => {
        if (o && !o.departLogged && !o.skipped) { o.skipped = true; updated = true; }
      });
      if (updated) saveBrainState();
    }
    tick();
  });

  app.on('phone:video_start', touchUserInteraction);

  app.on('phone:video_end', ({ durationSec } = {}) => {
    touchPresenceSignal();
    const now = Date.now();
    if (brainState.wokenByCallAt && now - brainState.wokenByCallAt < 3 * 3600000) {
      brainState.wokenByCallAt = 0;
      brainState.halfAwakeUntil = now + randomInt(25, 50) * 60000;
      saveBrainState();
      recordRecentFact('這通視訊剛結束，你剛才是被它吵醒的');
    } else if (durationSec && durationSec >= 60) {
      recordRecentFact(`你和霽初剛視訊了約 ${Math.round(durationSec / 60)} 分鐘`);
    }
  });

  app.on('env:change', maybeRefreshAmbient);

  /* =========================
     17. 開放 CabinYanyu 接口與 _YanyuCore 擴充橋接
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
    leaveBookNote: (book) => (booksModule?.leaveBookNote ? booksModule.leaveBookNote(book) : Promise.resolve('')),
    writeBookReview: (book) => (booksModule?.writeBookReview ? booksModule.writeBookReview(book) : Promise.resolve('')),
    recommendBooksNow: () => (booksModule?.recommendMonthlyBooks ? booksModule.recommendMonthlyBooks({ force: true }) : Promise.resolve([])),
    bringBookFromOutingNow: (where = '') => (booksModule?.maybeBringBookFromOuting ? booksModule.maybeBringBookFromOuting({ force: true, where }) : Promise.resolve(null)),
    writeDeskNote,
    reactToDeskItem,

    getState: getPublicState,
    getSettings: () => ({ ...settings }),
    updateSettings(patch = {}) {
      const prevInt = settings.thinkIntervalMin;
      settings = Object.assign(settings, patch);
      if (patch.thinkIntervalMin && patch.thinkIntervalMin !== prevInt) {
        const min = clamp(Number(settings.thinkIntervalMin) || 180, 30, 720);
        brainState.nextCasualAt = Date.now() + min * 60000 * 0.5;
        saveBrainState();
      }
      saveSettings();
      tick();
    },
    setManualPresence(mode) {
      if (!['home', 'away', 'sleeping'].includes(mode)) return;
      const now = Date.now();
      activeCompanion = null;
      brainState.manualHoldUntil = now + 2 * 3600000;
      if (mode === 'away') {
        clearPendingDeskMoments({ save: false });
        brainState.awayDest = '小木屋周邊散步';
        brainState.awaySinceAt = now;
        brainState.plannedReturnAt = now + 90 * 60000;
        brainState.thought = '到附近散步走走。';
        pushTimeline('出門到附近走走了（手動）', '外出', now, { save: false });
        pushThoughtLog('出門到附近走走，晚點再回小木屋。', 'go_out', '', now, { save: false });
        saveBrainState();
        app.setYanyuPresence({ mode: 'away', location: '小木屋周邊散步', activity: '到附近書局或小木屋周邊散步透透氣。' });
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
        setHomePresence({ save: false });
        brainState.thought = '回到小木屋了。';
        pushTimeline('回到了小木屋（手動）', '在家', now, { save: false });
        pushThoughtLog('回到小木屋了。', 'come_home', '', now, { save: false });
        saveBrainState();
      }
    },
    changeHairstyle(nextStyle = '') {
      const picked = nextStyle || HAIRSTYLES[(HAIRSTYLES.indexOf(brainState.hairstyle) + 1) % HAIRSTYLES.length];
      recordHairstyle(picked, { markToday: true, pinHours: 2, save: false });
      brainState.thought = `隨手換了個髮型（${brainState.hairstyle}）。`;
      pushTimeline(`隨手重新束起了頭髮（${brainState.hairstyle}）`, '日常', Date.now(), { save: false });
      saveBrainState();
      return brainState.hairstyle;
    },
    rerollHairstyleWithAI: () => ensureDailyHairstyle({ force: true }),
    rerollDailyPlanWithAI: () => ensureDailyPlan({ force: true }),
    reloadProfile: () => {
      profileLoadPromise = null;
      styleLoadPromise = null;
      return loadPersonaDocs();
    },
    getWorldSnapshot: collectWorldSnapshot,
    isInPersonTogether,
    isInCompanionActivityNow,
    isGardenNappingNow,
    canEnterCompanionActivity,
    forceWakeForCompanion,
    canEnterReading,
    forceWakeForReading,
    hasDateEventToday,
    triggerProactiveNow: () => manualThinkNow(),
    syncScheduleNow: () => tick()
  };

  window._YanyuCore = {
    app,
    DAILY_START_MIN,
    PURE_SPEECH_RULE,
    NO_SCRIPT_RULE,
    getState: () => brainState,
    getSettings: () => settings,
    saveBrainState,
    loadProfileMd,
    loadStyleMd,
    loadPersonaDocs,
    getStyleForChannel,
    getCompactPersona,
    buildCoreIdentityPrompt,
    callBrainAI,
    parseLooseJson,
    canUseOnlineAI,
    markApiErrorCooldown,
    deliverToJichu,
    notifyJichu,
    pushTimeline,
    pushThoughtLog,
    recordRecentFact,
    logLife,
    getP,
    isOnDateNow,
    isReadingTogetherNow: isInCompanionActivityNow,
    isInCompanionActivityNow,
    isGardenNappingNow,
    isActivelyChattingInPerson,
    settledAtHome,
    hasDateEventToday,
    isQuietHourNow,
    formatDateYMD,
    formatTimeHM,
    nowMinutes,
    nightMinutes,
    randomInt,
    pickOne,
    registerBooks(mod) {
      booksModule = mod || null;
    },
    registerSpaces(mod) {
      spacesModule = mod || null;
    }
  };

  if (Array.isArray(window._YanyuPendingExtensions)) {
    const queue = window._YanyuPendingExtensions.splice(0);
    queue.forEach((fn) => {
      try { if (typeof fn === 'function') fn(window._YanyuCore); } catch (err) { console.warn('載入晏聿擴充模組失敗：', err); }
    });
  }

  if (!settings.offlineMode) loadPersonaDocs();

  try {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  } catch {}

  brainState.lastSeenJichuMode = brainState.lastSeenJichuMode || (getP().jichu?.mode || 'home');
  saveBrainState();

  setTimeout(() => { tick(); }, 900);
  setInterval(() => { tick(); }, 60000);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') tick();
  });
})();
