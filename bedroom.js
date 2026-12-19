(() => {
  const app = window.CabinApp;
  if (!app) {
    console.warn('bedroom.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 注入房間與睡眠畫面專屬樣式
     ========================= */
  const oldStyle = document.getElementById('bedroom-module-styles');
  if (oldStyle) oldStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'bedroom-module-styles';
  styleEl.textContent = `
    /* 房間主場景層：位在客廳(1)之上、頂部 HUD(20)與彈窗(50)之下 */
    .br-overlay {
      position: fixed;
      inset: 0;
      z-index: 18;
      background: #120e0b;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.35s ease;
    }

    .br-overlay.open {
      opacity: 1;
      pointer-events: auto;
    }

    .br-ambient-backdrop {
      position: absolute;
      inset: 0;
      background: radial-gradient(circle at center, #221d1a 0%, #110e0c 100%);
      pointer-events: none;
      z-index: 0;
    }

    .br-viewport {
      position: relative;
      z-index: 1;
      width: 100%;
      height: 100dvh;
      overflow-x: auto;
      overflow-y: hidden;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: none;
      display: flex;
      align-items: center;
      cursor: grab;
    }

    .br-viewport::-webkit-scrollbar {
      display: none;
    }

    .br-viewport.dragging {
      cursor: grabbing;
    }

    .br-stage {
      position: relative;
      flex: 0 0 auto;
      height: 100dvh;
      width: calc(100dvh * 9 / 16);
      margin: 0 auto;
      overflow: hidden;
      background: #161311;
    }

    .br-bg {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: fill;
      pointer-events: none;
      user-select: none;
      -webkit-user-drag: none;
    }

    .br-empty-hint {
      position: absolute;
      inset: 0;
      z-index: 2;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 10px;
      padding: 28px;
      text-align: center;
      color: var(--warm-muted, #c6b5a2);
      background: radial-gradient(circle at center, #221d1a 0%, #110e0c 100%);
      font-size: 14px;
      line-height: 1.7;
    }

    .br-empty-hint.hidden {
      display: none;
    }

    /* 純 CSS 輕量天色、暖燈與水母缸柔光層（零 SVG 模糊濾鏡，不發燙） */
    .br-atmo-layer {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 3;
      transition: background 0.6s ease, opacity 0.6s ease;
    }

    #brAtmoGrade {
      mix-blend-mode: multiply;
    }

    #brLampWarmGlow {
      background:
        radial-gradient(ellipse 56% 52% at 66% 48%, rgba(255, 206, 132, 0.42) 0%, rgba(235, 168, 86, 0.14) 46%, rgba(235, 168, 86, 0) 78%);
      mix-blend-mode: screen;
      opacity: 0;
    }

    #brJellyGlowLayer {
      background:
        radial-gradient(ellipse 28% 18% at 14% 47%, rgba(138, 210, 255, 0.34) 0%, rgba(138, 210, 255, 0) 75%);
      mix-blend-mode: screen;
      opacity: 0;
    }

    /* 窗外天氣層（無 CSS mask-image，改由畫布範圍裁切） */
    .br-weather-clip {
      position: absolute;
      left: 5%;
      top: 11%;
      width: 67%;
      height: 41%;
      overflow: hidden;
      pointer-events: none;
      z-index: 4;
    }

    #brWeatherCanvas {
      width: 100%;
      height: 100%;
      display: block;
    }

    /* 頂部置中「↑ 上閣樓」入口膠囊（位在頂部 HUD 正下方，不擋視線與按鈕） */
    .br-attic-btn {
      position: fixed;
      top: calc(56px + env(safe-area-inset-top, 0px));
      left: 50%;
      transform: translateX(-50%);
      z-index: 9;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 6px 14px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.2);
      background: rgba(20, 15, 12, 0.72);
      color: var(--warm-text, #f6ece0);
      font-size: 11.5px;
      font-family: inherit;
      letter-spacing: 0.12em;
      white-space: nowrap;
      cursor: pointer;
      touch-action: manipulation;
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.36);
      transition: transform 0.2s ease, background 0.2s ease, border-color 0.2s ease;
    }

    .br-attic-btn:hover {
      background: rgba(38, 28, 21, 0.88);
      border-color: rgba(229, 169, 103, 0.55);
      transform: translateX(-50%) translateY(-2px);
    }

    .br-attic-btn:active {
      transform: translateX(-50%) scale(0.95);
    }

    /* 回到客廳按鈕 */
    .br-exit-btn {
      position: absolute;
      right: 2%;
      top: 46%;
      transform: translateY(-50%);
      z-index: 8;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 10px 7px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.18);
      background: rgba(20, 15, 12, 0.72);
      color: var(--warm-text, #f6ece0);
      font-size: 11px;
      letter-spacing: 0.12em;
      writing-mode: vertical-rl;
      cursor: pointer;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.36);
      transition: transform 0.2s ease, background 0.2s ease, border-color 0.2s ease;
    }

    .br-exit-btn:hover {
      background: rgba(38, 28, 21, 0.88);
      border-color: rgba(229, 169, 103, 0.55);
      transform: translateY(-50%) translateX(2px);
    }

    /* 窗台右邊小燈按鈕 */
    .br-lamp-btn {
      position: absolute;
      left: 66%;
      top: 48.2%;
      transform: translate(-50%, -50%);
      z-index: 7;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 1px solid rgba(250, 226, 196, 0.18);
      background: rgba(20, 15, 12, 0.72);
      color: rgba(245, 232, 216, 0.76);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
      transition: background 0.2s ease, border-color 0.2s ease, transform 0.15s ease;
    }

    .br-lamp-btn:active {
      transform: translate(-50%, -50%) scale(0.93);
    }

    .br-lamp-btn.on {
      border-color: rgba(245, 198, 128, 0.76);
      background: rgba(62, 43, 24, 0.86);
      color: #ffe2a8;
      box-shadow: 0 0 14px rgba(240, 184, 102, 0.36);
    }

    /* 水母肚子餓提示小泡泡 */
    .br-jelly-bubble {
      position: absolute;
      left: 13.8%;
      top: 40.5%;
      transform: translate(-50%, -100%);
      z-index: 8;
      display: none;
      align-items: center;
      gap: 5px;
      padding: 5px 10px;
      border-radius: 999px;
      border: 1px solid rgba(178, 224, 255, 0.42);
      background: rgba(16, 28, 42, 0.84);
      color: #e6f5ff;
      font-size: 11px;
      letter-spacing: 0.05em;
      white-space: nowrap;
      cursor: pointer;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.38);
      animation: brBubbleFloat 2.8s ease-in-out infinite;
    }

    .br-jelly-bubble.show {
      display: inline-flex;
    }

    .br-jelly-bubble::after {
      content: "";
      position: absolute;
      left: 50%;
      bottom: -5px;
      transform: translateX(-50%) rotate(45deg);
      width: 8px;
      height: 8px;
      background: rgba(16, 28, 42, 0.84);
      border-right: 1px solid rgba(178, 224, 255, 0.38);
      border-bottom: 1px solid rgba(178, 224, 255, 0.38);
    }

    .br-jelly-bubble-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #9ce0ff;
      box-shadow: 0 0 7px #9ce0ff;
    }

    @keyframes brBubbleFloat {
      0%, 100% { transform: translate(-50%, -100%) translateY(0px); }
      50% { transform: translate(-50%, -100%) translateY(-5px); }
    }

    /* 餵完水母彈出的 ❤️ 小泡泡 */
    .br-jelly-heart-bubble {
      position: absolute;
      left: 13.8%;
      top: 40.5%;
      transform: translate(-50%, -100%);
      z-index: 9;
      pointer-events: none;
      opacity: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 5px 10px;
      border-radius: 999px;
      border: 1px solid rgba(255, 192, 208, 0.5);
      background: rgba(34, 20, 26, 0.84);
      font-size: 13px;
      line-height: 1;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.34);
    }

    .br-jelly-heart-bubble.pop {
      animation: brHeartPop 1.7s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }

    @keyframes brHeartPop {
      0% { opacity: 0; transform: translate(-50%, -85%) scale(0.7); }
      18% { opacity: 1; transform: translate(-50%, -108%) scale(1.06); }
      70% { opacity: 1; transform: translate(-50%, -125%) scale(1); }
      100% { opacity: 0; transform: translate(-50%, -152%) scale(0.92); }
    }

    /* 睡眠畫面：z-index 19（在房間 18 之上，但保留頂部 HUD 20 可見！） */
    .br-sleep-overlay {
      position: fixed;
      inset: 0;
      z-index: 19;
      background: radial-gradient(circle at 50% 35%, #191d2c 0%, #090b12 100%);
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.5s ease;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      padding-bottom: calc(52px + env(safe-area-inset-bottom, 0px));
    }

    .br-sleep-overlay.open {
      opacity: 1;
      pointer-events: auto;
    }

    .br-sleep-bg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.45s ease;
    }

    .br-sleep-bg.loaded {
      opacity: 1;
    }

    .br-sleep-vignette {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(6, 8, 14, 0.28) 0%, rgba(6, 8, 14, 0.08) 45%, rgba(6, 8, 14, 0.56) 100%);
      pointer-events: none;
    }

    .br-sleep-setup-hint {
      position: relative;
      z-index: 2;
      margin-bottom: 18px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      color: rgba(235, 226, 215, 0.72);
      font-size: 13px;
      text-align: center;
    }

    .br-sleep-setup-hint.hidden {
      display: none;
    }

    /* 睡眠底部操作列（起床 + 偷玩手機） */
    .br-sleep-actions {
      position: relative;
      z-index: 2;
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .br-wake-btn,
    .br-sleep-phone-btn {
      padding: 12px 26px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.28);
      background: rgba(20, 16, 14, 0.66);
      color: #f6ece0;
      font-size: 14px;
      font-family: inherit;
      letter-spacing: 0.14em;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.42);
      transition: background 0.2s ease, border-color 0.2s ease, transform 0.15s ease;
    }

    .br-wake-btn:hover,
    .br-sleep-phone-btn:hover {
      background: rgba(42, 32, 26, 0.84);
      border-color: rgba(229, 169, 103, 0.65);
    }

    .br-wake-btn:active,
    .br-sleep-phone-btn:active {
      transform: scale(0.95);
    }

    .br-sleep-phone-btn {
      border-color: rgba(156, 180, 244, 0.36);
      color: #dce6ff;
    }

    /* 水母彈窗內的紀錄卡片 */
    .br-jelly-card {
      padding: 14px;
      border-radius: 14px;
      background: rgba(14, 20, 28, 0.55);
      border: 1px solid rgba(178, 224, 255, 0.18);
      margin-bottom: 14px;
    }

    .br-jelly-status-row {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 14px;
      margin-bottom: 6px;
    }

    .br-jelly-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #7be0a3;
      box-shadow: 0 0 8px rgba(123, 224, 163, 0.75);
    }

    .br-jelly-dot.hungry {
      background: #8fd6ff;
      box-shadow: 0 0 9px rgba(143, 214, 255, 0.88);
    }

    .br-feed-log-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-top: 8px;
    }

    .br-feed-log-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      color: var(--warm-muted, #c6b5a2);
      padding: 6px 10px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.03);
    }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     2. 建立房間場景、睡眠畫面與水母彈窗 DOM
     ========================= */
  document.getElementById('bedroomSceneOverlay')?.remove();
  document.getElementById('sleepScreenOverlay')?.remove();
  document.getElementById('brJellyModal')?.remove();

  const bedroomOverlay = document.createElement('div');
  bedroomOverlay.id = 'bedroomSceneOverlay';
  bedroomOverlay.className = 'br-overlay';
  bedroomOverlay.innerHTML = `
    <div class="br-ambient-backdrop" id="brAmbientBackdrop"></div>

    <!-- 頂部置中：上二樓閣樓入口 -->
    <button class="br-attic-btn" id="brAtticBtn" type="button" aria-label="前往二樓閣樓">
      ↑ 上閣樓
    </button>

    <div class="br-viewport" id="brViewport">
      <div class="br-stage" id="brStage">
        <img id="brBg" class="br-bg" src="./bedroom.jpg" alt="臥室主畫面" decoding="async" />

        <div class="br-empty-hint hidden" id="brEmptyHint">
          <div>還沒有放房間照片</div>
          <div style="font-size:12px;">點右上角設定就能上傳房間背景，或把圖片命名為 bedroom.jpg 放進同資料夾</div>
        </div>

        <!-- 純 CSS 輕量天色、暖燈與水母缸柔光 -->
        <div class="br-atmo-layer" id="brAtmoGrade"></div>
        <div class="br-atmo-layer" id="brAtmoTint"></div>
        <div class="br-atmo-layer" id="brLampWarmGlow"></div>
        <div class="br-atmo-layer" id="brJellyGlowLayer"></div>

        <!-- 窗外天氣粒子 -->
        <div class="br-weather-clip">
          <canvas id="brWeatherCanvas"></canvas>
        </div>

        <!-- 回到客廳 -->
        <button class="br-exit-btn" id="brExitBtn" type="button">
          回客廳 →
        </button>

        <!-- 水母肚子餓提示泡泡 -->
        <button class="br-jelly-bubble" id="brJellyBubble" type="button" aria-label="水母肚子餓了，點擊直接餵食">
          <span class="br-jelly-bubble-dot"></span>
          <span>肚子餓了</span>
        </button>

        <!-- 餵食後彈出的 ❤️ 小泡泡 -->
        <div class="br-jelly-heart-bubble" id="brJellyHeartBubble" aria-hidden="true">❤️</div>

        <!-- 左邊水母缸互動熱區 -->
        <button class="hotspot" id="brHotspotJelly" type="button"
          style="left: 5.5%; top: 41%; width: 16.5%; height: 12.5%;" aria-label="水母缸">
          <span class="hotspot-dot"></span>
          <span class="hotspot-label">水母</span>
        </button>

        <!-- 窗台右邊小燈按鈕 -->
        <button class="br-lamp-btn" id="brLampBtn" type="button" aria-label="開關房間小燈" title="開關房間暖燈">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 18h6"/>
            <path d="M10 22h4"/>
            <path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>
          </svg>
        </button>

        <!-- 床互動熱區 -->
        <button class="hotspot" id="brHotspotBed" type="button"
          style="left: 22%; top: 56%; width: 60%; height: 30%;" aria-label="上床睡覺">
          <span class="hotspot-dot"></span>
          <span class="hotspot-label">睡覺</span>
        </button>

        <!-- 右下角床頭櫃（打開手機） -->
        <button class="hotspot" id="brHotspotNightstand" type="button"
          style="left: 81.5%; top: 80%; width: 18%; height: 19%;" aria-label="打開手機">
          <span class="hotspot-dot"></span>
          <span class="hotspot-label">手機</span>
        </button>
      </div>
    </div>
  `;

  /* 睡眠畫面 DOM（保留頂部 HUD + 底部起床與手機按鍵） */
  const sleepOverlay = document.createElement('div');
  sleepOverlay.id = 'sleepScreenOverlay';
  sleepOverlay.className = 'br-sleep-overlay';
  sleepOverlay.innerHTML = `
    <img id="brSleepBg" class="br-sleep-bg" src="./sleep.jpg" alt="睡眠背景" decoding="async" />
    <div class="br-sleep-vignette"></div>

    <div class="br-sleep-setup-hint hidden" id="brSleepSetupHint">
      <div>還沒有設定睡眠畫面背景</div>
      <label class="btn primary" style="cursor:pointer;">
        選擇睡眠背景照片
        <input type="file" id="brSleepQuickInput" accept="image/*" hidden />
      </label>
    </div>

    <div class="br-sleep-actions">
      <button class="br-wake-btn" id="brWakeBtn" type="button">起床</button>
      <button class="br-sleep-phone-btn" id="brSleepPhoneBtn" type="button">📱 手機</button>
    </div>
  `;

  /* 水母餵食彈窗 DOM */
  const jellyModal = document.createElement('div');
  jellyModal.id = 'brJellyModal';
  jellyModal.className = 'modal-backdrop';
  jellyModal.innerHTML = `
    <div class="modal-card">
      <div class="modal-header">
        <h2 class="modal-title">水母缸</h2>
        <button class="close-btn" type="button" id="brCloseJellyModal">×</button>
      </div>
      <div class="modal-body">
        <div class="br-jelly-card">
          <div class="br-jelly-status-row">
            <span class="br-jelly-dot" id="brJellyStatusDot"></span>
            <strong id="brJellyStatusTitle" style="font-weight:500;">水母們正悠閒地漂著</strong>
          </div>
          <div class="hint-text" id="brJellyStatusDesc" style="margin:0;"></div>
        </div>

        <div class="row-actions" style="margin-bottom:16px;">
          <button class="btn primary" type="button" id="brBtnFeedJelly" style="flex:1;">餵食豐年蝦</button>
          <button class="btn" type="button" id="brBtnSimulateHungry" title="測試餓了泡泡">模擬餓了</button>
        </div>

        <div class="section-block">
          <h3 class="section-title">餓了提醒間隔</h3>
          <div class="chip-grid" id="brHungerIntervalGrid">
            <button class="chip-btn" type="button" data-hours="6">6 小時</button>
            <button class="chip-btn" type="button" data-hours="10">10 小時</button>
            <button class="chip-btn" type="button" data-hours="12">12 小時</button>
            <button class="chip-btn" type="button" data-hours="24">24 小時</button>
          </div>
          <p class="hint-text">平常水母餓了直接點缸上的小泡泡就能餵食，晏聿也會察覺並幫忙提醒。</p>
        </div>

        <div class="section-block">
          <h3 class="section-title">最近餵食紀錄（最新 10 筆）</h3>
          <div class="br-feed-log-list" id="brFeedLogList"></div>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(bedroomOverlay);
  document.body.appendChild(sleepOverlay);
  document.body.appendChild(jellyModal);

  /* =========================
     3. 在主畫面的「⚙ 設定」加入房間與睡眠照片設定
     ========================= */
  const settingsModalBody = document.querySelector('#settingsModal .modal-body');
  if (settingsModalBody && !document.getElementById('brSettingsSection')) {
    const sec = document.createElement('div');
    sec.id = 'brSettingsSection';
    sec.className = 'section-block';
    sec.innerHTML = `
      <h3 class="section-title">房間與睡眠畫面照片</h3>
      <div class="field">
        <label>房間背景</label>
        <div class="row-actions">
          <label class="btn primary" style="cursor:pointer;">
            選擇房間照片
            <input type="file" id="brBgFileInput" accept="image/*" hidden />
          </label>
          <button class="btn" type="button" id="brResetBgBtn">恢復預設 (bedroom.jpg)</button>
        </div>
      </div>
      <div class="field" style="margin-bottom:0;">
        <label>睡眠畫面背景</label>
        <div class="row-actions">
          <label class="btn primary" style="cursor:pointer;">
            選擇睡眠照片
            <input type="file" id="brSleepFileInput" accept="image/*" hidden />
          </label>
          <button class="btn" type="button" id="brResetSleepBtn">恢復預設 (sleep.jpg)</button>
        </div>
      </div>
      <p class="hint-text">兩張照片都會永久存在瀏覽器本機資料庫裡，重整也不會不見。</p>
    `;

    const firstSection = settingsModalBody.querySelector('.section-block');
    if (firstSection && firstSection.nextSibling) {
      settingsModalBody.insertBefore(sec, firstSection.nextSibling);
    } else {
      settingsModalBody.appendChild(sec);
    }
  }

  /* =========================
     4. 取得 DOM 參照與狀態
     ========================= */
  const brViewport = document.getElementById('brViewport');
  const brStage = document.getElementById('brStage');
  const brBg = document.getElementById('brBg');
  const brEmptyHint = document.getElementById('brEmptyHint');
  const brLampBtn = document.getElementById('brLampBtn');
  const brJellyBubble = document.getElementById('brJellyBubble');
  const brJellyHeartBubble = document.getElementById('brJellyHeartBubble');
  const brWeatherCanvas = document.getElementById('brWeatherCanvas');
  const brWeatherCtx = brWeatherCanvas.getContext('2d');

  const brAtmoGrade = document.getElementById('brAtmoGrade');
  const brAtmoTint = document.getElementById('brAtmoTint');
  const brLampWarmGlow = document.getElementById('brLampWarmGlow');
  const brJellyGlowLayer = document.getElementById('brJellyGlowLayer');

  const brSleepBg = document.getElementById('brSleepBg');
  const brSleepSetupHint = document.getElementById('brSleepSetupHint');

  let isBedroomOpen = false;
  let bedroomLampOn = localStorage.getItem('cabin_bedroom_lamp_on') === 'true';
  let bedroomBgUrl = null;
  let sleepBgUrl = null;
  let weatherRafId = null;

  /* 檢查目前是否正在花園吊椅小睡（避免花園小睡時房間搶開睡眠畫面） */
  function isNappingInGarden() {
    if (window.CabinGarden && typeof window.CabinGarden.isNapping === 'function') {
      return window.CabinGarden.isNapping();
    }
    try {
      const raw = JSON.parse(localStorage.getItem('cabin_garden_state') || '{}');
      return Boolean(raw?.nap?.active);
    } catch {
      return false;
    }
  }

  /* =========================
     5. 照片永久儲存（房間背景 + 睡眠背景）
     ========================= */
  async function loadSavedBedroomImages() {
    try {
      const brBlob = await app.db.get('kv', 'bedroom_bg_blob');
      if (brBlob instanceof Blob) {
        if (bedroomBgUrl) URL.revokeObjectURL(bedroomBgUrl);
        bedroomBgUrl = URL.createObjectURL(brBlob);
        brBg.src = bedroomBgUrl;
      }
    } catch (err) {
      console.warn('讀取房間背景失敗：', err);
    }

    try {
      const slBlob = await app.db.get('kv', 'sleep_bg_blob');
      if (slBlob instanceof Blob) {
        if (sleepBgUrl) URL.revokeObjectURL(sleepBgUrl);
        sleepBgUrl = URL.createObjectURL(slBlob);
        brSleepBg.src = sleepBgUrl;
      }
    } catch (err) {
      console.warn('讀取睡眠背景失敗：', err);
    }
  }

  async function saveSleepBgFile(file) {
    if (!file) return;
    try {
      await app.db.set('kv', file, 'sleep_bg_blob');
      if (sleepBgUrl) URL.revokeObjectURL(sleepBgUrl);
      sleepBgUrl = URL.createObjectURL(file);
      brSleepBg.src = sleepBgUrl;
      app.showToast('睡眠畫面背景已更新並儲存');
    } catch {
      app.showToast('睡眠照片儲存失敗，請再試一次');
    }
  }

  brBg.addEventListener('load', () => {
    brEmptyHint.classList.add('hidden');
    syncBedroomStageSize(true);
  });

  brBg.addEventListener('error', () => {
    brEmptyHint.classList.remove('hidden');
    syncBedroomStageSize(true);
  });

  brSleepBg.addEventListener('load', () => {
    brSleepBg.classList.add('loaded');
    brSleepSetupHint.classList.add('hidden');
  });

  brSleepBg.addEventListener('error', () => {
    brSleepBg.classList.remove('loaded');
    brSleepSetupHint.classList.remove('hidden');
  });

  document.getElementById('brBgFileInput')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await app.db.set('kv', file, 'bedroom_bg_blob');
      if (bedroomBgUrl) URL.revokeObjectURL(bedroomBgUrl);
      bedroomBgUrl = URL.createObjectURL(file);
      brBg.src = bedroomBgUrl;
      app.showToast('房間照片已更新並儲存');
    } catch {
      app.showToast('房間照片儲存失敗，請再試一次');
    } finally {
      e.target.value = '';
    }
  });

  document.getElementById('brResetBgBtn')?.addEventListener('click', async () => {
    await app.db.delete('kv', 'bedroom_bg_blob');
    if (bedroomBgUrl) {
      URL.revokeObjectURL(bedroomBgUrl);
      bedroomBgUrl = null;
    }
    brBg.src = './bedroom.jpg';
    app.showToast('已切回預設 bedroom.jpg');
  });

  document.getElementById('brSleepFileInput')?.addEventListener('change', async (e) => {
    await saveSleepBgFile(e.target.files?.[0]);
    e.target.value = '';
  });

  document.getElementById('brSleepQuickInput')?.addEventListener('change', async (e) => {
    await saveSleepBgFile(e.target.files?.[0]);
    e.target.value = '';
  });

  document.getElementById('brResetSleepBtn')?.addEventListener('click', async () => {
    await app.db.delete('kv', 'sleep_bg_blob');
    if (sleepBgUrl) {
      URL.revokeObjectURL(sleepBgUrl);
      sleepBgUrl = null;
    }
    brSleepBg.src = './sleep.jpg';
    app.showToast('已切回預設 sleep.jpg');
  });

  /* =========================
     6. 舞台比例鎖定 & 滑動
     ========================= */
  function syncBedroomStageSize(centerView = false) {
    const ratio = (brBg.naturalWidth && brBg.naturalHeight)
      ? brBg.naturalWidth / brBg.naturalHeight
      : 9 / 16;
    const vh = window.innerHeight;
    const stageW = Math.round(vh * ratio);
    brStage.style.height = `${vh}px`;
    brStage.style.width = `${stageW}px`;
    resizeBedroomWeather();

    if (centerView && brViewport.scrollWidth > brViewport.clientWidth) {
      brViewport.scrollLeft = (brViewport.scrollWidth - brViewport.clientWidth) / 2;
    }
  }

  window.addEventListener('resize', () => {
    if (isBedroomOpen) syncBedroomStageSize(false);
  });

  let brPointerDown = false;
  let brStartX = 0;
  let brStartScroll = 0;
  let brDragDist = 0;

  brViewport.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    brPointerDown = true;
    brDragDist = 0;
    brStartX = e.pageX;
    brStartScroll = brViewport.scrollLeft;
    brViewport.classList.add('dragging');
  });

  window.addEventListener('mousemove', (e) => {
    if (!brPointerDown) return;
    const dx = e.pageX - brStartX;
    brDragDist = Math.abs(dx);
    brViewport.scrollLeft = brStartScroll - dx;
  });

  window.addEventListener('mouseup', () => {
    brPointerDown = false;
    brViewport.classList.remove('dragging');
  });

  brViewport.addEventListener('click', (e) => {
    if (brDragDist > 8) {
      e.preventDefault();
      e.stopPropagation();
      brDragDist = 0;
    }
  }, true);

  /* =========================
     7. 同步客廳光線、天氣 + 臥室獨立小燈（純 CSS 輕量版）
     ========================= */
  const LIGHTING_STOPS = [
    { h: 0.0,  dark: 0.64, r: 14, g: 18, b: 34, tint: [24, 38, 72, 0.16] },
    { h: 5.0,  dark: 0.54, r: 16, g: 22, b: 40, tint: [42, 58, 96, 0.16] },
    { h: 6.5,  dark: 0.22, r: 34, g: 28, b: 36, tint: [255, 206, 152, 0.16] },
    { h: 8.5,  dark: 0.04, r: 28, g: 24, b: 22, tint: [255, 232, 196, 0.06] },
    { h: 12.0, dark: 0.00, r: 18, g: 14, b: 12, tint: [255, 244, 224, 0.00] },
    { h: 15.0, dark: 0.05, r: 24, g: 18, b: 14, tint: [255, 222, 178, 0.05] },
    { h: 16.8, dark: 0.20, r: 42, g: 24, b: 16, tint: [242, 152, 82, 0.18] },
    { h: 18.0, dark: 0.36, r: 34, g: 20, b: 24, tint: [228, 118, 68, 0.20] },
    { h: 19.3, dark: 0.52, r: 18, g: 18, b: 32, tint: [46, 44, 82, 0.16] },
    { h: 21.0, dark: 0.62, r: 14, g: 18, b: 34, tint: [24, 38, 72, 0.16] },
    { h: 24.0, dark: 0.64, r: 14, g: 18, b: 34, tint: [24, 38, 72, 0.16] }
  ];

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function sampleLighting(hourFloat) {
    const h = ((hourFloat % 24) + 24) % 24;
    for (let i = 0; i < LIGHTING_STOPS.length - 1; i++) {
      const a = LIGHTING_STOPS[i];
      const b = LIGHTING_STOPS[i + 1];
      if (h >= a.h && h <= b.h) {
        const t = (h - a.h) / (b.h - a.h || 1);
        return {
          dark: lerp(a.dark, b.dark, t),
          r: Math.round(lerp(a.r, b.r, t)),
          g: Math.round(lerp(a.g, b.g, t)),
          b: Math.round(lerp(a.b, b.b, t)),
          tint: [
            Math.round(lerp(a.tint[0], b.tint[0], t)),
            Math.round(lerp(a.tint[1], b.tint[1], t)),
            Math.round(lerp(a.tint[2], b.tint[2], t)),
            lerp(a.tint[3], b.tint[3], t)
          ]
        };
      }
    }
    return LIGHTING_STOPS[0];
  }

  let lastWeatherType = '';

  function syncBedroomLighting() {
    const env = app.getEnvState();
    const mins = typeof env.minutes === 'number' ? env.minutes : 900;
    const weather = env.weather || 'clear';
    const light = sampleLighting(mins / 60);

    const weatherDimBonus = weather === 'rain' ? 0.08 : (weather === 'fog' ? 0.04 : 0);
    const baseDark = Math.min(0.70, light.dark + weatherDimBonus);

    if (bedroomLampOn) {
      const topDark = (baseDark * 0.66).toFixed(3);
      const bottomDark = (baseDark * 0.26).toFixed(3);
      brAtmoGrade.style.background = `linear-gradient(180deg, rgba(${light.r},${light.g},${light.b},${topDark}) 0%, rgba(${light.r},${light.g},${light.b},${bottomDark}) 100%)`;
      brLampWarmGlow.style.opacity = (0.55 + baseDark * 0.45).toFixed(2);
    } else {
      brAtmoGrade.style.background = `rgba(${light.r},${light.g},${light.b},${baseDark.toFixed(3)})`;
      brLampWarmGlow.style.opacity = '0';
    }

    const [tr, tg, tb, ta] = light.tint;
    brAtmoTint.style.background = ta > 0.005 ? `rgba(${tr},${tg},${tb},${ta.toFixed(3)})` : 'transparent';
    brJellyGlowLayer.style.opacity = (baseDark * (bedroomLampOn ? 0.4 : 0.85)).toFixed(2);

    brLampBtn.classList.toggle('on', bedroomLampOn);
    localStorage.setItem('cabin_bedroom_lamp_on', String(bedroomLampOn));

    if (lastWeatherType !== weather) {
      lastWeatherType = weather;
      resetBedroomWeatherParticles();
    }
  }

  brLampBtn.addEventListener('click', () => {
    bedroomLampOn = !bedroomLampOn;
    syncBedroomLighting();
    app.showToast(bedroomLampOn ? '打開了房間的小燈' : '關上了房間的小燈');
  });

  /* 窗外天氣粒子（需要時才跑，不空轉） */
  let brParticles = [];
  let brW = 240;
  let brH = 260;

  function resizeBedroomWeather() {
    const clip = brWeatherCanvas.parentElement;
    if (!clip) return;
    const rect = clip.getBoundingClientRect();
    brW = Math.max(80, Math.round(rect.width));
    brH = Math.max(80, Math.round(rect.height));
    brWeatherCanvas.width = brW;
    brWeatherCanvas.height = brH;
    resetBedroomWeatherParticles();
  }

  function resetBedroomWeatherParticles() {
    brParticles = [];
    const env = app.getEnvState();
    const w = env.weather || 'clear';

    if (w === 'rain') {
      for (let i = 0; i < 48; i++) {
        brParticles.push({
          x: Math.random() * brW,
          y: Math.random() * brH,
          len: 9 + Math.random() * 12,
          vx: -1.1 - Math.random() * 0.6,
          vy: 8.2 + Math.random() * 4.8,
          a: 0.2 + Math.random() * 0.26
        });
      }
    } else if (w === 'snow') {
      for (let i = 0; i < 42; i++) {
        brParticles.push({
          x: Math.random() * brW,
          y: Math.random() * brH,
          r: 1.1 + Math.random() * 2.0,
          vx: -0.3 + Math.random() * 0.6,
          vy: 0.55 + Math.random() * 0.95,
          phase: Math.random() * Math.PI * 2,
          a: 0.4 + Math.random() * 0.4
        });
      }
    } else if (w === 'fog') {
      for (let i = 0; i < 6; i++) {
        brParticles.push({
          x: Math.random() * brW,
          y: brH * (0.2 + Math.random() * 0.65),
          r: brW * (0.18 + Math.random() * 0.14),
          vx: 0.14 + Math.random() * 0.16,
          a: 0.08 + Math.random() * 0.07
        });
      }
    } else {
      for (let i = 0; i < 18; i++) {
        brParticles.push({
          x: Math.random() * brW,
          y: Math.random() * (brH * 0.55),
          r: 0.7 + Math.random() * 1.1,
          phase: Math.random() * Math.PI * 2,
          speed: 0.015 + Math.random() * 0.02
        });
      }
    }
  }

  function shouldAnimateBrWeather() {
    if (!isBedroomOpen || sleepState.jichuSleeping) return false;
    if (document.visibilityState !== 'visible') return false;
    const env = app.getEnvState();
    const w = env.weather || 'clear';
    const slot = env.effectiveTime || 'afternoon';
    if (w === 'clear' && slot !== 'night') return false;
    return true;
  }

  function syncBrWeatherLoop() {
    if (shouldAnimateBrWeather()) {
      if (!weatherRafId) weatherRafId = requestAnimationFrame(renderBedroomWeatherLoop);
    } else {
      if (weatherRafId) {
        cancelAnimationFrame(weatherRafId);
        weatherRafId = null;
      }
      brWeatherCtx.clearRect(0, 0, brW, brH);
    }
  }

  function renderBedroomWeatherLoop() {
    weatherRafId = null;
    if (!shouldAnimateBrWeather()) return;

    brWeatherCtx.clearRect(0, 0, brW, brH);
    const env = app.getEnvState();
    const w = env.weather || 'clear';
    const slot = env.effectiveTime || 'afternoon';

    if (w === 'rain') {
      brWeatherCtx.lineWidth = 1.0;
      for (const p of brParticles) {
        brWeatherCtx.strokeStyle = `rgba(216, 234, 252, ${p.a})`;
        brWeatherCtx.beginPath();
        brWeatherCtx.moveTo(p.x, p.y);
        brWeatherCtx.lineTo(p.x + p.vx * 1.4, p.y + p.len);
        brWeatherCtx.stroke();
        p.x += p.vx;
        p.y += p.vy;
        if (p.y > brH || p.x < -10) {
          p.x = Math.random() * (brW + 30);
          p.y = -12;
        }
      }
    } else if (w === 'snow') {
      for (const p of brParticles) {
        p.phase += 0.02;
        p.x += p.vx + Math.sin(p.phase) * 0.3;
        p.y += p.vy;
        if (p.y > brH) {
          p.y = -5;
          p.x = Math.random() * brW;
        }
        brWeatherCtx.fillStyle = `rgba(245, 248, 255, ${p.a})`;
        brWeatherCtx.beginPath();
        brWeatherCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        brWeatherCtx.fill();
      }
    } else if (w === 'fog') {
      for (const p of brParticles) {
        p.x += p.vx;
        if (p.x - p.r > brW) p.x = -p.r;
        const g = brWeatherCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, `rgba(222, 232, 242, ${p.a})`);
        g.addColorStop(1, 'rgba(222, 232, 242, 0)');
        brWeatherCtx.fillStyle = g;
        brWeatherCtx.beginPath();
        brWeatherCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        brWeatherCtx.fill();
      }
    } else if (slot === 'night') {
      for (const p of brParticles) {
        p.phase += p.speed;
        const alpha = 0.18 + 0.5 * (0.5 + 0.5 * Math.sin(p.phase));
        brWeatherCtx.fillStyle = `rgba(255, 246, 218, ${alpha})`;
        brWeatherCtx.beginPath();
        brWeatherCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        brWeatherCtx.fill();
      }
    }

    weatherRafId = requestAnimationFrame(renderBedroomWeatherLoop);
  }

  app.on('env:change', () => {
    syncBedroomLighting();
    syncBrWeatherLoop();
  });

  document.addEventListener('visibilitychange', syncBrWeatherLoop);

  setInterval(() => {
    if (isBedroomOpen) syncBedroomLighting();
    renderJellyfishUI(false);
  }, 30000);

  /* =========================
     8. 水母狀態與餵食系統
     ========================= */
  const JELLY_STORAGE_KEY = 'cabin_jellyfish_state';
  const MAX_FEED_LOGS = 10;

  let jellyData = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem(JELLY_STORAGE_KEY) || 'null');
      if (saved && typeof saved === 'object') {
        return Object.assign(
          {
            lastFedAt: Date.now() - 2 * 3600 * 1000,
            lastFedBy: '霽初',
            hungerHours: 10,
            feedLogs: []
          },
          saved,
          { feedLogs: Array.isArray(saved.feedLogs) ? saved.feedLogs.slice(0, MAX_FEED_LOGS) : [] }
        );
      }
    } catch {}
    return {
      lastFedAt: Date.now() - 2 * 3600 * 1000,
      lastFedBy: '霽初',
      hungerHours: 10,
      feedLogs: []
    };
  })();

  function getJellyfishState() {
    const now = Date.now();
    const diffMs = Math.max(0, now - (Number(jellyData.lastFedAt) || now));
    const hoursSinceFed = diffMs / (3600 * 1000);
    const interval = Number(jellyData.hungerHours) || 10;
    const isHungry = hoursSinceFed >= interval;
    return {
      isHungry,
      hoursSinceFed: Number(hoursSinceFed.toFixed(1)),
      hungerHours: interval,
      lastFedAt: jellyData.lastFedAt,
      lastFedBy: jellyData.lastFedBy || '霽初',
      feedLogs: Array.isArray(jellyData.feedLogs) ? jellyData.feedLogs.slice(0, MAX_FEED_LOGS) : []
    };
  }

  function formatDateTime(ts) {
    if (!ts) return '--:--';
    const d = new Date(ts);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${mm}/${dd} ${hh}:${mi}`;
  }

  function saveJellyData(emitEvent = true) {
    jellyData.feedLogs = Array.isArray(jellyData.feedLogs)
      ? jellyData.feedLogs.slice(0, MAX_FEED_LOGS)
      : [];
    localStorage.setItem(JELLY_STORAGE_KEY, JSON.stringify(jellyData));
    if (emitEvent) {
      app.emit('jellyfish:change', getJellyfishState());
    }
  }

  function showJellyHeartBubble() {
    brJellyHeartBubble.classList.remove('pop');
    void brJellyHeartBubble.offsetWidth;
    brJellyHeartBubble.classList.add('pop');
  }

  function renderJellyfishUI(emitEvent = false) {
    const st = getJellyfishState();
    brJellyBubble.classList.toggle('show', st.isHungry);

    const dot = document.getElementById('brJellyStatusDot');
    const title = document.getElementById('brJellyStatusTitle');
    const desc = document.getElementById('brJellyStatusDesc');
    const logList = document.getElementById('brFeedLogList');

    if (dot && title && desc) {
      dot.classList.toggle('hungry', st.isHungry);
      if (st.isHungry) {
        title.textContent = '水母們肚子餓了';
        desc.textContent = `距離上次餵食（${st.lastFedBy} · ${formatDateTime(st.lastFedAt)}）已經過了 ${st.hoursSinceFed} 小時，正貼著缸壁打轉。`;
      } else {
        title.textContent = '水母們吃得飽飽的';
        desc.textContent = `上次由 ${st.lastFedBy} 在 ${formatDateTime(st.lastFedAt)} 餵食（約 ${st.hoursSinceFed} 小時前）。`;
      }
    }

    document.querySelectorAll('#brHungerIntervalGrid .chip-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.hours) === st.hungerHours);
    });

    if (logList) {
      if (!st.feedLogs.length) {
        logList.innerHTML = `<div class="hint-text" style="margin:0;">還沒有餵食紀錄。</div>`;
      } else {
        logList.innerHTML = st.feedLogs.map((item) => `
          <div class="br-feed-log-item">
            <span>${item.by} 餵了豐年蝦${item.note ? ` · ${item.note}` : ''}</span>
            <span>${formatDateTime(item.time)}</span>
          </div>
        `).join('');
      }
    }

    if (emitEvent) {
      app.emit('jellyfish:change', st);
    }
  }

  function feedJellyfish(by = '霽初', note = '') {
    const now = Date.now();
    jellyData.lastFedAt = now;
    jellyData.lastFedBy = by;
    jellyData.feedLogs = [
      { time: now, by, note },
      ...(Array.isArray(jellyData.feedLogs) ? jellyData.feedLogs : [])
    ].slice(0, MAX_FEED_LOGS);

    saveJellyData(true);
    renderJellyfishUI(false);
    showJellyHeartBubble();
    app.emit('jellyfish:fed', { by, time: now, note });
    app.showToast(by === '晏聿' ? '晏聿剛才幫你餵了水母' : '餵完豐年蝦了 ❤️');
  }

  function openJellyModal() {
    renderJellyfishUI(false);
    jellyModal.classList.add('open');
  }

  function closeJellyModal() {
    jellyModal.classList.remove('open');
  }

  document.getElementById('brHotspotJelly').addEventListener('click', openJellyModal);
  brJellyBubble.addEventListener('click', (e) => {
    e.stopPropagation();
    feedJellyfish('霽初');
  });

  document.getElementById('brCloseJellyModal').addEventListener('click', closeJellyModal);
  jellyModal.addEventListener('click', (e) => {
    if (e.target === jellyModal) closeJellyModal();
  });

  document.getElementById('brBtnFeedJelly').addEventListener('click', () => {
    feedJellyfish('霽初');
  });

  document.getElementById('brBtnSimulateHungry').addEventListener('click', () => {
    const interval = Number(jellyData.hungerHours) || 10;
    jellyData.lastFedAt = Date.now() - (interval + 0.5) * 3600 * 1000;
    saveJellyData(true);
    renderJellyfishUI(false);
    closeJellyModal();
    app.showToast('水母現在餓了，點泡泡就能直接餵食');
  });

  document.getElementById('brHungerIntervalGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-hours]');
    if (!btn) return;
    jellyData.hungerHours = Number(btn.dataset.hours) || 10;
    saveJellyData(true);
    renderJellyfishUI(false);
  });

  /* =========================
     9. 睡眠與起床系統（同步頂部狀態燈 + 偷玩手機）
     ========================= */
  const SLEEP_STORAGE_KEY = 'cabin_sleep_state';

  let sleepState = (() => {
    try {
      return Object.assign(
        {
          jichuSleeping: false,
          jichuSleepAt: null,
          jichuWakeAt: null,
          yanyuSleeping: false,
          yanyuSleepNote: ''
        },
        JSON.parse(localStorage.getItem(SLEEP_STORAGE_KEY) || '{}')
      );
    } catch {
      return {
        jichuSleeping: false,
        jichuSleepAt: null,
        jichuWakeAt: null,
        yanyuSleeping: false,
        yanyuSleepNote: ''
      };
    }
  })();

  function persistSleepState(emitEvent = true) {
    localStorage.setItem(SLEEP_STORAGE_KEY, JSON.stringify(sleepState));
    if (emitEvent) {
      app.emit('sleep:change', { ...sleepState });
    }
  }

  function setJichuSleeping(isSleeping, syncPresence = true) {
    const next = Boolean(isSleeping);
    sleepState.jichuSleeping = next;
    if (next) {
      sleepState.jichuSleepAt = Date.now();
      sleepOverlay.classList.add('open');
      if (syncPresence && app.setJichuPresence) {
        app.setJichuPresence('sleeping', false);
      }
    } else {
      sleepState.jichuWakeAt = Date.now();
      sleepOverlay.classList.remove('open');
      if (syncPresence && app.setJichuPresence) {
        app.setJichuPresence('home', false);
      }
    }
    syncBrWeatherLoop();
    persistSleepState(true);
  }

  function setYanyuSleeping(isSleeping, note = '') {
    sleepState.yanyuSleeping = Boolean(isSleeping);
    if (typeof note === 'string') sleepState.yanyuSleepNote = note;
    persistSleepState(true);
  }

  document.getElementById('brHotspotBed').addEventListener('click', () => {
    setJichuSleeping(true, true);
  });

  document.getElementById('brWakeBtn').addEventListener('click', () => {
    setJichuSleeping(false, true);
    app.showToast('早安，清醒一點再下床吧');
  });

  // 睡覺時偷玩手機按鍵
  document.getElementById('brSleepPhoneBtn').addEventListener('click', () => {
    app.openModule('phone', { from: 'sleep' });
  });

  /* =========================
     10. 床頭櫃打開手機、上閣樓 & 進出房間控制
     ========================= */
  document.getElementById('brHotspotNightstand').addEventListener('click', () => {
    app.openModule('phone', { from: 'bedroom' });
  });

  document.getElementById('brAtticBtn').addEventListener('click', () => {
    app.openModule('attic', { from: 'bedroom' });
  });

  function openBedroomScene() {
    isBedroomOpen = true;
    bedroomOverlay.classList.add('open');
    syncBedroomStageSize(true);
    syncBedroomLighting();
    renderJellyfishUI(false);
    syncBrWeatherLoop();
    app.emit('bedroom:enter', { inBedroom: true });
  }

  function closeBedroomScene() {
    isBedroomOpen = false;
    bedroomOverlay.classList.remove('open');
    closeJellyModal();
    syncBrWeatherLoop();
    app.emit('bedroom:leave', { inBedroom: false });
  }

  document.getElementById('brExitBtn').addEventListener('click', closeBedroomScene);

  app.registerModule('bedroom', {
    title: '房間',
    open(_mount, { close, params }) {
      close();
      openBedroomScene();
      if (params?.carriedFromGarden && !sleepState.jichuSleeping) {
        setJichuSleeping(true, false);
      }
    }
  });

  window.CabinBedroom = {
    open: openBedroomScene,
    close: closeBedroomScene,
    isOpen: () => isBedroomOpen,
    getJellyfishState,
    feedJellyfish,
    setJellyfishIntervalHours(hours) {
      jellyData.hungerHours = Math.max(1, Number(hours) || 10);
      saveJellyData(true);
      renderJellyfishUI(false);
    },
    getSleepState: () => ({ ...sleepState }),
    setJichuSleeping,
    setYanyuSleeping,
    isLampOn: () => bedroomLampOn,
    setLampOn(next) {
      bedroomLampOn = Boolean(next);
      syncBedroomLighting();
    }
  };

  /* =========================
     11. 同步頂部狀態燈 & 初始化載入（重整自動鎖定睡覺畫面，但不搶花園小睡）
     ========================= */
  app.on('presence:change', (presence) => {
    const jMode = presence?.jichu?.mode;
    if (jMode === 'sleeping' && !sleepState.jichuSleeping) {
      if (isNappingInGarden()) return;
      if (!isBedroomOpen) openBedroomScene();
      setJichuSleeping(true, false);
    } else if (jMode && jMode !== 'sleeping' && sleepState.jichuSleeping) {
      setJichuSleeping(false, false);
    }
  });

  loadSavedBedroomImages();
  renderJellyfishUI(false);

  // 若上次進入房間睡覺還沒按起床，重整後自動回到房間並鎖定在睡覺畫面（花園小睡時不介入）
  const initPresence = app.getPresence ? app.getPresence() : null;
  if (!isNappingInGarden() && (sleepState.jichuSleeping || initPresence?.jichu?.mode === 'sleeping')) {
    openBedroomScene();
    sleepState.jichuSleeping = true;
    sleepOverlay.classList.add('open');
    syncBrWeatherLoop();
    persistSleepState(false);
  }
})();
