(() => {
  const app = window.CabinApp;
  if (!app) {
    console.warn('reading.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 共用工具與狀態讀寫
     ========================= */
  const STORAGE_KEY = 'cabin_reading_state';
  const BG_DB_KEY = 'reading_bg_blob';
  const PRESET_ACTIVITIES = ['一起讀書', '發呆', '看動漫'];

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return Object.assign(
        {
          active: false,
          activity: '一起讀書',
          startedAt: null,
          endedAt: null,
          history: []
        },
        raw && typeof raw === 'object' ? raw : {}
      );
    } catch {
      return {
        active: false,
        activity: '一起讀書',
        startedAt: null,
        endedAt: null,
        history: []
      };
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(readingState));
  }

  let readingState = loadState();
  let bgObjectUrl = null;
  let isOverlayOpen = false;
  let isPromptChangingMidSession = false;
  let isPromptWakingYanyu = false;

  /* =========================
     2. 注入閱讀室專屬樣式
     ========================= */
  const oldStyle = document.getElementById('reading-module-styles');
  if (oldStyle) oldStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'reading-module-styles';
  styleEl.textContent = `
    /* 進入閱讀室時隱藏頂部 HUD 的聊天按鈕，改由畫面下方的「和他說話」負責 */
    body.in-reading-room #btnChat {
      display: none !important;
    }

    /* 閱讀室全螢幕場景：z-index 19（在客廳/房間之上、在頂部 HUD(20)與所有彈窗(50)之下） */
    .rd-overlay {
      position: fixed;
      inset: 0;
      z-index: 19;
      background: linear-gradient(180deg, #211914 0%, #120d0a 100%);
      color: #f8f2ea;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "PingFang TC", "Noto Sans TC", sans-serif;
      display: none;
      flex-direction: column;
      justify-content: space-between;
      overflow: hidden;
    }

    .rd-overlay.open {
      display: flex;
    }

    .rd-bg {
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

    .rd-bg.loaded {
      opacity: 1;
    }

    .rd-scrim {
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
      background: linear-gradient(
        180deg,
        rgba(14, 10, 8, 0.5) 0%,
        rgba(14, 10, 8, 0.14) 36%,
        rgba(14, 10, 8, 0.16) 66%,
        rgba(14, 10, 8, 0.6) 100%
      );
    }

        /* 閱讀區頂部已有小木屋時鐘，隱藏重複大時間，將活動描述移至底部按鈕上方不擋圖 */
    .rd-lock-header {
      position: static;
      margin: 0;
      padding: 0;
      pointer-events: none;
      user-select: none;
      -webkit-user-select: none;
    }

    .rd-lock-date,
    .rd-lock-time {
      display: none;
    }

    .rd-activity-pill {
      position: absolute;
      left: 50%;
      bottom: calc(96px + env(safe-area-inset-bottom, 0px));
      transform: translateX(-50%);
      z-index: 6;
      margin: 0;
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 6px 14px;
      border-radius: 999px;
      border: 1px solid rgba(246, 214, 173, 0.34);
      background: rgba(24, 17, 13, 0.56);
      color: rgba(255, 244, 232, 0.94);
      font-size: 12.5px;
      font-family: inherit;
      letter-spacing: 0.05em;
      white-space: nowrap;
      max-width: 86vw;
      overflow: hidden;
      text-overflow: ellipsis;
      cursor: pointer;
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.28);
    }

    .rd-activity-pill:active {
      transform: translateX(-50%) scale(0.96);
    }

    .rd-warm-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #e5a967;
      box-shadow: 0 0 8px rgba(229, 169, 103, 0.85);
      flex-shrink: 0;
    }

    .rd-empty-bg-hint {
      position: relative;
      z-index: 4;
      align-self: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      padding: 16px 20px;
      border-radius: 16px;
      background: rgba(24, 17, 13, 0.58);
      border: 1px solid rgba(250, 226, 196, 0.18);
      color: rgba(255, 244, 232, 0.82);
      font-size: 13px;
      text-align: center;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }

    .rd-empty-bg-hint.hidden {
      display: none;
    }

    /* 最底部兩顆按鈕：結束 & 和他說話 */
    .rd-bottom-bar {
      position: relative;
      z-index: 5;
      width: 100%;
      max-width: 420px;
      margin: 0 auto;
      padding: 16px 24px calc(30px + env(safe-area-inset-bottom, 0px));
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
    }

    .rd-action-btn {
      position: relative;
      height: 52px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.24);
      background: rgba(24, 18, 14, 0.56);
      color: #f9f3eb;
      font-size: 15px;
      font-weight: 500;
      font-family: inherit;
      letter-spacing: 0.08em;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      cursor: pointer;
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.36);
      transition: background 0.2s ease, border-color 0.2s ease, transform 0.15s ease;
    }

    .rd-action-btn:hover {
      background: rgba(42, 31, 24, 0.74);
    }

    .rd-action-btn:active {
      transform: scale(0.96);
    }

    .rd-action-btn.chat-btn {
      background: rgba(229, 169, 103, 0.28);
      border-color: rgba(242, 198, 142, 0.62);
      color: #fff6e8;
    }

    .rd-action-btn.chat-btn:hover {
      background: rgba(229, 169, 103, 0.4);
    }

    .rd-action-btn svg {
      width: 17px;
      height: 17px;
      stroke: currentColor;
      fill: none;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
      flex-shrink: 0;
    }

    /* 詢問要做什麼的彈窗 */
    .rd-prompt-backdrop {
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

    .rd-prompt-backdrop.open {
      display: flex;
    }

    .rd-act-list {
      display: flex;
      flex-direction: column;
      gap: 9px;
      margin-bottom: 12px;
    }

    .rd-act-option {
      width: 100%;
      padding: 12px 14px;
      border-radius: 13px;
      border: 1px solid rgba(250, 226, 196, 0.16);
      background: rgba(255, 255, 255, 0.04);
      color: var(--warm-text, #f6ece0);
      font-size: 14px;
      font-family: inherit;
      text-align: left;
      cursor: pointer;
      display: flex;
      justify-content: space-between;
      align-items: center;
      transition: background 0.16s ease, border-color 0.16s ease;
    }

    .rd-act-option.active {
      background: rgba(229, 169, 103, 0.22);
      border-color: rgba(229, 169, 103, 0.72);
      color: #fff4e4;
      font-weight: 500;
    }

    .rd-act-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      border: 1.5px solid rgba(250, 226, 196, 0.35);
    }

    .rd-act-option.active .rd-act-dot {
      background: #e5a967;
      border-color: #e5a967;
      box-shadow: 0 0 8px rgba(229, 169, 103, 0.8);
    }

    .rd-status-msg {
      margin: 4px 0 18px;
      line-height: 1.7;
      font-size: 14.5px;
      color: var(--warm-text, #f6ece0);
    }

    .rd-status-sub {
      margin: -10px 0 18px;
      line-height: 1.6;
      font-size: 12.5px;
      color: rgba(246, 236, 224, 0.68);
    }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     3. 建立閱讀室場景與詢問彈窗 DOM
     ========================= */
  document.getElementById('readingSceneOverlay')?.remove();
  document.getElementById('readingPromptModal')?.remove();
  document.getElementById('readingStatusModal')?.remove();

  const readingOverlay = document.createElement('div');
  readingOverlay.id = 'readingSceneOverlay';
  readingOverlay.className = 'rd-overlay';
  readingOverlay.innerHTML = `
    <img id="rdBgImg" class="rd-bg" src="./reading.jpg" alt="閱讀區背景" />
    <div class="rd-scrim"></div>

    <!-- 上方靠中：鎖定畫面風格時間＋目前活動 -->
    <div class="rd-lock-header">
      <div class="rd-lock-date" id="rdLockDate">--月--日 星期-</div>
      <div class="rd-lock-time" id="rdLockTime">--:--</div>
      <button class="rd-activity-pill" id="rdActivityPill" type="button" title="點擊更改活動或更換背景">
        <span class="rd-warm-dot"></span>
        <span id="rdActivityText">正在一起 · 一起讀書</span>
      </button>
    </div>

    <!-- 未設定背景時的小提示 -->
    <div class="rd-empty-bg-hint hidden" id="rdEmptyBgHint">
      <div>還沒有設定閱讀區背景照片</div>
      <label class="btn primary" style="cursor:pointer;">
        選擇背景照片
        <input type="file" id="rdEmptyBgInput" accept="image/*" hidden />
      </label>
    </div>

    <!-- 最下方兩顆按鈕：結束 & 和他說話 -->
    <div class="rd-bottom-bar">
      <button class="rd-action-btn" id="rdEndBtn" type="button">
        <svg viewBox="0 0 24 24">
          <path d="M18 6L6 18"/>
          <path d="M6 6l12 12"/>
        </svg>
        <span>結束</span>
      </button>

      <button class="rd-action-btn chat-btn" id="rdChatBtn" type="button">
        <svg viewBox="0 0 24 24">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
        </svg>
        <span>和他說話</span>
      </button>
    </div>
  `;

  const promptModal = document.createElement('div');
  promptModal.id = 'readingPromptModal';
  promptModal.className = 'rd-prompt-backdrop';
  promptModal.innerHTML = `
    <div class="modal-card">
      <div class="modal-header">
        <h2 class="modal-title" id="rdPromptTitle">現在要一起做什麼？</h2>
        <button class="close-btn" type="button" id="rdPromptClose">×</button>
      </div>
      <div class="modal-body">
        <div class="rd-act-list" id="rdActList">
          ${PRESET_ACTIVITIES.map((act) => `
            <button class="rd-act-option" type="button" data-rd-act="${act}">
              <span>${act}</span>
              <span class="rd-act-dot"></span>
            </button>
          `).join('')}
          <button class="rd-act-option" type="button" id="rdActOtherBtn">
            <span>其他（自己打字）</span>
            <span class="rd-act-dot"></span>
          </button>
        </div>

        <div class="field" id="rdCustomBox" style="display:none;">
          <label for="rdCustomInput">想和晏聿在閱讀區一起做什麼？</label>
          <input class="input" id="rdCustomInput" type="text" placeholder="例如：趕報告、看小說、一起聽音樂..." />
        </div>

        <div class="row-actions" style="justify-content:space-between; margin-top:14px;">
          <label class="btn" style="cursor:pointer;">
            換閱讀區照片
            <input type="file" id="rdPromptBgInput" accept="image/*" hidden />
          </label>
          <div class="row-actions">
            <button class="btn" type="button" id="rdPromptCancel">取消</button>
            <button class="btn primary" type="button" id="rdPromptConfirm">開始</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const statusModal = document.createElement('div');
  statusModal.id = 'readingStatusModal';
  statusModal.className = 'rd-prompt-backdrop';
  statusModal.innerHTML = `
    <div class="modal-card">
      <div class="modal-header">
        <h2 class="modal-title" id="rdStatusTitle">閱讀區</h2>
        <button class="close-btn" type="button" id="rdStatusClose">×</button>
      </div>
      <div class="modal-body">
        <p class="rd-status-msg" id="rdStatusMsg"></p>
        <p class="rd-status-sub" id="rdStatusSub" style="display:none;"></p>
        <div class="row-actions" style="justify-content:flex-end; margin-top:8px;">
          <button class="btn" type="button" id="rdStatusCancel">取消</button>
          <button class="btn primary" type="button" id="rdStatusConfirm">確認</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(readingOverlay);
  document.body.appendChild(promptModal);
  document.body.appendChild(statusModal);

  /* =========================
     4. 在主畫面「⚙ 設定」中加入閱讀區照片設定
     ========================= */
  const settingsModalBody = document.querySelector('#settingsModal .modal-body');
  if (settingsModalBody && !document.getElementById('rdSettingsSection')) {
    const sec = document.createElement('div');
    sec.id = 'rdSettingsSection';
    sec.className = 'section-block';
    sec.innerHTML = `
      <h3 class="section-title">閱讀區照片</h3>
      <div class="row-actions">
        <label class="btn primary" style="cursor:pointer;">
          選擇閱讀區照片
          <input type="file" id="rdSettingsBgInput" accept="image/*" hidden />
        </label>
        <button class="btn" type="button" id="rdSettingsResetBg">恢復預設 (reading.jpg)</button>
      </div>
      <p class="hint-text">照片會存在瀏覽器本機資料庫裡，重整也不會不見。</p>
    `;

    const dtSec = document.getElementById('dtSettingsSection');
    const outSec = document.getElementById('outSettingsSection');
    const brSec = document.getElementById('brSettingsSection');
    const firstSec = settingsModalBody.querySelector('.section-block');
    const anchor = dtSec || outSec || brSec || firstSec;
    if (anchor && anchor.nextSibling) {
      settingsModalBody.insertBefore(sec, anchor.nextSibling);
    } else {
      settingsModalBody.appendChild(sec);
    }
  }

  /* =========================
     5. 背景圖片永久儲存（IndexedDB）
     ========================= */
  const rdBgImg = document.getElementById('rdBgImg');
  const rdEmptyBgHint = document.getElementById('rdEmptyBgHint');

  async function loadSavedReadingBg() {
    try {
      const blob = await app.db.get('kv', BG_DB_KEY);
      if (blob instanceof Blob) {
        if (bgObjectUrl) URL.revokeObjectURL(bgObjectUrl);
        bgObjectUrl = URL.createObjectURL(blob);
        rdBgImg.src = bgObjectUrl;
      }
    } catch (err) {
      console.warn('讀取閱讀區背景失敗：', err);
    }
  }

  async function saveReadingBgFile(file) {
    if (!file) return;
    try {
      await app.db.set('kv', file, BG_DB_KEY);
      if (bgObjectUrl) URL.revokeObjectURL(bgObjectUrl);
      bgObjectUrl = URL.createObjectURL(file);
      rdBgImg.src = bgObjectUrl;
      app.showToast('閱讀區背景照片已更新並儲存');
    } catch {
      app.showToast('照片儲存失敗，請再試一次');
    }
  }

  rdBgImg.addEventListener('load', () => {
    rdBgImg.classList.add('loaded');
    rdEmptyBgHint.classList.add('hidden');
  });

  rdBgImg.addEventListener('error', () => {
    rdBgImg.classList.remove('loaded');
    rdEmptyBgHint.classList.remove('hidden');
  });

  ['rdEmptyBgInput', 'rdPromptBgInput', 'rdSettingsBgInput'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', async (e) => {
      await saveReadingBgFile(e.target.files?.[0]);
      e.target.value = '';
    });
  });

  document.getElementById('rdSettingsResetBg')?.addEventListener('click', async () => {
    await app.db.delete('kv', BG_DB_KEY);
    if (bgObjectUrl) {
      URL.revokeObjectURL(bgObjectUrl);
      bgObjectUrl = null;
    }
    rdBgImg.src = './reading.jpg';
    app.showToast('已切回預設 reading.jpg');
  });

  /* =========================
     6. 鎖屏風格時間與活動顯示同步
     ========================= */
  const rdLockDate = document.getElementById('rdLockDate');
  const rdLockTime = document.getElementById('rdLockTime');
  const rdActivityText = document.getElementById('rdActivityText');

  function updateReadingClock() {
    const now = new Date();
    const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    rdLockDate.textContent = `${now.getMonth() + 1}月${now.getDate()}日 ${weekdays[now.getDay()]}`;

    const env = app.getEnvState ? app.getEnvState() : {};
    if (env.timeMode && env.timeMode !== 'auto' && typeof env.minutes === 'number') {
      const m = ((Math.round(env.minutes) % 1440) + 1440) % 1440;
      rdLockTime.textContent = `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
    } else {
      rdLockTime.textContent = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    }
  }

  function updateActivityDisplay() {
    rdActivityText.textContent = `正在一起 · ${readingState.activity || '一起讀書'}`;
  }

  /* =========================
     7. 選擇活動彈窗、進入閱讀室、結束閱讀室
     ========================= */
  const rdPromptTitle = document.getElementById('rdPromptTitle');
  const rdPromptConfirm = document.getElementById('rdPromptConfirm');
  const rdCustomBox = document.getElementById('rdCustomBox');
  const rdCustomInput = document.getElementById('rdCustomInput');
  const rdActOtherBtn = document.getElementById('rdActOtherBtn');

  const rdStatusTitle = document.getElementById('rdStatusTitle');
  const rdStatusMsg = document.getElementById('rdStatusMsg');
  const rdStatusSub = document.getElementById('rdStatusSub');
  const rdStatusCancel = document.getElementById('rdStatusCancel');
  const rdStatusConfirm = document.getElementById('rdStatusConfirm');

  let statusModalMode = '';

  function getReadingAvailability() {
    if (window.CabinYanyu?.canEnterReading) {
      try {
        const res = window.CabinYanyu.canEnterReading();
        if (res && typeof res === 'object') return res;
      } catch {}
    }
    const presence = app.getPresence ? app.getPresence() : null;
    const yMode = presence?.yanyu?.mode || 'home';
    if (yMode === 'away') {
      const where = presence?.yanyu?.location || '外面';
      return {
        allowed: false,
        needsWakeConfirm: false,
        reason: 'away',
        yanyuMode: yMode,
        location: where,
        message: `晏聿現在不在屋裡，去「${where}」了，等他回來再一起看書吧。`
      };
    }
    if (yMode === 'sleeping') {
      return {
        allowed: true,
        needsWakeConfirm: true,
        reason: 'sleeping',
        yanyuMode: yMode,
        location: presence?.yanyu?.location || '小木屋 · 房間',
        message: '晏聿現在還在房間睡覺，要把他叫醒一起到閱讀區陪讀嗎？'
      };
    }
    return { allowed: true, needsWakeConfirm: false, reason: 'ok', yanyuMode: yMode, message: '' };
  }

  function openStatusModal(mode, info = {}) {
    statusModalMode = mode;
    if (mode === 'away') {
      rdStatusTitle.textContent = '晏聿人不在屋裡';
      rdStatusMsg.textContent = info.message || '晏聿現在不在小木屋，等他回來再一起到閱讀區吧。';
      rdStatusSub.style.display = 'none';
      rdStatusCancel.style.display = 'none';
      rdStatusConfirm.textContent = '好，等他回來';
    } else if (mode === 'sleeping') {
      rdStatusTitle.textContent = '晏聿還在睡覺';
      rdStatusMsg.textContent = info.message || '晏聿現在還在房間睡覺，要把他叫醒一起到閱讀區陪讀嗎？';
      rdStatusSub.textContent = '叫醒後他會帶著剛醒的睡意到閱讀區陪你。';
      rdStatusSub.style.display = 'block';
      rdStatusCancel.style.display = '';
      rdStatusCancel.textContent = '先讓他睡';
      rdStatusConfirm.textContent = '叫醒他一起讀書';
    }
    statusModal.classList.add('open');
  }

  function closeStatusModal() {
    statusModalMode = '';
    statusModal.classList.remove('open');
  }

  function forceResetReadingState() {
    if (!readingState.active) return;
    readingState.active = false;
    readingState.endedAt = Date.now();
    if (Array.isArray(readingState.history) && readingState.history[0] && !readingState.history[0].endedAt) {
      readingState.history[0].endedAt = readingState.endedAt;
    }
    saveState();
    closeReadingScreen();
  }

  function requestEnterReading() {
    const avail = getReadingAvailability();
    if (!avail.allowed) {
      forceResetReadingState();
      openStatusModal('away', avail);
      return false;
    }
    if (avail.needsWakeConfirm) {
      forceResetReadingState();
      openStatusModal('sleeping', avail);
      return false;
    }
    if (readingState.active) {
      openReadingScreen();
    } else {
      openActivityPrompt(false);
    }
    return true;
  }

  let chosenAct = readingState.activity || '一起讀書';
  let isOtherMode = !PRESET_ACTIVITIES.includes(chosenAct);

  function syncPromptSelectionUI() {
    promptModal.querySelectorAll('[data-rd-act]').forEach((btn) => {
      btn.classList.toggle('active', !isOtherMode && btn.dataset.rdAct === chosenAct);
    });
    rdActOtherBtn.classList.toggle('active', isOtherMode);
    rdCustomBox.style.display = isOtherMode ? 'block' : 'none';
  }

  function openActivityPrompt(changingMidSession = false, { wakingUp = false } = {}) {
    isPromptChangingMidSession = changingMidSession;
    isPromptWakingYanyu = Boolean(wakingUp);
    chosenAct = readingState.activity || '一起讀書';
    isOtherMode = !PRESET_ACTIVITIES.includes(chosenAct);

    rdPromptTitle.textContent = changingMidSession
      ? '要換成做什麼？'
      : (isPromptWakingYanyu ? '要叫醒他一起做什麼？' : '現在要一起做什麼？');
    rdPromptConfirm.textContent = changingMidSession
      ? '套用'
      : (isPromptWakingYanyu ? '叫醒並開始' : '開始');
    rdCustomInput.value = isOtherMode ? chosenAct : '';
    syncPromptSelectionUI();

    promptModal.classList.add('open');
    if (isOtherMode) {
      setTimeout(() => rdCustomInput.focus(), 60);
    }
  }

  function closeActivityPrompt() {
    isPromptWakingYanyu = false;
    promptModal.classList.remove('open');
  }

  function openReadingScreen() {
    isOverlayOpen = true;
    document.body.classList.add('in-reading-room');
    updateReadingClock();
    updateActivityDisplay();
    readingOverlay.classList.add('open');
  }

  function closeReadingScreen() {
    isOverlayOpen = false;
    document.body.classList.remove('in-reading-room');
    readingOverlay.classList.remove('open');
  }

  function startOrUpdateReading(activityText) {
    const avail = getReadingAvailability();
    if (!avail.allowed) {
      forceResetReadingState();
      openStatusModal('away', avail);
      return;
    }

    const act = String(activityText || '').trim() || '安靜陪著彼此';
    const now = Date.now();
    const wasActive = readingState.active;
    const wasSleeping = avail.reason === 'sleeping';

    readingState.active = true;
    readingState.activity = act;
    if (!wasActive) {
      readingState.startedAt = now;
      readingState.endedAt = null;
      readingState.history = [
        { activity: act, startedAt: now, endedAt: null },
        ...(Array.isArray(readingState.history) ? readingState.history : [])
      ].slice(0, 10);
    } else if (readingState.history && readingState.history[0] && !readingState.history[0].endedAt) {
      readingState.history[0].activity = act;
    }
    saveState();

    // 若晏聿本來就醒著在家，直接同步他在閱讀區陪你；若在睡覺，交由 reading:start / forceWakeForReading 喚醒
    const presence = app.getPresence ? app.getPresence() : null;
    const yanyuAtHome = !presence || presence.yanyu?.mode === 'home';
    if (!wasSleeping && yanyuAtHome) {
      app.setYanyuPresence({
        location: '小木屋 · 閱讀區',
        activity: `正陪著霽初在沙發閱讀區「${act}」。`
      });
    }

    const payload = {
      active: true,
      activity: act,
      startedAt: readingState.startedAt,
      yanyuPresent: true,
      wokeYanyu: wasSleeping
    };

    if (wasActive) {
      if (wasSleeping) {
        if (window.CabinYanyu?.forceWakeForReading) {
          window.CabinYanyu.forceWakeForReading(act);
        } else {
          app.setYanyuPresence({
            mode: 'home',
            location: '小木屋 · 閱讀區',
            activity: `剛被霽初叫醒，陪她在閱讀區「${act}」。`
          });
        }
      }
      app.emit('reading:activity_change', payload);
      app.showToast(`已切換為：${act}`);
    } else {
      app.emit('reading:start', payload);
      // 備援：若未載入 yanyu.js，確保仍能將狀態從 sleeping 切回閱讀區
      if (wasSleeping && (app.getPresence?.()?.yanyu?.mode === 'sleeping')) {
        app.setYanyuPresence({
          mode: 'home',
          location: '小木屋 · 閱讀區',
          activity: `剛被霽初叫醒，陪她在閱讀區「${act}」。`
        });
      }
      app.showToast(wasSleeping
        ? `把晏聿叫醒了，開始在閱讀區「${act}」`
        : `開始在閱讀區「${act}」，晏聿知道了`);
    }

    openReadingScreen();
  }

  function endReadingSession() {
    const now = Date.now();
    const prevAct = readingState.activity || '閱讀';
    const prevStart = readingState.startedAt;
    const durationMin = prevStart ? Math.max(1, Math.round((now - prevStart) / 60000)) : 0;

    readingState.active = false;
    readingState.endedAt = now;
    if (Array.isArray(readingState.history) && readingState.history[0] && !readingState.history[0].endedAt) {
      readingState.history[0].endedAt = now;
    }
    saveState();

    closeReadingScreen();

    const presence = app.getPresence ? app.getPresence() : null;
    if (presence && presence.yanyu?.mode === 'home') {
      app.setYanyuPresence({
        location: '小木屋 · 客廳',
        activity: `剛陪著霽初一起「${prevAct}」完，正待在客廳裡。`
      });
    }

    app.emit('reading:end', {
      activity: prevAct,
      startedAt: prevStart,
      endedAt: now,
      durationMin
    });
    app.showToast('結束了閱讀區時間，回到客廳');
  }

  // 彈窗選項事件
  promptModal.querySelectorAll('[data-rd-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      chosenAct = btn.dataset.rdAct;
      isOtherMode = false;
      syncPromptSelectionUI();
    });
  });

  rdActOtherBtn.addEventListener('click', () => {
    isOtherMode = true;
    syncPromptSelectionUI();
    rdCustomInput.focus();
  });

  const handleConfirmPrompt = () => {
    const finalAct = isOtherMode ? rdCustomInput.value.trim() : chosenAct;
    closeActivityPrompt();
    startOrUpdateReading(finalAct);
  };

  rdPromptConfirm.addEventListener('click', handleConfirmPrompt);
  rdCustomInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleConfirmPrompt();
    }
  });

  document.getElementById('rdPromptCancel').addEventListener('click', closeActivityPrompt);
  document.getElementById('rdPromptClose').addEventListener('click', closeActivityPrompt);
  promptModal.addEventListener('click', (e) => {
    if (e.target === promptModal) closeActivityPrompt();
  });

  // 狀態提示／叫醒確認彈窗事件
  document.getElementById('rdStatusClose').addEventListener('click', closeStatusModal);
  rdStatusCancel.addEventListener('click', closeStatusModal);
  statusModal.addEventListener('click', (e) => {
    if (e.target === statusModal) closeStatusModal();
  });
  rdStatusConfirm.addEventListener('click', () => {
    const mode = statusModalMode;
    closeStatusModal();
    if (mode === 'sleeping') {
      openActivityPrompt(false, { wakingUp: true });
    }
  });

  // 閱讀室畫面互動按鈕
  document.getElementById('rdActivityPill').addEventListener('click', () => {
    openActivityPrompt(true);
  });

  document.getElementById('rdEndBtn').addEventListener('click', endReadingSession);

  document.getElementById('rdChatBtn').addEventListener('click', () => {
    // 呼叫聊天模組，並帶入閱讀室與半透明漸層聊天參數
    app.openModule('chat', {
      from: 'reading',
      presentation: 'gradient',
      inPerson: true,
      activity: readingState.activity
    });
  });

  /* =========================
     8. 註冊模組與對外接口（給 index.html / yanyu.js / chat.js 使用）
     ========================= */
  app.registerModule('reading', {
    title: '閱讀區',
    open(_mount, { close }) {
      close();
      requestEnterReading();
    }
  });

  app.on('env:change', () => {
    if (isOverlayOpen) updateReadingClock();
  });

  // 如果霽初切去出門／約會，或晏聿切為外出，自動結束並收起閱讀室
  app.on('presence:change', (presence) => {
    if (!readingState.active) return;
    const jMode = presence?.jichu?.mode || 'home';
    const yMode = presence?.yanyu?.mode || 'home';
    if (jMode !== 'home' || yMode === 'away') {
      forceResetReadingState();
      if (yMode === 'away' && jMode === 'home') {
        app.showToast('晏聿出門了，先結束閱讀區陪伴');
      }
    }
  });

  setInterval(() => {
    if (isOverlayOpen) updateReadingClock();
  }, 15000);

  window.CabinReading = {
    isActive: () => Boolean(readingState.active),
    getActivity: () => (readingState.active ? readingState.activity : ''),
    getState: () => ({
      ...readingState,
      history: Array.isArray(readingState.history) ? readingState.history.slice(0, 10) : []
    }),
    canEnter: getReadingAvailability,
    openPrompt: () => requestEnterReading(),
    open: () => requestEnterReading(),
    end: endReadingSession
  };

  /* =========================
     9. 初始化啟動
     ========================= */
  loadSavedReadingBg();
  updateReadingClock();

  const currentPresence = app.getPresence ? app.getPresence() : null;
  const jichuHome = !currentPresence || currentPresence.jichu?.mode === 'home';
  const yanyuHome = !currentPresence || currentPresence.yanyu?.mode === 'home';
  if (readingState.active && jichuHome && yanyuHome) {
    openReadingScreen();
  } else if (readingState.active) {
    readingState.active = false;
    saveState();
  }
})();
