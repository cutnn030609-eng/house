(() => {
  const app = window.CabinApp;
  if (!app) {
    console.warn('bookshelf.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 常數、配色、裝幀與書櫃擺件目錄
     ========================= */
  const STORAGE_KEY = 'cabin_bookshelf_books';
  const ACTIVITY_KEY = 'cabin_bookshelf_activity';
  const DECOR_KEY = 'cabin_bookshelf_decor';
  const SUMMARY_DB_PREFIX = 'book_summary_';
  const DECOR_PHOTO_DB_PREFIX = 'book_decor_photo_';
  const MAX_ACTIVITY = 15;

  const SPINE_COLORS = [
    { id: 'burgundy', name: '酒紅', bg: '#642c34', dark: '#461d23', text: '#f3e3d3', accent: '#d8b47c' },
    { id: 'forest',   name: '墨綠', bg: '#2b473b', dark: '#1c3028', text: '#e9e4d8', accent: '#c9b07c' },
    { id: 'navy',     name: '午夜藍', bg: '#26364e', dark: '#192436', text: '#ece7df', accent: '#d6be8c' },
    { id: 'caramel',  name: '焦糖棕', bg: '#7b4d33', dark: '#573522', text: '#f6eadb', accent: '#e5c694' },
    { id: 'plum',     name: '霧紫', bg: '#4e3c56', dark: '#36293d', text: '#f1e8f2', accent: '#d4b7c9' },
    { id: 'cream',    name: '燕麥米', bg: '#cbbca6', dark: '#a99982', text: '#2e241d', accent: '#7b5d44' },
    { id: 'sage',     name: '鼠尾草', bg: '#556a5d', dark: '#3b4b41', text: '#f1ede4', accent: '#d6c8a8' },
    { id: 'slate',    name: '霧灰藍', bg: '#3f4e5c', dark: '#2a3540', text: '#edf0f2', accent: '#c7c2b6' },
    { id: 'terra',    name: '赭紅', bg: '#864636', dark: '#5e2f23', text: '#f6e9dc', accent: '#e2c191' },
    { id: 'ochre',    name: '暖芥末', bg: '#8a6c34', dark: '#614a22', text: '#faf1e1', accent: '#efe0ba' }
  ];

  const SPINE_DESIGNS = [
    { id: 'classic', name: '燙金經典' },
    { id: 'linen',   name: '亞麻貼紙' },
    { id: 'obi',     name: '日式書腰' },
    { id: 'minimal', name: '極簡線條' },
    { id: 'vintage', name: '復古框線' }
  ];

  const STATUS_META = {
    reading:  { label: '看到一半', badgeClass: 'reading' },
    finished: { label: '看完了',   badgeClass: 'finished' },
    unread:   { label: '還沒看',   badgeClass: 'unread' }
  };

  const CATEGORIES = ['小說', '散文', '文學', '日文', '漫畫', '非虛構', '其他'];
  const CATEGORY_SHORT = {
    小說: '小說',
    散文: '散文',
    文學: '文學',
    日文: '日文',
    漫畫: '漫畫',
    非虛構: '紀實',
    其他: '雜記'
  };

  const ALIGN_LABELS = { left: '靠左', center: '中間', right: '靠右' };

  // 10 款純 CSS 光影小擺件（含可放照片的木質相框，比例放大 1.32 倍）
  const DECOR_CATALOG = [
    {
      type: 'photo_frame',
      name: '木質相框',
      width: 102,
      allowMultiple: true,
      supportsPhoto: true,
      desc: '胡桃木小相框，可以放一張喜歡的照片與簡短註記，點開能放大看。'
    },
    {
      type: 'candle',
      name: '琥珀香氛蠟燭',
      width: 64,
      allowMultiple: true,
      desc: '琥珀玻璃杯裡微微晃動的暖光燭火，替木質層板添一點暖意。'
    },
    {
      type: 'ivy',
      name: '垂蔓常春藤盆栽',
      width: 80,
      allowMultiple: true,
      desc: '素燒小陶盆裡的常春藤，細長藤葉輕輕垂過木板邊緣。'
    },
    {
      type: 'eucalyptus',
      name: '尤加利松果玻璃瓶',
      width: 68,
      allowMultiple: false,
      desc: '細頸透明玻璃瓶插著乾燥尤加利葉，旁邊躺著一顆小松果。'
    },
    {
      type: 'hourglass',
      name: '黃銅沙漏',
      width: 62,
      allowMultiple: false,
      desc: '復古黃銅支架裡的細沙靜靜滑落，很適合擺在書堆旁邊。'
    },
    {
      type: 'bookstack',
      name: '橫疊舊書與鎮紙',
      width: 112,
      allowMultiple: true,
      desc: '三本平放的精裝舊書疊在一起，上面壓著一顆透明玻璃鎮紙。'
    },
    {
      type: 'globe',
      name: '復古黃銅地球儀',
      width: 84,
      allowMultiple: false,
      desc: '羊皮紙色調的小地球儀嵌在黃銅弧架上，書房氣息十足。'
    },
    {
      type: 'jellyfish_jar',
      name: '迷你發光水母瓶',
      width: 74,
      allowMultiple: false,
      desc: '透著淡淡冷青微光的小型生態瓶，裡頭有隻慢慢浮動的小水母。'
    },
    {
      type: 'key_plaque',
      name: '12/07 鑰匙紀念牌',
      width: 86,
      allowMultiple: false,
      desc: '刻著 12·07 入住日的小木座銅牌，旁側掛著一把復古黃銅鑰匙。'
    },
    {
      type: 'glasses_stand',
      name: '黑框眼鏡木架',
      width: 80,
      allowMultiple: false,
      desc: '晏聿臨時摘眼鏡時順手放的小木架；他睡覺或剛醒時眼鏡會真的掛在上面。'
    },
    {
      type: 'custom_decor',
      name: '自訂去背擺件',
      width: 108,
      allowMultiple: true,
      supportsPhoto: true,
      isCutout: true,
      desc: '直接上傳任意透明去背 PNG／WebP（像石膏像、帆船模型、亮燈書立或古董花瓶），直接擺上層板。'
    }
  ];

  const DECOR_MAP = Object.fromEntries(DECOR_CATALOG.map((d) => [d.type, d]));

  // 實木貼圖與 ./decor/*.png 真實擺件小圖自動偵測快取（沒放圖時自動退回原本繪製樣式）
  const WOOD_TEXTURE_CANDIDATES = ['./bookshelf_wood.jpg', './bookshelf_wood.png', './bookshelf_wood.webp'];
  const DECOR_IMG_EXTS = ['png', 'webp'];
  let resolvedWoodUrl = '';
  let woodProbeStarted = false;
  const decorImgCache = new Map(); // key -> { status: 'loading'|'ok'|'none', url: '' }

  // 相框／自訂去背擺件圖片的記憶體快取（避免每次重繪反覆非同步讀取閃爍）
  const photoCache = new Map();

  function probeImageUrl(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = url;
    });
  }

  async function ensureWoodTexture() {
    if (woodProbeStarted) return resolvedWoodUrl;
    woodProbeStarted = true;
    for (const candidate of WOOD_TEXTURE_CANDIDATES) {
      const ok = await probeImageUrl(candidate);
      if (ok) {
        resolvedWoodUrl = candidate;
        if (typeof bsOverlay !== 'undefined' && bsOverlay) {
          bsOverlay.style.setProperty('--bs-wood-img', `url("${candidate}")`);
          bsOverlay.classList.add('has-wood-tex');
        }
        return candidate;
      }
    }
    return '';
  }

  function getDecorAssetKey(type) {
    if (type === 'glasses_stand' && isYanyuGlassesOnStand()) return 'glasses_stand_on';
    return type;
  }

  function ensureDecorImage(assetKey) {
    if (!assetKey || assetKey === 'photo_frame' || assetKey === 'custom_decor') return null;
    const existing = decorImgCache.get(assetKey);
    if (existing) return existing;

    const entry = { status: 'loading', url: '' };
    decorImgCache.set(assetKey, entry);

    (async () => {
      const candidates = [];
      DECOR_IMG_EXTS.forEach((ext) => candidates.push(`./decor/${assetKey}.${ext}`));
      if (assetKey === 'glasses_stand_on') {
        DECOR_IMG_EXTS.forEach((ext) => candidates.push(`./decor/glasses_stand.${ext}`));
      }
      for (const url of candidates) {
        const ok = await probeImageUrl(url);
        if (ok) {
          entry.status = 'ok';
          entry.url = url;
          if (isBookshelfOpen) renderBookshelf();
          return;
        }
      }
      entry.status = 'none';
    })();

    return entry;
  }

  /* =========================
     2. 安全工具與 IndexedDB 讀寫（簡介檔＋相框照片）
     ========================= */
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = String(str ?? '');
    return div.innerHTML;
  }

  function uid(prefix = 'bk') {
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

  async function saveBookSummary(bookId, text) {
    const clean = String(text || '').trim();
    if (!app.db || !bookId) return;
    if (clean) {
      await app.db.set('kv', clean, `${SUMMARY_DB_PREFIX}${bookId}`);
    } else {
      await app.db.delete('kv', `${SUMMARY_DB_PREFIX}${bookId}`);
    }
  }

  async function loadBookSummary(bookId) {
    if (!app.db || !bookId) return '';
    try {
      const val = await app.db.get('kv', `${SUMMARY_DB_PREFIX}${bookId}`);
      return typeof val === 'string' ? val : '';
    } catch {
      return '';
    }
  }

  async function deleteBookSummary(bookId) {
    if (!app.db || !bookId) return;
    try {
      await app.db.delete('kv', `${SUMMARY_DB_PREFIX}${bookId}`);
    } catch {}
  }

  async function saveDecorPhoto(decorId, dataUrl) {
    if (!decorId) return;
    const clean = String(dataUrl || '').trim();
    if (clean) {
      photoCache.set(decorId, clean);
      if (app.db) {
        try { await app.db.set('kv', clean, `${DECOR_PHOTO_DB_PREFIX}${decorId}`); return; } catch {}
      }
      try { localStorage.setItem(`${DECOR_PHOTO_DB_PREFIX}${decorId}`, clean); } catch {}
    } else {
      photoCache.delete(decorId);
      if (app.db) {
        try { await app.db.delete('kv', `${DECOR_PHOTO_DB_PREFIX}${decorId}`); } catch {}
      }
      try { localStorage.removeItem(`${DECOR_PHOTO_DB_PREFIX}${decorId}`); } catch {}
    }
  }

  async function loadDecorPhoto(decorId) {
    if (!decorId) return '';
    if (photoCache.has(decorId)) return photoCache.get(decorId);
    if (app.db) {
      try {
        const val = await app.db.get('kv', `${DECOR_PHOTO_DB_PREFIX}${decorId}`);
        if (typeof val === 'string' && val) {
          photoCache.set(decorId, val);
          return val;
        }
      } catch {}
    }
    try {
      const ls = localStorage.getItem(`${DECOR_PHOTO_DB_PREFIX}${decorId}`);
      if (ls) {
        photoCache.set(decorId, ls);
        return ls;
      }
    } catch {}
    return '';
  }

  function compressImageFile(file, maxEdge = 640, quality = 0.84, { keepAlpha = false } = {}) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('讀取圖片失敗'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('圖片格式不支援'));
        img.onload = () => {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (!w || !h) return resolve(String(reader.result || ''));
          if (w > maxEdge || h > maxEdge) {
            if (w >= h) {
              h = Math.round((h * maxEdge) / w);
              w = maxEdge;
            } else {
              w = Math.round((w * maxEdge) / h);
              h = maxEdge;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          try {
            if (keepAlpha) {
              // 優先轉成支援透明通道的 WebP，不支援則退回 PNG
              const webp = canvas.toDataURL('image/webp', 0.9);
              resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png'));
            } else {
              resolve(canvas.toDataURL('image/jpeg', quality));
            }
          } catch {
            resolve(String(reader.result || ''));
          }
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  }

  function randomSpineStyle() {
    const color = SPINE_COLORS[Math.floor(Math.random() * SPINE_COLORS.length)];
    const design = SPINE_DESIGNS[Math.floor(Math.random() * SPINE_DESIGNS.length)];
    const height = 148 + Math.floor(Math.random() * 44);
    const width = 36 + Math.floor(Math.random() * 18);
    return {
      colorId: color.id,
      design: design.id,
      height,
      width
    };
  }

  function getColorObj(colorId) {
    return SPINE_COLORS.find((c) => c.id === colorId) || SPINE_COLORS[0];
  }

  /* =========================
     3. 資料初始化、書籤工具、擺件讀寫與動靜紀錄
     ========================= */
  function createStarterBooks() {
    const now = Date.now();
    return [
      {
        id: 'bk_sample_1',
        title: '月下松林雜記',
        author: '示範書（可刪除）',
        category: '散文',
        status: 'reading',
        progress: 'p.82 / 240',
        bookmark: {
          currentPage: 82,
          totalPages: 240,
          label: '第 4 章',
          updatedAt: now - 7200000,
          history: [
            { currentPage: 82, totalPages: 240, label: '第 4 章', time: now - 7200000 }
          ]
        },
        yanyuBookmark: null,
        owner: 'both',
        hasSummary: false,
        summaryFileName: '',
        style: { colorId: 'forest', design: 'obi', height: 178, width: 44 },
        notes: [
          {
            id: 'nt_sample_1',
            author: 'yanyu',
            page: 'p.82',
            text: '這一頁寫冬夜生火的段落很像我們這間屋子，你看到這的時候應該也會喜歡。',
            time: now - 7200000
          }
        ],
        yanyuReview: null,
        createdAt: now - 86400000,
        updatedAt: now - 7200000,
        finishedAt: null
      },
      {
        id: 'bk_sample_2',
        title: '海邊的慢信',
        author: '示範書（可刪除）',
        category: '小說',
        status: 'finished',
        progress: '已讀完',
        bookmark: null,
        yanyuBookmark: null,
        owner: 'jichu',
        hasSummary: false,
        summaryFileName: '',
        style: { colorId: 'burgundy', design: 'classic', height: 162, width: 48 },
        notes: [],
        yanyuReview: {
          text: '結尾收得很克制，沒有把所有的遺憾都說滿，反而讓人合上書以後還想多待在那個黃昏裡一會兒。',
          updatedAt: now - 3600000
        },
        createdAt: now - 172800000,
        updatedAt: now - 3600000,
        finishedAt: now - 3600000
      }
    ];
  }

  function createStarterDecors() {
    return [
      { id: 'dec_init_ivy', type: 'ivy', shelf: 0, align: 'right', caption: '', hasPhoto: false },
      { id: 'dec_init_candle', type: 'candle', shelf: 1, align: 'right', caption: '', hasPhoto: false }
    ];
  }

  function getBooks() {
    const raw = loadJSON(STORAGE_KEY, null);
    if (Array.isArray(raw)) return raw;
    const starter = createStarterBooks();
    saveJSON(STORAGE_KEY, starter);
    return starter;
  }

  function saveBooks(list) {
    saveJSON(STORAGE_KEY, list);
  }

  function getDecors() {
    const raw = loadJSON(DECOR_KEY, null);
    if (Array.isArray(raw)) {
      return raw.filter((d) => d && d.id && DECOR_MAP[d.type]);
    }
    const starter = createStarterDecors();
    saveJSON(DECOR_KEY, starter);
    return starter;
  }

  function saveDecors(list) {
    saveJSON(DECOR_KEY, list);
  }

  function getActivities() {
    const raw = loadJSON(ACTIVITY_KEY, []);
    return Array.isArray(raw) ? raw : [];
  }

  function recordActivity(type, detail, book = null) {
    const entry = {
      id: uid('act'),
      type,
      detail,
      bookId: book?.id || '',
      bookTitle: book?.title || '',
      time: Date.now()
    };
    const next = [entry, ...getActivities()].slice(0, MAX_ACTIVITY);
    saveJSON(ACTIVITY_KEY, next);
    app.emit('bookshelf:change', {
      latestActivity: entry,
      summary: getSummaryForYanyu()
    });
    return entry;
  }

  function computeBookmarkPercent(bm) {
    if (!bm) return null;
    const cur = Number(bm.currentPage);
    const tot = Number(bm.totalPages);
    if (!Number.isFinite(cur) || !Number.isFinite(tot) || tot <= 0 || cur < 0) return null;
    return Math.max(0, Math.min(100, Math.round((cur / tot) * 100)));
  }

  function formatBookmarkSummary(bm, fallbackProgress = '') {
    if (!bm) return fallbackProgress || '';
    const parts = [];
    const cur = Number(bm.currentPage);
    const tot = Number(bm.totalPages);
    if (Number.isFinite(cur) && cur > 0) {
      parts.push(Number.isFinite(tot) && tot > 0 ? `p.${cur} / ${tot}` : `p.${cur}`);
    }
    if (bm.label) parts.push(bm.label);
    return parts.join(' · ') || fallbackProgress || '';
  }

  // 取得晏聿此刻是否正在讀這本書，並動態估算閱讀進度
  function getYanyuReadingInfo(book) {
    if (!book) return null;
    let activeRb = null;
    try {
      const ys = window.CabinYanyu?.getState?.();
      if (ys?.readingBook && ys.readingBook.id === book.id) {
        activeRb = ys.readingBook;
      }
    } catch {}

    const yb = book.yanyuBookmark;
    if (activeRb) {
      const now = Date.now();
      const start = Number(activeRb.startedAt) || now;
      const fin = Number(activeRb.finishAt) || (start + 24 * 3600000);
      const ratio = fin > start ? Math.max(0.05, Math.min(0.98, (now - start) / (fin - start))) : 0.3;
      const pct = Math.round(ratio * 100);
      const tot = Number(book.bookmark?.totalPages || yb?.totalPages || 0);
      const estPage = tot > 0 ? Math.max(1, Math.min(tot, Math.round(tot * ratio))) : null;
      return {
        reading: true,
        percent: pct,
        currentPage: estPage,
        totalPages: tot > 0 ? tot : null,
        label: yb?.label || (estPage ? `約看到 p.${estPage} / ${tot}` : `翻讀中（約 ${pct}%）`),
        updatedAt: yb?.updatedAt || start
      };
    }

    if (yb && yb.reading) {
      return {
        reading: true,
        percent: typeof yb.percent === 'number' ? yb.percent : null,
        currentPage: yb.currentPage || null,
        totalPages: yb.totalPages || null,
        label: yb.label || '正在翻讀這本書',
        updatedAt: yb.updatedAt || Date.now()
      };
    }
    return null;
  }

  function hasJichuRibbon(book) {
    if (!book) return false;
    if (book.status === 'reading') return true;
    const bm = book.bookmark;
    return Boolean(book.status !== 'finished' && bm && ((Number(bm.currentPage) > 0) || bm.label));
  }

  function isYanyuGlassesOnStand() {
    try {
      const p = app.getPresence ? app.getPresence() : null;
      if (p?.yanyu?.mode === 'sleeping') return true;
      const ys = window.CabinYanyu?.getState?.();
      if (ys?.halfAwakeUntil && ys.halfAwakeUntil > Date.now()) return true;
    } catch {}
    return false;
  }

  function isNightAmbience() {
    try {
      const env = app.getEnvState ? app.getEnvState() : null;
      if (env && (env.effectiveTime === 'night' || !env.lampOn)) return true;
    } catch {}
    const h = new Date().getHours();
    return h >= 21 || h < 6;
  }

  function getSummaryForYanyu() {
    const books = getBooks();
    const reading = books.filter((b) => b.status === 'reading').map((b) => ({
      id: b.id,
      title: b.title,
      author: b.author,
      progress: formatBookmarkSummary(b.bookmark, b.progress),
      bookmarkPercent: computeBookmarkPercent(b.bookmark),
      noteCount: (b.notes || []).length
    }));
    const finished = books.filter((b) => b.status === 'finished').slice(0, 8).map((b) => ({
      id: b.id, title: b.title, author: b.author, hasYanyuReview: Boolean(b.yanyuReview?.text)
    }));
    const decors = getDecors().map((d) => ({
      type: d.type,
      name: DECOR_MAP[d.type]?.name || d.type,
      shelf: d.shelf + 1,
      align: ALIGN_LABELS[d.align] || d.align,
      caption: d.caption || ''
    }));
    return {
      totalBooks: books.length,
      reading,
      finished,
      decors,
      recentActivities: getActivities().slice(0, 8)
    };
  }

  /* =========================
     4. 注入書櫃專屬 CSS（精裝書脊細節＋雙人書籤＋10款光影擺件）
     ========================= */
  const oldStyle = document.getElementById('bookshelf-module-styles');
  if (oldStyle) oldStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'bookshelf-module-styles';
  styleEl.textContent = `
    .bs-overlay {
      position: fixed;
      inset: 0;
      z-index: 36;
      display: none;
      flex-direction: column;
      background: radial-gradient(circle at 50% 0%, #3a271c 0%, #1c120d 55%, #120b08 100%);
      color: #f6ece0;
      font-family: "Noto Serif TC", "PingFang TC", "Hiragino Sans CNS", "Microsoft JhengHei", sans-serif;
      overflow: hidden;
    }

    .bs-overlay.open {
      display: flex;
    }

    .bs-warm-lamp-glow {
      position: absolute;
      top: -60px;
      left: 50%;
      transform: translateX(-50%);
      width: min(760px, 120vw);
      height: 220px;
      background: radial-gradient(ellipse at center, rgba(255, 200, 126, 0.24) 0%, rgba(229, 169, 103, 0.08) 48%, transparent 76%);
      pointer-events: none;
      z-index: 0;
    }

    .bs-header {
      position: relative;
      z-index: 3;
      flex-shrink: 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
      padding: calc(14px + env(safe-area-inset-top, 0px)) 14px 10px;
      border-bottom: 1px solid rgba(250, 226, 196, 0.12);
      background: rgba(24, 16, 12, 0.88);
    }

    .bs-header-left,
    .bs-header-right {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .bs-title {
      font-size: 15px;
      font-weight: 500;
      letter-spacing: 0.08em;
      color: #f7ece0;
      white-space: nowrap;
    }

    .bs-pill-btn {
      height: 31px;
      padding: 0 10px;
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
      gap: 4px;
      white-space: nowrap;
      transition: background 0.18s ease, border-color 0.18s ease;
    }

    .bs-pill-btn:hover {
      background: rgba(255, 255, 255, 0.13);
    }

    .bs-pill-btn.primary {
      background: rgba(229, 169, 103, 0.24);
      border-color: rgba(229, 169, 103, 0.72);
      color: #fff4e4;
    }

    .bs-filter-bar {
      position: relative;
      z-index: 3;
      flex-shrink: 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding: 9px 14px;
      overflow-x: auto;
      scrollbar-width: none;
    }

    .bs-filter-bar::-webkit-scrollbar {
      display: none;
    }

    .bs-filter-chips {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }

    .bs-chip {
      padding: 5px 10px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.15);
      background: rgba(20, 14, 10, 0.56);
      color: rgba(246, 236, 224, 0.72);
      font-size: 12px;
      font-family: inherit;
      cursor: pointer;
      white-space: nowrap;
    }

    .bs-chip.active {
      background: rgba(229, 169, 103, 0.24);
      border-color: rgba(229, 169, 103, 0.72);
      color: #fff4e4;
    }

    .bs-cat-select {
      height: 29px;
      padding: 0 9px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.18);
      background: rgba(20, 14, 10, 0.72);
      color: #f3e4d2;
      font-size: 12px;
      font-family: inherit;
      outline: none;
      cursor: pointer;
    }

    .bs-cabinet-scroll {
      position: relative;
      z-index: 2;
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      padding: 6px 14px calc(28px + env(safe-area-inset-bottom, 0px));
    }

    .bs-cabinet {
      width: 100%;
      max-width: 780px;
      margin: 0 auto;
      border-radius: 14px;
      padding: 15px 13px 22px;
      background:
        linear-gradient(180deg, rgba(46, 29, 19, 0.96) 0%, rgba(33, 20, 13, 0.98) 100%);
      border: 8px solid #472e1e;
      box-shadow:
        inset 0 2px 3px rgba(255, 224, 184, 0.14),
        inset 0 0 32px rgba(0, 0, 0, 0.78),
        0 20px 52px rgba(0, 0, 0, 0.62);
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .bs-overlay.has-wood-tex .bs-cabinet {
      background-image:
        linear-gradient(180deg, rgba(24, 14, 9, 0.44) 0%, rgba(18, 10, 6, 0.56) 100%),
        var(--bs-wood-img);
      background-size: auto, 360px auto;
      background-repeat: no-repeat, repeat;
      border-color: #3d2618;
      box-shadow:
        inset 0 0 0 2px rgba(255, 220, 178, 0.08),
        inset 0 0 34px rgba(0, 0, 0, 0.8),
        0 20px 54px rgba(0, 0, 0, 0.68);
    }

    .bs-shelf-unit {
      position: relative;
    }

    .bs-shelf-recess {
      position: relative;
      min-height: 218px;
      padding: 20px 14px 0;
      display: flex;
      align-items: flex-end;
      gap: 5px;
      overflow-x: auto;
      overflow-y: visible;
      scrollbar-width: none;
      background:
        linear-gradient(180deg, rgba(8, 4, 2, 0.78) 0%, rgba(22, 13, 8, 0.32) 34%, rgba(16, 10, 6, 0.42) 84%, rgba(6, 3, 2, 0.76) 100%);
      border-radius: 5px 5px 0 0;
      box-shadow:
        inset 0 18px 28px rgba(0, 0, 0, 0.68),
        inset 14px 0 22px -10px rgba(0, 0, 0, 0.62),
        inset -14px 0 22px -10px rgba(0, 0, 0, 0.62);
    }

    .bs-overlay.has-wood-tex .bs-shelf-recess {
      background-image:
        linear-gradient(180deg, rgba(6, 3, 2, 0.72) 0%, rgba(16, 9, 5, 0.36) 36%, rgba(12, 7, 4, 0.44) 84%, rgba(4, 2, 1, 0.78) 100%),
        var(--bs-wood-img);
      background-size: auto, 320px auto;
      background-repeat: no-repeat, repeat;
      background-position: 0 0, center top;
    }

    .bs-shelf-recess::-webkit-scrollbar {
      display: none;
    }

    .bs-shelf-plank {
      position: relative;
      z-index: 2;
      height: 18px;
      border-radius: 2px 2px 3px 3px;
      background: linear-gradient(180deg, #6b462d 0%, #523420 55%, #372113 100%);
      border-top: 1px solid rgba(255, 224, 184, 0.28);
      border-bottom: 1px solid rgba(0, 0, 0, 0.55);
      box-shadow:
        0 10px 18px rgba(0, 0, 0, 0.66),
        0 3px 6px rgba(0, 0, 0, 0.52);
    }

    .bs-overlay.has-wood-tex .bs-shelf-plank {
      background-image:
        linear-gradient(180deg, rgba(255, 220, 175, 0.16) 0%, rgba(20, 10, 5, 0.18) 52%, rgba(8, 4, 2, 0.58) 100%),
        var(--bs-wood-img);
      background-size: auto, 420px auto;
      background-repeat: no-repeat, repeat;
      background-position: 0 0, left center;
    }

    .bs-shelf-tag {
      position: absolute;
      top: 5px;
      right: 8px;
      font-size: 10px;
      letter-spacing: 0.08em;
      color: rgba(242, 220, 192, 0.28);
      pointer-events: none;
    }

    /* ---- 書脊與實體精裝細節 ---- */
    .bs-spine {
      position: relative;
      flex: 0 0 auto;
      border: none;
      border-radius: 4px 4px 2px 2px;
      padding: 15px 4px 24px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      transform-origin: bottom center;
      transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), filter 0.2s ease, box-shadow 0.22s ease;
      box-shadow:
        inset 4px 0 6px rgba(255, 255, 255, 0.14),
        inset -5px 0 8px rgba(0, 0, 0, 0.42),
        inset 0 2px 3px rgba(255, 255, 255, 0.16),
        inset 0 -4px 6px rgba(0, 0, 0, 0.32),
        4px 2px 10px rgba(0, 0, 0, 0.56);
      overflow: visible;
    }

    .bs-spine:hover {
      transform: translateY(-9px) scale(1.02) !important;
      filter: brightness(1.08);
      z-index: 6;
      box-shadow:
        inset 4px 0 6px rgba(255, 255, 255, 0.18),
        inset -5px 0 8px rgba(0, 0, 0, 0.32),
        0 10px 22px rgba(0, 0, 0, 0.56);
    }

    .bs-spine:active {
      transform: translateY(-4px) scale(0.98) !important;
    }

    .bs-spine.tilted {
      margin-left: 8px;
      transform: rotate(-6.5deg);
    }

    .bs-spine-title {
      writing-mode: vertical-rl;
      text-orientation: mixed;
      font-size: 13px;
      font-weight: 500;
      letter-spacing: 0.13em;
      line-height: 1.15;
      max-height: calc(100% - 14px);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      pointer-events: none;
      position: relative;
      z-index: 2;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.28);
    }

    /* 精裝書橫向書背筋（凹凸立體感） */
    .bs-spine-band {
      position: absolute;
      left: 1px;
      right: 1px;
      height: 3px;
      border-radius: 1px;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.22) 0%, rgba(0, 0, 0, 0.28) 100%);
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.38);
      pointer-events: none;
      z-index: 2;
    }
    .bs-spine-band.top1 { top: 9px; }
    .bs-spine-band.top2 { top: 15px; }
    .bs-spine-band.bot1 { bottom: 26px; }

    /* 書脊底部分類迷你標籤 */
    .bs-spine-cat {
      position: absolute;
      bottom: 8px;
      left: 50%;
      transform: translateX(-50%);
      font-size: 8.5px;
      line-height: 1;
      padding: 2px 3px;
      border-radius: 2px;
      border: 1px solid var(--sp-accent);
      color: var(--sp-accent);
      background: rgba(15, 10, 8, 0.24);
      letter-spacing: 0.02em;
      white-space: nowrap;
      opacity: 0.78;
      pointer-events: none;
      z-index: 3;
    }

    .bs-spine.design-classic::before,
    .bs-spine.design-classic::after {
      content: "";
      position: absolute;
      left: 3px;
      right: 3px;
      height: 5px;
      border-top: 1px solid var(--sp-accent);
      border-bottom: 1px solid var(--sp-accent);
      opacity: 0.65;
      pointer-events: none;
    }
    .bs-spine.design-classic::before { top: 7px; }
    .bs-spine.design-classic::after { bottom: 23px; }

    .bs-spine.design-linen {
      background-image:
        repeating-linear-gradient(45deg, rgba(255, 255, 255, 0.03) 0px, rgba(255, 255, 255, 0.03) 2px, transparent 2px, transparent 5px),
        linear-gradient(90deg, var(--sp-bg), var(--sp-dark));
    }
    .bs-spine.design-linen .bs-spine-title {
      background: rgba(247, 238, 222, 0.9);
      color: #2b211a !important;
      text-shadow: none;
      padding: 6px 3px;
      border-radius: 2px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
      max-height: calc(100% - 20px);
    }

    .bs-spine.design-obi::after {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      bottom: 21px;
      height: 24%;
      background: linear-gradient(90deg, rgba(246, 238, 224, 0.86), rgba(226, 214, 194, 0.8));
      border-top: 1px solid rgba(255, 255, 255, 0.4);
      border-bottom: 1px solid rgba(0, 0, 0, 0.2);
      pointer-events: none;
      z-index: 1;
    }

    .bs-spine.design-minimal::before {
      content: "";
      position: absolute;
      top: 9px;
      left: 50%;
      transform: translateX(-50%);
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: var(--sp-accent);
      opacity: 0.72;
      pointer-events: none;
    }

    .bs-spine.design-vintage::before {
      content: "";
      position: absolute;
      inset: 5px 4px 22px;
      border: 1px solid var(--sp-accent);
      border-radius: 2px;
      opacity: 0.42;
      pointer-events: none;
    }

    /* 雙人燕尾絲帶書籤（頂部） */
    .bs-ribbon-group {
      position: absolute;
      top: -11px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      gap: 3px;
      pointer-events: none;
      z-index: 4;
    }

    .bs-ribbon {
      width: 9px;
      height: 17px;
      border-radius: 2px 2px 0 0;
      clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%);
      filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.55));
    }

    .bs-ribbon.jichu {
      background: linear-gradient(180deg, #f0c27b 0%, #c87b48 100%);
    }

    .bs-ribbon.yanyu {
      background: linear-gradient(180deg, #b5d0ea 0%, #6f93b8 100%);
    }

    /* 讀完＋晏聿寫過感想的星芒徽章 / 有紙條光點 */
    .bs-seal-mark {
      position: absolute;
      top: 4px;
      right: 4px;
      font-size: 9px;
      line-height: 1;
      color: #f8dfa2;
      text-shadow: 0 0 6px rgba(248, 223, 162, 0.9);
      pointer-events: none;
      z-index: 4;
    }

    .bs-yanyu-mark {
      position: absolute;
      bottom: 2px;
      left: 50%;
      transform: translateX(-50%);
      width: 4px;
      height: 4px;
      border-radius: 50%;
      background: #f7d699;
      box-shadow: 0 0 6px rgba(247, 214, 153, 0.9);
      pointer-events: none;
      z-index: 3;
    }

    /* ---- 層板自訂擺件系統（10 款純 CSS 光影小物件，整體放大 1.32 倍） ---- */
    .bs-decor-slot {
      --dec-scale: 1.32;
      position: relative;
      flex: 0 0 auto;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      padding: 0 4px;
      background: none;
      border: none;
      cursor: pointer;
      z-index: 3;
      transition: transform 0.2s ease, filter 0.2s ease;
    }

    .bs-decor-slot > * {
      transform: scale(var(--dec-scale));
      transform-origin: bottom center;
    }

    /* 真實去背 PNG／WebP 擺件不使用 CSS 縮放，改以原圖高清比例＋真實接觸陰影呈現 */
    .bs-decor-slot.is-real-img > * {
      transform: none;
    }

    .bs-d-real-wrap {
      position: relative;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      height: 152px;
      max-width: 150px;
    }

    .bs-d-real-img {
      display: block;
      max-height: 146px;
      max-width: 100%;
      width: auto;
      height: auto;
      object-fit: contain;
      object-position: bottom center;
      filter:
        drop-shadow(0 8px 10px rgba(0, 0, 0, 0.66))
        drop-shadow(0 2px 3px rgba(0, 0, 0, 0.55));
      user-select: none;
      -webkit-user-drag: none;
    }

    .bs-d-real-img.night-glow {
      filter:
        drop-shadow(0 0 14px rgba(112, 224, 240, 0.45))
        drop-shadow(0 8px 10px rgba(0, 0, 0, 0.66));
    }

    .bs-d-cutout-empty {
      width: 78px;
      height: 92px;
      border-radius: 8px;
      border: 1.5px dashed rgba(235, 206, 168, 0.42);
      background: rgba(18, 12, 9, 0.45);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      color: rgba(238, 214, 184, 0.72);
      font-size: 11px;
      line-height: 1.35;
      text-align: center;
      padding: 6px;
    }

    .bs-decor-slot:hover {
      transform: translateY(-4px);
      filter: brightness(1.08);
      z-index: 7;
    }

    .bs-decor-slot.push-right {
      margin-left: auto;
    }

    .bs-overlay.has-wood-tex .bs-d-frame {
      background-image:
        linear-gradient(135deg, rgba(255, 220, 180, 0.14) 0%, rgba(16, 8, 4, 0.46) 100%),
        var(--bs-wood-img);
      background-size: auto, 180px auto;
    }

    /* 1) 木質相框 */
    .bs-d-frame {
      position: relative;
      width: 70px;
      height: 86px;
      padding: 6px;
      border-radius: 4px;
      background: linear-gradient(135deg, #6e452b 0%, #4b2d1b 55%, #372013 100%);
      box-shadow:
        inset 0 1px 1px rgba(255, 224, 188, 0.28),
        inset 0 -1px 2px rgba(0, 0, 0, 0.5),
        4px 2px 10px rgba(0, 0, 0, 0.55);
      display: flex;
      flex-direction: column;
    }
    .bs-d-frame-mat {
      flex: 1;
      padding: 4px;
      background: #efe5d5;
      border-radius: 2px;
      box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.35);
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
    }
    .bs-d-frame-mat::after {
      content: "";
      position: absolute;
      inset: 0;
      background: linear-gradient(135deg, rgba(255, 255, 255, 0.22) 0%, transparent 48%, rgba(255, 255, 255, 0.05) 100%);
      pointer-events: none;
    }
    .bs-d-frame-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: 1px;
      display: block;
    }
    .bs-d-frame-empty {
      width: 100%;
      height: 100%;
      border: 1px dashed rgba(120, 92, 66, 0.45);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      color: #8b6f55;
      font-size: 9px;
      line-height: 1.3;
      text-align: center;
    }
    .bs-d-frame-plate {
      margin-top: 3px;
      height: 10px;
      border-radius: 1px;
      background: linear-gradient(90deg, #b69054, #e1c080, #a78046);
      color: #2b1d12;
      font-size: 7.5px;
      line-height: 10px;
      text-align: center;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      padding: 0 3px;
      font-weight: 600;
    }

    /* 2) 琥珀玻璃香氛蠟燭 */
    .bs-d-candle-wrap {
      position: relative;
      width: 38px;
      height: 54px;
      display: flex;
      align-items: flex-end;
      justify-content: center;
    }
    .bs-d-candle-jar {
      position: relative;
      width: 30px;
      height: 36px;
      border-radius: 4px 4px 5px 5px;
      background: linear-gradient(180deg, rgba(196, 114, 48, 0.72) 0%, rgba(126, 62, 24, 0.92) 100%);
      border: 1px solid rgba(255, 212, 152, 0.32);
      box-shadow: 0 0 22px rgba(255, 186, 92, 0.34), inset 0 6px 8px rgba(255, 232, 186, 0.25);
    }
    .bs-d-candle-jar::after {
      content: "";
      position: absolute;
      left: 5px;
      right: 5px;
      top: 12px;
      height: 11px;
      border-radius: 1px;
      background: rgba(246, 236, 220, 0.82);
    }
    .bs-d-candle-flame {
      position: absolute;
      top: 4px;
      left: 50%;
      transform: translateX(-50%);
      width: 8px;
      height: 14px;
      border-radius: 50% 50% 50% 50% / 65% 65% 35% 35%;
      background: radial-gradient(circle at 50% 65%, #fffce6 0%, #ffbd52 62%, transparent 100%);
      box-shadow: 0 0 16px rgba(255, 190, 92, 0.95);
      animation: bsFlame 2.3s ease-in-out infinite;
    }

    @keyframes bsFlame {
      0%, 100% { transform: translateX(-50%) scale(1); opacity: 0.92; }
      50% { transform: translateX(-50%) scale(1.08, 0.93); opacity: 1; }
    }

    /* 3) 垂蔓常春藤小陶盆 */
    .bs-d-ivy {
      position: relative;
      width: 52px;
      height: 68px;
      display: flex;
      align-items: flex-end;
      justify-content: center;
    }
    .bs-d-ivy-pot {
      position: relative;
      width: 34px;
      height: 30px;
      border-radius: 3px 3px 8px 8px;
      background: linear-gradient(90deg, #a76246 0%, #864831 65%, #653321 100%);
      box-shadow: inset 0 3px 4px rgba(255, 214, 184, 0.2), 2px 3px 8px rgba(0, 0, 0, 0.45);
    }
    .bs-d-ivy-pot::before {
      content: "";
      position: absolute;
      top: -5px;
      left: -3px;
      right: -3px;
      height: 7px;
      border-radius: 3px;
      background: linear-gradient(90deg, #b56d4f, #7d422c);
    }
    .bs-d-ivy-leaf {
      position: absolute;
      width: 12px;
      height: 10px;
      border-radius: 80% 0 80% 0;
      background: linear-gradient(135deg, #6d9664 0%, #3d5d3b 100%);
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
    }
    .bs-d-ivy-leaf.l1 { top: 22px; left: 8px; transform: rotate(-28deg); }
    .bs-d-ivy-leaf.l2 { top: 15px; left: 20px; transform: rotate(15deg); width: 14px; height: 11px; }
    .bs-d-ivy-leaf.l3 { top: 21px; right: 7px; transform: rotate(52deg); }
    .bs-d-ivy-leaf.l4 { top: 34px; left: 3px; transform: rotate(-68deg); width: 11px; height: 9px; }
    .bs-d-ivy-leaf.l5 { top: 47px; left: 1px; transform: rotate(-42deg); width: 10px; height: 8px; background: linear-gradient(135deg, #5d8455, #324e31); }
    .bs-d-ivy-leaf.l6 { top: 57px; left: 4px; transform: rotate(-24deg); width: 9px; height: 8px; z-index: 5; }
    .bs-d-ivy-leaf.l7 { top: 40px; right: 3px; transform: rotate(74deg); width: 10px; height: 8px; }
    .bs-d-ivy-leaf.l8 { top: 54px; right: 5px; transform: rotate(58deg); width: 9px; height: 7px; z-index: 5; }

    /* 4) 尤加利松果玻璃瓶 */
    .bs-d-euc {
      position: relative;
      width: 46px;
      height: 92px;
      display: flex;
      align-items: flex-end;
      justify-content: center;
    }
    .bs-d-euc-bottle {
      position: relative;
      width: 24px;
      height: 44px;
      border-radius: 6px 6px 5px 5px;
      background: linear-gradient(90deg, rgba(210, 224, 218, 0.26), rgba(242, 248, 244, 0.14), rgba(164, 184, 178, 0.24));
      border: 1px solid rgba(226, 238, 232, 0.34);
      box-shadow: inset 0 -10px 12px rgba(154, 182, 168, 0.15), 2px 2px 6px rgba(0, 0, 0, 0.35);
    }
    .bs-d-euc-bottle::before {
      content: "";
      position: absolute;
      top: -12px;
      left: 6px;
      width: 10px;
      height: 12px;
      border: 1px solid rgba(226, 238, 232, 0.34);
      border-bottom: none;
      border-radius: 2px 2px 0 0;
      background: rgba(215, 230, 224, 0.18);
    }
    .bs-d-euc-stem {
      position: absolute;
      bottom: 12px;
      left: 22px;
      width: 2px;
      height: 76px;
      background: #6d7f6e;
      transform: rotate(-8deg);
      transform-origin: bottom center;
    }
    .bs-d-euc-stem.s2 {
      height: 68px;
      transform: rotate(11deg);
      background: #7d8f7e;
    }
    .bs-d-euc-dot {
      position: absolute;
      width: 9px;
      height: 9px;
      border-radius: 50% 45%;
      background: linear-gradient(135deg, #98b0a1, #5e7467);
    }
    .bs-d-euc-cone {
      position: absolute;
      bottom: 1px;
      right: 1px;
      width: 13px;
      height: 16px;
      border-radius: 50% 50% 42% 42%;
      background: repeating-linear-gradient(135deg, #6d462e 0 3px, #472b1a 3px 6px);
      box-shadow: 1px 2px 4px rgba(0, 0, 0, 0.45);
    }

    /* 5) 黃銅沙漏 */
    .bs-d-hour {
      position: relative;
      width: 36px;
      height: 66px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
    }
    .bs-d-hour-cap {
      width: 34px;
      height: 5px;
      border-radius: 2px;
      background: linear-gradient(90deg, #9b7740, #e5c481, #876332);
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
    }
    .bs-d-hour-body {
      position: relative;
      width: 26px;
      flex: 1;
      border-left: 2px solid #b89152;
      border-right: 2px solid #967139;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }
    .bs-d-hour-bulb {
      width: 20px;
      height: 24px;
      background: rgba(244, 232, 208, 0.14);
      border: 1px solid rgba(255, 238, 206, 0.34);
      position: relative;
      overflow: hidden;
    }
    .bs-d-hour-bulb.top { border-radius: 2px 2px 12px 12px; }
    .bs-d-hour-bulb.bot { border-radius: 12px 12px 2px 2px; }
    .bs-d-hour-bulb.top::after {
      content: "";
      position: absolute;
      left: 2px;
      right: 2px;
      bottom: 0;
      height: 11px;
      background: linear-gradient(180deg, #e7c68c, #c59858);
      clip-path: polygon(0 0, 100% 0, 50% 100%);
    }
    .bs-d-hour-bulb.bot::after {
      content: "";
      position: absolute;
      left: 1px;
      right: 1px;
      bottom: 0;
      height: 13px;
      background: linear-gradient(180deg, #e8c992, #bc8f50);
      clip-path: polygon(50% 10%, 100% 100%, 0 100%);
    }
    .bs-d-hour-stream {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translateX(-50%);
      width: 1.5px;
      height: 18px;
      background: linear-gradient(180deg, #f3d8a3, transparent);
      animation: bsSand 2.2s linear infinite;
    }
    @keyframes bsSand {
      0%, 100% { opacity: 0.45; }
      50% { opacity: 1; }
    }

    /* 6) 橫疊舊書＋玻璃鎮紙 */
    .bs-d-stack {
      position: relative;
      width: 78px;
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .bs-d-weight {
      width: 24px;
      height: 18px;
      border-radius: 50% 50% 35% 35% / 65% 65% 35% 35%;
      background: radial-gradient(circle at 35% 30%, rgba(255, 255, 255, 0.72), rgba(164, 202, 224, 0.36) 52%, rgba(64, 96, 118, 0.55) 100%);
      border: 1px solid rgba(255, 255, 255, 0.35);
      box-shadow: 0 2px 5px rgba(0, 0, 0, 0.4);
      margin-bottom: -1px;
    }
    .bs-d-hbook {
      height: 14px;
      border-radius: 2px 4px 4px 2px;
      box-shadow: inset 0 2px 2px rgba(255, 255, 255, 0.16), 0 2px 4px rgba(0, 0, 0, 0.42);
      position: relative;
    }
    .bs-d-hbook.b1 { width: 64px; background: linear-gradient(180deg, #5d425a, #412d3f); }
    .bs-d-hbook.b2 { width: 72px; background: linear-gradient(180deg, #2d4c3e, #1d3429); }
    .bs-d-hbook.b3 { width: 76px; background: linear-gradient(180deg, #7c4b34, #553221); }
    .bs-d-hbook::after {
      content: "";
      position: absolute;
      right: 4px;
      top: 3px;
      bottom: 3px;
      width: 14px;
      background: rgba(242, 232, 214, 0.72);
      border-radius: 1px;
    }

    /* 7) 復古黃銅地球儀 */
    .bs-d-globe {
      position: relative;
      width: 56px;
      height: 76px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
    }
    .bs-d-globe-arc {
      position: relative;
      width: 46px;
      height: 46px;
      border-radius: 50%;
      border: 2px solid transparent;
      border-right-color: #d6b26f;
      border-bottom-color: #b58d4d;
      transform: rotate(22deg);
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 2px;
    }
    .bs-d-globe-ball {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background:
        radial-gradient(circle at 34% 30%, rgba(255, 248, 228, 0.55), transparent 45%),
        radial-gradient(circle at 60% 55%, #8f7b58 0%, #c8b087 42%, #766447 100%);
      box-shadow: inset -6px -6px 10px rgba(34, 24, 14, 0.52), 0 2px 6px rgba(0, 0, 0, 0.45);
    }
    .bs-d-globe-stem {
      width: 4px;
      height: 11px;
      background: linear-gradient(90deg, #98733c, #e3c280, #7c5c2d);
    }
    .bs-d-globe-base {
      width: 30px;
      height: 7px;
      border-radius: 4px 4px 2px 2px;
      background: linear-gradient(180deg, #623d26, #3c2315);
      box-shadow: 0 2px 5px rgba(0, 0, 0, 0.5);
    }

    /* 8) 迷你發光水母生態瓶 */
    .bs-d-jelly {
      position: relative;
      width: 46px;
      height: 70px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
    }
    .bs-d-jelly-cap {
      width: 32px;
      height: 5px;
      border-radius: 2px 2px 0 0;
      background: #4e3424;
    }
    .bs-d-jelly-tank {
      position: relative;
      width: 38px;
      height: 54px;
      border-radius: 4px;
      background: linear-gradient(180deg, rgba(24, 62, 74, 0.85) 0%, rgba(16, 42, 54, 0.94) 100%);
      border: 1px solid rgba(154, 224, 232, 0.36);
      box-shadow: 0 0 14px rgba(102, 214, 228, 0.26), inset 0 0 12px rgba(128, 228, 240, 0.22);
      overflow: hidden;
    }
    .bs-d-jelly.night-glow .bs-d-jelly-tank {
      box-shadow: 0 0 22px rgba(102, 226, 242, 0.46), inset 0 0 16px rgba(140, 238, 248, 0.36);
    }
    .bs-d-jelly-creature {
      position: absolute;
      top: 15px;
      left: 50%;
      transform: translateX(-50%);
      width: 14px;
      height: 9px;
      border-radius: 50% 50% 35% 35% / 75% 75% 25% 25%;
      background: radial-gradient(circle at 50% 35%, rgba(235, 252, 255, 0.95), rgba(126, 224, 240, 0.55));
      box-shadow: 0 0 10px rgba(145, 238, 250, 0.85);
      animation: bsJellyFloat 3.6s ease-in-out infinite;
    }
    .bs-d-jelly-creature::after {
      content: "";
      position: absolute;
      top: 8px;
      left: 3px;
      width: 8px;
      height: 11px;
      border-left: 1px solid rgba(190, 245, 252, 0.65);
      border-right: 1px solid rgba(190, 245, 252, 0.55);
      box-shadow: inset 3px 0 0 -2px rgba(210, 248, 255, 0.55);
    }
    @keyframes bsJellyFloat {
      0%, 100% { transform: translate(-50%, 0); }
      50% { transform: translate(-50%, -6px); }
    }
    .bs-d-jelly-base {
      width: 42px;
      height: 6px;
      border-radius: 2px;
      background: linear-gradient(180deg, #573826, #352115);
    }

    /* 9) 12/07 鑰匙紀念牌 */
    .bs-d-plaque {
      position: relative;
      width: 58px;
      height: 46px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
    }
    .bs-d-plaque-board {
      width: 52px;
      height: 34px;
      border-radius: 4px;
      background: linear-gradient(145deg, #5c3a24, #3b2315);
      border: 1px solid rgba(226, 188, 126, 0.42);
      box-shadow: 2px 3px 8px rgba(0, 0, 0, 0.48);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
    }
    .bs-d-plaque-date {
      font-size: 10px;
      font-weight: 600;
      letter-spacing: 0.12em;
      color: #ebd09d;
    }
    .bs-d-plaque-sub {
      font-size: 7.5px;
      color: rgba(235, 208, 157, 0.68);
      letter-spacing: 0.08em;
    }
    .bs-d-plaque-key {
      position: absolute;
      right: 1px;
      bottom: 2px;
      width: 14px;
      height: 6px;
      border-radius: 99px;
      border: 1.5px solid #d9b674;
      background: rgba(217, 182, 116, 0.12);
      transform: rotate(-32deg);
    }
    .bs-d-plaque-key::after {
      content: "";
      position: absolute;
      left: 11px;
      top: 1px;
      width: 11px;
      height: 2px;
      background: #d9b674;
      box-shadow: 0 2px 0 -0.3px #d9b674;
    }

    /* 10) 黑框眼鏡木架 */
    .bs-d-glasses {
      position: relative;
      width: 54px;
      height: 52px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
    }
    .bs-d-glasses-post {
      width: 14px;
      height: 30px;
      border-radius: 6px 6px 2px 2px;
      background: linear-gradient(90deg, #6e472d, #4b2f1c);
      box-shadow: 1px 2px 5px rgba(0, 0, 0, 0.45);
    }
    .bs-d-glasses-base {
      width: 34px;
      height: 6px;
      border-radius: 3px;
      background: linear-gradient(180deg, #5d3a24, #392214);
    }
    .bs-d-glasses-frame {
      position: absolute;
      top: 14px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .bs-d-glasses-lens {
      width: 19px;
      height: 15px;
      border: 2.2px solid #1a191b;
      border-radius: 4px 4px 6px 6px;
      background: linear-gradient(135deg, rgba(220, 236, 250, 0.24), rgba(255, 255, 255, 0.04));
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.45);
    }
    .bs-d-glasses-bridge {
      width: 5px;
      height: 2px;
      background: #1a191b;
      margin-bottom: 4px;
    }

    .bs-empty-slot {
      width: 100%;
      padding: 46px 12px;
      text-align: center;
      color: rgba(235, 216, 194, 0.5);
      font-size: 13px;
      letter-spacing: 0.06em;
    }

    /* ---- 彈窗、書籤卡、擺件管理 ---- */
    .bs-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 40;
      background: rgba(10, 7, 5, 0.78);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 14px;
    }

    .bs-modal-backdrop.open {
      display: flex;
    }

    .bs-book-hero {
      display: flex;
      gap: 14px;
      align-items: stretch;
      padding: 14px;
      border-radius: 14px;
      background: rgba(15, 11, 8, 0.56);
      border: 1px solid rgba(250, 226, 196, 0.14);
      margin-bottom: 14px;
    }

    .bs-mini-spine-preview {
      width: 34px;
      min-height: 92px;
      border-radius: 5px;
      flex-shrink: 0;
      box-shadow: inset 3px 0 5px rgba(255, 255, 255, 0.16), inset -4px 0 6px rgba(0, 0, 0, 0.36);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 6px 2px;
    }

    .bs-status-badge {
      display: inline-block;
      padding: 2px 9px;
      border-radius: 999px;
      font-size: 11px;
      letter-spacing: 0.04em;
    }

    .bs-status-badge.reading {
      background: rgba(229, 169, 103, 0.24);
      border: 1px solid rgba(229, 169, 103, 0.65);
      color: #ffe7c4;
    }

    .bs-status-badge.finished {
      background: rgba(123, 224, 163, 0.18);
      border: 1px solid rgba(123, 224, 163, 0.5);
      color: #b4f2cc;
    }

    .bs-status-badge.unread {
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.2);
      color: #d6c8ba;
    }

    .bs-summary-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      margin-top: 6px;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11px;
      background: rgba(156, 180, 244, 0.14);
      border: 1px solid rgba(156, 180, 244, 0.36);
      color: #d6e2ff;
    }

    .bs-bookmark-card {
      padding: 12px 13px;
      border-radius: 12px;
      background: linear-gradient(145deg, rgba(56, 39, 26, 0.62), rgba(30, 20, 14, 0.72));
      border: 1px solid rgba(235, 182, 114, 0.32);
    }

    .bs-bookmark-yanyu {
      margin-top: 10px;
      padding: 9px 12px;
      border-radius: 10px;
      background: rgba(122, 158, 196, 0.14);
      border: 1px solid rgba(156, 190, 226, 0.32);
      color: #dfeaf5;
      font-size: 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .bs-progress-track {
      width: 100%;
      height: 7px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.1);
      overflow: hidden;
      margin: 8px 0 4px;
    }

    .bs-progress-fill {
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #d78a4e, #f1ca87);
      transition: width 0.25s ease;
    }

    .bs-finish-prompt {
      margin-top: 10px;
      padding: 10px 12px;
      border-radius: 10px;
      background: rgba(123, 224, 163, 0.12);
      border: 1px solid rgba(123, 224, 163, 0.38);
      font-size: 12px;
      color: #d7f7e3;
    }

    .bs-bm-history {
      margin-top: 8px;
      font-size: 11.5px;
      color: rgba(242, 226, 206, 0.68);
    }
    .bs-bm-history summary {
      cursor: pointer;
      user-select: none;
    }
    .bs-bm-history-list {
      margin-top: 6px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding-left: 8px;
      border-left: 2px solid rgba(235, 182, 114, 0.28);
    }

    .bs-note-list {
      display: flex;
      flex-direction: column;
      gap: 9px;
      margin-bottom: 12px;
    }

    .bs-paper-note {
      position: relative;
      padding: 11px 13px;
      border-radius: 10px;
      line-height: 1.65;
      font-size: 13px;
      border-left: 3px solid #e5a967;
    }

    .bs-paper-note.jichu {
      background: rgba(246, 232, 208, 0.11);
      border-left-color: #e5a967;
      color: #f6ede2;
    }

    .bs-paper-note.yanyu {
      background: rgba(164, 188, 212, 0.12);
      border-left-color: #9bb8d6;
      color: #edf2f7;
    }

    .bs-paper-note-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      color: rgba(245, 232, 216, 0.62);
      margin-bottom: 5px;
    }

    .bs-review-card {
      padding: 13px 14px;
      border-radius: 13px;
      background: linear-gradient(145deg, rgba(44, 34, 28, 0.72), rgba(28, 22, 18, 0.78));
      border: 1px solid rgba(242, 198, 142, 0.28);
      line-height: 1.75;
      font-size: 13px;
      color: #f6ece0;
      white-space: pre-wrap;
    }

    .bs-swatch-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 6px;
    }

    .bs-swatch-btn {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      border: 2px solid transparent;
      cursor: pointer;
      padding: 0;
    }

    .bs-swatch-btn.active {
      border-color: #fff;
      transform: scale(1.12);
      box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.24);
    }

    .bs-textarea {
      width: 100%;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid rgba(250, 226, 196, 0.18);
      background: rgba(14, 10, 8, 0.65);
      color: var(--warm-text);
      font-size: 13px;
      line-height: 1.6;
      font-family: inherit;
      outline: none;
      resize: vertical;
    }

    .bs-textarea:focus {
      border-color: var(--accent);
    }

    .bs-decor-placed-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .bs-decor-placed-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 9px 11px;
      border-radius: 10px;
      background: rgba(18, 12, 9, 0.62);
      border: 1px solid rgba(250, 226, 196, 0.14);
    }

    .bs-decor-gallery {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }

    .bs-decor-card {
      padding: 10px;
      border-radius: 11px;
      background: rgba(18, 12, 9, 0.56);
      border: 1px solid rgba(250, 226, 196, 0.14);
      text-align: left;
      color: #f6ece0;
      font-family: inherit;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 4px;
      transition: border-color 0.18s ease, background 0.18s ease;
    }

    .bs-decor-card:hover {
      background: rgba(255, 255, 255, 0.06);
      border-color: rgba(229, 169, 103, 0.55);
    }

    .bs-decor-card.active {
      background: rgba(229, 169, 103, 0.16);
      border-color: rgba(229, 169, 103, 0.78);
    }

    .bs-photo-lightbox {
      width: 100%;
      padding: 14px;
      border-radius: 12px;
      background: linear-gradient(145deg, #5a3822, #382113);
      border: 2px solid rgba(228, 189, 130, 0.34);
      box-shadow: inset 0 0 18px rgba(0, 0, 0, 0.45);
      margin-bottom: 14px;
    }
    .bs-photo-lightbox-mat {
      background: #f1e7d7;
      padding: 10px;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 180px;
    }
    .bs-photo-lightbox-mat img {
      max-width: 100%;
      max-height: 300px;
      object-fit: contain;
      border-radius: 2px;
      display: block;
    }
    .bs-photo-caption-plate {
      margin-top: 10px;
      text-align: center;
      font-size: 12.5px;
      color: #f0d7a8;
      letter-spacing: 0.08em;
    }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     5. 建立書櫃與子彈窗 DOM
     ========================= */
  document.getElementById('bookshelfSceneOverlay')?.remove();
  document.getElementById('bookshelfDetailModal')?.remove();

  const bsOverlay = document.createElement('div');
  bsOverlay.id = 'bookshelfSceneOverlay';
  bsOverlay.className = 'bs-overlay';
  bsOverlay.innerHTML = `
    <div class="bs-warm-lamp-glow"></div>

    <header class="bs-header">
      <div class="bs-header-left">
        <button class="bs-pill-btn" type="button" id="bsCloseBtn">‹ 回客廳</button>
        <span class="bs-title">小木屋書櫃</span>
      </div>
      <div class="bs-header-right">
        <button class="bs-pill-btn" type="button" id="bsDecorBtn">✦ 擺件</button>
        <button class="bs-pill-btn" type="button" id="bsBackupBtn">備份</button>
        <button class="bs-pill-btn primary" type="button" id="bsAddBookBtn">＋ 放新書</button>
      </div>
    </header>

    <div class="bs-filter-bar">
      <div class="bs-filter-chips" id="bsFilterChips">
        <button class="bs-chip active" type="button" data-filter="all">全部</button>
        <button class="bs-chip" type="button" data-filter="reading">看到一半</button>
        <button class="bs-chip" type="button" data-filter="finished">看完了</button>
        <button class="bs-chip" type="button" data-filter="unread">還沒看</button>
        <button class="bs-chip" type="button" data-filter="yanyu">晏聿放的書</button>
      </div>
      <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
        <select class="bs-cat-select" id="bsCategoryFilter" aria-label="篩選分類">
          <option value="all">全部分類</option>
          ${CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join('')}
        </select>
        <div class="hint-text" id="bsCountLabel" style="margin:0; white-space:nowrap;"></div>
      </div>
    </div>

    <div class="bs-cabinet-scroll">
      <div class="bs-cabinet" id="bsCabinet"></div>
    </div>
  `;

  const bsModal = document.createElement('div');
  bsModal.id = 'bookshelfDetailModal';
  bsModal.className = 'bs-modal-backdrop';
  bsModal.innerHTML = `
    <div class="modal-card wide" style="max-width:520px;">
      <div class="modal-header">
        <h2 class="modal-title" id="bsModalTitle">書本</h2>
        <button class="close-btn" type="button" id="bsModalClose">×</button>
      </div>
      <div class="modal-body" id="bsModalBody"></div>
    </div>
  `;

  document.body.appendChild(bsOverlay);
  document.body.appendChild(bsModal);

  const bsCabinet = document.getElementById('bsCabinet');
  const bsCountLabel = document.getElementById('bsCountLabel');
  const bsCategoryFilter = document.getElementById('bsCategoryFilter');
  const bsModalTitle = document.getElementById('bsModalTitle');
  const bsModalBody = document.getElementById('bsModalBody');

  let isBookshelfOpen = false;
  let activeFilter = 'all';
  let activeCategory = 'all';

  function openBsModal(title, renderFn) {
    bsModalTitle.textContent = title;
    bsModalBody.innerHTML = '';
    renderFn(bsModalBody);
    bsModal.classList.add('open');
  }

  function closeBsModal() {
    bsModal.classList.remove('open');
  }

  document.getElementById('bsModalClose').addEventListener('click', closeBsModal);
  bsModal.addEventListener('click', (e) => {
    if (e.target === bsModal) closeBsModal();
  });

  /* =========================
     6. 呼叫晏聿寫讀書紙條／讀後感（自動帶入簡介檔）
     ========================= */
  async function requestYanyuNote(book) {
    const summary = await loadBookSummary(book.id);
    const enrichedBook = summary ? { ...book, summary } : book;

    if (window.CabinYanyu && typeof window.CabinYanyu.leaveBookNote === 'function') {
      try {
        const res = await window.CabinYanyu.leaveBookNote(enrichedBook);
        if (res) return String(res).trim();
      } catch (err) {
        console.warn('CabinYanyu.leaveBookNote 失敗：', err);
      }
    }

    const cfg = app.getApiConfig ? app.getApiConfig() : {};
    if (cfg && cfg.apiKey) {
      const existingNotes = (book.notes || [])
        .slice(-4)
        .map((n) => `${n.author === 'yanyu' ? '晏聿' : '霽初'}${n.page ? `(${n.page})` : ''}：${n.text}`)
        .join('\n');

      const summaryBlock = summary ? `\n書本簡介／摘要：\n${summary.slice(0, 1800)}` : '';
      const reply = await app.callAI({
        systemPrompt: '你是晏聿，35歲，霽初的年上伴侶，溫柔細膩。請寫一張夾在書頁裡的簡短手寫小紙條給霽初（1～2 句）。只輸出紙條文字，嚴禁任何括號動作、旁白或情境描寫。',
        messages: [{
          role: 'user',
          content: `書名：《${book.title}》${book.author ? `（作者：${book.author}）` : ''}，狀態：${STATUS_META[book.status]?.label || '閱讀中'}${book.progress ? `（${book.progress}）` : ''}。${summaryBlock}\n原本的紙條：\n${existingNotes || '無'}`
        }],
        temperature: 0.85
      });
      if (reply) return reply.trim();
    }

    const fallbacks = [
      `看你把《${book.title}》放在這層，晚上泡杯熱茶翻幾頁應該挺舒服的。`,
      `這本先幫你夾張紙條，看到喜歡的地方再指給我看。`,
      `慢慢看就好，這本不急著一天翻完，眼睛累了記得抬頭休息。`
    ];
    return fallbacks[Math.floor(Math.random() * fallbacks.length)];
  }

  async function requestYanyuReview(book) {
    const summary = await loadBookSummary(book.id);
    const enrichedBook = summary ? { ...book, summary } : book;

    if (window.CabinYanyu && typeof window.CabinYanyu.writeBookReview === 'function') {
      try {
        const res = await window.CabinYanyu.writeBookReview(enrichedBook);
        if (res) return String(res).trim();
      } catch (err) {
        console.warn('CabinYanyu.writeBookReview 失敗：', err);
      }
    }

    const cfg = app.getApiConfig ? app.getApiConfig() : {};
    if (cfg && cfg.apiKey) {
      const existingNotes = (book.notes || [])
        .slice(-5)
        .map((n) => `${n.author === 'yanyu' ? '晏聿' : '霽初'}：${n.text}`)
        .join('\n');

      const summaryBlock = summary ? `\n書本簡介／摘要：\n${summary.slice(0, 2500)}` : '';
      const reply = await app.callAI({
        systemPrompt: '你是晏聿，35歲，霽初的年上伴侶，溫柔細膩。請針對這本書寫一段約 90～150 字的讀後感留在書末紀錄裡。若有提供書本簡介／摘要，請依據摘要寫出你的評價；只輸出讀後感文字，嚴禁任何括號動作、旁白或情境描寫。',
        messages: [{
          role: 'user',
          content: `書名：《${book.title}》${book.author ? `，作者：${book.author}` : ''}${book.category ? `，分類：${book.category}` : ''}。${summaryBlock}\n書裡留過的紙條：\n${existingNotes || '無'}`
        }],
        temperature: 0.85
      });
      if (reply) return reply.trim();
    }

    return `合上《${book.title}》以後在燈下安靜坐了一會兒。有些句子剛翻過去時沒覺得特別，反倒是放回書櫃以後才慢慢回甘。等你有空，我們可以聊聊你最喜歡哪一段。`;
  }

  /* =========================
     7. 擺件 DOM 繪製與互動彈窗（含相框照片檢視／更換）
     ========================= */
  function buildDecorElement(decor, pushRight = false) {
    const meta = DECOR_MAP[decor.type];
    if (!meta) return null;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `bs-decor-slot${pushRight ? ' push-right' : ''}`;
    btn.style.minWidth = `${meta.width}px`;
    btn.title = decor.caption ? `${meta.name}：${decor.caption}` : meta.name;

    // 檢查是否有對應的真實去背圖片（./decor/{type}.png 或 .webp）
    const assetKey = getDecorAssetKey(decor.type);
    const assetInfo = ensureDecorImage(assetKey);
    if (assetInfo && assetInfo.status === 'ok' && assetInfo.url) {
      btn.classList.add('is-real-img');
      const glowCls = decor.type === 'jellyfish_jar' && isNightAmbience() ? ' night-glow' : '';
      btn.innerHTML = `
        <div class="bs-d-real-wrap" style="max-width:${Math.max(meta.width, 96)}px;">
          <img class="bs-d-real-img${glowCls}" src="${assetInfo.url}" alt="${escapeHtml(meta.name)}" />
        </div>
      `;
      btn.addEventListener('click', () => openDecorItemModal(decor.id));
      return btn;
    }

    if (decor.type === 'custom_decor') {
      btn.classList.add('is-real-img');
      const cached = photoCache.get(decor.id) || '';
      btn.innerHTML = `
        <div class="bs-d-real-wrap" data-cutout-mat="${escapeHtml(decor.id)}" style="max-width:${Math.max(meta.width, 118)}px;">
          ${cached
            ? `<img class="bs-d-real-img" src="${cached}" alt="${escapeHtml(decor.caption || '自訂擺件')}" />`
            : `<div class="bs-d-cutout-empty"><span>＋</span><span>上傳去背圖</span></div>`}
        </div>
      `;
      if (!cached && decor.hasPhoto) {
        loadDecorPhoto(decor.id).then((url) => {
          if (!url) return;
          const mat = btn.querySelector('[data-cutout-mat]');
          if (mat) mat.innerHTML = `<img class="bs-d-real-img" src="${url}" alt="${escapeHtml(decor.caption || '自訂擺件')}" />`;
        });
      }
      btn.addEventListener('click', () => openDecorItemModal(decor.id));
      return btn;
    }

    if (decor.type === 'photo_frame') {
      const cached = photoCache.get(decor.id) || '';
      btn.innerHTML = `
        <div class="bs-d-frame">
          <div class="bs-d-frame-mat" data-photo-mat="${escapeHtml(decor.id)}">
            ${cached
              ? `<img class="bs-d-frame-img" src="${cached}" alt="${escapeHtml(decor.caption || '相框照片')}" />`
              : `<div class="bs-d-frame-empty"><span>＋</span><span>放照片</span></div>`}
          </div>
          ${decor.caption ? `<div class="bs-d-frame-plate">${escapeHtml(decor.caption)}</div>` : ''}
        </div>
      `;
      if (!cached && decor.hasPhoto) {
        loadDecorPhoto(decor.id).then((url) => {
          if (!url) return;
          const mat = btn.querySelector('[data-photo-mat]');
          if (mat) mat.innerHTML = `<img class="bs-d-frame-img" src="${url}" alt="${escapeHtml(decor.caption || '相框照片')}" />`;
        });
      }
    } else if (decor.type === 'candle') {
      btn.innerHTML = `
        <div class="bs-d-candle-wrap">
          <div class="bs-d-candle-flame"></div>
          <div class="bs-d-candle-jar"></div>
        </div>
      `;
    } else if (decor.type === 'ivy') {
      btn.innerHTML = `
        <div class="bs-d-ivy">
          <span class="bs-d-ivy-leaf l1"></span>
          <span class="bs-d-ivy-leaf l2"></span>
          <span class="bs-d-ivy-leaf l3"></span>
          <span class="bs-d-ivy-leaf l4"></span>
          <span class="bs-d-ivy-leaf l5"></span>
          <span class="bs-d-ivy-leaf l6"></span>
          <span class="bs-d-ivy-leaf l7"></span>
          <span class="bs-d-ivy-leaf l8"></span>
          <div class="bs-d-ivy-pot"></div>
        </div>
      `;
    } else if (decor.type === 'eucalyptus') {
      btn.innerHTML = `
        <div class="bs-d-euc">
          <div class="bs-d-euc-stem">
            <span class="bs-d-euc-dot" style="top:4px; left:-6px;"></span>
            <span class="bs-d-euc-dot" style="top:14px; left:3px;"></span>
            <span class="bs-d-euc-dot" style="top:24px; left:-7px;"></span>
            <span class="bs-d-euc-dot" style="top:34px; left:2px;"></span>
          </div>
          <div class="bs-d-euc-stem s2">
            <span class="bs-d-euc-dot" style="top:6px; left:2px;"></span>
            <span class="bs-d-euc-dot" style="top:18px; left:-6px;"></span>
            <span class="bs-d-euc-dot" style="top:28px; left:3px;"></span>
          </div>
          <div class="bs-d-euc-bottle"></div>
          <div class="bs-d-euc-cone"></div>
        </div>
      `;
    } else if (decor.type === 'hourglass') {
      btn.innerHTML = `
        <div class="bs-d-hour">
          <div class="bs-d-hour-cap"></div>
          <div class="bs-d-hour-body">
            <div class="bs-d-hour-bulb top"></div>
            <div class="bs-d-hour-stream"></div>
            <div class="bs-d-hour-bulb bot"></div>
          </div>
          <div class="bs-d-hour-cap"></div>
        </div>
      `;
    } else if (decor.type === 'bookstack') {
      btn.innerHTML = `
        <div class="bs-d-stack">
          <div class="bs-d-weight"></div>
          <div class="bs-d-hbook b1"></div>
          <div class="bs-d-hbook b2"></div>
          <div class="bs-d-hbook b3"></div>
        </div>
      `;
    } else if (decor.type === 'globe') {
      btn.innerHTML = `
        <div class="bs-d-globe">
          <div class="bs-d-globe-arc"><div class="bs-d-globe-ball"></div></div>
          <div class="bs-d-globe-stem"></div>
          <div class="bs-d-globe-base"></div>
        </div>
      `;
    } else if (decor.type === 'jellyfish_jar') {
      const nightCls = isNightAmbience() ? ' night-glow' : '';
      btn.innerHTML = `
        <div class="bs-d-jelly${nightCls}">
          <div class="bs-d-jelly-cap"></div>
          <div class="bs-d-jelly-tank"><div class="bs-d-jelly-creature"></div></div>
          <div class="bs-d-jelly-base"></div>
        </div>
      `;
    } else if (decor.type === 'key_plaque') {
      btn.innerHTML = `
        <div class="bs-d-plaque">
          <div class="bs-d-plaque-board">
            <div class="bs-d-plaque-date">12·07</div>
            <div class="bs-d-plaque-sub">CABIN</div>
          </div>
          <div class="bs-d-plaque-key"></div>
        </div>
      `;
    } else if (decor.type === 'glasses_stand') {
      const resting = isYanyuGlassesOnStand();
      btn.innerHTML = `
        <div class="bs-d-glasses">
          ${resting ? `
            <div class="bs-d-glasses-frame">
              <div class="bs-d-glasses-lens"></div>
              <div class="bs-d-glasses-bridge"></div>
              <div class="bs-d-glasses-lens"></div>
            </div>
          ` : ''}
          <div class="bs-d-glasses-post"></div>
          <div class="bs-d-glasses-base"></div>
        </div>
      `;
    }

    btn.addEventListener('click', () => openDecorItemModal(decor.id));
    return btn;
  }

  function openDecorItemModal(decorId) {
    const list = getDecors();
    const decor = list.find((d) => d.id === decorId);
    if (!decor) return;
    const meta = DECOR_MAP[decor.type];
    if (!meta) return;

    const maxShelf = Math.max(4, ...list.map((d) => (d.shelf || 0) + 1));

    openBsModal(meta.name, (body) => {
      const glassesHint = decor.type === 'glasses_stand'
        ? (isYanyuGlassesOnStand()
            ? '晏聿現在正在休息或剛醒，他的黑框眼鏡正安靜掛在架子上。'
            : '晏聿現在戴著眼鏡，木架暫時空著。')
        : meta.desc;

      body.innerHTML = `
        ${meta.supportsPhoto ? `
          <div class="bs-photo-lightbox" style="${meta.isCutout ? 'background:radial-gradient(circle at center, #332218, #19100b);' : ''}">
            <div class="bs-photo-lightbox-mat" id="bsPhotoPreviewMat" style="${meta.isCutout ? 'background:transparent;' : ''}">
              <div class="hint-text" style="color:${meta.isCutout ? '#c9b49c' : '#7d644c'}; margin:0;">${meta.isCutout ? '尚未上傳去背擺件圖，點下方按鈕選一張透明 PNG／WebP。' : '尚未放入照片，點下方按鈕選一張放進相框吧。'}</div>
            </div>
            <div class="bs-photo-caption-plate" id="bsPhotoCaptionPreview">${escapeHtml(decor.caption || '')}</div>
          </div>
        ` : `
          <div class="section-block">
            <div class="hint-text" style="margin:0; line-height:1.7;">${escapeHtml(glassesHint)}</div>
          </div>
        `}

        <div class="section-block">
          ${meta.supportsPhoto ? `
            <div class="field">
              <label>${meta.isCutout ? '透明去背擺件圖（PNG／WebP，保留透明背景）' : '相框裡的照片（僅存於本機瀏覽器）'}</label>
              <div class="row-actions" style="gap:8px;">
                <label class="btn primary" style="cursor:pointer; flex:1; text-align:center;">
                  ${meta.isCutout ? '＋ 選擇／更換去背圖' : '＋ 選擇／更換照片'}
                  <input type="file" id="bsDecorPhotoInput" accept="image/*" hidden />
                </label>
                <button class="btn" type="button" id="bsDecorClearPhotoBtn">移除圖片</button>
              </div>
            </div>
            <div class="field">
              <label for="bsDecorCaptionInput">${meta.isCutout ? '擺件名稱（選填，例如：石膏胸像、亮燈書立）' : '相框小銅牌註記（選填，例如：12/07 小木屋）'}</label>
              <input class="input" id="bsDecorCaptionInput" type="text" maxlength="24" placeholder="${meta.isCutout ? '幫這件擺設取個名字...' : '寫一小句紀念文字...'}" />
            </div>
          ` : ''}

          <div class="row-actions" style="gap:10px;">
            <div style="flex:1;">
              <label style="display:block; font-size:12px; color:var(--warm-muted); margin-bottom:6px;">放在第幾層</label>
              <select class="select" id="bsDecorShelfSel">
                ${Array.from({ length: maxShelf }, (_, idx) => `<option value="${idx}">第 ${idx + 1} 層</option>`).join('')}
              </select>
            </div>
            <div style="flex:1;">
              <label style="display:block; font-size:12px; color:var(--warm-muted); margin-bottom:6px;">橫向位置</label>
              <select class="select" id="bsDecorAlignSel">
                <option value="left">靠左（書排在後面）</option>
                <option value="center">中間（書分兩邊排）</option>
                <option value="right">靠右（書排完之後）</option>
              </select>
            </div>
          </div>
        </div>

        <div class="row-actions" style="justify-content:space-between;">
          <button class="btn danger" type="button" id="bsDecorRemoveBtn">從書櫃收起來</button>
          <div class="row-actions" style="gap:6px;">
            <button class="btn" type="button" id="bsDecorManageAllBtn">管理全部擺件</button>
            <button class="btn primary" type="button" id="bsDecorSaveBtn">儲存位置</button>
          </div>
        </div>
      `;

      const shelfSel = body.querySelector('#bsDecorShelfSel');
      const alignSel = body.querySelector('#bsDecorAlignSel');
      shelfSel.value = String(decor.shelf || 0);
      alignSel.value = decor.align || 'right';

      let pendingPhotoData = null; // undefined = unchanged, '' = cleared, 'data:...' = new photo
      const captionInput = body.querySelector('#bsDecorCaptionInput');
      const previewMat = body.querySelector('#bsPhotoPreviewMat');
      const captionPreview = body.querySelector('#bsPhotoCaptionPreview');

      if (meta.supportsPhoto) {
        captionInput.value = decor.caption || '';
        captionInput.addEventListener('input', () => {
          captionPreview.textContent = captionInput.value.trim();
        });

        const showPreview = (url) => {
          if (url) {
            previewMat.innerHTML = `<img src="${url}" alt="相框照片" />`;
          } else {
            previewMat.innerHTML = '<div class="hint-text" style="color:#7d644c; margin:0;">尚未放入照片，點下方按鈕選一張放進相框吧。</div>';
          }
        };

        if (decor.hasPhoto || photoCache.has(decor.id)) {
          loadDecorPhoto(decor.id).then((url) => showPreview(url));
        }

        body.querySelector('#bsDecorPhotoInput').addEventListener('change', async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          try {
            const compressed = await compressImageFile(file, 640, 0.84, { keepAlpha: Boolean(meta.isCutout) });
            pendingPhotoData = compressed;
            showPreview(compressed);
            app.showToast('已選好照片，記得點「儲存位置」套用');
          } catch (err) {
            app.showToast(err.message || '圖片處理失敗');
          } finally {
            e.target.value = '';
          }
        });

        body.querySelector('#bsDecorClearPhotoBtn').addEventListener('click', () => {
          pendingPhotoData = '';
          showPreview('');
        });
      }

      body.querySelector('#bsDecorManageAllBtn').addEventListener('click', () => openDecorManagerModal());

      body.querySelector('#bsDecorRemoveBtn').addEventListener('click', async () => {
        const next = getDecors().filter((x) => x.id !== decor.id);
        saveDecors(next);
        if (meta.supportsPhoto) await saveDecorPhoto(decor.id, '');
        renderBookshelf();
        closeBsModal();
        app.showToast(`已把「${meta.name}」收起來`);
        app.emit('bookshelf:decor_changed', { action: 'remove', decor, name: meta.name });
      });

      body.querySelector('#bsDecorSaveBtn').addEventListener('click', async () => {
        const all = getDecors();
        const target = all.find((x) => x.id === decor.id);
        if (!target) return;
        target.shelf = Number(shelfSel.value) || 0;
        target.align = ['left', 'center', 'right'].includes(alignSel.value) ? alignSel.value : 'right';
        if (meta.supportsPhoto) {
          target.caption = captionInput.value.trim().slice(0, 24);
          if (pendingPhotoData !== null) {
            await saveDecorPhoto(target.id, pendingPhotoData);
            target.hasPhoto = Boolean(pendingPhotoData);
          }
        }
        saveDecors(all);
        renderBookshelf();
        closeBsModal();
        app.showToast(`已更新「${meta.name}」的位置`);
        app.emit('bookshelf:decor_changed', { action: 'update', decor: target, name: meta.name });
      });
    });
  }

  function openDecorManagerModal() {
    let selectedType = 'photo_frame';
    let draftShelf = 0;
    let draftAlign = 'right';
    let draftPhotoData = '';

    openBsModal('書櫃擺件佈置', (body) => {
      function renderManager() {
        const placed = getDecors();
        const maxShelf = Math.max(4, ...placed.map((d) => (d.shelf || 0) + 1));
        const selMeta = DECOR_MAP[selectedType] || DECOR_CATALOG[0];

        body.innerHTML = `
          <div class="section-block">
            <h3 class="section-title" style="margin-bottom:8px;">目前已擺上的物件（${placed.length}）</h3>
            <div class="bs-decor-placed-list">
              ${placed.length === 0
                ? '<div class="hint-text" style="margin:0;">書櫃上還沒有擺件，從下面挑喜歡的擺上去吧，書本會自動跳過它們的位置。</div>'
                : placed.map((d) => {
                    const m = DECOR_MAP[d.type];
                    return `
                      <div class="bs-decor-placed-row">
                        <div style="min-width:0;">
                          <div style="font-size:13px; color:#f6ece0;">${escapeHtml(m?.name || d.type)}${d.caption ? ` · 「${escapeHtml(d.caption)}」` : ''}</div>
                          <div class="hint-text" style="margin:2px 0 0 0;">第 ${(d.shelf || 0) + 1} 層 · ${ALIGN_LABELS[d.align] || '靠右'}${d.hasPhoto ? ' · 已放照片' : ''}</div>
                        </div>
                        <div class="row-actions" style="gap:5px; flex-shrink:0;">
                          <button class="btn" type="button" data-edit-dec="${d.id}" style="padding:4px 9px; font-size:11.5px;">調整</button>
                          <button class="btn danger" type="button" data-del-dec="${d.id}" style="padding:4px 8px; font-size:11.5px;">收起</button>
                        </div>
                      </div>
                    `;
                  }).join('')}
            </div>
          </div>

          <div class="section-block">
            <h3 class="section-title" style="margin-bottom:8px;">挑選新擺件放上層板</h3>
            <div class="bs-decor-gallery" id="bsDecorGallery">
              ${DECOR_CATALOG.map((item) => {
                const count = placed.filter((x) => x.type === item.type).length;
                const disabled = !item.allowMultiple && count > 0;
                return `
                  <button
                    class="bs-decor-card${selectedType === item.type ? ' active' : ''}"
                    type="button"
                    data-pick-type="${item.type}"
                    style="${disabled ? 'opacity:0.55;' : ''}"
                  >
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
                      <span style="font-size:12.5px; font-weight:500;">${escapeHtml(item.name)}</span>
                      ${count > 0 ? `<span style="font-size:10px; color:#e5c38e;">已放 ${count}</span>` : ''}
                    </div>
                    <div style="font-size:11px; color:rgba(242,226,206,0.64); line-height:1.45;">${escapeHtml(item.desc)}</div>
                  </button>
                `;
              }).join('')}
            </div>

            <div style="margin-top:12px; padding-top:12px; border-top:1px solid rgba(250,226,196,0.12);">
              <div class="row-actions" style="gap:10px; margin-bottom:10px;">
                <div style="flex:1;">
                  <label style="display:block; font-size:12px; color:var(--warm-muted); margin-bottom:5px;">要放第幾層</label>
                  <select class="select" id="bsNewDecShelf">
                    ${Array.from({ length: maxShelf }, (_, idx) => `<option value="${idx}" ${draftShelf === idx ? 'selected' : ''}>第 ${idx + 1} 層</option>`).join('')}
                  </select>
                </div>
                <div style="flex:1;">
                  <label style="display:block; font-size:12px; color:var(--warm-muted); margin-bottom:5px;">位置（書本會自動讓開）</label>
                  <select class="select" id="bsNewDecAlign">
                    <option value="left" ${draftAlign === 'left' ? 'selected' : ''}>靠左（排在書前面）</option>
                    <option value="center" ${draftAlign === 'center' ? 'selected' : ''}>中間（夾在書之間）</option>
                    <option value="right" ${draftAlign === 'right' ? 'selected' : ''}>靠右（排在書後面）</option>
                  </select>
                </div>
              </div>

              ${selMeta.supportsPhoto ? `
                <div class="field" style="margin-bottom:10px;">
                  <label>${selMeta.isCutout ? '上傳透明去背擺件圖（PNG／WebP，保留透明背景）' : '先選一張照片放進相框（也可擺上去之後再補）'}</label>
                  <div class="row-actions" style="gap:8px; align-items:center;">
                    <label class="btn" style="cursor:pointer; font-size:12px;">
                      ${selMeta.isCutout ? '＋ 選擇去背圖' : '＋ 選擇照片'}
                      <input type="file" id="bsNewFramePhoto" accept="image/*" hidden />
                    </label>
                    <span class="hint-text" id="bsNewFramePhotoMeta" style="margin:0;">${draftPhotoData ? '已選好圖片' : '尚未選擇圖片'}</span>
                  </div>
                </div>
                <div class="field" style="margin-bottom:10px;">
                  <label for="bsNewFrameCaption">${selMeta.isCutout ? '擺件名稱（選填，例如：維納斯胸像、古董帆船）' : '相框小銅牌文字（選填）'}</label>
                  <input class="input" id="bsNewFrameCaption" type="text" maxlength="24" placeholder="${selMeta.isCutout ? '幫這件擺設取個名字...' : '例如：12/07 搬進小木屋'}" />
                </div>
              ` : ''}

              <button class="btn primary" type="button" id="bsPlaceNewDecorBtn" style="width:100%;">
                把「${escapeHtml(selMeta.name)}」擺上第 ${draftShelf + 1} 層（${ALIGN_LABELS[draftAlign]}）
              </button>
            </div>
          </div>
        `;

        body.querySelectorAll('[data-edit-dec]').forEach((b) => {
          b.addEventListener('click', () => openDecorItemModal(b.dataset.editDec));
        });

        body.querySelectorAll('[data-del-dec]').forEach((b) => {
          b.addEventListener('click', async () => {
            const id = b.dataset.delDec;
            const target = getDecors().find((x) => x.id === id);
            saveDecors(getDecors().filter((x) => x.id !== id));
            if (target && DECOR_MAP[target.type]?.supportsPhoto) await saveDecorPhoto(id, '');
            renderBookshelf();
            renderManager();
            app.showToast('已收起擺件');
          });
        });

        body.querySelectorAll('[data-pick-type]').forEach((b) => {
          b.addEventListener('click', () => {
            selectedType = b.dataset.pickType;
            draftPhotoData = '';
            renderManager();
          });
        });

        const shelfEl = body.querySelector('#bsNewDecShelf');
        const alignEl = body.querySelector('#bsNewDecAlign');
        const placeBtn = body.querySelector('#bsPlaceNewDecorBtn');

        const syncPlaceBtnText = () => {
          placeBtn.textContent = `把「${selMeta.name}」擺上第 ${draftShelf + 1} 層（${ALIGN_LABELS[draftAlign]}）`;
        };
        shelfEl.addEventListener('change', () => {
          draftShelf = Number(shelfEl.value) || 0;
          syncPlaceBtnText();
        });
        alignEl.addEventListener('change', () => {
          draftAlign = alignEl.value;
          syncPlaceBtnText();
        });

        const photoInput = body.querySelector('#bsNewFramePhoto');
        if (photoInput) {
          photoInput.addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
              draftPhotoData = await compressImageFile(file, 640, 0.84, { keepAlpha: Boolean(selMeta.isCutout) });
              const metaEl = body.querySelector('#bsNewFramePhotoMeta');
              if (metaEl) metaEl.textContent = `已選好「${file.name.slice(0, 18)}」`;
            } catch (err) {
              app.showToast(err.message || '圖片處理失敗');
            } finally {
              e.target.value = '';
            }
          });
        }

        placeBtn.addEventListener('click', async () => {
          const all = getDecors();
          if (!selMeta.allowMultiple && all.some((x) => x.type === selectedType)) {
            app.showToast(`「${selMeta.name}」已經擺在書櫃上了，點上方「調整」就能換位置`);
            return;
          }
          const caption = selMeta.supportsPhoto
            ? String(body.querySelector('#bsNewFrameCaption')?.value || '').trim().slice(0, 24)
            : '';
          const newDecor = {
            id: uid('dec'),
            type: selectedType,
            shelf: draftShelf,
            align: draftAlign,
            caption,
            hasPhoto: Boolean(selMeta.supportsPhoto && draftPhotoData)
          };
          if (newDecor.hasPhoto) {
            await saveDecorPhoto(newDecor.id, draftPhotoData);
          }
          all.push(newDecor);
          saveDecors(all);
          draftPhotoData = '';
          renderBookshelf();
          renderManager();
          app.showToast(`已把「${selMeta.name}」放到第 ${draftShelf + 1} 層`);
          recordActivity('decor_added', `在書櫃第 ${draftShelf + 1} 層擺上了${selMeta.name}${caption ? `「${caption}」` : ''}`);
          app.emit('bookshelf:decor_changed', { action: 'add', decor: newDecor, name: selMeta.name });
        });
      }

      renderManager();
    });
  }

  /* =========================
     8. 渲染立體木質書櫃（書本自動繞過擺件寬度與位置順流排開）
     ========================= */
  function createSpineElement(book, isTilted = false) {
    const st = book.style || randomSpineStyle();
    const color = getColorObj(st.colorId);
    const design = st.design || 'classic';
    const yReading = getYanyuReadingInfo(book);
    const showJichuRibbon = hasJichuRibbon(book);
    const showYanyuRibbon = Boolean(yReading && yReading.reading);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `bs-spine design-${design}${isTilted ? ' tilted' : ''}`;
    btn.style.height = `${st.height || 168}px`;
    btn.style.width = `${st.width || 42}px`;
    btn.style.setProperty('--sp-bg', color.bg);
    btn.style.setProperty('--sp-dark', color.dark);
    btn.style.setProperty('--sp-accent', color.accent);
    btn.style.background = `linear-gradient(90deg, ${color.bg} 0%, ${color.dark} 100%)`;
    btn.style.color = color.text;

    const bmText = formatBookmarkSummary(book.bookmark, book.progress);
    btn.title = `${book.title}（${STATUS_META[book.status]?.label || ''}${bmText ? ` · ${bmText}` : ''}）`;

    const hasYanyuReview = Boolean(book.yanyuReview?.text);
    const hasYanyuTouch = hasYanyuReview || (book.notes || []).some((n) => n.author === 'yanyu');
    const showBands = design === 'classic' || design === 'vintage';
    const catShort = CATEGORY_SHORT[book.category] || '書';

    const ribbonsHtml = (showJichuRibbon || showYanyuRibbon)
      ? `<span class="bs-ribbon-group">
           ${showJichuRibbon ? '<span class="bs-ribbon jichu" title="霽初的書籤"></span>' : ''}
           ${showYanyuRibbon ? '<span class="bs-ribbon yanyu" title="晏聿正在翻讀"></span>' : ''}
         </span>`
      : '';

    const bandsHtml = showBands
      ? '<span class="bs-spine-band top1"></span><span class="bs-spine-band top2"></span><span class="bs-spine-band bot1"></span>'
      : '';

    const markHtml = (book.status === 'finished' && hasYanyuReview)
      ? '<span class="bs-seal-mark" title="已讀完 · 晏聿留有讀後感">✦</span>'
      : (hasYanyuTouch ? '<span class="bs-yanyu-mark" title="晏聿留有紙條或感想"></span>' : '');

    btn.innerHTML = `
      ${ribbonsHtml}
      ${bandsHtml}
      <span class="bs-spine-title">${escapeHtml(book.title)}</span>
      <span class="bs-spine-cat">${escapeHtml(catShort)}</span>
      ${markHtml}
    `;

    btn.addEventListener('click', () => openBookDetailModal(book.id));
    return btn;
  }

  function renderBookshelf() {
    const allBooks = getBooks();
    let filtered = allBooks;

    if (activeFilter === 'yanyu') {
      filtered = filtered.filter((b) => b.owner === 'yanyu');
    } else if (activeFilter !== 'all') {
      filtered = filtered.filter((b) => b.status === activeFilter);
    }

    if (activeCategory !== 'all') {
      filtered = filtered.filter((b) => (b.category || '其他') === activeCategory);
    }

    const readingCnt = allBooks.filter((b) => b.status === 'reading').length;
    const finishedCnt = allBooks.filter((b) => b.status === 'finished').length;
    bsCountLabel.textContent = `${filtered.length}/${allBooks.length} 本 · 在看 ${readingCnt} · 已讀 ${finishedCnt}`;

    const decors = getDecors();
    const highestDecorShelf = decors.reduce((mx, d) => Math.max(mx, Number(d.shelf) || 0), 0);
    const minShelves = Math.max(3, highestDecorShelf + 1);

    const cabinetW = Math.min(736, Math.max(260, window.innerWidth - 68));
    const bookQueue = [...filtered];
    const shelves = [];
    let rowIdx = 0;

    // 依每層已放置的擺件寬度扣除空間，剩下的寬度自動填入書本並讓多餘書本順流到下一層
    while (rowIdx < minShelves || bookQueue.length > 0) {
      const rowDecors = decors.filter((d) => (Number(d.shelf) || 0) === rowIdx);
      const leftDecors = rowDecors.filter((d) => d.align === 'left');
      const centerDecors = rowDecors.filter((d) => d.align === 'center');
      const rightDecors = rowDecors.filter((d) => !d.align || d.align === 'right');

      const decorW = rowDecors.reduce((sum, d) => sum + ((DECOR_MAP[d.type]?.width || 56) + 12), 0);
      const availForBooks = Math.max(0, cabinetW - decorW);
      const rowBooks = [];
      let usedBookW = 0;

      while (bookQueue.length > 0) {
        const nextW = (bookQueue[0].style?.width || 42) + 5;
        if (usedBookW + nextW <= availForBooks) {
          rowBooks.push(bookQueue.shift());
          usedBookW += nextW;
        } else if (rowBooks.length === 0 && rowDecors.length === 0) {
          // 單本極寬防呆，確保不會無限迴圈
          rowBooks.push(bookQueue.shift());
          break;
        } else {
          break;
        }
      }

      shelves.push({
        rowIdx,
        leftDecors,
        centerDecors,
        rightDecors,
        rowBooks,
        freeW: Math.max(0, availForBooks - usedBookW)
      });
      rowIdx += 1;
      if (rowIdx > 16) break;
    }

    bsCabinet.innerHTML = '';

    shelves.forEach((sh) => {
      const unit = document.createElement('div');
      unit.className = 'bs-shelf-unit';

      const recess = document.createElement('div');
      recess.className = 'bs-shelf-recess';

      const shelfTag = document.createElement('span');
      shelfTag.className = 'bs-shelf-tag';
      shelfTag.textContent = `0${sh.rowIdx + 1}`;
      recess.appendChild(shelfTag);

      const hasAnyDecor = (sh.leftDecors.length + sh.centerDecors.length + sh.rightDecors.length) > 0;
      if (sh.rowBooks.length === 0 && !hasAnyDecor && sh.rowIdx === 0 && filtered.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'bs-empty-slot';
        empty.textContent = '這一區還空著，點右上角「＋ 放新書」或「✦ 擺件」來佈置你的書櫃吧。';
        recess.appendChild(empty);
      } else {
        // 1) 左側擺件
        sh.leftDecors.forEach((d) => {
          const el = buildDecorElement(d, false);
          if (el) recess.appendChild(el);
        });

        // 2) 書本（若有中間擺件，書本自然切開分站左右兩側，跳過中間擺件）
        if (sh.centerDecors.length > 0) {
          const splitAt = Math.ceil(sh.rowBooks.length / 2);
          const firstHalf = sh.rowBooks.slice(0, splitAt);
          const secondHalf = sh.rowBooks.slice(splitAt);

          firstHalf.forEach((book) => recess.appendChild(createSpineElement(book, false)));
          sh.centerDecors.forEach((d) => {
            const el = buildDecorElement(d, false);
            if (el) recess.appendChild(el);
          });
          secondHalf.forEach((book, idx) => {
            const tilt = idx === secondHalf.length - 1 && secondHalf.length >= 2 && sh.rightDecors.length === 0 && sh.freeW > 36;
            recess.appendChild(createSpineElement(book, tilt));
          });
        } else {
          sh.rowBooks.forEach((book, idx) => {
            const tilt = idx === sh.rowBooks.length - 1 && sh.rowBooks.length >= 2 && sh.rightDecors.length === 0 && sh.freeW > 36;
            recess.appendChild(createSpineElement(book, tilt));
          });
        }

        // 3) 右側擺件（第一個右擺件自動靠右對齊）
        sh.rightDecors.forEach((d, idx) => {
          const el = buildDecorElement(d, idx === 0);
          if (el) recess.appendChild(el);
        });
      }

      const plank = document.createElement('div');
      plank.className = 'bs-shelf-plank';

      unit.appendChild(recess);
      unit.appendChild(plank);
      bsCabinet.appendChild(unit);
    });
  }

  /* =========================
     9. 新增／編輯書本彈窗（含總頁數與 .md / .txt 簡介上傳）
     ========================= */
  function openBookFormModal(existingBook = null) {
    const isEdit = Boolean(existingBook);
    const initialStyle = existingBook?.style
      ? { ...existingBook.style }
      : randomSpineStyle();

    let draftStyle = { ...initialStyle };
    let draftStatus = existingBook?.status || 'reading';
    let draftOwner = existingBook?.owner || 'jichu';
    let draftSummaryFileName = existingBook?.summaryFileName || '';

    openBsModal(isEdit ? '編輯書本與書脊' : '放一本新書上書櫃', (body) => {
      body.innerHTML = `
        <div class="section-block">
          <div class="field">
            <label for="bsInputTitle">書名 *</label>
            <input class="input" id="bsInputTitle" type="text" placeholder="輸入書名" />
          </div>

          <div class="row-actions" style="margin-bottom:12px;">
            <div style="flex:1; min-width:130px;">
              <label style="display:block; font-size:12px; color:var(--warm-muted); margin-bottom:6px;">作者（選填）</label>
              <input class="input" id="bsInputAuthor" type="text" placeholder="作者" />
            </div>
            <div style="width:118px;">
              <label style="display:block; font-size:12px; color:var(--warm-muted); margin-bottom:6px;">分類</label>
              <select class="select" id="bsInputCategory">
                ${CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="field">
            <label>閱讀狀態</label>
            <div class="chip-grid" id="bsStatusGrid">
              <button class="chip-btn" type="button" data-st="reading">看到一半</button>
              <button class="chip-btn" type="button" data-st="finished">看完了</button>
              <button class="chip-btn" type="button" data-st="unread">還沒看</button>
            </div>
          </div>

          <div class="row-actions" style="gap:10px; margin-bottom:12px;">
            <div style="flex:1;">
              <label style="display:block; font-size:12px; color:var(--warm-muted); margin-bottom:6px;">目前頁數（選填）</label>
              <input class="input" id="bsInputCurPage" type="number" min="0" placeholder="例如 82" />
            </div>
            <div style="flex:1;">
              <label style="display:block; font-size:12px; color:var(--warm-muted); margin-bottom:6px;">總頁數（選填，可算%）</label>
              <input class="input" id="bsInputTotPage" type="number" min="1" placeholder="例如 320" />
            </div>
          </div>

          <div class="field">
            <label for="bsInputProgress">章節／進度備註（選填，例如：第 3 章、上卷）</label>
            <input class="input" id="bsInputProgress" type="text" placeholder="看到哪裡了？" />
          </div>

          <div class="field" style="margin-bottom:0;">
            <label>誰放的書</label>
            <div class="chip-grid" id="bsOwnerGrid">
              <button class="chip-btn" type="button" data-ow="jichu">霽初</button>
              <button class="chip-btn" type="button" data-ow="yanyu">晏聿</button>
              <button class="chip-btn" type="button" data-ow="both">一起看</button>
            </div>
          </div>
        </div>

        <div class="section-block">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
            <h3 class="section-title" style="margin:0;">書本簡介／摘要（給晏聿讀）</h3>
            <div class="row-actions" style="gap:6px;">
              <label class="btn primary" style="padding:4px 10px; font-size:11.5px; cursor:pointer;">
                ＋ 選 .md / .txt
                <input type="file" id="bsSummaryFileInput" accept=".md,.txt,text/markdown,text/plain" hidden />
              </label>
              <button class="btn" type="button" id="bsClearSummaryBtn" style="padding:4px 9px; font-size:11.5px;">清除</button>
            </div>
          </div>

          <textarea
            class="bs-textarea"
            id="bsInputSummary"
            rows="4"
            placeholder="可上傳 .md 或 .txt 檔，或直接貼上故事大綱、角色與重點。這段內容不會進備份檔，只留在本機給晏聿看過後寫評價。"
          ></textarea>
          <div class="hint-text" id="bsSummaryMeta" style="margin-top:5px;">尚未放入簡介或摘要。</div>
        </div>

        <div class="section-block">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <h3 class="section-title" style="margin:0;">書脊外觀（已自動隨機，也可微調）</h3>
            <button class="btn" type="button" id="bsRandomStyleBtn" style="padding:4px 10px; font-size:12px;">隨機換一款</button>
          </div>

          <div class="field">
            <label>書封顏色</label>
            <div class="bs-swatch-row" id="bsColorSwatches">
              ${SPINE_COLORS.map((c) => `
                <button class="bs-swatch-btn" type="button" data-cid="${c.id}" title="${c.name}" style="background:${c.bg};"></button>
              `).join('')}
            </div>
          </div>

          <div class="field">
            <label>裝幀風格</label>
            <div class="chip-grid" id="bsDesignGrid">
              ${SPINE_DESIGNS.map((d) => `<button class="chip-btn" type="button" data-des="${d.id}">${d.name}</button>`).join('')}
            </div>
          </div>

          <div class="row-actions" style="gap:14px;">
            <div style="flex:1;">
              <label style="display:block; font-size:12px; color:var(--warm-muted); margin-bottom:4px;">高度：<span id="bsHeightVal"></span></label>
              <input type="range" id="bsHeightRange" min="140" max="194" style="width:100%; accent-color:var(--accent);" />
            </div>
            <div style="flex:1;">
              <label style="display:block; font-size:12px; color:var(--warm-muted); margin-bottom:4px;">厚度：<span id="bsWidthVal"></span></label>
              <input type="range" id="bsWidthRange" min="34" max="58" style="width:100%; accent-color:var(--accent);" />
            </div>
          </div>
        </div>

        <div class="row-actions" style="justify-content:flex-end;">
          <button class="btn" type="button" id="bsFormCancel">取消</button>
          <button class="btn primary" type="button" id="bsFormSave">${isEdit ? '儲存修改' : '擺上書櫃'}</button>
        </div>
      `;

      const titleInput = body.querySelector('#bsInputTitle');
      const authorInput = body.querySelector('#bsInputAuthor');
      const catSelect = body.querySelector('#bsInputCategory');
      const curPageInput = body.querySelector('#bsInputCurPage');
      const totPageInput = body.querySelector('#bsInputTotPage');
      const progInput = body.querySelector('#bsInputProgress');
      const summaryInput = body.querySelector('#bsInputSummary');
      const summaryMeta = body.querySelector('#bsSummaryMeta');
      const summaryFileInput = body.querySelector('#bsSummaryFileInput');
      const heightRange = body.querySelector('#bsHeightRange');
      const widthRange = body.querySelector('#bsWidthRange');

      titleInput.value = existingBook?.title || '';
      authorInput.value = existingBook?.author || '';
      catSelect.value = existingBook?.category || CATEGORIES[0];
      if (existingBook?.bookmark?.currentPage) curPageInput.value = existingBook.bookmark.currentPage;
      if (existingBook?.bookmark?.totalPages) totPageInput.value = existingBook.bookmark.totalPages;
      progInput.value = existingBook?.bookmark?.label || existingBook?.progress || '';

      function updateSummaryMeta() {
        const len = summaryInput.value.trim().length;
        if (!len) {
          summaryMeta.textContent = '尚未放入簡介或摘要（此欄不會寫進備份檔）。';
        } else {
          const fname = draftSummaryFileName ? `檔案：${draftSummaryFileName} · ` : '';
          summaryMeta.textContent = `${fname}已填入約 ${len} 字（只存本機給晏聿讀，不佔備份空間）。`;
        }
      }

      if (isEdit && existingBook?.id) {
        loadBookSummary(existingBook.id).then((savedText) => {
          if (savedText) {
            summaryInput.value = savedText;
            updateSummaryMeta();
          }
        });
      }
      updateSummaryMeta();

      summaryInput.addEventListener('input', updateSummaryMeta);

      summaryFileInput.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const text = await file.text();
          summaryInput.value = text.trim();
          draftSummaryFileName = file.name;
          updateSummaryMeta();
          app.showToast(`已讀取「${file.name}」`);
        } catch {
          app.showToast('讀取檔案失敗，請確認是 .md 或 .txt 純文字檔');
        } finally {
          e.target.value = '';
        }
      });

      body.querySelector('#bsClearSummaryBtn').addEventListener('click', () => {
        summaryInput.value = '';
        draftSummaryFileName = '';
        updateSummaryMeta();
      });

      function syncStyleControls() {
        body.querySelectorAll('#bsStatusGrid .chip-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.st === draftStatus);
        });
        body.querySelectorAll('#bsOwnerGrid .chip-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.ow === draftOwner);
        });
        body.querySelectorAll('#bsColorSwatches .bs-swatch-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.cid === draftStyle.colorId);
        });
        body.querySelectorAll('#bsDesignGrid .chip-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.des === draftStyle.design);
        });
        heightRange.value = draftStyle.height;
        widthRange.value = draftStyle.width;
        body.querySelector('#bsHeightVal').textContent = `${draftStyle.height}px`;
        body.querySelector('#bsWidthVal').textContent = `${draftStyle.width}px`;
      }

      syncStyleControls();

      body.querySelector('#bsStatusGrid').addEventListener('click', (e) => {
        const b = e.target.closest('[data-st]');
        if (!b) return;
        draftStatus = b.dataset.st;
        syncStyleControls();
      });

      body.querySelector('#bsOwnerGrid').addEventListener('click', (e) => {
        const b = e.target.closest('[data-ow]');
        if (!b) return;
        draftOwner = b.dataset.ow;
        syncStyleControls();
      });

      body.querySelector('#bsColorSwatches').addEventListener('click', (e) => {
        const b = e.target.closest('[data-cid]');
        if (!b) return;
        draftStyle.colorId = b.dataset.cid;
        syncStyleControls();
      });

      body.querySelector('#bsDesignGrid').addEventListener('click', (e) => {
        const b = e.target.closest('[data-des]');
        if (!b) return;
        draftStyle.design = b.dataset.des;
        syncStyleControls();
      });

      heightRange.addEventListener('input', () => {
        draftStyle.height = Number(heightRange.value);
        body.querySelector('#bsHeightVal').textContent = `${draftStyle.height}px`;
      });

      widthRange.addEventListener('input', () => {
        draftStyle.width = Number(widthRange.value);
        body.querySelector('#bsWidthVal').textContent = `${draftStyle.width}px`;
      });

      body.querySelector('#bsRandomStyleBtn').addEventListener('click', () => {
        draftStyle = randomSpineStyle();
        syncStyleControls();
      });

      body.querySelector('#bsFormCancel').addEventListener('click', () => {
        if (isEdit) openBookDetailModal(existingBook.id);
        else closeBsModal();
      });

      body.querySelector('#bsFormSave').addEventListener('click', async () => {
        const title = titleInput.value.trim();
        if (!title) {
          app.showToast('請輸入書名');
          titleInput.focus();
          return;
        }

        const curP = curPageInput.value.trim() ? Math.max(0, Math.floor(Number(curPageInput.value))) : null;
        const totP = totPageInput.value.trim() ? Math.max(1, Math.floor(Number(totPageInput.value))) : null;
        const label = progInput.value.trim();
        const summaryText = summaryInput.value.trim();
        const hasSummary = summaryText.length > 0;
        const all = getBooks();
        const now = Date.now();

        const buildBm = (prevBm) => {
          if (curP === null && totP === null && !label) return prevBm || null;
          const prevHist = Array.isArray(prevBm?.history) ? prevBm.history : [];
          const nextBm = {
            currentPage: curP,
            totalPages: totP,
            label,
            updatedAt: now,
            history: prevHist
          };
          if (!prevBm || prevBm.currentPage !== curP || prevBm.label !== label) {
            nextBm.history = [{ currentPage: curP, totalPages: totP, label, time: now }, ...prevHist].slice(0, 6);
          }
          return nextBm;
        };

        if (isEdit) {
          const target = all.find((x) => x.id === existingBook.id);
          if (target) {
            const prevStatus = target.status;
            target.title = title;
            target.author = authorInput.value.trim();
            target.category = catSelect.value;
            target.status = draftStatus;
            target.bookmark = buildBm(target.bookmark);
            target.progress = formatBookmarkSummary(target.bookmark, label);
            target.owner = draftOwner;
            target.hasSummary = hasSummary;
            target.summaryFileName = hasSummary ? draftSummaryFileName : '';
            target.style = { ...draftStyle };
            target.updatedAt = now;
            if (draftStatus === 'finished' && prevStatus !== 'finished') {
              target.finishedAt = now;
            }
            await saveBookSummary(target.id, summaryText);
            saveBooks(all);
            if (prevStatus !== draftStatus) {
              recordActivity('status_change', `將《${title}》改為「${STATUS_META[draftStatus].label}」`, target);
              app.emit('bookshelf:status_change', { book: target, prevStatus, status: draftStatus });
            } else {
              recordActivity('updated', `整理了《${title}》的紀錄`, target);
            }
            renderBookshelf();
            app.showToast('已更新書本資訊');
            openBookDetailModal(target.id);
          }
        } else {
          const newId = uid('bk');
          const bm = buildBm(null);
          const newBook = {
            id: newId,
            title,
            author: authorInput.value.trim(),
            category: catSelect.value,
            status: draftStatus,
            progress: formatBookmarkSummary(bm, label),
            bookmark: bm,
            yanyuBookmark: null,
            owner: draftOwner,
            hasSummary,
            summaryFileName: hasSummary ? draftSummaryFileName : '',
            style: { ...draftStyle },
            notes: [],
            yanyuReview: null,
            createdAt: now,
            updatedAt: now,
            finishedAt: draftStatus === 'finished' ? now : null
          };
          await saveBookSummary(newId, summaryText);
          all.push(newBook);
          saveBooks(all);
          recordActivity('added', `在書櫃放上了新書《${title}》（${STATUS_META[draftStatus].label}）`, newBook);
          app.emit('bookshelf:book_added', { book: newBook });
          renderBookshelf();
          closeBsModal();
          app.showToast(`已把《${title}》放上書櫃，晏聿也會知道`);
        }
      });
    });
  }

  /* =========================
     10. 點開書本詳情（雙人書籤進度條 + 兩人小紙條 + 晏聿讀後感）
     ========================= */
  function openBookDetailModal(bookId, { askFinish = false } = {}) {
    const all = getBooks();
    const book = all.find((b) => b.id === bookId);
    if (!book) return;

    const color = getColorObj(book.style?.colorId);
    const stMeta = STATUS_META[book.status] || STATUS_META.unread;
    const ownerLabel = { jichu: '霽初放的書', yanyu: '晏聿放的書', both: '兩人一起看' }[book.owner] || '書櫃收藏';
    const notes = Array.isArray(book.notes) ? book.notes : [];
    const bm = book.bookmark || null;
    const pct = computeBookmarkPercent(bm);
    const bmSummary = formatBookmarkSummary(bm, book.progress);
    const bmHistory = Array.isArray(bm?.history) ? bm.history : [];
    const yReading = getYanyuReadingInfo(book);

    openBsModal(`《${book.title}》`, (body) => {
      body.innerHTML = `
        <div class="bs-book-hero">
          <div class="bs-mini-spine-preview" style="background:linear-gradient(90deg, ${color.bg}, ${color.dark}); color:${color.text};">
            <span class="bs-spine-title" style="font-size:11px; max-height:84px;">${escapeHtml(book.title)}</span>
          </div>
          <div style="flex:1; min-width:0;">
            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:7px; margin-bottom:6px;">
              <span class="bs-status-badge ${stMeta.badgeClass}">${stMeta.label}</span>
              <span class="hint-text" style="margin:0;">${escapeHtml(book.category || '其他')} · ${ownerLabel}</span>
            </div>
            <div style="font-size:15px; font-weight:500; margin-bottom:4px;">${escapeHtml(book.title)}</div>
            ${book.author ? `<div class="hint-text" style="margin:0 0 6px 0;">作者：${escapeHtml(book.author)}</div>` : ''}
            ${bmSummary ? `<div class="hint-text" style="margin:0; color:#e5c59b;">目前進度：${escapeHtml(bmSummary)}${pct !== null ? `（${pct}%）` : ''}</div>` : ''}
            ${book.hasSummary
              ? `<div class="bs-summary-pill">📄 已附簡介／摘要${book.summaryFileName ? `（${escapeHtml(book.summaryFileName)}）` : ''}</div>`
              : ''}

            <div class="row-actions" style="margin-top:10px;">
              <button class="btn" type="button" data-quick-st="reading" style="padding:5px 9px; font-size:11px;">看到一半</button>
              <button class="btn" type="button" data-quick-st="finished" style="padding:5px 9px; font-size:11px;">看完了</button>
              <button class="btn" type="button" data-quick-st="unread" style="padding:5px 9px; font-size:11px;">還沒看</button>
            </div>
          </div>
        </div>

        <!-- 雙人書籤與閱讀進度卡 -->
        <div class="section-block">
          <div class="bs-bookmark-card">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
              <h3 class="section-title" style="margin:0;">🔖 霽初的書籤</h3>
              ${pct !== null ? `<span style="font-size:12px; color:#f2cf94; font-weight:500;">${pct}%</span>` : '<span class="hint-text" style="margin:0;">記下看到第幾頁</span>'}
            </div>

            ${pct !== null ? `
              <div class="bs-progress-track">
                <div class="bs-progress-fill" style="width:${pct}%;"></div>
              </div>
            ` : ''}

            <div class="row-actions" style="gap:7px; margin-top:8px;">
              <input class="input" id="bsBmCurInput" type="number" min="0" placeholder="目前頁數" value="${bm?.currentPage ?? ''}" style="width:94px; padding:7px 9px; font-size:12.5px;" />
              <span style="color:var(--warm-muted); font-size:12px;">/</span>
              <input class="input" id="bsBmTotInput" type="number" min="1" placeholder="總頁數" value="${bm?.totalPages ?? ''}" style="width:86px; padding:7px 9px; font-size:12.5px;" />
              <input class="input" id="bsBmLabelInput" type="text" placeholder="章節備註" value="${escapeHtml(bm?.label || '')}" style="flex:1; min-width:86px; padding:7px 9px; font-size:12.5px;" />
            </div>

            <div class="row-actions" style="gap:6px; margin-top:8px;">
              <button class="btn" type="button" id="bsBmPlus10Btn" style="padding:5px 10px; font-size:11.5px;">＋10 頁</button>
              <button class="btn primary" type="button" id="bsBmSaveBtn" style="flex:1; padding:6px 12px; font-size:12px;">夾上書籤</button>
            </div>

            ${askFinish ? `
              <div class="bs-finish-prompt">
                <div style="margin-bottom:8px;">已經翻到最後一頁了！要直接標成「看完了」嗎？</div>
                <div class="row-actions" style="gap:6px;">
                  <button class="btn primary" type="button" id="bsMarkFinishedAndReview" style="padding:5px 10px; font-size:11.5px;">標成看完＋請晏聿寫感想</button>
                  <button class="btn" type="button" id="bsMarkFinishedOnly" style="padding:5px 10px; font-size:11.5px;">先標成看完</button>
                </div>
              </div>
            ` : ''}

            ${bmHistory.length > 0 ? `
              <details class="bs-bm-history">
                <summary>書籤足跡（最近 ${bmHistory.length} 筆）</summary>
                <div class="bs-bm-history-list">
                  ${bmHistory.slice(0, 5).map((h) => {
                    const pStr = h.currentPage ? (h.totalPages ? `p.${h.currentPage} / ${h.totalPages}` : `p.${h.currentPage}`) : '';
                    const line = [pStr, h.label].filter(Boolean).join(' · ') || '更新進度';
                    return `<div>${formatDateTime(h.time)} · ${escapeHtml(line)}</div>`;
                  }).join('')}
                </div>
              </details>
            ` : ''}
          </div>

          ${yReading ? `
            <div class="bs-bookmark-yanyu">
              <span>📘 晏聿的霧藍書籤：${escapeHtml(yReading.label)}</span>
              ${yReading.percent !== null ? `<span style="font-weight:500; color:#b9d8f5;">${yReading.percent}%</span>` : ''}
            </div>
          ` : ''}
        </div>

        <div class="section-block">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
            <h3 class="section-title" style="margin:0;">晏聿的讀後感</h3>
            <button class="btn primary" type="button" id="bsGenReviewBtn" style="padding:5px 11px; font-size:12px;">
              ${book.yanyuReview?.text ? '請他重寫感想' : '請晏聿寫感想'}
            </button>
          </div>
          <div class="bs-review-card" id="bsYanyuReviewBox">${
            book.yanyuReview?.text
              ? escapeHtml(book.yanyuReview.text)
              : (book.status === 'finished'
                  ? '這本書看完了，點右上角按鈕就能讓晏聿寫下他的感想。'
                  : '等這本書看完、或現在點右上角按鈕，晏聿就會把他的讀後感想寫在這裡。')
          }</div>
        </div>

        <div class="section-block">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
            <h3 class="section-title" style="margin:0;">讀書小紙條（${notes.length}）</h3>
            <button class="btn" type="button" id="bsAskYanyuNoteBtn" style="padding:5px 10px; font-size:12px;">讓晏聿留一張</button>
          </div>

          <div class="bs-note-list" id="bsNoteList">
            ${notes.length === 0
              ? '<div class="hint-text" style="margin:0;">書頁裡還沒夾紙條，寫一句想法夾進去吧。</div>'
              : notes.map((n) => `
                <div class="bs-paper-note ${n.author === 'yanyu' ? 'yanyu' : 'jichu'}">
                  <div class="bs-paper-note-head">
                    <span>${n.author === 'yanyu' ? '晏聿留的紙條' : '霽初留的紙條'}${n.page ? ` · ${escapeHtml(n.page)}` : ''}</span>
                    <div style="display:flex; align-items:center; gap:8px;">
                      <span>${formatDateTime(n.time)}</span>
                      <button class="btn danger" type="button" data-del-note="${n.id}" style="padding:1px 6px; font-size:10px;">刪</button>
                    </div>
                  </div>
                  <div style="white-space:pre-wrap; word-break:break-word;">${escapeHtml(n.text)}</div>
                </div>
              `).join('')}
          </div>

          <div class="row-actions" style="margin-bottom:8px;">
            <input class="input" id="bsNotePageInput" type="text" placeholder="頁數／章節（選填）" style="width:136px; padding:8px 10px; font-size:12px;" />
            <input class="input" id="bsNoteTextInput" type="text" placeholder="夾一張讀書小紙條..." style="flex:1; padding:8px 10px; font-size:13px;" />
          </div>
          <button class="btn primary" type="button" id="bsAddNoteBtn" style="width:100%;">夾進書頁</button>
        </div>

        <div class="row-actions" style="justify-content:space-between;">
          <button class="btn danger" type="button" id="bsDeleteBookBtn">從書櫃移除這本書</button>
          <button class="btn" type="button" id="bsEditBookBtn">編輯書本與簡介</button>
        </div>
      `;

      // 快速切換閱讀狀態
      body.querySelectorAll('[data-quick-st]').forEach((btn) => {
        if (btn.dataset.quickSt === book.status) btn.classList.add('primary');
        btn.addEventListener('click', () => {
          const nextStatus = btn.dataset.quickSt;
          if (nextStatus === book.status) return;
          const list = getBooks();
          const target = list.find((x) => x.id === bookId);
          if (!target) return;
          const prevStatus = target.status;
          target.status = nextStatus;
          target.updatedAt = Date.now();
          if (nextStatus === 'finished') target.finishedAt = Date.now();
          saveBooks(list);
          recordActivity('status_change', `把《${target.title}》標記為「${STATUS_META[nextStatus].label}」`, target);
          app.emit('bookshelf:status_change', { book: target, prevStatus, status: nextStatus });
          renderBookshelf();
          app.showToast(`已更新為「${STATUS_META[nextStatus].label}」`);
          openBookDetailModal(bookId);
        });
      });

      // 書籤頁數更新
      const bmCurInput = body.querySelector('#bsBmCurInput');
      const bmTotInput = body.querySelector('#bsBmTotInput');
      const bmLabelInput = body.querySelector('#bsBmLabelInput');

      body.querySelector('#bsBmPlus10Btn').addEventListener('click', () => {
        const cur = Math.max(0, Math.floor(Number(bmCurInput.value) || 0));
        const tot = Math.floor(Number(bmTotInput.value) || 0);
        const nextVal = tot > 0 ? Math.min(tot, cur + 10) : (cur + 10);
        bmCurInput.value = String(nextVal);
      });

      body.querySelector('#bsBmSaveBtn').addEventListener('click', () => {
        const curP = bmCurInput.value.trim() ? Math.max(0, Math.floor(Number(bmCurInput.value))) : null;
        const totP = bmTotInput.value.trim() ? Math.max(1, Math.floor(Number(bmTotInput.value))) : null;
        const label = bmLabelInput.value.trim();
        if (curP === null && totP === null && !label) {
          app.showToast('請輸入頁數或章節備註');
          bmCurInput.focus();
          return;
        }

        const list = getBooks();
        const target = list.find((x) => x.id === bookId);
        if (!target) return;
        const now = Date.now();
        const prevHist = Array.isArray(target.bookmark?.history) ? target.bookmark.history : [];
        target.bookmark = {
          currentPage: curP,
          totalPages: totP,
          label,
          updatedAt: now,
          history: [{ currentPage: curP, totalPages: totP, label, time: now }, ...prevHist].slice(0, 6)
        };
        target.progress = formatBookmarkSummary(target.bookmark, label);
        target.updatedAt = now;

        const prevStatus = target.status;
        if (target.status === 'unread' && ((curP && curP > 0) || label)) {
          target.status = 'reading';
        }
        saveBooks(list);

        const nextPct = computeBookmarkPercent(target.bookmark);
        const desc = `${target.progress}${nextPct !== null ? `（${nextPct}%）` : ''}`;
        recordActivity('bookmark', `把《${target.title}》的書籤夾在 ${desc}`, target);
        if (prevStatus !== target.status) {
          app.emit('bookshelf:status_change', { book: target, prevStatus, status: target.status });
        }
        app.emit('bookshelf:bookmark_updated', { book: target, bookmark: target.bookmark, percent: nextPct });
        renderBookshelf();

        const reachedEnd = Boolean(totP && curP !== null && curP >= totP && target.status !== 'finished');
        app.showToast(`已將書籤夾在 ${desc}`);
        openBookDetailModal(bookId, { askFinish: reachedEnd });
      });

      const finishOnlyBtn = body.querySelector('#bsMarkFinishedOnly');
      const finishAndReviewBtn = body.querySelector('#bsMarkFinishedAndReview');
      const markBookFinished = () => {
        const list = getBooks();
        const target = list.find((x) => x.id === bookId);
        if (!target) return null;
        const prevStatus = target.status;
        target.status = 'finished';
        target.finishedAt = Date.now();
        target.updatedAt = Date.now();
        saveBooks(list);
        recordActivity('status_change', `把《${target.title}》標記為「看完了」`, target);
        app.emit('bookshelf:status_change', { book: target, prevStatus, status: 'finished' });
        renderBookshelf();
        return target;
      };

      if (finishOnlyBtn) {
        finishOnlyBtn.addEventListener('click', () => {
          markBookFinished();
          app.showToast('已標記為「看完了」');
          openBookDetailModal(bookId);
        });
      }

      const reviewBtn = body.querySelector('#bsGenReviewBtn');
      const reviewBox = body.querySelector('#bsYanyuReviewBox');
      const runGenerateReview = async () => {
        reviewBtn.disabled = true;
        reviewBox.textContent = '晏聿正在看這本書的資料，寫下感想中...';
        try {
          const curBook = getBooks().find((x) => x.id === bookId);
          if (!curBook) return;
          const text = await requestYanyuReview(curBook);
          const list = getBooks();
          const target = list.find((x) => x.id === bookId);
          if (target) {
            target.yanyuReview = { text, updatedAt: Date.now() };
            target.updatedAt = Date.now();
            saveBooks(list);
            recordActivity('yanyu_review', `晏聿在《${target.title}》留下了讀後感想`, target);
            renderBookshelf();
            openBookDetailModal(bookId);
          }
        } catch (err) {
          reviewBox.textContent = `產生感想失敗：${err.message}`;
          reviewBtn.disabled = false;
        }
      };

      reviewBtn.addEventListener('click', runGenerateReview);
      if (finishAndReviewBtn) {
        finishAndReviewBtn.addEventListener('click', async () => {
          markBookFinished();
          await runGenerateReview();
        });
      }

      const askNoteBtn = body.querySelector('#bsAskYanyuNoteBtn');
      askNoteBtn.addEventListener('click', async () => {
        askNoteBtn.disabled = true;
        askNoteBtn.textContent = '寫紙條中...';
        try {
          const curBook = getBooks().find((x) => x.id === bookId);
          if (!curBook) return;
          const text = await requestYanyuNote(curBook);
          addNoteToBook(bookId, 'yanyu', text, '');
          openBookDetailModal(bookId);
        } catch (err) {
          app.showToast(`留紙條失敗：${err.message}`);
          askNoteBtn.disabled = false;
          askNoteBtn.textContent = '讓晏聿留一張';
        }
      });

      const addNoteSubmit = () => {
        const textInput = body.querySelector('#bsNoteTextInput');
        const pageInput = body.querySelector('#bsNotePageInput');
        const txt = textInput.value.trim();
        if (!txt) {
          app.showToast('請先寫下紙條內容');
          textInput.focus();
          return;
        }
        const autoPage = pageInput.value.trim() || (bm?.currentPage ? `p.${bm.currentPage}` : '');
        addNoteToBook(bookId, 'jichu', txt, autoPage);
        openBookDetailModal(bookId);
      };

      body.querySelector('#bsAddNoteBtn').addEventListener('click', addNoteSubmit);
      body.querySelector('#bsNoteTextInput').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          addNoteSubmit();
        }
      });

      body.querySelectorAll('[data-del-note]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const noteId = btn.dataset.delNote;
          const list = getBooks();
          const target = list.find((x) => x.id === bookId);
          if (!target) return;
          target.notes = (target.notes || []).filter((n) => n.id !== noteId);
          target.updatedAt = Date.now();
          saveBooks(list);
          renderBookshelf();
          app.showToast('已移除這張紙條');
          openBookDetailModal(bookId);
        });
      });

      body.querySelector('#bsEditBookBtn').addEventListener('click', () => {
        const latest = getBooks().find((x) => x.id === bookId);
        if (latest) openBookFormModal(latest);
      });

      let confirmDelBook = false;
      const delBookBtn = body.querySelector('#bsDeleteBookBtn');
      delBookBtn.addEventListener('click', async () => {
        if (!confirmDelBook) {
          confirmDelBook = true;
          delBookBtn.textContent = '再點一次確認移除';
          return;
        }
        const list = getBooks();
        const target = list.find((x) => x.id === bookId);
        const next = list.filter((x) => x.id !== bookId);
        saveBooks(next);
        await deleteBookSummary(bookId);
        if (target) {
          recordActivity('deleted', `將《${target.title}》從書櫃收起來了`, target);
          app.emit('bookshelf:book_deleted', { book: target });
        }
        closeBsModal();
        renderBookshelf();
        app.showToast('已將這本書移出書櫃');
      });
    });
  }

  function addNoteToBook(bookId, author, text, page = '') {
    const list = getBooks();
    const target = list.find((x) => x.id === bookId);
    if (!target) return null;
    if (!Array.isArray(target.notes)) target.notes = [];

    const note = {
      id: uid('nt'),
      author: author === 'yanyu' ? 'yanyu' : 'jichu',
      page: String(page || '').trim(),
      text: String(text || '').trim(),
      time: Date.now()
    };
    target.notes.push(note);
    target.updatedAt = Date.now();
    saveBooks(list);

    const who = note.author === 'yanyu' ? '晏聿' : '霽初';
    recordActivity('note_added', `${who}在《${target.title}》夾了一張小紙條`, target);
    app.emit('bookshelf:note_added', { book: target, note });
    renderBookshelf();
    app.showToast(note.author === 'yanyu' ? '晏聿在書頁裡夾了紙條' : '已夾進書頁，晏聿會看到');
    return note;
  }

  /* =========================
     11. 書櫃獨立備份與還原（含書單、書籤、擺件配置；簡介與相框原圖留在本機）
     ========================= */
  function openBackupModal() {
    openBsModal('書櫃資料備份', (body) => {
      const books = getBooks();
      const decors = getDecors();
      const totalNotes = books.reduce((sum, b) => sum + (Array.isArray(b.notes) ? b.notes.length : 0), 0);

      body.innerHTML = `
        <div class="section-block">
          <div class="hint-text" style="margin:0 0 12px 0;">
            目前書櫃共有 <strong>${books.length}</strong> 本書、<strong>${totalNotes}</strong> 張讀書小紙條、<strong>${decors.length}</strong> 個層板擺件。<br>
            備份包含書本、書籤紀錄、晏聿讀後感、紙條與擺件配置；上傳的 .md / .txt 簡介檔與相框照片原圖留在本機，<strong>不會</strong>寫進 JSON。
          </div>
          <div class="row-actions">
            <button class="btn primary" type="button" id="bsExportBtn" style="flex:1;">匯出書櫃備份 (JSON)</button>
            <label class="btn" style="cursor:pointer;">
              匯入還原
              <input type="file" id="bsImportInput" accept="application/json,.json" hidden />
            </label>
          </div>
        </div>
      `;

      body.querySelector('#bsExportBtn').addEventListener('click', () => {
        const cleanBooks = getBooks().map((b) => {
          const { summary, content, ...rest } = b;
          return {
            ...rest,
            hasSummary: false,
            summaryFileName: ''
          };
        });
        const cleanDecors = getDecors().map((d) => ({ ...d, hasPhoto: false }));

        const bundle = {
          app: 'CabinBookshelf',
          version: 3,
          exportedAt: new Date().toISOString(),
          books: cleanBooks,
          decors: cleanDecors,
          activities: getActivities()
        };
        const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const now = new Date();
        const a = document.createElement('a');
        a.href = url;
        a.download = `cabin-bookshelf-${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1200);
        app.showToast('書櫃備份已匯出');
      });

      body.querySelector('#bsImportInput').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const parsed = JSON.parse(await file.text());
          if (!parsed || !Array.isArray(parsed.books)) {
            throw new Error('檔案格式不正確');
          }
          saveBooks(parsed.books);
          if (Array.isArray(parsed.decors)) {
            saveDecors(parsed.decors.filter((d) => d && d.id && DECOR_MAP[d.type]));
          }
          if (Array.isArray(parsed.activities)) {
            saveJSON(ACTIVITY_KEY, parsed.activities.slice(0, MAX_ACTIVITY));
          }
          renderBookshelf();
          closeBsModal();
          app.showToast(`已還原 ${parsed.books.length} 本書`);
        } catch (err) {
          app.showToast(`匯入失敗：${err.message}`);
        } finally {
          e.target.value = '';
        }
      });
    });
  }

  /* =========================
     12. 開關書櫃與事件綁定
     ========================= */
  function openBookshelf() {
    isBookshelfOpen = true;
    bsOverlay.classList.add('open');
    ensureWoodTexture();
    renderBookshelf();
    app.emit('bookshelf:open', { summary: getSummaryForYanyu() });
  }

  ensureWoodTexture();

  function closeBookshelf() {
    isBookshelfOpen = false;
    closeBsModal();
    bsOverlay.classList.remove('open');
  }

  document.getElementById('bsCloseBtn').addEventListener('click', closeBookshelf);
  document.getElementById('bsAddBookBtn').addEventListener('click', () => openBookFormModal(null));
  document.getElementById('bsDecorBtn').addEventListener('click', () => openDecorManagerModal());
  document.getElementById('bsBackupBtn').addEventListener('click', openBackupModal);

  document.getElementById('bsFilterChips').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-filter]');
    if (!btn) return;
    activeFilter = btn.dataset.filter;
    document.querySelectorAll('#bsFilterChips .bs-chip').forEach((c) => {
      c.classList.toggle('active', c === btn);
    });
    renderBookshelf();
  });

  bsCategoryFilter.addEventListener('change', () => {
    activeCategory = bsCategoryFilter.value || 'all';
    renderBookshelf();
  });

  window.addEventListener('resize', () => {
    if (isBookshelfOpen) renderBookshelf();
  });

  app.on('presence:change', () => {
    if (isBookshelfOpen) renderBookshelf();
  });

  app.on('env:change', () => {
    if (isBookshelfOpen) renderBookshelf();
  });

  /* =========================
     13. 註冊進 CabinApp 與開放接口給 yanyu.js / yanyu_books.js
     ========================= */
  app.registerModule('bookshelf', {
    title: '書櫃',
    open(_mount, { close }) {
      close();
      openBookshelf();
    }
  });

  window.CabinBookshelf = {
    open: openBookshelf,
    close: closeBookshelf,
    isOpen: () => isBookshelfOpen,
    refresh: renderBookshelf,
    getBooks,
    getDecors,
    getBookSummary: loadBookSummary,
    getSummaryForYanyu,
    getRecentActivities: getActivities,
    openDecorModal: openDecorManagerModal,

    addYanyuNote(bookId, text, page = '') {
      if (!bookId || !text) return null;
      return addNoteToBook(bookId, 'yanyu', text, page);
    },
    setYanyuReview(bookId, text) {
      if (!bookId || !text) return false;
      const list = getBooks();
      const target = list.find((x) => x.id === bookId);
      if (!target) return false;
      target.yanyuReview = { text: String(text).trim(), updatedAt: Date.now() };
      target.updatedAt = Date.now();
      saveBooks(list);
      recordActivity('yanyu_review', `晏聿在《${target.title}》留下了讀後感`, target);
      if (isBookshelfOpen) renderBookshelf();
      return true;
    },
    setYanyuBookmark(bookId, info = null) {
      const list = getBooks();
      let changed = false;
      list.forEach((b) => {
        if (!b) return;
        if (b.id === bookId) {
          if (!info || info.reading === false) {
            b.yanyuBookmark = null;
          } else {
            b.yanyuBookmark = {
              reading: true,
              label: String(info.label || '正在翻讀中'),
              percent: typeof info.percent === 'number' ? info.percent : null,
              currentPage: info.currentPage || null,
              totalPages: info.totalPages || null,
              updatedAt: Date.now()
            };
          }
          changed = true;
        } else if (info && info.reading && b.yanyuBookmark?.reading) {
          b.yanyuBookmark = null;
          changed = true;
        }
      });
      if (changed) {
        saveBooks(list);
        if (isBookshelfOpen) renderBookshelf();
      }
      return changed;
    },
    addYanyuBook({ title, author = '', category = '文學', status = 'unread', progress = '' } = {}) {
      if (!title) return null;
      const all = getBooks();
      const now = Date.now();
      const newBook = {
        id: uid('bk'),
        title: String(title).trim(),
        author: String(author || '').trim(),
        category,
        status,
        progress,
        bookmark: null,
        yanyuBookmark: null,
        owner: 'yanyu',
        hasSummary: false,
        summaryFileName: '',
        style: randomSpineStyle(),
        notes: [],
        yanyuReview: null,
        createdAt: now,
        updatedAt: now,
        finishedAt: status === 'finished' ? now : null
      };
      all.push(newBook);
      saveBooks(all);
      recordActivity('yanyu_added', `晏聿在書櫃放了一本書《${newBook.title}》`, newBook);
      if (isBookshelfOpen) renderBookshelf();
      return newBook;
    }
  };
})();
