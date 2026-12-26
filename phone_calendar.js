(() => {
  const app = window.CabinApp;
  const phone = window.CabinPhone;
  if (!app || !phone) {
    console.warn('phone_calendar.js 需要先載入 index.html 與 phone.js');
    return;
  }

  /* =========================
     1. 注入行事曆專屬樣式（樣式三：迷你便條貼風＋生理期標記）
     ========================= */
  const oldStyle = document.getElementById('phone-calendar-styles');
  if (oldStyle) oldStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'phone-calendar-styles';
  styleEl.textContent = `
    .cal-header-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 10px;
    }

    .cal-day-actions {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }

    .cal-month-badge {
      display: inline-flex;
      align-items: baseline;
      gap: 7px;
    }

    .cal-month-zh {
      font-size: 16px;
      font-weight: 700;
      color: #faf6f0;
      letter-spacing: 0.4px;
    }

    .cal-month-en {
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 1px;
      text-transform: uppercase;
      color: var(--ph-accent);
      background: rgba(255, 255, 255, 0.08);
      padding: 2px 8px;
      border-radius: 999px;
    }

    /* 生理期週期狀態條 */
    .cal-period-bar {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 13px;
      margin-bottom: 10px;
      border-radius: 16px;
      border: 1px solid rgba(244, 151, 182, 0.28);
      background: linear-gradient(135deg, rgba(244, 151, 182, 0.13), rgba(244, 151, 182, 0.05));
      color: #fde8ef;
      font-family: inherit;
      text-align: left;
      cursor: pointer;
      transition: background 0.16s ease, border-color 0.16s ease, transform 0.12s ease;
    }

    .cal-period-bar:active {
      transform: scale(0.985);
    }

    .cal-period-bar-left {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
      flex: 1;
    }

    .cal-period-bar-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #f497b6;
      box-shadow: 0 0 8px rgba(244, 151, 182, 0.72);
      flex-shrink: 0;
    }

    .cal-period-bar-text {
      font-size: 12.5px;
      line-height: 1.4;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .cal-period-bar-right {
      font-size: 11px;
      color: rgba(255, 224, 236, 0.72);
      flex-shrink: 0;
    }

    .cal-weekdays {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      text-align: center;
      font-size: 11px;
      font-weight: 600;
      color: rgba(255, 255, 255, 0.48);
      margin-bottom: 7px;
    }

    .cal-weekdays span:first-child {
      color: rgba(255, 166, 166, 0.8);
    }

    .cal-weekdays span:last-child {
      color: rgba(160, 210, 255, 0.8);
    }

    .cal-grid {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 5px;
    }

    /* 迷你便條貼格子 */
    .cal-cell {
      min-height: 54px;
      border-radius: 13px;
      border: 1px solid rgba(255, 255, 255, 0.05);
      background: rgba(255, 255, 255, 0.025);
      color: #f6f4f0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-start;
      gap: 3px;
      cursor: pointer;
      font-family: inherit;
      font-variant-numeric: tabular-nums;
      padding: 5px 3px 4px;
      overflow: hidden;
      position: relative;
      transition: transform 0.14s ease, background 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
    }

    .cal-cell:active {
      transform: scale(0.94);
    }

    /* 生理期格子柔粉標記（不干擾行程便條貼） */
    .cal-cell.period-actual {
      background: rgba(244, 151, 182, 0.14);
      box-shadow: inset 0 0 0 1px rgba(244, 151, 182, 0.42);
    }

    .cal-cell.period-predicted:not(.today):not(.selected) {
      border-style: dashed;
      border-color: rgba(244, 151, 182, 0.42);
      background: rgba(244, 151, 182, 0.055);
    }

    .cal-period-mark {
      position: absolute;
      top: 4px;
      right: 4px;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      pointer-events: none;
    }

    .cal-period-mark.actual {
      background: #f497b6;
      box-shadow: 0 0 6px rgba(244, 151, 182, 0.78);
    }

    .cal-period-mark.predicted {
      background: transparent;
      border: 1.5px solid rgba(244, 151, 182, 0.85);
    }

    .cal-cell-num {
      font-size: 12.5px;
      line-height: 1.2;
      font-weight: 500;
      width: 22px;
      height: 22px;
      border-radius: 999px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .cal-cell.sun .cal-cell-num { color: #ffb8b8; }
    .cal-cell.sat .cal-cell-num { color: #add6ff; }

    .cal-cell.today {
      border-style: dashed;
      border-color: var(--ph-accent);
    }

    .cal-cell.today .cal-cell-num {
      background: var(--ph-accent);
      color: #18161c;
      font-weight: 700;
    }

    .cal-cell.selected {
      border-style: solid;
      border-color: var(--ph-accent);
      box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.16), 0 4px 12px rgba(0, 0, 0, 0.24);
      transform: translateY(-1px);
    }

    .cal-cell.selected:not(.today) .cal-cell-num {
      background: rgba(255, 255, 255, 0.18);
      color: #ffffff;
      font-weight: 700;
    }

    /* 格子裡的迷你便條貼小標籤 */
    .cal-mini-tag {
      max-width: 100%;
      width: 100%;
      box-sizing: border-box;
      font-size: 9px;
      line-height: 1.35;
      font-weight: 600;
      padding: 1px 3px;
      border-radius: 6px;
      text-align: center;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: clip;
      letter-spacing: -0.2px;
    }

    .cal-dots {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 2.5px;
      min-height: 5px;
      margin-top: auto;
    }

    .cal-dot {
      width: 4.5px;
      height: 4.5px;
      border-radius: 50%;
    }

    /* 單日生理期按鈕與提示條 */
    .cal-period-day-btn {
      padding: 5px 10px;
      border-radius: 999px;
      border: 1px solid rgba(244, 151, 182, 0.48);
      background: rgba(244, 151, 182, 0.16);
      color: #ffe3ec;
      font-size: 11.5px;
      font-family: inherit;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s ease, border-color 0.15s ease, transform 0.12s ease;
    }

    .cal-period-day-btn:active {
      transform: scale(0.95);
    }

    .cal-period-day-btn.cancel {
      border-color: rgba(255, 255, 255, 0.22);
      background: rgba(255, 255, 255, 0.07);
      color: rgba(255, 232, 240, 0.86);
    }

    .cal-period-day-pill {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 11px;
      margin-bottom: 10px;
      border-radius: 12px;
      font-size: 12px;
      border: 1px solid rgba(244, 151, 182, 0.34);
      background: rgba(244, 151, 182, 0.12);
      color: #ffdce8;
    }

    .cal-period-day-pill.predicted {
      border-style: dashed;
      background: rgba(244, 151, 182, 0.06);
      color: rgba(255, 218, 232, 0.85);
    }

    .cal-period-rec-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .cal-period-rec-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 12px;
      border-radius: 13px;
      background: rgba(244, 151, 182, 0.08);
      border: 1px solid rgba(244, 151, 182, 0.22);
    }

    .cal-period-stat-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      margin-bottom: 12px;
    }

    .cal-period-stat-box {
      padding: 9px 8px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.045);
      border: 1px solid rgba(255, 255, 255, 0.08);
      text-align: center;
    }

    .cal-period-stat-num {
      font-size: 15px;
      font-weight: 700;
      color: #ffdce8;
      font-variant-numeric: tabular-nums;
    }

    .cal-period-stat-lbl {
      font-size: 10.5px;
      color: rgba(255, 255, 255, 0.56);
      margin-top: 2px;
    }

    /* 新增面板頂部：一般行程｜生理期 切換 */
    .cal-editor-mode-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-bottom: 12px;
    }

    .cal-editor-mode-btn {
      padding: 9px 10px;
      border-radius: 13px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.045);
      color: rgba(255, 255, 255, 0.74);
      font-size: 13px;
      font-family: inherit;
      font-weight: 500;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      transition: all 0.15s ease;
    }

    .cal-editor-mode-btn.active {
      background: var(--ph-accent-strong);
      border-color: var(--ph-accent);
      color: #16141a;
      font-weight: 700;
    }

    .cal-editor-mode-btn.period.active {
      background: rgba(244, 151, 182, 0.24);
      border-color: #f497b6;
      color: #ffe8f0;
      font-weight: 700;
    }

    .cal-period-type-btn {
      padding: 10px;
      border-radius: 12px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.04);
      color: rgba(255, 255, 255, 0.76);
      font-size: 13px;
      font-family: inherit;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .cal-period-type-btn.active {
      background: rgba(244, 151, 182, 0.22);
      border-color: #f497b6;
      color: #ffe8f0;
      font-weight: 700;
    }

    .cal-period-form-hint {
      font-size: 12px;
      line-height: 1.55;
      color: #ffdce8;
      background: rgba(244, 151, 182, 0.09);
      border: 1px solid rgba(244, 151, 182, 0.24);
      border-radius: 11px;
      padding: 9px 11px;
    }

    /* 單日行程列表（可愛便條貼卡片風） */
    .cal-event-list {
      display: flex;
      flex-direction: column;
      gap: 9px;
    }

    .cal-event-item {
      display: flex;
      align-items: stretch;
      gap: 10px;
      padding: 11px 12px;
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.1);
      cursor: pointer;
      transition: transform 0.14s ease, background 0.16s ease;
    }

    .cal-event-item:active {
      transform: scale(0.985);
    }

    .cal-event-bar {
      width: 5px;
      border-radius: 999px;
      flex-shrink: 0;
    }

    .cal-event-main {
      flex: 1;
      min-width: 0;
    }

    .cal-event-title-row {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .cal-event-title {
      font-size: 14.5px;
      font-weight: 600;
      color: #faf7f2;
      word-break: break-word;
    }

    .cal-repeat-badge {
      font-size: 10px;
      padding: 2px 7px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.11);
      color: var(--ph-accent);
      border: 1px solid rgba(255, 255, 255, 0.15);
      white-space: nowrap;
      font-weight: 600;
    }

    .cal-event-meta-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 5px;
    }

    .cal-time-pill {
      display: inline-flex;
      align-items: center;
      font-size: 11px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
      background: rgba(0, 0, 0, 0.22);
      color: rgba(255, 255, 255, 0.82);
      font-variant-numeric: tabular-nums;
    }

    .cal-event-note {
      font-size: 12px;
      color: rgba(255, 255, 255, 0.62);
      margin-top: 6px;
      line-height: 1.5;
      word-break: break-word;
    }

    .cal-event-sticker {
      display: inline-flex;
      align-items: center;
      align-self: flex-start;
      gap: 5px;
      padding: 4px 8px;
      border-radius: 999px;
      font-size: 10.5px;
      font-weight: 600;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .cal-sticker-ball {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .cal-empty-note {
      text-align: center;
      padding: 16px 10px;
      border-radius: 14px;
      border: 1px dashed rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.02);
      color: rgba(255, 255, 255, 0.5);
      font-size: 12.5px;
    }

    /* 分類標籤選擇列 */
    .cal-cat-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
      margin-bottom: 12px;
    }

    .cal-cat-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 12px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.05);
      color: #f4f1ec;
      font-size: 12.5px;
      font-family: inherit;
      cursor: pointer;
      transition: background 0.15s ease, border-color 0.15s ease, transform 0.12s ease;
    }

    .cal-cat-chip:active {
      transform: scale(0.95);
    }

    .cal-cat-chip.active {
      background: rgba(255, 255, 255, 0.19);
      border-color: #ffffff;
      font-weight: 600;
      box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.14);
    }

    .cal-cat-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    /* 分類管理列表 */
    .cal-cat-manage-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .cal-cat-manage-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 12px;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.08);
    }

    .cal-cat-manage-left {
      display: flex;
      align-items: center;
      gap: 9px;
      font-size: 13.5px;
      color: #f6f4f0;
      min-width: 0;
    }

    /* 表單顏色圓點列（用於新增分類） */
    .cal-color-picker {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 12px;
    }

    .cal-color-dot-btn {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      border: 2px solid transparent;
      cursor: pointer;
      padding: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.15s ease, box-shadow 0.15s ease;
    }

    .cal-color-dot-btn.active {
      border-color: #ffffff;
      transform: scale(1.12);
      box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.18);
    }

    .cal-form-label {
      display: block;
      font-size: 12px;
      color: rgba(255, 255, 255, 0.68);
      margin-bottom: 6px;
    }

    .cal-label-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;
    }

    /* 修正 iOS Safari 日期與時間輸入框跑版／重疊 */
    .cal-time-row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      gap: 10px;
      align-items: end;
      width: 100%;
    }

    .cal-time-col {
      min-width: 0;
      width: 100%;
    }

    .cal-native-input {
      width: 100% !important;
      max-width: 100% !important;
      min-width: 0 !important;
      box-sizing: border-box !important;
      display: block !important;
      -webkit-appearance: none;
      appearance: none;
      min-height: 40px;
      padding: 8px 10px !important;
      text-align: center;
      border-radius: 12px !important;
    }

    .cal-switch-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 9px 12px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.045);
      margin-bottom: 10px;
      font-size: 13px;
    }

    /* 重複範圍切換（只排當週／只排當月） */
    .cal-scope-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-bottom: 10px;
    }

    .cal-scope-btn {
      padding: 8px 10px;
      border-radius: 12px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.04);
      color: rgba(255, 255, 255, 0.74);
      font-size: 12.5px;
      font-family: inherit;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .cal-scope-btn.active {
      background: var(--ph-accent-strong);
      border-color: var(--ph-accent);
      color: #16141a;
      font-weight: 700;
    }

    /* 每週星期選擇列 */
    .cal-wk-picker {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 6px;
      margin-bottom: 8px;
    }

    .cal-wk-btn {
      height: 34px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.04);
      color: rgba(255, 255, 255, 0.74);
      font-size: 12px;
      font-family: inherit;
      cursor: pointer;
      transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
    }

    .cal-wk-btn.active {
      background: var(--ph-accent-strong);
      border-color: var(--ph-accent);
      color: #16141a;
      font-weight: 700;
    }

    .cal-repeat-preview {
      font-size: 11.5px;
      color: rgba(255, 255, 255, 0.62);
      background: rgba(255, 255, 255, 0.04);
      border-radius: 10px;
      padding: 7px 10px;
      line-height: 1.5;
    }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     2. 顏色選項、自訂分類與資料讀寫
     ========================= */
  const CATEGORY_STORAGE_KEY = 'cabin_phone_calendar_categories';
  const PERIOD_STORAGE_KEY = 'cabin_phone_period_data';

  const COLOR_OPTIONS = [
    { id: 'rose', label: '玫瑰粉', hex: '#f08ca8' },
    { id: 'amber', label: '暖杏橘', hex: '#eba86c' },
    { id: 'mint', label: '薄荷綠', hex: '#7fd1a8' },
    { id: 'sky', label: '晴空藍', hex: '#7cc0eb' },
    { id: 'violet', label: '紫丁香', hex: '#b79cf0' },
    { id: 'coral', label: '珊瑚紅', hex: '#f07b75' },
    { id: 'silver', label: '霧銀灰', hex: '#b8bec7' }
  ];

  const DEFAULT_CATEGORIES = [
    { id: 'cat_class', name: '上課', color: '#eba86c' },
    { id: 'cat_work', name: '打工', color: '#7cc0eb' },
    { id: 'cat_date', name: '約會', color: '#f08ca8' },
    { id: 'cat_life', name: '日常', color: '#7fd1a8' }
  ];

  const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];
  const MONTH_EN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  let currentMonthYM = phone.formatMonthYM(new Date());
  let selectedDate = phone.formatDateYMD(new Date());
  let activeContainer = null;

  function hexToRgba(hex, alpha) {
    const clean = String(hex || '').replace('#', '').trim();
    if (clean.length === 3) {
      const r = parseInt(clean[0] + clean[0], 16);
      const g = parseInt(clean[1] + clean[1], 16);
      const b = parseInt(clean[2] + clean[2], 16);
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    if (clean.length === 6) {
      const r = parseInt(clean.slice(0, 2), 16);
      const g = parseInt(clean.slice(2, 4), 16);
      const b = parseInt(clean.slice(4, 6), 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
      }
    }
    return `rgba(240, 140, 168, ${alpha})`;
  }

  function getCategories() {
    const raw = phone.loadJSON(CATEGORY_STORAGE_KEY, null);
    if (Array.isArray(raw) && raw.length > 0) return raw;
    const starter = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
    phone.saveJSON(CATEGORY_STORAGE_KEY, starter);
    return starter;
  }

  function saveCategories(list) {
    phone.saveJSON(CATEGORY_STORAGE_KEY, list);
  }

  function getAllEvents() {
    const list = phone.loadJSON(phone.KEYS.calendar, []);
    return Array.isArray(list) ? list : [];
  }

  function saveAllEvents(list) {
    phone.saveJSON(phone.KEYS.calendar, list);
  }

  function parseDateYMD(dateStr) {
    const parts = String(dateStr || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return new Date();
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function parseStrictYMD(ymd) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || '').trim());
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  function diffYmdDays(fromYmd, toYmd) {
    const a = parseStrictYMD(fromYmd);
    const b = parseStrictYMD(toYmd);
    if (!a || !b) return null;
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }

  function addYmdDays(ymd, days) {
    const d = parseStrictYMD(ymd);
    if (!d) return '';
    d.setDate(d.getDate() + days);
    return phone.formatDateYMD(d);
  }

  function getWeekdayOfDate(dateStr) {
    return parseDateYMD(dateStr).getDay();
  }

  /* 依「只排當週」或「只排當月」計算重複區間 */
  function getRepeatRange(anchorDateStr, scope, minDateStr, maxDateStr) {
    const d = parseDateYMD(anchorDateStr);
    let startObj;
    let endObj;

    if (scope === 'week') {
      // 當週（該日期所在的週日～週六）
      startObj = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay());
      endObj = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (6 - d.getDay()));
    } else {
      // 當月（從所選日期一路排到該月最後一天，不跨月）
      startObj = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      endObj = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    }

    let startStr = phone.formatDateYMD(startObj);
    let endStr = phone.formatDateYMD(endObj);

    if (minDateStr && startStr < minDateStr) startStr = minDateStr;
    if (maxDateStr && endStr > maxDateStr) endStr = maxDateStr;

    return { startStr, endStr };
  }

  function generateWeeklyDates(startDateStr, endDateStr, weekdays) {
    const wkSet = new Set(weekdays);
    const start = parseDateYMD(startDateStr);
    const end = parseDateYMD(endDateStr);
    const results = [];

    const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    while (cur <= end) {
      if (wkSet.has(cur.getDay())) {
        results.push(phone.formatDateYMD(cur));
      }
      cur.setDate(cur.getDate() + 1);
    }
    return results;
  }

  function formatShortMD(dateStr) {
    const parts = String(dateStr || '').split('-').map(Number);
    if (parts.length !== 3) return dateStr;
    return `${parts[1]}/${parts[2]}`;
  }

  function sortEventsForDay(list) {
    return list.slice().sort((a, b) => {
      const aAll = !a.time;
      const bAll = !b.time;
      if (aAll && !bAll) return -1;
      if (!aAll && bAll) return 1;
      return String(a.time || '').localeCompare(String(b.time || '')) || (a.createdAt || 0) - (b.createdAt || 0);
    });
  }

  function formatDayHeading(dateStr) {
    const parts = String(dateStr || '').split('-').map(Number);
    if (parts.length !== 3) return dateStr;
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    const wk = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'][d.getDay()] || '';
    const isToday = dateStr === phone.formatDateYMD(new Date());
    return `${parts[1]}月${parts[2]}日 ${wk}${isToday ? ' · 今天' : ''}`;
  }

  function formatEventTimeLabel(ev) {
    if (!ev.time) return '全天';
    if (ev.endTime && ev.endTime > ev.time) {
      return `${ev.time} – ${ev.endTime}`;
    }
    return ev.time;
  }

  function getRepeatBadgeText(ev) {
    if (!ev.isWeekly && !ev.seriesId) return '';
    if (ev.repeatScope === 'week') return '當週排程';
    if (ev.repeatScope === 'month') return '當月每週';
    return '每週固定';
  }

  /* =========================
     2.5 生理期週期紀錄與自動預測引擎
     ========================= */
  function loadPeriodData() {
    const def = { defaultCycle: 28, defaultDuration: 5, remindDays: 3, records: [] };
    const raw = phone.loadJSON(PERIOD_STORAGE_KEY, null);
    if (!raw || typeof raw !== 'object') return def;

    const seen = new Set();
    const records = Array.isArray(raw.records)
      ? raw.records
          .filter((r) => r && parseStrictYMD(r.start) && !seen.has(String(r.start)) && seen.add(String(r.start)))
          .map((r) => {
            const start = String(r.start);
            const end = (r.end && parseStrictYMD(r.end) && String(r.end) >= start) ? String(r.end) : '';
            return { start, end };
          })
          .sort((a, b) => a.start.localeCompare(b.start))
      : [];

    return {
      defaultCycle: Math.max(20, Math.min(45, Number(raw.defaultCycle) || 28)),
      defaultDuration: Math.max(2, Math.min(10, Number(raw.defaultDuration) || 5)),
      remindDays: Math.max(1, Math.min(5, Number(raw.remindDays) || 3)),
      records
    };
  }

  function savePeriodData(data) {
    const seen = new Set();
    const clean = {
      defaultCycle: Math.max(20, Math.min(45, Number(data?.defaultCycle) || 28)),
      defaultDuration: Math.max(2, Math.min(10, Number(data?.defaultDuration) || 5)),
      remindDays: Math.max(1, Math.min(5, Number(data?.remindDays) || 3)),
      records: (Array.isArray(data?.records) ? data.records : [])
        .filter((r) => r && parseStrictYMD(r.start) && !seen.has(String(r.start)) && seen.add(String(r.start)))
        .map((r) => {
          const start = String(r.start);
          const end = (r.end && parseStrictYMD(r.end) && String(r.end) >= start) ? String(r.end) : '';
          return { start, end };
        })
        .sort((a, b) => a.start.localeCompare(b.start))
    };
    phone.saveJSON(PERIOD_STORAGE_KEY, clean);
    const summary = getPeriodSummary();
    app.emit('phone:period_change', summary);
    return clean;
  }

  function getPeriodSummary(todayStr = phone.formatDateYMD(new Date())) {
    const data = loadPeriodData();
    const pastRecs = data.records.filter((r) => r.start <= todayStr);
    if (!pastRecs.length) {
      return {
        hasData: false,
        phase: 'none',
        avgCycle: data.defaultCycle,
        avgDuration: data.defaultDuration,
        remindDays: data.remindDays,
        lastRecord: null,
        nextStart: '',
        nextEnd: '',
        daysUntilNext: null,
        dayOfPeriod: 0,
        text: '尚未紀錄',
        action: 'start',
        actionLabel: '今天來了'
      };
    }

    // 週期天數：頭到頭，排除漏記（>60天）或誤點（<18天），取最近 6 次平均
    const cycleDiffs = [];
    for (let i = 1; i < pastRecs.length; i++) {
      const d = diffYmdDays(pastRecs[i - 1].start, pastRecs[i].start);
      if (d !== null && d >= 18 && d <= 60) cycleDiffs.push(d);
    }
    const recentCycles = cycleDiffs.slice(-6);
    const avgCycle = recentCycles.length
      ? Math.round(recentCycles.reduce((a, b) => a + b, 0) / recentCycles.length)
      : data.defaultCycle;

    // 經期長度：含頭含尾，取最近 6 次有結束日的平均
    const durDiffs = [];
    pastRecs.forEach((r) => {
      if (!r.end) return;
      const d = diffYmdDays(r.start, r.end);
      if (d !== null && d >= 1 && d <= 12) durDiffs.push(d + 1);
    });
    const recentDurs = durDiffs.slice(-6);
    const avgDuration = recentDurs.length
      ? Math.round(recentDurs.reduce((a, b) => a + b, 0) / recentDurs.length)
      : data.defaultDuration;

    const last = pastRecs[pastRecs.length - 1];
    const daysSinceStart = diffYmdDays(last.start, todayStr);
    const hasExplicitEnd = Boolean(last.end);
    const endedToday = hasExplicitEnd && last.end === todayStr;
    const isOngoing = daysSinceStart !== null && daysSinceStart >= 0 && (
      hasExplicitEnd ? (todayStr <= last.end) : (daysSinceStart < avgDuration)
    );

    const nextStart = addYmdDays(last.start, avgCycle);
    const nextEnd = addYmdDays(nextStart, avgDuration - 1);
    const daysUntilNext = diffYmdDays(todayStr, nextStart);
    const nextMD = formatShortMD(nextStart);

    if (isOngoing) {
      const dayNum = daysSinceStart + 1;
      return {
        hasData: true,
        phase: 'active',
        avgCycle,
        avgDuration,
        remindDays: data.remindDays,
        lastRecord: last,
        nextStart,
        nextEnd,
        daysUntilNext,
        dayOfPeriod: dayNum,
        text: endedToday ? `生理期第 ${dayNum} 天（今日結束）` : `生理期第 ${dayNum} 天`,
        action: endedToday ? '' : (daysSinceStart === 0 ? 'cancel_today' : 'end_today'),
        actionLabel: endedToday ? '' : (daysSinceStart === 0 ? '取消今日' : '結束了')
      };
    }

    let phase = 'normal';
    let text = `距下次約 ${daysUntilNext} 天（預計 ${nextMD}）`;
    if (daysUntilNext <= data.remindDays && daysUntilNext >= 1) {
      phase = 'upcoming';
      text = `預計 ${daysUntilNext} 天後（${nextMD}）`;
    } else if (daysUntilNext === 0) {
      phase = 'due';
      text = `預計今天來（週期約 ${avgCycle} 天）`;
    } else if (daysUntilNext < 0 && daysUntilNext >= -14) {
      phase = 'late';
      text = `預計已晚 ${Math.abs(daysUntilNext)} 天（原估 ${nextMD}）`;
    } else if (daysUntilNext < -14) {
      phase = 'stale';
      text = `上次為 ${formatShortMD(last.start)}，可標記本次日期`;
    }

    return {
      hasData: true,
      phase,
      avgCycle,
      avgDuration,
      remindDays: data.remindDays,
      lastRecord: last,
      nextStart,
      nextEnd,
      daysUntilNext,
      dayOfPeriod: 0,
      text,
      action: 'start',
      actionLabel: '今天來了'
    };
  }

  /* 建立月曆查詢表：標出所有實際生理期日與接下來 3 個週期的預測日 */
  function buildPeriodDateMap(data, summary) {
    const map = {};
    const dur = summary.avgDuration || data.defaultDuration || 5;

    data.records.forEach((rec) => {
      const effEnd = rec.end && rec.end >= rec.start ? rec.end : addYmdDays(rec.start, dur - 1);
      const span = diffYmdDays(rec.start, effEnd);
      if (span === null || span < 0 || span > 20) return;
      for (let i = 0; i <= span; i++) {
        const dStr = addYmdDays(rec.start, i);
        map[dStr] = {
          type: 'actual',
          dayNum: i + 1,
          isStart: i === 0,
          isExplicitEnd: Boolean(rec.end && dStr === rec.end),
          record: rec
        };
      }
    });

    if (summary.hasData && summary.nextStart) {
      for (let cycle = 0; cycle < 3; cycle++) {
        const pStart = addYmdDays(summary.nextStart, cycle * summary.avgCycle);
        for (let i = 0; i < dur; i++) {
          const dStr = addYmdDays(pStart, i);
          if (!map[dStr]) {
            map[dStr] = {
              type: 'predicted',
              dayNum: i + 1,
              cycleOffset: cycle
            };
          }
        }
      }
    }

    return map;
  }

  function findMatchingStartForEnd(dateStr, records) {
    const prevRecs = (Array.isArray(records) ? records : []).filter((r) => r.start < dateStr);
    const prev = prevRecs.length ? prevRecs[prevRecs.length - 1] : null;
    if (!prev) return null;
    const gap = diffYmdDays(prev.start, dateStr);
    if (gap !== null && gap >= 1 && gap <= 14) {
      return { record: prev, days: gap + 1 };
    }
    return null;
  }

  /* 判斷某一天在單日卡片上的專屬生理期按鈕行為 */
  function getPeriodActionForDate(dateStr, data, todayStr) {
    if (!dateStr || dateStr > todayStr) return null;

    const exactStart = data.records.find((r) => r.start === dateStr);
    if (exactStart) {
      return {
        type: 'remove_start',
        label: '取消生理期',
        isCancel: true,
        record: exactStart
      };
    }

    const exactEnd = data.records.find((r) => r.end && r.end === dateStr);
    if (exactEnd) {
      return {
        type: 'clear_end',
        label: '取消結束',
        isCancel: true,
        record: exactEnd
      };
    }

    // 距離前一次開始日 1～12 天內，點下去預設為「標記生理期結束」
    const prevRecs = data.records.filter((r) => r.start < dateStr);
    const prev = prevRecs.length ? prevRecs[prevRecs.length - 1] : null;
    if (prev) {
      const gap = diffYmdDays(prev.start, dateStr);
      if (gap !== null && gap >= 1 && gap <= 12) {
        return {
          type: 'set_end',
          label: prev.end ? '改這天結束' : '生理期結束',
          isCancel: false,
          record: prev
        };
      }
    }

    return {
      type: 'add_start',
      label: '生理期開始',
      isCancel: false,
      record: null
    };
  }

  function applyPeriodActionForDate(dateStr, action) {
    if (!action) return;
    const data = loadPeriodData();

    if (action.type === 'add_start') {
      data.records.push({ start: dateStr, end: '' });
      savePeriodData(data);
      app.showToast(`已標記 ${formatShortMD(dateStr)} 生理期開始`);
    } else if (action.type === 'set_end' && action.record) {
      const target = data.records.find((r) => r.start === action.record.start);
      if (target) {
        target.end = dateStr;
        savePeriodData(data);
        app.showToast(`已標記 ${formatShortMD(dateStr)} 生理期結束`);
      }
    } else if (action.type === 'clear_end' && action.record) {
      const target = data.records.find((r) => r.start === action.record.start);
      if (target) {
        target.end = '';
        savePeriodData(data);
        app.showToast('已取消結束日標記');
      }
    } else if (action.type === 'remove_start' && action.record) {
      data.records = data.records.filter((r) => r.start !== action.record.start);
      savePeriodData(data);
      app.showToast(`已取消 ${formatShortMD(dateStr)} 的生理期紀錄`);
    }
  }

  /* 供 index.html 狀態卡「今天來了／結束了／取消今日」快捷鈕呼叫 */
  function quickTogglePeriod() {
    const today = phone.formatDateYMD(new Date());
    const data = loadPeriodData();
    const info = getPeriodSummary(today);

    if (info.action === 'start') {
      if (!data.records.some((r) => r.start === today)) {
        data.records.push({ start: today, end: '' });
      }
      savePeriodData(data);
      app.showToast('已紀錄今天生理期開始');
    } else if (info.action === 'end_today' && info.lastRecord) {
      const target = data.records.find((r) => r.start === info.lastRecord.start);
      if (target) target.end = today;
      savePeriodData(data);
      app.showToast('已標記生理期結束');
    } else if (info.action === 'cancel_today') {
      data.records = data.records.filter((r) => r.start !== today);
      savePeriodData(data);
      app.showToast('已取消今日生理期紀錄');
    }

    if (activeContainer) renderCalendarApp(activeContainer);
    return getPeriodSummary(today);
  }

  /* 生理期週期設定與紀錄管理底部面板 */
  function openPeriodManagerSheet(container) {
    const todayStr = phone.formatDateYMD(new Date());

    const renderBody = (body) => {
      const data = loadPeriodData();
      const summary = getPeriodSummary(todayStr);
      const sortedDesc = data.records.slice().reverse();

      body.innerHTML = `
        <div class="ph-card">
          <div class="cal-period-stat-grid">
            <div class="cal-period-stat-box">
              <div class="cal-period-stat-num">${summary.avgCycle} 天</div>
              <div class="cal-period-stat-lbl">平均週期</div>
            </div>
            <div class="cal-period-stat-box">
              <div class="cal-period-stat-num">${summary.avgDuration} 天</div>
              <div class="cal-period-stat-lbl">平均天數</div>
            </div>
            <div class="cal-period-stat-box">
              <div class="cal-period-stat-num">${summary.nextStart ? formatShortMD(summary.nextStart) : '—'}</div>
              <div class="cal-period-stat-lbl">下次預計</div>
            </div>
          </div>
          <div class="ph-muted" style="font-size:12px; line-height:1.55;">
            目前狀態：${phone.escapeHtml(summary.text)}。累積 2 次以上紀錄後會自動依過往平均值推算。
          </div>
        </div>

        <div class="ph-card">
          <div class="cal-form-label">補記或新增一次生理期</div>
          <div class="cal-time-row" style="margin-bottom:10px;">
            <div class="cal-time-col">
              <label class="cal-form-label" for="calPeriodAddStart" style="font-size:11px;">開始日期</label>
              <input class="ph-input cal-native-input" id="calPeriodAddStart" type="date" max="${todayStr}" value="${selectedDate <= todayStr ? selectedDate : todayStr}" />
            </div>
            <div class="cal-time-col">
              <label class="cal-form-label" for="calPeriodAddEnd" style="font-size:11px;">結束日期（選填）</label>
              <input class="ph-input cal-native-input" id="calPeriodAddEnd" type="date" max="${todayStr}" value="" />
            </div>
          </div>
          <button class="ph-btn primary" type="button" id="calPeriodAddRecBtn" style="width:100%;">加入紀錄</button>
        </div>

        <div class="ph-card">
          <div class="cal-form-label">預設週期與提醒設定</div>
          <div class="cal-time-row" style="margin-bottom:10px;">
            <div class="cal-time-col">
              <label class="cal-form-label" for="calDefCycleInput" style="font-size:11px;">預設週期（天）</label>
              <input class="ph-input cal-native-input" id="calDefCycleInput" type="number" min="20" max="45" value="${data.defaultCycle}" />
            </div>
            <div class="cal-time-col">
              <label class="cal-form-label" for="calDefDurInput" style="font-size:11px;">預設經期（天）</label>
              <input class="ph-input cal-native-input" id="calDefDurInput" type="number" min="2" max="10" value="${data.defaultDuration}" />
            </div>
          </div>
          <div style="margin-bottom:10px;">
            <label class="cal-form-label" for="calRemindDaysInput" style="font-size:11px;">晏聿提前幾天提醒（1～5 天）</label>
            <input class="ph-input cal-native-input" id="calRemindDaysInput" type="number" min="1" max="5" value="${data.remindDays}" />
          </div>
          <button class="ph-btn soft" type="button" id="calSavePeriodCfgBtn" style="width:100%;">儲存週期設定</button>
        </div>

        <div class="ph-card">
          <div class="cal-form-label">歷史紀錄（${sortedDesc.length}）</div>
          ${sortedDesc.length === 0
            ? '<div class="ph-muted" style="font-size:12px;">還沒有紀錄，可以直接在上方補記上次日期，或在月曆點日期按「生理期開始」。</div>'
            : `<div class="cal-period-rec-list">
                ${sortedDesc.map((rec) => {
                  const durText = rec.end
                    ? `共 ${(diffYmdDays(rec.start, rec.end) ?? 0) + 1} 天`
                    : `未標結束（估 ${summary.avgDuration} 天）`;
                  const rangeStr = rec.end ? `${rec.start} ～ ${rec.end}` : `${rec.start} 開始`;
                  return `
                    <div class="cal-period-rec-item">
                      <div style="min-width:0;">
                        <div style="font-size:13px; color:#fff0f5; font-variant-numeric:tabular-nums;">${phone.escapeHtml(rangeStr)}</div>
                        <div class="ph-muted" style="font-size:11px; margin-top:2px;">${phone.escapeHtml(durText)}</div>
                      </div>
                      <button class="ph-btn danger sm" type="button" data-del-period="${rec.start}">刪除</button>
                    </div>
                  `;
                }).join('')}
              </div>`}
        </div>
      `;

      body.querySelector('#calPeriodAddRecBtn').addEventListener('click', () => {
        const start = body.querySelector('#calPeriodAddStart').value.trim();
        const end = body.querySelector('#calPeriodAddEnd').value.trim();
        if (!parseStrictYMD(start)) {
          app.showToast('請選擇開始日期');
          return;
        }
        if (start > todayStr) {
          app.showToast('開始日期不能晚於今天');
          return;
        }
        if (end && end < start) {
          app.showToast('結束日期不能早於開始日期');
          return;
        }
        const next = loadPeriodData();
        const existing = next.records.find((r) => r.start === start);
        if (existing) {
          existing.end = end;
        } else {
          next.records.push({ start, end });
        }
        savePeriodData(next);
        app.showToast('已儲存生理期紀錄');
        renderCalendarApp(container);
        renderBody(body);
      });

      body.querySelector('#calSavePeriodCfgBtn').addEventListener('click', () => {
        const next = loadPeriodData();
        next.defaultCycle = Number(body.querySelector('#calDefCycleInput').value) || 28;
        next.defaultDuration = Number(body.querySelector('#calDefDurInput').value) || 5;
        next.remindDays = Number(body.querySelector('#calRemindDaysInput').value) || 3;
        savePeriodData(next);
        app.showToast('已更新週期與提醒設定');
        renderCalendarApp(container);
        renderBody(body);
      });

      body.querySelectorAll('[data-del-period]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const startKey = btn.dataset.delPeriod;
          const next = loadPeriodData();
          next.records = next.records.filter((r) => r.start !== startKey);
          savePeriodData(next);
          app.showToast('已刪除該筆紀錄');
          renderCalendarApp(container);
          renderBody(body);
        });
      });
    };

    phone.openSheet('生理期紀錄與週期設定', renderBody);
  }

  /* =========================
     3. 分類管理面板
     ========================= */
  function openCategoryManagerSheet(container, onDone = null) {
    let pickedHex = COLOR_OPTIONS[0].hex;

    const renderBody = (body) => {
      const cats = getCategories();

      body.innerHTML = `
        <div class="ph-card">
          <div class="cal-form-label">新增分類（把某件事綁定成固定便條顏色）</div>
          <div class="cal-color-picker" id="calNewCatColors">
            ${COLOR_OPTIONS.map((c) => `
              <button
                class="cal-color-dot-btn ${c.hex === pickedHex ? 'active' : ''}"
                type="button"
                data-hex="${c.hex}"
                title="${c.label}"
                aria-label="${c.label}"
                style="background:${c.hex};"
              ></button>
            `).join('')}
          </div>

          <div class="ph-row" style="gap:8px;">
            <input
              class="ph-input"
              id="calNewCatName"
              type="text"
              placeholder="例如：上課、打工、聚餐、繳費"
              style="flex:1;"
            />
            <button class="ph-btn primary" type="button" id="calAddCatBtn">新增</button>
          </div>
        </div>

        <div class="ph-card">
          <div class="cal-form-label">已設定的分類（${cats.length}）</div>
          <div class="cal-cat-manage-list" id="calCatManageList">
            ${cats.map((c) => `
              <div class="cal-cat-manage-item" style="background:${hexToRgba(c.color, 0.1)}; border-color:${hexToRgba(c.color, 0.28)};">
                <div class="cal-cat-manage-left">
                  <span class="cal-cat-dot" style="background:${c.color}; width:12px; height:12px;"></span>
                  <span>${phone.escapeHtml(c.name)}</span>
                </div>
                ${cats.length > 1
                  ? `<button class="ph-btn danger sm" type="button" data-del-cat="${c.id}">刪除</button>`
                  : '<span class="ph-muted" style="font-size:11px;">至少保留 1 個</span>'}
              </div>
            `).join('')}
          </div>
        </div>

        <button class="ph-btn primary" type="button" id="calCatDoneBtn" style="width:100%; padding:11px;">
          ${onDone ? '完成並返回編輯行程' : '完成'}
        </button>
      `;

      body.querySelector('#calNewCatColors').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-hex]');
        if (!btn) return;
        pickedHex = btn.dataset.hex;
        body.querySelectorAll('#calNewCatColors .cal-color-dot-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
      });

      const addCat = () => {
        const nameInput = body.querySelector('#calNewCatName');
        const name = nameInput.value.trim();
        if (!name) {
          app.showToast('請輸入分類名稱');
          nameInput.focus();
          return;
        }
        const cur = getCategories();
        cur.push({
          id: phone.uid('cat'),
          name,
          color: pickedHex
        });
        saveCategories(cur);
        app.showToast(`已新增分類「${name}」`);
        renderBody(body);
      };

      body.querySelector('#calAddCatBtn').addEventListener('click', addCat);
      body.querySelector('#calNewCatName').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          addCat();
        }
      });

      body.querySelectorAll('[data-del-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.delCat;
          const next = getCategories().filter((c) => c.id !== id);
          if (next.length > 0) {
            saveCategories(next);
            app.showToast('已刪除該分類');
            renderBody(body);
          }
        });
      });

      body.querySelector('#calCatDoneBtn').addEventListener('click', () => {
        if (onDone) {
          onDone();
        } else {
          phone.closeSheet();
          renderCalendarApp(container);
        }
      });
    };

    phone.openSheet('管理行程分類', renderBody);
  }

  /* =========================
     4. 新增／編輯行程底部面板（含「一般行程｜生理期」固定切換）
     ========================= */
  function openEventEditorSheet(container, existingEvent = null) {
    const isEdit = Boolean(existingEvent);
    const isSeries = Boolean(existingEvent?.seriesId);
    const todayStr = phone.formatDateYMD(new Date());
    const allowedMonths = phone.getAllowedMonths();
    const firstAllowed = allowedMonths[0];
    const lastAllowed = allowedMonths[allowedMonths.length - 1];
    const minDate = `${firstAllowed.ym}-01`;
    const lastEndDay = new Date(lastAllowed.year, lastAllowed.month, 0).getDate();
    const maxDate = `${lastAllowed.ym}-${phone.pad2(lastEndDay)}`;

    const categories = getCategories();
    const initialDate = existingEvent?.date || selectedDate;

    let matchedCat = existingEvent
      ? (categories.find((c) => c.id === existingEvent.categoryId) ||
         categories.find((c) => c.color === existingEvent.color) ||
         categories[0])
      : categories[0];

    let pickedCategoryId = matchedCat?.id || '';
    let pickedCategoryName = matchedCat?.name || '';
    let pickedColor = existingEvent?.color || matchedCat?.color || COLOR_OPTIONS[0].hex;
    let isAllDay = existingEvent ? !existingEvent.time : false;
    let isWeekly = Boolean(existingEvent?.isWeekly || existingEvent?.seriesId);
    let repeatScope = existingEvent?.repeatScope === 'week' ? 'week' : 'month';
    let selectedWeekdays = Array.isArray(existingEvent?.weekdays) && existingEvent.weekdays.length
      ? existingEvent.weekdays.slice()
      : [getWeekdayOfDate(initialDate)];
    let applyToSeries = isSeries;

    // 生理期表單預設值
    let editorMode = 'event'; // 'event' | 'period'
    const isFutureSelected = selectedDate > todayStr;
    const periodInitDate = isFutureSelected ? todayStr : selectedDate;
    const initPeriodAction = getPeriodActionForDate(periodInitDate, loadPeriodData(), todayStr);
    let periodActionType = (initPeriodAction && (initPeriodAction.type === 'set_end' || initPeriodAction.type === 'clear_end')) ? 'end' : 'start';

    phone.openSheet(isEdit ? '編輯行程' : '新增便條', (body) => {
      body.innerHTML = `
        ${!isEdit ? `
          <div class="cal-editor-mode-row" id="calEditorModeRow">
            <button class="cal-editor-mode-btn active" type="button" data-ed-mode="event">一般行程</button>
            <button class="cal-editor-mode-btn period" type="button" data-ed-mode="period">
              <span style="width:7px; height:7px; border-radius:50%; background:#f497b6; display:inline-block;"></span>
              <span>生理期</span>
            </button>
          </div>
        ` : ''}

        <div id="calEventFormSection">
          <div class="ph-card">
            <div class="cal-label-row">
              <span class="cal-form-label" style="margin:0;">1. 選擇分類（自動套用便條顏色）</span>
              <button class="ph-btn sm soft" type="button" id="calOpenCatMgrBtn" style="padding:3px 9px; font-size:11px;">⚙ 管理分類</button>
            </div>
            <div class="cal-cat-grid" id="calCategoryPicker">
              ${categories.map((c) => `
                <button
                  class="cal-cat-chip ${c.id === pickedCategoryId ? 'active' : ''}"
                  type="button"
                  data-cat-id="${c.id}"
                  style="${c.id === pickedCategoryId ? `background:${hexToRgba(c.color, 0.24)}; border-color:${c.color};` : ''}"
                >
                  <span class="cal-cat-dot" style="background:${c.color};"></span>
                  <span>${phone.escapeHtml(c.name)}</span>
                </button>
              `).join('')}
            </div>

            <div style="margin-bottom:12px;">
              <label class="cal-form-label" for="calInputTitle">2. 行程標題（留空會直接用分類名稱）</label>
              <input
                class="ph-input"
                id="calInputTitle"
                type="text"
                placeholder="例如：${phone.escapeHtml(pickedCategoryName || '上課')}、或自訂細節"
                value="${phone.escapeHtml(existingEvent?.title || '')}"
              />
            </div>

            <div style="margin-bottom:12px;">
              <label class="cal-form-label" for="calInputDate" id="calDateLabel">${isWeekly ? '基準／起始日期' : '日期'}</label>
              <input
                class="ph-input cal-native-input"
                id="calInputDate"
                type="date"
                value="${phone.escapeHtml(initialDate)}"
                min="${minDate}"
                max="${maxDate}"
              />
            </div>

            <div class="cal-form-label">3. 時間</div>
            <label class="cal-switch-row" style="cursor:pointer;">
              <span>全天行程</span>
              <input type="checkbox" id="calAllDayCheck" ${isAllDay ? 'checked' : ''} />
            </label>

            <div class="cal-time-row" id="calTimeInputsWrap" style="display:${isAllDay ? 'none' : 'grid'}; margin-bottom:12px;">
              <div class="cal-time-col">
                <label class="cal-form-label" for="calInputStart" style="font-size:11px;">開始時間</label>
                <input class="ph-input cal-native-input" id="calInputStart" type="time" value="${phone.escapeHtml(existingEvent?.time || '09:00')}" />
              </div>
              <div class="cal-time-col">
                <label class="cal-form-label" for="calInputEnd" style="font-size:11px;">結束時間（選填）</label>
                <input class="ph-input cal-native-input" id="calInputEnd" type="time" value="${phone.escapeHtml(existingEvent?.endTime || '')}" />
              </div>
            </div>

            <div class="cal-form-label">4. 重複設定</div>
            ${isSeries ? `
              <label class="cal-switch-row" style="cursor:pointer;">
                <span>同步修改這組重複行程</span>
                <input type="checkbox" id="calApplySeriesCheck" ${applyToSeries ? 'checked' : ''} />
              </label>
            ` : `
              <label class="cal-switch-row" style="cursor:pointer;">
                <span>批次排入每週星期</span>
                <input type="checkbox" id="calWeeklyCheck" ${isWeekly ? 'checked' : ''} />
              </label>

              <div id="calWeeklyPickerWrap" style="display:${isWeekly ? 'block' : 'none'}; margin-bottom:12px;">
                <div class="cal-scope-row" id="calScopePicker">
                  <button class="cal-scope-btn ${repeatScope === 'week' ? 'active' : ''}" type="button" data-scope="week">
                    只排當週
                  </button>
                  <button class="cal-scope-btn ${repeatScope === 'month' ? 'active' : ''}" type="button" data-scope="month">
                    只排當月
                  </button>
                </div>

                <div class="cal-wk-picker" id="calWkPicker">
                  ${WEEKDAY_LABELS.map((lb, idx) => `
                    <button
                      class="cal-wk-btn ${selectedWeekdays.includes(idx) ? 'active' : ''}"
                      type="button"
                      data-wk="${idx}"
                    >${lb}</button>
                  `).join('')}
                </div>
                <div class="cal-repeat-preview" id="calRepeatPreview"></div>
              </div>
            `}

            <div>
              <label class="cal-form-label" for="calInputNote">備註（選填，晏聿會看得到）</label>
              <textarea
                class="ph-textarea"
                id="calInputNote"
                rows="2"
                placeholder="地點或想記下來的細節..."
              >${phone.escapeHtml(existingEvent?.note || '')}</textarea>
            </div>
          </div>

          <div class="ph-row" style="flex-wrap:wrap;">
            ${isEdit && isSeries ? `
              <button class="ph-btn danger sm" type="button" id="calDeleteOneBtn">只刪這天</button>
              <button class="ph-btn danger sm" type="button" id="calDeleteSeriesBtn">刪除整組</button>
            ` : (isEdit ? '<button class="ph-btn danger" type="button" id="calDeleteOneBtn">刪除行程</button>' : '')}
            <button class="ph-btn primary" type="button" id="calSaveBtn" style="flex:1; padding:11px;">
              ${isEdit ? '儲存修改' : '貼上行事曆'}
            </button>
          </div>
        </div>

        ${!isEdit ? `
          <div id="calPeriodFormSection" style="display:none;">
            <div class="ph-card">
              <div class="cal-form-label">1. 標記類型</div>
              <div class="cal-scope-row" id="calPeriodTypeRow" style="margin-bottom:12px;">
                <button class="cal-period-type-btn ${periodActionType === 'start' ? 'active' : ''}" type="button" data-p-type="start">
                  生理期開始
                </button>
                <button class="cal-period-type-btn ${periodActionType === 'end' ? 'active' : ''}" type="button" data-p-type="end">
                  生理期結束
                </button>
              </div>

              <div style="margin-bottom:12px;">
                <label class="cal-form-label" for="calPeriodDateInput">2. 日期</label>
                <input
                  class="ph-input cal-native-input"
                  id="calPeriodDateInput"
                  type="date"
                  value="${phone.escapeHtml(periodInitDate)}"
                  max="${todayStr}"
                />
                ${isFutureSelected ? `
                  <div class="ph-muted" style="font-size:11.5px; margin-top:6px;">
                    妳剛才點的是還沒到的日期（${formatShortMD(selectedDate)}），這裡先帶入今天（${formatShortMD(todayStr)}），等實際來的那天再標記就行。
                  </div>
                ` : ''}
              </div>

              <div class="cal-period-form-hint" id="calPeriodFormHint"></div>
            </div>

            <div class="ph-row" style="flex-wrap:wrap;">
              <button class="ph-btn soft sm" type="button" id="calPeriodOpenMgrBtn">週期設定</button>
              <button class="ph-btn danger sm" type="button" id="calPeriodRemoveBtn" style="display:none;">取消標記</button>
              <button class="ph-btn primary" type="button" id="calPeriodSaveBtn" style="flex:1; padding:11px;">
                儲存生理期開始
              </button>
            </div>
          </div>
        ` : ''}
      `;

      // 頂部「一般行程｜生理期」切換
      if (!isEdit) {
        const modeRow = body.querySelector('#calEditorModeRow');
        const eventSection = body.querySelector('#calEventFormSection');
        const periodSection = body.querySelector('#calPeriodFormSection');
        const periodTypeRow = body.querySelector('#calPeriodTypeRow');
        const periodDateInput = body.querySelector('#calPeriodDateInput');
        const periodHintEl = body.querySelector('#calPeriodFormHint');
        const periodRemoveBtn = body.querySelector('#calPeriodRemoveBtn');
        const periodSaveBtn = body.querySelector('#calPeriodSaveBtn');

        const refreshPeriodForm = () => {
          const dStr = periodDateInput.value.trim();
          const pData = loadPeriodData();
          let canSave = true;
          let canRemove = false;

          if (!parseStrictYMD(dStr)) {
            periodHintEl.textContent = '請選擇一個日期。';
            canSave = false;
          } else if (dStr > todayStr) {
            periodHintEl.textContent = `這天（${formatShortMD(dStr)}）還沒到，等實際來了或結束那天再標記，預測才會準。`;
            canSave = false;
          } else if (periodActionType === 'start') {
            const exists = pData.records.find((r) => r.start === dStr);
            if (exists) {
              periodHintEl.textContent = `${formatShortMD(dStr)} 已經標記過生理期開始了；若想移除這筆紀錄，可點下方「取消標記」。`;
              canRemove = true;
            } else {
              periodHintEl.textContent = `會將 ${formatShortMD(dStr)} 記為生理期開始，並自動以這天重新推算下一次預計時間（不會蓋掉原本的課表便條）。`;
            }
          } else {
            const matched = findMatchingStartForEnd(dStr, pData.records);
            const exactEnd = pData.records.find((r) => r.end && r.end === dStr);
            if (exactEnd) {
              const spanDays = (diffYmdDays(exactEnd.start, dStr) ?? 0) + 1;
              periodHintEl.textContent = `${formatShortMD(dStr)} 已標記為 ${formatShortMD(exactEnd.start)} 那次生理期的結束日（共 ${spanDays} 天）；若要清除可點「取消標記」。`;
              canRemove = true;
            } else if (matched) {
              periodHintEl.textContent = `會配對 ${formatShortMD(matched.record.start)} 開始的那次生理期，標記 ${formatShortMD(dStr)} 結束（共 ${matched.days} 天）。`;
            } else {
              periodHintEl.textContent = '這天前 14 天內還沒有「開始」紀錄，請先切到「生理期開始」標記開始日期。';
              canSave = false;
            }
          }

          periodRemoveBtn.style.display = canRemove ? 'inline-flex' : 'none';
          periodSaveBtn.textContent = periodActionType === 'start' ? '儲存生理期開始' : '儲存生理期結束';
          periodSaveBtn.disabled = !canSave;
          periodSaveBtn.style.opacity = canSave ? '' : '0.45';
        };

        modeRow.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-ed-mode]');
          if (!btn) return;
          editorMode = btn.dataset.edMode === 'period' ? 'period' : 'event';
          modeRow.querySelectorAll('.cal-editor-mode-btn').forEach((b) => {
            b.classList.toggle('active', b === btn);
          });
          eventSection.style.display = editorMode === 'event' ? 'block' : 'none';
          periodSection.style.display = editorMode === 'period' ? 'block' : 'none';
          if (editorMode === 'period') refreshPeriodForm();
        });

        periodTypeRow.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-p-type]');
          if (!btn) return;
          periodActionType = btn.dataset.pType === 'end' ? 'end' : 'start';
          periodTypeRow.querySelectorAll('.cal-period-type-btn').forEach((b) => {
            b.classList.toggle('active', b === btn);
          });
          refreshPeriodForm();
        });

        periodDateInput.addEventListener('change', refreshPeriodForm);

        body.querySelector('#calPeriodOpenMgrBtn').addEventListener('click', () => {
          openPeriodManagerSheet(container);
        });

        periodRemoveBtn.addEventListener('click', () => {
          const dStr = periodDateInput.value.trim();
          const pData = loadPeriodData();
          if (periodActionType === 'start') {
            pData.records = pData.records.filter((r) => r.start !== dStr);
            savePeriodData(pData);
            app.showToast(`已取消 ${formatShortMD(dStr)} 的生理期紀錄`);
          } else {
            const target = pData.records.find((r) => r.end && r.end === dStr);
            if (target) {
              target.end = '';
              savePeriodData(pData);
              app.showToast('已取消結束日標記');
            }
          }
          phone.closeSheet();
          renderCalendarApp(container);
        });

        periodSaveBtn.addEventListener('click', () => {
          const dStr = periodDateInput.value.trim();
          if (!parseStrictYMD(dStr) || dStr > todayStr) {
            app.showToast('請選擇今天或之前的日期');
            return;
          }
          const pData = loadPeriodData();
          if (periodActionType === 'start') {
            if (!pData.records.some((r) => r.start === dStr)) {
              pData.records.push({ start: dStr, end: '' });
              savePeriodData(pData);
              app.showToast(`已標記 ${formatShortMD(dStr)} 生理期開始`);
            } else {
              app.showToast(`${formatShortMD(dStr)} 已經標記過生理期開始了`);
            }
          } else {
            const matched = findMatchingStartForEnd(dStr, pData.records);
            if (!matched) {
              app.showToast('這天前 14 天內還沒有開始紀錄，請先標記生理期開始');
              return;
            }
            const target = pData.records.find((r) => r.start === matched.record.start);
            if (target) {
              target.end = dStr;
              savePeriodData(pData);
              app.showToast(`已標記 ${formatShortMD(dStr)} 生理期結束`);
            }
          }

          selectedDate = dStr;
          const nextYM = dStr.slice(0, 7);
          if (allowedMonths.some((m) => m.ym === nextYM)) {
            currentMonthYM = nextYM;
          }
          phone.closeSheet();
          renderCalendarApp(container);
        });

        refreshPeriodForm();
      }

      const titleInput = body.querySelector('#calInputTitle');
      const catPicker = body.querySelector('#calCategoryPicker');
      const dateInput = body.querySelector('#calInputDate');
      const dateLabel = body.querySelector('#calDateLabel');
      const previewEl = body.querySelector('#calRepeatPreview');

      const updateRepeatPreview = () => {
        if (!previewEl) return;
        const anchor = dateInput.value || selectedDate;
        const wks = selectedWeekdays.length ? selectedWeekdays : [getWeekdayOfDate(anchor)];
        const { startStr, endStr } = getRepeatRange(anchor, repeatScope, minDate, maxDate);
        const dates = generateWeeklyDates(startStr, endStr, wks);
        const scopeText = repeatScope === 'week' ? '當週內' : '當月底前（不跨月）';
        previewEl.textContent = `範圍：${formatShortMD(startStr)} ～ ${formatShortMD(endStr)}（${scopeText}），預計排入 ${dates.length} 天。`;
      };

      catPicker.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-cat-id]');
        if (!btn) return;
        const nextCat = categories.find((c) => c.id === btn.dataset.catId);
        if (!nextCat) return;

        const prevName = pickedCategoryName;
        pickedCategoryId = nextCat.id;
        pickedCategoryName = nextCat.name;
        pickedColor = nextCat.color;

        catPicker.querySelectorAll('.cal-cat-chip').forEach((b) => {
          const isAct = b === btn;
          b.classList.toggle('active', isAct);
          b.style.background = isAct ? hexToRgba(nextCat.color, 0.24) : '';
          b.style.borderColor = isAct ? nextCat.color : '';
        });

        titleInput.placeholder = `例如：${nextCat.name}、或自訂細節`;
        const curVal = titleInput.value.trim();
        if (!curVal || curVal === prevName) {
          titleInput.value = nextCat.name;
        }
      });

      body.querySelector('#calOpenCatMgrBtn').addEventListener('click', () => {
        openCategoryManagerSheet(container, () => {
          openEventEditorSheet(container, existingEvent);
        });
      });

      const allDayCheck = body.querySelector('#calAllDayCheck');
      const timeWrap = body.querySelector('#calTimeInputsWrap');
      allDayCheck.addEventListener('change', () => {
        isAllDay = allDayCheck.checked;
        timeWrap.style.display = isAllDay ? 'none' : 'grid';
      });

      const weeklyCheck = body.querySelector('#calWeeklyCheck');
      const weeklyWrap = body.querySelector('#calWeeklyPickerWrap');
      const scopePicker = body.querySelector('#calScopePicker');
      const wkPicker = body.querySelector('#calWkPicker');

      if (weeklyCheck && weeklyWrap) {
        weeklyCheck.addEventListener('change', () => {
          isWeekly = weeklyCheck.checked;
          weeklyWrap.style.display = isWeekly ? 'block' : 'none';
          if (dateLabel) {
            dateLabel.textContent = isWeekly ? '基準／起始日期' : '日期';
          }
          if (isWeekly && selectedWeekdays.length === 0) {
            const wk = getWeekdayOfDate(dateInput.value || selectedDate);
            selectedWeekdays = [wk];
            wkPicker?.querySelectorAll('.cal-wk-btn').forEach((b) => {
              b.classList.toggle('active', Number(b.dataset.wk) === wk);
            });
          }
          updateRepeatPreview();
        });
      }

      if (scopePicker) {
        scopePicker.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-scope]');
          if (!btn) return;
          repeatScope = btn.dataset.scope === 'week' ? 'week' : 'month';
          scopePicker.querySelectorAll('.cal-scope-btn').forEach((b) => {
            b.classList.toggle('active', b === btn);
          });
          updateRepeatPreview();
        });
      }

      if (wkPicker) {
        wkPicker.addEventListener('click', (e) => {
          const btn = e.target.closest('[data-wk]');
          if (!btn) return;
          const wk = Number(btn.dataset.wk);
          if (selectedWeekdays.includes(wk)) {
            if (selectedWeekdays.length > 1) {
              selectedWeekdays = selectedWeekdays.filter((x) => x !== wk);
              btn.classList.remove('active');
            }
          } else {
            selectedWeekdays.push(wk);
            selectedWeekdays.sort((a, b) => a - b);
            btn.classList.add('active');
          }
          updateRepeatPreview();
        });
      }

      dateInput.addEventListener('change', updateRepeatPreview);
      updateRepeatPreview();

      const applySeriesCheck = body.querySelector('#calApplySeriesCheck');
      if (applySeriesCheck) {
        applySeriesCheck.addEventListener('change', () => {
          applyToSeries = applySeriesCheck.checked;
        });
      }

      body.querySelector('#calSaveBtn').addEventListener('click', () => {
        const title = titleInput.value.trim() || pickedCategoryName;
        const date = dateInput.value || selectedDate;
        const startTime = isAllDay ? '' : (body.querySelector('#calInputStart').value || '');
        const endTime = isAllDay ? '' : (body.querySelector('#calInputEnd').value || '');
        const note = body.querySelector('#calInputNote').value.trim();

        if (!title) {
          app.showToast('請輸入行程標題');
          titleInput.focus();
          return;
        }

        let all = getAllEvents();
        let toastMsg = isEdit ? '行程已更新' : '已貼上行事曆，晏聿也會知道';

        if (isEdit && isSeries && applyToSeries) {
          all.forEach((item) => {
            if (item.seriesId === existingEvent.seriesId) {
              item.categoryId = pickedCategoryId;
              item.categoryName = pickedCategoryName;
              item.color = pickedColor;
              item.title = title;
              item.time = startTime;
              item.endTime = endTime;
              item.note = note;
            }
          });
          toastMsg = '已同步更新這組重複行程';
        } else if (isEdit && !isWeekly) {
          const target = all.find((x) => x.id === existingEvent.id);
          if (target) {
            target.categoryId = pickedCategoryId;
            target.categoryName = pickedCategoryName;
            target.color = pickedColor;
            target.title = title;
            target.date = date;
            target.time = startTime;
            target.endTime = endTime;
            target.note = note;
          }
        } else if (isWeekly) {
          const wks = selectedWeekdays.length ? selectedWeekdays : [getWeekdayOfDate(date)];
          const { startStr, endStr } = getRepeatRange(date, repeatScope, minDate, maxDate);
          const dates = generateWeeklyDates(startStr, endStr, wks);
          const seriesId = phone.uid('series');
          const nowTs = Date.now();

          if (isEdit && existingEvent) {
            all = all.filter((x) => x.id !== existingEvent.id);
          }

          dates.forEach((dStr, idx) => {
            all.push({
              id: `${phone.uid('cal')}_${idx}`,
              seriesId,
              isWeekly: true,
              repeatScope,
              weekdays: wks.slice(),
              categoryId: pickedCategoryId,
              categoryName: pickedCategoryName,
              color: pickedColor,
              title,
              date: dStr,
              time: startTime,
              endTime,
              note,
              createdAt: nowTs + idx
            });
          });
          const scopeLabel = repeatScope === 'week' ? '當週排程' : '當月每週行程';
          toastMsg = `已建立${scopeLabel}（共排入 ${dates.length} 天）`;
        } else {
          all.push({
            id: phone.uid('cal'),
            categoryId: pickedCategoryId,
            categoryName: pickedCategoryName,
            color: pickedColor,
            title,
            date,
            time: startTime,
            endTime,
            note,
            createdAt: Date.now()
          });
        }

        saveAllEvents(all);
        selectedDate = date;
        const nextYM = date.slice(0, 7);
        if (allowedMonths.some((m) => m.ym === nextYM)) {
          currentMonthYM = nextYM;
        }

        phone.closeSheet();
        phone.updateWidget();
        app.emit('phone:calendar_change', {
          action: isEdit ? 'update' : 'add',
          date,
          events: all
        });
        app.showToast(toastMsg);
        renderCalendarApp(container);
      });

      const delOneBtn = body.querySelector('#calDeleteOneBtn');
      if (delOneBtn && existingEvent) {
        delOneBtn.addEventListener('click', () => {
          const next = getAllEvents().filter((x) => x.id !== existingEvent.id);
          saveAllEvents(next);
          phone.closeSheet();
          phone.updateWidget();
          app.emit('phone:calendar_change', {
            action: 'delete',
            id: existingEvent.id,
            events: next
          });
          app.showToast('已刪除這天的行程');
          renderCalendarApp(container);
        });
      }

      const delSeriesBtn = body.querySelector('#calDeleteSeriesBtn');
      if (delSeriesBtn && existingEvent?.seriesId) {
        delSeriesBtn.addEventListener('click', () => {
          const next = getAllEvents().filter((x) => x.seriesId !== existingEvent.seriesId);
          saveAllEvents(next);
          phone.closeSheet();
          phone.updateWidget();
          app.emit('phone:calendar_change', {
            action: 'delete_series',
            seriesId: existingEvent.seriesId,
            events: next
          });
          app.showToast('已刪除這組重複行程');
          renderCalendarApp(container);
        });
      }
    });
  }

  /* =========================
     5. 主畫面渲染
     ========================= */
  function renderCalendarApp(container) {
    activeContainer = container;
    const allowedMonths = phone.getAllowedMonths();
    const todayStr = phone.formatDateYMD(new Date());
    const todayYM = phone.formatMonthYM(new Date());

    if (!allowedMonths.some((m) => m.ym === currentMonthYM)) {
      currentMonthYM = todayYM;
    }
    if (!selectedDate.startsWith(currentMonthYM)) {
      selectedDate = todayStr.startsWith(currentMonthYM) ? todayStr : `${currentMonthYM}-01`;
    }

    const [yStr, mStr] = currentMonthYM.split('-');
    const year = Number(yStr);
    const monthIdx = Number(mStr) - 1;
    const firstWeekday = new Date(year, monthIdx, 1).getDay();
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();

    const allEvents = getAllEvents();
    const eventsByDate = {};
    for (const ev of allEvents) {
      if (!ev.date) continue;
      if (!eventsByDate[ev.date]) eventsByDate[ev.date] = [];
      eventsByDate[ev.date].push(ev);
    }

    const periodData = loadPeriodData();
    const periodSummary = getPeriodSummary(todayStr);
    const periodMap = buildPeriodDateMap(periodData, periodSummary);

    let gridHtml = '';
    for (let i = 0; i < firstWeekday; i++) {
      gridHtml += '<div></div>';
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${currentMonthYM}-${phone.pad2(d)}`;
      const weekday = (firstWeekday + d - 1) % 7;
      const dayEvts = sortEventsForDay(eventsByDate[dateStr] || []);
      const firstEv = dayEvts[0] || null;
      const pMark = periodMap[dateStr] || null;

      const cls = [
        'cal-cell',
        weekday === 0 ? 'sun' : (weekday === 6 ? 'sat' : ''),
        dateStr === todayStr ? 'today' : '',
        dateStr === selectedDate ? 'selected' : '',
        pMark ? (pMark.type === 'actual' ? 'period-actual' : 'period-predicted') : ''
      ].filter(Boolean).join(' ');

      const tintStyle = firstEv
        ? `background:${hexToRgba(firstEv.color || '#f08ca8', dateStr === selectedDate ? 0.22 : 0.11)};`
        : (dateStr === selectedDate && !pMark ? 'background:rgba(255, 255, 255, 0.11);' : '');

      const periodCornerHtml = pMark
        ? `<span class="cal-period-mark ${pMark.type}" title="${pMark.type === 'actual' ? '生理期' : '預計生理期'}"></span>`
        : '';

      const miniTagHtml = firstEv
        ? `<span class="cal-mini-tag" style="background:${hexToRgba(firstEv.color || '#f08ca8', 0.26)}; color:${firstEv.color || '#f08ca8'};">${phone.escapeHtml((firstEv.title || firstEv.categoryName || '').slice(0, 3))}</span>`
        : '';

      const extraDotsHtml = dayEvts.length > 1
        ? `<span class="cal-dots">${dayEvts.slice(1, 4).map((ev) => `<span class="cal-dot" style="background:${ev.color || '#f08ca8'};"></span>`).join('')}</span>`
        : '<span class="cal-dots"></span>';

      gridHtml += `
        <button class="${cls}" type="button" data-cal-date="${dateStr}" style="${tintStyle}">
          ${periodCornerHtml}
          <span class="cal-cell-num">${d}</span>
          ${miniTagHtml}
          ${extraDotsHtml}
        </button>
      `;
    }

    const selectedDayEvents = sortEventsForDay(eventsByDate[selectedDate] || []);
    const selectedPeriodMark = periodMap[selectedDate] || null;
    const selectedPeriodAction = getPeriodActionForDate(selectedDate, periodData, todayStr);

    let periodDayPillHtml = '';
    if (selectedPeriodMark?.type === 'actual') {
      const endSuffix = selectedPeriodMark.isExplicitEnd ? ' · 已標記結束' : '';
      periodDayPillHtml = `
        <div class="cal-period-day-pill">
          <span>生理期第 ${selectedPeriodMark.dayNum} 天${endSuffix}</span>
          <span style="font-size:11px; opacity:0.75;">實心粉點標記</span>
        </div>
      `;
    } else if (selectedPeriodMark?.type === 'predicted') {
      periodDayPillHtml = `
        <div class="cal-period-day-pill predicted">
          <span>預計生理期第 ${selectedPeriodMark.dayNum} 天</span>
          <span style="font-size:11px; opacity:0.75;">僅供參考 · 實際來時再標記</span>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="ph-nav">
        <button class="ph-nav-btn" type="button" id="calBackHome">‹ 主畫面</button>
        <div class="ph-nav-title">行事曆</div>
        <div class="ph-nav-right">
          <button class="ph-nav-btn" type="button" id="calNavCats" style="font-size:13px;">分類</button>
          <button class="ph-nav-btn" type="button" id="calJumpToday" style="font-size:13px;">今天</button>
          <button class="ph-nav-btn" type="button" id="calNavAdd" style="font-size:19px; line-height:1;">＋</button>
        </div>
      </div>

      <div class="ph-content">
        <div class="ph-month-tabs" id="calMonthTabs">
          ${allowedMonths.map((m) => `
            <button class="ph-month-tab ${m.ym === currentMonthYM ? 'active' : ''}" type="button" data-ym="${m.ym}">
              ${m.shortLabel}
            </button>
          `).join('')}
        </div>

        <button class="cal-period-bar" type="button" id="calPeriodBarBtn">
          <span class="cal-period-bar-left">
            <span class="cal-period-bar-dot"></span>
            <span class="cal-period-bar-text">生理期 · ${phone.escapeHtml(periodSummary.text)}</span>
          </span>
          <span class="cal-period-bar-right">週期設定 ›</span>
        </button>

        <div class="ph-card">
          <div class="cal-header-row">
            <div class="cal-month-badge">
              <span class="cal-month-zh">${year}年${monthIdx + 1}月</span>
              <span class="cal-month-en">${MONTH_EN_SHORT[monthIdx] || ''}</span>
            </div>
            <div class="ph-muted" style="font-size:11px;">點日期貼上行程</div>
          </div>

          <div class="cal-weekdays">
            <span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span>
          </div>
          <div class="cal-grid" id="calGrid">${gridHtml}</div>
        </div>

        <div class="ph-card">
          <div class="cal-header-row">
            <div class="ph-card-title" style="margin:0;">${phone.escapeHtml(formatDayHeading(selectedDate))}</div>
            <div class="cal-day-actions">
              ${selectedPeriodAction ? `
                <button
                  class="cal-period-day-btn ${selectedPeriodAction.isCancel ? 'cancel' : ''}"
                  type="button"
                  id="calPeriodDayBtn"
                >${phone.escapeHtml(selectedPeriodAction.label)}</button>
              ` : ''}
              <button class="ph-btn sm soft" type="button" id="calQuickAddBtn">＋ 新增便條</button>
            </div>
          </div>

          ${periodDayPillHtml}

          ${selectedDayEvents.length === 0
            ? '<div class="cal-empty-note">這天目前空空的，可以好好休息 ✨</div>'
            : `<div class="cal-event-list" id="calDayEventList">
                ${selectedDayEvents.map((ev) => {
                  const color = ev.color || '#f08ca8';
                  const timeStr = formatEventTimeLabel(ev);
                  const repeatLabel = getRepeatBadgeText(ev);
                  const stickerName = ev.categoryName || '行程';
                  return `
                    <div
                      class="cal-event-item"
                      data-edit-ev="${ev.id}"
                      style="background:${hexToRgba(color, 0.1)}; border-color:${hexToRgba(color, 0.28)};"
                    >
                      <span class="cal-event-bar" style="background:${color};"></span>
                      <div class="cal-event-main">
                        <div class="cal-event-title-row">
                          <span class="cal-event-title">${phone.escapeHtml(ev.title)}</span>
                          ${repeatLabel ? `<span class="cal-repeat-badge">${repeatLabel}</span>` : ''}
                        </div>
                        <div class="cal-event-meta-row">
                          <span class="cal-time-pill">${phone.escapeHtml(timeStr)}</span>
                        </div>
                        ${ev.note ? `<div class="cal-event-note">${phone.escapeHtml(ev.note)}</div>` : ''}
                      </div>
                      <span class="cal-event-sticker" style="background:${hexToRgba(color, 0.2)}; color:${color};">
                        <span class="cal-sticker-ball" style="background:${color};"></span>
                        ${phone.escapeHtml(stickerName)}
                      </span>
                    </div>
                  `;
                }).join('')}
              </div>`}
        </div>
      </div>
    `;

    container.querySelector('#calBackHome').addEventListener('click', () => phone.leaveApp());
    container.querySelector('#calNavCats').addEventListener('click', () => openCategoryManagerSheet(container, null));
    container.querySelector('#calPeriodBarBtn').addEventListener('click', () => openPeriodManagerSheet(container));

    container.querySelector('#calJumpToday').addEventListener('click', () => {
      currentMonthYM = todayYM;
      selectedDate = todayStr;
      renderCalendarApp(container);
    });

    container.querySelector('#calNavAdd').addEventListener('click', () => openEventEditorSheet(container, null));
    container.querySelector('#calQuickAddBtn').addEventListener('click', () => openEventEditorSheet(container, null));

    const periodDayBtn = container.querySelector('#calPeriodDayBtn');
    if (periodDayBtn && selectedPeriodAction) {
      periodDayBtn.addEventListener('click', () => {
        applyPeriodActionForDate(selectedDate, selectedPeriodAction);
        renderCalendarApp(container);
      });
    }

    container.querySelector('#calMonthTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ym]');
      if (!btn) return;
      currentMonthYM = btn.dataset.ym;
      renderCalendarApp(container);
    });

    container.querySelector('#calGrid').addEventListener('click', (e) => {
      const cell = e.target.closest('[data-cal-date]');
      if (!cell) return;
      selectedDate = cell.dataset.calDate;
      renderCalendarApp(container);
    });

    container.querySelectorAll('[data-edit-ev]').forEach((row) => {
      row.addEventListener('click', () => {
        const ev = getAllEvents().find((x) => x.id === row.dataset.editEv);
        if (ev) openEventEditorSheet(container, ev);
      });
    });
  }

  /* =========================
     6. 開放給 yanyu.js 與 index.html 讀取的接口
     ========================= */
  function toDateObj(val) {
    if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val;
    if (typeof val === 'number' || typeof val === 'string') {
      const d = new Date(val);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    return null;
  }

  function formatHM(d) {
    return `${phone.pad2(d.getHours())}:${phone.pad2(d.getMinutes())}`;
  }

  function getEventsForDate(dateStr) {
    const target = dateStr || phone.formatDateYMD(new Date());
    return sortEventsForDay(getAllEvents().filter((ev) => ev.date === target));
  }

  function getUpcomingEvents(days = 7) {
    const all = getAllEvents();
    const now = new Date();
    const startStr = phone.formatDateYMD(now);
    const endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + Math.max(0, days));
    const endStr = phone.formatDateYMD(endDate);

    return all
      .filter((ev) => ev.date && ev.date >= startStr && ev.date <= endStr)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.time || '').localeCompare(String(b.time || '')));
  }

  /**
   * 偵測在 [sleepStart, wakeTime] 睡覺區間內，錯過了哪些有明確時間的行程
   * 回傳陣列，每筆包含事件本體 + missedMinutes（醒來時已過了幾分鐘）
   */
  function getMissedEventsWhileSleeping(sleepStart, wakeTime = Date.now()) {
    const start = toDateObj(sleepStart);
    const end = toDateObj(wakeTime);
    if (!start || !end || end <= start) return [];

    const startYMD = phone.formatDateYMD(start);
    const endYMD = phone.formatDateYMD(end);
    const all = getAllEvents();
    const missed = [];

    for (const ev of all) {
      if (!ev.date || !ev.time) continue;
      if (ev.date < startYMD || ev.date > endYMD) continue;

      const [hh, mm] = String(ev.time).split(':').map(Number);
      if (Number.isNaN(hh) || Number.isNaN(mm)) continue;

      const dParts = ev.date.split('-').map(Number);
      if (dParts.length !== 3) continue;

      const evStart = new Date(dParts[0], dParts[1] - 1, dParts[2], hh, mm, 0);
      if (evStart >= start && evStart <= end) {
        let isEnded = false;
        if (ev.endTime) {
          const [eh, em] = String(ev.endTime).split(':').map(Number);
          if (!Number.isNaN(eh) && !Number.isNaN(em)) {
            const evEnd = new Date(dParts[0], dParts[1] - 1, dParts[2], eh, em, 0);
            isEnded = end >= evEnd;
          }
        }
        missed.push({
          ...ev,
          missedMinutes: Math.max(0, Math.round((end.getTime() - evStart.getTime()) / 60000)),
          isEnded
        });
      }
    }

    return missed.sort((a, b) =>
      String(a.date).localeCompare(String(b.date)) || String(a.time).localeCompare(String(b.time))
    );
  }

  /**
   * 直接生成給 yanyu.js 塞進系統提示詞的「睡過頭察覺句」
   * 若沒錯過行程則回傳空字串 ""
   */
  function formatMissedEventsHint(sleepStart, wakeTime = Date.now()) {
    const missed = getMissedEventsWhileSleeping(sleepStart, wakeTime);
    if (!missed.length) return '';

    const start = toDateObj(sleepStart);
    const end = toDateObj(wakeTime);
    const itemsText = missed.map((ev) => {
      const hrs = Math.floor(ev.missedMinutes / 60);
      const mins = ev.missedMinutes % 60;
      const delayStr = hrs > 0
        ? (mins > 0 ? `已過了 ${hrs} 小時 ${mins} 分鐘` : `已過了約 ${hrs} 小時`)
        : `已過了 ${mins} 分鐘`;
      return `${ev.time}「${ev.title}」（${delayStr}${ev.note ? `，備註：${ev.note}` : ''}）`;
    }).join('、');

    return `【行事曆時間差察覺】霽初從 ${formatHM(start)} 睡到 ${formatHM(end)} 才醒，這段期間錯過了原本排定的行程：${itemsText}。她明顯睡過頭了，對話時請自然地察覺這件事（可以帶一點真實的無奈、輕微調侃或關心，不要當作沒發生或只給空泛安慰）。`;
  }

  phone.getEventsForDate = getEventsForDate;
  phone.getUpcomingEvents = getUpcomingEvents;
  phone.getMissedEventsWhileSleeping = getMissedEventsWhileSleeping;
  phone.formatMissedEventsHint = formatMissedEventsHint;
  phone.getPeriodSummary = getPeriodSummary;
  phone.getPeriodData = loadPeriodData;
  phone.quickTogglePeriod = quickTogglePeriod;

  phone.registerApp('calendar', {
    render(container) {
      renderCalendarApp(container);
    },
    onClose() {
      activeContainer = null;
    }
  });
})();
