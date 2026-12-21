(() => {
  const app = window.CabinApp;
  const phone = window.CabinPhone;
  if (!app || !phone) {
    console.warn('phone_calendar.js 需要先載入 index.html 與 phone.js');
    return;
  }

  /* =========================
     1. 注入行事曆專屬樣式（樣式三：迷你便條貼風）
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
      gap: 8px;
      margin-bottom: 10px;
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
     4. 新增／編輯行程底部面板（支援「只排當週／只排當月」）
     ========================= */
  function openEventEditorSheet(container, existingEvent = null) {
    const isEdit = Boolean(existingEvent);
    const isSeries = Boolean(existingEvent?.seriesId);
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

    phone.openSheet(isEdit ? '編輯行程' : '新增行程', (body) => {
      body.innerHTML = `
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
      `;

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

    let gridHtml = '';
    for (let i = 0; i < firstWeekday; i++) {
      gridHtml += '<div></div>';
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${currentMonthYM}-${phone.pad2(d)}`;
      const weekday = (firstWeekday + d - 1) % 7;
      const dayEvts = sortEventsForDay(eventsByDate[dateStr] || []);
      const firstEv = dayEvts[0] || null;

      const cls = [
        'cal-cell',
        weekday === 0 ? 'sun' : (weekday === 6 ? 'sat' : ''),
        dateStr === todayStr ? 'today' : '',
        dateStr === selectedDate ? 'selected' : ''
      ].filter(Boolean).join(' ');

      const tintStyle = firstEv
        ? `background:${hexToRgba(firstEv.color || '#f08ca8', dateStr === selectedDate ? 0.22 : 0.11)};`
        : (dateStr === selectedDate ? 'background:rgba(255, 255, 255, 0.11);' : '');

      const miniTagHtml = firstEv
        ? `<span class="cal-mini-tag" style="background:${hexToRgba(firstEv.color || '#f08ca8', 0.26)}; color:${firstEv.color || '#f08ca8'};">${phone.escapeHtml((firstEv.title || firstEv.categoryName || '').slice(0, 3))}</span>`
        : '';

      const extraDotsHtml = dayEvts.length > 1
        ? `<span class="cal-dots">${dayEvts.slice(1, 4).map((ev) => `<span class="cal-dot" style="background:${ev.color || '#f08ca8'};"></span>`).join('')}</span>`
        : '<span class="cal-dots"></span>';

      gridHtml += `
        <button class="${cls}" type="button" data-cal-date="${dateStr}" style="${tintStyle}">
          <span class="cal-cell-num">${d}</span>
          ${miniTagHtml}
          ${extraDotsHtml}
        </button>
      `;
    }

    const selectedDayEvents = sortEventsForDay(eventsByDate[selectedDate] || []);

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
            <button class="ph-btn sm soft" type="button" id="calQuickAddBtn">＋ 新增便條</button>
          </div>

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

    container.querySelector('#calJumpToday').addEventListener('click', () => {
      currentMonthYM = todayYM;
      selectedDate = todayStr;
      renderCalendarApp(container);
    });

    container.querySelector('#calNavAdd').addEventListener('click', () => openEventEditorSheet(container, null));
    container.querySelector('#calQuickAddBtn').addEventListener('click', () => openEventEditorSheet(container, null));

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
     6. 開放給 yanyu.js 讀取的行程與「睡過頭偵測」接口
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

  phone.registerApp('calendar', {
    render(container) {
      renderCalendarApp(container);
    }
  });
})();
