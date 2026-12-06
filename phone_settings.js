(() => {
  const app = window.CabinApp;
  const phone = window.CabinPhone;
  if (!app || !phone) {
    console.warn('phone_settings.js 需要先載入 index.html 與 phone.js');
    return;
  }

  /* =========================
     1. 注入設定專屬樣式
     ========================= */
  const oldStyle = document.getElementById('phone-settings-styles');
  if (oldStyle) oldStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'phone-settings-styles';
  styleEl.textContent = `
    .set-wp-wrap {
      display: flex;
      gap: 12px;
      align-items: center;
      margin-bottom: 10px;
    }

    .set-wp-preview {
      width: 64px;
      height: 104px;
      border-radius: 12px;
      background-color: #000000;
      background-size: cover;
      background-position: center;
      border: 1px solid rgba(255, 255, 255, 0.22);
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      color: rgba(255, 255, 255, 0.45);
      font-size: 11px;
      overflow: hidden;
    }

    .set-theme-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
    }

    .set-theme-btn {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 10px 11px;
      border-radius: 13px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.04);
      color: #f6f4f0;
      font-size: 13px;
      font-family: inherit;
      cursor: pointer;
      transition: background 0.16s ease, border-color 0.16s ease;
    }

    .set-theme-btn:active {
      transform: scale(0.97);
    }

    .set-theme-btn.active {
      background: var(--ph-soft);
      border-color: var(--ph-accent);
      color: #ffffff;
      font-weight: 600;
    }

    .set-theme-left {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }

    .set-swatch {
      width: 18px;
      height: 18px;
      border-radius: 6px;
      flex-shrink: 0;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45);
    }

    .set-check {
      font-size: 12px;
      color: var(--ph-accent);
      opacity: 0;
    }

    .set-theme-btn.active .set-check {
      opacity: 1;
    }

    .set-stat-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      margin-bottom: 12px;
    }

    .set-stat-box {
      padding: 9px 8px;
      border-radius: 11px;
      background: rgba(0, 0, 0, 0.28);
      border: 1px solid rgba(255, 255, 255, 0.07);
      text-align: center;
    }

    .set-stat-num {
      font-size: 16px;
      font-weight: 700;
      color: var(--ph-accent);
      font-variant-numeric: tabular-nums;
    }

    .set-stat-label {
      font-size: 11px;
      color: rgba(255, 255, 255, 0.6);
      margin-top: 2px;
    }

    .set-status-note {
      margin-top: 9px;
      padding: 8px 10px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.04);
      font-size: 12px;
      color: rgba(255, 255, 255, 0.72);
      line-height: 1.55;
    }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     2. 設定讀寫與資料統計
     ========================= */
  const EARRING_LAST_KEY = 'cabin_phone_earring_last';
  let renderSeq = 0;
  let busyPackaging = false;

  function getSettings() {
    const raw = phone.loadJSON(phone.KEYS.settings, {});
    return Object.assign({ theme: 'lavender', hasWallpaper: false }, raw && typeof raw === 'object' ? raw : {});
  }

  function saveSettings(next) {
    phone.saveJSON(phone.KEYS.settings, next);
  }

  function getPhoneStats() {
    const earrings = phone.loadJSON(phone.KEYS.earrings, []);
    const expenses = phone.loadJSON(phone.KEYS.expenses, []);
    const calendar = phone.loadJSON(phone.KEYS.calendar, []);
    const messages = phone.loadJSON(phone.KEYS.messages, []);
    const events = phone.loadJSON(phone.KEYS.events, []);
    const video = phone.loadJSON(phone.KEYS.video, {});

    const videoPhotoCount = (Array.isArray(video.yanyuPhotos) ? video.yanyuPhotos.length : 0)
      + (video.hasJichuPhoto ? 1 : 0);

    return {
      earrings: Array.isArray(earrings) ? earrings.length : 0,
      expenses: Array.isArray(expenses) ? expenses.length : 0,
      calendar: Array.isArray(calendar) ? calendar.length : 0,
      messages: Array.isArray(messages) ? messages.length : 0,
      events: Array.isArray(events) ? events.length : 0,
      videoPhotos: videoPhotoCount
    };
  }

  /* =========================
     3. 打包整支手機資料 & 匯入還原
     ========================= */
  async function exportAllPhoneData(statusEl) {
    if (busyPackaging) return;
    busyPackaging = true;
    if (statusEl) statusEl.textContent = '正在整理所有 App 紀錄與照片，請稍候...';

    try {
      const settings = getSettings();
      const earrings = phone.loadJSON(phone.KEYS.earrings, []);
      const earringLast = phone.loadJSON(EARRING_LAST_KEY, null);
      const expenses = phone.loadJSON(phone.KEYS.expenses, []);
      const expenseNotes = phone.loadJSON(phone.KEYS.expenseNotes, {});
      const calendar = phone.loadJSON(phone.KEYS.calendar, []);
      const video = phone.loadJSON(phone.KEYS.video, { yanyuPhotos: [], hasJichuPhoto: false, lastActivity: '一起讀書' });
      const messages = phone.loadJSON(phone.KEYS.messages, []);
      const events = phone.loadJSON(phone.KEYS.events, []);

      // 收集所有關聯到的圖片資產鍵名
      const imageKeys = new Set();
      if (settings.hasWallpaper) imageKeys.add('phone_wallpaper');
      if (video && video.hasJichuPhoto) imageKeys.add('phone_video_jichu');
      if (video && Array.isArray(video.yanyuPhotos)) {
        video.yanyuPhotos.forEach((k) => { if (k) imageKeys.add(k); });
      }
      if (Array.isArray(earrings)) {
        earrings.forEach((item) => { if (item && item.imageKey) imageKeys.add(item.imageKey); });
      }
      if (Array.isArray(messages)) {
        messages.forEach((m) => { if (m && m.imageKey) imageKeys.add(m.imageKey); });
      }

      const images = {};
      let imageCount = 0;
      for (const key of imageKeys) {
        const dataUrl = await phone.getImageAsset(key);
        if (dataUrl) {
          images[key] = dataUrl;
          imageCount++;
        }
      }

      const bundle = {
        app: 'CabinVirtualPhone',
        version: 1,
        exportedAt: new Date().toISOString(),
        data: {
          settings,
          earrings,
          earringLast,
          expenses,
          expenseNotes,
          calendar,
          video,
          messages,
          events
        },
        images
      };

      const jsonText = JSON.stringify(bundle);
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);

      const now = new Date();
      const stamp = `${now.getFullYear()}${phone.pad2(now.getMonth() + 1)}${phone.pad2(now.getDate())}-${phone.pad2(now.getHours())}${phone.pad2(now.getMinutes())}`;
      const filename = `cabin-phone-backup-${stamp}.json`;

      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);

      const kb = Math.max(1, Math.round(blob.size / 1024));
      if (statusEl) {
        statusEl.textContent = `打包完成：已下載 ${filename}（含 ${imageCount} 張照片，共約 ${kb.toLocaleString()} KB）。`;
      }
      app.showToast('整支手機資料已打包下載');
    } catch (err) {
      if (statusEl) statusEl.textContent = `打包失敗：${err.message}`;
      app.showToast('打包失敗，請再試一次');
    } finally {
      busyPackaging = false;
    }
  }

  async function importAllPhoneData(file, container, statusEl) {
    if (!file || busyPackaging) return;
    busyPackaging = true;
    if (statusEl) statusEl.textContent = '正在讀取並還原手機備份檔...';

    try {
      const text = await file.text();
      const bundle = JSON.parse(text);
      if (!bundle || typeof bundle !== 'object' || !bundle.data) {
        throw new Error('這不是正確的手機備份 JSON 檔案');
      }

      const d = bundle.data;
      if (d.settings && typeof d.settings === 'object') {
        phone.saveJSON(phone.KEYS.settings, d.settings);
      }
      if (Array.isArray(d.earrings)) {
        phone.saveJSON(phone.KEYS.earrings, d.earrings);
      }
      if (d.earringLast) {
        phone.saveJSON(EARRING_LAST_KEY, d.earringLast);
      } else {
        localStorage.removeItem(EARRING_LAST_KEY);
      }
      if (Array.isArray(d.expenses)) {
        phone.saveJSON(phone.KEYS.expenses, d.expenses);
      }
      if (d.expenseNotes && typeof d.expenseNotes === 'object') {
        phone.saveJSON(phone.KEYS.expenseNotes, d.expenseNotes);
      }
      if (Array.isArray(d.calendar)) {
        phone.saveJSON(phone.KEYS.calendar, d.calendar);
      } else if (Array.isArray(d.calendarEvents)) {
        phone.saveJSON(phone.KEYS.calendar, d.calendarEvents);
      }
      if (d.video && typeof d.video === 'object') {
        phone.saveJSON(phone.KEYS.video, d.video);
      } else if (d.videoData && typeof d.videoData === 'object') {
        phone.saveJSON(phone.KEYS.video, d.videoData);
      }
      if (Array.isArray(d.messages)) {
        phone.saveJSON(phone.KEYS.messages, d.messages);
      }
      if (Array.isArray(d.events)) {
        phone.saveJSON(phone.KEYS.events, d.events);
        app.emit('yanyu:events_change', d.events);
      } else if (Array.isArray(d.importantEvents)) {
        phone.saveJSON(phone.KEYS.events, d.importantEvents);
        app.emit('yanyu:events_change', d.importantEvents);
      }

      let restoredImgs = 0;
      if (bundle.images && typeof bundle.images === 'object') {
        for (const [key, dataUrl] of Object.entries(bundle.images)) {
          if (typeof dataUrl === 'string' && dataUrl) {
            await phone.saveImageAsset(key, dataUrl);
            restoredImgs++;
          }
        }
      }

      phone.applyTheme();
      await phone.applyWallpaper();
      phone.updateWidget();
      phone.syncBadges();
      app.emit('phone:data_restored', { restoredImgs });
      app.showToast(`還原完成（含 ${restoredImgs} 張照片）`);

      busyPackaging = false;
      await renderSettingsApp(container, `已成功還原備份檔（包含 ${restoredImgs} 張照片與所有 App 紀錄）。`);
      return;
    } catch (err) {
      if (statusEl) statusEl.textContent = `匯入失敗：${err.message}`;
      app.showToast(`匯入失敗：${err.message}`);
    } finally {
      busyPackaging = false;
    }
  }

  /* =========================
     4. 主畫面渲染
     ========================= */
  async function renderSettingsApp(container, initialStatusMsg = '') {
    const currentSeq = ++renderSeq;
    const settings = getSettings();
    const stats = getPhoneStats();
    const wpUrl = settings.hasWallpaper ? await phone.getImageAsset('phone_wallpaper') : '';
    if (renderSeq !== currentSeq) return;

    const themeEntries = Object.entries(phone.THEMES || {});

    container.innerHTML = `
      <div class="ph-nav">
        <button class="ph-nav-btn" type="button" id="setBackHome">‹ 主畫面</button>
        <div class="ph-nav-title">設定</div>
        <div style="width:52px;"></div>
      </div>

      <div class="ph-content">
        <!-- 1. 手機桌布 -->
        <div class="ph-card">
          <div class="ph-card-title">手機桌布</div>
          <div class="set-wp-wrap">
            <div class="set-wp-preview" id="setWpPreview" style="${wpUrl ? `background-image:url('${wpUrl}');` : ''}">
              ${wpUrl ? '' : '純黑'}
            </div>
            <div style="flex:1; min-width:0;">
              <div class="ph-row" style="margin-bottom:8px;">
                <label class="ph-btn primary sm" style="cursor:pointer;">
                  選擇桌布照片
                  <input type="file" id="setWpInput" accept="image/*" hidden />
                </label>
                <button class="ph-btn sm" type="button" id="setWpReset">恢復預設純黑</button>
              </div>
              <div class="ph-muted">沒選照片時預設為純黑色；更換後會永久存在本機資料庫，重整不消失。</div>
            </div>
          </div>
        </div>

        <!-- 2. 主題顏色 -->
        <div class="ph-card">
          <div class="ph-card-title">主題顏色（套用所有 App 圖示與介面）</div>
          <div class="set-theme-grid" id="setThemeGrid">
            ${themeEntries.map(([id, t]) => `
              <button class="set-theme-btn ${settings.theme === id ? 'active' : ''}" type="button" data-theme-id="${id}">
                <span class="set-theme-left">
                  <span class="set-swatch" style="background:${t.iconBg};"></span>
                  <span>${phone.escapeHtml(t.name)}</span>
                </span>
                <span class="set-check">✓</span>
              </button>
            `).join('')}
          </div>
        </div>

        <!-- 3. 打包整支手機資料 -->
        <div class="ph-card">
          <div class="ph-card-title">打包整個手機資料</div>

          <div class="set-stat-grid">
            <div class="set-stat-box">
              <div class="set-stat-num">${stats.earrings}</div>
              <div class="set-stat-label">耳環照片</div>
            </div>
            <div class="set-stat-box">
              <div class="set-stat-num">${stats.expenses}</div>
              <div class="set-stat-label">記帳筆數</div>
            </div>
            <div class="set-stat-box">
              <div class="set-stat-num">${stats.calendar}</div>
              <div class="set-stat-label">行事曆</div>
            </div>
            <div class="set-stat-box">
              <div class="set-stat-num">${stats.messages}</div>
              <div class="set-stat-label">訊息對話</div>
            </div>
            <div class="set-stat-box">
              <div class="set-stat-num">${stats.videoPhotos}</div>
              <div class="set-stat-label">視訊照片</div>
            </div>
            <div class="set-stat-box">
              <div class="set-stat-num">${stats.events}</div>
              <div class="set-stat-label">重要記憶</div>
            </div>
          </div>

          <div class="ph-row">
            <button class="ph-btn primary" type="button" id="setExportBtn" style="flex:1;">
              打包下載全部資料
            </button>
            <label class="ph-btn" style="cursor:pointer;">
              匯入備份檔
              <input type="file" id="setImportInput" accept="application/json,.json" hidden />
            </label>
          </div>

          <div class="set-status-note" id="setBackupStatus">
            ${phone.escapeHtml(initialStatusMsg || '打包會包含所有 App 的文字紀錄、手機桌布、耳環照片、視訊照片、對話圖片與晏聿的重要事件記錄。')}
          </div>
        </div>
      </div>
    `;

    // 返回手機主畫面
    container.querySelector('#setBackHome').addEventListener('click', () => phone.leaveApp());

    // 更換手機桌布
    container.querySelector('#setWpInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await phone.compressImageToDataUrl(file, 1280, 0.85);
        await phone.saveImageAsset('phone_wallpaper', dataUrl);
        const next = getSettings();
        next.hasWallpaper = true;
        saveSettings(next);
        await phone.applyWallpaper();
        app.showToast('手機桌布已更新');
        renderSettingsApp(container);
      } catch {
        app.showToast('桌布讀取失敗，請再試一次');
      } finally {
        e.target.value = '';
      }
    });

    // 恢復預設純黑桌布
    container.querySelector('#setWpReset').addEventListener('click', async () => {
      const next = getSettings();
      next.hasWallpaper = false;
      saveSettings(next);
      await phone.deleteImageAsset('phone_wallpaper');
      await phone.applyWallpaper();
      app.showToast('已恢復純黑桌布');
      renderSettingsApp(container);
    });

    // 切換主題配色
    container.querySelector('#setThemeGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-theme-id]');
      if (!btn) return;
      const themeId = btn.dataset.themeId;
      if (!phone.THEMES[themeId]) return;
      const next = getSettings();
      next.theme = themeId;
      saveSettings(next);
      phone.applyTheme();
      app.showToast(`已切換為「${phone.THEMES[themeId].name}」主題`);
      renderSettingsApp(container);
    });

    // 打包下載 & 匯入還原
    const statusEl = container.querySelector('#setBackupStatus');
    container.querySelector('#setExportBtn').addEventListener('click', () => {
      exportAllPhoneData(statusEl);
    });

    container.querySelector('#setImportInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (file) {
        await importAllPhoneData(file, container, statusEl);
      }
      e.target.value = '';
    });
  }

  /* =========================
     5. 註冊進手機外殼
     ========================= */
  phone.registerApp('settings', {
    render(container) {
      renderSettingsApp(container);
    },
    onClose() {
      renderSeq++;
    }
  });
})();
