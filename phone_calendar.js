(() => {
  const app = window.CabinApp;
  const phone = window.CabinPhone;
  if (!app || !phone) {
    console.warn('phone_calendar.js 需要先載入 index.html 與 phone.js');
    return;
  }

  /* =========================
     1. 注入行事曆專屬樣式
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
      margin-bottom: 10px;
    }

    .cal-weekdays {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      text-align: center;
      font-size: 11px;
      color: rgba(255, 255, 255, 0.48);
      margin-bottom: 6px;
    }

    .cal-weekdays span:first-child {
      color: rgba(255, 158, 158, 0.72);
    }

    .cal-weekdays span:last-child {
      color: rgba(154, 206, 255, 0.72);
    }

    .cal-grid {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 4px;
    }

    .cal-cell {
      aspect-ratio: 1 / 1.08;
      border-radius: 11px;
      border: 1px solid transparent;
      background: transparent;
      color: #f6f4f0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      cursor: pointer;
      font-size: 13px;
      font-family: inherit;
      font-variant-numeric: tabular-nums;
      padding: 2px;
      transition: background 0.16s ease, border-color 0.16s ease;
    }

    .cal-cell:active {
      transform: scale(0.94);
    }

    .cal-cell.sun { color: #ffb3b3; }
    .cal-cell.sat { color: #a8d4ff; }

    .cal-cell.today {
      border-color: var(--ph-accent);
      color: var(--ph-accent);
      font-weight: 700;
    }

    .cal-cell.selected {
      background: var(--ph-accent-strong);
      border-color: var(--ph-accent);
      color: #16141a;
      font-weight: 700;
    }

    .cal-dots {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 2.5px;
      min-height: 6px;
    }

    .cal-dot {
      width: 5px;
      height: 5px;
      border-radius: 50%;
    }

    .cal-cell.selected .cal-dot {
      box-shadow: 0 0 0 1px rgba(22, 20, 26, 0.45);
    }

    /* 單日行程列表（仿 iPhone 彩色側條） */
    .cal-event-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .cal-event-item {
      display: flex;
      align-items: stretch;
      gap: 10px;
      padding: 10px 12px;
      border-radius: 13px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.08);
      cursor: pointer;
      transition: background 0.16s ease;
    }

    .cal-event-item:active {
      background: rgba(255, 255, 255, 0.1);
    }

    .cal-event-bar {
      width: 4px;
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
      font-size: 14px;
      font-weight: 500;
      color: #f7f4f0;
      word-break: break-word;
    }

    .cal-repeat-badge {
      font-size: 10px;
      padding: 1px 6px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.1);
      color: var(--ph-accent);
      border: 1px solid rgba(255, 255, 255, 0.14);
      white-space: nowrap;
    }

    .cal-event-meta {
      font-size: 12px;
      color: rgba(255, 255, 255, 0.58);
      margin-top: 2px;
      font-variant-numeric: tabular-nums;
    }

    .cal-event-note {
      font-size: 12px;
      color: rgba(255, 255, 255, 0.48);
      margin-top: 4px;
      line-height: 1.5;
      word-break: break-word;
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
      padding: 6px 11px;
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
      background: rgba(255, 255, 255, 0.18);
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
      padding: 9px 12px;
      border-radius: 12px;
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
      color: rgba(255, 255, 255, 0.66);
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
    }

    .cal-switch-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 10px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.04);
      margin-bottom: 10px;
      font-size: 13px;
    }

    /* 每週星期選擇列 */
    .cal-wk-picker {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 6px;
      margin-bottom: 10px;
    }

    .cal-wk-btn {
      height: 34px;
      border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.04);
      color: rgba(255, 255, 255, 0.72);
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

  let currentMonthYM = phone.formatMonthYM(new Date());
  let selectedDate = phone.formatDateYMD(new Date());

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

  /* =========================
     3. 分類管理面板（先選顏色＋打標題，之後直接點選）
     ========================= */
  function openCategoryManagerSheet(container, onDone = null) {
    let pickedHex = COLOR_OPTIONS[0].hex;

    const renderBody = (body) => {
      const cats = getCategories();

      body.innerHTML = `
        <div class="ph-card">
          <div class="cal-form-label">新增分類（把某件事綁定成固定顏色）</div>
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
              <div class="cal-cat-manage-item">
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
     4. 新增／編輯行程底部面板（選分類自動套色＋每週固定）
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

    // 找出目前對應的分類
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
    let selectedWeekdays = Array.isArray(existingEvent?.weekdays) && existingEvent.weekdays.length
      ? existingEvent.weekdays.slice()
      : [getWeekdayOfDate(initialDate)];
    let applyToSeries = isSeries;

    phone.openSheet(isEdit ? '編輯行程' : '新增行程', (body) => {
      body.innerHTML = `
        <div class="ph-card">
          <div class="cal-label-row">
            <span class="cal-form-label" style="margin:0;">1. 選擇分類（自動套用顏色）</span>
            <button class="ph-btn sm soft" type="button" id="calOpenCatMgrBtn" style="padding:3px 9px; font-size:11px;">⚙ 管理分類</button>
          </div>
          <div class="cal-cat-grid" id="calCategoryPicker">
            ${categories.map((c) => `
              <button
                class="cal-cat-chip ${c.id === pickedCategoryId ? 'active' : ''}"
                type="button"
                data-cat-id="${c.id}"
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
            <label class="cal-form-label" for="calInputDate">${isWeekly ? '起始日期' : '日期'}</label>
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
              <span>同步修改這組每週固定行程</span>
              <input type="checkbox" id="calApplySeriesCheck" ${applyToSeries ? 'checked' : ''} />
            </label>
          ` : `
            <label class="cal-switch-row" style="cursor:pointer;">
              <span>設為每週固定行程</span>
              <input type="checkbox" id="calWeeklyCheck" ${isWeekly ? 'checked' : ''} />
            </label>

            <div id="calWeeklyPickerWrap" style="display:${isWeekly ? 'block' : 'none'}; margin-bottom:12px;">
              <div class="cal-wk-picker" id="calWkPicker">
                ${WEEKDAY_LABELS.map((lb, idx) => `
                  <button
                    class="cal-wk-btn ${selectedWeekdays.includes(idx) ? 'active' : ''}"
                    type="button"
                    data-wk="${idx}"
                  >${lb}</button>
                `).join('')}
              </div>
              <div class="ph-muted" style="font-size:11px;">
                會從起始日期開始，自動排進目前可檢視月份的每週固定時段，晏聿也會照這份課表／班表提醒你。
              </div>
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
            ${isEdit ? '儲存修改' : '加入行事曆'}
          </button>
        </div>
      `;

      const titleInput = body.querySelector('#calInputTitle');
      const catPicker = body.querySelector('#calCategoryPicker');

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
          b.classList.toggle('active', b === btn);
        });

        titleInput.placeholder = `例如：${nextCat.name}、或自訂細節`;
        // 若標題還是空的或等於上一個分類名，順手幫她切換成新分類名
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

      const dateInput = body.querySelector('#calInputDate');
      const weeklyCheck = body.querySelector('#calWeeklyCheck');
      const weeklyWrap = body.querySelector('#calWeeklyPickerWrap');
      const wkPicker = body.querySelector('#calWkPicker');

      if (weeklyCheck && weeklyWrap) {
        weeklyCheck.addEventListener('change', () => {
          isWeekly = weeklyCheck.checked;
          weeklyWrap.style.display = isWeekly ? 'block' : 'none';
          if (isWeekly && selectedWeekdays.length === 0) {
            const wk = getWeekdayOfDate(dateInput.value || selectedDate);
            selectedWeekdays = [wk];
            wkPicker?.querySelectorAll('.cal-wk-btn').forEach((b) => {
              b.classList.toggle('active', Number(b.dataset.wk) === wk);
            });
          }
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
        });
      }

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
        let toastMsg = isEdit ? '行程已更新' : '已加入行事曆，晏聿也會知道';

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
          toastMsg = '已同步更新整組每週固定行程';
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
          const dates = generateWeeklyDates(date, maxDate, wks);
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
          toastMsg = `已建立每週固定行程（共排入 ${dates.length} 天）`;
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
          app.showToast('已刪除整組每週固定行程');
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

      const cls = [
        'cal-cell',
        weekday === 0 ? 'sun' : (weekday === 6 ? 'sat' : ''),
        dateStr === todayStr ? 'today' : '',
        dateStr === selectedDate ? 'selected' : ''
      ].filter(Boolean).join(' ');

      const dotsHtml = dayEvts
        .slice(0, 4)
        .map((ev) => `<span class="cal-dot" style="background:${ev.color || '#f08ca8'};"></span>`)
        .join('');

      gridHtml += `
        <button class="${cls}" type="button" data-cal-date="${dateStr}">
          <span>${d}</span>
          <span class="cal-dots">${dotsHtml}</span>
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
            <div class="ph-card-title" style="margin:0; font-size:13px;">${year}年${monthIdx + 1}月</div>
            <div class="ph-muted" style="font-size:11px;">點日期查看或新增</div>
          </div>

          <div class="cal-weekdays">
            <span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span>
          </div>
          <div class="cal-grid" id="calGrid">${gridHtml}</div>
        </div>

        <div class="ph-card">
          <div class="cal-header-row">
            <div class="ph-card-title" style="margin:0;">${phone.escapeHtml(formatDayHeading(selectedDate))}</div>
            <button class="ph-btn sm soft" type="button" id="calQuickAddBtn">＋ 新增行程</button>
          </div>

          ${selectedDayEvents.length === 0
            ? '<div class="ph-muted">這天目前沒有排定行程。</div>'
            : `<div class="cal-event-list" id="calDayEventList">
                ${selectedDayEvents.map((ev) => {
                  const timeStr = formatEventTimeLabel(ev);
                  const catSuffix = (ev.categoryName && ev.categoryName !== ev.title) ? ` · ${ev.categoryName}` : '';
                  return `
                    <div class="cal-event-item" data-edit-ev="${ev.id}">
                      <span class="cal-event-bar" style="background:${ev.color || '#f08ca8'};"></span>
                      <div class="cal-event-main">
                        <div class="cal-event-title-row">
                          <span class="cal-event-title">${phone.escapeHtml(ev.title)}</span>
                          ${ev.isWeekly || ev.seriesId ? '<span class="cal-repeat-badge">每週固定</span>' : ''}
                        </div>
                        <div class="cal-event-meta">${phone.escapeHtml(timeStr + catSuffix)}</div>
                        ${ev.note ? `<div class="cal-event-note">${phone.escapeHtml(ev.note)}</div>` : ''}
                      </div>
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
     6. 開放給 yanyu.js 讀取的行程摘要接口
     ========================= */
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

  phone.getUpcomingEvents = getUpcomingEvents;

  phone.registerApp('calendar', {
    render(container) {
      renderCalendarApp(container);
    }
  });
})();
