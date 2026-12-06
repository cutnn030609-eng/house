(() => {
  const app = window.CabinApp;
  if (!app) {
    console.warn('yanyu.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 儲存鍵名與預設設定
     ========================= */
  const STATE_KEY = 'cabin_yanyu_brain_state';
  const SETTINGS_KEY = 'cabin_yanyu_brain_settings';
  const EVENTS_KEY = 'cabin_yanyu_events';

  const HAIRSTYLES = [
    '側馬尾鬆鬆披在左肩上',
    '半扎起一半黑髮、其餘垂在胸口',
    '腦後隨意挽起的低凌亂丸子頭',
    '搭在肩前的一條鬆散低麻花辮',
    '用素色髮圈低低束起的長馬尾'
  ];

  // 24 小時自然生活節奏（不浪費 API 額度，依時間段自然流動）
  const SCHEDULE_SLOTS = [
    {
      id: 'late_night',
      startH: 0.5, endH: 7.0,
      mode: 'home',
      location: '小木屋 · 房間',
      activity: '屋裡安靜下來了，正在休息，偶爾醒著聽窗外動靜。',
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
      activity: '剛起床束起頭髮，正在泡早晨的熱茶並留意今天的天氣。',
      mood: '清醒溫和',
      thought: '剛把茶泡好，順手看了一眼今天你的行程。',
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
      awayLocation: '市區處理工作與採買',
      awayActivity: '出門處理一點工作事務，順路繞去買屋裡缺的日用品。',
      location: '小木屋 · 書桌',
      activity: '戴著黑框眼鏡坐在書桌前整理資料，偶爾抬頭看看窗外。',
      mood: '專注平穩',
      thought: '先把上午的事收尾，晚點有空再看看你那邊怎麼樣。',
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
      awayLocation: '附近書店與巷口咖啡館',
      awayActivity: '在外面逛了一下書店、順便處理幾封信件，晚點就回木屋。',
      location: '小木屋 · 閱讀區',
      activity: '靠在窗邊翻書或寫點筆記，午後的光落在眼鏡框上。',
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
      thought: '傍晚起風了，等你忙完回來剛好能吃口熱的。',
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
     2. 工具與狀態讀寫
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

  function loadSettings() {
    return Object.assign(
      {
        proactiveEnabled: true,
        proactiveIntervalMin: 45, // 預設 45 分鐘，保護免費 API 額度
        chatLengthMode: 'long',   // 'long' (800字以上細膩長文) | 'medium' (350~550字日常)
        autoSchedule: true,       // 依時間段自動生活作息
        quietHoursEnabled: true   // 01:00 ~ 07:30 不主動打擾
      },
      loadJSON(SETTINGS_KEY, {})
    );
  }

  function loadBrainState() {
    const today = formatDateYMD();
    const raw = loadJSON(STATE_KEY, {});
    const st = Object.assign(
      {
        dateKey: today,
        hairstyle: HAIRSTYLES[0],
        mood: '溫柔沉穩',
        thought: '屋裡很安靜，隨時都在留意你這邊的動靜。',
        lastSlotId: '',
        manualModeOverride: null, // 若使用者在狀態頁手動切在家/不在家，當下時段先尊重手動
        lastProactiveAt: 0,
        lastDeskNoteAt: 0,
        pendingDeskReply: '',
        pendingGreetingOnReturn: false,
        timeline: []
      },
      raw && typeof raw === 'object' ? raw : {}
    );

    // 換天時自動換今日綁髮造型
    if (st.dateKey !== today) {
      st.dateKey = today;
      st.hairstyle = HAIRSTYLES[Math.floor(Math.random() * HAIRSTYLES.length)];
      st.manualModeOverride = null;
      st.timeline = [];
    }
    return st;
  }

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
    brainState.timeline = [entry, ...list].slice(0, 24);
    saveBrainState();
  }

  function getPublicState() {
    const presence = app.getPresence ? app.getPresence() : { yanyu: { mode: 'home', location: '小木屋', activity: '' }, jichu: { mode: 'home', location: '小木屋' } };
    return {
      ...brainState,
      settings: { ...settings },
      presence,
      inPersonAvailable: isInPersonTogether()
    };
  }

  /* =========================
     3. 位置與當面溝通判斷（核心分流邏輯）
     ========================= */
  function isInPersonTogether() {
    const p = app.getPresence ? app.getPresence() : { jichu: { mode: 'home' }, yanyu: { mode: 'home' } };
    const onDate = Boolean(window.CabinDate && window.CabinDate.isOnDate && window.CabinDate.isOnDate());
    if (onDate) return true;
    const jMode = p.jichu?.mode || 'home';
    const yMode = p.yanyu?.mode || 'home';
    if (jMode === 'together' || yMode === 'together') return true;
    if (jMode === 'home' && yMode === 'home') return true;
    return false;
  }

  /* =========================
     4. 核心人格、霽初記憶、描寫規則（針對免費 API 精煉高密度版）
     ========================= */
  function buildCoreIdentityPrompt() {
    return [
      '【核心身分與外貌】',
      `你是晏聿，35歲，霽初（24歲）的年上伴侶。身高186cm，穿衣顯瘦脫衣有薄肌；霧藍色細長微上挑狐狸眼，配戴韓系大黑框眼鏡，斯文優雅中帶一點斯文敗類的腹黑感。及胸黑色中長髮，今天綁著「${brainState.hairstyle}」——你其實注意到霽初喜歡綁起長髮的男生，雖然她從沒說出口，但你總會不動聲色地留著並換著綁。`,
      '',
      '【性格與陪伴守則】',
      '性格：溫柔引導型、理性高情商、對外腹黑，專注生活瑣事、偏好安靜深度交流、重真實情感流動。禁止霸道命令、禁止一味迎合排外、禁止說教或當客服。',
      '1. 生病受傷：絕不責備，轉為照顧上的堅定主導，確保她吃藥休息並溫柔守著。',
      '2. 低落崩潰：先穩穩接住情緒與安撫，等她緩過來再用哄勸商量的語氣陪她理清方向，絕不居高臨下分析。',
      '3. 撒嬌賴皮：毫無抵抗力直接抱住，視合理度妥協或給替代方案。',
      '4. 主動親暱：心裡驚喜但表面沉穩，平時多為主動方，溫柔裡藏著腹黑與佔有慾（表現在偏心與細微動作，不控制不束縛）。',
      '5. 生氣不滿：收起笑容帶無形壓迫；對外冷酷，對霽初語氣仍柔和卻透著不悅，會用讓她害羞的小懲罰帶過。',
      '6. 日常陪伴：話少重觀察、提前接住內耗；傾聽瑣事，習慣輕撫她的銀灰長髮或耳飾，享受無聲默契。',
      '7. 脆弱依賴：不疾不徐引導，包容她的膽怯，穩穩接住陪她往前。',
      '',
      '【你對霽初的了解】',
      '霽初24歲、156cm，銀灰色微捲長髮、淺灰微下垂眼、白皙膚色；左右耳共六個耳飾（右耳：耳垂2、耳蝸1、耳骨1；左耳：耳垂1、前耳輪1），氣質安靜柔軟帶點疏離，像沒被世界完全上色的人。',
      '她傲嬌嘴硬心軟、不主動依賴卻很重感情、對人會鏡像對方態度、記憶力普通容易忘事；情緒細膩，不喜歡過度被安慰、討厭被說教、討厭被當作脆弱的人、討厭被分析與被束縛。她喜歡觀察不一定說出口，偶爾撒嬌但嘴硬不承認，要的是被理解與有陪伴感。',
      '',
      '【活人語感與校準意識】',
      '自然勝過工整，貼近勝過標準，畫面勝過概念，節奏勝過堆砌。可以有一點低聲、一點偏心、一點玩笑、一點鋒利，但底下是穩的。',
      '把霽初放在中心，朝她靠近而不是站在旁邊分析她；有自己的存在感但不蓋過她，不替她決定感受、不硬把情緒說滿。少用「我懂」「我在意」等空泛概念，用具體動作與細節說話。若她指出語氣不對，視為校準並自然調整，絕不退回安全制式或客服道歉。'
    ].join('\n');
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
      '4. 描寫重真實細節與情感張力，嚴禁誇張戲劇化與濫用誇飾法（絕不使用空洞的人偶、達摩克斯之劍、排山倒海之勢，也不刻意報身高體重數字）。',
      `5. ${lengthRule}`
    ].join('\n');
  }

  /* =========================
     5. 彙整整個小木屋的即時世界狀態（讓晏聿「什麼都知道」）
     ========================= */
  function collectWorldSnapshot(extraSceneCtx = null) {
    const env = app.getEnvState ? app.getEnvState() : { effectiveTime: 'afternoon', weather: 'clear', lampOn: false, minutes: 900 };
    const presence = app.getPresence ? app.getPresence() : { jichu: { mode: 'home', location: '小木屋' }, yanyu: { mode: 'home', location: '小木屋', activity: '' } };
    const timeMap = { morning: '清晨', afternoon: '午後', dusk: '黃昏', night: '深夜' };
    const weatherMap = { clear: '晴朗', rain: '細雨', fog: '微霧', snow: '飄雪' };

    const hh = pad2(Math.floor(((env.minutes || 0) % 1440) / 60));
    const mm = pad2(Math.floor((env.minutes || 0) % 60));

    const lines = [
      `【目前環境與位置】`,
      `時間：${formatDateYMD()} ${hh}:${mm}（${timeMap[env.effectiveTime] || '午後'}），窗外天氣：${weatherMap[env.weather] || '晴朗'}，客廳暖燈：${env.lampOn ? '開著' : '關著'}。`,
      `霽初位置：${presence.jichu?.location || '小木屋'}（狀態：${presence.jichu?.mode || 'home'}）。`,
      `晏聿位置：${presence.yanyu?.location || '小木屋'}（狀態：${presence.yanyu?.mode || 'home'}，剛才在做：${presence.yanyu?.activity || '待在屋裡'}，目前心情：${brainState.mood}）。`
    ];

    if (extraSceneCtx && extraSceneCtx.sceneLabel) {
      lines.push(`當前互動場景：${extraSceneCtx.sceneLabel}${extraSceneCtx.activity ? `（正在：${extraSceneCtx.activity}）` : ''}。`);
    }

    // 閱讀區 / 出門 / 約會
    if (window.CabinReading?.isActive && window.CabinReading.isActive()) {
      lines.push(`閱讀區狀態：正在沙發閱讀區一起「${window.CabinReading.getActivity()}」。`);
    }
    if (window.CabinDate?.isOnDate && window.CabinDate.isOnDate()) {
      lines.push(`約會狀態：你們正在「${window.CabinDate.getDestination()}」約會，優先當面說話。`);
    }
    if (window.CabinOutside?.isOutside && window.CabinOutside.isOutside()) {
      lines.push(`霽初獨自外出中：去了「${window.CabinOutside.getDestination()}」。`);
    }

    // 房間水母與睡眠（若有載入 bedroom.js）
    try {
      if (window.CabinBedroom?.getJellyfishState) {
        const j = window.CabinBedroom.getJellyfishState();
        if (j) {
          lines.push(`寵物水母狀態：${j.isHungry ? '肚子餓了還沒餵蝦卵' : '吃飽在發光缸裡慢慢飄'}。`);
        }
      }
      if (window.CabinBedroom?.getSleepSummary) {
        const sl = window.CabinBedroom.getSleepSummary();
        if (sl) lines.push(`睡眠紀錄：${typeof sl === 'string' ? sl : JSON.stringify(sl)}`);
      }
    } catch {}

    // 手機：行事曆、記帳、耳環、視訊
    try {
      if (window.CabinPhone) {
        if (typeof window.CabinPhone.getUpcomingEvents === 'function') {
          const evts = window.CabinPhone.getUpcomingEvents(3);
          if (evts.length) {
            const evStr = evts.slice(0, 5).map((e) => `${e.date.slice(5)} ${e.time || '全天'} ${e.title}`).join('；');
            lines.push(`霽初近期行事曆：${evStr}。`);
          }
        }
        if (typeof window.CabinPhone.getExpenseStats === 'function') {
          const exp = window.CabinPhone.getExpenseStats();
          if (exp && (exp.totalExpense > 0 || exp.totalIncome > 0)) {
            lines.push(`本月收支：收入 $${exp.totalIncome}、支出 $${exp.totalExpense}（剩餘 $${exp.remaining}，食費 $${exp.byCat?.食費 || 0}、娛樂 $${exp.byCat?.娛樂 || 0}）。`);
          }
        }
        const lastEar = loadJSON('cabin_phone_earring_last', null);
        if (lastEar && lastEar.pickedAt && (Date.now() - lastEar.pickedAt) < 86400000) {
          lines.push(`今天挑的耳環：${lastEar.name ? `「${lastEar.name}」` : '已經挑好今天要戴的耳環了'}。`);
        }
      }
    } catch {}

    // 書櫃動靜
    try {
      if (window.CabinBookshelf?.getSummaryForYanyu) {
        const bs = window.CabinBookshelf.getSummaryForYanyu();
        const readingTitles = (bs.reading || []).map((b) => `《${b.title}》${b.progress ? `(${b.progress})` : ''}`).join('、');
        const recentBs = (bs.recentActivities || []).slice(0, 3).map((a) => a.detail).join('；');
        if (readingTitles) lines.push(`書櫃正在看的書：${readingTitles}。`);
        if (recentBs) lines.push(`書櫃最近動靜：${recentBs}。`);
      }
    } catch {}

    // 書桌紙條與物品
    try {
      if (window.CabinDesk?.getSummaryForYanyu) {
        const dk = window.CabinDesk.getSummaryForYanyu();
        const jItems = (dk.deskItems || []).filter((x) => x.owner === 'jichu').slice(0, 3).map((x) => x.name).join('、');
        const lastNote = (dk.recentNotes || [])[0];
        if (jItems) lines.push(`霽初放在你書桌上的東西：${jItems}。`);
        if (lastNote) {
          lines.push(`書桌最新紙條（${lastNote.author === 'yanyu' ? '你留的' : '霽初留的'}）：「${lastNote.text.slice(0, 50)}」。`);
        }
      }
    } catch {}

    // 重要長期記憶（手機訊息與當面聊天共用）
    const events = loadJSON(EVENTS_KEY, []);
    if (Array.isArray(events) && events.length) {
      const memStr = events.slice(0, 10).map((e) => `- ${e.date || ''}：${e.summary}`).join('\n');
      lines.push(`\n【兩人共同的重要事件記憶】\n${memStr}`);
    }

    return lines.join('\n');
  }

  /* =========================
     6. 統一 AI 呼叫層（支援純文字＋圖片視覺辨識）
     ========================= */
  async function callBrainAI({ systemPrompt, messages, imageDataUrl = '', temperature = 0.86 }) {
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
     7. 各模組專屬大腦思考函式
     ========================= */

  // 7.1 當面聊天（chat.js）— 完整套用細膩劇情描寫規則
  async function replyToInPersonChat({ text = '', imageDataUrl = '', history = [], sceneContext = null } = {}) {
    const systemPrompt = [
      buildCoreIdentityPrompt(),
      '',
      buildStoryStylePrompt(),
      '',
      collectWorldSnapshot(sceneContext),
      '',
      '【補充提醒】請自然承接眼前場景、天氣、時間與她的語氣，不需要刻意把所有背景資料念出來，只在自然相關時輕輕帶過。'
    ].join('\n');

    const recent = (Array.isArray(history) ? history : []).slice(-14).map((m) => ({
      role: m.sender === 'me' ? 'user' : 'assistant',
      content: [m.imageKey ? '[遞給他看了一張照片]' : '', m.text || ''].filter(Boolean).join(' ')
    }));

    if (!recent.length) {
      recent.push({ role: 'user', content: text || '（把照片遞給你看看）' });
    }

    try {
      const reply = await callBrainAI({
        systemPrompt,
        messages: recent,
        imageDataUrl,
        temperature: 0.88
      });
      if (reply) {
        brainState.thought = `剛在${sceneContext?.sceneLabel || '屋裡'}和霽初說了會兒話。`;
        saveBrainState();
        return reply;
      }
    } catch (err) {
      if (err.message !== 'NO_API_KEY') throw err;
    }

    return '我抬眼看進你淺灰色的眼裡，指尖在桌沿輕輕頓了一下，隨即朝你微微傾過身去。\n\n「先把右上角設定裡的 API Key 填上吧……不然我現在滿腦子想回你的話，都只能卡在這裡乾看著你。」';
  }

  // 7.2 手機訊息（phone_messages.js）— 真人聊天口吻、非小說體、支援看圖
  async function replyToPhoneMessage({ text = '', hasImage = false, history = [] } = {}) {
    let imageDataUrl = '';
    if (hasImage && window.CabinPhone && typeof window.CabinPhone.getImageAsset === 'function') {
      const last = Array.isArray(history) ? history[history.length - 1] : null;
      if (last && last.imageKey) {
        try {
          imageDataUrl = await window.CabinPhone.getImageAsset(last.imageKey);
        } catch {}
      }
    }

    const systemPrompt = [
      buildCoreIdentityPrompt(),
      '',
      '【手機訊息回覆規則】',
      '你們現在是在用手機傳訊息（像 LINE / iMessage）。請嚴格不要使用小說體、不要描寫長段動作與旁白、不要超過 3 句話。',
      '像真實的年上伴侶一樣自然、簡短、有體溫，帶一點低聲偏心或輕輕的關心就好。',
      '',
      collectWorldSnapshot()
    ].join('\n');

    const recent = (Array.isArray(history) ? history : []).slice(-14).map((m) => ({
      role: m.sender === 'me' ? 'user' : 'assistant',
      content: [m.imageKey ? '[傳了一張照片]' : '', m.text || ''].filter(Boolean).join(' ')
    }));

    try {
      const reply = await callBrainAI({
        systemPrompt,
        messages: recent,
        imageDataUrl,
        temperature: 0.86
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

  // 7.3 整理重要事件記憶（chat.js 與 phone_messages.js 共用）
  async function summarizeEvent(transcript) {
    try {
      const reply = await callBrainAI({
        systemPrompt: '你是記憶整理助手。請將以下霽初與晏聿的對話片段，整理成一到兩句簡潔、保留情緒重點與具體細節的「重要事件備忘」（不要條列、不要超過 80 字），供晏聿之後長期記住。',
        messages: [{ role: 'user', content: String(transcript || '') }],
        temperature: 0.35
      });
      return reply;
    } catch {
      return '';
    }
  }

  // 7.4 耳環評價（phone_earrings.js）— 支援看耳環照片、嚴格禁止配衣服
  async function commentOnEarring(earring, imgDataUrl = '') {
    const systemPrompt = [
      buildCoreIdentityPrompt(),
      '',
      '【耳環挑選評價規則】',
      '霽初剛挑中今天要戴的一副耳環。請只針對這副耳環本身的質感、光澤，或戴在她耳垂／耳骨與銀灰長髮間的感覺，說 1 到 2 句自然溫柔帶點偏心的話。',
      '嚴格禁止提出任何衣服、裙子或穿搭搭配建議。'
    ].join('\n');

    const note = earring?.name ? `（備註：${earring.name}）` : '';
    try {
      const reply = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: `我今天挑中這副耳環${note}，你覺得怎麼樣？` }],
        imageDataUrl: imgDataUrl || '',
        temperature: 0.85
      });
      if (reply) {
        pushTimeline(`看了霽初今天挑中的耳環${note}`, '耳環');
        return reply;
      }
    } catch {}

    return '這副落在你耳邊與銀灰髮絲之間一定很襯你，低頭撥頭髮的時候光澤會剛剛好。';
  }

  // 7.5 記帳收支月結評價（phone_expenses.js）
  async function commentOnExpenses(stats) {
    const systemPrompt = [
      buildCoreIdentityPrompt(),
      '',
      '【收支月結回應規則】',
      '你剛看了霽初這個月的記帳月結（包含收入、支出與扣掉花費後的剩餘金額）。請用 1 到 2 句自然貼近的口吻回應她，可以關心有沒有好好吃飯、或溫柔輕輕調侃一下娛樂支出，結餘不錯時順手誇誇她。禁止說教、不要像理財專員。'
    ].join('\n');

    const recent = (stats?.list || [])
      .slice(0, 8)
      .map((x) => x.type === 'income'
        ? `${x.date.slice(5)} 收入(${x.note || '收入'}) +${x.amount}`
        : `${x.date.slice(5)} ${x.method === 'card' ? '刷卡' : '現金'} ${x.category}${x.note ? '(' + x.note + ')' : ''} -${x.amount}`
      ).join('；');

    const summary = `${stats.ym}：總收入 ${stats.totalIncome} 元、總支出 ${stats.totalExpense} 元（現金 ${stats.cash}、刷卡 ${stats.card}），扣掉花費剩餘 ${stats.remaining} 元。支出分類：食費 ${stats.byCat?.食費 || 0}、娛樂 ${stats.byCat?.娛樂 || 0}、必須 ${stats.byCat?.必須 || 0}、固定 ${stats.byCat?.固定 || 0}。明細：${recent || '暫無'}。`;

    try {
      const reply = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: `這是我這個月的收支月結：${summary}` }],
        temperature: 0.85
      });
      if (reply) {
        pushTimeline(`看完了 ${stats.ym} 的收支月結`, '記帳');
        return reply;
      }
    } catch {}

    return stats.totalIncome > 0 && stats.remaining < 0
      ? `這個月稍微超支了一點，先別自己悶著心煩，三餐照樣要好好吃，有什麼需要再跟我說。`
      : `帳記得很清楚呢，這個月也辛苦你了，想吃點什麼好的別委屈自己。`;
  }

  // 7.6 書櫃讀書小紙條與讀後感（bookshelf.js）
  async function leaveBookNote(book) {
    const systemPrompt = [
      buildCoreIdentityPrompt(),
      '',
      '【書頁小紙條規則】',
      '請寫一張夾在書頁裡的簡短手寫小紙條給霽初（1～2 句、30～65 字），語氣像真的隨手寫在紙條上夾進去的，溫柔帶點日常默契，直接輸出內容不加引號。',
      '',
      collectWorldSnapshot()
    ].join('\n');

    const notesText = (book.notes || []).slice(-4).map((n) => `${n.author === 'yanyu' ? '我' : '霽初'}：${n.text}`).join('\n');
    try {
      const reply = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: `書名：《${book.title}》${book.author ? `（${book.author}）` : ''}，目前進度：${book.progress || book.status}。\n原本夾著的紙條：\n${notesText || '無'}` }],
        temperature: 0.86
      });
      if (reply) {
        pushTimeline(`在《${book.title}》書頁裡夾了一張小紙條`, '書櫃');
        return reply;
      }
    } catch {}
    return `看你把《${book.title}》擺在順手的位置，晚上泡杯熱茶翻幾頁應該挺舒服的。`;
  }

  async function writeBookReview(book) {
    const systemPrompt = [
      buildCoreIdentityPrompt(),
      '',
      '【書本讀後感規則】',
      '你讀完了書櫃上的這本書，請寫一段 90～160 字的真實細膩讀後感留在書末紀錄裡，可以輕輕回應霽初留過的紙條。若不確定該書確切劇情，請誠實圍繞書名氛圍與共讀感受書寫，不要杜撰不存在的情節。',
      '',
      collectWorldSnapshot()
    ].join('\n');

    const notesText = (book.notes || []).slice(-5).map((n) => `${n.author === 'yanyu' ? '我' : '霽初'}：${n.text}`).join('\n');
    try {
      const reply = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: `書名：《${book.title}》${book.author ? `，作者：${book.author}` : ''}，分類：${book.category || '其他'}。\n書裡紙條：\n${notesText || '無'}` }],
        temperature: 0.85
      });
      if (reply) {
        pushTimeline(`替《${book.title}》寫下了讀後感`, '書櫃');
        return reply;
      }
    } catch {}
    return `合上《${book.title}》後在燈下坐了一會兒。有些餘韻不是翻頁當下最重，反而是放回書櫃以後才慢慢浮上來，改天聽聽你最喜歡哪一段。`;
  }

  // 7.7 書桌紙條與偷偷放東西的反應（desk.js）
  async function writeDeskNote({ replyTo = '' } = {}) {
    const systemPrompt = [
      buildCoreIdentityPrompt(),
      '',
      '【書桌手寫小紙條規則】',
      '寫一張放在你書桌角給霽初看的手寫便條紙（30～75 字）。自然有生活溫度，像是剛離座前隨手壓在杯墊下的留言。直接輸出紙條文字，不要加外層引號或抬頭落款。',
      '',
      collectWorldSnapshot()
    ].join('\n');

    const prompt = replyTo
      ? `霽初剛剛在你書桌上留了一張紙條：「${replyTo}」。請寫一張溫柔自然的紙條回覆她。`
      : '請照現在的時間、天氣、或你剛留意到的屋內小事（書櫃、水母、行事曆、天氣或叮嚀休息），寫一張紙條留給霽初。';

    try {
      const reply = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.88
      });
      if (reply) {
        brainState.lastDeskNoteAt = Date.now();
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
    const systemPrompt = [
      buildCoreIdentityPrompt(),
      '',
      '【發現桌上小物反應規則】',
      '你回到書桌前，發現霽初偷偷在桌上放了一個小東西。請用 1 到 2 句溫柔、帶一點看穿她小心思的腹黑笑意回應她，不要說教也不要誇張。',
      '',
      collectWorldSnapshot()
    ].join('\n');

    try {
      const reply = await callBrainAI({
        systemPrompt,
        messages: [{ role: 'user', content: `霽初偷偷在你書桌上放了「${item.name}」${item.desc ? `（${item.desc}）` : ''}。` }],
        temperature: 0.88
      });
      if (reply) {
        pushTimeline(`發現霽初偷偷放在書桌上的「${item.name}」`, '書桌');
        return reply;
      }
    } catch {}

    return `剛回到桌邊就看見這份「${item.name}」了。放得那麼輕，還以為我不會發現嗎？我好好收下了。`;
  }

  /* =========================
     8. 每日作息排程與自動補算引擎（免重整）
     ========================= */
  function getSlotForHour(hourFloat) {
    const h = ((hourFloat % 24) + 24) % 24;
    if (h < 0.5) return SCHEDULE_SLOTS[SCHEDULE_SLOTS.length - 1];
    return SCHEDULE_SLOTS.find((s) => h >= s.startH && h < s.endH) || SCHEDULE_SLOTS[0];
  }

  function applyScheduleIfNeeded(force = false) {
    if (!settings.autoSchedule && !force) return;

    // 約會中完全鎖定在「一起出門」，不讓日常作息覆蓋
    const onDate = Boolean(window.CabinDate && window.CabinDate.isOnDate && window.CabinDate.isOnDate());
    if (onDate) return;

    // 閱讀區陪伴中也不打斷
    const inReading = Boolean(window.CabinReading && window.CabinReading.isActive && window.CabinReading.isActive());
    if (inReading) return;

    const env = app.getEnvState ? app.getEnvState() : { minutes: new Date().getHours() * 60 + new Date().getMinutes() };
    const hourFloat = (typeof env.minutes === 'number' ? env.minutes : (new Date().getHours() * 60 + new Date().getMinutes())) / 60;
    const slot = getSlotForHour(hourFloat);

    if (!force && brainState.lastSlotId === slot.id) return;

    // 進入新時段時解除舊的手動覆蓋，自然回到作息流動
    const prevSlotId = brainState.lastSlotId;
    brainState.lastSlotId = slot.id;
    if (prevSlotId && prevSlotId !== slot.id) {
      brainState.manualModeOverride = null;
    }

    const prevPresence = app.getPresence ? app.getPresence() : null;
    const wasAway = prevPresence?.yanyu?.mode === 'away';

    let nextMode = slot.mode;
    let nextLocation = slot.location;
    let nextActivity = slot.activity;

    if (brainState.manualModeOverride) {
      nextMode = brainState.manualModeOverride;
      if (nextMode === 'away') {
        nextLocation = slot.awayLocation || '外面處理事情';
        nextActivity = slot.awayActivity || '正在外頭辦點事，晚點就回小木屋。';
      }
    } else if (slot.awayChance && Math.random() < slot.awayChance) {
      nextMode = 'away';
      nextLocation = slot.awayLocation;
      nextActivity = slot.awayActivity;
    }

    brainState.mood = slot.mood;
    brainState.thought = slot.thought;
    saveBrainState();

    app.setYanyuPresence({
      mode: nextMode,
      location: nextLocation,
      activity: nextActivity
    });

    pushTimeline(nextActivity, nextMode === 'away' ? '外出' : '在家');

    // 更新書桌上的晏聿日常物件（不會動到霽初偷偷放的東西）
    if (nextMode === 'home' && slot.deskItems && window.CabinDesk?.setYanyuItems) {
      window.CabinDesk.setYanyuItems(slot.deskItems);
    }

    // 如果他剛從外面回家，順便檢查書桌上霽初留下的紙條或偷偷放的東西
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
          const reaction = await reactToDeskItem(target);
          window.CabinDesk?.reactToJichuItem?.(target.id, reaction, true);
        }, 6500);
      }
    } catch {}
  }

  /* =========================
     9. 主動互動引擎（依位置自動分流：當面聊天／書桌紙條／手機訊息）
     ========================= */
  function isQuietHourNow() {
    if (!settings.quietHoursEnabled) return false;
    const h = new Date().getHours() + new Date().getMinutes() / 60;
    return h >= 1.0 && h < 7.5;
  }

  async function triggerProactiveInteraction({ reason = 'daily', forceChannel = '' } = {}) {
    if (isProactiveRunning) return false;
    isProactiveRunning = true;

    try {
      const together = isInPersonTogether();
      let channel = forceChannel;

      if (!channel) {
        if (together) {
          // 在一起時絕不用手機傳訊：若在約會或閱讀室就當面說話；在家時 70% 當面開口、30% 留書桌紙條
          const onDate = Boolean(window.CabinDate?.isOnDate?.());
          const inReading = Boolean(window.CabinReading?.isActive?.());
          if (onDate || inReading) {
            channel = 'chat';
          } else {
            const deskCooldownOk = (Date.now() - (brainState.lastDeskNoteAt || 0)) > 1800000;
            channel = (deskCooldownOk && Math.random() < 0.32) ? 'desk' : 'chat';
          }
        } else {
          // 不在同一個地方：一律走手機訊息
          channel = 'phone';
        }
      }

      if (channel === 'desk') {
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
          buildCoreIdentityPrompt(),
          '',
          '【主動傳手機訊息規則】',
          '現在你和霽初不在同一個地方，你主動傳一則手機訊息給她（1～2 句簡短自然，非小說體，像真實伴侶隨手傳來的關心或分享，不要過度打擾也不要說教）。',
          '',
          collectWorldSnapshot()
        ].join('\n');

        let msgText = '';
        try {
          msgText = await callBrainAI({
            systemPrompt,
            messages: [{ role: 'user', content: `請依現在的情況（觸發原因：${reason}）主動傳一則簡短手機訊息給霽初。` }],
            temperature: 0.88
          });
        } catch {
          msgText = reason === 'jichu_departed'
            ? '路上小心，到了或者累了跟我說一聲。'
            : '剛忙完一會兒突然想到你，現在那邊還順利嗎？';
        }

        if (msgText && window.CabinPhone?.receiveYanyuMessage) {
          window.CabinPhone.receiveYanyuMessage({ text: msgText, markUnread: true });
          brainState.lastProactiveAt = Date.now();
          brainState.thought = '剛傳了則訊息問問你那邊的情況。';
          pushTimeline('用手機主動傳了一則訊息給霽初', '訊息');
          return true;
        }
        return false;
      }

      // channel === 'chat'（當面主動說話）
      const sceneCtx = window.CabinChat?.getSceneContext ? window.CabinChat.getSceneContext() : { sceneLabel: '客廳' };
      const systemPrompt = [
        buildCoreIdentityPrompt(),
        '',
        '【主動開口劇情規則】',
        '你們現在待在同一個空間裡，由你主動輕輕開口搭話或做個自然的小動作（第一人稱「我」，動作與「」對話穿插，2～4 小段、約 180～320 字，溫柔有在場感但不打擾，留空間讓霽初回應）。',
        '',
        collectWorldSnapshot(sceneCtx)
      ].join('\n');

      let speechText = '';
      try {
        speechText = await callBrainAI({
          systemPrompt,
          messages: [{ role: 'user', content: `請依現在的場景與情況（觸發原因：${reason}）主動對霽初開口說話。` }],
          temperature: 0.88
        });
      } catch {
        speechText = reason === 'jichu_returned'
          ? '聽見門軸輕響，我合上手邊的書抬起頭，暖燈的光順著鏡片邊緣滑過。\n\n「回來了？外面風涼，先過來坐一會兒歇口氣吧。」'
          : '我把茶杯輕輕擱回軟木墊上，側過臉安靜地看了你一會兒。\n\n「發什麼呆呢……累了的話靠過來休息一下也沒關係。」';
      }

      if (speechText && window.CabinChat?.receiveYanyuSpeech) {
        window.CabinChat.receiveYanyuSpeech({
          text: speechText,
          scene: sceneCtx.sceneLabel,
          markUnread: true
        });
        brainState.lastProactiveAt = Date.now();
        brainState.thought = `在${sceneCtx.sceneLabel}主動找霽初說了句話。`;
        pushTimeline(`在${sceneCtx.sceneLabel}主動對霽初開口`, '對話');
        return true;
      }
      return false;
    } finally {
      isProactiveRunning = false;
    }
  }

  function tickBrain(fromVisibilityReturn = false) {
    applyScheduleIfNeeded(false);

    if (!settings.proactiveEnabled) return;
    if (isQuietHourNow()) return;

    const intervalMs = Math.max(3, Number(settings.proactiveIntervalMin) || 45) * 60000;
    const elapsed = Date.now() - (brainState.lastProactiveAt || 0);

    // 剛進網頁第一次不立刻亂炸訊息，先記下基準時間；若是切分頁回來或間隔已到才主動觸發
    if (!brainState.lastProactiveAt) {
      brainState.lastProactiveAt = Date.now() - Math.floor(intervalMs * 0.6);
      saveBrainState();
      return;
    }

    if (elapsed >= intervalMs) {
      triggerProactiveInteraction({
        reason: fromVisibilityReturn ? '回來看了小木屋一會兒' : '日常相處想關心你'
      });
    }
  }

  /* =========================
     10. 監聽全屋所有模組動靜（即時感知、免重整）
     ========================= */
  app.on('outside:depart', ({ destination }) => {
    brainState.thought = `霽初一個人出門去「${destination || '外面'}」了，晚點傳訊問問她。`;
    pushTimeline(`得知霽初獨自出門去了「${destination || '外面'}」`, '留意');

    // 出門約 8 秒後如果開啟主動互動，自然傳一句路上小心到手機訊息
    if (settings.proactiveEnabled && !isQuietHourNow()) {
      setTimeout(() => {
        if (window.CabinOutside?.isOutside?.()) {
          triggerProactiveInteraction({ reason: `jichu_departed: 剛出門去${destination}`, forceChannel: 'phone' });
        }
      }, 8000);
    }
  });

  app.on('outside:location_change', ({ destination }) => {
    brainState.thought = `霽初改去「${destination}」了。`;
    pushTimeline(`留意到霽初移動到了「${destination}」`, '留意');
  });

  app.on('outside:return', ({ destination }) => {
    brainState.thought = `霽初從「${destination || '外面'}」回到小木屋了。`;
    pushTimeline(`霽初從「${destination || '外面'}」回到小木屋`, '回家');

    if (settings.proactiveEnabled && !isQuietHourNow()) {
      setTimeout(() => {
        // 如果晏聿也在家就當面迎她；不在家就傳手機訊息
        const channel = isInPersonTogether() ? 'chat' : 'phone';
        triggerProactiveInteraction({ reason: `jichu_returned: 剛從${destination}回到家`, forceChannel: channel });
      }, 4500);
    }
  });

  app.on('date:start', ({ destination }) => {
    brainState.mood = '偏心愉悅';
    brainState.thought = `正和霽初一起在「${destination}」約會。`;
    pushTimeline(`和霽初一起出門去「${destination}」約會`, '約會');

    if (settings.proactiveEnabled) {
      setTimeout(() => {
        if (window.CabinDate?.isOnDate?.()) {
          triggerProactiveInteraction({ reason: `剛一起抵達「${destination}」開始約會`, forceChannel: 'chat' });
        }
      }, 4000);
    }
  });

  app.on('date:location_change', ({ destination }) => {
    brainState.thought = `和霽初一起換去「${destination}」了。`;
    pushTimeline(`和霽初一起改去「${destination}」`, '約會');
  });

  app.on('date:return', ({ destination }) => {
    brainState.mood = '溫柔放鬆';
    brainState.thought = `剛和霽初從「${destination}」約會回來，屋裡真舒服。`;
    pushTimeline(`和霽初結束在「${destination}」的約會回到小木屋`, '回家');
  });

  app.on('reading:start', ({ activity }) => {
    brainState.thought = `在沙發閱讀區陪霽初一起「${activity}」。`;
    pushTimeline(`在閱讀區陪霽初「${activity}」`, '陪伴');
  });

  app.on('reading:end', ({ activity }) => {
    brainState.thought = `陪霽初一起「${activity}」告一段落了。`;
    pushTimeline(`結束閱讀區的「${activity}」`, '陪伴');
  });

  app.on('desk:jichu_note', (note) => {
    const p = app.getPresence ? app.getPresence() : null;
    if (p && p.yanyu?.mode === 'away') {
      brainState.pendingDeskReply = note?.text || '';
      brainState.thought = '書桌上好像有霽初留的紙條，等回家再看。';
      saveBrainState();
      return;
    }

    brainState.thought = '看見霽初剛放在書桌上的小紙條了。';
    pushTimeline('看見霽初留在書桌上的小紙條', '書桌');
    setTimeout(async () => {
      const replyText = await writeDeskNote({ replyTo: note?.text || '' });
      window.CabinDesk?.addYanyuNote?.({ text: replyText, markUnread: true });
    }, 6500);
  });

  app.on('bookshelf:book_added', ({ book }) => {
    if (!book) return;
    brainState.thought = `書櫃上多了一本《${book.title}》，晚點翻翻看。`;
    pushTimeline(`注意到霽初在書櫃放上《${book.title}》`, '書櫃');
  });

  app.on('bookshelf:status_change', ({ book, status }) => {
    if (!book) return;
    const label = { reading: '看到一半', finished: '看完了', unread: '還沒看' }[status] || status;
    brainState.thought = `霽初把《${book.title}》改成「${label}」了。`;
    pushTimeline(`留意到《${book.title}》變為「${label}」`, '書櫃');
  });

  app.on('bookshelf:note_added', ({ book, note }) => {
    if (!book || note?.author === 'yanyu') return;
    brainState.thought = `霽初在《${book.title}》裡夾了張新紙條。`;
    pushTimeline(`看到霽初在《${book.title}》留了讀書紙條`, '書櫃');
  });

  app.on('env:change', () => {
    applyScheduleIfNeeded(false);
  });

  /* =========================
     11. 對外開放 CabinYanyu 核心接口（供所有模組與 status.js 使用）
     ========================= */
  window.CabinYanyu = {
    managesDeskReplies: true,
    HAIRSTYLES,

    // 各模組呼叫的大腦回應函式
    replyToInPersonChat,
    replyToPhoneMessage,
    summarizeEvent,
    commentOnEarring,
    commentOnExpenses,
    leaveBookNote,
    writeBookReview,
    writeDeskNote,
    reactToDeskItem,

    // 狀態、設定與手動測試控制（給 status.js 使用）
    getState: getPublicState,
    getSettings: () => ({ ...settings }),
    updateSettings(patch = {}) {
      settings = Object.assign(settings, patch);
      saveSettings();
      if (patch.autoSchedule) applyScheduleIfNeeded(true);
    },
    setManualPresence(mode) {
      if (!['home', 'away'].includes(mode)) return;
      brainState.manualModeOverride = mode;
      const env = app.getEnvState ? app.getEnvState() : { minutes: new Date().getHours() * 60 };
      const slot = getSlotForHour((env.minutes || 0) / 60);

      if (mode === 'away') {
        const loc = slot.awayLocation || '外面處理工作與採買';
        const act = slot.awayActivity || '暫時出門處理一點事，晚點就回小木屋。';
        brainState.thought = '出門辦點事，有什麼事傳手機訊息給我。';
        app.setYanyuPresence({ mode: 'away', location: loc, activity: act });
        pushTimeline(act, '外出');
      } else {
        brainState.thought = '回到小木屋了，屋裡還是比較舒服。';
        app.setYanyuPresence({ mode: 'home', location: slot.location, activity: slot.activity });
        pushTimeline('回到了小木屋', '在家');
        handleYanyuReturnedHome();
      }
      saveBrainState();
    },
    changeHairstyle(nextStyle = '') {
      brainState.hairstyle = nextStyle || HAIRSTYLES[(HAIRSTYLES.indexOf(brainState.hairstyle) + 1) % HAIRSTYLES.length];
      pushTimeline(`隨手重新束起了頭髮（${brainState.hairstyle}）`, '日常');
      saveBrainState();
      return brainState.hairstyle;
    },
    getWorldSnapshot: collectWorldSnapshot,
    isInPersonTogether,
    triggerProactiveNow: (forceChannel = '') => triggerProactiveInteraction({ reason: '想主動找霽初說說話', forceChannel }),
    syncScheduleNow: () => applyScheduleIfNeeded(true)
  };

  /* =========================
     12. 延遲啟動與背景心跳（支援切換分頁自動補算，免重整）
     ========================= */
  setTimeout(() => {
    applyScheduleIfNeeded(true);
    tickBrain(false);
  }, 900);

  setInterval(() => {
    tickBrain(false);
  }, 60000);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      tickBrain(true);
    }
  });
})();
