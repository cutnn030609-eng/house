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
      unscheduledDepartChance: 1 // 沒排行程卻臨時出門：100% 觸發核對
    },
    // 自主思考與日常紙條頻率
    proactive: {
      longSilentHours: 6,        // 超過 6 小時未互動 → 強烈傾向主動開口
      mediumSilentHours: 3,      // 3～6 小時 → 自主思考判斷是否開口
      baseCasualChance: 0.65,    // 一般週期思考啟動機率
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
    book: '書櫃',
    kitchen: '廚房'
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
     4. 狀態讀寫、跨日結算與短期惦記（第一層大腦）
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
    ['pendingMoments', 'pendingChatHints', 'recentEvents', 'lifeLog', 'pendingReplies', 'pendingBookReplies', 'thoughtLog', 'openings', 'timeline', 'recentHairstyles', 'plannedOutings', 'openLoops']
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
        sleepInUntil: 0,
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
        pendingChatHints: [],
        recentEvents: [],
        lifeLog: [],
        pendingReplies: [],
        pendingBookReplies: [],
        readingBook: null,
        thoughtLog: [],
        openings: [],
        openLoops: [],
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
  let mindModule = null;
  let lifeModule = null;
  let booksModule = null;
  let spacesModule = null;
  let activeCompanion = null; // { space: 'reading'|'garden_reading'|'garden_nap'|'attic', activity, location, startedAt }
  let activeReplyCount = 0;
  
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

  /* --- 短期工作記憶：晏聿心裡惦記著的事（openLoops） --- */
  const EMPTY_TAG_RE = /^(?:無|沒有|空|略|暫無|可留空|留空|none|null|n\/a|-|—|–)$/i;

  function cleanInnerField(raw, maxLen = 40) {
    const s = String(raw || '').replace(/[\r\n]+/g, ' ').replace(/^["「『]|["」』]$/g, '').trim();
    if (!s || EMPTY_TAG_RE.test(s)) return '';
    return s.slice(0, maxLen);
  }

  function pruneOpenLoops({ save = false } = {}) {
    const now = Date.now();
    const raw = Array.isArray(brainState.openLoops) ? brainState.openLoops : [];
    const next = raw.filter((it) => it && it.text && (it.expiresAt || 0) > now).slice(0, 6);
    if (next.length !== raw.length) {
      brainState.openLoops = next;
      if (save) saveBrainState();
    }
    return next;
  }

  function addOpenLoop(text, { hours = 36, save = true } = {}) {
    const clean = cleanInnerField(text, 42);
    if (!clean || clean.length < 2) return false;
    const now = Date.now();
    const list = pruneOpenLoops({ save: false });
    const norm = (s) => s.replace(/[\s，。、！？!?：:；;「」『』（）()]/g, '').toLowerCase();
    const target = norm(clean);
    if (!target) return false;
    const filtered = list.filter((it) => {
      const cur = norm(it.text);
      return !(cur === target || (target.length >= 4 && cur.includes(target)) || (cur.length >= 4 && target.includes(cur)));
    });
    filtered.unshift({
      id: `ol_${now}_${Math.random().toString(36).slice(2, 5)}`,
      text: clean,
      createdAt: now,
      expiresAt: now + clamp(Number(hours) || 36, 6, 72) * 3600000
    });
    brainState.openLoops = filtered.slice(0, 6);
    if (save) saveBrainState();
    return true;
  }

  function resolveOpenLoop(keyword, { save = true } = {}) {
    const clean = cleanInnerField(keyword, 36);
    if (!clean || clean.length < 2) return false;
    const list = pruneOpenLoops({ save: false });
    if (!list.length) return false;
    const keys = clean.split(/[、,，/／\s]+/).map((k) => k.trim()).filter((k) => k.length >= 2);
    if (!keys.length) return false;
    const next = list.filter((it) => !keys.some((k) => it.text.includes(k) || k.includes(it.text)));
    if (next.length !== list.length) {
      brainState.openLoops = next;
      if (save) saveBrainState();
      return true;
    }
    return false;
  }

  function getOpenLoopLines() {
    return pruneOpenLoops({ save: false }).map((it) => `- ${it.text}（${fmtWhen(it.createdAt)}記下）`);
  }

  /* --- 對話中順口帶入的提醒佇列（不插嘴，等下一輪回覆自然融進去） --- */
  function pruneChatHints({ save = false } = {}) {
    const now = Date.now();
    const raw = Array.isArray(brainState.pendingChatHints) ? brainState.pendingChatHints : [];
    const next = raw.filter((h) => h && h.text && (h.expiresAt || 0) > now).slice(-4);
    if (next.length !== raw.length) {
      brainState.pendingChatHints = next;
      if (save) saveBrainState();
    }
    return next;
  }

  function queueChatHint({ type = 'general', key = '', cycleKey = '', momentId = '', channels = ['chat'], text = '', ttlMin = 45, save = true } = {}) {
    const clean = String(text || '').trim();
    if (!clean) return false;
    const now = Date.now();
    const list = pruneChatHints({ save: false });
    const filtered = list.filter((h) => {
      if (key && h.key === key) return false;
      if (momentId && h.momentId === momentId) return false;
      if (['sleep_tired', 'outing_soon'].includes(type) && h.type === type) return false;
      return true;
    });
    filtered.push({
      id: `ch_${now}_${Math.random().toString(36).slice(2, 5)}`,
      type,
      key: String(key || ''),
      cycleKey: String(cycleKey || ''),
      momentId: String(momentId || ''),
      channels: Array.isArray(channels) && channels.length ? channels : ['chat'],
      text: clean,
      createdAt: now,
      expiresAt: now + clamp(Number(ttlMin) || 45, 5, 180) * 60000
    });
    brainState.pendingChatHints = filtered.slice(-4);
    if (save) saveBrainState();
    return true;
  }

  function getPendingChatHints(channel = 'chat') {
    const list = pruneChatHints({ save: false });
    return list.filter((h) => !Array.isArray(h.channels) || h.channels.includes(channel));
  }

  function consumeChatHints(hints = []) {
    if (!Array.isArray(hints) || !hints.length) return;
    const now = Date.now();
    const usedIds = new Set(hints.map((h) => h && h.id).filter(Boolean));
    const usedMomentIds = new Set(hints.map((h) => h && h.momentId).filter(Boolean));
    brainState.pendingChatHints = (Array.isArray(brainState.pendingChatHints) ? brainState.pendingChatHints : [])
      .filter((h) => h && !usedIds.has(h.id));
    if (usedMomentIds.size && Array.isArray(brainState.pendingMoments)) {
      brainState.pendingMoments = brainState.pendingMoments.filter((m) => m && !usedMomentIds.has(m.id));
    }
    applyRollovers(brainState);
    hints.forEach((h) => {
      if (!h) return;
      if (h.key) brainState.triggeredToday[h.key] = now;
      if (h.type === 'period_upcoming' && h.cycleKey) brainState.lastPeriodRemindedCycle = h.cycleKey;
      if (h.type === 'sleep_tired') brainState.sleepPromptedAt = now;
    });
    saveBrainState();
  }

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

  function getPublicState() {
    return {
      ...brainState,
      openLoops: pruneOpenLoops({ save: false }),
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

  // 互動介面（玩遊戲／看片／看書／花園小睡）或房間睡覺介面中，鎖定自動切場景
  function isSceneNavLocked(sceneContext = null) {
    if (window.CabinMap?.isInLockedActivity?.()) return true;
    const jMode = getP().jichu?.mode || 'home';
    const actText = String(sceneContext?.activity || '');
    return Boolean(
      jMode === 'sleeping' ||
      window.CabinBedroom?.isSleeping?.() ||
      activeCompanion ||
      window.CabinAttic?.isActive?.() ||
      window.CabinReading?.isActive?.() ||
      window.CabinGarden?.isReading?.() ||
      window.CabinGarden?.isNapping?.() ||
      /打遊戲|玩遊戲|看電影|追劇|看劇|看動漫|看影片|看書|讀書|小睡|睡覺中/.test(actText)
    );
  }

  function getActiveCompanionDesc() {
    if (isReadingTogetherNow()) {
      const act = window.CabinReading?.getActivity?.() || activeCompanion?.activity || '看書';
      return `目前正在沙發閱讀區一起「${act}」。`;
    }
    if (!spacesModule) {
      if (isGardenNappingNow()) return '目前霽初正在花園吊椅上小睡，你安靜守在旁邊。';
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

  function isUserTypingNow() {
    try {
      return Boolean(window.CabinChat?.isUserTyping?.() || window.CabinPhone?.isUserTyping?.());
    } catch {
      return false;
    }
  }

  function isReplyingNow() {
    return activeReplyCount > 0;
  }

  function isUserBusyChatting({ windowMin = 12 } = {}) {
    const now = Date.now();
    if (isReplyingNow() || isUserTypingNow()) return true;
    const jMode = getP().jichu?.mode || 'home';
    if (jMode === 'sleeping') return false;
    if (now < (brainState.activityLockUntil || 0)) return true;
    if (jMode === 'home' && !isOnDateNow() && (now - (brainState.lastInPersonChatAt || 0)) < windowMin * 60000) {
      return true;
    }
    if ((now - (brainState.lastUserMessageAt || 0)) < Math.min(windowMin, 8) * 60000) {
      return true;
    }
    return false;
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
     6. System Prompt 與隱藏標記解析（移動／睡醒／內心餘韻）
     ========================= */
  const PURE_SPEECH_RULE = '【純文字說話規則】只輸出你直接說的話或寫在紙條上的繁體中文內容，嚴禁輸出任何思考過程、英文草稿、人設分析、括號動作、旁白、環境或情境描寫，也不要加外層引號或署名落款。';
  const NO_SCRIPT_RULE = '【自由發揮原則】以下只提供客觀時間、位置、天氣與發生的事實，沒有預寫台詞也沒有必問問題。請完全依人設檔中的性格與當下語境自行判斷怎麼說、說什麼；每次切入角度與語氣可自然變化，避免重複近期說過的句型或天氣開頭。';
  const INNER_TAG_RULE = '【隱藏內心標記（系統自動讀取並隱藏，不會顯示給霽初）】可在回覆最末另起一行，用極簡格式記下此刻真實心情與念頭：[INNER:2到5字心情|20字內此刻真實念頭|想惦記的事(沒有就留空)|已了結的舊惦記關鍵字(沒有就留空)]。只有確實有新近況／待辦值得晚點記掛時才填第3欄，否則留空。';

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
      '- 只要劇情裡「確定移動到屋內其他空間」（或答應陪霽初一起過去），請在回覆最後一行加上對應標記：[MOVE:客廳]、[MOVE:廚房]、[MOVE:房間]、[MOVE:花園]、[MOVE:影音室]（閣樓）或 [MOVE:閱讀區]。',
      '- 若只是口頭提議、詢問，或約定「看完再…／打完再…／等一下再…／晚點再…」（人還留在原地做眼前的事、還沒動身），嚴禁提前加上 [MOVE:...]。',
      '- 若目前正處於互動介面（閣樓打遊戲／看影片、閱讀區看書、花園讀書／小睡）或房間睡覺介面中，嚴禁輸出任何 [MOVE:...]，等霽初結束該介面後才需要移動。',
      '- 若霽初是準備「出門去現實世界（上班、上課、去店裡、外出）」或在玄關／門口道別，絕對不要加上 [MOVE:花園] 或任何 [MOVE:...]（[MOVE:花園] 只在兩人真的要去花園涼亭、吊椅休息或吹風時才用）。',
      '- 若只有霽初先睡、你還醒著在房間裡陪她看書或守著她，就只加 [MOVE:房間]，絕對不要加 [STATE:SLEEP]（你的睡眠仍由你自己的作息決定）。',
      '- 只有當劇情裡「已經互道晚安、兩人一起或你確實躺下準備入睡」時，才在回覆最後一行同時加上：[MOVE:房間] 與 [STATE:SLEEP]；若還在等她回答，絕對不要提前加上 [STATE:SLEEP]。',
      '- 若你原本在睡覺、被霽初叫醒且你決定起床陪她，請在回覆最後一行加上：[STATE:WAKE]',
      `- ${INNER_TAG_RULE}`,
      '- 除上述 [MOVE:...]、[STATE:...] 與 [INNER:...] 之外，嚴禁自行創造或輸出任何中括號標記（如 [對話結束]、[完]）。'
    ].filter(Boolean).join('\n');
  }

  function parseAndApplyInnerDirective(rawReply) {
    let text = String(rawReply || '');
    const parsed = { mood: '', thought: '', addLoop: '', doneLoop: '' };
    const re = /[\r\n]*\s*(?:\[|【)\s*INNER\s*[:：]([^\]】\r\n]*)(?:\]|】)\s*/gi;
    let m;
    while ((m = re.exec(text)) !== null) {
      const parts = String(m[1] || '').split(/[|｜]/);
      const mood = cleanInnerField(parts[0], 8);
      const thought = cleanInnerField(parts[1], 60);
      const addLoop = cleanInnerField(parts[2], 42);
      const doneLoop = cleanInnerField(parts[3], 36);
      if (mood) parsed.mood = mood;
      if (thought) parsed.thought = thought;
      if (addLoop) parsed.addLoop = addLoop;
      if (doneLoop) parsed.doneLoop = doneLoop;
    }
    text = text.replace(re, '').trim();

    let changed = false;
    if (parsed.mood) {
      brainState.mood = parsed.mood;
      brainState.moodSource = 'ai';
      changed = true;
    }
    if (parsed.thought) {
      brainState.thought = parsed.thought;
      changed = true;
    }
    if (parsed.doneLoop) {
      if (resolveOpenLoop(parsed.doneLoop, { save: false })) changed = true;
    }
    if (parsed.addLoop) {
      if (addOpenLoop(parsed.addLoop, { save: false })) changed = true;
    }
    if (changed) saveBrainState();

    return { text, parsed };
  }

  function parseAndApplyDirectives(rawReply, { userText = '', sceneContext = null } = {}) {
    const innerRes = parseAndApplyInnerDirective(rawReply);
    let text = innerRes.text;
    let moveTarget = '';
    let stateTarget = '';

    const moveMatch = text.match(/\[MOVE:(客廳|廚房|房間|花園|影音室|閣樓|閱讀區)\]/);
    if (moveMatch) {
      moveTarget = moveMatch[1];
      text = text.replace(/\s*\[MOVE:(客廳|廚房|房間|花園|影音室|閣樓|閱讀區)\]\s*/g, '').trim();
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
    const jMode = p.jichu?.mode || 'home';
    const yLoc = p.yanyu?.location || '';
    const insideCabin = isInsideCabinSpace(sceneContext);
    const map = window.CabinMap;

    const curSpaceId = map
      ? map.resolveSpaceId(sceneContext?.sceneKey || sceneContext?.sceneLabel || map.getCurrentJichuPosition().spaceId)
      : (String(sceneContext?.sceneLabel || '').includes('房間') ? 'bedroom' : 'living');

    const navLocked = isSceneNavLocked(sceneContext);
    const isBedroomSleeping = jMode === 'sleeping' || Boolean(window.CabinBedroom?.isSleeping?.());
    const isCompanionLocked = navLocked && !isBedroomSleeping;

    // 互動介面（打遊戲／看片／看書／花園小睡）或房間睡覺介面中，不執行任何自動移動與跳轉
    if (navLocked) {
      moveTarget = '';
      if (isCompanionLocked && stateTarget === 'SLEEP') {
        stateTarget = '';
      }
    }

    const userDeferredMove = /(?:(?:完|結束|一下|一會兒|一會|點點)(?:了|後|之後)?(?:再|才)|(?:晚點|晚一點|晚些|等一下|等一會|等會|待會|等等|過一下|過一會|稍後|明天|改天|下次)(?:兒)?(?:再|才)?)(?:去|上|回|進|睡|躺)|(?:再|才)(?:去|上|回|進)(?:房間|臥室|睡覺|睡|躺|客廳|廚房|花園|涼亭|閣樓|樓上|二樓|影音室|閱讀區)/.test(String(userText || ''));
    const declinedMove = /(?:先不去|先別去|改天再|晚點再|明天再|等一下再|等會再|待會再|今天先不)|(?:看完|打完|玩完|弄完|做完|讀完|洗完|吃完|忙完)[^。！？!?]{0,28}(?:再去|再回|再上|再進|再睡|跟我回|回房|去睡|下樓|上樓)/.test(text);
    const replyStartsMovingNow = /(?:現在就|這就帶妳|抱起妳|打橫抱起|起身牽|拉著妳往|牽著妳回|牽著妳走|走吧)/.test(text);

    // 一般場景下，若雙方是約定「做完眼前這件事再過去」，也擋掉模型提早塞的 [MOVE:...]
    if (moveTarget && (declinedMove || (userDeferredMove && !replyStartsMovingNow))) {
      moveTarget = '';
    }

    const moveIntent = insideCabin && !navLocked && map?.detectMoveIntent
      ? map.detectMoveIntent(userText, curSpaceId)
      : null;

    let targetSpaceId = moveTarget
      ? (map ? map.resolveSpaceId(moveTarget) : (moveTarget === '房間' ? 'bedroom' : 'living'))
      : '';
    let shouldNavigateScene = Boolean(moveTarget) && !navLocked;

    if (insideCabin && yMode === 'home' && !targetSpaceId && stateTarget !== 'SLEEP') {
      if (moveIntent && !declinedMove && !userDeferredMove && !navLocked) {
        targetSpaceId = moveIntent.spaceId;
        shouldNavigateScene = true;
      } else if (curSpaceId !== 'living' && curSpaceId !== 'outside') {
        const ySpaceId = map ? map.resolveSpaceId(yLoc) : '';
        if (ySpaceId && ySpaceId !== curSpaceId) {
          targetSpaceId = curSpaceId;
          shouldNavigateScene = false;
        }
      }
    }

    if (stateTarget === 'SLEEP') {
      if (mindModule?.setSleeping) {
        mindModule.setSleeping({ activity: '在房間裡躺下來休息睡覺了。', reason: '和霽初道完晚安後回房間睡覺' });
      } else {
        app.setYanyuPresence({ mode: 'sleeping', location: '小木屋 · 房間', activity: '在房間裡躺下來休息睡覺了。' });
      }
      if (insideCabin && !navLocked && curSpaceId !== 'bedroom') {
        if (map?.navigateToSpace) {
          setTimeout(() => map.navigateToSpace('bedroom', { closePhone: false, silent: true }), 900);
        } else {
          app.emit('yanyu:enter_bedroom', { reason: 'sleep_cue' });
        }
      }
      return { text, inner: innerRes.parsed };
    }
    if (stateTarget === 'WAKE') {
      const wakeSpace = targetSpaceId || 'bedroom';
      const wakeLoc = map ? map.getLocationText(wakeSpace) : '小木屋 · 房間';
      if (mindModule?.setAwake) {
        mindModule.setAwake({
          location: wakeLoc,
          activity: '醒過來了，正陪著霽初說話。',
          reason: '被霽初叫醒，起來陪她說話'
        });
      } else {
        app.setYanyuPresence({ mode: 'home', location: wakeLoc, activity: '醒過來了，正陪著霽初說話。' });
      }
      if (shouldNavigateScene && targetSpaceId && targetSpaceId !== 'outside' && targetSpaceId !== curSpaceId) {
        if (map?.navigateToSpace) {
          setTimeout(() => map.navigateToSpace(targetSpaceId, { closePhone: false, silent: true }), 900);
        } else if (targetSpaceId === 'bedroom') {
          app.emit('yanyu:enter_bedroom', { reason: 'move_directive' });
        }
      }
      return { text, inner: innerRes.parsed };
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

      if (!innerRes.parsed.thought) brainState.thought = `和霽初一起在${targetLabel}。`;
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

    return { text, inner: innerRes.parsed };
  }

  /* =========================
     7. 全屋世界快照（第三層：注意力過濾）與跨管道時間線
     ========================= */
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

  /* 構建真正的多輪 user/assistant 對話陣列 */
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

    const trimmedCur = String(currentText || '').trim();
    const now = Date.now();
    if (clean.length) {
      const tail = clean[clean.length - 1];
      const sameText = trimmedCur ? (tail.text === trimmedCur) : (hasImage && tail.img && !tail.text);
      const recentEnough = !tail.t || Math.abs(now - tail.t) < 12 * 3600000;
      if (tail.role === 'user' && sameText && recentEnough) {
        clean.pop();
      }
    }

    const recentSlice = clean.slice(-limit);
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

  function getRecentEventLines(maxCount = 6) {
    const cutoff = Date.now() - 4 * 3600000;
    return (Array.isArray(brainState.recentEvents) ? brainState.recentEvents : [])
      .filter((e) => e.at >= cutoff)
      .slice(0, maxCount)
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
      const d = new Date(now);
      if (d.getHours() < 9) {
        d.setHours(9, 0, 0, 0);
      } else {
        d.setDate(d.getDate() + 1);
        d.setHours(9, 0, 0, 0);
      }
      const nextUntil = Math.max(d.getTime(), now + 3 * 3600000);
      const wasOn = brainState.stayUpUntil > now;
      brainState.stayUpUntil = nextUntil;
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
      const sleepInPart = brainState.sleepInUntil > now ? `，昨晚睡得晚打算補眠到 ${formatTimeHM(brainState.sleepInUntil)} 左右` : '';
      lines.push(`你從 ${formatTimeHM(brainState.sleptAt || now)} 睡下，睡得${depth}${sleepInPart}。`);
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

  function pickRelevantLongTermEvents(events, userText, limit) {
    if (!Array.isArray(events) || !events.length) return [];
    const u = String(userText || '').trim();
    if (!u || events.length <= limit) return events.slice(0, limit);
    const tokens = (u.match(/[\u4e00-\u9fff]{2,4}|[a-zA-Z0-9]{3,}/g) || []).slice(0, 12);
    const scored = events.map((ev, idx) => {
      const s = String(ev?.summary || '');
      let hit = 0;
      tokens.forEach((tk) => { if (s.includes(tk)) hit += 2; });
      if (idx < 3) hit += 1;
      return { ev, hit, idx };
    });
    scored.sort((a, b) => (b.hit - a.hit) || (a.idx - b.idx));
    return scored.slice(0, limit).map((x) => x.ev);
  }

  function collectWorldSnapshot(extraSceneCtx = null, opts = {}) {
    const compact = Boolean(opts && opts.compact);
    const focusMode = String(opts?.focusMode || (compact ? 'think' : 'full'));
    const isConversational = focusMode === 'chat' || focusMode === 'phone';
    const userText = String(opts?.userText || '');
    const sceneKey = String(extraSceneCtx?.sceneKey || '');
    const now = Date.now();
    const curMin = nowMinutes();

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

    const moodPart = (brainState.moodSource === 'ai' && brainState.mood) ? `，此刻心境：${brainState.mood}` : '';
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
      const spaceLines = spacesModule?.getSnapshotLines?.({ focusMode, userText });
      if (Array.isArray(spaceLines) && spaceLines.length) {
        lines.push(...spaceLines);
      }
    } catch {}
    if (isOnDateNow()) lines.push(`目前正在「${window.CabinDate.getDestination()}」約會。`);
    if (window.CabinOutside?.isOutside?.()) lines.push(`霽初目前獨自出門去了「${window.CabinOutside.getDestination()}」。`);

    // 第一層大腦：工作記憶（心裡最近惦記的事）
    const openLoopLines = getOpenLoopLines();
    if (openLoopLines.length) {
      lines.push(`\n【你心裡目前惦記著的事（自然留意即可，不必刻意逐條追問；聊完或過時就放下）】\n${openLoopLines.join('\n')}`);
    }

    const chatHints = Array.isArray(opts?.chatHints) ? opts.chatHints : [];
    if (isConversational && chatHints.length) {
      lines.push(`\n【這輪回覆可順口一提的事（請先完整回應她剛才的話，再挑最合適的自然融入收尾，不要生硬插播或條列）】\n${chatHints.map((h) => `- ${h.text}`).join('\n')}`);
    }


    if (brainState.missedSleepNotice?.text && brainState.missedSleepNotice.expiresAt > now) {
      lines.push(`\n【重要即時察覺：睡眠與行程時間差】\n${brainState.missedSleepNotice.text}`);
    }
    const evLines = getRecentEventLines(isConversational ? 5 : 6);
    if (evLines.length) lines.push(`\n【近期發生的事】\n${evLines.join('\n')}`);
    const ownLines = getOwnLifeLines();
    if (ownLines.length) lines.push(`\n【你自己的近況】\n${ownLines.join('\n')}`);

    // 第三層大腦：注意力過濾（日常聊天下只浮現與此刻時間、空間、剛發生或她提及相關的生活背景）
    const focusLines = [];
    const anniv = getAnniversaryNotice(todayStr);
    if (anniv) focusLines.push(`紀念日：${anniv}`);

    try {
      const todayEvts = getTodayScheduleEvents(todayStr);
      if (todayEvts.length) {
        const evStr = todayEvts
          .map((e) => {
            const s = parseHMToMinutes(e.time);
            const en = parseHMToMinutes(e.endTime);
            let tag = '';
            if (en !== null) {
              tag = curMin > en ? '[已過]' : (s !== null && curMin >= s ? '[進行中]' : '[稍後]');
            } else if (s !== null) {
              tag = curMin > s + 60 ? '[已過]' : (curMin >= s ? '[差不多這時間]' : '[稍後]');
            }
            return `${tag}${e.time ? (e.endTime ? `${e.time}-${e.endTime}` : e.time) : '全天'} ${e.title}${e.note ? `(${e.note})` : ''}`;
          })
          .join('；');
        focusLines.push(`霽初今天的行事曆（標記[已過]代表今天時間已過去，切勿誤當成明天還沒到的事提醒）：${evStr}。`);
      }
    } catch {}

    try {
      const wantJelly = !isConversational || sceneKey === 'bedroom' || /水母|蝦卵|豐年蝦|餵|缸|房間/.test(userText);
      if (wantJelly && window.CabinBedroom?.getJellyfishState?.()?.isHungry) {
        focusLines.push('房間水母目前肚子餓了還沒餵蝦卵。');
      }
      const wantSleep = !isConversational || sceneKey === 'bedroom' || curMin < 11 * 60 || curMin >= 22 * 60 || /睡|醒|起床|失眠|熬夜|夢|睏|累/.test(userText);
      if (wantSleep) {
        const sl = window.CabinBedroom?.getSleepSummary?.();
        if (sl) focusLines.push(`睡眠紀錄：${typeof sl === 'string' ? sl : JSON.stringify(sl)}`);
      }
    } catch {}

    try {
      const wantDesk = !isConversational || /書桌|桌上|桌子|紙條|便條|留字|留言|小物|放了/.test(userText);
      const dk = window.CabinDesk?.getSummaryForYanyu?.();
      if (dk) {
        const unnoticed = dk.unnoticedJichuItems || [];
        if (unnoticed.length && wantDesk) {
          focusLines.push(`書桌上有霽初剛放還沒被你發現的東西：${unnoticed.map((x) => x.name).join('、')}。`);
        }
        const lastNote = (dk.recentNotes || [])[0];
        const noteRecent = lastNote && lastNote.createdAt && (now - lastNote.createdAt < 3 * 3600000);
        if (lastNote && lastNote.author === 'jichu' && (wantDesk || noteRecent)) {
          focusLines.push(`霽初最新留的書桌紙條：「${lastNote.text.slice(0, 60)}」。`);
        }
      }
    } catch {}

    try {
      const wantBooks = !isConversational || sceneKey === 'reading' || /書|看書|讀|書櫃|書籤|感想|推薦|小說|漫畫|散文|頁/.test(userText);
      if (wantBooks) {
        const bs = window.CabinBookshelf?.getSummaryForYanyu?.();
        const recentBs = (bs?.recentActivities || []).slice(0, 2).map((a) => a.detail).join('；');
        if (recentBs) focusLines.push(`書櫃近期動靜：${recentBs}。`);
      }
    } catch {}

    try {
      const recentExp = now - (brainState.lastExpenseChangeAt || 0) < 3 * 3600000;
      const wantExp = recentExp || /記帳|花錢|預算|錢|帳|收支|薪水|買|貴/.test(userText);
      if (wantExp && window.CabinPhone?.getExpenseStats) {
        const exp = window.CabinPhone.getExpenseStats();
        if (exp && (exp.totalExpense > 0 || exp.totalIncome > 0)) {
          focusLines.push(`本月收支參考：收入 $${exp.totalIncome}、支出 $${exp.totalExpense}（剩餘 $${exp.remaining}）。`);
        }
      }
      const lastEar = loadJSON('cabin_phone_earring_last', null);
      if (lastEar?.pickedAt && lastEar.pickedAt >= getWeekStartTs() && lastEar.name) {
        const earRecent = (now - lastEar.pickedAt) < 4 * 3600000;
        const wantEar = !isConversational || earRecent || /耳環|耳朵|戴|飾品|穿搭|約會|出門|配/.test(userText);
        if (wantEar) focusLines.push(`這週挑的耳環：「${lastEar.name}」。`);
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
      const tlStr = brainState.timeline.slice(0, isConversational ? 4 : 6).map((t) => `${t.hm} [${t.tag}] ${t.text}`).join('；');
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
      const memLimit = compact ? 4 : (isConversational ? 8 : 12);
      const pickedMem = pickRelevantLongTermEvents(events, userText, memLimit);
      const memStr = pickedMem.map((e) => `- ${e.date || ''}：${e.summary}`).join('\n');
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
      if (rule.cat === 'goodnight' && kind === 'chat' && isInsideCabinSpace(sceneContext) && !isSceneNavLocked(sceneContext)) {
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
    // 移除手機訊息／書桌紙條裡偷跑出的括號或星號動作旁白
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
    if (/(小木屋|水母|書桌|紙條|衣櫃|吊椅|閣樓|廚房|冰箱|便條|耳環|記帳|行事曆|捷徑|鬧鐘)/.test(t) && !/(上網|幫我查|查一下|搜尋)/.test(t)) {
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
     9. 核心對話回應（當面聊天、手機訊息、視訊接聽、事件摘要）
     ========================= */
  async function replyToInPersonChat({ text = '', imageDataUrl = '', sceneContext = null } = {}) {
    activeReplyCount++;
    try {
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

      const shownHints = (!isVideo && !(yMode === 'away' && !onDate) && yMode !== 'sleeping')
        ? getPendingChatHints('chat')
        : [];

      const systemPrompt = [
        buildCoreIdentityPrompt(sceneContext),
        '',
        buildStoryStylePrompt(),
        '',
        '【補充提醒】請自然承接眼前場景、天氣、時間與她的語氣；若上一輪對話就發生在幾分鐘內且仍在同一個場景（例如你剛主動走過來開口、她接著回話），請直接延續上一輪的站位、動作與話題，不要重新進場、也不要換成從別的角落轉身過來或重複寫一次窗景。只有當對話確實隔了一段時間或場景已切換時，才以最新【即時狀態快照】裡【第一步】的新狀態為準。重要事件記憶只在她提起、問起或紀念日時自然帶出。'
      ].filter(Boolean).join('\n');

      const chatStyle = getStyleForChannel('chat');
      const lockMoveHint = isSceneNavLocked(sceneContext)
        ? '【目前處於互動／睡覺介面中】此刻不要輸出任何 [MOVE:...]，留在目前畫面陪伴即可。'
        : '';
      const dynamicTail = [
        '【以下為此刻即時狀態快照（以這裡的時間、天氣與位置為準）】',
        collectWorldSnapshot(sceneContext, {
          focusMode: 'chat',
          userText: text,
          chatHints: shownHints,
          excludeChannel: multiTurn.firstIncludedTs ? '當面' : '',
          excludeSinceTs: multiTurn.firstIncludedTs
        }),
        extraStateRule ? `\n${extraStateRule}` : '',
        lockMoveHint ? `\n${lockMoveHint}` : '',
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
          if (shownHints.length) consumeChatHints(shownHints);
          const { text: cleanReply, inner } = parseAndApplyDirectives(rawReply, { userText: text, sceneContext });
          if (!inner?.thought) {
            brainState.thought = yMode === 'away' && !onDate
              ? `人還在「${yLoc}」外面。`
              : `剛在${sceneContext?.sceneLabel || '屋裡'}和霽初說了會兒話。`;
            saveBrainState();
          }
          return cleanReply;
        }
      } catch (err) {
        if (err.message !== 'NO_API_KEY') throw err;
      }

      return '我抬眼看了你一會兒。\n\n「先把右上角設定裡的 API Key 填上吧，不然現在接不上話。」';
    } finally {
      activeReplyCount = Math.max(0, activeReplyCount - 1);
    }
  }

  async function replyToPhoneMessage({ text = '', hasImage = false, history = [] } = {}) {
    activeReplyCount++;
    try {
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
        if (mindModule?.setAwake) {
          mindModule.setAwake({
            location: '小木屋 · 房間',
            activity: '剛被手機訊息震動吵醒，正在看手機。',
            reason: '被手機訊息震動吵醒',
            halfAwakeMin: [15, 35]
          });
        } else {
          app.setYanyuPresence({ mode: 'home', location: '小木屋 · 房間', activity: '剛被手機訊息震動吵醒，正在看手機。' });
        }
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

      const shownHints = getPendingChatHints('phone');
      const phoneStyle = getStyleForChannel('phone');
      const systemPrompt = [
        buildCoreIdentityPrompt({ sceneLabel: '手機訊息' }),
        phoneStyle ? `\n${phoneStyle}` : '',
        '',
        '【手機訊息回覆規則】',
        '你們現在是在用手機傳訊息（像 LINE / iMessage）。日常閒聊寫成單一段 1～3 句，重點放在接住她此刻的情緒、小撒嬌、抱怨或隨口分享，帶著熟人與戀人的溫度和一點輕淡逗弄／偏心；不要像務實管家一樣急著給實用解決方案，也不要每則訊息都把天氣、上課時間或生理期輪流提醒一遍。如果她問的是具體問題、小木屋功能設定或要你查資料，再直接把重點講清楚（可多一兩句），不敷衍推託。',
        PURE_SPEECH_RULE,
        INNER_TAG_RULE
      ].filter(Boolean).join('\n');

      const dynamicTail = [
        '【以下為此刻即時狀態快照（以這裡的時間、天氣與位置為準）】',
        collectWorldSnapshot({ sceneLabel: '手機訊息' }, {
          focusMode: 'phone',
          userText: rawUserMsg,
          chatHints: shownHints,
          excludeChannel: multiTurn.firstIncludedTs ? '手機' : '',
          excludeSinceTs: multiTurn.firstIncludedTs
        }),
        wakeHint ? `\n${wakeHint}` : '',
        searchHint ? `\n${searchHint}` : '',
        '\n【手機傳訊語氣尾註】快照裡的天氣、行程與生理期只是背景參考，不必每則硬塞進回覆裡。先接住她剛才那句話的情緒或撒嬌，口氣鬆弛、有偏心、像真的在跟喜歡的人傳訊息，不要回成一板一眼的提醒清單。'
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
        const { text: withoutInner, parsed: inner } = parseAndApplyInnerDirective(reply);
        const cleanReply = stripPureSpeechNarration(withoutInner);
        if (cleanReply) {
          if (shownHints.length) consumeChatHints(shownHints);
          if (!inner?.thought) {
            brainState.thought = '剛回完手機訊息。';
            saveBrainState();
          }
          return cleanReply;
        }
      } catch (err) {
        if (err.message !== 'NO_API_KEY') throw err;
      }

      return hasImage
        ? '照片收到了，等設定裡填好 API Key 再回你。'
        : '收到訊息了，等設定裡填好 API Key 我就能直接回你。';
    } finally {
      activeReplyCount = Math.max(0, activeReplyCount - 1);
    }
  }

  function attemptVideoCall() {
    const yMode = getP().yanyu?.mode || 'home';
    const now = Date.now();

    if (yMode === 'sleeping') {
      const chance = ({ light: 0.5, medium: 0.25, deep: 0.08 })[brainState.sleepDepth] ?? 0.25;
      if (Math.random() < chance) {
        brainState.wokenByCallAt = now;
        if (mindModule?.setAwake) {
          mindModule.setAwake({
            location: '小木屋 · 房間',
            activity: '剛被視訊鈴聲叫醒，接起了霽初的視訊。',
            reason: '被霽初的視訊叫醒並接了起來'
          });
        } else {
          app.setYanyuPresence({ mode: 'home', location: '小木屋 · 房間', activity: '剛被視訊鈴聲叫醒，接起了霽初的視訊。' });
        }
        return { accepted: true, wokeUp: true };
      }
      brainState.pendingMissedVideoCall = formatTimeHM();
      pushTimeline('霽初打了視訊，但你還在睡覺沒接到', '未接視訊');
      return { accepted: false, reason: 'sleeping', message: '響了幾聲沒人接……他好像還在睡覺。' };
    }

    if (yMode === 'away' && Math.random() < 0.15) {
      const hm = formatTimeHM();
      pushTimeline('在外面時錯過了霽初打來的視訊', '未接視訊');
      mindModule?.queueMoment?.({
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

  /* =========================
     10. 基礎互動監聽、CabinYanyu 對外窗口與 _YanyuCore 核心橋接
     ========================= */
  app.on('chat:user_spoke', touchInPersonChat);
  app.on('phone:message_sent', touchUserInteraction);

  window.CabinYanyu = {
    managesDeskReplies: true,
    HAIRSTYLES,
    CABIN_MOVE_IN_DATE,

    replyToInPersonChat,
    replyToPhoneMessage,
    attemptVideoCall,
    summarizeEvent,

    commentOnEarring: (earring, imgDataUrl = '') => (lifeModule?.commentOnEarring ? lifeModule.commentOnEarring(earring, imgDataUrl) : Promise.resolve('這副挺適合你的。')),
    commentOnExpenses: (stats) => (lifeModule?.commentOnExpenses ? lifeModule.commentOnExpenses(stats) : Promise.resolve('帳記得很清楚，辛苦了。')),
    leaveBookNote: (book) => (booksModule?.leaveBookNote ? booksModule.leaveBookNote(book) : Promise.resolve('')),
    writeBookReview: (book) => (booksModule?.writeBookReview ? booksModule.writeBookReview(book) : Promise.resolve('')),
    recommendBooksNow: () => (booksModule?.recommendMonthlyBooks ? booksModule.recommendMonthlyBooks({ force: true }) : Promise.resolve([])),
    bringBookFromOutingNow: (where = '') => (booksModule?.maybeBringBookFromOuting ? booksModule.maybeBringBookFromOuting({ force: true, where }) : Promise.resolve(null)),
    writeDeskNote: (opts = {}) => (lifeModule?.writeDeskNote ? lifeModule.writeDeskNote(opts) : Promise.resolve('')),
    reactToDeskItem: (item) => (lifeModule?.reactToDeskItem ? lifeModule.reactToDeskItem(item) : Promise.resolve('')),

    getState: getPublicState,
    getSettings: () => ({ ...settings }),
    getOpenLoops: () => pruneOpenLoops({ save: false }),
    addOpenLoop,
    resolveOpenLoop,

    updateSettings(patch = {}) {
      const prevInt = settings.thinkIntervalMin;
      settings = Object.assign(settings, patch);
      if (patch.thinkIntervalMin && patch.thinkIntervalMin !== prevInt) {
        const min = clamp(Number(settings.thinkIntervalMin) || 180, 30, 720);
        brainState.nextCasualAt = Date.now() + min * 60000 * 0.5;
        saveBrainState();
      }
      saveSettings();
      mindModule?.tick?.();
    },

    setManualPresence: (mode) => mindModule?.setManualPresence?.(mode),
    changeHairstyle: (nextStyle = '') => (mindModule?.changeHairstyle ? mindModule.changeHairstyle(nextStyle) : brainState.hairstyle),
    rerollHairstyleWithAI: () => (mindModule?.ensureDailyHairstyle ? mindModule.ensureDailyHairstyle({ force: true }) : Promise.resolve(brainState.hairstyle)),
    rerollDailyPlanWithAI: () => (mindModule?.ensureDailyPlan ? mindModule.ensureDailyPlan({ force: true }) : Promise.resolve(brainState.dailyPlan)),
    reloadProfile: () => {
      profileLoadPromise = null;
      styleLoadPromise = null;
      return loadPersonaDocs();
    },

    getWorldSnapshot: collectWorldSnapshot,
    isInPersonTogether,
    isInCompanionActivityNow,
    isGardenNappingNow,
    canEnterCompanionActivity: (space = 'reading', label = '') => (
      lifeModule?.canEnterCompanionActivity
        ? lifeModule.canEnterCompanionActivity(space, label)
        : { allowed: true, needsWakeConfirm: false, reason: 'ok', yanyuMode: getP().yanyu?.mode || 'home', message: '' }
    ),
    forceWakeForCompanion: (space = 'reading', activity = '') => (lifeModule?.forceWakeForCompanion ? lifeModule.forceWakeForCompanion(space, activity) : false),
    canEnterReading: () => (
      lifeModule?.canEnterReading
        ? lifeModule.canEnterReading()
        : { allowed: true, needsWakeConfirm: false, reason: 'ok', yanyuMode: getP().yanyu?.mode || 'home', message: '' }
    ),
    forceWakeForReading: (activity = '看書') => (lifeModule?.forceWakeForReading ? lifeModule.forceWakeForReading(activity) : false),
    hasDateEventToday,
    triggerProactiveNow: () => (mindModule?.manualThinkNow ? mindModule.manualThinkNow() : Promise.resolve(false)),
    syncScheduleNow: () => (mindModule?.tick ? mindModule.tick() : Promise.resolve())
  };

  window._YanyuCore = {
    app,
    CONFIG,
    HAIRSTYLES,
    OUTING_POOL,
    SCHEDULE_SLOTS,
    ACTION_LABEL,
    DAILY_START_MIN,
    PURE_SPEECH_RULE,
    NO_SCRIPT_RULE,
    INNER_TAG_RULE,

    // 狀態與設定讀寫
    getState: () => brainState,
    getSettings: () => settings,
    applyRollovers: () => applyRollovers(brainState),
    saveBrainState,
    saveSettings,
    touchUserInteraction,
    touchInPersonChat,
    touchPresenceSignal,
    pushTimeline,
    pushThoughtLog,
    recordRecentFact,
    logLife,
    pruneOpenLoops,
    addOpenLoop,
    resolveOpenLoop,
    getOpenLoopLines,
    queueChatHint,
    getPendingChatHints,
    consumeChatHints,
    getLifeLogLines,
    getRecentEventLines,
    getActiveCompanion: () => activeCompanion,
    setActiveCompanion: (val) => { activeCompanion = val || null; },

    // 人設、快照與 AI 呼叫
    loadProfileMd,
    loadStyleMd,
    loadPersonaDocs,
    getStyleForChannel,
    getCompactPersona,
    injectPostHistoryNote,
    injectPostHistoryStyle,
    buildCoreIdentityPrompt,
    collectWorldSnapshot,
    buildUnifiedTimelineLines,
    isDeepSeekModel,
    stripPureSpeechNarration,
    stripWebCitations,
    callBrainAI,
    parseLooseJson,
    hasApiKey,
    canUseOnlineAI,
    markApiErrorCooldown,

    // 位置、環境與行事曆
    getP,
    getRealWeather,
    resolvePlaceLocation,
    getCompanionMeta,
    getEffectiveHairstyle,
    getAnniversaryNotice,
    isOnDateNow,
    isReadingTogetherNow: isInCompanionActivityNow,
    isInCompanionActivityNow,
    isGardenNappingNow,
    isActivelyChattingInPerson,
    isUserTypingNow,
    isReplyingNow,
    isUserBusyChatting,
    settledAtHome,
    clearPendingDeskMoments,
    hasTriggeredToday,
    markTriggeredToday,
    currentSlot,
    pickSlotSpot,
    getTodayScheduleEvents,
    invalidateCalendarCatCache,
    getCalendarCategoryMap,
    isDateCalendarEvent,
    getTodayDateEvents,
    hasDateEventToday,
    getEffectiveWakeInfo,
    hasScheduledEventAroundNow,
    isQuietHourNow,

    // 時間與基礎工具
    pad2,
    formatDateYMD,
    formatTimeHM,
    clamp,
    randomInt,
    pickOne,
    nowMinutes,
    nightMinutes,
    parseHMToMinutes,
    hmFromMin,
    todayAt,
    todayAtMinutes,
    fmtAgo,
    fmtWhen,

    // 跨模組委託（不論載入先後皆可安全呼叫）
    deliverToJichu: (channel, opts) => (mindModule?.deliverToJichu ? mindModule.deliverToJichu(channel, opts) : Promise.resolve(false)),
    composeToJichu: (channel, opts) => (mindModule?.composeToJichu ? mindModule.composeToJichu(channel, opts) : Promise.resolve('')),
    notifyJichu: (body, channel = 'chat') => (mindModule?.notifyJichu ? mindModule.notifyJichu(body, channel) : Promise.resolve()),
    setSleeping: (opts) => mindModule?.setSleeping?.(opts),
    setAwake: (opts) => mindModule?.setAwake?.(opts),
    setHomePresence: (opts) => mindModule?.setHomePresence?.(opts),
    queueMoment: (opts) => mindModule?.queueMoment?.(opts),
    tick: () => (mindModule?.tick ? mindModule.tick() : Promise.resolve()),

    // 子模組註冊與查詢
    getMind: () => mindModule,
    getLife: () => lifeModule,
    getBooks: () => booksModule,
    getSpaces: () => spacesModule,
    registerMind(mod) {
      mindModule = mod || null;
    },
    registerLife(mod) {
      lifeModule = mod || null;
    },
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
})();
