(() => {
  const app = window.CabinApp;
  if (!app) {
    console.warn('status.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 安全與時間工具函式
     ========================= */
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = String(str ?? '');
    return div.innerHTML;
  }

  function formatIdleText(lastTs) {
    if (!lastTs) return '剛剛';
    const diffMin = Math.max(0, Math.floor((Date.now() - lastTs) / 60000));
    if (diffMin < 1) return '剛剛';
    if (diffMin < 60) return `${diffMin} 分鐘前`;
    const hrs = Math.floor(diffMin / 60);
    const remMin = diffMin % 60;
    return remMin > 0 ? `${hrs} 小時 ${remMin} 分鐘前` : `${hrs} 小時前`;
  }

  function formatHM(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  /* =========================
     2. 注入動態頁與中控台專屬 CSS
     ========================= */
  const oldStyle = document.getElementById('status-module-styles');
  if (oldStyle) oldStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'status-module-styles';
  styleEl.textContent = `
    .st-hero-card {
      padding: 15px;
      border-radius: 16px;
      background: linear-gradient(145deg, rgba(44, 32, 24, 0.72), rgba(22, 16, 12, 0.84));
      border: 1px solid rgba(250, 226, 196, 0.16);
      margin-bottom: 16px;
    }

    .st-hero-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      margin-bottom: 8px;
      flex-wrap: wrap;
    }

    .st-hero-name {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 15px;
      font-weight: 500;
      color: #faf1e6;
    }

    .st-channel-badge {
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 11px;
      border: 1px solid rgba(229, 169, 103, 0.45);
      background: rgba(229, 169, 103, 0.16);
      color: #ffe6c4;
    }

    .st-channel-badge.phone {
      border-color: rgba(154, 206, 255, 0.42);
      background: rgba(132, 194, 255, 0.14);
      color: #c7e5ff;
    }

    .st-activity-text {
      font-size: 13.5px;
      line-height: 1.72;
      color: #f3e8dc;
      margin-bottom: 10px;
    }

    .st-meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-bottom: 10px;
    }

    .st-meta-box {
      padding: 9px 11px;
      border-radius: 12px;
      background: rgba(12, 9, 7, 0.48);
      border: 1px solid rgba(250, 226, 196, 0.1);
      font-size: 12px;
    }

    .st-meta-label {
      font-size: 10px;
      color: var(--warm-muted, #c6b5a2);
      letter-spacing: 0.06em;
      margin-bottom: 3px;
    }

    .st-thought-box {
      padding: 10px 12px;
      border-radius: 12px;
      background: rgba(14, 10, 8, 0.56);
      border-left: 3px solid #e5a967;
      font-size: 12.5px;
      line-height: 1.65;
      color: #ebdacc;
      margin-bottom: 12px;
    }

    .st-option-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 10px 11px;
      border-radius: 12px;
      background: rgba(15, 11, 8, 0.48);
      border: 1px solid rgba(250, 226, 196, 0.1);
      margin-bottom: 8px;
    }

    .st-option-row:last-child {
      margin-bottom: 0;
    }

    .st-option-info {
      flex: 1;
      min-width: 0;
    }

    .st-option-title {
      font-size: 13px;
      color: #f6ece0;
    }

    .st-option-sub {
      font-size: 11px;
      color: var(--warm-muted, #c6b5a2);
      margin-top: 2px;
      line-height: 1.5;
    }

    .st-btn-pair {
      display: inline-flex;
      gap: 5px;
      flex-shrink: 0;
    }

    .st-mini-btn {
      padding: 5px 10px;
      font-size: 11.5px;
      border-radius: 9px;
      white-space: nowrap;
    }

    .st-section-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 10px;
    }

    .st-section-head .section-title {
      margin: 0;
    }

    .st-hour-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
      margin-top: 8px;
    }

    .st-timeline {
      display: flex;
      flex-direction: column;
      gap: 7px;
      max-height: 240px;
      overflow-y: auto;
      padding-right: 2px;
    }

    .st-tl-item {
      display: flex;
      align-items: flex-start;
      gap: 9px;
      padding: 8px 10px;
      border-radius: 11px;
      background: rgba(15, 11, 8, 0.48);
      border: 1px solid rgba(250, 226, 196, 0.09);
      font-size: 12px;
      line-height: 1.55;
    }

    .st-tl-time {
      font-variant-numeric: tabular-nums;
      color: var(--accent, #e5a967);
      flex-shrink: 0;
      font-size: 11px;
      margin-top: 1px;
    }

    .st-tl-tag {
      padding: 1px 7px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.08);
      color: #e6d6c3;
      font-size: 10px;
      flex-shrink: 0;
      margin-top: 1px;
    }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     3. 主畫面渲染（即時同步狀態）
     ========================= */
  let currentMount = null;
  let busyTrigger = false;
  let busyHair = false;

  function renderOptionRow({ key, title, sub, active, onLabel = '開啟', offLabel = '關閉', invert = false }) {
    const firstActive = invert ? !active : Boolean(active);
    const secondActive = !firstActive;
    const firstVal = invert ? 'false' : 'true';
    const secondVal = invert ? 'true' : 'false';
    return `
      <div class="st-option-row">
        <div class="st-option-info">
          <div class="st-option-title">${escapeHtml(title)}</div>
          <div class="st-option-sub">${escapeHtml(sub)}</div>
        </div>
        <div class="st-btn-pair">
          <button class="btn st-mini-btn ${firstActive ? 'primary' : ''}" type="button" data-toggle-key="${key}" data-toggle-val="${firstVal}">${escapeHtml(onLabel)}</button>
          <button class="btn st-mini-btn ${secondActive ? 'primary' : ''}" type="button" data-toggle-key="${key}" data-toggle-val="${secondVal}">${escapeHtml(offLabel)}</button>
        </div>
      </div>
    `;
  }

  function renderStatusPanel(mount) {
    if (!mount) return;
    const brain = window.CabinYanyu;
    const presence = app.getPresence ? app.getPresence() : { yanyu: { mode: 'home', location: '小木屋', activity: '' }, jichu: { mode: 'home' } };
    const y = presence.yanyu || { mode: 'home', location: '小木屋', activity: '' };
    const st = brain?.getState ? brain.getState() : null;
    const cfg = st?.settings || {
      proactiveEnabled: true,
      thinkIntervalMin: 180,
      calendarReminders: true,
      chatLengthMode: 'long',
      autoSchedule: true,
      quietHoursEnabled: true,
      offlineMode: false
    };

    const modeLabelMap = { home: '在家', away: '外出中', together: '正和你一起約會', sleeping: '睡覺中' };
    const inPerson = st ? st.inPersonAvailable : (y.mode === 'home' && presence.jichu?.mode === 'home');
    const isOnDate = y.mode === 'together';
    const currentMin = Number(cfg.thinkIntervalMin) || 180;
    const presetMins = [60, 180, 300];
    const fmtInterval = (m) => (m % 60 === 0 ? `${m / 60} 小時` : `${Math.round((m / 60) * 10) / 10} 小時`);
    const thoughtLog = Array.isArray(st?.thoughtLog) ? st.thoughtLog : [];
    const timeline = Array.isArray(st?.timeline) ? st.timeline : [];
    const returnHint = y.mode === 'away' && st?.plannedReturnAt && st.plannedReturnAt > Date.now()
      ? `（預計 ${formatHM(st.plannedReturnAt)} 左右回小木屋）`
      : '';
    const sleepHint = y.mode === 'sleeping' && st?.sleepInUntil && st.sleepInUntil > Date.now()
      ? `（昨晚睡得晚，補眠到約 ${formatHM(st.sleepInUntil)}）`
      : '';
    const stayUpHint = y.mode === 'home' && st?.stayUpUntil && st.stayUpUntil > Date.now() && presence.jichu?.mode !== 'sleeping'
      ? '（今晚陪妳晚睡中）'
      : '';
    const fallbackHair = brain?.HAIRSTYLES?.[0] || '隨手束起的黑色中長髮';

    mount.innerHTML = `
      <!-- 1. 晏聿即時動態卡片 -->
      <div class="st-hero-card">
        <div class="st-hero-top">
          <div class="st-hero-name">
            <span class="status-light ${y.mode || 'home'}"></span>
            <span>晏聿 · ${modeLabelMap[y.mode] || '在家'}</span>
          </div>
          <span class="st-channel-badge ${inPerson ? '' : 'phone'}">
            ${inPerson ? '優先方式：當面說話' : '優先方式：手機訊息'}
          </span>
        </div>

        <div class="st-activity-text">${escapeHtml(y.activity || '安靜地待在小木屋裡。')}${escapeHtml(returnHint || sleepHint || stayUpHint)}</div>

        <div class="st-meta-grid">
          <div class="st-meta-box">
            <div class="st-meta-label">目前位置</div>
            <div>${escapeHtml(y.location || '小木屋')}</div>
          </div>
          <div class="st-meta-box">
            <div class="st-meta-label">此刻心情</div>
            <div>${escapeHtml(st?.mood || '溫柔沉穩')}</div>
          </div>
          <div class="st-meta-box" style="grid-column: span 2; display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div>
              <div class="st-meta-label">今天的髮型</div>
              <div>${escapeHtml(st?.hairstyle || fallbackHair)}</div>
            </div>
            ${brain ? `<button class="btn st-mini-btn" type="button" id="stChangeHairBtn" ${busyHair ? 'disabled' : ''}>${busyHair ? '換綁中...' : '換綁法'}</button>` : ''}
          </div>
          ${st?.readingBook?.title ? `
            <div class="st-meta-box" style="grid-column: span 2;">
              <div class="st-meta-label">最近在讀</div>
              <div>《${escapeHtml(st.readingBook.title)}》</div>
            </div>
          ` : ''}
        </div>

        <div class="st-thought-box">
          <div class="st-meta-label" style="margin-bottom:3px;">心裡正在想</div>
          <div>「${escapeHtml(st?.thought || '隨時都在留意你這邊的動靜。')}」</div>
        </div>

        <div class="row-actions" style="justify-content:space-between;">
          <div class="row-actions" style="gap:6px;">
            ${!isOnDate && brain ? `
              <button class="btn st-mini-btn ${y.mode === 'home' ? 'primary' : ''}" type="button" id="stSetHomeBtn">待在家裡</button>
              <button class="btn st-mini-btn ${y.mode === 'away' ? 'primary' : ''}" type="button" id="stSetAwayBtn">外出辦事</button>
              <button class="btn st-mini-btn ${y.mode === 'sleeping' ? 'primary' : ''}" type="button" id="stSetSleepBtn">睡覺中</button>
            ` : `<span class="hint-text" style="margin:0;">約會中無法分開切換狀態</span>`}
          </div>
          <span class="hint-text" style="margin:0; font-size:11px;">上次互動：${formatIdleText(st?.lastUserInteractionAt)}</span>
        </div>
      </div>

      ${!brain ? `
        <div class="placeholder-box">尚未載入 <code>yanyu.js</code>，上傳後這裡會自動啟用完整大腦控制功能。</div>
      ` : `
      <!-- 2. 最近的想法與手動戳一下 -->
      <div class="section-block">
        <div class="st-section-head">
          <h3 class="section-title">晏聿最近的想法（${thoughtLog.length}）</h3>
          <button class="btn primary st-mini-btn" type="button" id="stTriggerSmartBtn" ${busyTrigger ? 'disabled' : ''}>
            ${busyTrigger ? '正在想...' : '讓他現在想一想'}
          </button>
        </div>
        ${thoughtLog.length === 0
          ? '<div class="hint-text" style="margin:0;">暫時還沒有新的念頭紀錄。</div>'
          : `<div class="st-timeline">
              ${thoughtLog.map((item) => `
                <div class="st-tl-item">
                  <span class="st-tl-time">${escapeHtml(item.hm || '')}</span>
                  <span class="st-tl-tag">${escapeHtml(item.label || '日常')}</span>
                  <span style="flex:1; color:#eee2d4;">${escapeHtml(item.text || '')}</span>
                </div>
              `).join('')}
            </div>`}
      </div>

      <!-- 3. 今日動態時間軸 -->
      <div class="section-block">
        <h3 class="section-title">晏聿今天的動態紀錄（${timeline.length}）</h3>
        ${timeline.length === 0
          ? '<div class="hint-text" style="margin:0;">今天剛開始，還沒留下動態紀錄。</div>'
          : `<div class="st-timeline">
              ${timeline.map((item) => `
                <div class="st-tl-item">
                  <span class="st-tl-time">${escapeHtml(item.hm || '')}</span>
                  <span class="st-tl-tag">${escapeHtml(item.tag || '日常')}</span>
                  <span style="flex:1; color:#eee2d4;">${escapeHtml(item.text || '')}</span>
                </div>
              `).join('')}
            </div>`}
      </div>

      <!-- 4. 互動與作息設定（按鈕式開關） -->
      <div class="section-block">
        <h3 class="section-title">互動與作息設定</h3>

        ${renderOptionRow({
          key: 'offlineMode',
          title: '連線模式',
          sub: cfg.offlineMode ? '目前為離線模式：不呼叫 API，改用內建句庫回話，日常作息照常' : '目前為線上模式：即時呼叫 API 互動與回應',
          active: cfg.offlineMode,
          onLabel: '線上',
          offLabel: '離線',
          invert: true
        })}

        ${renderOptionRow({
          key: 'proactiveEnabled',
          title: '允許主動聯絡',
          sub: '回家招呼、行程問候、每 1～2 天留紙條，以及久沒互動時偶爾找你說句話',
          active: cfg.proactiveEnabled
        })}

        ${renderOptionRow({
          key: 'calendarReminders',
          title: '留意手機行事曆',
          sub: '行程快開始、逾時還沒出門或剛結束時，會成為他知道的事並視情況關心你',
          active: cfg.calendarReminders
        })}

        ${renderOptionRow({
          key: 'autoSchedule',
          title: '自主作息（睡醒與外出）',
          sub: '每天自動安排起床與白天外出（21:30 前回家），夜深自己先睡時會留紙條或道別',
          active: cfg.autoSchedule
        })}

        ${renderOptionRow({
          key: 'quietHoursEnabled',
          title: '深夜免打擾（01:00 – 07:30）',
          sub: '半夜不主動發日常訊息；你剛回家、醒來補回未接與睡前留紙條不受限',
          active: cfg.quietHoursEnabled
        })}

        <div class="st-meta-box" style="margin-top:8px; padding:10px 11px;">
          <div class="st-option-title" style="font-size:12.5px;">偶爾主動找你的頻率（目前：約每 ${fmtInterval(currentMin)}）</div>
          <div class="st-option-sub">控制沒特別事件時他隨口找你聊一句的間隔；回家、行程結束與回紙條不受此限</div>
          <div class="st-hour-row">
            ${presetMins.map((m) => `
              <button class="btn st-mini-btn ${currentMin === m ? 'primary' : ''}" type="button" data-think-min="${m}">
                ${m / 60} 小時
              </button>
            `).join('')}
            <input class="input" id="stCustomMinInput" type="number" min="0.5" max="12" step="0.5" placeholder="自訂(小時)" value="${presetMins.includes(currentMin) ? '' : Math.round((currentMin / 60) * 10) / 10}" style="width:92px; padding:5px 8px; font-size:12px;" />
            <button class="btn st-mini-btn" type="button" id="stApplyCustomMin">套用</button>
          </div>
        </div>

        <div class="st-meta-box" style="margin-top:8px; padding:10px 11px;">
          <div class="st-option-title" style="font-size:12.5px; margin-bottom:7px;">當面聊天篇幅</div>
          <div class="row-actions" style="gap:7px;">
            <button class="btn st-mini-btn ${cfg.chatLengthMode === 'long' ? 'primary' : ''}" type="button" id="stLenLong" style="flex:1; padding:7px 10px;">
              細膩長文（800 字+）
            </button>
            <button class="btn st-mini-btn ${cfg.chatLengthMode === 'medium' ? 'primary' : ''}" type="button" id="stLenMedium" style="flex:1; padding:7px 10px;">
              日常中篇（350～550 字）
            </button>
          </div>
        </div>
      </div>
      `}
    `;

    if (!brain) return;

    // 髮型與手動狀態切換
    mount.querySelector('#stChangeHairBtn')?.addEventListener('click', async () => {
      if (busyHair) return;
      if (typeof brain.rerollHairstyleWithAI === 'function') {
        const prev = brain.getState?.()?.dayHairstyle || '';
        busyHair = true;
        renderStatusPanel(mount);
        try {
          const next = await brain.rerollHairstyleWithAI();
          app.showToast(next && next !== prev ? `今天改綁「${next}」` : '這次沒換成功，晚點再試試');
        } finally {
          busyHair = false;
          if (currentMount) renderStatusPanel(currentMount);
        }
      } else {
        const next = brain.changeHairstyle();
        app.showToast(`今天改綁「${next}」`);
      }
    });

    mount.querySelector('#stSetHomeBtn')?.addEventListener('click', () => {
      brain.setManualPresence('home');
      app.showToast('晏聿回到小木屋了');
    });

    mount.querySelector('#stSetAwayBtn')?.addEventListener('click', () => {
      brain.setManualPresence('away');
      app.showToast('晏聿出門辦事了（目前會改用手機訊息）');
    });

    mount.querySelector('#stSetSleepBtn')?.addEventListener('click', () => {
      brain.setManualPresence('sleeping');
      app.showToast('晏聿回房間睡覺了');
    });

    // 五組按鈕式開關綁定
    const toggleToasts = {
      offlineMode: (v) => (v ? '已切到離線模式（不呼叫 API）' : '已切回線上 API 模式'),
      proactiveEnabled: (v) => (v ? '已開啟主動聯絡' : '已暫停主動聯絡'),
      calendarReminders: (v) => (v ? '會留意你的行事曆' : '已關閉行事曆留意'),
      autoSchedule: (v) => (v ? '已開啟自主作息' : '已改為手動切換作息'),
      quietHoursEnabled: (v) => (v ? '已開啟深夜免打擾' : '已關閉深夜免打擾')
    };

    mount.querySelectorAll('[data-toggle-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.toggleKey;
        const val = btn.dataset.toggleVal === 'true';
        if (Boolean(cfg[key]) === val) return;
        brain.updateSettings({ [key]: val });
        if (toggleToasts[key]) app.showToast(toggleToasts[key](val));
      });
    });

    // 主動頻率
    mount.querySelectorAll('[data-think-min]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = Number(btn.dataset.thinkMin);
        brain.updateSettings({ thinkIntervalMin: m });
        app.showToast(`已設為約每 ${fmtInterval(m)} 偶爾找你一次`);
      });
    });

    const applyCustomMin = () => {
      const hours = Number(mount.querySelector('#stCustomMinInput').value);
      if (!hours || hours < 0.5 || hours > 12) {
        app.showToast('請輸入 0.5 到 12 之間的小時數');
        return;
      }
      const val = Math.round(hours * 60);
      brain.updateSettings({ thinkIntervalMin: val });
      app.showToast(`已設為約每 ${fmtInterval(val)} 偶爾找你一次`);
    };

    mount.querySelector('#stApplyCustomMin').addEventListener('click', applyCustomMin);
    mount.querySelector('#stCustomMinInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyCustomMin();
      }
    });

    // 篇幅切換
    mount.querySelector('#stLenLong').addEventListener('click', () => {
      brain.updateSettings({ chatLengthMode: 'long' });
      app.showToast('當面聊天已切為細膩長文（800 字+）');
    });

    mount.querySelector('#stLenMedium').addEventListener('click', () => {
      brain.updateSettings({ chatLengthMode: 'medium' });
      app.showToast('當面聊天已切為日常中篇（350～550 字）');
    });

    // 讓他現在想一想
    mount.querySelector('#stTriggerSmartBtn').addEventListener('click', async () => {
      if (busyTrigger) return;
      if (cfg.offlineMode) {
        app.showToast('目前在離線模式，切回線上才能讓他想事情');
        return;
      }
      busyTrigger = true;
      renderStatusPanel(mount);
      let acted = false;
      try {
        acted = await brain.triggerProactiveNow();
      } finally {
        busyTrigger = false;
        if (currentMount) renderStatusPanel(currentMount);
      }
      if (!acted) app.showToast('他想了想，現在沒打算做什麼（看看下方「最近的想法」）');
    });
  }

  /* =========================
     4. 註冊進 CabinApp（覆蓋預設狀態彈窗）
     ========================= */
  function refreshIfOpen() {
    if (currentMount) renderStatusPanel(currentMount);
  }

  app.on('yanyu:state_change', refreshIfOpen);
  app.on('yanyu:settings_change', refreshIfOpen);
  app.on('presence:change', refreshIfOpen);

  app.registerModule('status', {
    title: '晏聿的動態與大腦',
    open(mount) {
      currentMount = mount;
      renderStatusPanel(mount);
    },
    close() {
      currentMount = null;
    }
  });
})();
