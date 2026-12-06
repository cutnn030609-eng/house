(() => {
  const app = window.CabinApp;
  if (!app) {
    console.warn('bookshelf.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 常數、配色與裝幀設計設定
     ========================= */
  const STORAGE_KEY = 'cabin_bookshelf_books';
  const ACTIVITY_KEY = 'cabin_bookshelf_activity';
  const SUMMARY_DB_PREFIX = 'book_summary_';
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

  /* =========================
     2. 安全工具與簡介檔 IndexedDB 讀寫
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

  function randomSpineStyle() {
    const color = SPINE_COLORS[Math.floor(Math.random() * SPINE_COLORS.length)];
    const design = SPINE_DESIGNS[Math.floor(Math.random() * SPINE_DESIGNS.length)];
    const height = 148 + Math.floor(Math.random() * 44);
    const width = 34 + Math.floor(Math.random() * 20);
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
     3. 資料初始化與動靜紀錄（給 yanyu.js 讀取）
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
        progress: '看到第 4 章',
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

  function getSummaryForYanyu() {
    const books = getBooks();
    const reading = books.filter((b) => b.status === 'reading').map((b) => ({
      id: b.id, title: b.title, author: b.author, progress: b.progress, noteCount: (b.notes || []).length
    }));
    const finished = books.filter((b) => b.status === 'finished').slice(0, 8).map((b) => ({
      id: b.id, title: b.title, author: b.author, hasYanyuReview: Boolean(b.yanyuReview?.text)
    }));
    return {
      totalBooks: books.length,
      reading,
      finished,
      recentActivities: getActivities().slice(0, 8)
    };
  }

  /* =========================
     4. 注入書櫃專屬 CSS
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
      gap: 8px;
      padding: calc(14px + env(safe-area-inset-top, 0px)) 16px 10px;
      border-bottom: 1px solid rgba(250, 226, 196, 0.12);
      background: rgba(24, 16, 12, 0.88);
    }

    .bs-header-left,
    .bs-header-right {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .bs-title {
      font-size: 16px;
      font-weight: 500;
      letter-spacing: 0.1em;
      color: #f7ece0;
    }

    .bs-pill-btn {
      height: 32px;
      padding: 0 12px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.2);
      background: rgba(255, 255, 255, 0.06);
      color: #f6ece0;
      font-size: 12px;
      font-family: inherit;
      letter-spacing: 0.05em;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 5px;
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
      padding: 10px 16px;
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
      padding: 5px 11px;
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
      border-radius: 16px;
      padding: 14px 12px 18px;
      background: linear-gradient(180deg, #2b1b12 0%, #23150e 100%);
      border: 6px solid #4a3020;
      box-shadow:
        inset 0 0 28px rgba(0, 0, 0, 0.7),
        0 18px 46px rgba(0, 0, 0, 0.55);
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .bs-shelf-unit {
      position: relative;
    }

    .bs-shelf-recess {
      position: relative;
      min-height: 208px;
      padding: 18px 14px 0;
      display: flex;
      align-items: flex-end;
      gap: 5px;
      overflow-x: auto;
      scrollbar-width: none;
      background: linear-gradient(180deg, rgba(12, 7, 4, 0.65) 0%, rgba(28, 17, 11, 0.25) 45%, rgba(18, 11, 7, 0.45) 100%);
      border-radius: 6px 6px 0 0;
      box-shadow: inset 0 12px 24px rgba(0, 0, 0, 0.52);
    }

    .bs-shelf-recess::-webkit-scrollbar {
      display: none;
    }

    .bs-shelf-plank {
      height: 16px;
      border-radius: 3px;
      background: linear-gradient(180deg, #6b462d 0%, #523420 55%, #3a2315 100%);
      border-top: 1px solid rgba(255, 224, 184, 0.22);
      box-shadow: 0 7px 14px rgba(0, 0, 0, 0.52);
    }

    .bs-spine {
      position: relative;
      flex: 0 0 auto;
      border: none;
      border-radius: 4px 4px 2px 2px;
      padding: 14px 4px 12px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      transform-origin: bottom center;
      transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), filter 0.2s ease, box-shadow 0.22s ease;
      box-shadow:
        inset 4px 0 6px rgba(255, 255, 255, 0.13),
        inset -5px 0 8px rgba(0, 0, 0, 0.36),
        inset 0 2px 3px rgba(255, 255, 255, 0.16),
        3px 0 8px rgba(0, 0, 0, 0.42);
      overflow: visible;
    }

    .bs-spine:hover {
      transform: translateY(-9px) scale(1.02) !important;
      filter: brightness(1.08);
      z-index: 4;
      box-shadow:
        inset 4px 0 6px rgba(255, 255, 255, 0.18),
        inset -5px 0 8px rgba(0, 0, 0, 0.32),
        0 10px 22px rgba(0, 0, 0, 0.55);
    }

    .bs-spine:active {
      transform: translateY(-4px) scale(0.98) !important;
    }

    .bs-spine.tilted {
      margin-left: 10px;
      transform: rotate(-7.5deg);
    }

    .bs-spine-title {
      writing-mode: vertical-rl;
      text-orientation: mixed;
      font-size: 13px;
      font-weight: 500;
      letter-spacing: 0.14em;
      line-height: 1.15;
      max-height: calc(100% - 26px);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      pointer-events: none;
      position: relative;
      z-index: 2;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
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
      opacity: 0.68;
      pointer-events: none;
    }
    .bs-spine.design-classic::before { top: 10px; }
    .bs-spine.design-classic::after { bottom: 11px; }

    .bs-spine.design-linen {
      background-image:
        repeating-linear-gradient(45deg, rgba(255, 255, 255, 0.03) 0px, rgba(255, 255, 255, 0.03) 2px, transparent 2px, transparent 5px),
        linear-gradient(90deg, var(--sp-bg), var(--sp-dark));
    }
    .bs-spine.design-linen .bs-spine-title {
      background: rgba(247, 238, 222, 0.9);
      color: #2b211a !important;
      text-shadow: none;
      padding: 7px 3px;
      border-radius: 2px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
      max-height: calc(100% - 34px);
    }

    .bs-spine.design-obi::after {
      content: "";
      position: absolute;
      left: 0;
      right: 0;
      bottom: 12px;
      height: 28%;
      background: linear-gradient(90deg, rgba(246, 238, 224, 0.88), rgba(226, 214, 194, 0.82));
      border-top: 1px solid rgba(255, 255, 255, 0.4);
      border-bottom: 1px solid rgba(0, 0, 0, 0.2);
      pointer-events: none;
      z-index: 1;
    }

    .bs-spine.design-minimal::before {
      content: "";
      position: absolute;
      top: 10px;
      left: 50%;
      transform: translateX(-50%);
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--sp-accent);
      opacity: 0.72;
      pointer-events: none;
    }

    .bs-spine.design-vintage::before {
      content: "";
      position: absolute;
      inset: 6px 4px;
      border: 1px solid var(--sp-accent);
      border-radius: 2px;
      opacity: 0.42;
      pointer-events: none;
    }

    .bs-bookmark-ribbon {
      position: absolute;
      top: -9px;
      left: 50%;
      transform: translateX(-50%);
      width: 8px;
      height: 14px;
      background: linear-gradient(180deg, #d86c5c, #a74337);
      border-radius: 2px 2px 0 0;
      box-shadow: 0 2px 5px rgba(0, 0, 0, 0.45);
      pointer-events: none;
      z-index: 3;
    }

    .bs-yanyu-mark {
      position: absolute;
      bottom: 4px;
      left: 50%;
      transform: translateX(-50%);
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: #f7d699;
      box-shadow: 0 0 7px rgba(247, 214, 153, 0.9);
      pointer-events: none;
      z-index: 3;
    }

    .bs-shelf-decor {
      margin-left: auto;
      padding: 0 8px 2px;
      display: flex;
      align-items: flex-end;
      gap: 8px;
      opacity: 0.85;
      pointer-events: none;
    }

    .bs-candle {
      position: relative;
      width: 16px;
      height: 28px;
      border-radius: 3px 3px 2px 2px;
      background: linear-gradient(180deg, #f3e4cd, #cbb290);
      box-shadow: 0 0 18px rgba(255, 198, 112, 0.35);
    }

    .bs-candle::before {
      content: "";
      position: absolute;
      top: -10px;
      left: 50%;
      transform: translateX(-50%);
      width: 6px;
      height: 10px;
      border-radius: 50% 50% 50% 50% / 65% 65% 35% 35%;
      background: radial-gradient(circle at 50% 65%, #fff9df 0%, #ffb64d 65%, transparent 100%);
      box-shadow: 0 0 12px rgba(255, 188, 92, 0.85);
      animation: bsFlame 2.4s ease-in-out infinite;
    }

    @keyframes bsFlame {
      0%, 100% { transform: translateX(-50%) scale(1); opacity: 0.92; }
      50% { transform: translateX(-50%) scale(1.08, 0.94); opacity: 1; }
    }

    .bs-empty-slot {
      width: 100%;
      padding: 46px 12px;
      text-align: center;
      color: rgba(235, 216, 194, 0.5);
      font-size: 13px;
      letter-spacing: 0.06em;
    }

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
      margin-bottom: 16px;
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
      </div>
      <div class="hint-text" id="bsCountLabel" style="margin:0; white-space:nowrap;"></div>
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
  const bsModalTitle = document.getElementById('bsModalTitle');
  const bsModalBody = document.getElementById('bsModalBody');

  let isBookshelfOpen = false;
  let activeFilter = 'all';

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
     7. 渲染立體木質書櫃與書脊
     ========================= */
  function renderBookshelf() {
    const allBooks = getBooks();
    const filtered = activeFilter === 'all'
      ? allBooks
      : allBooks.filter((b) => b.status === activeFilter);

    const readingCnt = allBooks.filter((b) => b.status === 'reading').length;
    const finishedCnt = allBooks.filter((b) => b.status === 'finished').length;
    bsCountLabel.textContent = `共 ${allBooks.length} 本 · 在看 ${readingCnt} · 已讀 ${finishedCnt}`;

    const cabinetW = Math.min(760, window.innerWidth - 40);
    const booksPerRow = Math.max(5, Math.floor((cabinetW - 56) / 50));

    const rows = [];
    for (let i = 0; i < filtered.length; i += booksPerRow) {
      rows.push(filtered.slice(i, i + booksPerRow));
    }
    while (rows.length < 3) {
      rows.push([]);
    }

    bsCabinet.innerHTML = '';

    rows.forEach((rowBooks, rowIdx) => {
      const unit = document.createElement('div');
      unit.className = 'bs-shelf-unit';

      const recess = document.createElement('div');
      recess.className = 'bs-shelf-recess';

      if (rowBooks.length === 0 && rowIdx === 0 && filtered.length === 0) {
        recess.innerHTML = `<div class="bs-empty-slot">這一區還空著，點右上角「＋ 放新書」把喜歡的書擺上來吧。</div>`;
      } else {
        rowBooks.forEach((book, idx) => {
          const st = book.style || randomSpineStyle();
          const color = getColorObj(st.colorId);
          const design = st.design || 'classic';
          const isLastAndRoomy = idx === rowBooks.length - 1 && rowBooks.length < booksPerRow && rowBooks.length >= 2;

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `bs-spine design-${design}${isLastAndRoomy ? ' tilted' : ''}`;
          btn.style.height = `${st.height || 168}px`;
          btn.style.width = `${st.width || 42}px`;
          btn.style.setProperty('--sp-bg', color.bg);
          btn.style.setProperty('--sp-dark', color.dark);
          btn.style.setProperty('--sp-accent', color.accent);
          btn.style.background = `linear-gradient(90deg, ${color.bg} 0%, ${color.dark} 100%)`;
          btn.style.color = color.text;
          btn.title = `${book.title}（${STATUS_META[book.status]?.label || ''}）`;

          const hasYanyuTouch = Boolean(book.yanyuReview?.text) || (book.notes || []).some((n) => n.author === 'yanyu');

          btn.innerHTML = `
            ${book.status === 'reading' ? '<span class="bs-bookmark-ribbon" title="看到一半"></span>' : ''}
            <span class="bs-spine-title">${escapeHtml(book.title)}</span>
            ${hasYanyuTouch ? '<span class="bs-yanyu-mark" title="晏聿留有紙條或感想"></span>' : ''}
          `;

          btn.addEventListener('click', () => openBookDetailModal(book.id));
          recess.appendChild(btn);
        });

        if (rowBooks.length < booksPerRow && rowIdx === 1) {
          const decor = document.createElement('div');
          decor.className = 'bs-shelf-decor';
          decor.innerHTML = `<div class="bs-candle"></div>`;
          recess.appendChild(decor);
        }
      }

      const plank = document.createElement('div');
      plank.className = 'bs-shelf-plank';

      unit.appendChild(recess);
      unit.appendChild(plank);
      bsCabinet.appendChild(unit);
    });
  }

  /* =========================
     8. 新增／編輯書本彈窗（含 .md / .txt 簡介摘要上傳）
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

          <div class="field">
            <label for="bsInputProgress">進度備註（選填，例如：第 3 章、p.120）</label>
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

        <!-- 書本簡介／摘要檔案區（不進一鍵備份） -->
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
              <input type="range" id="bsWidthRange" min="32" max="58" style="width:100%; accent-color:var(--accent);" />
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
      const progInput = body.querySelector('#bsInputProgress');
      const summaryInput = body.querySelector('#bsInputSummary');
      const summaryMeta = body.querySelector('#bsSummaryMeta');
      const summaryFileInput = body.querySelector('#bsSummaryFileInput');
      const heightRange = body.querySelector('#bsHeightRange');
      const widthRange = body.querySelector('#bsWidthRange');

      titleInput.value = existingBook?.title || '';
      authorInput.value = existingBook?.author || '';
      catSelect.value = existingBook?.category || CATEGORIES[0];
      progInput.value = existingBook?.progress || '';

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

        const summaryText = summaryInput.value.trim();
        const hasSummary = summaryText.length > 0;
        const all = getBooks();
        const now = Date.now();

        if (isEdit) {
          const target = all.find((x) => x.id === existingBook.id);
          if (target) {
            const prevStatus = target.status;
            target.title = title;
            target.author = authorInput.value.trim();
            target.category = catSelect.value;
            target.status = draftStatus;
            target.progress = progInput.value.trim();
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
          const newBook = {
            id: newId,
            title,
            author: authorInput.value.trim(),
            category: catSelect.value,
            status: draftStatus,
            progress: progInput.value.trim(),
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
     9. 點開書本詳情（閱讀狀態 + 兩人小紙條 + 晏聿讀後感）
     ========================= */
  function openBookDetailModal(bookId) {
    const all = getBooks();
    const book = all.find((b) => b.id === bookId);
    if (!book) return;

    const color = getColorObj(book.style?.colorId);
    const stMeta = STATUS_META[book.status] || STATUS_META.unread;
    const ownerLabel = { jichu: '霽初放的書', yanyu: '晏聿放的書', both: '兩人一起看' }[book.owner] || '書櫃收藏';
    const notes = Array.isArray(book.notes) ? book.notes : [];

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
            ${book.progress ? `<div class="hint-text" style="margin:0; color:#e5c59b;">目前進度：${escapeHtml(book.progress)}</div>` : ''}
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

      const reviewBtn = body.querySelector('#bsGenReviewBtn');
      const reviewBox = body.querySelector('#bsYanyuReviewBox');
      reviewBtn.addEventListener('click', async () => {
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
      });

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
        addNoteToBook(bookId, 'jichu', txt, pageInput.value.trim());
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
     10. 書櫃獨立備份與還原（只備份書單、讀後感與紙條，不含簡介檔案）
     ========================= */
  function openBackupModal() {
    openBsModal('書櫃資料備份', (body) => {
      const books = getBooks();
      const totalNotes = books.reduce((sum, b) => sum + (Array.isArray(b.notes) ? b.notes.length : 0), 0);

      body.innerHTML = `
        <div class="section-block">
          <div class="hint-text" style="margin:0 0 12px 0;">
            目前書櫃共有 <strong>${books.length}</strong> 本書、<strong>${totalNotes}</strong> 張讀書小紙條。<br>
            備份僅包含書本紀錄、晏聿的讀後感與紙條，<strong>不會</strong>打包上傳的 .md / .txt 簡介檔。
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

        const bundle = {
          app: 'CabinBookshelf',
          version: 2,
          exportedAt: new Date().toISOString(),
          books: cleanBooks,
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
        app.showToast('書櫃備份已匯出（不含簡介檔）');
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
     11. 開關書櫃與事件綁定
     ========================= */
  function openBookshelf() {
    isBookshelfOpen = true;
    bsOverlay.classList.add('open');
    renderBookshelf();
    app.emit('bookshelf:open', { summary: getSummaryForYanyu() });
  }

  function closeBookshelf() {
    isBookshelfOpen = false;
    closeBsModal();
    bsOverlay.classList.remove('open');
  }

  document.getElementById('bsCloseBtn').addEventListener('click', closeBookshelf);
  document.getElementById('bsAddBookBtn').addEventListener('click', () => openBookFormModal(null));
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

  window.addEventListener('resize', () => {
    if (isBookshelfOpen) renderBookshelf();
  });

  /* =========================
     12. 註冊進 CabinApp 與開放接口給 yanyu.js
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
    getBooks,
    getBookSummary: loadBookSummary,
    getSummaryForYanyu,
    getRecentActivities: getActivities,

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
