(() => {
  const app = window.CabinApp;
  if (!app) {
    console.warn('date.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 共用小工具與狀態儲存
     ========================= */
  const STORAGE_KEY = 'cabin_date_state';
  const BG_DB_KEY = 'date_bg_blob';
  const QUICK_DATE_PLACES = ['咖啡廳', '看電影', '逛書店', '吃晚餐', '海邊散步', '逛街'];

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return Object.assign(
        {
          active: false,
          destination: '',
          startedAt: null,
          endedAt: null,
          preferInPersonChat: false,
          history: []
        },
        raw && typeof raw === 'object' ? raw : {}
      );
    } catch {
      return {
        active: false,
        destination: '',
        startedAt: null,
        endedAt: null,
        preferInPersonChat: false,
        history: []
      };
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dateState));
  }

  let dateState = loadState();
  let bgObjectUrl = null;
  let isOverlayOpen = false;
  let pendingCancelShouldRestoreHome = false;

  /* =========================
     2. 注入約會畫面與彈窗專屬樣式
     ========================= */
  const oldStyle = document.getElementById('date-module-styles');
  if (oldStyle) oldStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'date-module-styles';
  styleEl.textContent = `
    /* 約會全螢幕畫面：z-index 26（蓋過客廳/房間/頂部HUD，讓手機45與聊天彈窗50疊在上方） */
    .dt-overlay {
      position: fixed;
      inset: 0;
      z-index: 26;
      background: linear-gradient(180deg, #271e26 0%, #141016 100%);
      color: #faf6f3;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "PingFang TC", "Noto Sans TC", sans-serif;
      display: none;
      flex-direction: column;
      justify-content: space-between;
      overflow: hidden;
    }

    .dt-overlay.open {
      display: flex;
    }

    .dt-bg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.4s ease;
      z-index: 0;
    }

    .dt-bg.loaded {
      opacity: 1;
    }

    .dt-scrim {
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
      background: linear-gradient(
        180deg,
        rgba(14, 10, 14, 0.44) 0%,
        rgba(14, 10, 14, 0.12) 38%,
        rgba(14, 10, 14, 0.16) 64%,
        rgba(14, 10, 14, 0.58) 100%
      );
    }

    /* 右上角換照片小按鈕 */
    .dt-bg-switch-btn {
      position: absolute;
      top: calc(14px + env(safe-area-inset-top, 0px));
      right: 14px;
      z-index: 6;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.22);
      background: rgba(24, 18, 22, 0.44);
      color: rgba(255, 255, 255, 0.88);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      transition: background 0.2s ease, transform 0.15s ease;
    }

    .dt-bg-switch-btn:active {
      transform: scale(0.93);
      background: rgba(46, 34, 42, 0.68);
    }

    /* 上方靠中間：iPhone 鎖定畫面風格時間 */
    .dt-lock-header {
      position: relative;
      z-index: 4;
      margin-top: calc(56px + env(safe-area-inset-top, 0px));
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding: 0 20px;
      user-select: none;
      -webkit-user-select: none;
    }

    .dt-lock-date {
      font-size: 18px;
      font-weight: 500;
      letter-spacing: 0.04em;
      color: rgba(255, 255, 255, 0.92);
      text-shadow: 0 2px 12px rgba(0, 0, 0, 0.42);
      margin-bottom: 2px;
    }

    .dt-lock-time {
      font-size: clamp(66px, 19vw, 92px);
      font-weight: 600;
      line-height: 1.02;
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
      color: rgba(255, 255, 255, 0.96);
      text-shadow: 0 6px 26px rgba(0, 0, 0, 0.44);
    }

    .dt-dest-pill {
      margin-top: 14px;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 6px 14px;
      border-radius: 999px;
      border: 1px solid rgba(244, 151, 182, 0.42);
      background: rgba(28, 18, 24, 0.5);
      color: rgba(255, 244, 248, 0.95);
      font-size: 13px;
      font-family: inherit;
      letter-spacing: 0.05em;
      cursor: pointer;
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.28);
    }

    .dt-dest-pill:active {
      transform: scale(0.96);
    }

    .dt-pink-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #f497b6;
      box-shadow: 0 0 8px rgba(244, 151, 182, 0.88);
      flex-shrink: 0;
    }

    .dt-empty-bg-hint {
      position: relative;
      z-index: 4;
      align-self: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      padding: 16px 20px;
      border-radius: 16px;
      background: rgba(24, 18, 22, 0.56);
      border: 1px solid rgba(255, 255, 255, 0.16);
      color: rgba(255, 255, 255, 0.82);
      font-size: 13px;
      text-align: center;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }

    .dt-empty-bg-hint.hidden {
      display: none;
    }

    /* 最底部三顆按鈕：回家、手機、和他說話 */
    .dt-bottom-bar {
      position: relative;
      z-index: 5;
      width: 100%;
      max-width: 440px;
      margin: 0 auto;
      padding: 14px 16px calc(28px + env(safe-area-inset-bottom, 0px));
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
    }

    .dt-action-btn {
      position: relative;
      height: 50px;
      padding: 0 8px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.22);
      background: rgba(22, 18, 24, 0.56);
      color: #ffffff;
      font-size: 13px;
      font-weight: 500;
      font-family: inherit;
      letter-spacing: 0.05em;
      white-space: nowrap;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      cursor: pointer;
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.36);
      transition: background 0.2s ease, border-color 0.2s ease, transform 0.15s ease;
    }

    .dt-action-btn:hover {
      background: rgba(38, 30, 40, 0.74);
    }

    .dt-action-btn:active {
      transform: scale(0.95);
    }

    .dt-action-btn.home-btn {
      background: rgba(229, 169, 103, 0.22);
      border-color: rgba(242, 198, 142, 0.5);
      color: #fff4e4;
    }

    .dt-action-btn.chat-btn {
      background: rgba(244, 151, 182, 0.26);
      border-color: rgba(244, 151, 182, 0.62);
      color: #fff2f6;
    }

    .dt-action-btn.chat-btn:hover {
      background: rgba(244, 151, 182, 0.38);
    }

    .dt-action-btn svg {
      width: 16px;
      height: 16px;
      stroke: currentColor;
      fill: none;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
      flex-shrink: 0;
    }

    /* 詢問約會地點彈窗 */
    .dt-prompt-backdrop {
      position: fixed;
      inset: 0;
      z-index: 55;
      background: rgba(10, 7, 5, 0.68);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }

    .dt-prompt-backdrop.open {
      display: flex;
    }

    .dt-chip-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 12px;
    }

    .dt-quick-chip {
      padding: 6px 12px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.2);
      background: rgba(255, 255, 255, 0.05);
      color: var(--warm-text, #f6ece0);
      font-size: 12px;
      font-family: inherit;
      cursor: pointer;
    }

    .dt-quick-chip:hover,
    .dt-quick-chip.active {
      border-color: rgba(244, 151, 182, 0.72);
      background: rgba(244, 151, 182, 0.2);
    }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     3. 建立約會畫面與地點彈窗 DOM
     ========================= */
  document.getElementById('dateSceneOverlay')?.remove();
  document.getElementById('datePromptModal')?.remove();

  const dateOverlay = document.createElement('div');
  dateOverlay.id = 'dateSceneOverlay';
  dateOverlay.className = 'dt-overlay';
  dateOverlay.innerHTML = `
    <img id="dtBgImg" class="dt-bg" src="./date.jpg" alt="約會背景" />
    <div class="dt-scrim"></div>

    <!-- 右上角換照片按鈕 -->
    <label class="dt-bg-switch-btn" title="更換約會畫面背景">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="3"/>
        <circle cx="8.5" cy="8.5" r="1.5"/>
        <path d="M21 15l-5-5L5 21"/>
      </svg>
      <input type="file" id="dtQuickBgInput" accept="image/*" hidden />
    </label>

    <!-- 上方靠中：iPhone 鎖定畫面風格時間 -->
    <div class="dt-lock-header">
      <div class="dt-lock-date" id="dtLockDate">--月--日 星期-</div>
      <div class="dt-lock-time" id="dtLockTime">--:--</div>
      <button class="dt-dest-pill" id="dtDestPill" type="button" title="點擊更換約會地點">
        <span class="dt-pink-dot"></span>
        <span id="dtDestText">和晏聿約會中</span>
      </button>
    </div>

    <!-- 未設定背景時的小提示 -->
    <div class="dt-empty-bg-hint hidden" id="dtEmptyBgHint">
      <div>還沒有設定約會畫面背景</div>
      <label class="btn primary" style="cursor:pointer;">
        選擇約會背景照片
        <input type="file" id="dtEmptyBgInput" accept="image/*" hidden />
      </label>
    </div>

    <!-- 最下方三顆按鈕：回家、手機、和他說話 -->
    <div class="dt-bottom-bar">
      <button class="dt-action-btn home-btn" id="dtHomeBtn" type="button">
        <svg viewBox="0 0 24 24">
          <path d="M3 10.5L12 3l9 7.5"/>
          <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/>
        </svg>
        <span>回家</span>
      </button>

      <button class="dt-action-btn" id="dtPhoneBtn" type="button" data-phone-trigger="1">
        <svg viewBox="0 0 24 24">
          <rect x="5" y="2" width="14" height="20" rx="2.5"/>
          <line x1="12" y1="18" x2="12.01" y2="18"/>
        </svg>
        <span>手機</span>
      </button>

      <button class="dt-action-btn chat-btn" id="dtChatBtn" type="button">
        <svg viewBox="0 0 24 24">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
        </svg>
        <span>和他說話</span>
      </button>
    </div>
  `;

  const promptModal = document.createElement('div');
  promptModal.id = 'datePromptModal';
  promptModal.className = 'dt-prompt-backdrop';
  promptModal.innerHTML = `
    <div class="modal-card">
      <div class="modal-header">
        <h2 class="modal-title" id="dtPromptTitle">要和晏聿一起去哪裡？</h2>
        <button class="close-btn" type="button" id="dtPromptClose">×</button>
      </div>
      <div class="modal-body">
        <div class="dt-chip-wrap" id="dtQuickChips">
          ${QUICK_DATE_PLACES.map((p) => `<button class="dt-quick-chip" type="button" data-place="${p}">${p}</button>`).join('')}
        </div>
        <div class="field">
          <label for="dtPlaceInput">想去的地方</label>
          <input class="input" id="dtPlaceInput" type="text" placeholder="例如：海邊看夕陽、市區逛書店、吃拉麵..." />
        </div>
        <div class="row-actions" style="justify-content:flex-end; margin-top:14px;">
          <button class="btn" type="button" id="dtPromptCancel">先不出門</button>
          <button class="btn primary" type="button" id="dtPromptConfirm">一起出門</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(dateOverlay);
  document.body.appendChild(promptModal);

  /* =========================
     4. 在主畫面「⚙ 設定」中加入約會畫面照片設定
     ========================= */
  const settingsModalBody = document.querySelector('#settingsModal .modal-body');
  if (settingsModalBody && !document.getElementById('dtSettingsSection')) {
    const sec = document.createElement('div');
    sec.id = 'dtSettingsSection';
    sec.className = 'section-block';
    sec.innerHTML = `
      <h3 class="section-title">約會畫面照片</h3>
      <div class="row-actions">
        <label class="btn primary" style="cursor:pointer;">
          選擇約會照片
          <input type="file" id="dtSettingsBgInput" accept="image/*" hidden />
        </label>
        <button class="btn" type="button" id="dtSettingsResetBg">恢復預設 (date.jpg)</button>
      </div>
      <p class="hint-text">照片會存在瀏覽器本機資料庫裡，重整也不會不見。</p>
    `;

    const outSec = document.getElementById('outSettingsSection');
    const brSec = document.getElementById('brSettingsSection');
    const firstSec = settingsModalBody.querySelector('.section-block');
    const anchor = outSec || brSec || firstSec;
    if (anchor && anchor.nextSibling) {
      settingsModalBody.insertBefore(sec, anchor.nextSibling);
    } else {
      settingsModalBody.appendChild(sec);
    }
  }

  /* =========================
     5. 背景圖片永久儲存（IndexedDB）
     ========================= */
  const dtBgImg = document.getElementById('dtBgImg');
  const dtEmptyBgHint = document.getElementById('dtEmptyBgHint');

  async function loadSavedDateBg() {
    try {
      const blob = await app.db.get('kv', BG_DB_KEY);
      if (blob instanceof Blob) {
        if (bgObjectUrl) URL.revokeObjectURL(bgObjectUrl);
        bgObjectUrl = URL.createObjectURL(blob);
        dtBgImg.src = bgObjectUrl;
      }
    } catch (err) {
      console.warn('讀取約會背景失敗：', err);
    }
  }

  async function saveDateBgFile(file) {
    if (!file) return;
    try {
      await app.db.set('kv', file, BG_DB_KEY);
      if (bgObjectUrl) URL.revokeObjectURL(bgObjectUrl);
      bgObjectUrl = URL.createObjectURL(file);
      dtBgImg.src = bgObjectUrl;
      app.showToast('約會畫面背景已更新並儲存');
    } catch {
      app.showToast('照片儲存失敗，請再試一次');
    }
  }

  dtBgImg.addEventListener('load', () => {
    dtBgImg.classList.add('loaded');
    dtEmptyBgHint.classList.add('hidden');
  });

  dtBgImg.addEventListener('error', () => {
    dtBgImg.classList.remove('loaded');
    dtEmptyBgHint.classList.remove('hidden');
  });

  ['dtQuickBgInput', 'dtEmptyBgInput', 'dtSettingsBgInput'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', async (e) => {
      await saveDateBgFile(e.target.files?.[0]);
      e.target.value = '';
    });
  });

  document.getElementById('dtSettingsResetBg')?.addEventListener('click', async () => {
    await app.db.delete('kv', BG_DB_KEY);
    if (bgObjectUrl) {
      URL.revokeObjectURL(bgObjectUrl);
      bgObjectUrl = null;
    }
    dtBgImg.src = './date.jpg';
    app.showToast('已切回預設 date.jpg');
  });

  /* =========================
     6. 鎖屏風格時間與地點顯示同步
     ========================= */
  const dtLockDate = document.getElementById('dtLockDate');
  const dtLockTime = document.getElementById('dtLockTime');
  const dtDestText = document.getElementById('dtDestText');

  function updateDateClock() {
    const now = new Date();
    const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    dtLockDate.textContent = `${now.getMonth() + 1}月${now.getDate()}日 ${weekdays[now.getDay()]}`;

    const env = app.getEnvState ? app.getEnvState() : {};
    if (env.timeMode && env.timeMode !== 'auto' && typeof env.minutes === 'number') {
      const m = ((Math.round(env.minutes) % 1440) + 1440) % 1440;
      dtLockTime.textContent = `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
    } else {
      dtLockTime.textContent = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    }
  }

  function updateDestinationDisplay() {
    dtDestText.textContent = dateState.destination
      ? `和晏聿約會中 · ${dateState.destination}`
      : '和晏聿約會中';
  }

  function syncPhoneBadgeOnDate() {
    if (window.CabinPhone && typeof window.CabinPhone.syncBadges === 'function') {
      window.CabinPhone.syncBadges();
    }
  }

  /* =========================
     7. 約會出發、換地點、開聊天、回家流程
     ========================= */
  const dtPromptTitle = document.getElementById('dtPromptTitle');
  const dtPlaceInput = document.getElementById('dtPlaceInput');
  const dtPromptCancel = document.getElementById('dtPromptCancel');
  const dtPromptConfirm = document.getElementById('dtPromptConfirm');

  function openDestinationPrompt({ isChangingPlace = false, cancelRestoresHome = false } = {}) {
    pendingCancelShouldRestoreHome = cancelRestoresHome;
    dtPromptTitle.textContent = isChangingPlace ? '接下來要一起去哪裡？' : '要和晏聿一起去哪裡？';
    dtPromptCancel.textContent = isChangingPlace ? '取消' : '先不出門';
    dtPromptConfirm.textContent = isChangingPlace ? '換個地方' : '一起出門';
    dtPlaceInput.value = isChangingPlace ? (dateState.destination || '') : '';

    document.querySelectorAll('#dtQuickChips .dt-quick-chip').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.place === dtPlaceInput.value);
    });

    promptModal.classList.add('open');
    setTimeout(() => dtPlaceInput.focus(), 60);
  }

  function closeDestinationPrompt(wasCancelled = false) {
    promptModal.classList.remove('open');
    if (wasCancelled && pendingCancelShouldRestoreHome && !dateState.active) {
      app.setJichuPresence('home', false);
    }
    pendingCancelShouldRestoreHome = false;
  }

  function openDateScreen() {
    isOverlayOpen = true;
    updateDateClock();
    updateDestinationDisplay();
    dateOverlay.classList.add('open');
    syncPhoneBadgeOnDate();
  }

  function closeDateScreen() {
    isOverlayOpen = false;
    dateOverlay.classList.remove('open');
  }

  function startOrUpdateDate(destinationText) {
    const dest = String(destinationText || '').trim() || '外面走走';
    const now = Date.now();
    const wasAlreadyActive = dateState.active;

    dateState.active = true;
    dateState.destination = dest;
    dateState.preferInPersonChat = true; // 告訴 yanyu.js 兩人在一起，優先面對面聊天而非手機訊息

    if (!wasAlreadyActive) {
      dateState.startedAt = now;
      dateState.endedAt = null;
      dateState.history = [
        { destination: dest, startedAt: now, endedAt: null },
        ...(Array.isArray(dateState.history) ? dateState.history : [])
      ].slice(0, 10);
    } else if (dateState.history && dateState.history[0] && !dateState.history[0].endedAt) {
      dateState.history[0].destination = dest;
    }

    saveState();

    // 同步讓晏聿知道現在跟霽初在一起的位置與狀態
    app.setYanyuPresence({
      mode: 'together',
      location: dest,
      activity: `正陪著霽初在「${dest}」約會。`
    });

    const payload = {
      active: true,
      destination: dest,
      startedAt: dateState.startedAt,
      preferInPersonChat: true
    };

    if (wasAlreadyActive) {
      app.emit('date:location_change', payload);
      app.showToast(`和晏聿一起改去「${dest}」了`);
    } else {
      app.emit('date:start', payload);
      app.showToast(`和晏聿一起出發去「${dest}」`);
    }

    openDateScreen();
  }

  function returnHomeFromDate() {
    const now = Date.now();
    const prevDest = dateState.destination || '外面';
    const prevStartedAt = dateState.startedAt;
    const durationMin = prevStartedAt ? Math.max(1, Math.round((now - prevStartedAt) / 60000)) : 0;

    dateState.active = false;
    dateState.preferInPersonChat = false;
    dateState.endedAt = now;
    if (Array.isArray(dateState.history) && dateState.history[0] && !dateState.history[0].endedAt) {
      dateState.history[0].endedAt = now;
    }
    saveState();

    closeDateScreen();

    // 若之前在臥室，回到客廳大門
    if (window.CabinBedroom && typeof window.CabinBedroom.close === 'function') {
      try { window.CabinBedroom.close(); } catch {}
    }

    // 把兩人狀態燈都切回綠燈（在家）
    app.setJichuPresence('home', false);
    app.setYanyuPresence({
      mode: 'home',
      location: '小木屋',
      activity: `剛和霽初從「${prevDest}」約會回來，正在屋裡放東西。`
    });

    app.emit('date:return', {
      destination: prevDest,
      startedAt: prevStartedAt,
      endedAt: now,
      durationMin
    });
    app.showToast('和晏聿一起回到小木屋了');
  }

  // 快捷地點選擇
  document.getElementById('dtQuickChips').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-place]');
    if (!chip) return;
    dtPlaceInput.value = chip.dataset.place;
    document.querySelectorAll('#dtQuickChips .dt-quick-chip').forEach((c) => {
      c.classList.toggle('active', c === chip);
    });
  });

  const handleConfirmPlace = () => {
    const dest = dtPlaceInput.value.trim();
    pendingCancelShouldRestoreHome = false;
    closeDestinationPrompt(false);
    startOrUpdateDate(dest);
  };

  dtPromptConfirm.addEventListener('click', handleConfirmPlace);
  dtPlaceInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleConfirmPlace();
    }
  });

  dtPromptCancel.addEventListener('click', () => closeDestinationPrompt(true));
  document.getElementById('dtPromptClose').addEventListener('click', () => closeDestinationPrompt(true));
  promptModal.addEventListener('click', (e) => {
    if (e.target === promptModal) closeDestinationPrompt(true);
  });

  // 畫面互動按鈕
  document.getElementById('dtDestPill').addEventListener('click', () => {
    openDestinationPrompt({ isChangingPlace: true, cancelRestoresHome: false });
  });

  document.getElementById('dtHomeBtn').addEventListener('click', returnHomeFromDate);

  document.getElementById('dtPhoneBtn').addEventListener('click', () => {
    if (window.CabinPhone && typeof window.CabinPhone.open === 'function') {
      window.CabinPhone.open();
    } else {
      app.openModule('phone', { from: 'date' });
    }
  });

  document.getElementById('dtChatBtn').addEventListener('click', () => {
    // 預留參數給之後的 chat.js：開啟由下往上越來越透明的半透明漸層聊天介面
    app.openModule('chat', {
      from: 'date',
      presentation: 'gradient',
      inPerson: true,
      destination: dateState.destination
    });
  });

  /* =========================
     8. 開放 CabinDate 接口（讓 outside.js / yanyu.js / chat.js 呼叫）
     ========================= */
  window.CabinDate = {
    open() {
      if (dateState.active) {
        openDateScreen();
      } else {
        openDestinationPrompt({ isChangingPlace: false, cancelRestoresHome: true });
      }
    },
    close: closeDateScreen,
    returnHome: returnHomeFromDate,
    isOnDate: () => Boolean(dateState.active),
    prefersInPersonChat: () => Boolean(dateState.active && dateState.preferInPersonChat),
    getDestination: () => (dateState.active ? dateState.destination : ''),
    getState: () => ({
      ...dateState,
      history: Array.isArray(dateState.history) ? dateState.history.slice(0, 10) : []
    }),
    openPrompt: () => openDestinationPrompt({ isChangingPlace: false, cancelRestoresHome: false })
  };

  app.on('env:change', () => {
    if (isOverlayOpen) updateDateClock();
  });

  app.on('phone:unread_change', syncPhoneBadgeOnDate);

  app.on('presence:change', (presence) => {
    if (presence?.jichu?.mode !== 'together' && dateState.active) {
      dateState.active = false;
      dateState.preferInPersonChat = false;
      dateState.endedAt = Date.now();
      saveState();
      closeDateScreen();
    }
  });

  setInterval(() => {
    if (isOverlayOpen) updateDateClock();
  }, 15000);

  /* =========================
     9. 初始化啟動
     ========================= */
  loadSavedDateBg();
  updateDateClock();
  syncPhoneBadgeOnDate();

  // 若上次約會中還沒按回家，重整後自動維持在約會畫面
  const currentPresence = app.getPresence ? app.getPresence() : null;
  if (dateState.active && currentPresence?.jichu?.mode === 'together') {
    openDateScreen();
  } else if (dateState.active && currentPresence?.jichu?.mode !== 'together') {
    dateState.active = false;
    dateState.preferInPersonChat = false;
    saveState();
  }
})();
