(() => {
  const app = window.CabinApp;
  if (!app) {
    console.warn('status.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 安全工具函式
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
      padding: 8px 10px;
      border-radius: 11px;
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
      border-radius: 11px;
      background: rgba(14, 10, 8, 0.56);
      border-left: 3px solid #e5a967;
      font-size: 12.5px;
      line-height: 1.65;
      color: #ebdacc;
      margin-bottom: 12px;
    }

    .st-switch-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 9px 11px;
      border-radius: 11px;
      background: rgba(15, 11, 8, 0.48);
      border: 1px solid rgba(250, 226, 196, 0.1);
      margin-bottom: 8px;
      cursor: pointer;
    }

    .st-switch-title {
      font-size: 13px;
      color: #f6ece0;
    }

    .st-switch-sub {
      font-size: 11px;
      color: var(--warm-muted, #c6b5a2);
      margin-top: 2px;
    }

    .st-hour-row {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
      align-items: center;
      margin-top: 8px;
    }

    .st-timeline {
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-height: 220px;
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
      padding: 1px 6px;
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

  function renderStatusPanel(mount) {
    if (!mount) return;
    const brain = window.CabinYanyu;
    const presence = app.getPresence ? app.getPresence() : { yanyu: { mode: 'home', location: '小木屋', activity: '' }, jichu: { mode: 'home' } };
    const y = presence.yanyu || { mode: 'home', location: '小木屋', activity: '' };
    const st = brain?.getState ? brain.getState() : null;
    const cfg = st?.settings || {
      proactiveEnabled: true,
      idleThresholdHours: 3,
      calendarReminders: true,
      contextualCues: true,
      chatLengthMode: 'long',
      autoSchedule: true,
      quietHoursEnabled: true,
      offlineMode: false
    };

    const modeLabelMap = { home: '在家', away: '外出中', together: '正和你一起約會', sleeping: '睡覺中' };
    const inPerson = st ? st.inPersonAvailable : (y.mode === 'home' && presence.jichu?.mode === 'home');
    const isOnDate = y.mode === 'together';
    const currentHours = Number(cfg.idleThresholdHours) || 3;
    const presetHours = [3, 5, 8];
    const timeline = Array.isArray(st?.timeline) ? st.timeline : [];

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

        <div class="st-activity-text">${escapeHtml(y.activity || '安靜地待在小木屋裡。')}</div>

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
              <div>${escapeHtml(st?.hairstyle || '側馬尾鬆鬆披在左肩上')}</div>
            </div>
            ${brain ? '<button class="btn" type="button" id="stChangeHairBtn" style="padding:5px 10px; font-size:11px; flex-shrink:0;">換綁法</button>' : ''}
          </div>
        </div>

        <div class="st-thought-box">
          <div class="st-meta-label" style="margin-bottom:3px;">心裡正在想</div>
          <div>「${escapeHtml(st?.thought || '隨時都在留意你這邊的動靜。')}」</div>
        </div>

        <div class="row-actions" style="justify-content:space-between;">
          <div class="row-actions">
            ${!isOnDate && brain ? `
              <button class="btn ${y.mode === 'home' ? 'primary' : ''}" type="button" id="stSetHomeBtn" style="padding:6px 11px; font-size:12px;">待在家裡</button>
              <button class="btn ${y.mode === 'away' ? 'primary' : ''}" type="button" id="stSetAwayBtn" style="padding:6px 11px; font-size:12px;">外出辦事</button>
            ` : `<span class="hint-text" style="margin:0;">約會中無法分開切換在家狀態</span>`}
          </div>
          <span class="hint-text" style="margin:0; font-size:11px;">上次互動：${formatIdleText(st?.lastUserInteractionAt)}</span>
        </div>
      </div>

      ${!brain ? `
        <div class="placeholder-box">尚未載入 <code>yanyu.js</code>，上傳後這裡會自動啟用完整大腦控制功能。</div>
      ` : `
      <!-- 2. 自主互動與大腦中控設定 -->
      <div class="section-block">
        <h3 class="section-title">自主思考與主動聯絡</h3>

        <label class="st-switch-row">
          <div>
            <div class="st-switch-title">離線思考模式（不呼叫 API）</div>
            <div class="st-switch-sub">開啟後完全走本機情境規則與句庫，不耗額度也不怕塞車；隨時可切回線上</div>
          </div>
          <input type="checkbox" id="stToggleOffline" ${cfg.offlineMode ? 'checked' : ''} />
        </label>

        <label class="st-switch-row">
          <div>
            <div class="st-switch-title">允許晏聿主動聯絡我</div>
            <div class="st-switch-sub">依照日程、回家、晚餐、水母或久未互動自己決定開口或留紙條</div>
          </div>
          <input type="checkbox" id="stToggleProactive" ${cfg.proactiveEnabled ? 'checked' : ''} />
        </label>

        <label class="st-switch-row">
          <div>
            <div class="st-switch-title">關注手機行事曆日程</div>
            <div class="st-switch-sub">行程開始前（上班／上課前）與結束時間到了主動傳訊或開口</div>
          </div>
          <input type="checkbox" id="stToggleCalendar" ${cfg.calendarReminders ? 'checked' : ''} />
        </label>

        <label class="st-switch-row">
          <div>
            <div class="st-switch-title">生活契機感應</div>
            <div class="st-switch-sub">回家時在家迎你、晚餐時間或房間水母餓了自然提醒</div>
          </div>
          <input type="checkbox" id="stToggleContextual" ${cfg.contextualCues ? 'checked' : ''} />
        </label>

        <div class="st-meta-box" style="margin-bottom:8px; padding:10px 11px;">
          <div class="st-switch-title" style="font-size:12.5px;">久未互動時主動惦記（目前：每 ${currentHours} 小時）</div>
          <div class="st-switch-sub">出門一直沒找他、或在家安靜很久沒聊天超過這段時間，他才會主動聯絡</div>
          <div class="st-hour-row">
            ${presetHours.map((h) => `
              <button class="chip-btn ${currentHours === h ? 'active' : ''}" type="button" data-idle-hr="${h}" style="padding:6px 12px; font-size:12px;">
                ${h} 小時
              </button>
            `).join('')}
            <input class="input" id="stCustomHrInput" type="number" min="0.5" max="24" step="0.5" placeholder="自訂" value="${presetHours.includes(currentHours) ? '' : currentHours}" style="width:74px; padding:6px 8px; font-size:12px;" />
            <button class="btn" type="button" id="stApplyCustomHr" style="padding:6px 10px; font-size:12px;">套用</button>
          </div>
        </div>

        <label class="st-switch-row">
          <div>
            <div class="st-switch-title">自動每日生活作息</div>
            <div class="st-switch-sub">依時間自然切換在家／短暫外出並更換書桌上的日常物品</div>
          </div>
          <input type="checkbox" id="stToggleSchedule" ${cfg.autoSchedule ? 'checked' : ''} />
        </label>

        <label class="st-switch-row" style="margin-bottom:0;">
          <div>
            <div class="st-switch-title">深夜免打擾（01:00 – 07:30）</div>
            <div class="st-switch-sub">半夜不自動主動跳出訊息，等你醒著再聊</div>
          </div>
          <input type="checkbox" id="stToggleQuiet" ${cfg.quietHoursEnabled ? 'checked' : ''} />
        </label>
      </div>

      <!-- 3. 當面聊天篇幅與立即測試 -->
      <div class="section-block">
        <h3 class="section-title">當面聊天篇幅與手動觸發</h3>

        <div class="row-actions" style="margin-bottom:12px;">
          <button class="chip-btn ${cfg.chatLengthMode === 'long' ? 'active' : ''}" type="button" id="stLenLong" style="flex:1;">
            細膩長文（800 字+）
          </button>
          <button class="chip-btn ${cfg.chatLengthMode === 'medium' ? 'active' : ''}" type="button" id="stLenMedium" style="flex:1;">
            日常中篇（350～550 字）
          </button>
        </div>

        <div class="row-actions">
          <button class="btn primary" type="button" id="stTriggerSmartBtn" style="flex:1;" ${busyTrigger ? 'disabled' : ''}>
            ${busyTrigger ? '晏聿正在想...' : '讓他現在主動聯絡我'}
          </button>
          <button class="btn" type="button" id="stTriggerDeskBtn" ${busyTrigger ? 'disabled' : ''}>
            留張書桌紙條
          </button>
        </div>
        <p class="hint-text">按「讓他現在主動聯絡我」會依照你們此刻的位置自動分流：在一起就當面說話，分開就傳手機訊息。</p>
      </div>

      <!-- 4. 今日動態時間軸 -->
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
      `}
    `;

    if (!brain) return;

    // 髮型與手動狀態切換
    mount.querySelector('#stChangeHairBtn')?.addEventListener('click', () => {
      const next = brain.changeHairstyle();
      app.showToast(`今天改綁「${next}」`);
    });

    mount.querySelector('#stSetHomeBtn')?.addEventListener('click', () => {
      brain.setManualPresence('home');
      app.showToast('晏聿回到小木屋了');
    });

    mount.querySelector('#stSetAwayBtn')?.addEventListener('click', () => {
      brain.setManualPresence('away');
      app.showToast('晏聿出門辦事了（目前會改用手機訊息）');
    });

    // 開關綁定
    mount.querySelector('#stToggleOffline').addEventListener('change', (e) => {
      brain.updateSettings({ offlineMode: e.target.checked });
      app.showToast(e.target.checked ? '已切到離線思考模式（不呼叫 API）' : '已切回線上 API 模式');
    });

    mount.querySelector('#stToggleProactive').addEventListener('change', (e) => {
      brain.updateSettings({ proactiveEnabled: e.target.checked });
      app.showToast(e.target.checked ? '已開啟自主主動聯絡' : '已暫停主動聯絡');
    });

    mount.querySelector('#stToggleCalendar').addEventListener('change', (e) => {
      brain.updateSettings({ calendarReminders: e.target.checked });
    });

    mount.querySelector('#stToggleContextual').addEventListener('change', (e) => {
      brain.updateSettings({ contextualCues: e.target.checked });
    });

    mount.querySelector('#stToggleSchedule').addEventListener('change', (e) => {
      brain.updateSettings({ autoSchedule: e.target.checked });
    });

    mount.querySelector('#stToggleQuiet').addEventListener('change', (e) => {
      brain.updateSettings({ quietHoursEnabled: e.target.checked });
    });

    // 3 / 5 / 8 小時與自訂小時
    mount.querySelectorAll('[data-idle-hr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const hrs = Number(btn.dataset.idleHr);
        brain.updateSettings({ idleThresholdHours: hrs });
        app.showToast(`已設為久未互動 ${hrs} 小時後主動關心`);
      });
    });

    const applyCustomHr = () => {
      const val = Number(mount.querySelector('#stCustomHrInput').value);
      if (!val || val < 0.5 || val > 24) {
        app.showToast('請輸入 0.5 到 24 之間的小時數');
        return;
      }
      brain.updateSettings({ idleThresholdHours: val });
      app.showToast(`已設為久未互動 ${val} 小時後主動關心`);
    };

    mount.querySelector('#stApplyCustomHr').addEventListener('click', applyCustomHr);
    mount.querySelector('#stCustomHrInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyCustomHr();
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

    // 手動測試主動聯絡／留紙條
    mount.querySelector('#stTriggerSmartBtn').addEventListener('click', async () => {
      if (busyTrigger) return;
      busyTrigger = true;
      renderStatusPanel(mount);
      try {
        await brain.triggerProactiveNow('');
      } finally {
        busyTrigger = false;
        if (currentMount) renderStatusPanel(currentMount);
      }
    });

    mount.querySelector('#stTriggerDeskBtn').addEventListener('click', async () => {
      if (busyTrigger) return;
      busyTrigger = true;
      renderStatusPanel(mount);
      try {
        const ok = await brain.triggerProactiveNow('desk');
        if (!ok) {
          app.showToast('晏聿現在不在家或正在睡覺，沒有在書桌留紙條');
        }
      } finally {
        busyTrigger = false;
        if (currentMount) renderStatusPanel(currentMount);
      }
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
