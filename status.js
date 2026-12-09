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
  let busyHair = false;

  function renderStatusPanel(mount) {
    if (!mount) return;
    const brain = window.CabinYanyu;
    const presence = app.getPresence ? app.getPresence() : { yanyu: { mode: 'home', location: '小木屋', activity: '' }, jichu: { mode: 'home' } };
    const y = presence.yanyu || { mode: 'home', location: '小木屋', activity: '' };
    const st = brain?.getState ? brain.getState() : null;
    const cfg = st?.settings || {
      proactiveEnabled: true,
      thinkIntervalMin: 180,
      notifyEnabled: false,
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
    const notifySupported = typeof Notification !== 'undefined';
    const notifyPerm = notifySupported ? Notification.permission : 'unsupported';
    const thoughtLog = Array.isArray(st?.thoughtLog) ? st.thoughtLog : [];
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
            ${brain ? `<button class="btn" type="button" id="stChangeHairBtn" style="padding:5px 10px; font-size:11px; flex-shrink:0;" ${busyHair ? 'disabled' : ''}>${busyHair ? '換綁中...' : '換綁法'}</button>` : ''}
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
            <div class="st-switch-title">離線模式（不呼叫 API）</div>
            <div class="st-switch-sub">開啟後不呼叫任何 API：他不會自己想事情，回話改用內建句庫（依你說的內容分類挑句，不是即時用人設生成）；睡醒、外出回家的作息照常。隨時可切回線上</div>
          </div>
          <input type="checkbox" id="stToggleOffline" ${cfg.offlineMode ? 'checked' : ''} />
        </label>

        <label class="st-switch-row">
          <div>
            <div class="st-switch-title">允許晏聿主動聯絡我</div>
            <div class="st-switch-sub">他會自己看時間、雙方在哪、剛發生什麼，再決定要不要開口、傳訊、留紙條、餵水母、讀書或出門；多數時候什麼都不做</div>
          </div>
          <input type="checkbox" id="stToggleProactive" ${cfg.proactiveEnabled ? 'checked' : ''} />
        </label>

        <label class="st-switch-row">
          <div>
            <div class="st-switch-title">留意手機行事曆</div>
            <div class="st-switch-sub">行程快開始、已過時間還在家、剛結束時，會成為他「知道的事」，要不要說由他決定</div>
          </div>
          <input type="checkbox" id="stToggleCalendar" ${cfg.calendarReminders ? 'checked' : ''} />
        </label>

        <div class="st-meta-box" style="margin-bottom:8px; padding:10px 11px;">
          <div class="st-switch-title" style="font-size:12.5px;">他多久「想一次」（目前：平均每 ${fmtInterval(currentMin)}）</div>
          <div class="st-switch-sub">這是他自己停下來想「現在要不要做點什麼」的頻率，也是 API 用量的主要旋鈕；你回家、醒來、行程快到等大事會讓他提早想，不會等這麼久</div>
          <div class="st-hour-row">
            ${presetMins.map((m) => `
              <button class="chip-btn ${currentMin === m ? 'active' : ''}" type="button" data-think-min="${m}" style="padding:6px 12px; font-size:12px;">
                ${m / 60} 小時
              </button>
            `).join('')}
            <input class="input" id="stCustomMinInput" type="number" min="0.5" max="12" step="0.5" placeholder="自訂(小時)" value="${presetMins.includes(currentMin) ? '' : Math.round((currentMin / 60) * 10) / 10}" style="width:96px; padding:6px 8px; font-size:12px;" />
            <button class="btn" type="button" id="stApplyCustomMin" style="padding:6px 10px; font-size:12px;">套用</button>
          </div>
        </div>

        <label class="st-switch-row">
          <div>
            <div class="st-switch-title">允許他自己決定出門與睡覺</div>
            <div class="st-switch-sub">他可以自己出門晃晃（晚上九點半前一定回來）、自己決定幾點睡；太晚時會有保底。關閉後只能用上面的手動按鈕切換</div>
          </div>
          <input type="checkbox" id="stToggleSchedule" ${cfg.autoSchedule ? 'checked' : ''} />
        </label>

        <label class="st-switch-row" style="margin-bottom:0;">
          <div>
            <div class="st-switch-title">深夜免打擾（01:00 – 07:30）</div>
            <div class="st-switch-sub">半夜不主動傳手機訊息，除非你剛好還醒著在跟他互動；睡前道別不受限</div>
          </div>
          <input type="checkbox" id="stToggleQuiet" ${cfg.quietHoursEnabled ? 'checked' : ''} />
        </label>

        <div class="st-meta-box" style="margin-top:8px; padding:10px 11px;">
          <div class="st-switch-title" style="font-size:12.5px;">通知橫幅（頁面在背景時）</div>
          <div class="st-switch-sub">他主動傳訊息、留紙條時，如果小木屋這個頁面不在前景，會跳出系統通知。頁面被手機完全休眠或關掉時，他不會思考，所以也不會有通知。iPhone／iPad 需要先「加入主畫面」，從主畫面圖示打開才收得到。</div>
          <div class="row-actions" style="margin-top:8px;">
            ${!notifySupported
              ? '<span class="hint-text" style="margin:0;">這個瀏覽器不支援通知。</span>'
              : notifyPerm === 'denied'
                ? '<span class="hint-text" style="margin:0;">通知被系統封鎖了，請到 設定 → 通知 → 小木屋 重新允許。</span>'
                : cfg.notifyEnabled && notifyPerm === 'granted'
                  ? '<button class="btn" type="button" id="stNotifyOffBtn">關閉通知橫幅</button><button class="btn" type="button" id="stNotifyTestBtn">發一則測試通知</button>'
                  : '<button class="btn primary" type="button" id="stNotifyOnBtn">開啟通知橫幅</button>'}
          </div>
        </div>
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
            ${busyTrigger ? '晏聿正在想...' : '讓他現在想一想'}
          </button>
        </div>
        <p class="hint-text">按下去不是命令他做事：只是讓他現在停下來看看自己和你的狀況，再自己決定要做什麼，也可能什麼都不做（結果會出現在下方「最近的想法」）。</p>
      </div>

      <!-- 4a. 最近的想法 -->
      <div class="section-block">
        <h3 class="section-title">晏聿最近的想法（${thoughtLog.length}）</h3>
        ${thoughtLog.length === 0
          ? '<div class="hint-text" style="margin:0;">他還沒有停下來想過事情。</div>'
          : `<div class="st-timeline">
              ${thoughtLog.map((item) => `
                <div class="st-tl-item">
                  <span class="st-tl-time">${escapeHtml(item.hm || '')}</span>
                  <span class="st-tl-tag">${escapeHtml(item.label || '')}</span>
                  <span style="flex:1; color:#eee2d4;">${escapeHtml(item.text || '')}</span>
                </div>
              `).join('')}
            </div>`}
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

    mount.querySelector('#stToggleSchedule').addEventListener('change', (e) => {
      brain.updateSettings({ autoSchedule: e.target.checked });
    });

    mount.querySelector('#stToggleQuiet').addEventListener('change', (e) => {
      brain.updateSettings({ quietHoursEnabled: e.target.checked });
    });

    // 通知橫幅
    const notifyShow = async (body) => {
      try {
        const reg = navigator.serviceWorker ? await navigator.serviceWorker.getRegistration() : null;
        if (reg && reg.showNotification) await reg.showNotification('晏聿', { body, tag: 'yanyu-test' });
        else new Notification('晏聿', { body, tag: 'yanyu-test' });
        return true;
      } catch {
        return false;
      }
    };

    const notifyOn = mount.querySelector('#stNotifyOnBtn');
    if (notifyOn) {
      notifyOn.addEventListener('click', async () => {
        let perm = Notification.permission;
        if (perm !== 'granted') perm = await Notification.requestPermission();
        if (perm === 'granted') {
          brain.updateSettings({ notifyEnabled: true });
          app.showToast('已開啟通知橫幅');
        } else {
          app.showToast('沒有取得通知權限');
        }
        if (currentMount) renderStatusPanel(currentMount);
      });
    }
    const notifyOff = mount.querySelector('#stNotifyOffBtn');
    if (notifyOff) {
      notifyOff.addEventListener('click', () => {
        brain.updateSettings({ notifyEnabled: false });
        app.showToast('已關閉通知橫幅');
        if (currentMount) renderStatusPanel(currentMount);
      });
    }
    const notifyTest = mount.querySelector('#stNotifyTestBtn');
    if (notifyTest) {
      notifyTest.addEventListener('click', async () => {
        const ok = await notifyShow('這是一則測試通知。');
        app.showToast(ok ? '已送出，請把頁面切到背景之後再試真正的通知' : '測試通知失敗');
      });
    }

    // 思考頻率
    mount.querySelectorAll('[data-think-min]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = Number(btn.dataset.thinkMin);
        brain.updateSettings({ thinkIntervalMin: m });
        app.showToast(`已設為平均每 ${fmtInterval(m)}想一次`);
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
      app.showToast(`已設為平均每 ${fmtInterval(val)}想一次`);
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

    // 讓他現在想一想（不是命令，結果由他自己決定）
    mount.querySelector('#stTriggerSmartBtn').addEventListener('click', async () => {
      if (busyTrigger) return;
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
