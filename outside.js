(() => {
  const app = window.CabinApp;
  if (!app) {
    console.warn('outside.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 共用小工具（防複製轉碼）
     ========================= */
  const STORAGE_KEY = 'cabin_outside_state';
  const BG_DB_KEY = 'outside_bg_blob';
  const QUICK_PLACES = ['上課', '打工', '買東西', '咖啡廳', '散步', '吃飯'];

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = String(str ?? '');
    return div.innerHTML;
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return Object.assign(
        {
          active: false,
          mode: 'home',
          destination: '',
          departedAt: null,
          returnedAt: null,
          history: []
        },
        raw && typeof raw === 'object' ? raw : {}
      );
    } catch {
      return {
        active: false,
        mode: 'home',
        destination: '',
        departedAt: null,
        returnedAt: null,
        history: []
      };
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(outState));
  }

  let outState = loadState();
  let bgObjectUrl = null;
  let isOverlayOpen = false;
  let pendingCancelShouldRestoreHome = false;

  /* =========================
     2. 注入出門畫面與詢問彈窗樣式
     ========================= */
  const oldStyle = document.getElementById('outside-module-styles');
  if (oldStyle) oldStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'outside-module-styles';
  styleEl.textContent = `
    /* 出門全螢幕畫面：z-index 26（蓋過主畫面與頂部HUD，讓手機45與系統彈窗50疊在上方） */
    .out-overlay {
      position: fixed;
      inset: 0;
      z-index: 26;
      background: linear-gradient(180deg, #1b2230 0%, #10131c 100%);
      color: #f8f6f2;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "PingFang TC", "Noto Sans TC", sans-serif;
      display: none;
      flex-direction: column;
      justify-content: space-between;
      overflow: hidden;
    }

    .out-overlay.open {
      display: flex;
    }

    .out-bg {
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

    .out-bg.loaded {
      opacity: 1;
    }

    .out-scrim {
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
      background: linear-gradient(
        180deg,
        rgba(8, 10, 16, 0.46) 0%,
        rgba(8, 10, 16, 0.14) 38%,
        rgba(8, 10, 16, 0.16) 64%,
        rgba(8, 10, 16, 0.58) 100%
      );
    }

    /* 右上角低調換背景按鈕 */
    .out-bg-switch-btn {
      position: absolute;
      top: calc(14px + env(safe-area-inset-top, 0px));
      right: 14px;
      z-index: 6;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.22);
      background: rgba(18, 18, 24, 0.42);
      color: rgba(255, 255, 255, 0.86);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      transition: background 0.2s ease, transform 0.15s ease;
    }

    .out-bg-switch-btn:active {
      transform: scale(0.93);
      background: rgba(36, 36, 46, 0.65);
    }

        /* 時間縮成左上角小膠囊，地點描述移到底部按鈕正上方不擋圖 */
    .out-lock-header {
      position: static;
      margin: 0;
      padding: 0;
      pointer-events: none;
      user-select: none;
      -webkit-user-select: none;
    }

    .out-lock-date {
      display: none;
    }

    .out-lock-time {
      position: absolute;
      top: calc(14px + env(safe-area-inset-top, 0px));
      left: 14px;
      z-index: 6;
      height: 36px;
      padding: 0 13px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.22);
      background: rgba(18, 18, 24, 0.48);
      color: rgba(255, 255, 255, 0.94);
      font-size: 13px;
      font-weight: 500;
      letter-spacing: 0.06em;
      font-variant-numeric: tabular-nums;
      display: inline-flex;
      align-items: center;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }

    .out-dest-pill {
      position: absolute;
      left: 50%;
      bottom: calc(96px + env(safe-area-inset-bottom, 0px));
      transform: translateX(-50%);
      z-index: 6;
      margin: 0;
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 14px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.22);
      background: rgba(16, 18, 26, 0.52);
      color: rgba(255, 255, 255, 0.94);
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

    .out-dest-pill:active {
      transform: translateX(-50%) scale(0.96);
    }

    .out-empty-bg-hint {
      position: relative;
      z-index: 4;
      align-self: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      padding: 16px 20px;
      border-radius: 16px;
      background: rgba(16, 18, 26, 0.54);
      border: 1px solid rgba(255, 255, 255, 0.16);
      color: rgba(255, 255, 255, 0.8);
      font-size: 13px;
      text-align: center;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }

    .out-empty-bg-hint.hidden {
      display: none;
    }

    /* 最底部兩顆按鈕：手機 & 回家 */
    .out-bottom-bar {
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

    .out-action-btn {
      position: relative;
      height: 52px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.24);
      background: rgba(18, 20, 28, 0.56);
      color: #ffffff;
      font-size: 15px;
      font-weight: 500;
      font-family: inherit;
      letter-spacing: 0.1em;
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

    .out-action-btn:hover {
      background: rgba(32, 35, 48, 0.72);
    }

    .out-action-btn:active {
      transform: scale(0.96);
    }

    .out-action-btn.home-btn {
      background: rgba(229, 169, 103, 0.26);
      border-color: rgba(242, 198, 142, 0.58);
      color: #fff5e6;
    }

    .out-action-btn.home-btn:hover {
      background: rgba(229, 169, 103, 0.38);
    }

    .out-action-btn svg {
      width: 18px;
      height: 18px;
      stroke: currentColor;
      fill: none;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    /* 詢問「現在要去哪？」彈窗（疊在所有畫面之上） */
    .out-prompt-backdrop {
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

    .out-prompt-backdrop.open {
      display: flex;
    }

    .out-chip-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 12px;
    }

    .out-quick-chip {
      padding: 6px 12px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.2);
      background: rgba(255, 255, 255, 0.05);
      color: var(--warm-text, #f6ece0);
      font-size: 12px;
      font-family: inherit;
      cursor: pointer;
    }

    .out-quick-chip:hover,
    .out-quick-chip.active {
      border-color: var(--accent, #e5a967);
      background: rgba(229, 169, 103, 0.22);
    }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     3. 建立出門畫面與詢問視窗 DOM
     ========================= */
  document.getElementById('outsideSceneOverlay')?.remove();
  document.getElementById('outsidePromptModal')?.remove();

  const outsideOverlay = document.createElement('div');
  outsideOverlay.id = 'outsideSceneOverlay';
  outsideOverlay.className = 'out-overlay';
  outsideOverlay.innerHTML = `
    <img id="outBgImg" class="out-bg" src="./outside.jpg" alt="出門背景" />
    <div class="out-scrim"></div>

    <!-- 右上角換照片小按鈕 -->
    <label class="out-bg-switch-btn" title="更換出門畫面背景">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="3"/>
        <circle cx="8.5" cy="8.5" r="1.5"/>
        <path d="M21 15l-5-5L5 21"/>
      </svg>
      <input type="file" id="outQuickBgInput" accept="image/*" hidden />
    </label>

    <!-- 上方靠中：iPhone 鎖定畫面風格時間 -->
    <div class="out-lock-header">
      <div class="out-lock-date" id="outLockDate">--月--日 星期-</div>
      <div class="out-lock-time" id="outLockTime">--:--</div>
      <button class="out-dest-pill" id="outDestPill" type="button" title="點擊更改現在的位置">
        <span id="outDestText">正在外面</span>
      </button>
    </div>

    <!-- 尚未設定背景時的小提示 -->
    <div class="out-empty-bg-hint hidden" id="outEmptyBgHint">
      <div>還沒有設定出門畫面背景</div>
      <label class="btn primary" style="cursor:pointer;">
        選擇背景照片
        <input type="file" id="outEmptyBgInput" accept="image/*" hidden />
      </label>
    </div>

    <!-- 最下方兩顆按鈕：手機 & 回家 -->
    <div class="out-bottom-bar">
      <button class="out-action-btn" id="outPhoneBtn" type="button" data-phone-trigger="1">
        <svg viewBox="0 0 24 24">
          <rect x="5" y="2" width="14" height="20" rx="2.5"/>
          <line x1="12" y1="18" x2="12.01" y2="18"/>
        </svg>
        <span>手機</span>
      </button>

      <button class="out-action-btn home-btn" id="outHomeBtn" type="button">
        <svg viewBox="0 0 24 24">
          <path d="M3 10.5L12 3l9 7.5"/>
          <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/>
        </svg>
        <span>回家</span>
      </button>
    </div>
  `;

  const promptModal = document.createElement('div');
  promptModal.id = 'outsidePromptModal';
  promptModal.className = 'out-prompt-backdrop';
  promptModal.innerHTML = `
    <div class="modal-card">
      <div class="modal-header">
        <h2 class="modal-title" id="outPromptTitle">現在要去哪裡？</h2>
        <button class="close-btn" type="button" id="outPromptClose">×</button>
      </div>
      <div class="modal-body">
        <div class="out-chip-wrap" id="outQuickChips">
          ${QUICK_PLACES.map((p) => `<button class="out-quick-chip" type="button" data-place="${p}">${p}</button>`).join('')}
        </div>
        <div class="field">
          <label for="outPlaceInput">跟晏聿說一聲要去哪裡</label>
          <input class="input" id="outPlaceInput" type="text" placeholder="例如：去學校上課、去買晚餐、逛街..." />
        </div>
        <div class="row-actions" style="justify-content:flex-end; margin-top:14px;">
          <button class="btn" type="button" id="outPromptCancel">先不出門</button>
          <button class="btn primary" type="button" id="outPromptConfirm">出門</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(outsideOverlay);
  document.body.appendChild(promptModal);

  /* =========================
     4. 在主畫面「⚙ 設定」中加入出門畫面照片設定
     ========================= */
  const settingsModalBody = document.querySelector('#settingsModal .modal-body');
  if (settingsModalBody && !document.getElementById('outSettingsSection')) {
    const sec = document.createElement('div');
    sec.id = 'outSettingsSection';
    sec.className = 'section-block';
    sec.innerHTML = `
      <h3 class="section-title">出門畫面照片</h3>
      <div class="row-actions">
        <label class="btn primary" style="cursor:pointer;">
          選擇出門照片
          <input type="file" id="outSettingsBgInput" accept="image/*" hidden />
        </label>
        <button class="btn" type="button" id="outSettingsResetBg">恢復預設 (outside.jpg)</button>
      </div>
      <p class="hint-text">照片會存在瀏覽器本機資料庫裡，重整也不會不見。</p>
    `;

    const brSec = document.getElementById('brSettingsSection');
    const firstSec = settingsModalBody.querySelector('.section-block');
    const anchor = brSec || firstSec;
    if (anchor && anchor.nextSibling) {
      settingsModalBody.insertBefore(sec, anchor.nextSibling);
    } else {
      settingsModalBody.appendChild(sec);
    }
  }

  /* =========================
     5. 背景圖片讀寫（IndexedDB 永久儲存）
     ========================= */
  const outBgImg = document.getElementById('outBgImg');
  const outEmptyBgHint = document.getElementById('outEmptyBgHint');

  async function loadSavedOutsideBg() {
    try {
      const blob = await app.db.get('kv', BG_DB_KEY);
      if (blob instanceof Blob) {
        if (bgObjectUrl) URL.revokeObjectURL(bgObjectUrl);
        bgObjectUrl = URL.createObjectURL(blob);
        outBgImg.src = bgObjectUrl;
      }
    } catch (err) {
      console.warn('讀取出門背景圖失敗：', err);
    }
  }

  async function saveOutsideBgFile(file) {
    if (!file) return;
    try {
      await app.db.set('kv', file, BG_DB_KEY);
      if (bgObjectUrl) URL.revokeObjectURL(bgObjectUrl);
      bgObjectUrl = URL.createObjectURL(file);
      outBgImg.src = bgObjectUrl;
      app.showToast('出門畫面背景已更新並儲存');
    } catch {
      app.showToast('照片儲存失敗，請再試一次');
    }
  }

  outBgImg.addEventListener('load', () => {
    outBgImg.classList.add('loaded');
    outEmptyBgHint.classList.add('hidden');
  });

  outBgImg.addEventListener('error', () => {
    outBgImg.classList.remove('loaded');
    outEmptyBgHint.classList.remove('hidden');
  });

  ['outQuickBgInput', 'outEmptyBgInput', 'outSettingsBgInput'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', async (e) => {
      await saveOutsideBgFile(e.target.files?.[0]);
      e.target.value = '';
    });
  });

  document.getElementById('outSettingsResetBg')?.addEventListener('click', async () => {
    await app.db.delete('kv', BG_DB_KEY);
    if (bgObjectUrl) {
      URL.revokeObjectURL(bgObjectUrl);
      bgObjectUrl = null;
    }
    outBgImg.src = './outside.jpg';
    app.showToast('已切回預設 outside.jpg');
  });

  /* =========================
     6. 鎖屏風格時間與地點顯示同步
     ========================= */
  const outLockDate = document.getElementById('outLockDate');
  const outLockTime = document.getElementById('outLockTime');
  const outDestText = document.getElementById('outDestText');

  function updateOutsideClock() {
    const now = new Date();
    const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    outLockDate.textContent = `${now.getMonth() + 1}月${now.getDate()}日 ${weekdays[now.getDay()]}`;

    const env = app.getEnvState ? app.getEnvState() : {};
    if (env.timeMode && env.timeMode !== 'auto' && typeof env.minutes === 'number') {
      const m = ((Math.round(env.minutes) % 1440) + 1440) % 1440;
      outLockTime.textContent = `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
    } else {
      outLockTime.textContent = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    }
  }

  function updateDestinationDisplay() {
    outDestText.textContent = outState.destination ? `在外面 · ${outState.destination}` : '正在外面';
  }

  function syncPhoneBadgeOnOutside() {
    if (window.CabinPhone && typeof window.CabinPhone.syncBadges === 'function') {
      window.CabinPhone.syncBadges();
    }
  }

  /* =========================
     7. 出門、更改地點、回家流程
     ========================= */
  const outPromptTitle = document.getElementById('outPromptTitle');
  const outPlaceInput = document.getElementById('outPlaceInput');
  const outPromptCancel = document.getElementById('outPromptCancel');
  const outPromptConfirm = document.getElementById('outPromptConfirm');

  function openDestinationPrompt({ isChangingPlace = false, cancelRestoresHome = false } = {}) {
    pendingCancelShouldRestoreHome = cancelRestoresHome;
    outPromptTitle.textContent = isChangingPlace ? '改去哪裡了？' : '現在要去哪裡？';
    outPromptCancel.textContent = isChangingPlace ? '取消' : '先不出門';
    outPromptConfirm.textContent = isChangingPlace ? '更新位置' : '出門';
    outPlaceInput.value = isChangingPlace ? (outState.destination || '') : '';

    document.querySelectorAll('#outQuickChips .out-quick-chip').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.place === outPlaceInput.value);
    });

    promptModal.classList.add('open');
    setTimeout(() => outPlaceInput.focus(), 60);
  }

  function closeDestinationPrompt(wasCancelled = false) {
    promptModal.classList.remove('open');
    if (wasCancelled && pendingCancelShouldRestoreHome && !outState.active) {
      app.setJichuPresence('home', false);
    }
    pendingCancelShouldRestoreHome = false;
  }

  function openOutsideScreen() {
    isOverlayOpen = true;
    updateOutsideClock();
    updateDestinationDisplay();
    outsideOverlay.classList.add('open');
    syncPhoneBadgeOnOutside();
  }

  function closeOutsideScreen() {
    isOverlayOpen = false;
    outsideOverlay.classList.remove('open');
  }

  function departSolo(destinationText) {
    const dest = String(destinationText || '').trim() || '外面走走';
    const now = Date.now();
    const wasAlreadyOut = outState.active;

    outState.active = true;
    outState.mode = 'away';
    outState.destination = dest;

    if (!wasAlreadyOut) {
      outState.departedAt = now;
      outState.returnedAt = null;
      outState.history = [
        { destination: dest, departedAt: now, returnedAt: null },
        ...(Array.isArray(outState.history) ? outState.history : [])
      ].slice(0, 10);
    } else if (outState.history && outState.history[0] && !outState.history[0].returnedAt) {
      outState.history[0].destination = dest;
    }

    saveState();

    // 同步通知晏聿（與其他模組）：霽初出門了以及去了哪裡
    const payload = {
      active: true,
      mode: 'away',
      destination: dest,
      departedAt: outState.departedAt
    };

    if (wasAlreadyOut) {
      app.emit('outside:location_change', payload);
      app.showToast(`已更新位置：${dest}`);
    } else {
      app.emit('outside:depart', payload);
      app.showToast(`出門了（${dest}），晏聿知道了`);
    }

    openOutsideScreen();
  }

  function returnHome() {
    const now = Date.now();
    const prevDest = outState.destination || '外面';
    const prevDepartedAt = outState.departedAt;
    const durationMin = prevDepartedAt ? Math.max(1, Math.round((now - prevDepartedAt) / 60000)) : 0;

    outState.active = false;
    outState.mode = 'home';
    outState.returnedAt = now;
    if (Array.isArray(outState.history) && outState.history[0] && !outState.history[0].returnedAt) {
      outState.history[0].returnedAt = now;
    }
    saveState();

    closeOutsideScreen();

    // 如果剛才是從房間切出門的，回家就回到客廳大門
    if (window.CabinBedroom && typeof window.CabinBedroom.close === 'function') {
      try { window.CabinBedroom.close(); } catch {}
    }

    // 把霽初的燈號切回綠燈（在家），並通知晏聿已經到家
    app.setJichuPresence('home', false);
    app.emit('outside:return', {
      destination: prevDest,
      departedAt: prevDepartedAt,
      returnedAt: now,
      durationMin
    });
    app.showToast('回到小木屋了，晏聿知道你到家了');
  }

  // 快捷地點選擇
  document.getElementById('outQuickChips').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-place]');
    if (!chip) return;
    outPlaceInput.value = chip.dataset.place;
    document.querySelectorAll('#outQuickChips .out-quick-chip').forEach((c) => {
      c.classList.toggle('active', c === chip);
    });
  });

  // 確認出發／更新地點
  const handleConfirmPlace = () => {
    const dest = outPlaceInput.value.trim();
    pendingCancelShouldRestoreHome = false;
    closeDestinationPrompt(false);
    departSolo(dest);
  };

  outPromptConfirm.addEventListener('click', handleConfirmPlace);
  outPlaceInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleConfirmPlace();
    }
  });

  outPromptCancel.addEventListener('click', () => closeDestinationPrompt(true));
  document.getElementById('outPromptClose').addEventListener('click', () => closeDestinationPrompt(true));
  promptModal.addEventListener('click', (e) => {
    if (e.target === promptModal) closeDestinationPrompt(true);
  });

  // 出門畫面上的按鈕互動
  document.getElementById('outDestPill').addEventListener('click', () => {
    openDestinationPrompt({ isChangingPlace: true, cancelRestoresHome: false });
  });

  document.getElementById('outPhoneBtn').addEventListener('click', () => {
    if (window.CabinPhone && typeof window.CabinPhone.open === 'function') {
      window.CabinPhone.open();
    } else {
      app.openModule('phone', { from: 'outside' });
    }
  });

  document.getElementById('outHomeBtn').addEventListener('click', returnHome);

  /* =========================
     8. 註冊模組與對外接口（給 index.html / yanyu.js / phone.js 使用）
     ========================= */
  app.registerModule('outside', {
    title: '出門',
    open(mount, { params, close }) {
      const mode = params?.mode || app.getPresence()?.jichu?.mode || 'away';

      // 若是「跟晏聿一起出門」，之後會交給 date.js
      if (mode === 'together') {
        if (window.CabinDate && typeof window.CabinDate.open === 'function') {
          close();
          window.CabinDate.open(params);
          return;
        }
        mount.innerHTML = `
          <div class="placeholder-box">
            你和晏聿的燈號已經同步亮起粉色了。<br>
            之後接上 <code>date.js</code> 就會直接進到約會畫面。
          </div>
          <div class="row-actions" style="justify-content:center; margin-top:8px;">
            <button class="btn" type="button" id="outDateBackHomeBtn">先回小木屋</button>
          </div>
        `;
        mount.querySelector('#outDateBackHomeBtn')?.addEventListener('click', () => {
          close();
          app.setJichuPresence('home', false);
        });
        return;
      }

      // 一個人出門流程
      close();
      if (outState.active) {
        openOutsideScreen();
      } else {
        openDestinationPrompt({ isChangingPlace: false, cancelRestoresHome: true });
      }
    }
  });

  app.on('env:change', () => {
    if (isOverlayOpen) updateOutsideClock();
  });

  app.on('phone:unread_change', syncPhoneBadgeOnOutside);

  // 如果外部直接把霽初切回 home，自動收起出門畫面
  app.on('presence:change', (presence) => {
    if (presence?.jichu?.mode === 'home' && outState.active) {
      outState.active = false;
      outState.mode = 'home';
      outState.returnedAt = Date.now();
      saveState();
      closeOutsideScreen();
    }
  });

  setInterval(() => {
    if (isOverlayOpen) updateOutsideClock();
  }, 15000);

  window.CabinOutside = {
    getState: () => ({
      ...outState,
      history: Array.isArray(outState.history) ? outState.history.slice(0, 10) : []
    }),
    isOutside: () => Boolean(outState.active),
    getDestination: () => (outState.active ? outState.destination : ''),
    openPrompt: () => openDestinationPrompt({ isChangingPlace: false, cancelRestoresHome: false }),
    open: openOutsideScreen,
    returnHome
  };

  /* =========================
     9. 初始化啟動
     ========================= */
  loadSavedOutsideBg();
  updateOutsideClock();
  syncPhoneBadgeOnOutside();

  // 如果上次出門還沒按回家，重整後自動維持在出門畫面（隨時點下方「回家」即可回屋）
  const currentPresence = app.getPresence ? app.getPresence() : null;
  if (outState.active && currentPresence?.jichu?.mode === 'away') {
    openOutsideScreen();
  } else if (outState.active && currentPresence?.jichu?.mode !== 'away') {
    outState.active = false;
    saveState();
  }
})();
