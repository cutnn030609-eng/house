(() => {
  const app = window.CabinApp;
  const phone = window.CabinPhone;
  if (!app || !phone) {
    console.warn('phone_video.js 需要先載入 index.html 與 phone.js');
    return;
  }

  /* =========================
     1. 注入視訊專屬樣式
     ========================= */
  const oldStyle = document.getElementById('phone-video-styles');
  if (oldStyle) oldStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'phone-video-styles';
  styleEl.textContent = `
    .vid-act-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-bottom: 12px;
    }

    .vid-act-btn {
      width: 100%;
      padding: 13px 14px;
      border-radius: 13px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.05);
      color: #f6f4f0;
      font-size: 14px;
      font-family: inherit;
      text-align: left;
      cursor: pointer;
      display: flex;
      justify-content: space-between;
      align-items: center;
      transition: background 0.16s ease, border-color 0.16s ease;
    }

    .vid-act-btn.active {
      background: var(--ph-soft);
      border-color: var(--ph-accent);
      color: #ffffff;
      font-weight: 600;
    }

    .vid-act-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: transparent;
      border: 1.5px solid rgba(255, 255, 255, 0.28);
    }

    .vid-act-btn.active .vid-act-dot {
      background: var(--ph-accent);
      border-color: var(--ph-accent);
      box-shadow: 0 0 8px var(--ph-accent);
    }

    /* 通話中上下分割畫面 */
    .vid-call-root {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
      position: relative;
      overflow: hidden;
      background: #09090d;
    }

    .vid-top-floating {
      position: absolute;
      top: 10px;
      left: 12px;
      right: 12px;
      z-index: 6;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      pointer-events: none;
    }

    .vid-pill {
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 12px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.18);
      background: rgba(14, 14, 18, 0.68);
      color: #f7f4f0;
      font-size: 12px;
      font-family: inherit;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      cursor: pointer;
    }

    .vid-pill.timer {
      cursor: default;
      font-variant-numeric: tabular-nums;
      color: rgba(255, 255, 255, 0.85);
    }

    .vid-live-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #7be0a3;
      box-shadow: 0 0 7px rgba(123, 224, 163, 0.85);
    }

    .vid-split-wrap {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
    }

    .vid-pane {
      flex: 1;
      min-height: 0;
      position: relative;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      background: radial-gradient(circle at center, #1f1c26 0%, #0d0d12 100%);
    }

    .vid-pane + .vid-pane {
      border-top: 1px solid rgba(255, 255, 255, 0.14);
    }

    .vid-pane img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .vid-empty-pane {
      text-align: center;
      padding: 18px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
    }

    .vid-name-tag {
      position: absolute;
      left: 12px;
      bottom: 10px;
      z-index: 4;
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(12, 12, 16, 0.62);
      border: 1px solid rgba(255, 255, 255, 0.15);
      color: #f7f4f0;
      font-size: 11px;
      letter-spacing: 0.05em;
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
    }

    /* 底部視訊控制列（4 顆按鈕） */
    .vid-controls {
      flex-shrink: 0;
      display: flex;
      justify-content: space-evenly;
      align-items: center;
      gap: 10px;
      padding: 12px 12px 14px;
      background: rgba(14, 14, 18, 0.94);
      border-top: 1px solid rgba(255, 255, 255, 0.08);
    }

    .vid-ctrl-group {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
    }

    .vid-ctrl-label {
      font-size: 10px;
      color: rgba(255, 255, 255, 0.62);
    }

    .vid-circle-btn {
      position: relative;
      width: 46px;
      height: 46px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.18);
      background: rgba(255, 255, 255, 0.1);
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: transform 0.15s ease, background 0.2s ease, border-color 0.2s ease;
    }

    .vid-circle-btn:active {
      transform: scale(0.93);
    }

    .vid-circle-btn.audio-on {
      background: var(--ph-soft);
      border-color: var(--ph-accent);
      color: var(--ph-accent);
      box-shadow: 0 0 14px rgba(195, 177, 240, 0.25);
    }

    .vid-circle-btn.chat-btn {
      background: rgba(229, 169, 103, 0.24);
      border-color: rgba(229, 169, 103, 0.58);
      color: #ffe8c8;
    }

    .vid-circle-btn.hangup {
      width: 52px;
      height: 52px;
      background: #ff453a;
      border-color: #ff453a;
      color: #ffffff;
      box-shadow: 0 4px 16px rgba(255, 69, 58, 0.38);
    }

    .vid-audio-dot {
      position: absolute;
      top: 5px;
      right: 5px;
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #7be0a3;
      box-shadow: 0 0 7px #7be0a3;
      display: none;
    }

    .vid-circle-btn.audio-on .vid-audio-dot {
      display: block;
    }

    /* 照片管理格 */
    .vid-photo-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 9px;
    }

    .vid-photo-item {
      position: relative;
      aspect-ratio: 1 / 1;
      border-radius: 12px;
      overflow: hidden;
      background: rgba(0, 0, 0, 0.45);
      border: 1px solid rgba(255, 255, 255, 0.1);
    }

    .vid-photo-item img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .vid-photo-del {
      position: absolute;
      top: 5px;
      right: 5px;
      border: none;
      border-radius: 8px;
      background: rgba(16, 16, 20, 0.8);
      color: #ff9c96;
      font-size: 11px;
      padding: 3px 6px;
      cursor: pointer;
    }

    .vid-jichu-preview {
      width: 110px;
      height: 110px;
      border-radius: 14px;
      object-fit: cover;
      display: block;
      margin-top: 10px;
      border: 1px solid rgba(255, 255, 255, 0.12);
    }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     2. 資料讀寫與狀態
     ========================= */
  const PRESET_ACTIVITIES = ['一起讀書', '發呆', '看動漫'];

  let activeContainer = null;
  let renderSeq = 0;
  let timerInterval = null;

  let state = {
    started: false,
    startedAt: null,
    activity: '一起讀書',
    currentYanyuKey: '',
    openedAudioHere: false
  };

  function getVideoData() {
    const raw = phone.loadJSON(phone.KEYS.video, {});
    return {
      yanyuPhotos: Array.isArray(raw.yanyuPhotos) ? raw.yanyuPhotos : [],
      hasJichuPhoto: Boolean(raw.hasJichuPhoto),
      lastActivity: typeof raw.lastActivity === 'string' && raw.lastActivity ? raw.lastActivity : '一起讀書'
    };
  }

  function saveVideoData(data) {
    phone.saveJSON(phone.KEYS.video, data);
  }

  function pickRandomYanyuPhotoKey(excludeKey = '') {
    const list = getVideoData().yanyuPhotos;
    if (!list.length) return '';
    if (list.length === 1) return list[0];
    const pool = excludeKey ? list.filter((k) => k !== excludeKey) : list;
    const target = pool.length ? pool : list;
    return target[Math.floor(Math.random() * target.length)];
  }

  /* =========================
     3. 環境音狀態偵測與自動停止
     ========================= */
  function isAmbientAudioPlaying() {
    const audios = document.querySelectorAll('#audioPool audio');
    for (const a of audios) {
      if (!a.paused) return true;
    }
    return false;
  }

  function stopAllAmbientAudio() {
    let stoppedAny = false;
    document.querySelectorAll('#audioPool audio').forEach((a) => {
      if (!a.paused) {
        a.pause();
        stoppedAny = true;
      }
    });
    return stoppedAny;
  }

  function syncAudioButtonState() {
    const btn = activeContainer?.querySelector('#vidAudioBtn');
    if (btn) {
      btn.classList.toggle('audio-on', isAmbientAudioPlaying());
    }
  }

  const audioPoolEl = document.getElementById('audioPool');
  if (audioPoolEl) {
    audioPoolEl.addEventListener('play', syncAudioButtonState, true);
    audioPoolEl.addEventListener('pause', syncAudioButtonState, true);
  }

  /* =========================
     4. 通話計時器
     ========================= */
  function formatDuration(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) {
      return `${phone.pad2(hrs)}:${phone.pad2(mins)}:${phone.pad2(secs)}`;
    }
    return `${phone.pad2(mins)}:${phone.pad2(secs)}`;
  }

  function startCallTimer() {
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      const el = activeContainer?.querySelector('#vidTimerText');
      if (el && state.started && state.startedAt) {
        el.textContent = formatDuration(Date.now() - state.startedAt);
      }
    }, 1000);
  }

  function stopCallTimer() {
    clearInterval(timerInterval);
    timerInterval = null;
  }

  /* =========================
     5. 照片管理面板（晏聿多張隨機 + 我的單張）
     ========================= */
  function openPhotoManagerSheet() {
    phone.openSheet('視訊畫面照片設定', async (body) => {
      const data = getVideoData();
      const jichuSrc = data.hasJichuPhoto ? await phone.getImageAsset('phone_video_jichu') : '';

      body.innerHTML = `
        <div class="ph-card">
          <div class="ph-card-title">晏聿的視訊畫面（可放多張，每次接通隨機抽）</div>
          <div class="ph-row" style="margin-bottom:10px;">
            <label class="ph-btn primary sm" style="cursor:pointer;">
              ＋ 新增晏聿照片（可多選）
              <input type="file" id="vidAddYanyuInput" accept="image/*" multiple hidden />
            </label>
          </div>
          <div class="vid-photo-grid" id="vidYanyuGrid"></div>
          ${data.yanyuPhotos.length === 0
            ? '<div class="ph-muted">目前還沒有放照片，可以一次選多張加進來。</div>'
            : ''}
        </div>

        <div class="ph-card">
          <div class="ph-card-title">我的視訊畫面（霽初）</div>
          <div class="ph-row">
            <label class="ph-btn primary sm" style="cursor:pointer;">
              選擇我的照片
              <input type="file" id="vidSetJichuInput" accept="image/*" hidden />
            </label>
            ${data.hasJichuPhoto ? '<button class="ph-btn sm danger" type="button" id="vidDelJichuBtn">移除照片</button>' : ''}
          </div>
          ${jichuSrc ? `<img class="vid-jichu-preview" src="${jichuSrc}" alt="我的視訊照片" />` : '<div class="ph-muted" style="margin-top:8px;">尚未設定自己的視訊照片。</div>'}
        </div>
      `;

      const grid = body.querySelector('#vidYanyuGrid');
      for (const key of data.yanyuPhotos) {
        const src = await phone.getImageAsset(key);
        const item = document.createElement('div');
        item.className = 'vid-photo-item';
        item.innerHTML = `
          <img src="${src}" alt="晏聿視訊照片" />
          <button class="vid-photo-del" type="button" data-del-y="${key}">✕</button>
        `;
        grid.appendChild(item);
      }

      body.querySelector('#vidAddYanyuInput').addEventListener('change', async (e) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        const cur = getVideoData();
        let added = 0;
        for (const f of files) {
          try {
            const key = `phone_video_yanyu_${phone.uid('vy')}`;
            const dataUrl = await phone.compressImageToDataUrl(f, 960, 0.82);
            await phone.saveImageAsset(key, dataUrl);
            cur.yanyuPhotos.push(key);
            added++;
          } catch {}
        }
        saveVideoData(cur);
        if (!state.currentYanyuKey) {
          state.currentYanyuKey = pickRandomYanyuPhotoKey();
        }
        e.target.value = '';
        if (added > 0) {
          app.showToast(`已新增 ${added} 張晏聿視訊照片`);
          openPhotoManagerSheet();
          refreshActiveView();
        }
      });

      body.querySelector('#vidSetJichuInput').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await phone.compressImageToDataUrl(file, 960, 0.82);
          await phone.saveImageAsset('phone_video_jichu', dataUrl);
          const cur = getVideoData();
          cur.hasJichuPhoto = true;
          saveVideoData(cur);
          app.showToast('已更新我的視訊照片');
          openPhotoManagerSheet();
          refreshActiveView();
        } catch {
          app.showToast('照片讀取失敗');
        } finally {
          e.target.value = '';
        }
      });

      body.querySelector('#vidDelJichuBtn')?.addEventListener('click', async () => {
        const cur = getVideoData();
        cur.hasJichuPhoto = false;
        saveVideoData(cur);
        await phone.deleteImageAsset('phone_video_jichu');
        app.showToast('已移除我的視訊照片');
        openPhotoManagerSheet();
        refreshActiveView();
      });

      grid.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-del-y]');
        if (!btn) return;
        const key = btn.dataset.delY;
        const cur = getVideoData();
        cur.yanyuPhotos = cur.yanyuPhotos.filter((k) => k !== key);
        saveVideoData(cur);
        await phone.deleteImageAsset(key);
        if (state.currentYanyuKey === key) {
          state.currentYanyuKey = pickRandomYanyuPhotoKey();
        }
        app.showToast('已刪除該張照片');
        openPhotoManagerSheet();
        refreshActiveView();
      });
    });
  }

  /* =========================
     6. 選擇活動畫面（進場先選要做什麼）
     ========================= */
  function renderActivityPicker(container, isChangingMidCall = false) {
    activeContainer = container;
    const data = getVideoData();
    let chosen = state.activity || data.lastActivity || '一起讀書';
    let isOther = !PRESET_ACTIVITIES.includes(chosen);

    container.innerHTML = `
      <div class="ph-nav">
        <button class="ph-nav-btn" type="button" id="vidBackBtn">
          ${isChangingMidCall ? '‹ 返回視訊' : '‹ 主畫面'}
        </button>
        <div class="ph-nav-title">視訊陪伴</div>
        <button class="ph-nav-btn" type="button" id="vidOpenPhotosTop">照片</button>
      </div>

      <div class="ph-content">
        <div class="ph-card">
          <div class="ph-card-title">這次要和晏聿一起做什麼？</div>

          <div class="vid-act-list" id="vidActList">
            ${PRESET_ACTIVITIES.map((act) => `
              <button class="vid-act-btn ${!isOther && chosen === act ? 'active' : ''}" type="button" data-act="${act}">
                <span>${act}</span>
                <span class="vid-act-dot"></span>
              </button>
            `).join('')}

            <button class="vid-act-btn ${isOther ? 'active' : ''}" type="button" id="vidActOtherBtn">
              <span>其他（自己打字）</span>
              <span class="vid-act-dot"></span>
            </button>
          </div>

          <div id="vidCustomBox" style="display:${isOther ? 'block' : 'none'}; margin-bottom:12px;">
            <input
              class="ph-input"
              id="vidCustomInput"
              type="text"
              placeholder="輸入現在想一起做的事（例如：趕報告、聽音樂）"
              value="${isOther ? phone.escapeHtml(chosen) : ''}"
            />
          </div>

          <button class="ph-btn primary" type="button" id="vidStartCallBtn" style="width:100%; padding:12px;">
            ${isChangingMidCall ? '套用並回到視訊' : '接通視訊'}
          </button>
        </div>

        <div class="ph-card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div class="ph-muted" style="margin:0;">
              已放 ${data.yanyuPhotos.length} 張晏聿照片（每次接通隨機抽一張）<br>
              我的畫面：${data.hasJichuPhoto ? '已設定照片' : '尚未設定'}
            </div>
            <button class="ph-btn sm soft" type="button" id="vidManagePhotosBtn">放照片</button>
          </div>
        </div>

        <div class="ph-muted" style="text-align:center; padding:0 8px;">
          通話中可以隨時點「說話」開啟劇情聊天，也能開啟環境音，掛斷視訊時會自動暫停環境音。
        </div>
      </div>
    `;

    container.querySelector('#vidBackBtn').addEventListener('click', () => {
      if (isChangingMidCall && state.started) {
        renderCallScreen(container);
      } else {
        phone.leaveApp();
      }
    });

    container.querySelector('#vidOpenPhotosTop').addEventListener('click', openPhotoManagerSheet);
    container.querySelector('#vidManagePhotosBtn').addEventListener('click', openPhotoManagerSheet);

    const customBox = container.querySelector('#vidCustomBox');
    const customInput = container.querySelector('#vidCustomInput');
    const otherBtn = container.querySelector('#vidActOtherBtn');

    container.querySelectorAll('[data-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chosen = btn.dataset.act;
        isOther = false;
        customBox.style.display = 'none';
        container.querySelectorAll('.vid-act-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    otherBtn.addEventListener('click', () => {
      isOther = true;
      customBox.style.display = 'block';
      container.querySelectorAll('.vid-act-btn').forEach((b) => b.classList.remove('active'));
      otherBtn.classList.add('active');
      customInput.focus();
    });

    const startCall = () => {
      let finalAct = chosen;
      if (isOther) {
        finalAct = customInput.value.trim() || '安靜陪著彼此';
      }

      const curData = getVideoData();
      curData.lastActivity = finalAct;
      saveVideoData(curData);

      // 若是新撥打的視訊，先檢查晏聿是不是在睡覺（70% 沒接，醒來會主動問）
      if (!state.started && window.CabinYanyu && typeof window.CabinYanyu.attemptVideoCall === 'function') {
        const res = window.CabinYanyu.attemptVideoCall();
        if (res && res.accepted === false) {
          app.showToast(res.message || '響了幾聲沒人接……他好像還在睡覺。');
          return;
        }
        if (res && res.wokeUp) {
          app.showToast('響了一會兒，他迷迷糊糊接起來了');
        }
      }

      state.activity = finalAct;
      if (!state.started) {
        state.started = true;
        state.startedAt = Date.now();
        state.currentYanyuKey = pickRandomYanyuPhotoKey();
        startCallTimer();
        app.emit('phone:video_start', {
          activity: finalAct,
          startedAt: state.startedAt
        });
      } else {
        app.emit('phone:video_activity_change', { activity: finalAct });
      }

      renderCallScreen(container);
    };

    container.querySelector('#vidStartCallBtn').addEventListener('click', startCall);
    customInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        startCall();
      }
    });
  }

  /* =========================
     7. 通話中上下分割視訊畫面
     ========================= */
  async function renderCallScreen(container) {
    activeContainer = container;
    const currentSeq = ++renderSeq;
    const data = getVideoData();

    if (!state.currentYanyuKey && data.yanyuPhotos.length > 0) {
      state.currentYanyuKey = pickRandomYanyuPhotoKey();
    }

    const yanyuSrc = state.currentYanyuKey ? await phone.getImageAsset(state.currentYanyuKey) : '';
    const jichuSrc = data.hasJichuPhoto ? await phone.getImageAsset('phone_video_jichu') : '';
    if (renderSeq !== currentSeq) return;

    const audioPlaying = isAmbientAudioPlaying();
    const durationText = state.startedAt ? formatDuration(Date.now() - state.startedAt) : '00:00';

    container.innerHTML = `
      <div class="vid-call-root">
        <div class="vid-top-floating">
          <button class="vid-pill" id="vidChangeActPill" type="button" title="點擊切換正在做的事">
            <span class="vid-live-dot"></span>
            <span>${phone.escapeHtml(state.activity)} ▾</span>
          </button>
          <div class="vid-pill timer" id="vidTimerText">${durationText}</div>
        </div>

        <div class="vid-split-wrap">
          <!-- 上方：晏聿視訊畫面 -->
          <div class="vid-pane">
            ${yanyuSrc
              ? `<img src="${yanyuSrc}" alt="晏聿視訊畫面" />`
              : `<div class="vid-empty-pane">
                  <div class="ph-muted">還沒有放晏聿的視訊照片</div>
                  <button class="ph-btn sm soft" type="button" data-open-photo-mgr="1">加入照片</button>
                </div>`}
            <span class="vid-name-tag">晏聿</span>
          </div>

          <!-- 下方：我的視訊畫面 -->
          <div class="vid-pane">
            ${jichuSrc
              ? `<img src="${jichuSrc}" alt="我的視訊畫面" />`
              : `<div class="vid-empty-pane">
                  <div class="ph-muted">還沒有放自己的視訊照片</div>
                  <button class="ph-btn sm soft" type="button" data-open-photo-mgr="1">選擇照片</button>
                </div>`}
            <span class="vid-name-tag">霽初</span>
          </div>
        </div>

        <!-- 底部控制列：環境音 / 說話 / 掛斷 / 照片 -->
        <div class="vid-controls">
          <div class="vid-ctrl-group">
            <button class="vid-circle-btn ${audioPlaying ? 'audio-on' : ''}" id="vidAudioBtn" type="button" aria-label="開啟環境音">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 18V5l12-2v13"/>
                <circle cx="6" cy="18" r="3"/>
                <circle cx="18" cy="16" r="3"/>
              </svg>
              <span class="vid-audio-dot"></span>
            </button>
            <span class="vid-ctrl-label">環境音</span>
          </div>

          <div class="vid-ctrl-group">
            <button class="vid-circle-btn chat-btn" id="vidChatBtn" type="button" aria-label="視訊聊天">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
              </svg>
            </button>
            <span class="vid-ctrl-label">說話</span>
          </div>

          <div class="vid-ctrl-group">
            <button class="vid-circle-btn hangup" id="vidHangupBtn" type="button" aria-label="結束視訊">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/>
                <line x1="23" y1="1" x2="1" y2="23"/>
              </svg>
            </button>
            <span class="vid-ctrl-label">結束視訊</span>
          </div>

          <div class="vid-ctrl-group">
            <button class="vid-circle-btn" id="vidPhotoBtn" type="button" aria-label="設定照片">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="3"/>
                <circle cx="8.5" cy="8.5" r="1.5"/>
                <path d="M21 15l-5-5L5 21"/>
              </svg>
            </button>
            <span class="vid-ctrl-label">照片</span>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#vidChangeActPill').addEventListener('click', () => {
      renderActivityPicker(container, true);
    });

    container.querySelector('#vidAudioBtn').addEventListener('click', () => {
      state.openedAudioHere = true;
      document.getElementById('audioModal')?.classList.add('open');
    });

    container.querySelector('#vidChatBtn').addEventListener('click', () => {
      app.openModule('chat', {
        from: 'video',
        presentation: 'gradient',
        inPerson: true,
        sceneLabel: '視訊通話',
        activity: state.activity
      });
    });

    container.querySelector('#vidPhotoBtn').addEventListener('click', openPhotoManagerSheet);
    container.querySelectorAll('[data-open-photo-mgr]').forEach((btn) => {
      btn.addEventListener('click', openPhotoManagerSheet);
    });

    container.querySelector('#vidHangupBtn').addEventListener('click', () => {
      phone.leaveApp();
    });
  }

  function refreshActiveView() {
    if (!activeContainer || phone.getActiveApp() !== 'video') return;
    if (state.started) renderCallScreen(activeContainer);
    else renderActivityPicker(activeContainer, false);
  }

  /* =========================
     8. 結束視訊清理（自動關閉環境音）
     ========================= */
  function handleCloseVideo() {
    renderSeq++;
    stopCallTimer();

    const wasActive = state.started;
    const durationMs = wasActive && state.startedAt ? (Date.now() - state.startedAt) : 0;
    const endedActivity = state.activity;

    if (wasActive || state.openedAudioHere) {
      const stopped = stopAllAmbientAudio();
      if (wasActive) {
        app.showToast(stopped ? '已掛斷視訊並關閉環境音' : '已掛斷視訊');
      }
    }

    state.started = false;
    state.startedAt = null;
    state.currentYanyuKey = '';
    state.openedAudioHere = false;
    activeContainer = null;

    if (wasActive) {
      app.emit('phone:video_end', {
        activity: endedActivity,
        durationSec: Math.round(durationMs / 1000)
      });
    }
  }

  /* =========================
     9. 註冊進手機外殼＋開放狀態給 yanyu.js
     ========================= */
  phone.getVideoState = () => ({
    active: state.started,
    activity: state.activity,
    startedAt: state.startedAt
  });

  phone.registerApp('video', {
    render(container) {
      const saved = getVideoData();
      state.started = false;
      state.startedAt = null;
      state.activity = saved.lastActivity || '一起讀書';
      state.currentYanyuKey = '';
      state.openedAudioHere = false;
      renderActivityPicker(container, false);
    },
    onClose: handleCloseVideo
  });
})();
