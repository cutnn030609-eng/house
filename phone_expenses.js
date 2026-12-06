(() => {
  const app = window.CabinApp;
  const phone = window.CabinPhone;
  if (!app || !phone) {
    console.warn('phone_expenses.js 需要先載入 index.html 與 phone.js');
    return;
  }

  /* =========================
     1. 注入記帳專屬樣式
     ========================= */
  const oldStyle = document.getElementById('phone-expenses-styles');
  if (oldStyle) oldStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'phone-expenses-styles';
  styleEl.textContent = `
    .exp-summary-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 10px;
      margin-bottom: 12px;
    }

    .exp-remain-num {
      font-size: 28px;
      font-weight: 700;
      letter-spacing: 0.02em;
      font-variant-numeric: tabular-nums;
      line-height: 1.15;
    }

    .exp-remain-num.positive { color: #f6e7c8; }
    .exp-remain-num.negative { color: #ff9c96; }

    .exp-io-summary {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 4px;
      font-size: 12px;
      font-variant-numeric: tabular-nums;
    }

    .exp-pay-strip {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
      padding: 7px 10px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.04);
      font-size: 12px;
      margin-bottom: 12px;
      font-variant-numeric: tabular-nums;
    }

    .exp-badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.03em;
    }

    .exp-badge.cash {
      background: rgba(123, 224, 163, 0.18);
      border: 1px solid rgba(123, 224, 163, 0.35);
      color: #8ee5b0;
    }

    .exp-badge.card {
      background: rgba(132, 194, 255, 0.18);
      border: 1px solid rgba(132, 194, 255, 0.35);
      color: #9ad0ff;
    }

    .exp-badge.income {
      background: rgba(245, 206, 126, 0.2);
      border: 1px solid rgba(245, 206, 126, 0.42);
      color: #f7d894;
    }

    .exp-type-switch {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-bottom: 10px;
    }

    .exp-type-btn {
      padding: 8px 10px;
      border-radius: 11px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.05);
      color: rgba(255, 255, 255, 0.78);
      font-size: 13px;
      font-family: inherit;
      cursor: pointer;
      text-align: center;
    }

    .exp-type-btn.exp-active {
      background: var(--ph-soft);
      border-color: var(--ph-accent);
      color: #fff;
      font-weight: 600;
    }

    .exp-type-btn.inc-active {
      background: rgba(245, 206, 126, 0.22);
      border-color: #f0c674;
      color: #ffe8b3;
      font-weight: 600;
    }

    .exp-pay-btn.cash-active {
      background: rgba(123, 224, 163, 0.22);
      border-color: #7be0a3;
      color: #b7f5cf;
      font-weight: 600;
    }

    .exp-pay-btn.card-active {
      background: rgba(132, 194, 255, 0.22);
      border-color: #84c2ff;
      color: #c2e2ff;
      font-weight: 600;
    }

    .exp-cat-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px 14px;
      margin-bottom: 14px;
    }

    .exp-cat-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      font-variant-numeric: tabular-nums;
    }

    .exp-bar-track {
      height: 6px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.08);
      overflow: hidden;
      margin-top: 5px;
    }

    .exp-bar-fill {
      height: 100%;
      border-radius: 999px;
      background: var(--ph-accent);
      transition: width 0.3s ease;
    }

    .exp-yanyu-box {
      padding: 11px 12px;
      border-radius: 13px;
      background: var(--ph-soft);
      border: 1px solid rgba(255, 255, 255, 0.1);
    }

    .exp-yanyu-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 5px;
    }

    .exp-yanyu-label {
      font-size: 11px;
      color: var(--ph-accent);
      font-weight: 600;
      letter-spacing: 0.04em;
    }

    .exp-yanyu-text {
      font-size: 13px;
      line-height: 1.65;
      color: #f6f2ec;
      word-break: break-word;
    }

    .exp-day-group {
      margin-bottom: 12px;
    }

    .exp-day-group:last-child {
      margin-bottom: 0;
    }

    .exp-day-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 6px 8px;
      border-radius: 9px;
      background: rgba(255, 255, 255, 0.04);
      font-size: 12px;
      color: rgba(255, 255, 255, 0.72);
      margin-bottom: 4px;
      font-variant-numeric: tabular-nums;
    }

    .exp-item-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding: 9px 4px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }

    .exp-item-row:last-child {
      border-bottom: none;
    }

    .exp-item-left {
      display: flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
      flex: 1;
      flex-wrap: wrap;
    }

    .exp-item-cat {
      font-size: 13px;
      font-weight: 500;
      color: #f7f4f0;
    }

    .exp-item-note {
      font-size: 12px;
      color: rgba(255, 255, 255, 0.62);
      word-break: break-word;
    }

    .exp-item-right {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
      font-variant-numeric: tabular-nums;
    }

    .exp-amt {
      font-size: 14px;
      font-weight: 600;
    }

    .exp-amt.cash { color: #b7f5cf; }
    .exp-amt.card { color: #c2e2ff; }
    .exp-amt.income { color: #ffe3a3; }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     2. 資料讀寫與統計工具
     ========================= */
  const CATEGORIES = ['食費', '娛樂', '必須', '固定'];

  let currentMonthYM = phone.formatMonthYM(new Date());
  let entryType = 'expense'; // 'expense' | 'income'
  let selectedPayMethod = 'cash';
  let selectedCategory = CATEGORIES[0];
  let clearConfirmYM = '';

  function getAllRecords() {
    const list = phone.loadJSON(phone.KEYS.expenses, []);
    return Array.isArray(list) ? list : [];
  }

  function saveAllRecords(list) {
    phone.saveJSON(phone.KEYS.expenses, list);
  }

  function getYanyuNotesMap() {
    const obj = phone.loadJSON(phone.KEYS.expenseNotes, {});
    return obj && typeof obj === 'object' ? obj : {};
  }

  function saveYanyuNote(ym, text) {
    const map = getYanyuNotesMap();
    map[ym] = text;
    phone.saveJSON(phone.KEYS.expenseNotes, map);
  }

  function getMonthStats(ym) {
    const all = getAllRecords();
    const list = all
      .filter((item) => String(item.date || '').startsWith(ym))
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || (b.createdAt || 0) - (a.createdAt || 0));

    let totalExpense = 0;
    let totalIncome = 0;
    let cash = 0;
    let card = 0;
    const byCat = { 食費: 0, 娛樂: 0, 必須: 0, 固定: 0 };
    const byDate = {};

    for (const item of list) {
      const amt = Number(item.amount) || 0;
      const isIncome = item.type === 'income';
      const dKey = item.date || `${ym}-01`;
      if (!byDate[dKey]) byDate[dKey] = { date: dKey, expSubtotal: 0, incSubtotal: 0, items: [] };
      byDate[dKey].items.push(item);

      if (isIncome) {
        totalIncome += amt;
        byDate[dKey].incSubtotal += amt;
      } else {
        totalExpense += amt;
        byDate[dKey].expSubtotal += amt;
        if (item.method === 'card') card += amt;
        else cash += amt;

        if (byCat[item.category] !== undefined) {
          byCat[item.category] += amt;
        }
      }
    }

    const remaining = totalIncome - totalExpense;
    const days = Object.values(byDate).sort((a, b) => b.date.localeCompare(a.date));

    return {
      ym,
      list,
      days,
      total: totalExpense,
      totalExpense,
      totalIncome,
      remaining,
      cash,
      card,
      byCat
    };
  }

  function formatDateWithWeekday(dateStr) {
    const parts = String(dateStr || '').split('-').map(Number);
    if (parts.length !== 3) return dateStr;
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    const wk = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()] || '';
    return `${parts[1]}/${parts[2]}（${wk}）`;
  }

  /* =========================
     3. 晏聿看到月結後的回饋（連接 yanyu.js / API）
     ========================= */
  async function requestYanyuExpenseComment(ym) {
    const stats = getMonthStats(ym);

    if (window.CabinYanyu && typeof window.CabinYanyu.commentOnExpenses === 'function') {
      try {
        const res = await window.CabinYanyu.commentOnExpenses(stats);
        if (res) {
          const clean = String(res).trim();
          saveYanyuNote(ym, clean);
          return clean;
        }
      } catch (err) {
        console.warn('CabinYanyu.commentOnExpenses 呼叫失敗：', err);
      }
    }

    const cfg = app.getApiConfig ? app.getApiConfig() : {};
    if (cfg && cfg.apiKey) {
      try {
        const recent = stats.list
          .slice(0, 8)
          .map((x) => {
            if (x.type === 'income') {
              return `${x.date.slice(5)} 收入${x.note ? '(' + x.note + ')' : ''} +${x.amount}元`;
            }
            return `${x.date.slice(5)} ${x.method === 'card' ? '刷卡' : '現金'} ${x.category}${x.note ? '(' + x.note + ')' : ''} -${x.amount}元`;
          })
          .join('；');
        const promptSummary = `${ym} 總收入 ${stats.totalIncome} 元、總支出 ${stats.totalExpense} 元（現金 ${stats.cash} 元、刷卡 ${stats.card} 元），扣掉花費後剩餘 ${stats.remaining} 元。分類支出：食費 ${stats.byCat.食費}、娛樂 ${stats.byCat.娛樂}、必須 ${stats.byCat.必須}、固定 ${stats.byCat.固定}。明細節錄：${recent || '這個月目前還沒有紀錄'}。`;

        const reply = await app.callAI({
          systemPrompt: '你是晏聿，35歲，霽初的年上伴侶，溫柔細膩、理性高情商。現在你剛看完霽初這個月的收支月結。請用自然貼近、有體溫的口吻對她的收支與剩餘金額說一兩句話（可以關心吃飯、輕輕調侃娛樂花費，或在結餘不錯時誇她一下），禁止說教、不要像理財專員或客服、不要長篇大論。',
          messages: [{ role: 'user', content: `這是我這個月的收支月結：${promptSummary}` }],
          temperature: 0.85
        });
        if (reply) {
          const clean = reply.trim();
          saveYanyuNote(ym, clean);
          return clean;
        }
      } catch (err) {
        console.warn('記帳回饋 API 呼叫失敗，改用預設語句：', err);
      }
    }

    let fallback = '這個月帳本還是空白的，等有收入或花費再慢慢記上來就好。';
    if (stats.totalIncome > 0 || stats.totalExpense > 0) {
      if (stats.totalIncome > 0 && stats.remaining < 0) {
        fallback = `這個月花得比收入多出 $${Math.abs(stats.remaining).toLocaleString()} 了，先別自己偷偷焦慮，看看哪裡可以緩一緩，有需要我也在。`;
      } else if (stats.byCat.娛樂 > stats.byCat.食費 && stats.byCat.娛樂 >= 1500) {
        fallback = `這個月娛樂花費比吃飯還高了一些，買到讓自己開心的東西了嗎？不過三餐還是要好好吃，別隨便敷衍自己。`;
      } else if (stats.totalIncome > 0 && stats.remaining > 0) {
        fallback = `扣掉花費還剩 $${stats.remaining.toLocaleString()}，收支抓得很穩，有認真記帳很乖。`;
      } else {
        fallback = `${ym} 總共支出 $${stats.totalExpense.toLocaleString()}（現金 $${stats.cash.toLocaleString()}、刷卡 $${stats.card.toLocaleString()}），記得三餐也要好好吃。`;
      }
    }
    saveYanyuNote(ym, fallback);
    return fallback;
  }

  /* =========================
     4. 主畫面渲染
     ========================= */
  function renderExpensesApp(container) {
    const allowedMonths = phone.getAllowedMonths();
    if (!allowedMonths.some((m) => m.ym === currentMonthYM)) {
      currentMonthYM = phone.formatMonthYM(new Date());
    }

    const stats = getMonthStats(currentMonthYM);
    const notesMap = getYanyuNotesMap();
    const yanyuNote = notesMap[currentMonthYM] || '';

    const todayYM = phone.formatMonthYM(new Date());
    const defaultDate = currentMonthYM === todayYM
      ? phone.formatDateYMD(new Date())
      : `${currentMonthYM}-01`;

    const firstAllowed = allowedMonths[0];
    const lastAllowed = allowedMonths[allowedMonths.length - 1];
    const minDate = `${firstAllowed.ym}-01`;
    const lastMonthEndDay = new Date(lastAllowed.year, lastAllowed.month, 0).getDate();
    const maxDate = `${lastAllowed.ym}-${phone.pad2(lastMonthEndDay)}`;

    const isIncomeMode = entryType === 'income';
    const remainSign = stats.remaining < 0 ? '-' : '';
    const remainAbs = Math.abs(stats.remaining).toLocaleString();

    container.innerHTML = `
      <div class="ph-nav">
        <button class="ph-nav-btn" type="button" id="expBackHome">‹ 主畫面</button>
        <div class="ph-nav-title">記帳</div>
        <div style="width:52px;"></div>
      </div>

      <div class="ph-content">
        <!-- 前後兩個月切換列 -->
        <div class="ph-month-tabs" id="expMonthTabs">
          ${allowedMonths.map((m) => `
            <button class="ph-month-tab ${m.ym === currentMonthYM ? 'active' : ''}" type="button" data-ym="${m.ym}">
              ${m.shortLabel}
            </button>
          `).join('')}
        </div>

        <!-- 本月月結卡片 -->
        <div class="ph-card">
          <div class="exp-summary-top">
            <div>
              <div class="ph-card-title" style="margin-bottom:3px;">${currentMonthYM} 扣掉花費剩餘</div>
              <div class="exp-remain-num ${stats.remaining < 0 ? 'negative' : 'positive'}">${remainSign}$${remainAbs}</div>
            </div>
            <div class="exp-io-summary">
              <div><span class="exp-badge income">收入</span> $${stats.totalIncome.toLocaleString()}</div>
              <div><span class="ph-muted">總支出</span> $${stats.totalExpense.toLocaleString()}</div>
            </div>
          </div>

          <div class="exp-pay-strip">
            <div><span class="exp-badge cash">現金支出</span> $${stats.cash.toLocaleString()}</div>
            <div><span class="exp-badge card">刷卡支出</span> $${stats.card.toLocaleString()}</div>
          </div>

          <!-- 四大支出分類佔比 -->
          <div class="exp-cat-grid">
            ${CATEGORIES.map((cat) => {
              const val = stats.byCat[cat] || 0;
              const pct = stats.totalExpense > 0 ? Math.round((val / stats.totalExpense) * 100) : 0;
              return `
                <div>
                  <div class="exp-cat-row">
                    <span>${cat}</span>
                    <span>$${val.toLocaleString()} <span class="ph-muted" style="font-size:10px;">(${pct}%)</span></span>
                  </div>
                  <div class="exp-bar-track">
                    <div class="exp-bar-fill" style="width:${pct}%;"></div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <!-- 晏聿看月結想說的話 -->
          <div class="exp-yanyu-box">
            <div class="exp-yanyu-head">
              <span class="exp-yanyu-label">晏聿看了這個月收支後說</span>
              <button class="ph-btn sm" type="button" id="expRefreshYanyu">聽聽他說</button>
            </div>
            <div class="exp-yanyu-text" id="expYanyuText">
              ${phone.escapeHtml(yanyuNote || '點「聽聽他說」，讓晏聿看看這個月的收支結餘。')}
            </div>
          </div>
        </div>

        <!-- 快速記一筆（支援支出與收入切換） -->
        <div class="ph-card">
          <div class="ph-card-title">記一筆</div>

          <div class="exp-type-switch">
            <button class="exp-type-btn ${!isIncomeMode ? 'exp-active' : ''}" type="button" id="expModeExpense">支出</button>
            <button class="exp-type-btn ${isIncomeMode ? 'inc-active' : ''}" type="button" id="expModeIncome">收入</button>
          </div>

          <div class="ph-row" style="margin-bottom:9px;">
            ${!isIncomeMode ? `
              <button class="ph-btn sm exp-pay-btn ${selectedPayMethod === 'cash' ? 'cash-active' : ''}" type="button" id="expBtnCash">現金</button>
              <button class="ph-btn sm exp-pay-btn ${selectedPayMethod === 'card' ? 'card-active' : ''}" type="button" id="expBtnCard">刷卡</button>
            ` : ''}
            <input class="ph-input" id="expDateInput" type="date" value="${defaultDate}" min="${minDate}" max="${maxDate}" style="flex:1; padding:6px 10px; font-size:12px;" />
          </div>

          ${!isIncomeMode ? `
            <div class="ph-row" style="margin-bottom:9px;" id="expCatButtons">
              ${CATEGORIES.map((cat) => `
                <button class="ph-btn sm ${selectedCategory === cat ? 'soft' : ''}" type="button" data-cat="${cat}" style="flex:1;">
                  ${cat}
                </button>
              `).join('')}
            </div>
          ` : ''}

          <div class="ph-row" style="margin-bottom:9px;">
            <input class="ph-input" id="expAmountInput" type="number" inputmode="numeric" min="1" placeholder="金額" style="width:112px;" />
            <input class="ph-input" id="expNoteInput" type="text" placeholder="${isIncomeMode ? '收入來源（例如：薪水、打工、零用錢）' : '寫個備註（例如：午餐、耳環）'}" style="flex:1;" />
          </div>

          <button class="ph-btn primary" type="button" id="expAddBtn" style="width:100%;">
            ${isIncomeMode ? '記下這筆收入' : '存進帳本'}
          </button>
        </div>

        <!-- 本月每日明細 -->
        <div class="ph-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <div class="ph-card-title" style="margin:0;">本月明細（${stats.list.length} 筆）</div>
            ${stats.list.length > 0 ? `
              <button class="ph-btn sm danger" type="button" id="expClearMonthBtn">
                ${clearConfirmYM === currentMonthYM ? '再點一次確認清空' : '清空本月'}
              </button>
            ` : ''}
          </div>

          ${stats.days.length === 0
            ? '<div class="ph-muted">這個月目前還沒有收支紀錄。</div>'
            : stats.days.map((day) => {
              const subParts = [];
              if (day.incSubtotal > 0) subParts.push(`收入 +$${day.incSubtotal.toLocaleString()}`);
              if (day.expSubtotal > 0) subParts.push(`支出 -$${day.expSubtotal.toLocaleString()}`);
              return `
                <div class="exp-day-group">
                  <div class="exp-day-head">
                    <span>${phone.escapeHtml(formatDateWithWeekday(day.date))}</span>
                    <span>${subParts.join(' ｜ ')}</span>
                  </div>
                  ${day.items.map((item) => {
                    if (item.type === 'income') {
                      return `
                        <div class="exp-item-row">
                          <div class="exp-item-left">
                            <span class="exp-badge income">收入</span>
                            <span class="exp-item-cat">${phone.escapeHtml(item.note || '收入')}</span>
                          </div>
                          <div class="exp-item-right">
                            <span class="exp-amt income">+$${Number(item.amount).toLocaleString()}</span>
                            <button class="ph-btn sm danger" type="button" data-del-id="${item.id}" style="padding:3px 7px;">刪</button>
                          </div>
                        </div>
                      `;
                    }
                    const isCard = item.method === 'card';
                    return `
                      <div class="exp-item-row">
                        <div class="exp-item-left">
                          <span class="exp-badge ${isCard ? 'card' : 'cash'}">${isCard ? '刷卡' : '現金'}</span>
                          <span class="exp-item-cat">${phone.escapeHtml(item.category)}</span>
                          ${item.note ? `<span class="exp-item-note">· ${phone.escapeHtml(item.note)}</span>` : ''}
                        </div>
                        <div class="exp-item-right">
                          <span class="exp-amt ${isCard ? 'card' : 'cash'}">-$${Number(item.amount).toLocaleString()}</span>
                          <button class="ph-btn sm danger" type="button" data-del-id="${item.id}" style="padding:3px 7px;">刪</button>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              `;
            }).join('')}
        </div>
      </div>
    `;

    // 返回手機桌面
    container.querySelector('#expBackHome').addEventListener('click', () => {
      clearConfirmYM = '';
      phone.leaveApp();
    });

    // 切換前後兩個月
    container.querySelector('#expMonthTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ym]');
      if (!btn) return;
      currentMonthYM = btn.dataset.ym;
      clearConfirmYM = '';
      renderExpensesApp(container);
    });

    // 切換支出／收入模式
    container.querySelector('#expModeExpense').addEventListener('click', () => {
      if (entryType === 'expense') return;
      entryType = 'expense';
      renderExpensesApp(container);
    });
    container.querySelector('#expModeIncome').addEventListener('click', () => {
      if (entryType === 'income') return;
      entryType = 'income';
      renderExpensesApp(container);
    });

    // 切換現金／刷卡（僅支出模式有）
    const btnCash = container.querySelector('#expBtnCash');
    const btnCard = container.querySelector('#expBtnCard');
    if (btnCash && btnCard) {
      btnCash.addEventListener('click', () => {
        selectedPayMethod = 'cash';
        btnCash.classList.add('cash-active');
        btnCard.classList.remove('card-active');
      });
      btnCard.addEventListener('click', () => {
        selectedPayMethod = 'card';
        btnCard.classList.add('card-active');
        btnCash.classList.remove('cash-active');
      });
    }

    // 切換四大支出分類
    const catWrap = container.querySelector('#expCatButtons');
    if (catWrap) {
      catWrap.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-cat]');
        if (!btn) return;
        selectedCategory = btn.dataset.cat;
        catWrap.querySelectorAll('[data-cat]').forEach((b) => {
          b.classList.toggle('soft', b === btn);
        });
      });
    }

    // 新增收支紀錄
    const submitRecord = () => {
      const amtInput = container.querySelector('#expAmountInput');
      const noteInput = container.querySelector('#expNoteInput');
      const dateInput = container.querySelector('#expDateInput');

      const amount = Math.round(Number(amtInput.value));
      const date = dateInput.value || defaultDate;
      const note = noteInput.value.trim();

      if (!amount || amount <= 0) {
        app.showToast('請輸入大於 0 的金額');
        amtInput.focus();
        return;
      }

      const entry = entryType === 'income'
        ? {
            id: phone.uid('inc'),
            type: 'income',
            amount,
            note: note || '收入',
            date,
            createdAt: Date.now()
          }
        : {
            id: phone.uid('exp'),
            type: 'expense',
            method: selectedPayMethod,
            category: selectedCategory,
            amount,
            note,
            date,
            createdAt: Date.now()
          };

      const all = getAllRecords();
      all.push(entry);
      saveAllRecords(all);

      const entryYM = date.slice(0, 7);
      if (allowedMonths.some((m) => m.ym === entryYM)) {
        currentMonthYM = entryYM;
      }

      clearConfirmYM = '';
      app.emit('phone:expense_change', {
        action: 'add',
        entry,
        stats: getMonthStats(currentMonthYM)
      });
      app.showToast(entryType === 'income' ? '已記下這筆收入' : '已記下這筆花銷');
      renderExpensesApp(container);
    };

    container.querySelector('#expAddBtn').addEventListener('click', submitRecord);
    container.querySelector('#expNoteInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitRecord();
      }
    });

    // 聽聽晏聿對月結的回饋
    container.querySelector('#expRefreshYanyu').addEventListener('click', async () => {
      const textEl = container.querySelector('#expYanyuText');
      if (textEl) textEl.textContent = '晏聿正在看這個月的收支...';
      const reply = await requestYanyuExpenseComment(currentMonthYM);
      if (textEl) textEl.textContent = reply;
    });

    // 單筆刪除
    container.querySelectorAll('[data-del-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.delId;
        const next = getAllRecords().filter((item) => item.id !== id);
        saveAllRecords(next);
        clearConfirmYM = '';
        app.emit('phone:expense_change', {
          action: 'delete',
          id,
          stats: getMonthStats(currentMonthYM)
        });
        app.showToast('已刪除這筆紀錄');
        renderExpensesApp(container);
      });
    });

    // 兩段確認清空本月
    const clearBtn = container.querySelector('#expClearMonthBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (clearConfirmYM !== currentMonthYM) {
          clearConfirmYM = currentMonthYM;
          clearBtn.textContent = '再點一次確認清空';
          return;
        }
        const next = getAllRecords().filter((item) => !String(item.date || '').startsWith(currentMonthYM));
        saveAllRecords(next);
        clearConfirmYM = '';
        app.emit('phone:expense_change', {
          action: 'clear_month',
          ym: currentMonthYM,
          stats: getMonthStats(currentMonthYM)
        });
        app.showToast(`已清空 ${currentMonthYM} 的所有紀錄`);
        renderExpensesApp(container);
      });
    }
  }

  /* =========================
     5. 註冊進手機外殼＋開放月結統計給 yanyu.js
     ========================= */
  phone.getExpenseStats = (ym) => getMonthStats(ym || phone.formatMonthYM(new Date()));

  phone.registerApp('expenses', {
    render(container) {
      clearConfirmYM = '';
      renderExpensesApp(container);
    },
    onClose() {
      clearConfirmYM = '';
    }
  });
})();
