(() => {
  const app = window.CabinApp;
  if (!app) {
    console.warn('desk.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 儲存鍵名與預設素材設定
     ========================= */
  const KEYS = {
    notes: 'cabin_desk_notes',
    items: 'cabin_desk_items',
    unread: 'cabin_desk_unread',
    settings: 'cabin_desk_settings',
    activity: 'cabin_desk_activity'
  };

  const PAPER_STYLES = [
    { id: 'cream', name: '米白橫線' },
    { id: 'grid',  name: '淡藍方格' },
    { id: 'kraft', name: '暖牛皮紙' },
    { id: 'rose',  name: '淡粉信箋' }
  ];

  const QUICK_SNEAK_ITEMS = [
    { icon: '🍪', name: '手工小餅乾', desc: '偷偷放在他手邊，配茶剛好' },
    { icon: '🍓', name: '洗好的草莓', desc: '裝在小碟子裡，放得很輕' },
    { icon: '🌼', name: '一朵小花', desc: '壓在筆筒旁邊' },
    { icon: '🍬', name: '蜂蜜喉糖', desc: '看他看書久了怕喉嚨乾' },
    { icon: '☕', name: '熱可可', desc: '剛泡好還冒著一點熱氣' },
    { icon: '🔖', name: '小書籤', desc: '悄悄塞在他筆記本角角' }
  ];

  const imgCache = new Map();

  /* =========================
     2. 安全工具函式（防複製轉碼）
     ========================= */
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = String(str ?? '');
    return div.innerHTML;
  }

  function uid(prefix = 'dk') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatDateTime(ts) {
    const d = new Date(ts || Date.now());
    return `${pad2(d.getMonth() + 1)}/${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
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

  function randomTilt() {
    const angles = [-2.2, -1.4, -0.7, 0.8, 1.5, 2.1];
    return angles[Math.floor(Math.random() * angles.length)];
  }

  function randomReplyTilt() {
    const angles = [-1.1, -0.6, 0.5, 1.0];
    return angles[Math.floor(Math.random() * angles.length)];
  }

  function pickContrastingPaper(avoidPaper = '') {
    const pool = PAPER_STYLES.filter((p) => p.id !== avoidPaper);
    const list = pool.length ? pool : PAPER_STYLES;
    return list[Math.floor(Math.random() * list.length)].id;
  }

  function compressImageToDataUrl(file, maxSide = 840, quality = 0.82) {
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

  async function saveImageAsset(key, dataUrl) {
    imgCache.set(key, dataUrl);
    await app.db.set('kv', dataUrl, key);
  }

  async function getImageAsset(key) {
    if (!key) return '';
    if (imgCache.has(key)) return imgCache.get(key);
    try {
      const val = await app.db.get('kv', key);
      if (typeof val === 'string') {
        imgCache.set(key, val);
        return val;
      }
    } catch {}
    return '';
  }

  async function deleteImageAsset(key) {
    if (!key) return;
    imgCache.delete(key);
    try { await app.db.delete('kv', key); } catch {}
  }

  /* =========================
     3. 初始資料、成串整理與收藏小盒狀態同步
     ========================= */
  function createStarterNotes() {
    const now = Date.now();
    return [
      {
        id: 'nt_desk_init_1',
        author: 'yanyu',
        text: '剛泡了一壺溫熱的紅茶放在桌角，你過來書桌的時候如果涼了，跟我說一聲我再去重溫。',
        paper: 'cream',
        tilt: -1.4,
        saved: false,
        boxedAt: 0,
        unread: true,
        time: now - 1800000
      }
    ];
  }

  function createStarterItems() {
    const now = Date.now();
    return [
      {
        id: 'it_yanyu_1',
        owner: 'yanyu',
        icon: '🍵',
        name: '微溫的紅茶杯',
        desc: '杯沿還留著一點淡茶香，旁邊墊著軟木杯墊。',
        imageKey: '',
        reaction: '',
        noticed: true,
        time: now - 5400000
      },
      {
        id: 'it_yanyu_2',
        owner: 'yanyu',
        icon: '📓',
        name: '翻開一半的方格筆記本',
        desc: '夾著一支深色鋼筆，紙頁上記著幾行細整的字跡。',
        imageKey: '',
        reaction: '',
        noticed: true,
        time: now - 3600000
      },
      {
        id: 'it_yanyu_3',
        owner: 'yanyu',
        icon: '👓',
        name: '備用擦鏡布與眼鏡盒',
        desc: '整齊擺在檯燈旁邊的木頭托盤裡。',
        imageKey: '',
        reaction: '',
        noticed: true,
        time: now - 1200000
      }
    ];
  }

  function saveNotes(list) {
    saveJSON(KEYS.notes, list);
  }

  function resolveNoteRootKey(note, noteMap) {
    if (!note) return '';
    if (note.replyToId) {
      let cur = note;
      const visited = new Set([cur.id]);
      while (cur && cur.replyToId && noteMap.has(cur.replyToId) && !visited.has(cur.replyToId)) {
        cur = noteMap.get(cur.replyToId);
        visited.add(cur.id);
      }
      if (cur && cur.id !== note.id) return cur.id;
    }
    if (note.threadId) {
      if (noteMap.has(note.threadId)) {
        const rootCandidate = noteMap.get(note.threadId);
        if (rootCandidate && rootCandidate.id !== note.id && rootCandidate.replyToId) {
          return resolveNoteRootKey(rootCandidate, noteMap);
        }
        return note.threadId;
      }
      return note.threadId;
    }
    return note.id;
  }

  function buildThreadGroups(notes) {
    const noteMap = new Map(notes.map((n) => [n.id, n]));
    const groups = new Map();

    notes.forEach((n) => {
      if (!n || !n.id) return;
      const key = resolveNoteRootKey(n, noteMap) || n.id;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(n);
    });

    return Array.from(groups.entries())
      .map(([threadId, list]) => {
        const sorted = list.slice().sort((a, b) => (a.time || 0) - (b.time || 0));
        const latestTime = sorted.reduce((mx, x) => Math.max(mx, x.time || 0), 0);
        const boxedAt = sorted.reduce((mx, x) => Math.max(mx, Number(x.boxedAt) || 0), 0);
        const saved = sorted.some((x) => Boolean(x.saved));
        return { threadId, notes: sorted, latestTime, boxedAt, saved };
      })
      .sort((a, b) => b.latestTime - a.latestTime);
  }

  // 確保同一串往來紙條的收藏狀態一致（有一張在收藏小盒，整串就一起收在小盒裡）
  function normalizeSavedThreads(list) {
    if (!Array.isArray(list) || !list.length) return false;
    const groups = buildThreadGroups(list);
    let changed = false;
    groups.forEach((group) => {
      if (!group.saved) return;
      const boxTs = group.boxedAt || group.latestTime || Date.now();
      group.notes.forEach((n) => {
        if (!n.saved) {
          n.saved = true;
          changed = true;
        }
        if (!n.boxedAt) {
          n.boxedAt = boxTs;
          changed = true;
        }
      });
    });
    return changed;
  }

  function getNotes() {
    const raw = loadJSON(KEYS.notes, null);
    if (Array.isArray(raw)) {
      if (normalizeSavedThreads(raw)) saveNotes(raw);
      return raw;
    }
    const starter = createStarterNotes();
    saveNotes(starter);
    return starter;
  }

  function getDeskNotes() {
    return getNotes().filter((n) => !n.saved);
  }

  function getBoxedNotes() {
    return getNotes().filter((n) => Boolean(n.saved));
  }

  function getThreadNotes(noteId) {
    const notes = getNotes();
    const noteMap = new Map(notes.map((n) => [n.id, n]));
    const target = noteMap.get(noteId);
    if (!target) return [];
    const key = resolveNoteRootKey(target, noteMap);
    return notes
      .filter((n) => resolveNoteRootKey(n, noteMap) === key)
      .sort((a, b) => (a.time || 0) - (b.time || 0));
  }

  function getThreadContext(noteId) {
    const notes = getNotes();
    const noteMap = new Map(notes.map((n) => [n.id, n]));
    const target = noteMap.get(noteId);
    if (!target) {
      return { threadId: '', noteId: '', count: 0, parentAuthor: '', parentText: '', transcript: '' };
    }
    const threadId = resolveNoteRootKey(target, noteMap);
    const parent = target.replyToId ? noteMap.get(target.replyToId) : null;
    const chain = notes
      .filter((n) => resolveNoteRootKey(n, noteMap) === threadId)
      .sort((a, b) => (a.time || 0) - (b.time || 0));
    const idx = chain.findIndex((n) => n.id === noteId);
    const upTo = idx >= 0 ? chain.slice(0, idx + 1) : chain;
    const recent = upTo.slice(-6);
    const transcript = recent.length >= 2
      ? recent.map((n) => `[${formatDateTime(n.time)} ${n.author === 'yanyu' ? '晏聿' : '霽初'}] ${String(n.text || '').replace(/\s+/g, ' ').trim()}`).join('\n')
      : '';
    return {
      threadId,
      noteId: target.id,
      count: upTo.length,
      parentAuthor: parent ? parent.author : '',
      parentText: parent ? String(parent.text || '').trim() : '',
      transcript
    };
  }

  function getItems() {
    const raw = loadJSON(KEYS.items, null);
    if (Array.isArray(raw)) return raw;
    const starter = createStarterItems();
    saveJSON(KEYS.items, starter);
    return starter;
  }

  function saveItems(list) {
    saveJSON(KEYS.items, list);
  }

  function getSettings() {
    const raw = loadJSON(KEYS.settings, {});
    return Object.assign({ hasCustomPaper: false }, raw && typeof raw === 'object' ? raw : {});
  }

  function saveSettings(next) {
    saveJSON(KEYS.settings, next);
  }

  function getActivities() {
    const raw = loadJSON(KEYS.activity, []);
    return Array.isArray(raw) ? raw : [];
  }

  function recordActivity(type, detail) {
    const entry = { id: uid('da'), type, detail, time: Date.now() };
    const next = [entry, ...getActivities()].slice(0, 15);
    saveJSON(KEYS.activity, next);
    app.emit('desk:change', { latest: entry, summary: getSummaryForYanyu() });
  }

  function getSummaryForYanyu() {
    const notes = getNotes();
    const items = getItems();
    return {
      totalNotes: notes.length,
      savedNotes: notes.filter((n) => n.saved).length,
      recentNotes: notes.slice(0, 6).map((n) => ({
        id: n.id, author: n.author, text: n.text, saved: n.saved, time: n.time,
        replyToId: n.replyToId || '', threadId: n.threadId || ''
      })),
      deskItems: items.map((it) => ({
        id: it.id, owner: it.owner, name: it.name, desc: it.desc, noticed: Boolean(it.noticed), reaction: it.reaction || ''
      })),
      unnoticedJichuItems: items.filter((it) => it.owner === 'jichu' && !it.noticed),
      recentActivities: getActivities().slice(0, 8)
    };
  }

  function isYanyuHomeAwake() {
    const presence = app.getPresence ? app.getPresence() : null;
    return (presence?.yanyu?.mode || 'home') === 'home';
  }

  /* =========================
     4. 客廳書桌未讀小提示紅點同步
     ========================= */
  let unreadCount = Number(localStorage.getItem(KEYS.unread) || 0) || 0;
  let isDeskOpen = false;
  let isBoxOpen = false;
  let activeFilter = 'all';
  let renderSeq = 0;
  let boxRenderSeq = 0;

  function syncDeskBadge() {
    const deskBtns = document.querySelectorAll('[data-module="desk"]');
    deskBtns.forEach((el) => {
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
      let badge = el.querySelector(':scope > .dk-global-badge');
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'dk-global-badge';
        el.appendChild(badge);
      }
      badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
      badge.classList.toggle('show', unreadCount > 0);
    });
  }

  function setDeskUnread(n) {
    unreadCount = Math.max(0, Number(n) || 0);
    localStorage.setItem(KEYS.unread, String(unreadCount));
    syncDeskBadge();
    app.emit('desk:unread_change', { unreadCount });
  }

  /* =========================
     5. 注入書桌、實體便條紙與收藏小盒專屬 CSS
     ========================= */
  const oldStyle = document.getElementById('desk-module-styles');
  if (oldStyle) oldStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'desk-module-styles';
  styleEl.textContent = `
    /* 客廳書桌熱區上的新紙條小提示 */
    .dk-global-badge {
      position: absolute;
      top: calc(50% - 16px);
      left: calc(50% + 4px);
      z-index: 12;
      min-width: 18px;
      height: 18px;
      padding: 0 5px;
      border-radius: 999px;
      background: #e59b52;
      color: #1f140c;
      font-size: 11px;
      font-weight: 700;
      line-height: 18px;
      text-align: center;
      box-shadow: 0 0 0 2px rgba(20, 14, 10, 0.72), 0 3px 10px rgba(229, 155, 82, 0.58);
      pointer-events: none;
      display: none;
      opacity: 1 !important;
    }
    .dk-global-badge.show { display: inline-block; }

    /* 書桌全螢幕木質桌面：z-index 36 */
    .dk-overlay {
      position: fixed;
      inset: 0;
      z-index: 36;
      display: none;
      flex-direction: column;
      background:
        radial-gradient(ellipse at 85% 4%, rgba(255, 206, 134, 0.22) 0%, rgba(229, 169, 103, 0.05) 38%, transparent 66%),
        repeating-linear-gradient(
          92deg,
          rgba(255, 224, 184, 0.015) 0px,
          rgba(255, 224, 184, 0.015) 3px,
          transparent 3px,
          transparent 11px
        ),
        linear-gradient(180deg, #332218 0%, #241710 52%, #19100b 100%);
      color: #f6ece0;
      font-family: "Noto Serif TC", "PingFang TC", "Hiragino Sans CNS", "Microsoft JhengHei", sans-serif;
      overflow: hidden;
    }

    .dk-overlay.open {
      display: flex;
    }

    /* 紙條收藏小盒開蓋畫面：z-index 38（介於書桌 36 與放大閱讀彈窗 40 之間） */
    .dk-box-overlay {
      position: fixed;
      inset: 0;
      z-index: 38;
      display: none;
      flex-direction: column;
      background:
        radial-gradient(ellipse at 50% 0%, rgba(236, 178, 114, 0.16) 0%, transparent 56%),
        repeating-linear-gradient(
          0deg,
          rgba(255, 232, 204, 0.014) 0px,
          rgba(255, 232, 204, 0.014) 2px,
          transparent 2px,
          transparent 14px
        ),
        linear-gradient(180deg, #271a13 0%, #1b120d 55%, #130c09 100%);
      color: #f6ece0;
      font-family: "Noto Serif TC", "PingFang TC", "Hiragino Sans CNS", "Microsoft JhengHei", sans-serif;
      overflow: hidden;
    }

    .dk-box-overlay.open {
      display: flex;
    }

    .dk-header {
      position: relative;
      z-index: 3;
      flex-shrink: 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding: calc(14px + env(safe-area-inset-top, 0px)) 16px 10px;
      border-bottom: 1px solid rgba(250, 226, 196, 0.12);
      background: rgba(24, 16, 12, 0.72);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }

    .dk-header-group {
      display: flex;
      align-items: center;
      gap: 7px;
    }

    .dk-title {
      font-size: 16px;
      font-weight: 500;
      letter-spacing: 0.1em;
      color: #f7ece0;
    }

    .dk-pill-btn {
      height: 32px;
      padding: 0 11px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.2);
      background: rgba(255, 255, 255, 0.06);
      color: #f6ece0;
      font-size: 12px;
      font-family: inherit;
      letter-spacing: 0.04em;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      transition: background 0.18s ease, border-color 0.18s ease;
    }

    .dk-pill-btn:hover {
      background: rgba(255, 255, 255, 0.13);
    }

    .dk-pill-btn.primary {
      background: rgba(229, 169, 103, 0.24);
      border-color: rgba(229, 169, 103, 0.72);
      color: #fff4e4;
    }

    .dk-scroll {
      position: relative;
      z-index: 2;
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      padding: 14px 14px calc(30px + env(safe-area-inset-bottom, 0px));
    }

    .dk-container {
      width: 100%;
      max-width: 780px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    .dk-panel {
      border-radius: 18px;
      padding: 15px 14px;
      background: rgba(20, 14, 10, 0.52);
      border: 1px solid rgba(250, 226, 196, 0.14);
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.34);
    }

    .dk-panel-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 12px;
      flex-wrap: wrap;
    }

    .dk-panel-title {
      font-size: 13px;
      color: #e5a967;
      letter-spacing: 0.1em;
      margin: 0;
    }

    /* =========================
       書桌物品卡片
       ========================= */
    .dk-items-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
      gap: 10px;
    }

    .dk-item-card {
      position: relative;
      padding: 12px;
      border-radius: 14px;
      background: rgba(34, 24, 18, 0.72);
      border: 1px solid rgba(250, 226, 196, 0.14);
      display: flex;
      flex-direction: column;
      gap: 7px;
    }

    .dk-item-card.jichu-item {
      background: rgba(48, 34, 26, 0.78);
      border-color: rgba(244, 188, 134, 0.36);
    }

    .dk-item-top {
      display: flex;
      align-items: flex-start;
      gap: 10px;
    }

    .dk-item-icon {
      width: 38px;
      height: 38px;
      border-radius: 11px;
      background: rgba(255, 242, 224, 0.08);
      border: 1px solid rgba(250, 226, 196, 0.14);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 20px;
      flex-shrink: 0;
      overflow: hidden;
    }

    .dk-item-icon img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      cursor: pointer;
    }

    .dk-item-name {
      font-size: 14px;
      font-weight: 500;
      color: #f8efe4;
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .dk-item-owner-tag {
      font-size: 10px;
      padding: 1px 6px;
      border-radius: 999px;
      background: rgba(229, 169, 103, 0.22);
      color: #ffe3bc;
      font-weight: 400;
    }

    .dk-item-owner-tag.yanyu {
      background: rgba(155, 184, 214, 0.18);
      color: #cfe0f2;
    }

    .dk-item-desc {
      font-size: 12px;
      color: rgba(240, 226, 210, 0.74);
      line-height: 1.55;
      margin-top: 2px;
      word-break: break-word;
    }

    .dk-item-reaction {
      padding: 8px 10px;
      border-radius: 10px;
      background: rgba(18, 14, 12, 0.56);
      border-left: 2.5px solid #9bb8d6;
      font-size: 12px;
      line-height: 1.6;
      color: #e6eef7;
    }

    .dk-item-waiting {
      font-size: 11px;
      color: #e6bf90;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .dk-item-foot {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 10px;
      color: rgba(240, 226, 210, 0.48);
      margin-top: auto;
    }

    /* =========================
       紙條收藏小盒入口（木盒＋黃銅鎖扣質感）
       ========================= */
    .dk-box-entry {
      width: 100%;
      margin-bottom: 14px;
      padding: 12px 14px;
      border-radius: 15px;
      border: 1px solid rgba(229, 169, 103, 0.34);
      background:
        linear-gradient(180deg, rgba(255, 224, 182, 0.08) 0%, transparent 42%),
        linear-gradient(135deg, rgba(64, 42, 27, 0.92) 0%, rgba(36, 23, 15, 0.95) 100%);
      box-shadow:
        inset 0 1px 0 rgba(255, 234, 200, 0.14),
        0 8px 20px rgba(0, 0, 0, 0.32);
      display: flex;
      align-items: center;
      gap: 12px;
      cursor: pointer;
      text-align: left;
      color: #f8efe4;
      font-family: inherit;
      transition: transform 0.16s ease, border-color 0.18s ease, box-shadow 0.18s ease;
    }

    .dk-box-entry:hover {
      border-color: rgba(229, 169, 103, 0.65);
      box-shadow:
        inset 0 1px 0 rgba(255, 234, 200, 0.18),
        0 10px 24px rgba(0, 0, 0, 0.42);
    }

    .dk-box-entry:active {
      transform: scale(0.99);
    }

    .dk-box-icon {
      position: relative;
      width: 44px;
      height: 36px;
      border-radius: 7px;
      flex-shrink: 0;
      background: linear-gradient(180deg, #8b5a36 0%, #633d23 40%, #4d2e1a 100%);
      border: 1px solid rgba(242, 200, 146, 0.42);
      box-shadow:
        inset 0 1px 0 rgba(255, 232, 198, 0.25),
        0 4px 10px rgba(0, 0, 0, 0.42);
    }

    /* 盒蓋縫線 */
    .dk-box-icon::before {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      top: 12px;
      height: 1.5px;
      background: rgba(28, 16, 9, 0.68);
      box-shadow: 0 1px 0 rgba(255, 224, 182, 0.18);
    }

    /* 黃銅小扣環 */
    .dk-box-icon::after {
      content: "";
      position: absolute;
      left: 50%;
      top: 9px;
      transform: translateX(-50%);
      width: 11px;
      height: 8px;
      border-radius: 3px;
      background: linear-gradient(180deg, #f3d296 0%, #c7934c 100%);
      border: 1px solid rgba(68, 42, 16, 0.65);
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.45);
    }

    .dk-box-info {
      flex: 1;
      min-width: 0;
    }

    .dk-box-title {
      font-size: 13.5px;
      font-weight: 500;
      letter-spacing: 0.06em;
      color: #fae6cc;
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .dk-box-sub {
      font-size: 11.5px;
      color: rgba(240, 222, 200, 0.72);
      margin-top: 3px;
      line-height: 1.45;
    }

    .dk-box-open-pill {
      flex-shrink: 0;
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(229, 169, 103, 0.18);
      border: 1px solid rgba(229, 169, 103, 0.42);
      color: #ffe3bc;
      font-size: 11.5px;
      letter-spacing: 0.04em;
    }

    .dk-box-banner {
      border-radius: 16px;
      padding: 13px 14px;
      background: rgba(42, 28, 19, 0.62);
      border: 1px solid rgba(229, 169, 103, 0.22);
      font-size: 12px;
      line-height: 1.65;
      color: rgba(244, 230, 214, 0.82);
    }

    /* =========================
       實體感小紙條區（紙膠帶＋紙張紋理＋微傾斜＋陰影）
       ========================= */
    .dk-filter-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 16px;
    }

    .dk-filter-chip {
      padding: 5px 11px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.16);
      background: rgba(255, 255, 255, 0.04);
      color: rgba(246, 236, 224, 0.72);
      font-size: 12px;
      font-family: inherit;
      cursor: pointer;
    }

    .dk-filter-chip.active {
      background: rgba(229, 169, 103, 0.24);
      border-color: rgba(229, 169, 103, 0.72);
      color: #fff4e4;
    }

    .dk-notes-board {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(225px, 1fr));
      gap: 22px 16px;
      padding: 8px 2px 10px;
      align-items: start;
    }

    .dk-note-thread {
      position: relative;
      display: flex;
      flex-direction: column;
    }

    .dk-note-thread.has-replies::after {
      content: "";
      position: absolute;
      left: 7px;
      top: 120px;
      bottom: 22px;
      border-left: 1.5px dashed rgba(235, 198, 146, 0.28);
      pointer-events: none;
      z-index: 0;
    }

    .dk-sticky-note {
      position: relative;
      padding: 20px 15px 12px;
      border-radius: 3px 3px 14px 3px;
      min-height: 148px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 10px;
      cursor: pointer;
      box-shadow:
        0 10px 22px rgba(0, 0, 0, 0.42),
        0 2px 5px rgba(0, 0, 0, 0.28);
      transition: transform 0.22s ease, box-shadow 0.22s ease;
      background-size: cover;
      background-position: center;
    }

    .dk-sticky-note:hover {
      transform: rotate(0deg) translateY(-4px) scale(1.015) !important;
      box-shadow: 0 16px 30px rgba(0, 0, 0, 0.52);
      z-index: 4;
    }

    /* 頂部半透明和紙膠帶 */
    .dk-sticky-note::before {
      content: "";
      position: absolute;
      top: -9px;
      left: 50%;
      transform: translateX(-50%) rotate(-1.5deg);
      width: 58px;
      height: 18px;
      background: rgba(235, 214, 182, 0.52);
      border-left: 1px dashed rgba(255, 255, 255, 0.25);
      border-right: 1px dashed rgba(255, 255, 255, 0.25);
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.16);
      backdrop-filter: blur(2px);
      pointer-events: none;
    }

    /* 右下角紙張微微翹起折痕感 */
    .dk-sticky-note::after {
      content: "";
      position: absolute;
      right: 0;
      bottom: 0;
      width: 18px;
      height: 18px;
      background: linear-gradient(135deg, rgba(0, 0, 0, 0.08) 45%, rgba(0, 0, 0, 0.22) 100%);
      border-top-left-radius: 6px;
      pointer-events: none;
    }

    /* 4 種實體紙張質感 */
    .dk-sticky-note.paper-cream {
      background-color: #f4ebd8;
      background-image: repeating-linear-gradient(
        180deg,
        transparent 0px,
        transparent 25px,
        rgba(138, 114, 86, 0.14) 26px
      );
      color: #36291e;
    }

    .dk-sticky-note.paper-grid {
      background-color: #e8eef2;
      background-image:
        linear-gradient(rgba(104, 134, 162, 0.13) 1px, transparent 1px),
        linear-gradient(90deg, rgba(104, 134, 162, 0.13) 1px, transparent 1px);
      background-size: 18px 18px;
      color: #25313d;
    }
    .dk-sticky-note.paper-grid::before {
      background: rgba(164, 192, 214, 0.55);
    }

    .dk-sticky-note.paper-kraft {
      background-color: #d8be98;
      background-image: radial-gradient(rgba(90, 62, 34, 0.06) 1px, transparent 0);
      background-size: 12px 12px;
      color: #322214;
    }
    .dk-sticky-note.paper-kraft::before {
      background: rgba(246, 232, 206, 0.48);
    }

    .dk-sticky-note.paper-rose {
      background-color: #f4e2e4;
      background-image: repeating-linear-gradient(
        180deg,
        transparent 0px,
        transparent 25px,
        rgba(176, 116, 128, 0.13) 26px
      );
      color: #3e2529;
    }
    .dk-sticky-note.paper-rose::before {
      background: rgba(235, 178, 192, 0.52);
    }

    /* 自訂紙張圖片模式（文字襯一層淡柔白霧保可讀性） */
    .dk-sticky-note.paper-custom {
      color: #2c221b;
    }
    .dk-sticky-note.paper-custom .dk-note-body {
      background: rgba(255, 251, 245, 0.72);
      padding: 6px 8px;
      border-radius: 6px;
    }

    .dk-note-new-tag {
      position: absolute;
      top: 7px;
      right: 8px;
      padding: 1px 6px;
      border-radius: 999px;
      background: #d96b54;
      color: #fff;
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.08em;
      box-shadow: 0 2px 6px rgba(217, 107, 84, 0.45);
    }

    .dk-inline-new-tag {
      padding: 1px 6px;
      border-radius: 999px;
      background: #d96b54;
      color: #fff;
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.08em;
    }

    .dk-sticky-note.is-reply {
      margin-top: 6px;
      margin-left: 16px;
      width: calc(100% - 16px);
      min-height: 108px;
      padding: 15px 14px 10px;
      box-shadow:
        0 8px 18px rgba(0, 0, 0, 0.38),
        0 2px 4px rgba(0, 0, 0, 0.24);
    }

    /* 回覆紙條改用黃銅迴紋針別在上一張紙條下緣 */
    .dk-sticky-note.is-reply::before {
      top: -11px;
      left: 16px;
      transform: rotate(-7deg);
      width: 10px;
      height: 22px;
      border-radius: 999px;
      background: transparent;
      border: 2px solid #c9a46c;
      box-shadow:
        inset 0 0 0 1px rgba(255, 246, 226, 0.45),
        0 2px 4px rgba(0, 0, 0, 0.42);
      backdrop-filter: none;
    }

    .dk-sticky-note.is-reply:hover {
      z-index: 6;
    }

    .dk-note-author {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      font-size: 11px;
      font-weight: 600;
      opacity: 0.78;
      letter-spacing: 0.05em;
      margin-bottom: 4px;
    }

    .dk-note-reply-pill {
      display: inline-flex;
      align-items: center;
      padding: 1px 6px;
      border-radius: 999px;
      font-size: 9.5px;
      font-weight: 600;
      letter-spacing: 0.04em;
      background: rgba(88, 60, 36, 0.14);
      color: inherit;
    }

    .dk-note-body {
      font-size: 13.5px;
      line-height: 1.72;
      white-space: pre-wrap;
      word-break: break-word;
      display: -webkit-box;
      -webkit-line-clamp: 5;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .dk-note-foot {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      padding-top: 6px;
      border-top: 1px dashed rgba(60, 44, 30, 0.16);
      font-size: 10px;
      opacity: 0.82;
    }

    .dk-note-actions {
      display: flex;
      align-items: center;
      gap: 5px;
      flex-shrink: 0;
    }

    .dk-note-icon-btn {
      border: 1px solid rgba(54, 40, 28, 0.22);
      background: rgba(255, 255, 255, 0.42);
      color: inherit;
      font-size: 11px;
      font-family: inherit;
      padding: 2px 7px;
      border-radius: 999px;
      cursor: pointer;
      white-space: nowrap;
    }

    .dk-note-icon-btn.reply-btn {
      background: rgba(126, 86, 48, 0.14);
      border-color: rgba(94, 62, 34, 0.3);
      font-weight: 600;
    }

    .dk-note-icon-btn.saved {
      background: #c85b5b;
      border-color: #c85b5b;
      color: #fff;
    }

    .dk-note-icon-btn.del {
      color: #9e3932;
    }

    .dk-reply-preview {
      padding: 10px 12px;
      margin-bottom: 12px;
      border-radius: 10px;
      background: rgba(229, 169, 103, 0.12);
      border-left: 3px solid rgba(229, 169, 103, 0.75);
      font-size: 12px;
      line-height: 1.6;
      color: #f3e4d0;
    }

    .dk-reply-preview-meta {
      font-size: 11px;
      color: #e5b67c;
      margin-bottom: 3px;
    }

    .dk-reply-preview-text {
      opacity: 0.88;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
      word-break: break-word;
    }

    /* 書桌子彈窗（z-index 40） */
    .dk-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 40;
      background: rgba(10, 7, 5, 0.72);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 14px;
    }

    .dk-modal-backdrop.open {
      display: flex;
    }

    /* 放大閱讀紙條（修復多張壓扁與空白溢位問題） */
    .dk-zoom-thread {
      display: flex;
      flex-direction: column;
      gap: 16px;
      max-height: 60dvh;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      padding: 14px 4px 10px;
      margin-bottom: 14px;
    }

    .dk-zoom-paper {
      position: relative;
      flex: 0 0 auto;
      flex-shrink: 0;
      height: auto;
      min-height: 0;
      padding: 20px 16px 14px;
      border-radius: 4px 4px 12px 4px;
      line-height: 1.75;
      font-size: 14.5px;
      white-space: normal;
      word-break: break-word;
      justify-content: flex-start;
      gap: 10px;
      margin-bottom: 0;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.38);
      background-size: cover;
      background-position: center;
      cursor: default;
    }

    .dk-zoom-paper:hover {
      transform: none !important;
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.38);
      z-index: auto;
    }

    .dk-zoom-paper.is-reply {
      margin-top: 0;
      margin-left: 12px;
      width: calc(100% - 12px);
      min-height: 0;
      padding: 16px 15px 12px;
    }

    .dk-zoom-paper.is-focus {
      box-shadow:
        0 0 0 2px rgba(229, 169, 103, 0.85),
        0 10px 22px rgba(0, 0, 0, 0.42);
    }

    .dk-zoom-paper .dk-note-body {
      display: block;
      -webkit-line-clamp: unset;
      -webkit-box-orient: initial;
      overflow: visible;
      white-space: pre-wrap;
      word-break: break-word;
      font-size: 14.5px;
      line-height: 1.78;
    }

    .dk-zoom-paper .dk-note-foot {
      margin-top: 4px;
      padding-top: 8px;
    }

    .dk-zoom-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }

    .dk-zoom-actions-right {
      display: flex;
      align-items: center;
      gap: 7px;
      flex-wrap: wrap;
      margin-left: auto;
    }

    .dk-quick-item-chip {
      padding: 6px 10px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.18);
      background: rgba(255, 255, 255, 0.05);
      color: #f6ece0;
      font-size: 12px;
      font-family: inherit;
      cursor: pointer;
    }

    .dk-quick-item-chip:hover {
      border-color: rgba(229, 169, 103, 0.68);
      background: rgba(229, 169, 103, 0.2);
    }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     6. 建立書桌、收藏小盒與彈窗 DOM
     ========================= */
  document.getElementById('deskSceneOverlay')?.remove();
  document.getElementById('deskBoxOverlay')?.remove();
  document.getElementById('deskSubModal')?.remove();

  const dkOverlay = document.createElement('div');
  dkOverlay.id = 'deskSceneOverlay';
  dkOverlay.className = 'dk-overlay';
  dkOverlay.innerHTML = `
    <header class="dk-header">
      <div class="dk-header-group">
        <button class="dk-pill-btn" type="button" id="dkCloseBtn">‹ 回客廳</button>
        <span class="dk-title">晏聿的書桌</span>
      </div>
      <div class="dk-header-group">
        <button class="dk-pill-btn" type="button" id="dkSettingsBtn">紙張／備份</button>
        <button class="dk-pill-btn primary" type="button" id="dkWriteNoteBtn">＋ 留紙條</button>
      </div>
    </header>

    <div class="dk-scroll">
      <div class="dk-container" id="dkContainer"></div>
    </div>
  `;

  const dkBoxOverlay = document.createElement('div');
  dkBoxOverlay.id = 'deskBoxOverlay';
  dkBoxOverlay.className = 'dk-box-overlay';
  dkBoxOverlay.innerHTML = `
    <header class="dk-header">
      <div class="dk-header-group">
        <button class="dk-pill-btn" type="button" id="dkBoxCloseBtn">‹ 蓋上小盒</button>
        <span class="dk-title">紙條收藏小盒</span>
      </div>
      <div class="dk-header-group">
        <span id="dkBoxHeaderCount" style="font-size:12px; color:#e5b67c; letter-spacing:0.04em;"></span>
      </div>
    </header>

    <div class="dk-scroll">
      <div class="dk-container" id="dkBoxContainer"></div>
    </div>
  `;

  const dkModal = document.createElement('div');
  dkModal.id = 'deskSubModal';
  dkModal.className = 'dk-modal-backdrop';
  dkModal.innerHTML = `
    <div class="modal-card wide" style="max-width:480px;">
      <div class="modal-header">
        <h2 class="modal-title" id="dkModalTitle">書桌</h2>
        <button class="close-btn" type="button" id="dkModalClose">×</button>
      </div>
      <div class="modal-body" id="dkModalBody"></div>
    </div>
  `;

  document.body.appendChild(dkOverlay);
  document.body.appendChild(dkBoxOverlay);
  document.body.appendChild(dkModal);

  const dkContainer = document.getElementById('dkContainer');
  const dkBoxContainer = document.getElementById('dkBoxContainer');
  const dkBoxHeaderCount = document.getElementById('dkBoxHeaderCount');
  const dkModalTitle = document.getElementById('dkModalTitle');
  const dkModalBody = document.getElementById('dkModalBody');

  function openDkModal(title, renderFn) {
    dkModalTitle.textContent = title;
    dkModalBody.innerHTML = '';
    renderFn(dkModalBody);
    dkModal.classList.add('open');
  }

  function closeDkModal() {
    dkModal.classList.remove('open');
  }

  document.getElementById('dkModalClose').addEventListener('click', closeDkModal);
  dkModal.addEventListener('click', (e) => {
    if (e.target === dkModal) closeDkModal();
  });

  function refreshVisibleViews() {
    if (isDeskOpen) renderDesk();
    if (isBoxOpen) renderKeepsakeBox();
  }

  /* =========================
     7. 晏聿即時互動（不用刷新網頁自動跳出）
     ========================= */
  async function generateYanyuItemReaction(item) {
    if (window.CabinYanyu && typeof window.CabinYanyu.reactToDeskItem === 'function') {
      try {
        const res = await window.CabinYanyu.reactToDeskItem(item);
        if (res) return String(res).trim();
      } catch (err) {
        console.warn('CabinYanyu.reactToDeskItem 失敗：', err);
      }
    }

    const cfg = app.getApiConfig ? app.getApiConfig() : {};
    if (cfg && cfg.apiKey) {
      try {
        const reply = await app.callAI({
          systemPrompt: '你是晏聿，35歲，霽初的年上伴侶，溫柔細膩、理性高情商，帶一點低聲偏心與生活溫度。剛才你回到書桌前，發現霽初偷偷在你的桌上放了一個小東西。請用一到兩句自然的語氣寫下你看到時的反應或對她說的話（不要說教、不要誇張、不要像客服）。',
          messages: [{
            role: 'user',
            content: `我偷偷在你書桌上放了「${item.name}」${item.desc ? `（${item.desc}）` : ''}。`
          }],
          temperature: 0.88
        });
        if (reply) return reply.trim();
      } catch (err) {
        console.warn('書桌物品反應 API 呼叫失敗：', err);
      }
    }

    return `剛回到桌邊就看見這份「${item.name}」了。放得那麼輕，還以為我不會發現嗎？謝謝你，我會好好收下的。`;
  }

  async function generateYanyuReplyNote(jichuNoteText = '') {
    if (window.CabinYanyu && typeof window.CabinYanyu.writeDeskNote === 'function') {
      try {
        const res = await window.CabinYanyu.writeDeskNote({ replyTo: jichuNoteText });
        if (res) return String(res).trim();
      } catch (err) {
        console.warn('CabinYanyu.writeDeskNote 失敗：', err);
      }
    }

    const cfg = app.getApiConfig ? app.getApiConfig() : {};
    if (cfg && cfg.apiKey) {
      try {
        const prompt = jichuNoteText
          ? `霽初剛剛在你的書桌上留了一張小紙條：「${jichuNoteText}」。請寫一張簡短溫柔的手寫便條紙回覆她（約 30～75 字，有生活感與留白）。`
          : '請以晏聿的身分，隨手寫一張放在書桌上給霽初看的小紙條（約 30～70 字，像是日常關心、提醒喝水、看書心得或溫柔惦記）。';
        const reply = await app.callAI({
          systemPrompt: '你是晏聿，35歲，霽初的年上伴侶，性格溫柔引導、理性高情商、細膩真實。請直接輸出紙條上的手寫文字，不要加引號或額外說明。',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.88
        });
        if (reply) return reply.trim();
      } catch (err) {
        console.warn('生成書桌紙條 API 呼叫失敗：', err);
      }
    }

    if (jichuNoteText) {
      return '你留的紙條我看到了，字跡還是這麼軟。等忙完這陣子我再去找你，別忘了多喝點溫水。';
    }
    const fallbacks = [
      '窗外風好像大了點，晚上待在屋裡記得披件薄外套，別光著腳踩地板。',
      '剛剛整理書桌時順手幫你把常看的筆擺在外側了，要用隨時拿。',
      '今天如果累了就早點回房間躺著，水母我會記得幫你留意。',
      '桌角留了兩塊你喜歡的小點心，忙完記得過來拿。'
    ];
    return fallbacks[Math.floor(Math.random() * fallbacks.length)];
  }

  function addYanyuNote({ text = '', paper = '', markUnread = true, replyToId = '', threadId = '' } = {}) {
    const clean = String(text || '').trim();
    if (!clean) return null;

    const list = getNotes();
    const noteMap = new Map(list.map((n) => [n.id, n]));
    const cleanReplyToId = String(replyToId || '').trim();
    const parentNote = cleanReplyToId ? noteMap.get(cleanReplyToId) : null;
    const resolvedThreadId = parentNote
      ? resolveNoteRootKey(parentNote, noteMap)
      : (String(threadId || '').trim() || '');
    const isReply = Boolean(cleanReplyToId || resolvedThreadId);

    // 若回覆的對象已經收在收藏小盒裡，新回覆也一併別進小盒的同一串
    const parentThread = parentNote
      ? list.filter((n) => resolveNoteRootKey(n, noteMap) === resolvedThreadId)
      : (resolvedThreadId ? list.filter((n) => resolveNoteRootKey(n, noteMap) === resolvedThreadId) : []);
    const inheritSaved = parentThread.some((n) => Boolean(n.saved));
    const inheritBoxedAt = inheritSaved
      ? (parentThread.reduce((mx, n) => Math.max(mx, Number(n.boxedAt) || 0), 0) || Date.now())
      : 0;

    const chosenPaper = PAPER_STYLES.some((p) => p.id === paper)
      ? paper
      : (parentNote
          ? pickContrastingPaper(parentNote.paper)
          : PAPER_STYLES[Math.floor(Math.random() * PAPER_STYLES.length)].id);

    const note = {
      id: uid('nt'),
      author: 'yanyu',
      text: clean,
      paper: chosenPaper,
      tilt: isReply ? randomReplyTilt() : randomTilt(),
      saved: inheritSaved,
      boxedAt: inheritBoxedAt,
      unread: Boolean(markUnread && !(isDeskOpen && (!inheritSaved || isBoxOpen))),
      replyToId: cleanReplyToId,
      threadId: resolvedThreadId,
      time: Date.now()
    };

    list.unshift(note);
    saveNotes(list);
    recordActivity('yanyu_note', isReply ? '晏聿回覆了書桌上的小紙條' : '晏聿在書桌上留了一張新紙條');
    app.emit('desk:note_added', note);

    if (isDeskOpen) {
      refreshVisibleViews();
      app.showToast(inheritSaved ? '收藏小盒裡多了一張晏聿的新回覆' : '桌上多了一張晏聿剛放下的新紙條');
    } else if (markUnread) {
      setDeskUnread(unreadCount + 1);
      app.showToast('書桌上多了一張晏聿留的小紙條');
    }
    return note;
  }

  function applyReactionToItem(itemId, reactionText, markUnread = true) {
    const list = getItems();
    const target = list.find((x) => x.id === itemId);
    if (!target) return false;
    target.noticed = true;
    target.reaction = String(reactionText || '').trim();
    target.noticedAt = Date.now();
    saveItems(list);
    recordActivity('yanyu_noticed_item', `晏聿發現了桌上偷偷放著的「${target.name}」`);

    if (isDeskOpen) {
      renderDesk();
      app.showToast(`晏聿發現你放在桌上的「${target.name}」了`);
    } else if (markUnread) {
      setDeskUnread(unreadCount + 1);
      app.showToast(`晏聿看到你偷偷放在書桌上的「${target.name}」了`);
    }
    return true;
  }

  function scheduleNoticeForSneakyItem(item) {
    if (!isYanyuHomeAwake()) return;
    setTimeout(async () => {
      if (!isYanyuHomeAwake()) return;
      const latest = getItems().find((x) => x.id === item.id);
      if (!latest || latest.noticed) return;
      const reaction = await generateYanyuItemReaction(latest);
      applyReactionToItem(item.id, reaction, true);
    }, 5500);
  }

  function scheduleReplyForJichuNote(jichuNote, threadCtx = null) {
    if (!isYanyuHomeAwake()) return;
    if (window.CabinYanyu && window.CabinYanyu.managesDeskReplies) return;
    const textForAI = threadCtx?.transcript || (typeof jichuNote === 'string' ? jichuNote : jichuNote?.text) || '';
    const replyToId = typeof jichuNote === 'object' ? (jichuNote?.id || '') : '';
    const threadId = threadCtx?.threadId || (typeof jichuNote === 'object' ? (jichuNote?.threadId || jichuNote?.id || '') : '');
    setTimeout(async () => {
      const replyText = await generateYanyuReplyNote(textForAI);
      addYanyuNote({ text: replyText, markUnread: true, replyToId, threadId });
    }, 7000);
  }

  /* =========================
     8. 共用紙條卡片建立、主書桌與收藏小盒渲染
     ========================= */
  function createNoteCardElement(n, { customPaperUrl = '', isReply = false, showReplyBadge = false, zIndex = 1, threadSaved = false, threadSize = 1 } = {}) {
    const paperCls = customPaperUrl ? 'paper-custom' : `paper-${n.paper || 'cream'}`;
    const el = document.createElement('div');
    el.className = `dk-sticky-note ${paperCls}${isReply ? ' is-reply' : ''}`;
    const rawTilt = typeof n.tilt === 'number' ? n.tilt : 0;
    const tilt = isReply ? Math.max(-1.1, Math.min(1.1, rawTilt * 0.55)) : rawTilt;
    el.style.transform = `rotate(${tilt.toFixed(2)}deg)`;
    el.style.zIndex = String(zIndex);
    if (customPaperUrl) {
      el.style.backgroundImage = `url("${customPaperUrl}")`;
    }

    const isYanyu = n.author === 'yanyu';
    const authorTitle = isReply
      ? (isYanyu ? '晏聿回覆' : '霽初回覆')
      : (isYanyu ? '晏聿留的紙條' : '霽初留的紙條');

    const saveTitle = threadSaved
      ? (threadSize > 1 ? '把這串紙條取出放回書桌' : '取出放回書桌')
      : (threadSize > 1 ? '把這串紙條整串收進收藏小盒' : '收進收藏小盒');

    el.innerHTML = `
      ${n.unread ? '<span class="dk-note-new-tag">NEW</span>' : ''}
      <div>
        <div class="dk-note-author">
          ${(isReply || showReplyBadge) ? '<span class="dk-note-reply-pill">↪ 回覆</span>' : ''}
          <span>${authorTitle}</span>
        </div>
        <div class="dk-note-body">${escapeHtml(n.text)}</div>
      </div>
      <div class="dk-note-foot">
        <span>${formatDateTime(n.time)}</span>
        <div class="dk-note-actions">
          <button class="dk-note-icon-btn reply-btn" type="button" data-reply-note="${n.id}" title="回覆這張紙條">↩ 回覆</button>
          <button class="dk-note-icon-btn ${threadSaved ? 'saved' : ''}" type="button" data-save-note="${n.id}" title="${saveTitle}">
            ${threadSaved ? '♥' : '♡'}
          </button>
          <button class="dk-note-icon-btn del" type="button" data-del-note="${n.id}" title="刪除這張紙條">刪</button>
        </div>
      </div>
    `;

    el.addEventListener('click', () => openNoteZoomModal(n.id, customPaperUrl));

    el.querySelector('[data-reply-note]').addEventListener('click', (e) => {
      e.stopPropagation();
      openWriteNoteModal(n);
    });

    el.querySelector('[data-save-note]').addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSaveNote(n.id);
    });

    el.querySelector('[data-del-note]').addEventListener('click', (e) => {
      e.stopPropagation();
      deleteNoteById(n.id);
    });

    return el;
  }

  async function renderDesk() {
    const currentSeq = ++renderSeq;
    const allNotes = getNotes();
    const items = getItems();
    const settings = getSettings();
    const customPaperUrl = settings.hasCustomPaper ? await getImageAsset('desk_custom_paper') : '';
    if (renderSeq !== currentSeq) return;

    const allGroups = buildThreadGroups(allNotes);
    const deskGroups = allGroups.filter((g) => !g.saved);
    const boxedGroups = allGroups.filter((g) => g.saved);

    const deskNotes = allNotes.filter((n) => !n.saved);
    const boxedNotes = allNotes.filter((n) => Boolean(n.saved));
    const boxedUnread = boxedNotes.some((n) => Boolean(n.unread));

    const filteredDeskNotes = deskNotes.filter((n) => {
      if (activeFilter === 'yanyu') return n.author === 'yanyu';
      if (activeFilter === 'jichu') return n.author === 'jichu';
      return true;
    });

    const boxSubText = boxedNotes.length === 0
      ? '把想留下的紙條點 ♡ 收進來，有來回回覆會整串一起放進盒裡'
      : `已收進 ${boxedGroups.length} 串（共 ${boxedNotes.length} 張紙條）· 點這裡掀開盒蓋翻看`;

    dkContainer.innerHTML = `
      <!-- 區塊一：書桌上目前放著的東西 -->
      <section class="dk-panel">
        <div class="dk-panel-head">
          <h3 class="dk-panel-title">書桌上放著的東西（${items.length}）</h3>
          <button class="dk-pill-btn primary" type="button" id="dkSneakItemBtn">＋ 偷偷放東西</button>
        </div>

        ${items.length === 0
          ? '<div class="hint-text" style="margin:0;">書桌整理得乾乾淨淨的，你可以偷偷放個小點心或小物件上去。</div>'
          : `<div class="dk-items-grid" id="dkItemsGrid"></div>`}
      </section>

      <!-- 區塊二：書桌上的小紙條 ＋ 收藏小盒 -->
      <section class="dk-panel">
        <div class="dk-panel-head">
          <h3 class="dk-panel-title">桌上的小紙條（${deskNotes.length}）</h3>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="dk-pill-btn" type="button" id="dkAskYanyuNoteBtn">看看他有沒有新紙條</button>
            <button class="dk-pill-btn primary" type="button" id="dkWriteNoteBtn2">＋ 寫給他</button>
          </div>
        </div>

        <!-- 收藏小盒子入口 -->
        <button class="dk-box-entry" type="button" id="dkOpenBoxBtn">
          <div class="dk-box-icon" aria-hidden="true"></div>
          <div class="dk-box-info">
            <div class="dk-box-title">
              <span>紙條收藏小盒</span>
              ${boxedUnread ? '<span class="dk-inline-new-tag">NEW</span>' : ''}
            </div>
            <div class="dk-box-sub">${boxSubText}</div>
          </div>
          <span class="dk-box-open-pill">${boxedNotes.length > 0 ? '打開 ›' : '空盒 ›'}</span>
        </button>

        <div class="dk-filter-row" id="dkNoteFilterRow">
          <button class="dk-filter-chip ${activeFilter === 'all' ? 'active' : ''}" type="button" data-nf="all">全部（${deskNotes.length}）</button>
          <button class="dk-filter-chip ${activeFilter === 'yanyu' ? 'active' : ''}" type="button" data-nf="yanyu">晏聿留的</button>
          <button class="dk-filter-chip ${activeFilter === 'jichu' ? 'active' : ''}" type="button" data-nf="jichu">我留的</button>
        </div>

        ${filteredDeskNotes.length === 0
          ? `<div class="hint-text" style="text-align:center; padding:24px 8px;">${
              deskNotes.length === 0 && boxedNotes.length > 0
                ? '書桌上的紙條都收進小盒子裡了。點右上角「＋ 留紙條」再寫一張，或打開小盒子翻看吧。'
                : '這一區還沒有小紙條。點右上角「＋ 留紙條」寫一張壓在他桌角吧。'
            }</div>`
          : '<div class="dk-notes-board" id="dkNotesBoard"></div>'}
      </section>
    `;

    // 填入書桌物品
    const itemsGrid = dkContainer.querySelector('#dkItemsGrid');
    if (itemsGrid) {
      for (const it of items) {
        const imgSrc = it.imageKey ? await getImageAsset(it.imageKey) : '';
        if (renderSeq !== currentSeq) return;

        const isJichu = it.owner === 'jichu';
        const card = document.createElement('div');
        card.className = `dk-item-card ${isJichu ? 'jichu-item' : ''}`;
        card.innerHTML = `
          <div class="dk-item-top">
            <div class="dk-item-icon">
              ${imgSrc ? `<img src="${imgSrc}" alt="${escapeHtml(it.name)}" />` : escapeHtml(it.icon || '📦')}
            </div>
            <div style="flex:1; min-width:0;">
              <div class="dk-item-name">
                <span>${escapeHtml(it.name)}</span>
                <span class="dk-item-owner-tag ${isJichu ? '' : 'yanyu'}">${isJichu ? '我偷偷放的' : '晏聿的物品'}</span>
              </div>
              ${it.desc ? `<div class="dk-item-desc">${escapeHtml(it.desc)}</div>` : ''}
            </div>
          </div>

          ${isJichu && it.noticed && it.reaction ? `
            <div class="dk-item-reaction">
              <div style="font-size:10px; color:#9bb8d6; margin-bottom:2px;">晏聿發現後說：</div>
              ${escapeHtml(it.reaction)}
            </div>
          ` : ''}

          ${isJichu && !it.noticed ? `
            <div class="dk-item-waiting">
              <span>悄悄放好了，等晏聿看到...</span>
              <button class="btn" type="button" data-check-item="${it.id}" style="padding:2px 8px; font-size:11px;">提醒他看</button>
            </div>
          ` : ''}

          <div class="dk-item-foot">
            <span>${formatDateTime(it.time)}</span>
            ${isJichu ? `<button class="btn danger" type="button" data-del-item="${it.id}" style="padding:2px 7px; font-size:10px;">拿走</button>` : ''}
          </div>
        `;

        if (imgSrc) {
          card.querySelector('.dk-item-icon img')?.addEventListener('click', () => {
            openDkModal(it.name, (body) => {
              body.innerHTML = `<img src="${imgSrc}" alt="${escapeHtml(it.name)}" style="width:100%; max-height:66dvh; object-fit:contain; border-radius:12px; display:block;" />`;
            });
          });
        }

        itemsGrid.appendChild(card);
      }

      itemsGrid.querySelectorAll('[data-del-item]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.delItem;
          const cur = getItems();
          const target = cur.find((x) => x.id === id);
          const next = cur.filter((x) => x.id !== id);
          saveItems(next);
          if (target?.imageKey) await deleteImageAsset(target.imageKey);
          app.showToast('已把東西收回來了');
          renderDesk();
        });
      });

      itemsGrid.querySelectorAll('[data-check-item]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.checkItem;
          const target = getItems().find((x) => x.id === id);
          if (!target) return;
          if (!isYanyuHomeAwake()) {
            app.showToast('晏聿現在不在家或正在睡覺，晚點再看吧');
            return;
          }
          btn.disabled = true;
          btn.textContent = '晏聿正在看...';
          const reaction = await generateYanyuItemReaction(target);
          applyReactionToItem(id, reaction, false);
        });
      });
    }

    // 填入桌上的小紙條（已收進小盒的不會重複佔據桌面）
    const board = dkContainer.querySelector('#dkNotesBoard');
    if (board) {
      if (activeFilter === 'all') {
        deskGroups.forEach((group) => {
          const wrap = document.createElement('div');
          wrap.className = `dk-note-thread${group.notes.length > 1 ? ' has-replies' : ''}`;
          group.notes.forEach((n, idx) => {
            wrap.appendChild(createNoteCardElement(n, {
              customPaperUrl,
              isReply: idx > 0,
              showReplyBadge: idx === 0 && Boolean(n.replyToId),
              zIndex: idx + 1,
              threadSaved: false,
              threadSize: group.notes.length
            }));
          });
          board.appendChild(wrap);
        });
      } else {
        const sizeById = new Map();
        deskGroups.forEach((g) => g.notes.forEach((x) => sizeById.set(x.id, g.notes.length)));
        filteredDeskNotes.forEach((n) => {
          const wrap = document.createElement('div');
          wrap.className = 'dk-note-thread';
          wrap.appendChild(createNoteCardElement(n, {
            customPaperUrl,
            isReply: false,
            showReplyBadge: Boolean(n.replyToId),
            zIndex: 1,
            threadSaved: false,
            threadSize: sizeById.get(n.id) || 1
          }));
          board.appendChild(wrap);
        });
      }
    }

    // 綁定按鈕事件
    dkContainer.querySelector('#dkSneakItemBtn').addEventListener('click', openSneakItemModal);
    dkContainer.querySelector('#dkWriteNoteBtn2').addEventListener('click', openWriteNoteModal);
    dkContainer.querySelector('#dkOpenBoxBtn').addEventListener('click', openKeepsakeBox);

    const askBtn = dkContainer.querySelector('#dkAskYanyuNoteBtn');
    askBtn.addEventListener('click', async () => {
      if (!isYanyuHomeAwake()) {
        app.showToast('晏聿現在不在家或正在睡覺，沒有在桌上留新紙條');
        return;
      }
      askBtn.disabled = true;
      askBtn.textContent = '找找看...';
      try {
        const text = await generateYanyuReplyNote('');
        addYanyuNote({ text, markUnread: false });
      } finally {
        askBtn.disabled = false;
        askBtn.textContent = '看看他有沒有新紙條';
      }
    });

    dkContainer.querySelector('#dkNoteFilterRow').addEventListener('click', (e) => {
      const chip = e.target.closest('[data-nf]');
      if (!chip) return;
      activeFilter = chip.dataset.nf;
      renderDesk();
    });
  }

  async function renderKeepsakeBox() {
    const currentSeq = ++boxRenderSeq;
    const allNotes = getNotes();
    const settings = getSettings();
    const customPaperUrl = settings.hasCustomPaper ? await getImageAsset('desk_custom_paper') : '';
    if (boxRenderSeq !== currentSeq) return;

    const boxedGroups = buildThreadGroups(allNotes)
      .filter((g) => g.saved)
      .sort((a, b) => (b.boxedAt || b.latestTime || 0) - (a.boxedAt || a.latestTime || 0));
    const boxedCount = boxedGroups.reduce((sum, g) => sum + g.notes.length, 0);

    dkBoxHeaderCount.textContent = boxedCount > 0 ? `${boxedGroups.length} 串 · ${boxedCount} 張` : '空盒';

    if (boxedGroups.length === 0) {
      dkBoxContainer.innerHTML = `
        <div class="dk-box-banner">
          這個小木盒專門用來收著捨不得清掉的紙條。在書桌上對任何一張紙條按下 <strong>♡</strong>，就能把整串往來紙條一起放進來。
        </div>
        <div class="hint-text" style="text-align:center; padding:40px 12px;">
          小盒子裡現在還空著。
        </div>
      `;
      return;
    }

    dkBoxContainer.innerHTML = `
      <div class="dk-box-banner">
        收在這裡的紙條都會跟著書桌一起備份。點開一樣能看完整串往來或接著回覆，按 <strong>♥</strong> 可整串取出放回書桌上。
      </div>
      <div class="dk-notes-board" id="dkBoxNotesBoard"></div>
    `;

    const board = dkBoxContainer.querySelector('#dkBoxNotesBoard');
    boxedGroups.forEach((group) => {
      const wrap = document.createElement('div');
      wrap.className = `dk-note-thread${group.notes.length > 1 ? ' has-replies' : ''}`;
      group.notes.forEach((n, idx) => {
        wrap.appendChild(createNoteCardElement(n, {
          customPaperUrl,
          isReply: idx > 0,
          showReplyBadge: idx === 0 && Boolean(n.replyToId),
          zIndex: idx + 1,
          threadSaved: true,
          threadSize: group.notes.length
        }));
      });
      board.appendChild(wrap);
    });
  }

  function openKeepsakeBox() {
    isBoxOpen = true;
    dkBoxOverlay.classList.add('open');
    renderKeepsakeBox();
  }

  function closeKeepsakeBox() {
    const list = getNotes();
    let changed = false;
    list.forEach((n) => {
      if (n.saved && n.unread) {
        n.unread = false;
        changed = true;
      }
    });
    if (changed) saveNotes(list);
    isBoxOpen = false;
    dkBoxOverlay.classList.remove('open');
    if (isDeskOpen) renderDesk();
  }

  document.getElementById('dkBoxCloseBtn').addEventListener('click', closeKeepsakeBox);

  /* =========================
     9. 紙條放大閱讀、整串收藏、刪除與寫紙條彈窗
     ========================= */
  function openNoteZoomModal(noteId, customPaperUrl = '') {
    const list = getNotes();
    const note = list.find((x) => x.id === noteId);
    if (!note) return;

    const thread = getThreadNotes(noteId);
    const threadIds = new Set(thread.map((x) => x.id));
    let markedRead = false;
    list.forEach((x) => {
      if (threadIds.has(x.id) && x.unread) {
        x.unread = false;
        markedRead = true;
      }
    });
    if (markedRead) {
      saveNotes(list);
      refreshVisibleViews();
    }

    const latestNote = thread[thread.length - 1] || note;
    const isMulti = thread.length > 1;
    const isSaved = thread.some((x) => Boolean(x.saved));
    const baseTitle = isMulti
      ? `往來紙條（共 ${thread.length} 張）`
      : (note.author === 'yanyu' ? '晏聿留的小紙條' : '你留給晏聿的小紙條');
    const modalTitle = isSaved ? `收藏小盒 · ${baseTitle}` : baseTitle;

    openDkModal(modalTitle, (body) => {
      const cardsHtml = thread.map((item, idx) => {
        const paperCls = customPaperUrl ? 'paper-custom' : `paper-${item.paper || 'cream'}`;
        const isFocus = isMulti && item.id === noteId;
        const isReplyCard = idx > 0;
        const label = isReplyCard
          ? (item.author === 'yanyu' ? '↪ 晏聿回覆' : '↪ 霽初回覆')
          : (item.author === 'yanyu' ? '晏聿留的紙條' : '霽初留的紙條');

        return `<div class="dk-zoom-paper dk-sticky-note ${paperCls}${isReplyCard ? ' is-reply' : ''}${isFocus ? ' is-focus' : ''}" style="transform:none; ${customPaperUrl ? `background-image:url('${customPaperUrl}');` : ''}"><div><div class="dk-note-author">${label}</div><div class="dk-note-body">${escapeHtml(item.text)}</div></div><div class="dk-note-foot"><span>${formatDateTime(item.time)}</span><div class="dk-note-actions"><button class="dk-note-icon-btn del" type="button" data-zoom-del="${item.id}">刪</button></div></div></div>`;
      }).join('');

      const saveBtnLabel = isSaved
        ? (isMulti ? '♥ 整串放回書桌' : '♥ 放回書桌')
        : (isMulti ? '♡ 整串收進小盒' : '♡ 收進小盒');

      body.innerHTML = `
        <div class="dk-zoom-thread">${cardsHtml}</div>
        <div class="dk-zoom-actions">
          <button class="btn" type="button" id="dkZoomCloseBtn">關閉</button>
          <div class="dk-zoom-actions-right">
            <button class="btn" type="button" id="dkZoomSaveThreadBtn" style="${isSaved ? 'border-color:rgba(200,91,91,0.68); color:#ffd6d6;' : ''}">
              ${saveBtnLabel}
            </button>
            <button class="btn primary" type="button" id="dkZoomReplyBtn">
              ${isMulti ? '↩ 接著回覆這串' : '↩ 回覆這張紙條'}
            </button>
          </div>
        </div>
      `;

      body.querySelector('#dkZoomSaveThreadBtn').addEventListener('click', () => {
        toggleSaveNote(noteId);
        openNoteZoomModal(noteId, customPaperUrl);
      });

      body.querySelectorAll('[data-zoom-del]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const targetId = btn.dataset.zoomDel;
          const remaining = thread.filter((x) => x.id !== targetId);
          deleteNoteById(targetId);
          if (remaining.length) {
            const nextId = targetId === noteId ? remaining[remaining.length - 1].id : noteId;
            openNoteZoomModal(nextId, customPaperUrl);
          } else {
            closeDkModal();
          }
        });
      });

      body.querySelector('#dkZoomCloseBtn').addEventListener('click', closeDkModal);
      body.querySelector('#dkZoomReplyBtn').addEventListener('click', () => {
        openWriteNoteModal(latestNote);
      });
    });
  }

  // 整串紙條一起收進／取出收藏小盒
  function toggleSaveNote(noteId) {
    const list = getNotes();
    const noteMap = new Map(list.map((n) => [n.id, n]));
    const target = noteMap.get(noteId);
    if (!target) return;

    const rootKey = resolveNoteRootKey(target, noteMap);
    const thread = list.filter((n) => resolveNoteRootKey(n, noteMap) === rootKey);
    const nextSaved = !thread.some((n) => Boolean(n.saved));
    const now = Date.now();

    thread.forEach((n) => {
      n.saved = nextSaved;
      n.boxedAt = nextSaved ? now : 0;
    });

    saveNotes(list);
    if (nextSaved) {
      app.showToast(thread.length > 1 ? `已將這串紙條（共 ${thread.length} 張）收進收藏小盒` : '已收進紙條收藏小盒');
    } else {
      app.showToast(thread.length > 1 ? `已將這串紙條（共 ${thread.length} 張）放回書桌上` : '已取出放回書桌上');
    }
    refreshVisibleViews();
  }

  function deleteNoteById(noteId) {
    const next = getNotes().filter((x) => x.id !== noteId);
    saveNotes(next);
    app.showToast('已刪掉這張紙條');
    refreshVisibleViews();
  }

  function openWriteNoteModal(replyTarget = null) {
    const target = (replyTarget && typeof replyTarget === 'object' && replyTarget.id) ? replyTarget : null;
    let pickedPaper = target ? pickContrastingPaper(target.paper) : 'cream';
    const modalHeading = target
      ? (target.author === 'yanyu' ? '回覆晏聿的紙條' : '接著這張紙條補充')
      : '留一張小紙條給晏聿';

    openDkModal(modalHeading, (body) => {
      body.innerHTML = `
        ${target ? `
          <div class="dk-reply-preview">
            <div class="dk-reply-preview-meta">
              ↪ 別在${target.author === 'yanyu' ? '晏聿' : '自己'}的紙條下方（${formatDateTime(target.time)}）
            </div>
            <div class="dk-reply-preview-text">${escapeHtml(target.text)}</div>
          </div>
        ` : ''}

        <div class="field">
          <label>選擇便條紙款式</label>
          <div class="chip-grid" id="dkPaperPicker">
            ${PAPER_STYLES.map((p) => `
              <button class="chip-btn ${p.id === pickedPaper ? 'active' : ''}" type="button" data-pp="${p.id}">${p.name}</button>
            `).join('')}
          </div>
        </div>

        <div class="field">
          <label for="dkNoteTextarea">${target ? '想回覆他的話' : '想寫給他的話'}</label>
          <textarea class="input" id="dkNoteTextarea" rows="4" placeholder="${target ? '寫下回覆，會用迴紋針別在這張紙條底下...' : '隨手寫一句話壓在他書桌角吧...'}" style="resize:vertical;"></textarea>
        </div>

        <div class="row-actions" style="justify-content:flex-end;">
          <button class="btn" type="button" id="dkWriteCancel">取消</button>
          <button class="btn primary" type="button" id="dkWriteSubmit">${target ? '別在這張底下' : '放到書桌上'}</button>
        </div>
      `;

      body.querySelector('#dkPaperPicker').addEventListener('click', (e) => {
        const b = e.target.closest('[data-pp]');
        if (!b) return;
        pickedPaper = b.dataset.pp;
        body.querySelectorAll('#dkPaperPicker .chip-btn').forEach((btn) => {
          btn.classList.toggle('active', btn === b);
        });
      });

      body.querySelector('#dkWriteCancel').addEventListener('click', closeDkModal);

      body.querySelector('#dkWriteSubmit').addEventListener('click', () => {
        const text = body.querySelector('#dkNoteTextarea').value.trim();
        if (!text) {
          app.showToast('還沒寫內容喔');
          return;
        }
        const list = getNotes();
        const noteMap = new Map(list.map((n) => [n.id, n]));
        const resolvedThreadId = target ? resolveNoteRootKey(target, noteMap) : '';
        const targetThread = target
          ? list.filter((n) => resolveNoteRootKey(n, noteMap) === resolvedThreadId)
          : [];
        const inheritSaved = targetThread.some((n) => Boolean(n.saved));
        const inheritBoxedAt = inheritSaved
          ? (targetThread.reduce((mx, n) => Math.max(mx, Number(n.boxedAt) || 0), 0) || Date.now())
          : 0;

        const note = {
          id: uid('nt'),
          author: 'jichu',
          text,
          paper: pickedPaper,
          tilt: target ? randomReplyTilt() : randomTilt(),
          saved: inheritSaved,
          boxedAt: inheritBoxedAt,
          unread: false,
          replyToId: target ? target.id : '',
          threadId: resolvedThreadId,
          time: Date.now()
        };
        list.unshift(note);
        saveNotes(list);
        const ctx = getThreadContext(note.id);
        recordActivity(
          'jichu_note',
          target
            ? `霽初回覆了書桌紙條：「${text.slice(0, 28)}」`
            : `霽初在書桌上留了一張紙條：「${text.slice(0, 28)}」`
        );
        app.emit('desk:jichu_note', {
          ...note,
          threadId: ctx.threadId || note.id,
          threadContext: ctx.transcript,
          parentText: ctx.parentText
        });

        closeDkModal();
        refreshVisibleViews();
        app.showToast(
          target
            ? (inheritSaved ? '回覆紙條已經別進收藏小盒原串下方了' : '回覆紙條已經別在原紙條下方了')
            : '小紙條已經放在晏聿書桌上了'
        );
        scheduleReplyForJichuNote(note, ctx);
      });

      setTimeout(() => body.querySelector('#dkNoteTextarea')?.focus(), 40);
    });
  }

  /* =========================
     10. 偷偷放東西到書桌上
     ========================= */
  function openSneakItemModal() {
    let pickedIcon = '🎁';
    let pendingImgDataUrl = '';

    openDkModal('偷偷在晏聿桌上放個東西', (body) => {
      body.innerHTML = `
        <div class="field">
          <label>快捷小物件（點了會自動填入，也能自己改）</label>
          <div style="display:flex; flex-wrap:wrap; gap:7px;" id="dkQuickItemRow">
            ${QUICK_SNEAK_ITEMS.map((q, idx) => `
              <button class="dk-quick-item-chip" type="button" data-qidx="${idx}">${q.icon} ${q.name}</button>
            `).join('')}
          </div>
        </div>

        <div class="field">
          <label for="dkItemNameInput">東西名稱 *</label>
          <input class="input" id="dkItemNameInput" type="text" placeholder="例如：一顆草莓、小紙鶴、熱可可" />
        </div>

        <div class="field">
          <label for="dkItemDescInput">擺放細節或偷藏的小心思（選填）</label>
          <input class="input" id="dkItemDescInput" type="text" placeholder="例如：壓在他茶杯旁邊、塞在筆記本底下" />
        </div>

        <div class="field">
          <label>附一張小照片（選填）</label>
          <div class="row-actions">
            <label class="btn" style="cursor:pointer;">
              選擇照片
              <input type="file" id="dkItemPhotoInput" accept="image/*" hidden />
            </label>
            <span class="hint-text" id="dkItemPhotoHint" style="margin:0;">不放照片會用可愛小圖示顯示</span>
          </div>
        </div>

        <div class="row-actions" style="justify-content:flex-end; margin-top:14px;">
          <button class="btn" type="button" id="dkSneakCancel">先不放</button>
          <button class="btn primary" type="button" id="dkSneakConfirm">悄悄放上去</button>
        </div>
      `;

      const nameInput = body.querySelector('#dkItemNameInput');
      const descInput = body.querySelector('#dkItemDescInput');
      const photoHint = body.querySelector('#dkItemPhotoHint');

      body.querySelector('#dkQuickItemRow').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-qidx]');
        if (!btn) return;
        const q = QUICK_SNEAK_ITEMS[Number(btn.dataset.qidx)];
        if (!q) return;
        pickedIcon = q.icon;
        nameInput.value = q.name;
        descInput.value = q.desc;
      });

      body.querySelector('#dkItemPhotoInput').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          pendingImgDataUrl = await compressImageToDataUrl(file, 640, 0.8);
          photoHint.textContent = '已選好照片';
        } catch {
          app.showToast('讀取照片失敗');
        } finally {
          e.target.value = '';
        }
      });

      body.querySelector('#dkSneakCancel').addEventListener('click', closeDkModal);

      body.querySelector('#dkSneakConfirm').addEventListener('click', async () => {
        const name = nameInput.value.trim();
        if (!name) {
          app.showToast('請填一下要放什麼東西');
          nameInput.focus();
          return;
        }

        let imageKey = '';
        if (pendingImgDataUrl) {
          imageKey = `desk_item_img_${uid('img')}`;
          await saveImageAsset(imageKey, pendingImgDataUrl);
        }

        const item = {
          id: uid('it'),
          owner: 'jichu',
          icon: pickedIcon,
          name,
          desc: descInput.value.trim(),
          imageKey,
          reaction: '',
          noticed: false,
          time: Date.now()
        };

        const list = getItems();
        list.unshift(item);
        saveItems(list);
        recordActivity('jichu_sneak_item', `霽初偷偷在書桌上放了「${name}」`);
        app.emit('desk:item_placed', item);

        closeDkModal();
        renderDesk();
        app.showToast(`偷偷把「${name}」放到晏聿桌上了`);
        scheduleNoticeForSneakyItem(item);
      });
    });
  }

  /* =========================
     11. 自訂紙條底圖與備份還原彈窗（含收藏小盒）
     ========================= */
  function openDeskSettingsModal() {
    const settings = getSettings();
    const notes = getNotes();
    const deskCnt = notes.filter((n) => !n.saved).length;
    const boxedGroups = buildThreadGroups(notes).filter((g) => g.saved);
    const boxedCnt = notes.filter((n) => Boolean(n.saved)).length;

    openDkModal('紙張外觀與書桌備份', (body) => {
      body.innerHTML = `
        <div class="section-block">
          <h3 class="section-title">自訂紙條背景圖片（選用）</h3>
          <div class="row-actions">
            <label class="btn primary" style="cursor:pointer;">
              上傳紙條底圖
              <input type="file" id="dkCustomPaperInput" accept="image/*" hidden />
            </label>
            ${settings.hasCustomPaper ? '<button class="btn" type="button" id="dkResetPaperBtn">切回預設 4 款便條紙</button>' : ''}
          </div>
          <p class="hint-text">目前使用：${settings.hasCustomPaper ? '自訂紙條底圖' : '預設 4 款實體便條紙（橫線、方格、牛皮紙、信箋）'}。</p>
        </div>

        <div class="section-block">
          <h3 class="section-title">書桌與收藏小盒備份</h3>
          <p class="hint-text" style="margin:0 0 12px 0;">
            目前共有 <strong>${notes.length}</strong> 張紙條（書桌上 <strong>${deskCnt}</strong> 張、收藏小盒內 <strong>${boxedGroups.length}</strong> 串共 <strong>${boxedCnt}</strong> 張）與 <strong>${getItems().length}</strong> 個桌上物品，匯出時會全部一併打包。
          </p>
          <div class="row-actions">
            <button class="btn primary" type="button" id="dkExportBtn" style="flex:1;">匯出書桌＋小盒備份 (JSON)</button>
            <label class="btn" style="cursor:pointer;">
              匯入還原
              <input type="file" id="dkImportInput" accept="application/json,.json" hidden />
            </label>
          </div>
        </div>
      `;

      body.querySelector('#dkCustomPaperInput').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await compressImageToDataUrl(file, 720, 0.84);
          await saveImageAsset('desk_custom_paper', dataUrl);
          saveSettings({ ...getSettings(), hasCustomPaper: true });
          app.showToast('已套用自訂紙條底圖');
          closeDkModal();
          refreshVisibleViews();
        } catch {
          app.showToast('圖片讀取失敗');
        } finally {
          e.target.value = '';
        }
      });

      body.querySelector('#dkResetPaperBtn')?.addEventListener('click', async () => {
        saveSettings({ ...getSettings(), hasCustomPaper: false });
        await deleteImageAsset('desk_custom_paper');
        app.showToast('已恢復預設 4 款便條紙');
        closeDkModal();
        refreshVisibleViews();
      });

      body.querySelector('#dkExportBtn').addEventListener('click', async () => {
        const curNotes = getNotes();
        const curItems = getItems();
        const curSettings = getSettings();
        const curBoxedGroups = buildThreadGroups(curNotes).filter((g) => g.saved);
        const curBoxedIds = curBoxedGroups.flatMap((g) => g.notes.map((n) => n.id));
        const images = {};

        if (curSettings.hasCustomPaper) {
          const u = await getImageAsset('desk_custom_paper');
          if (u) images.desk_custom_paper = u;
        }
        for (const it of curItems) {
          if (it.imageKey) {
            const u = await getImageAsset(it.imageKey);
            if (u) images[it.imageKey] = u;
          }
        }

        const bundle = {
          app: 'CabinDesk',
          version: 2,
          exportedAt: new Date().toISOString(),
          notes: curNotes,
          keepsakeBox: {
            threadCount: curBoxedGroups.length,
            noteCount: curBoxedIds.length,
            noteIds: curBoxedIds
          },
          items: curItems,
          settings: curSettings,
          images
        };
        const blob = new Blob([JSON.stringify(bundle)], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const now = new Date();
        const a = document.createElement('a');
        a.href = url;
        a.download = `cabin-desk-${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1200);
        app.showToast(`書桌與收藏小盒（共 ${curNotes.length} 張紙條）已打包下載`);
      });

      body.querySelector('#dkImportInput').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const parsed = JSON.parse(await file.text());
          if (!parsed || !Array.isArray(parsed.notes)) throw new Error('檔案格式不正確');

          const restoredNotes = parsed.notes
            .filter((n) => n && typeof n === 'object')
            .map((n) => ({ ...n }));
          const boxIdSet = new Set(Array.isArray(parsed.keepsakeBox?.noteIds) ? parsed.keepsakeBox.noteIds : []);
          restoredNotes.forEach((n) => {
            if (boxIdSet.has(n.id)) {
              n.saved = true;
              if (!n.boxedAt) n.boxedAt = n.time || Date.now();
            }
          });
          normalizeSavedThreads(restoredNotes);
          saveNotes(restoredNotes);

          if (Array.isArray(parsed.items)) saveItems(parsed.items);
          if (parsed.settings && typeof parsed.settings === 'object') saveSettings(parsed.settings);
          if (parsed.images && typeof parsed.images === 'object') {
            for (const [k, v] of Object.entries(parsed.images)) {
              if (typeof v === 'string' && v) await saveImageAsset(k, v);
            }
          }
          const restoredBoxed = restoredNotes.filter((n) => n.saved).length;
          closeDkModal();
          refreshVisibleViews();
          app.showToast(`已還原 ${restoredNotes.length} 張紙條（含收藏小盒 ${restoredBoxed} 張）`);
        } catch (err) {
          app.showToast(`匯入失敗：${err.message}`);
        } finally {
          e.target.value = '';
        }
      });
    });
  }

  /* =========================
     12. 開關書桌與對外接口（給 yanyu.js 使用）
     ========================= */
  function openDesk() {
    isDeskOpen = true;
    setDeskUnread(0);
    dkOverlay.classList.add('open');
    renderDesk();
    app.emit('desk:open', { summary: getSummaryForYanyu() });
  }

  function closeDesk() {
    // 離開書桌時把剛看過的新紙條標為已讀
    const list = getNotes();
    let changed = false;
    list.forEach((n) => {
      if (n.unread) {
        n.unread = false;
        changed = true;
      }
    });
    if (changed) saveNotes(list);

    isDeskOpen = false;
    isBoxOpen = false;
    closeDkModal();
    dkBoxOverlay.classList.remove('open');
    dkOverlay.classList.remove('open');
  }

  document.getElementById('dkCloseBtn').addEventListener('click', closeDesk);
  document.getElementById('dkWriteNoteBtn').addEventListener('click', openWriteNoteModal);
  document.getElementById('dkSettingsBtn').addEventListener('click', openDeskSettingsModal);

  app.registerModule('desk', {
    title: '書桌',
    open(_mount, { close }) {
      close();
      openDesk();
    }
  });

  window.CabinDesk = {
    open: openDesk,
    close: closeDesk,
    openKeepsakeBox,
    closeKeepsakeBox,
    isOpen: () => isDeskOpen,
    getNotes,
    getDeskNotes,
    getBoxedNotes,
    getThreadNotes,
    getThreadContext,
    getItems,
    getSummaryForYanyu,
    getUnreadCount: () => unreadCount,
    setUnreadCount: setDeskUnread,

    // 供 yanyu.js 主動操作書桌（免重整即時更新）
    addYanyuNote,
    reactToJichuItem: applyReactionToItem,
    setYanyuItems(newYanyuItems = []) {
      if (!Array.isArray(newYanyuItems)) return;
      const keepJichu = getItems().filter((x) => x.owner === 'jichu');
      const formatted = newYanyuItems.map((it) => ({
        id: it.id || uid('it'),
        owner: 'yanyu',
        icon: it.icon || '📌',
        name: String(it.name || '小物').trim(),
        desc: String(it.desc || '').trim(),
        imageKey: '',
        reaction: '',
        noticed: true,
        time: Date.now()
      }));
      saveItems([...keepJichu, ...formatted]);
      if (isDeskOpen) renderDesk();
    },
    addYanyuItem({ icon = '📌', name = '', desc = '' } = {}) {
      if (!name) return null;
      const item = {
        id: uid('it'),
        owner: 'yanyu',
        icon,
        name: String(name).trim(),
        desc: String(desc).trim(),
        imageKey: '',
        reaction: '',
        noticed: true,
        time: Date.now()
      };
      const list = getItems();
      list.unshift(item);
      saveItems(list);
      if (isDeskOpen) renderDesk();
      return item;
    }
  };

  // 初始化時檢查是否有未讀紙條並點亮客廳書桌小提示
  const initUnread = getNotes().filter((n) => n.unread).length;
  if (initUnread > unreadCount) {
    unreadCount = initUnread;
    localStorage.setItem(KEYS.unread, String(unreadCount));
  }
  syncDeskBadge();
})();
