(() => {
  const app = window.CabinApp;
  if (!app) {
    console.warn('bedroom.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 注入房間與睡眠畫面專屬樣式
     ========================= */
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
      inset: -20px;
      background-size: cover;
      background-position: center;
      filter: blur(26px) brightness(0.24);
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

    /* 室內開燈與窗外天色分離 SVG 層 */
    .br-lighting-svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 3;
    }

    .br-lighting-svg rect,
    .br-lighting-svg ellipse {
      transition: opacity 0.7s ease, fill 0.7s ease;
    }

    /* 窗外天氣層（柔焦貼合房間大片窗戶） */
    .br-weather-layer {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 4;
      -webkit-mask-image: linear-gradient(180deg, transparent 9%, #000 15%, #000 47%, transparent 53%);
      mask-image: linear-gradient(180deg, transparent 9%, #000 15%, #000 47%, transparent 53%);
    }

    .br-weather-clip {
      position: absolute;
      left: 5%;
      top: 11%;
      width: 67%;
      height: 41%;
      overflow: hidden;
      -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 6%, #000 94%, transparent 100%);
      mask-image: linear-gradient(90deg, transparent 0%, #000 6%, #000 94%, transparent 100%);
    }

    #brWeatherCanvas {
      width: 100%;
      height: 100%;
      display: block;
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
      background: rgba(20, 15, 12, 0.58);
      color: var(--warm-text, #f6ece0);
      font-size: 11px;
      letter-spacing: 0.12em;
      writing-mode: vertical-rl;
      cursor: pointer;
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.36);
      transition: transform 0.2s ease, background 0.2s ease, border-color 0.2s ease;
    }

    .br-exit-btn:hover {
      background: rgba(38, 28, 21, 0.84);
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
      background: rgba(20, 15, 12, 0.58);
      color: rgba(245, 232, 216, 0.72);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.35);
      transition: all 0.3s ease;
    }

    .br-lamp-btn:hover {
      background: rgba(38, 28, 21, 0.84);
      border-color: rgba(246, 214, 173, 0.45);
    }

    .br-lamp-btn:active {
      transform: translate(-50%, -50%) scale(0.93);
    }

    .br-lamp-btn.on {
      border-color: rgba(245, 198, 128, 0.72);
      background: rgba(62, 43, 24, 0.78);
      color: #ffe2a8;
      box-shadow: 0 0 16px rgba(240, 184, 102, 0.35);
    }

    /* 水母肚子餓提示小泡泡（點了直接餵食） */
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
      background: rgba(16, 28, 42, 0.76);
      color: #e6f5ff;
      font-size: 11px;
      letter-spacing: 0.05em;
      white-space: nowrap;
      cursor: pointer;
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.38), 0 0 12px rgba(132, 204, 255, 0.25);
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
      background: rgba(16, 28, 42, 0.78);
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
      0%, 100% {
        transform: translate(-50%, -100%) translateY(0px);
      }
      50% {
        transform: translate(-50%, -100%) translateY(-5px);
      }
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
      background: rgba(34, 20, 26, 0.76);
      font-size: 13px;
      line-height: 1;
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.34), 0 0 12px rgba(255, 146, 174, 0.32);
    }

    .br-jelly-heart-bubble::after {
      content: "";
      position: absolute;
      left: 50%;
      bottom: -4px;
      transform: translateX(-50%) rotate(45deg);
      width: 7px;
      height: 7px;
      background: rgba(34, 20, 26, 0.78);
      border-right: 1px solid rgba(255, 192, 208, 0.45);
      border-bottom: 1px solid rgba(255, 192, 208, 0.45);
    }

    .br-jelly-heart-bubble.pop {
      animation: brHeartPop 1.7s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }

    @keyframes brHeartPop {
      0% {
        opacity: 0;
        transform: translate(-50%, -85%) scale(0.7);
      }
      18% {
        opacity: 1;
        transform: translate(-50%, -108%) scale(1.06);
      }
      70% {
        opacity: 1;
        transform: translate(-50%, -125%) scale(1);
      }
      100% {
        opacity: 0;
        transform: translate(-50%, -152%) scale(0.92);
      }
    }

    /* 睡眠畫面：位在頂部 HUD(20)之上，畫面純淨只保留起床按鍵 */
    .br-sleep-overlay {
      position: fixed;
      inset: 0;
      z-index: 35;
      background: radial-gradient(circle at 50% 35%, #191d2c 0%, #090b12 100%);
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.55s ease;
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
      background: linear-gradient(180deg, rgba(6, 8, 14, 0.14) 0%, rgba(6, 8, 14, 0.08) 55%, rgba(6, 8, 14, 0.48) 100%);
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

    .br-wake-btn {
      position: relative;
      z-index: 2;
      padding: 12px 34px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.28);
      background: rgba(20, 16, 14, 0.52);
      color: #f6ece0;
      font-size: 14px;
      font-family: inherit;
      letter-spacing: 0.18em;
      text-indent: 0.18em;
      cursor: pointer;
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow: 0 8px 28px rgba(0, 0, 0, 0.42);
      transition: background 0.25s ease, border-color 0.25s ease, transform 0.15s ease;
    }

    .br-wake-btn:hover {
      background: rgba(42, 32, 26, 0.74);
      border-color: rgba(229, 169, 103, 0.65);
    }

    .br-wake-btn:active {
      transform: scale(0.96);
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
  const bedroomOverlay = document.createElement('div');
  bedroomOverlay.id = 'bedroomSceneOverlay';
  bedroomOverlay.className = 'br-overlay';
  bedroomOverlay.innerHTML = `
    <div class="br-ambient-backdrop" id="brAmbientBackdrop"></div>

    <div class="br-viewport" id="brViewport">
      <div class="br-stage" id="brStage">
        <img id="brBg" class="br-bg" src="./bedroom.jpg" alt="臥室主畫面" />

        <div class="br-empty-hint hidden" id="brEmptyHint">
          <div>還沒有放房間照片</div>
          <div style="font-size:12px;">點右上角設定就能上傳房間背景，或把圖片命名為 bedroom.jpg 放進同資料夾</div>
        </div>

        <!-- 室內開燈與窗外時間亮度分離層（同步客廳時間） -->
        <svg class="br-lighting-svg" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <filter id="bedroomWindowSoftBlur" x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur stdDeviation="16" />
            </filter>

            <mask id="bedroomMaskWindowOnly">
              <rect width="1000" height="1000" fill="black" />
              <polygon
                points="52,114 714,146 708,504 58,516"
                fill="white"
                filter="url(#bedroomWindowSoftBlur)"
              />
            </mask>

            <mask id="bedroomMaskIndoorOnly">
              <rect width="1000" height="1000" fill="white" />
              <polygon
                points="52,114 714,146 708,504 58,516"
                fill="black"
                filter="url(#bedroomWindowSoftBlur)"
              />
            </mask>
          </defs>

          <!-- 室內變暗層（開燈時淡出） -->
          <rect id="brSvgIndoorDark" width="1000" height="1000" fill="rgb(10,12,22)" opacity="0" mask="url(#bedroomMaskIndoorOnly)" />
          <!-- 室內開燈後的柔和暖光 -->
          <rect id="brSvgIndoorWarmSoft" width="1000" height="1000" fill="#ffbe73" opacity="0" style="mix-blend-mode: soft-light;" mask="url(#bedroomMaskIndoorOnly)" />
          <rect id="brSvgIndoorWarmLift" width="1000" height="1000" fill="#ffd9a6" opacity="0" style="mix-blend-mode: screen;" mask="url(#bedroomMaskIndoorOnly)" />

          <!-- 窗外亮度與天色層（永遠跟隨客廳時間） -->
          <rect id="brSvgWindowDark" width="1000" height="1000" fill="rgb(8,14,30)" opacity="0" style="mix-blend-mode: multiply;" mask="url(#bedroomMaskWindowOnly)" />
          <rect id="brSvgWindowTint" width="1000" height="1000" fill="#ffae68" opacity="0" style="mix-blend-mode: soft-light;" mask="url(#bedroomMaskWindowOnly)" />

          <!-- 深夜時水母缸保留一點微弱的藍白柔光 -->
          <ellipse id="brSvgJellyGlow" cx="136" cy="472" rx="95" ry="62" fill="rgba(138, 210, 255, 0.24)" opacity="0" style="mix-blend-mode: screen;" filter="url(#bedroomWindowSoftBlur)" />
        </svg>

        <!-- 窗外天氣粒子（同步客廳天氣） -->
        <div class="br-weather-layer">
          <div class="br-weather-clip">
            <canvas id="brWeatherCanvas"></canvas>
          </div>
        </div>

        <!-- 回到客廳 -->
        <button class="br-exit-btn" id="brExitBtn" type="button">
          回客廳 →
        </button>

        <!-- 水母肚子餓提示泡泡（點一下直接餵食） -->
        <button class="br-jelly-bubble" id="brJellyBubble" type="button" aria-label="水母肚子餓了，點擊直接餵食">
          <span class="br-jelly-bubble-dot"></span>
          <span>肚子餓了</span>
        </button>

        <!-- 餵食後彈出的 ❤️ 小泡泡 -->
        <div class="br-jelly-heart-bubble" id="brJellyHeartBubble" aria-hidden="true">❤️</div>

        <!-- 左邊水母缸互動熱區（點了打開水母彈窗） -->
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

        <!-- 床互動熱區（點擊進入睡眠畫面） -->
        <button class="hotspot" id="brHotspotBed" type="button"
          style="left: 22%; top: 56%; width: 60%; height: 30%;" aria-label="上床睡覺">
          <span class="hotspot-dot"></span>
          <span class="hotspot-label">睡覺</span>
        </button>

        <!-- 右下角床頭櫃（點擊打開手機） -->
        <button class="hotspot" id="brHotspotNightstand" type="button"
          style="left: 81.5%; top: 80%; width: 18%; height: 19%;" aria-label="打開手機">
          <span class="hotspot-dot"></span>
          <span class="hotspot-label">手機</span>
        </button>
      </div>
    </div>
  `;

  /* 睡眠畫面 DOM */
  const sleepOverlay = document.createElement('div');
  sleepOverlay.id = 'sleepScreenOverlay';
  sleepOverlay.className = 'br-sleep-overlay';
  sleepOverlay.innerHTML = `
    <img id="brSleepBg" class="br-sleep-bg" src="./sleep.jpg" alt="睡眠背景" />
    <div class="br-sleep-vignette"></div>

    <div class="br-sleep-setup-hint hidden" id="brSleepSetupHint">
      <div>還沒有設定睡眠畫面背景</div>
      <label class="btn primary" style="cursor:pointer;">
        選擇睡眠背景照片
        <input type="file" id="brSleepQuickInput" accept="image/*" hidden />
      </label>
    </div>

    <button class="br-wake-btn" id="brWakeBtn" type="button">起床</button>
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
          <p class="hint-text">平常水母餓了直接點缸上的小泡泡就能餵食，之後接上 <code>yanyu.js</code> 晏聿也會察覺並幫忙餵。</p>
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
  const brAmbientBackdrop = document.getElementById('brAmbientBackdrop');
  const brEmptyHint = document.getElementById('brEmptyHint');
  const brLampBtn = document.getElementById('brLampBtn');
  const brJellyBubble = document.getElementById('brJellyBubble');
  const brJellyHeartBubble = document.getElementById('brJellyHeartBubble');
  const brWeatherCanvas = document.getElementById('brWeatherCanvas');
  const brWeatherCtx = brWeatherCanvas.getContext('2d');

  const brSvgIndoorDark = document.getElementById('brSvgIndoorDark');
  const brSvgIndoorWarmSoft = document.getElementById('brSvgIndoorWarmSoft');
  const brSvgIndoorWarmLift = document.getElementById('brSvgIndoorWarmLift');
  const brSvgWindowDark = document.getElementById('brSvgWindowDark');
  const brSvgWindowTint = document.getElementById('brSvgWindowTint');
  const brSvgJellyGlow = document.getElementById('brSvgJellyGlow');

  const brSleepBg = document.getElementById('brSleepBg');
  const brSleepSetupHint = document.getElementById('brSleepSetupHint');

  let isBedroomOpen = false;
  let bedroomLampOn = localStorage.getItem('cabin_bedroom_lamp_on') === 'true';
  let bedroomBgUrl = null;
  let sleepBgUrl = null;
  let weatherRafId = null;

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
    brAmbientBackdrop.style.backgroundImage = `url("${brBg.src}")`;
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
     7. 同步客廳光線、天氣 + 臥室獨立小燈
     ========================= */
  const LIGHTING_STOPS = [
    { h: 0.0,  roomDark: 0.68, r: 10, g: 12, b: 22, winDark: 0.64, winTint: [34, 52, 102, 0.14] },
    { h: 5.0,  roomDark: 0.60, r: 12, g: 15, b: 28, winDark: 0.54, winTint: [52, 70, 118, 0.16] },
    { h: 6.5,  roomDark: 0.28, r: 26, g: 22, b: 30, winDark: 0.18, winTint: [255, 206, 152, 0.24] },
    { h: 8.5,  roomDark: 0.05, r: 24, g: 20, b: 18, winDark: 0.02, winTint: [255, 232, 196, 0.10] },
    { h: 12.0, roomDark: 0.00, r: 18, g: 14, b: 12, winDark: 0.00, winTint: [255, 244, 224, 0.00] },
    { h: 15.0, roomDark: 0.06, r: 22, g: 16, b: 12, winDark: 0.04, winTint: [255, 222, 178, 0.08] },
    { h: 16.8, roomDark: 0.22, r: 28, g: 18, b: 14, winDark: 0.18, winTint: [252, 162, 92, 0.26] },
    { h: 18.0, roomDark: 0.40, r: 22, g: 14, b: 18, winDark: 0.34, winTint: [236, 122, 74, 0.30] },
    { h: 19.3, roomDark: 0.56, r: 14, g: 13, b: 22, winDark: 0.50, winTint: [64, 54, 96, 0.18] },
    { h: 21.0, roomDark: 0.66, r: 10, g: 12, b: 22, winDark: 0.62, winTint: [34, 52, 102, 0.14] },
    { h: 24.0, roomDark: 0.68, r: 10, g: 12, b: 22, winDark: 0.64, winTint: [34, 52, 102, 0.14] }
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
          roomDark: lerp(a.roomDark, b.roomDark, t),
          r: Math.round(lerp(a.r, b.r, t)),
          g: Math.round(lerp(a.g, b.g, t)),
          b: Math.round(lerp(a.b, b.b, t)),
          winDark: lerp(a.winDark, b.winDark, t),
          winTint: [
            Math.round(lerp(a.winTint[0], b.winTint[0], t)),
            Math.round(lerp(a.winTint[1], b.winTint[1], t)),
            Math.round(lerp(a.winTint[2], b.winTint[2], t)),
            lerp(a.winTint[3], b.winTint[3], t)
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
    const baseRoomDark = Math.min(0.74, light.roomDark + weatherDimBonus * 0.5);
    const finalWinDark = Math.min(0.72, light.winDark + weatherDimBonus);

    brSvgWindowDark.setAttribute('fill', `rgb(${Math.max(6, light.r - 2)}, ${Math.max(10, light.g)}, ${Math.max(22, light.b + 6)})`);
    brSvgWindowDark.setAttribute('opacity', finalWinDark.toFixed(3));
    const [tr, tg, tb, ta] = light.winTint;
    brSvgWindowTint.setAttribute('fill', `rgb(${tr}, ${tg}, ${tb})`);
    brSvgWindowTint.setAttribute('opacity', ta.toFixed(3));

    brSvgIndoorDark.setAttribute('fill', `rgb(${light.r}, ${light.g}, ${light.b})`);
    if (bedroomLampOn) {
      const litRoomDark = Math.max(0, baseRoomDark * 0.24);
      brSvgIndoorDark.setAttribute('opacity', litRoomDark.toFixed(3));
      brSvgIndoorWarmSoft.setAttribute('opacity', (0.20 + baseRoomDark * 0.26).toFixed(3));
      brSvgIndoorWarmLift.setAttribute('opacity', (0.04 + baseRoomDark * 0.09).toFixed(3));
    } else {
      brSvgIndoorDark.setAttribute('opacity', baseRoomDark.toFixed(3));
      brSvgIndoorWarmSoft.setAttribute('opacity', '0');
      brSvgIndoorWarmLift.setAttribute('opacity', '0');
    }

    brSvgJellyGlow.setAttribute('opacity', (baseRoomDark * (bedroomLampOn ? 0.35 : 0.75)).toFixed(3));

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

  /* 窗外天氣粒子（同步客廳） */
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
      for (let i = 0; i < 64; i++) {
        brParticles.push({
          x: Math.random() * brW,
          y: Math.random() * brH,
          len: 9 + Math.random() * 13,
          vx: -1.1 - Math.random() * 0.7,
          vy: 8.5 + Math.random() * 5.2,
          a: 0.2 + Math.random() * 0.28
        });
      }
    } else if (w === 'snow') {
      for (let i = 0; i < 52; i++) {
        brParticles.push({
          x: Math.random() * brW,
          y: Math.random() * brH,
          r: 1.1 + Math.random() * 2.1,
          vx: -0.35 + Math.random() * 0.7,
          vy: 0.55 + Math.random() * 1.0,
          phase: Math.random() * Math.PI * 2,
          a: 0.4 + Math.random() * 0.42
        });
      }
    } else if (w === 'fog') {
      for (let i = 0; i < 7; i++) {
        brParticles.push({
          x: Math.random() * brW,
          y: brH * (0.2 + Math.random() * 0.65),
          r: brW * (0.18 + Math.random() * 0.14),
          vx: 0.14 + Math.random() * 0.18,
          a: 0.08 + Math.random() * 0.08
        });
      }
    } else {
      for (let i = 0; i < 20; i++) {
        brParticles.push({
          x: Math.random() * brW,
          y: Math.random() * (brH * 0.55),
          r: 0.7 + Math.random() * 1.2,
          phase: Math.random() * Math.PI * 2,
          speed: 0.015 + Math.random() * 0.02
        });
      }
    }
  }

  function renderBedroomWeatherLoop() {
    if (!isBedroomOpen) {
      weatherRafId = null;
      return;
    }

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
        p.x += p.vx + Math.sin(p.phase) * 0.32;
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
  });

  setInterval(() => {
    if (isBedroomOpen) syncBedroomLighting();
    renderJellyfishUI(false);
  }, 30000);

  /* =========================
     8. 水母狀態與餵食系統（紀錄只留最新 10 筆 + 餵完彈 ❤️）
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
    void brJellyHeartBubble.offsetWidth; // 重新觸發動畫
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

  // 點水母按鈕 -> 跳出彈窗；點飢餓泡泡 -> 直接餵食並彈出 ❤️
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
     9. 睡眠與起床系統（預留給 yanyu.js 讀取與同步）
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

  function setJichuSleeping(isSleeping) {
    const next = Boolean(isSleeping);
    sleepState.jichuSleeping = next;
    if (next) {
      sleepState.jichuSleepAt = Date.now();
      sleepOverlay.classList.add('open');
    } else {
      sleepState.jichuWakeAt = Date.now();
      sleepOverlay.classList.remove('open');
    }
    persistSleepState(true);
  }

  function setYanyuSleeping(isSleeping, note = '') {
    sleepState.yanyuSleeping = Boolean(isSleeping);
    if (typeof note === 'string') sleepState.yanyuSleepNote = note;
    persistSleepState(true);
  }

  document.getElementById('brHotspotBed').addEventListener('click', () => {
    setJichuSleeping(true);
  });

  document.getElementById('brWakeBtn').addEventListener('click', () => {
    setJichuSleeping(false);
    app.showToast('早安，清醒一點再下床吧');
  });

  /* =========================
     10. 床頭櫃打開手機 & 進出房間控制
     ========================= */
  document.getElementById('brHotspotNightstand').addEventListener('click', () => {
    app.openModule('phone', { from: 'bedroom' });
  });

  function openBedroomScene() {
    isBedroomOpen = true;
    bedroomOverlay.classList.add('open');
    syncBedroomStageSize(true);
    syncBedroomLighting();
    renderJellyfishUI(false);
    if (!weatherRafId) {
      weatherRafId = requestAnimationFrame(renderBedroomWeatherLoop);
    }
    app.emit('bedroom:enter', { inBedroom: true });
  }

  function closeBedroomScene() {
    isBedroomOpen = false;
    bedroomOverlay.classList.remove('open');
    closeJellyModal();
    if (weatherRafId) {
      cancelAnimationFrame(weatherRafId);
      weatherRafId = null;
    }
    app.emit('bedroom:leave', { inBedroom: false });
  }

  document.getElementById('brExitBtn').addEventListener('click', closeBedroomScene);

  app.registerModule('bedroom', {
    title: '房間',
    open(_mount, { close }) {
      close();
      openBedroomScene();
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
     11. 初始化載入
     ========================= */
  loadSavedBedroomImages();
  renderJellyfishUI(false);
})();
