(() => {
  const app = window.CabinApp;
  if (!app) {
    console.warn('chat.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 儲存鍵名與共用安全工具
     ========================= */
  const KEYS = {
    history: 'cabin_inperson_chat',
    unread: 'cabin_inperson_unread',
    events: 'cabin_yanyu_events' // 與 phone_messages.js 共用同一份重要事件記憶
  };

  const VISIBLE_STEP = 50; // 每次預設／分段載入的對話則數，避免 iPhone Safari 顯存不足
  const imgCache = new Map();

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function uid(prefix = 'ch') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatTimeHM(ts) {
    const d = new Date(ts || Date.now());
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function formatDateYMD(dateObj) {
    const d = dateObj || new Date();
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = String(str ?? '');
    return div.innerHTML;
  }

  function formatStoryHtml(text) {
    const safe = escapeHtml(text || '');
    return safe.replace(/「([^」]*)」/g, '<span class="ch-quote">「$1」</span>');
  }

  function compressImageToDataUrl(file, maxSide = 960, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('讀取圖片失敗'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('解析圖片失敗'));
        img.onload = () => {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxSide || h > maxSide) {
            if (w >= h) {
              h = Math.round((h * maxSide) / w);
              w = maxSide;
            } else {
              w = Math.round((w * maxSide) / h);
              h = maxSide;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function saveImageAsset(assetKey, dataUrl) {
    imgCache.set(assetKey, dataUrl);
    await app.db.set('kv', dataUrl, assetKey);
  }

  async function getImageAsset(assetKey) {
    if (!assetKey) return '';
    if (imgCache.has(assetKey)) return imgCache.get(assetKey);
    try {
      const val = await app.db.get('kv', assetKey);
      if (typeof val === 'string') {
        imgCache.set(assetKey, val);
        return val;
      }
    } catch {}
    return '';
  }

  async function deleteImageAsset(assetKey) {
    if (!assetKey) return;
    imgCache.delete(assetKey);
    try { await app.db.delete('kv', assetKey); } catch {}
  }

  /* =========================
     2. 場景與當面狀態感測（供大腦與對話使用）
     ========================= */
  function getSceneContext(openParams = {}) {
    const presence = app.getPresence
      ? app.getPresence()
      : { jichu: { mode: 'home', location: '小木屋' }, yanyu: { mode: 'home', location: '小木屋', activity: '' } };
    const env = app.getEnvState
      ? app.getEnvState()
      : { effectiveTime: 'afternoon', weather: 'clear', lampOn: false };

    const timeNames = { morning: '清晨', afternoon: '午後', dusk: '黃昏', night: '深夜' };
    const weatherNames = { clear: '晴朗', rain: '細雨', fog: '微霧', snow: '飄雪' };

    const inVideo = openParams.from === 'video' || Boolean(window.CabinPhone?.getVideoState?.()?.active);
    const onDate = Boolean(window.CabinDate && window.CabinDate.isOnDate && window.CabinDate.isOnDate()) || openParams.from === 'date';
    const inReading = Boolean(window.CabinReading && window.CabinReading.isActive && window.CabinReading.isActive()) || openParams.from === 'reading';
    const activeMod = app.getActiveModule ? app.getActiveModule() : null;
    const inAttic = Boolean(window.CabinAttic?.isOpen?.() || window.CabinAttic?.isActive?.() || activeMod === 'attic' || openParams.from === 'attic');
    const inGarden = Boolean(window.CabinGarden?.isOpen?.() || window.CabinGarden?.isNapping?.() || window.CabinGarden?.isReading?.() || activeMod === 'garden' || openParams.from === 'garden');
    const inBedroom = Boolean(window.CabinBedroom && window.CabinBedroom.isOpen && window.CabinBedroom.isOpen()) || openParams.from === 'bedroom';
    const inKitchen = Boolean(window.CabinKitchen?.isOpen?.() || activeMod === 'kitchen' || openParams.from === 'kitchen');
    const soloOutside = Boolean(window.CabinOutside && window.CabinOutside.isOutside && window.CabinOutside.isOutside());

    let sceneKey = 'living_room';
    let sceneLabel = '客廳';
    let activity = '';

    if (inVideo) {
      sceneKey = 'video';
      activity = openParams.activity || window.CabinPhone?.getVideoState?.()?.activity || '一起陪伴';
      sceneLabel = `視訊通話 · ${activity}`;
    } else if (onDate) {
      sceneKey = 'date';
      const dest = openParams.destination || (window.CabinDate?.getDestination ? window.CabinDate.getDestination() : '外面');
      sceneLabel = `約會中 · ${dest || '外面'}`;
      activity = `一起在「${dest || '外面'}」約會`;
    } else if (inAttic) {
      sceneKey = 'attic';
      const st = window.CabinAttic?.getState?.();
      activity = openParams.activity || (st?.active && st?.modeLabel ? `${st.modeLabel}${st.title ? `《${st.title}》` : ''}` : '');
      sceneLabel = activity ? `閣樓 · ${activity}` : '閣樓';
    } else if (inGarden) {
      sceneKey = 'garden';
      activity = openParams.activity || (window.CabinGarden?.isNapping?.() ? '吊椅小睡' : (window.CabinGarden?.isReading?.() ? (window.CabinGarden?.getState?.()?.reading?.activity || '一起讀書') : ''));
      sceneLabel = activity ? `花園 · ${activity}` : '花園';
    } else if (inReading) {
      sceneKey = 'reading';
      activity = openParams.activity || (window.CabinReading?.getActivity ? window.CabinReading.getActivity() : '一起讀書');
      sceneLabel = `閱讀區 · ${activity}`;
    } else if (inBedroom) {
      sceneKey = 'bedroom';
      sceneLabel = '房間';
      const jelly = window.CabinBedroom?.getJellyfishState ? window.CabinBedroom.getJellyfishState() : null;
      if (jelly?.isHungry) activity = '房間裡的水母肚子餓了';
    } else if (inKitchen) {
      sceneKey = 'kitchen';
      sceneLabel = '廚房';
    } else if (soloOutside) {
      sceneKey = 'outside';
      const dest = window.CabinOutside?.getDestination ? window.CabinOutside.getDestination() : '外面';
      sceneLabel = `獨自外出 · ${dest}`;
    }

    const jMode = presence.jichu?.mode || 'home';
    const yMode = presence.yanyu?.mode || 'home';
    const together = inVideo || onDate || jMode === 'together' || yMode === 'together'
      || ((jMode === 'home' || jMode === 'sleeping') && (yMode === 'home' || yMode === 'sleeping'));

    return {
      sceneKey,
      sceneLabel,
      activity,
      together,
      jichuMode: jMode,
      yanyuMode: yMode,
      jichuLocation: presence.jichu?.location || '小木屋',
      yanyuLocation: presence.yanyu?.location || '小木屋',
      yanyuActivity: presence.yanyu?.activity || '',
      timeLabel: timeNames[env.effectiveTime] || '午後',
      weatherLabel: weatherNames[env.weather] || '晴朗',
      lampOn: inBedroom
        ? Boolean(window.CabinBedroom?.isLampOn && window.CabinBedroom.isLampOn())
        : Boolean(env.lampOn)
    };
  }

  /* =========================
     3. 注入半透明漸層聊天樣式＋背景 UI 自動隱藏規則
     ========================= */
  const oldStyle = document.getElementById('chat-module-styles');
  if (oldStyle) oldStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'chat-module-styles';
  styleEl.textContent = `
    /* 開啟聊天時暫時隱藏底層所有懸浮 UI、大時間、按鈕與互動標籤，關掉聊天自動恢復 */
    body.chat-open .top-hud,
    body.chat-open .scroll-hint,
    body.chat-open .hotspot-dot,
    body.chat-open .hotspot-label,
   body.chat-open .room-door-btn,
    body.chat-open .kitchen-door-btn,
    body.chat-open .lamp-switch-btn,
    body.chat-open .br-exit-btn,
    body.chat-open .br-lamp-btn,
    body.chat-open .br-jelly-bubble,
    body.chat-open .kit-exit-btn,
    body.chat-open .kit-hs-dot,
    body.chat-open .kit-hs-label,
    body.chat-open .kit-meal-bubble,
    body.chat-open .dt-lock-header,
    body.chat-open .dt-bottom-bar,
    body.chat-open .dt-bg-switch-btn,
    body.chat-open .rd-lock-header,
    body.chat-open .rd-bottom-bar,
    body.chat-open .out-lock-header,
    body.chat-open .out-bottom-bar,
    body.chat-open .out-bg-switch-btn {
      opacity: 0 !important;
      pointer-events: none !important;
      transition: opacity 0.22s ease !important;
    }

    /* 當面聊天全螢幕半透明漸層層：z-index 38（浮在客廳/房間/閱讀室/約會之上，手機45與設定50之下） */
    .ch-overlay {
      position: fixed;
      inset: 0;
      z-index: 38;
      display: none;
      flex-direction: column;
      color: #f6ede2;
      font-family: "Noto Serif TC", "PingFang TC", "Hiragino Sans CNS", "Microsoft JhengHei", sans-serif;
      background: linear-gradient(
        0deg,
        rgba(14, 10, 8, 0.90) 0%,
        rgba(14, 10, 8, 0.74) 34%,
        rgba(14, 10, 8, 0.44) 64%,
        rgba(14, 10, 8, 0.18) 86%,
        rgba(14, 10, 8, 0.05) 100%
      );
      overflow: hidden;
    }

    .ch-overlay.open {
      display: flex;
    }

    .ch-shell {
      position: relative;
      width: 100%;
      max-width: 680px;
      height: 100dvh;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .ch-topbar {
      flex-shrink: 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding: calc(14px + env(safe-area-inset-top, 0px)) 14px 10px;
      background: linear-gradient(180deg, rgba(14, 10, 8, 0.72) 0%, rgba(14, 10, 8, 0) 100%);
      z-index: 4;
    }

    .ch-topbar-group {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }

    .ch-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 33px;
      padding: 0 12px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.2);
      background: rgba(20, 15, 12, 0.68);
      color: #f7efe5;
      font-size: 12px;
      font-family: inherit;
      letter-spacing: 0.05em;
      cursor: pointer;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      white-space: nowrap;
      transition: background 0.18s ease, border-color 0.18s ease, transform 0.15s ease;
    }

    .ch-pill:hover {
      background: rgba(38, 28, 22, 0.82);
      border-color: rgba(229, 169, 103, 0.48);
    }

    .ch-pill:active {
      transform: scale(0.95);
    }

    .ch-pill.active {
      background: rgba(229, 169, 103, 0.24);
      border-color: rgba(229, 169, 103, 0.72);
      color: #fff4e4;
    }

    .ch-pill.scene-tag {
      cursor: default;
      max-width: 52vw;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .ch-scene-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      flex-shrink: 0;
      background: #7be0a3;
      box-shadow: 0 0 8px rgba(123, 224, 163, 0.78);
    }

    .ch-scene-dot.date {
      background: #f497b6;
      box-shadow: 0 0 8px rgba(244, 151, 182, 0.85);
    }

    .ch-scene-dot.away {
      background: rgba(255, 240, 225, 0.35);
      box-shadow: none;
    }

    .ch-apart-banner {
      flex-shrink: 0;
      margin: 0 14px 6px;
      padding: 8px 12px;
      border-radius: 12px;
      border: 1px solid rgba(250, 226, 196, 0.18);
      background: rgba(24, 18, 15, 0.78);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      font-size: 12px;
      color: #dfd0be;
    }

    .ch-scroll {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      overscroll-behavior: contain;
      padding: 12px 14px 18px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .ch-load-more {
      align-self: center;
      padding: 7px 14px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.22);
      background: rgba(24, 18, 15, 0.76);
      color: #e8d8c4;
      font-size: 12px;
      font-family: inherit;
      letter-spacing: 0.04em;
      cursor: pointer;
    }

    .ch-load-more:active {
      transform: scale(0.96);
    }

    .ch-date-sep {
      align-self: center;
      padding: 3px 11px;
      border-radius: 999px;
      background: rgba(18, 14, 11, 0.68);
      border: 1px solid rgba(250, 226, 196, 0.14);
      color: rgba(245, 232, 216, 0.68);
      font-size: 11px;
      letter-spacing: 0.06em;
    }

    .ch-entry {
      display: flex;
      flex-direction: column;
      max-width: 92%;
      border-radius: 16px;
      padding: 2px;
      transition: background 0.16s ease, border-color 0.16s ease;
    }

    .ch-entry.me {
      align-self: flex-end;
      align-items: flex-end;
      max-width: 84%;
    }

    .ch-entry.yanyu {
      align-self: flex-start;
      align-items: flex-start;
      max-width: 92%;
    }

    .ch-entry.selectable {
      cursor: pointer;
      padding: 6px 8px;
      border: 1px dashed rgba(250, 226, 196, 0.24);
    }

    .ch-entry.selected {
      background: rgba(229, 169, 103, 0.22);
      border: 1px solid rgba(229, 169, 103, 0.76);
    }

    /* 移除單則氣泡的 backdrop-filter，徹底解決 iPhone Safari 長列表 GPU 顯存不足白屏閃退 */
    .ch-card {
      padding: 12px 15px;
      border-radius: 18px;
      font-size: 14px;
      line-height: 1.78;
      letter-spacing: 0.02em;
      word-break: break-word;
      white-space: pre-wrap;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.22);
    }

    .ch-entry.yanyu .ch-card {
      background: rgba(24, 18, 15, 0.84);
      border: 1px solid rgba(250, 226, 196, 0.16);
      color: rgba(242, 230, 216, 0.94);
      border-bottom-left-radius: 6px;
    }

    .ch-entry.me .ch-card {
      background: rgba(86, 60, 40, 0.84);
      border: 1px solid rgba(242, 198, 146, 0.28);
      color: #fff7ee;
      border-bottom-right-radius: 6px;
    }

    .ch-quote {
      color: #fffaf2;
      font-weight: 500;
    }

    .ch-photo {
      max-width: 230px;
      max-height: 250px;
      border-radius: 14px;
      display: block;
      margin-bottom: 6px;
      object-fit: cover;
      cursor: pointer;
      border: 1px solid rgba(250, 226, 196, 0.2);
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
    }

    .ch-meta {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 10px;
      color: rgba(245, 232, 216, 0.56);
      margin-top: 4px;
      padding: 0 5px;
      font-variant-numeric: tabular-nums;
    }

    .ch-del-btn {
      background: transparent;
      border: none;
      color: rgba(243, 178, 168, 0.78);
      font-size: 10px;
      font-family: inherit;
      cursor: pointer;
      padding: 0;
    }

    .ch-del-btn:hover {
      color: #ffb2a6;
    }

    .ch-regen-btn {
      background: transparent;
      border: none;
      color: rgba(229, 169, 103, 0.85);
      font-size: 10px;
      font-family: inherit;
      cursor: pointer;
      padding: 0;
    }

    .ch-regen-btn:hover {
      color: #ffe3b8;
    }

    .ch-typing {
      align-self: flex-start;
      padding: 9px 14px;
      border-radius: 16px;
      background: rgba(24, 18, 15, 0.78);
      border: 1px solid rgba(250, 226, 196, 0.14);
      color: rgba(245, 232, 216, 0.76);
      font-size: 12px;
      letter-spacing: 0.05em;
    }

    .ch-bottom {
      flex-shrink: 0;
      padding: 8px 12px calc(12px + env(safe-area-inset-bottom, 0px));
      background: linear-gradient(0deg, rgba(12, 9, 7, 0.94) 0%, rgba(12, 9, 7, 0.68) 72%, rgba(12, 9, 7, 0) 100%);
    }

    .ch-pending-img {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      margin-bottom: 8px;
      border-radius: 13px;
      background: rgba(28, 21, 17, 0.88);
      border: 1px solid rgba(250, 226, 196, 0.18);
    }

    .ch-pending-img img {
      width: 48px;
      height: 48px;
      border-radius: 9px;
      object-fit: cover;
    }

    .ch-input-row {
      display: flex;
      align-items: flex-end;
      gap: 8px;
    }

    .ch-textarea {
      flex: 1;
      min-height: 42px;
      max-height: 118px;
      padding: 10px 13px;
      border-radius: 20px;
      border: 1px solid rgba(250, 226, 196, 0.22);
      background: rgba(24, 18, 14, 0.82);
      color: #faf3ea;
      font-size: 14px;
      font-family: inherit;
      line-height: 1.45;
      resize: none;
      outline: none;
    }

    .ch-textarea:focus {
      border-color: rgba(229, 169, 103, 0.72);
    }

    .ch-icon-action {
      height: 42px;
      padding: 0 12px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.22);
      background: rgba(24, 18, 14, 0.82);
      color: #f6ece0;
      font-size: 12px;
      font-family: inherit;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
    }

    .ch-icon-action.send {
      background: rgba(229, 169, 103, 0.28);
      border-color: rgba(229, 169, 103, 0.75);
      color: #fff5e6;
      padding: 0 16px;
      font-weight: 500;
    }

    .ch-icon-action:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .ch-select-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px 10px;
      padding: 10px 13px;
      border-radius: 16px;
      background: rgba(28, 20, 16, 0.94);
      border: 1px solid rgba(229, 169, 103, 0.65);
    }

    .ch-select-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
      margin-left: auto;
    }

    .ch-submodal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 56;
      background: rgba(10, 7, 5, 0.72);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }

    .ch-submodal-backdrop.open {
      display: flex;
    }

    .ch-ev-card {
      padding: 12px;
      border-radius: 13px;
      background: rgba(16, 12, 9, 0.58);
      border: 1px solid rgba(250, 226, 196, 0.14);
      margin-bottom: 10px;
    }

    .ch-ev-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 11px;
      color: var(--warm-muted, #c6b5a2);
      margin-bottom: 6px;
    }

    .ch-zoom-img {
      width: 100%;
      max-height: 70dvh;
      object-fit: contain;
      border-radius: 12px;
      display: block;
    }

    .ch-btn-badge {
      position: absolute;
      top: -5px;
      right: -4px;
      min-width: 18px;
      height: 18px;
      padding: 0 5px;
      border-radius: 999px;
      background: #d97a6c;
      color: #fff;
      font-size: 10px;
      font-weight: 600;
      line-height: 18px;
      text-align: center;
      display: none;
      pointer-events: none;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
    }

    .ch-btn-badge.show {
      display: inline-block;
    }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     4. 建立 DOM 結構
     ========================= */
  document.getElementById('inPersonChatOverlay')?.remove();
  document.getElementById('chatSubModal')?.remove();

  const chatOverlay = document.createElement('div');
  chatOverlay.id = 'inPersonChatOverlay';
  chatOverlay.className = 'ch-overlay';
  chatOverlay.innerHTML = `<div class="ch-shell" id="chShell"></div>`;

  const subModal = document.createElement('div');
  subModal.id = 'chatSubModal';
  subModal.className = 'ch-submodal-backdrop';
  subModal.innerHTML = `
    <div class="modal-card">
      <div class="modal-header">
        <h2 class="modal-title" id="chSubModalTitle">標題</h2>
        <button class="close-btn" type="button" id="chSubModalClose">×</button>
      </div>
      <div class="modal-body" id="chSubModalBody"></div>
    </div>
  `;

  document.body.appendChild(chatOverlay);
  document.body.appendChild(subModal);

  const chShell = document.getElementById('chShell');
  const chSubModalTitle = document.getElementById('chSubModalTitle');
  const chSubModalBody = document.getElementById('chSubModalBody');

  function openSubModal(title, renderFn) {
    chSubModalTitle.textContent = title;
    chSubModalBody.innerHTML = '';
    renderFn(chSubModalBody);
    subModal.classList.add('open');
  }

  function closeSubModal() {
    subModal.classList.remove('open');
  }

  document.getElementById('chSubModalClose').addEventListener('click', closeSubModal);
  subModal.addEventListener('click', (e) => {
    if (e.target === subModal) closeSubModal();
  });

  /* =========================
     5. 資料與狀態管理
     ========================= */
  const DEFAULT_HISTORY = [
    {
      id: 'ch_welcome',
      sender: 'yanyu',
      text: '屋裡的暖燈正靜靜亮著，我放下手裡的書抬頭看向你，朝你微微偏了偏頭。\n\n「過來了？有什麼想說的，或者只是想待一會兒都可以。」',
      imageKey: '',
      scene: '客廳',
      time: Date.now() - 60000
    }
  ];

  let isChatOpen = false;
  let currentParams = {};
  let renderSeq = 0;
  let unreadCount = Number(localStorage.getItem(KEYS.unread) || 0) || 0;
  let lastTypingAt = 0;

  let ui = {
    selectMode: false,
    rangeStart: null,
    rangeEnd: null,
    sending: false,
    summarizing: false,
    pendingImageDataUrl: '',
    visibleLimit: VISIBLE_STEP
  };

  function getHistory() {
    const raw = loadJSON(KEYS.history, null);
    if (Array.isArray(raw)) return raw;
    saveJSON(KEYS.history, DEFAULT_HISTORY);
    return DEFAULT_HISTORY.slice();
  }

  function saveHistory(list) {
    saveJSON(KEYS.history, list);
  }

  function getImportantEvents() {
    const list = loadJSON(KEYS.events, []);
    return Array.isArray(list) ? list : [];
  }

  function saveImportantEvents(list) {
    saveJSON(KEYS.events, list);
    app.emit('yanyu:events_change', list);
  }

  function getSelectedBounds() {
    if (ui.rangeStart === null || ui.rangeEnd === null) {
      return { min: -1, max: -1, count: 0 };
    }
    const min = Math.min(ui.rangeStart, ui.rangeEnd);
    const max = Math.max(ui.rangeStart, ui.rangeEnd);
    return { min, max, count: max - min + 1 };
  }

  function syncChatUnreadBadges() {
    if (typeof app.setUnreadCount === 'function') {
      app.setUnreadCount(unreadCount);
    }
    ['rdChatBtn', 'dtChatBtn'].forEach((btnId) => {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      let badge = btn.querySelector(':scope > .ch-btn-badge');
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'ch-btn-badge';
        btn.appendChild(badge);
      }
      badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
      badge.classList.toggle('show', unreadCount > 0);
    });
  }

  function setChatUnreadCount(n) {
    unreadCount = Math.max(0, Number(n) || 0);
    localStorage.setItem(KEYS.unread, String(unreadCount));
    syncChatUnreadBadges();
    app.emit('chat:unread_change', { unreadCount });
  }

  /* =========================
     6. 共用「晏聿的重要事件記錄」編輯器
     ========================= */
  function openMemoryEditor() {
    openSubModal('晏聿的重要事件記錄', (body) => {
      const renderEditor = () => {
        const events = getImportantEvents();
        const sourceMap = {
          chat: '來自當面聊天',
          messages: '來自手機訊息',
          manual: '手動新增',
          yanyu: '晏聿記下'
        };

        body.innerHTML = `
          <div class="section-block">
            <h3 class="section-title">手動新增重要事件</h3>
            <textarea class="input" id="chNewMemInput" rows="2" placeholder="寫下想讓晏聿記住的事..." style="resize:vertical;"></textarea>
            <div class="row-actions" style="justify-content:flex-end; margin-top:8px;">
              <button class="btn primary" type="button" id="chAddMemBtn">存入記憶</button>
            </div>
          </div>

          <div>
            ${events.length === 0
              ? '<div class="hint-text" style="text-align:center; padding:16px 0;">還沒有重要事件記錄。<br>點聊天右上角「儲存」挑選一段對話，就能整理存進這裡（與手機訊息共用）。</div>'
              : events.map((ev) => `
                <div class="ch-ev-card">
                  <div class="ch-ev-head">
                    <span>${escapeHtml(ev.date || '')} · ${escapeHtml(sourceMap[ev.source] || '重要事件')}</span>
                    <button class="btn danger" type="button" data-mem-del="${ev.id}" style="padding:3px 8px; font-size:11px;">刪除</button>
                  </div>
                  <textarea class="input" rows="2" data-mem-ta="${ev.id}" style="resize:vertical;"></textarea>
                  <div class="row-actions" style="justify-content:flex-end; margin-top:6px;">
                    <button class="btn" type="button" data-mem-save="${ev.id}" style="padding:4px 10px; font-size:12px;">儲存修改</button>
                  </div>
                </div>
              `).join('')}
          </div>
        `;

        events.forEach((ev) => {
          const ta = body.querySelector(`[data-mem-ta="${ev.id}"]`);
          if (ta) ta.value = ev.summary || '';
        });

        body.querySelector('#chAddMemBtn').addEventListener('click', () => {
          const txt = body.querySelector('#chNewMemInput').value.trim();
          if (!txt) {
            app.showToast('請先輸入內容');
            return;
          }
          const next = getImportantEvents();
          next.unshift({
            id: uid('evt'),
            date: formatDateYMD(new Date()),
            summary: txt,
            source: 'manual',
            createdAt: Date.now()
          });
          saveImportantEvents(next);
          app.showToast('已加入重要事件記錄');
          renderEditor();
        });

        body.querySelectorAll('[data-mem-save]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.memSave;
            const ta = body.querySelector(`[data-mem-ta="${id}"]`);
            if (!ta) return;
            const next = getImportantEvents();
            const target = next.find((x) => x.id === id);
            if (target) {
              target.summary = ta.value.trim();
              saveImportantEvents(next);
              app.showToast('已儲存修改');
            }
          });
        });

        body.querySelectorAll('[data-mem-del]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.memDel;
            const next = getImportantEvents().filter((x) => x.id !== id);
            saveImportantEvents(next);
            app.showToast('已刪除該事件');
            renderEditor();
          });
        });
      };

      renderEditor();
    });
  }

  /* =========================
     7. 區間對話：整理存入記憶 ＆ 一鍵批次刪除
     ========================= */
  async function summarizeSelectedRange() {
    const { min, max } = getSelectedBounds();
    const list = getHistory();
    if (min < 0 || max < min || max >= list.length) return;

    const slice = list.slice(min, max + 1);
    const transcript = slice
      .map((m) => {
        const who = m.sender === 'me' ? '霽初' : '晏聿';
        const imgNote = m.imageKey ? '[給他看了一張照片]' : '';
        return `${who}：${[imgNote, m.text || ''].filter(Boolean).join(' ')}`;
      })
      .join('\n');

    let summary = '';
    let usedFallback = false;
    if (window.CabinYanyu && typeof window.CabinYanyu.summarizeEvent === 'function') {
      try {
        summary = await window.CabinYanyu.summarizeEvent(transcript);
      } catch (err) {
        console.warn('CabinYanyu.summarizeEvent 失敗：', err);
      }
    }

    if (!summary && app.getApiConfig && app.getApiConfig().apiKey) {
      try {
        summary = await app.callAI({
          systemPrompt: '請把以下霽初與晏聿的當面相處對話片段，整理成一到兩句簡潔、保留重點與情感細節的「重要事件備忘」（不要條列、不要超過 80 字），之後會放進晏聿的長期記憶裡。',
          messages: [{ role: 'user', content: transcript }],
          temperature: 0.35
        });
      } catch (err) {
        console.warn('整理記憶 API 呼叫失敗：', err);
      }
    }

    if (!summary) {
      usedFallback = true;
      const joined = slice.map((m) => m.text || (m.imageKey ? '[分享照片]' : '')).filter(Boolean).join('；');
      summary = joined.length > 76 ? `${joined.slice(0, 76)}...` : (joined || '兩人聊了一會兒天。');
    }

    const next = getImportantEvents();
    next.unshift({
      id: uid('evt'),
      date: formatDateYMD(new Date()),
      summary: String(summary).trim(),
      source: 'chat',
      createdAt: Date.now()
    });
    saveImportantEvents(next);

    ui.selectMode = false;
    ui.rangeStart = null;
    ui.rangeEnd = null;
    app.showToast(usedFallback ? '整理失敗，先把原句暫存起來了，可以在編輯器裡自己修改' : '已整理成重要事件並存進記憶');

    await renderChat(false);
    openMemoryEditor();
  }

  async function deleteSelectedRange() {
    const { min, max, count } = getSelectedBounds();
    const list = getHistory();
    if (min < 0 || max < min || max >= list.length || count <= 0) return;

    const ok = window.confirm(`確定要刪除 #${min + 1} ～ #${max + 1}（共 ${count} 段）對話嗎？刪除後無法復原。`);
    if (!ok) return;

    const removed = list.splice(min, count);
    saveHistory(list);

    for (const item of removed) {
      if (item && item.imageKey) {
        await deleteImageAsset(item.imageKey);
      }
    }

    ui.selectMode = false;
    ui.rangeStart = null;
    ui.rangeEnd = null;
    app.showToast(`已刪除 ${removed.length} 段對話`);
    await renderChat(false);
  }

  /* =========================
     8. 呼叫晏聿大腦（支援圖片辨識）
     ========================= */
  async function callVisionFallback({ systemPrompt, history, latestImageDataUrl }) {
    const cfg = app.getApiConfig ? app.getApiConfig() : {};
    if (!cfg || !cfg.apiKey) return '';

    if (!latestImageDataUrl) {
      return await app.callAI({
        systemPrompt,
        messages: history.map((m) => ({
          role: m.sender === 'me' ? 'user' : 'assistant',
          content: [m.imageKey ? '[遞給他看了一張照片]' : '', m.text || ''].filter(Boolean).join(' ')
        })),
        temperature: 0.88
      });
    }

    if (cfg.provider === 'gemini') {
      const match = latestImageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      const mimeType = match ? match[1] : 'image/jpeg';
      const base64Data = match ? match[2] : '';

      const contents = history.map((m, idx) => {
        const isLastUser = idx === history.length - 1 && m.sender === 'me';
        const parts = [];
        if (isLastUser && base64Data) {
          parts.push({ inline_data: { mime_type: mimeType, data: base64Data } });
        }
        const textBody = m.text || (isLastUser ? '（我把這張照片遞到你面前給你看）' : (m.imageKey ? '[分享了一張照片]' : ''));
        if (textBody) parts.push({ text: textBody });
        return { role: m.sender === 'me' ? 'user' : 'model', parts };
      });

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.88 }
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
      return (data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '').trim();
    } else {
      const endpoint = `${(cfg.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '')}/chat/completions`;
      const messages = [{ role: 'system', content: systemPrompt }];
      history.forEach((m, idx) => {
        const isLastUser = idx === history.length - 1 && m.sender === 'me';
        if (isLastUser && latestImageDataUrl) {
          messages.push({
            role: 'user',
            content: [
              { type: 'text', text: m.text || '（我把這張照片遞給你看看）' },
              { type: 'image_url', image_url: { url: latestImageDataUrl } }
            ]
          });
        } else {
          messages.push({
            role: m.sender === 'me' ? 'user' : 'assistant',
            content: [m.imageKey ? '[分享了一張照片]' : '', m.text || ''].filter(Boolean).join(' ')
          });
        }
      });

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${cfg.apiKey}`
        },
        body: JSON.stringify({ model: cfg.model, messages, temperature: 0.88 })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
      return (data?.choices?.[0]?.message?.content || '').trim();
    }
  }

  async function requestYanyuInPersonReply(userText, imageDataUrl, ctx) {
    const recentHistory = getHistory().slice(-14);

    if (window.CabinYanyu && typeof window.CabinYanyu.replyToInPersonChat === 'function') {
      const reply = await window.CabinYanyu.replyToInPersonChat({
        text: userText,
        imageDataUrl,
        history: recentHistory,
        sceneContext: ctx
      });
      return reply ? String(reply).trim() : '';
    }

    const cfg = app.getApiConfig ? app.getApiConfig() : {};
    if (cfg && cfg.apiKey) {
      const memText = getImportantEvents()
        .slice(0, 8)
        .map((e) => `- ${e.date}：${e.summary}`)
        .join('\n');

      const systemPrompt = [
        '你是晏聿，35歲，霽初（24歲）的年上伴侶，溫柔引導、理性高情商、細膩且有生活感，禁止霸道或說教。',
        '你們現在正處於面對面相處的劇情對話模式，請用第一人稱「我」回覆。',
        '文筆要求：自然連貫、有畫面感與動作細節，將心理/動作描寫與「」對話穿插，段落保持呼吸感與留白，避免誇張戲劇化或客服語氣。',
        `目前情境：場景在「${ctx.sceneLabel}」，時間為${ctx.timeLabel}，窗外天氣${ctx.weatherLabel}，屋內燈光${ctx.lampOn ? '開著暖燈' : '偏暗'}。${ctx.activity ? `目前活動：${ctx.activity}。` : ''}`,
        `你們的位置：霽初在「${ctx.jichuLocation}」，晏聿在「${ctx.yanyuLocation}」。`,
        `重要記憶：\n${memText || '暫無'}`
      ].join('\n');

      const reply = await callVisionFallback({
        systemPrompt,
        history: recentHistory,
        latestImageDataUrl: imageDataUrl
      });
      if (reply) return reply;
    }

    if (imageDataUrl) {
      return '我微微傾身湊近看了看你遞過來的畫面，目光停了兩秒才抬眼看你。\n\n「這個挺有意思的。等右上角設定好 API Key 並接上 yanyu.js，我就能真的細看你想分享給我的東西了。」';
    }
    return '我放下手邊的事轉向你，語氣放得很緩。\n\n「我在聽呢。等右上角設定好 API Key 並接上 yanyu.js，我就能照著你現在所在的位置好好陪你說話了。」';
  }

  /* =========================
     9. 局部更新工具（避免跳回最上面與洗掉草稿）
     ========================= */
  function renderApartBannerHtml(ctx) {
    if (ctx.together) return '';
    return `
      <div class="ch-apart-banner">
        <span>目前你們不在同一個地方（你在「${escapeHtml(ctx.jichuLocation)}」，晏聿在「${escapeHtml(ctx.yanyuLocation)}」），他會優先用手機傳訊息給你。</span>
        <button class="btn" type="button" id="chJumpPhoneMsg" style="padding:4px 9px; font-size:11px; flex-shrink:0;">開手機訊息</button>
      </div>
    `;
  }

  function bindApartBannerEvents() {
    chShell.querySelector('#chJumpPhoneMsg')?.addEventListener('click', () => {
      closeChat();
      if (window.CabinPhone && typeof window.CabinPhone.open === 'function') {
        window.CabinPhone.open('messages');
      } else {
        app.openModule('phone', { app: 'messages' });
      }
    });
  }

  function refreshSceneHeader() {
    if (!isChatOpen) return;
    const ctx = getSceneContext(currentParams);
    const dotClass = ctx.sceneKey === 'date' ? 'date' : (ctx.together ? '' : 'away');
    const dotEl = chShell.querySelector('#chSceneDot');
    const lblEl = chShell.querySelector('#chSceneLabel');
    const apartWrap = chShell.querySelector('#chApartWrap');
    if (dotEl) dotEl.className = `ch-scene-dot ${dotClass}`;
    if (lblEl) lblEl.textContent = ctx.sceneLabel;
    if (apartWrap) {
      apartWrap.innerHTML = renderApartBannerHtml(ctx);
      bindApartBannerEvents();
    }
  }

  function syncSelectionUI() {
    const bounds = getSelectedBounds();
    const scrollArea = chShell.querySelector('#chScrollArea');
    if (scrollArea) {
      scrollArea.querySelectorAll('.ch-entry[data-ch-idx]').forEach((el) => {
        const idx = Number(el.dataset.chIdx);
        const selected = ui.selectMode && bounds.min >= 0 && idx >= bounds.min && idx <= bounds.max;
        el.classList.toggle('selected', selected);
      });
    }

    const infoEl = chShell.querySelector('#chSelectInfo');
    if (infoEl) {
      infoEl.textContent = bounds.count > 0
        ? `已選 #${bounds.min + 1} ～ #${bounds.max + 1}（共 ${bounds.count} 段）`
        : '先點起始那段，再點結束那段';
    }

    const saveBtn = chShell.querySelector('#chSaveRangeBtn');
    if (saveBtn) {
      saveBtn.disabled = bounds.count === 0 || ui.summarizing;
      saveBtn.textContent = ui.summarizing ? '整理中...' : '存進記憶';
    }

    const delBtn = chShell.querySelector('#chDeleteRangeBtn');
    if (delBtn) {
      delBtn.disabled = bounds.count === 0 || ui.summarizing;
      delBtn.textContent = bounds.count > 0 ? `刪除 (${bounds.count})` : '刪除';
    }
  }

  /* =========================
     10. 主畫面渲染（支援分段載入與鎖定捲動位置）
     ========================= */
  async function renderChat(arg = true) {
    const opts = typeof arg === 'object' && arg !== null
      ? arg
      : { scrollToBottom: Boolean(arg) };
    const scrollToBottom = Boolean(opts.scrollToBottom);
    const keepBottomOffset = Boolean(opts.keepBottomOffset);

    const currentSeq = ++renderSeq;
    const list = getHistory();
    const ctx = getSceneContext(currentParams);
    const bounds = getSelectedBounds();
    const startIdx = Math.max(0, list.length - ui.visibleLimit);

    // 重繪前記住原本的捲動位置與輸入草稿
    const prevScroll = chShell.querySelector('#chScrollArea');
    const savedScrollTop = prevScroll ? prevScroll.scrollTop : null;
    const savedDistFromBottom = prevScroll ? (prevScroll.scrollHeight - prevScroll.scrollTop) : null;
    const wasNearBottom = prevScroll
      ? (prevScroll.scrollHeight - prevScroll.scrollTop - prevScroll.clientHeight) < 80
      : false;
    const prevInput = chShell.querySelector('#chTextInput');
    const savedDraft = prevInput ? prevInput.value : '';

    const dotClass = ctx.sceneKey === 'date' ? 'date' : (ctx.together ? '' : 'away');

    chShell.innerHTML = `
      <div class="ch-topbar">
        <div class="ch-topbar-group">
          <span class="ch-pill scene-tag">
            <span class="ch-scene-dot ${dotClass}" id="chSceneDot"></span>
            <span id="chSceneLabel">${escapeHtml(ctx.sceneLabel)}</span>
          </span>
        </div>

        <div class="ch-topbar-group">
          <button class="ch-pill ${ui.selectMode ? 'active' : ''}" type="button" id="chToggleSelect">
            ${ui.selectMode ? '取消' : '儲存'}
          </button>
          <button class="ch-pill" type="button" id="chOpenMemory">記憶</button>
          <button class="ch-pill" type="button" id="chCloseBtn">收起</button>
        </div>
      </div>

      <div id="chApartWrap">${renderApartBannerHtml(ctx)}</div>

      <div class="ch-scroll" id="chScrollArea"></div>

      <div class="ch-bottom">
        ${ui.selectMode ? `
          <div class="ch-select-bar">
            <div id="chSelectInfo" style="font-size:12px; color:#f5e9da;">
              ${bounds.count > 0
                ? `已選 #${bounds.min + 1} ～ #${bounds.max + 1}（共 ${bounds.count} 段）`
                : '先點起始那段，再點結束那段'}
            </div>
            <div class="ch-select-actions">
              <button class="btn danger" type="button" id="chDeleteRangeBtn" style="padding:7px 11px; font-size:12px;" ${bounds.count === 0 || ui.summarizing ? 'disabled' : ''}>
                ${bounds.count > 0 ? `刪除 (${bounds.count})` : '刪除'}
              </button>
              <button class="btn primary" type="button" id="chSaveRangeBtn" style="padding:7px 13px; font-size:12px;" ${bounds.count === 0 || ui.summarizing ? 'disabled' : ''}>
                ${ui.summarizing ? '整理中...' : '存進記憶'}
              </button>
            </div>
          </div>
        ` : `
          ${ui.pendingImageDataUrl ? `
            <div class="ch-pending-img">
              <img src="${ui.pendingImageDataUrl}" alt="準備給晏聿看的照片" />
              <div style="flex:1; font-size:12px; color:#d8c7b4;">準備遞給晏聿看，可以附一句話或直接送出</div>
              <button class="btn danger" type="button" id="chRemovePendingImg" style="padding:4px 9px; font-size:11px;">移除</button>
            </div>
          ` : ''}

          <div class="ch-input-row">
            <label class="ch-icon-action" title="給晏聿看照片">
              ＋看圖
              <input type="file" id="chPhotoInput" accept="image/*" hidden />
            </label>
            <textarea class="ch-textarea" id="chTextInput" rows="1" placeholder="對晏聿說點什麼，或描寫你的動作..." ${ui.sending ? 'disabled' : ''}></textarea>
            <button class="ch-icon-action send" type="button" id="chSendBtn" ${ui.sending ? 'disabled' : ''}>
              ${ui.sending ? '...' : '說話'}
            </button>
          </div>
        `}
      </div>
    `;

    chShell.querySelector('#chCloseBtn').addEventListener('click', closeChat);
    chShell.querySelector('#chOpenMemory').addEventListener('click', openMemoryEditor);
    chShell.querySelector('#chToggleSelect').addEventListener('click', () => {
      ui.selectMode = !ui.selectMode;
      ui.rangeStart = null;
      ui.rangeEnd = null;
      renderChat(false);
    });
    bindApartBannerEvents();

    const scrollArea = chShell.querySelector('#chScrollArea');

    if (startIdx > 0) {
      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = 'ch-load-more';
      moreBtn.textContent = `載入更早的對話（還有 ${startIdx} 則）`;
      moreBtn.addEventListener('click', () => {
        ui.visibleLimit += VISIBLE_STEP;
        renderChat({ scrollToBottom: false, keepBottomOffset: true });
      });
      scrollArea.appendChild(moreBtn);
    }

    let lastDateStr = '';

    for (let i = startIdx; i < list.length; i++) {
      const item = list[i];
      const dStr = formatDateYMD(new Date(item.time || Date.now()));
      if (dStr !== lastDateStr) {
        lastDateStr = dStr;
        const sep = document.createElement('div');
        sep.className = 'ch-date-sep';
        sep.textContent = dStr === formatDateYMD(new Date()) ? '今天' : dStr;
        scrollArea.appendChild(sep);
      }

      const isSelected = ui.selectMode && bounds.min >= 0 && i >= bounds.min && i <= bounds.max;
      const entry = document.createElement('div');
      entry.dataset.chIdx = String(i);
      entry.className = [
        'ch-entry',
        item.sender === 'me' ? 'me' : 'yanyu',
        ui.selectMode ? 'selectable' : '',
        isSelected ? 'selected' : ''
      ].filter(Boolean).join(' ');

      let photoSrc = '';
      if (item.imageKey) {
        photoSrc = await getImageAsset(item.imageKey);
        if (renderSeq !== currentSeq) return;
      }

      const canRegen = !ui.selectMode
        && !ui.sending
        && i === list.length - 1
        && item.sender === 'yanyu'
        && item.id !== 'ch_welcome'
        && i > 0
        && list[i - 1]?.sender === 'me';

      entry.innerHTML = `
        ${photoSrc ? `<img class="ch-photo" src="${photoSrc}" alt="分享的照片" loading="lazy" decoding="async" />` : ''}
        ${item.text ? `<div class="ch-card">${formatStoryHtml(item.text)}</div>` : ''}
        <div class="ch-meta">
          <span>#${i + 1} · ${formatTimeHM(item.time)}${item.scene ? ` · ${escapeHtml(item.scene)}` : ''}</span>
          ${canRegen ? `<button class="ch-regen-btn" type="button" data-regen-ch="${item.id}">重跑</button>` : ''}
          ${!ui.selectMode ? `<button class="ch-del-btn" type="button" data-del-ch="${item.id}">刪除</button>` : ''}
        </div>
      `;

      if (ui.selectMode) {
        entry.addEventListener('click', () => {
          if (ui.summarizing) return;
          if (ui.rangeStart === null) {
            ui.rangeStart = i;
            ui.rangeEnd = i;
          } else if (ui.rangeStart === ui.rangeEnd && i !== ui.rangeStart) {
            ui.rangeEnd = i;
          } else {
            ui.rangeStart = i;
            ui.rangeEnd = i;
          }
          syncSelectionUI();
        });
      } else if (photoSrc) {
        entry.querySelector('.ch-photo')?.addEventListener('click', () => {
          openSubModal('查看照片', (body) => {
            body.innerHTML = `<img class="ch-zoom-img" src="${photoSrc}" alt="照片大圖" />`;
          });
        });
      }

      scrollArea.appendChild(entry);
    }

    if (ui.sending) {
      const typing = document.createElement('div');
      typing.className = 'ch-typing';
      typing.textContent = '晏聿正在看著你思考...';
      scrollArea.appendChild(typing);
    }

    // 還原捲動位置
    const restoreScroll = () => {
      if (keepBottomOffset && savedDistFromBottom !== null) {
        scrollArea.scrollTop = Math.max(0, scrollArea.scrollHeight - savedDistFromBottom);
      } else if (scrollToBottom || (wasNearBottom && savedScrollTop !== null)) {
        scrollArea.scrollTop = scrollArea.scrollHeight;
      } else if (savedScrollTop !== null) {
        scrollArea.scrollTop = savedScrollTop;
      }
    };
    restoreScroll();
    requestAnimationFrame(restoreScroll);

    if (ui.selectMode) {
      chShell.querySelector('#chSaveRangeBtn')?.addEventListener('click', async () => {
        const curBounds = getSelectedBounds();
        if (curBounds.count === 0 || ui.summarizing) return;
        ui.summarizing = true;
        syncSelectionUI();
        try {
          await summarizeSelectedRange();
        } finally {
          ui.summarizing = false;
        }
      });

      chShell.querySelector('#chDeleteRangeBtn')?.addEventListener('click', async () => {
        if (ui.summarizing) return;
        await deleteSelectedRange();
      });
      return;
    }

    scrollArea.querySelectorAll('[data-del-ch]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = btn.dataset.delCh;
        const cur = getHistory();
        const idx = cur.findIndex((x) => x.id === id);
        if (idx < 0) return;
        const [removed] = cur.splice(idx, 1);
        saveHistory(cur);
        if (removed.imageKey) {
          await deleteImageAsset(removed.imageKey);
        }
        app.showToast('已刪除這段對話');
        renderChat(false);
      });
    });

    scrollArea.querySelectorAll('[data-regen-ch]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (ui.sending) return;
        const id = btn.dataset.regenCh;
        const cur = getHistory();
        const idx = cur.length - 1;
        if (idx < 1 || cur[idx].id !== id || cur[idx].sender !== 'yanyu') return;

        const prevMe = cur[idx - 1];
        if (!prevMe || prevMe.sender !== 'me') return;

        const backup = cur.pop();
        saveHistory(cur);

        const prevImgUrl = prevMe.imageKey ? await getImageAsset(prevMe.imageKey) : '';
        const latestCtx = getSceneContext(currentParams);
        ui.sending = true;
        await renderChat(true);

        let renderedByReceive = false;
        try {
          const reply = await requestYanyuInPersonReply(prevMe.text || '', prevImgUrl, latestCtx);
          ui.sending = false;
          if (reply) {
            renderedByReceive = isChatOpen;
            receiveYanyuSpeech({
              text: reply,
              scene: backup.scene || latestCtx.sceneLabel,
              markUnread: true
            });
          } else {
            const restore = getHistory();
            restore.push(backup);
            saveHistory(restore);
            app.showToast('重跑沒有取得新回覆，已保留原本這則');
          }
        } catch (err) {
          const restore = getHistory();
          restore.push(backup);
          saveHistory(restore);
          app.showToast(`重跑失敗（已保留原回覆）：${err.message}`);
        } finally {
          ui.sending = false;
          if (isChatOpen && !renderedByReceive) renderChat(true);
        }
      });
    });

    chShell.querySelector('#chRemovePendingImg')?.addEventListener('click', () => {
      ui.pendingImageDataUrl = '';
      renderChat(false);
    });

    chShell.querySelector('#chPhotoInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        ui.pendingImageDataUrl = await compressImageToDataUrl(file, 960, 0.82);
        renderChat(true);
      } catch {
        app.showToast('照片讀取失敗');
      } finally {
        e.target.value = '';
      }
    });

    const textInput = chShell.querySelector('#chTextInput');
    if (savedDraft && !ui.sending) {
      textInput.value = savedDraft;
      textInput.style.height = 'auto';
      textInput.style.height = `${Math.min(118, textInput.scrollHeight)}px`;
    }
    textInput.addEventListener('input', () => {
      lastTypingAt = Date.now();
      textInput.style.height = 'auto';
      textInput.style.height = `${Math.min(118, textInput.scrollHeight)}px`;
    });
    textInput.addEventListener('compositionstart', () => {
      lastTypingAt = Date.now();
    });

    const handleSend = async () => {
      if (ui.sending) return;
      const text = textInput.value.trim();
      const pendingUrl = ui.pendingImageDataUrl;
      if (!text && !pendingUrl) return;

      let imageKey = '';
      if (pendingUrl) {
        imageKey = `chat_img_${uid('img')}`;
        await saveImageAsset(imageKey, pendingUrl);
        ui.pendingImageDataUrl = '';
      }

      const latestCtx = getSceneContext(currentParams);
      const myEntry = {
        id: uid('ch'),
        sender: 'me',
        text,
        imageKey,
        scene: latestCtx.sceneLabel,
        time: Date.now()
      };

      const nextList = getHistory();
      nextList.push(myEntry);
      saveHistory(nextList);
      app.emit('chat:user_spoke', { entry: myEntry, sceneContext: latestCtx });

      textInput.value = '';
      lastTypingAt = 0;
      ui.sending = true;
      await renderChat(true);

      let renderedByReceive = false;
      try {
        const reply = await requestYanyuInPersonReply(text, pendingUrl, latestCtx);
        ui.sending = false;
        if (reply) {
          renderedByReceive = isChatOpen;
          receiveYanyuSpeech({
            text: reply,
            scene: latestCtx.sceneLabel,
            markUnread: true
          });
        }
      } catch (err) {
        app.showToast(`回覆失敗：${err.message}`);
      } finally {
        ui.sending = false;
        if (isChatOpen && !renderedByReceive) renderChat(true);
      }
    };

    chShell.querySelector('#chSendBtn').addEventListener('click', handleSend);
    textInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    });
  }

  /* =========================
     11. 開關聊天與接收晏聿主動開口
     ========================= */
  function openChat(params = {}) {
    currentParams = params || {};
    isChatOpen = true;
    ui.visibleLimit = VISIBLE_STEP;
    chatOverlay.style.zIndex = currentParams.from === 'video' ? '52' : '';
    document.body.classList.add('chat-open');
    setChatUnreadCount(0);
    chatOverlay.classList.add('open');
    renderChat(true);
    app.emit('chat:open', { sceneContext: getSceneContext(currentParams) });
  }

  function closeChat() {
    isChatOpen = false;
    lastTypingAt = 0;
    document.body.classList.remove('chat-open');
    renderSeq++;
    ui.selectMode = false;
    ui.rangeStart = null;
    ui.rangeEnd = null;
    ui.pendingImageDataUrl = '';
    closeSubModal();
    chatOverlay.classList.remove('open');
    app.emit('chat:close', {});
  }

  function receiveYanyuSpeech({ text = '', imageKey = '', scene = '', markUnread = true } = {}) {
    if (!text && !imageKey) return null;
    const ctx = getSceneContext(currentParams);
    const entry = {
      id: uid('ch'),
      sender: 'yanyu',
      text: String(text || '').trim(),
      imageKey: imageKey || '',
      scene: scene || ctx.sceneLabel,
      time: Date.now()
    };

    const list = getHistory();
    list.push(entry);
    saveHistory(list);
    app.emit('chat:yanyu_spoke', entry);

    if (isChatOpen) {
      setChatUnreadCount(0);
      renderChat(!ui.selectMode);
    } else if (markUnread) {
      setChatUnreadCount(unreadCount + 1);
      app.showToast('晏聿對你說話了');
    }
    return entry;
  }

  /* =========================
     12. 註冊進 CabinApp 與開放 CabinChat 接口給 yanyu.js
     ========================= */
  app.registerModule('chat', {
    title: '和晏聿說話',
    open(_mount, { params, close }) {
      close();
      openChat(params || {});
    }
  });

  ['presence:change', 'kitchen:enter', 'kitchen:leave', 'bedroom:enter', 'bedroom:leave', 'map:navigate'].forEach((ev) => {
    app.on(ev, () => {
      refreshSceneHeader();
    });
  });

  app.on('reading:start', syncChatUnreadBadges);
  app.on('date:start', syncChatUnreadBadges);

  function isUserTyping() {
    if (!isChatOpen) return false;
    if (ui.sending || ui.pendingImageDataUrl) return true;
    const inp = chShell.querySelector('#chTextInput');
    if (inp && String(inp.value || '').trim().length > 0) return true;
    return (Date.now() - lastTypingAt) < 15000;
  }

  window.CabinChat = {
    open: openChat,
    close: closeChat,
    isOpen: () => isChatOpen,
    isUserTyping,
    getSceneContext: () => getSceneContext(currentParams),
    isInPersonAvailable: () => getSceneContext(currentParams).together,
    getHistory: (limit = 20) => getHistory().slice(-limit),
    getRecentMessages: (limit = 6) => getHistory().slice(-limit),
    receiveYanyuSpeech,
    getUnreadCount: () => unreadCount,
    setUnreadCount: setChatUnreadCount,
    openMemoryEditor
  };

  syncChatUnreadBadges();
})();
