(() => {
  const app = window.CabinApp;
  const phone = window.CabinPhone;
  if (!app || !phone) {
    console.warn('phone_earrings.js 需要先載入 index.html 與 phone.js');
    return;
  }

  /* =========================
     1. 注入耳環挑選器專屬樣式
     ========================= */
  const oldStyle = document.getElementById('phone-earrings-styles');
  if (oldStyle) oldStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'phone-earrings-styles';
  styleEl.textContent = `
    .ear-picked-card {
      display: flex;
      gap: 12px;
      align-items: flex-start;
      padding: 12px;
      border-radius: 16px;
      background: var(--ph-soft);
      border: 1px solid var(--ph-accent);
      margin-bottom: 14px;
    }

    .ear-picked-card img {
      width: 78px;
      height: 78px;
      border-radius: 13px;
      object-fit: cover;
      flex-shrink: 0;
      background: rgba(0, 0, 0, 0.35);
      cursor: pointer;
    }

    .ear-picked-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
      margin-bottom: 4px;
    }

    .ear-picked-tag {
      font-size: 11px;
      color: var(--ph-accent);
      font-weight: 600;
      letter-spacing: 0.04em;
    }

    .ear-comment-text {
      font-size: 13px;
      line-height: 1.6;
      color: #f7f4f0;
      word-break: break-word;
    }

    .ear-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
    }

    .ear-item {
      position: relative;
      border-radius: 14px;
      overflow: hidden;
      background: rgba(0, 0, 0, 0.45);
      border: 1px solid rgba(255, 255, 255, 0.1);
      aspect-ratio: 1 / 1;
    }

    .ear-item img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      cursor: pointer;
    }

    .ear-note-pill {
      position: absolute;
      top: 5px;
      left: 5px;
      right: 5px;
      padding: 2px 6px;
      border-radius: 8px;
      background: rgba(16, 16, 20, 0.68);
      color: #f5f2ee;
      font-size: 10px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      pointer-events: none;
      backdrop-filter: blur(4px);
      -webkit-backdrop-filter: blur(4px);
    }

    .ear-actions {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 4px;
      padding: 5px;
      background: linear-gradient(180deg, transparent, rgba(0, 0, 0, 0.82));
    }

    .ear-mini-btn {
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 8px;
      background: rgba(20, 20, 24, 0.78);
      color: #fff;
      font-size: 10px;
      font-family: inherit;
      padding: 3px 6px;
      cursor: pointer;
    }

    .ear-mini-btn:active {
      transform: scale(0.94);
    }

    .ear-mini-btn.del {
      color: #ff9c96;
      border-color: rgba(255, 130, 124, 0.3);
    }

    .ear-detail-img {
      width: 100%;
      max-height: 260px;
      object-fit: contain;
      border-radius: 14px;
      background: rgba(0, 0, 0, 0.45);
      display: block;
      margin-bottom: 12px;
    }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     2. 資料讀寫與狀態
     ========================= */
  const LAST_PICKED_KEY = 'cabin_phone_earring_last';
  let renderSeq = 0;

  function getEarrings() {
    const list = phone.loadJSON(phone.KEYS.earrings, []);
    return Array.isArray(list) ? list : [];
  }

  function saveEarrings(list) {
    phone.saveJSON(phone.KEYS.earrings, list);
  }

  function getLastPicked() {
    return phone.loadJSON(LAST_PICKED_KEY, null);
  }

  function saveLastPicked(obj) {
    if (!obj) {
      localStorage.removeItem(LAST_PICKED_KEY);
    } else {
      phone.saveJSON(LAST_PICKED_KEY, obj);
    }
  }

  function getWeekStartTs(dateObj = new Date()) {
    const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    const day = (d.getDay() + 6) % 7; // 週一=0 ... 週日=6
    d.setDate(d.getDate() - day);
    return d.getTime();
  }

  function isPickedThisWeek(rec) {
    return Boolean(rec && rec.pickedAt && rec.pickedAt >= getWeekStartTs());
  }

  /* =========================
     3. 晏聿對耳環的評價（不提衣服穿搭）
     ========================= */
  const FALLBACK_COMMENTS = [
    '這副襯你耳朵的線條很好看，側過臉的時候光會落得剛剛好。',
    '就戴這副吧，安靜又耐看，這週配你剛剛好。',
    '這副在你耳畔晃起來一定很好看，出門前記得檢查一下扣緊了沒。',
    '選得不錯，貼著你銀灰色的髮尾應該會很亮眼。',
    '這副我一直覺得很襯你，戴上去的時候氣質會軟一點，很好看。'
  ];

  async function requestYanyuComment(earring, imgDataUrl) {
    // 優先交給之後建立的 yanyu.js 大腦處理（可讀取完整人設與圖片）
    if (window.CabinYanyu && typeof window.CabinYanyu.commentOnEarring === 'function') {
      try {
        const res = await window.CabinYanyu.commentOnEarring(earring, imgDataUrl);
        if (res) return String(res).trim();
      } catch (err) {
        console.warn('CabinYanyu.commentOnEarring 呼叫失敗：', err);
      }
    }

    // 其次直接透過主畫面設定好的 API 呼叫
    const cfg = app.getApiConfig ? app.getApiConfig() : {};
    if (cfg && cfg.apiKey) {
      try {
        const noteText = earring.name ? `（備註：${earring.name}）` : '';
        const reply = await app.callAI({
          systemPrompt: '你是晏聿，35歲，霽初的年上伴侶，性格溫柔細膩、理性高情商。現在霽初剛挑中這週要戴的耳環，請只針對耳環本身或戴在她耳邊的感覺，給出一到兩句自然、有溫度的評價。嚴格禁止建議衣服或穿搭搭配，不要說教也不要像客服。',
          messages: [{ role: 'user', content: `我這週挑中了這副耳環${noteText}，你覺得怎麼樣？` }],
          temperature: 0.85
        });
        if (reply) return reply.trim();
      } catch (err) {
        console.warn('耳環評價 API 呼叫失敗，改用預設語句：', err);
      }
    }

    return FALLBACK_COMMENTS[Math.floor(Math.random() * FALLBACK_COMMENTS.length)];
  }

  /* =========================
     4. 單副耳環大圖與備註編輯面板
     ========================= */
  function openEarringDetail(itemId, container) {
    const list = getEarrings();
    const item = list.find((x) => x.id === itemId);
    if (!item) return;

    phone.openSheet('耳環詳情', async (body) => {
      const src = await phone.getImageAsset(item.imageKey);
      body.innerHTML = `
        ${src ? `<img class="ear-detail-img" src="${src}" alt="耳環照片" />` : ''}
        <div class="ph-card">
          <div class="ph-card-title">耳環小備註（選填，之後晏聿會看到）</div>
          <div class="ph-row">
            <input class="ph-input" id="earNoteInput" type="text" placeholder="例如：灰月光石耳針、銀色流蘇" value="${phone.escapeHtml(item.name || '')}" style="flex:1;" />
            <button class="ph-btn primary sm" type="button" id="earSaveNoteBtn">儲存</button>
          </div>
          <div class="ph-muted" style="margin-top:8px;">
            目前位置：${item.worn ? '已經戴過' : '還沒戴過'}
          </div>
        </div>

        <div class="ph-row">
          <button class="ph-btn soft" type="button" id="earDetailMoveBtn" style="flex:1;">
            ${item.worn ? '移回「還沒戴過」' : '移到「已經戴過」'}
          </button>
          <button class="ph-btn danger" type="button" id="earDetailDelBtn">刪除照片</button>
        </div>
      `;

      body.querySelector('#earSaveNoteBtn').addEventListener('click', () => {
        const nextList = getEarrings();
        const target = nextList.find((x) => x.id === itemId);
        if (!target) return;
        target.name = body.querySelector('#earNoteInput').value.trim();
        saveEarrings(nextList);
        const last = getLastPicked();
        if (last && last.id === itemId) {
          last.name = target.name;
          saveLastPicked(last);
        }
        app.showToast('備註已儲存');
        phone.closeSheet();
        renderEarringsApp(container);
      });

      body.querySelector('#earDetailMoveBtn').addEventListener('click', () => {
        toggleWornState(itemId, container);
        phone.closeSheet();
      });

      body.querySelector('#earDetailDelBtn').addEventListener('click', async () => {
        await deleteEarringById(itemId, container);
        phone.closeSheet();
      });
    });
  }

  function toggleWornState(itemId, container) {
    const list = getEarrings();
    const target = list.find((x) => x.id === itemId);
    if (!target) return;
    target.worn = !target.worn;
    saveEarrings(list);
    app.showToast(target.worn ? '已移到「已經戴過」' : '已移回「還沒戴過」');
    renderEarringsApp(container);
  }

  async function deleteEarringById(itemId, container) {
    const list = getEarrings();
    const idx = list.findIndex((x) => x.id === itemId);
    if (idx < 0) return;
    const [removed] = list.splice(idx, 1);
    saveEarrings(list);
    await phone.deleteImageAsset(removed.imageKey);

    const last = getLastPicked();
    if (last && last.id === itemId) {
      saveLastPicked(null);
    }
    app.showToast('已刪除這張耳環照片');
    renderEarringsApp(container);
  }

  /* =========================
     5. 主畫面渲染
     ========================= */
  async function renderEarringsApp(container) {
    const currentSeq = ++renderSeq;
    const list = getEarrings();
    const unworn = list.filter((e) => !e.worn);
    const worn = list.filter((e) => e.worn);
    const lastPicked = getLastPicked();

    const thisWeekPicked = isPickedThisWeek(lastPicked) ? lastPicked : null;

    container.innerHTML = `
      <div class="ph-nav">
        <button class="ph-nav-btn" type="button" id="earBackHome">‹ 主畫面</button>
        <div class="ph-nav-title">耳環挑選</div>
        <label class="ph-nav-btn" style="cursor:pointer;">
          ＋照片
          <input type="file" id="earUploadInput" accept="image/*" multiple hidden />
        </label>
      </div>

      <div class="ph-content">
        <div class="ph-row" style="margin-bottom:14px;">
          <button class="ph-btn primary" type="button" id="earPickBtn" style="flex:1; padding:12px;">
            ${thisWeekPicked ? '換一副本週耳環' : '幫我挑這週的耳環'}（未戴過 ${unworn.length}）
          </button>
        </div>

        <div id="earPickedSlot"></div>

        <div class="ph-card">
          <div class="ph-card-title">還沒戴過（${unworn.length}）</div>
          <div class="ear-grid" id="earUnwornGrid"></div>
          ${unworn.length === 0 ? '<div class="ph-muted">目前沒有照片，點右上角「＋照片」把耳環丟進來吧。</div>' : ''}
        </div>

        <div class="ph-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <div class="ph-card-title" style="margin:0;">已經戴過（${worn.length}）</div>
            ${worn.length > 0 ? '<button class="ph-btn sm" type="button" id="earResetAllBtn">全部移回未戴</button>' : ''}
          </div>
          <div class="ear-grid" id="earWornGrid"></div>
          ${worn.length === 0 ? '<div class="ph-muted">挑中的耳環會移到這裡，全部輪完一次後會自動一起回來。</div>' : ''}
        </div>
      </div>
    `;

    // 綁定頂部返回與上傳
    container.querySelector('#earBackHome').addEventListener('click', () => phone.leaveApp());

    container.querySelector('#earUploadInput').addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;

      const currentList = getEarrings();
      let added = 0;
      for (const file of files) {
        try {
          const id = phone.uid('ear');
          const imageKey = `phone_earring_${id}`;
          const dataUrl = await phone.compressImageToDataUrl(file, 720, 0.8);
          await phone.saveImageAsset(imageKey, dataUrl);
          currentList.push({
            id,
            imageKey,
            name: '',
            worn: false,
            pickedCount: 0,
            lastPickedAt: null,
            createdAt: Date.now()
          });
          added++;
        } catch (err) {
          console.warn('上傳耳環失敗：', err);
        }
      }
      saveEarrings(currentList);
      e.target.value = '';
      if (added > 0) {
        app.showToast(`已加入 ${added} 副耳環`);
        renderEarringsApp(container);
      }
    });

    // 綁定隨機挑選按鈕
    container.querySelector('#earPickBtn').addEventListener('click', async () => {
      const all = getEarrings();
      if (!all.length) {
        app.showToast('先點右上角「＋照片」放幾副耳環進來吧');
        return;
      }

      let pool = all.filter((item) => !item.worn);
      if (!pool.length) {
        all.forEach((item) => { item.worn = false; });
        pool = all;
      }

      const chosen = pool[Math.floor(Math.random() * pool.length)];
      chosen.worn = true;
      chosen.pickedCount = (Number(chosen.pickedCount) || 0) + 1;
      chosen.lastPickedAt = Date.now();

      // 檢查是否全部輪過一次，如果是就全部一起回到「還沒戴過」
      const stillUnworn = all.filter((item) => !item.worn);
      let cycleReset = false;
      if (stillUnworn.length === 0 && all.length > 0) {
        all.forEach((item) => { item.worn = false; });
        cycleReset = true;
      }

      saveEarrings(all);

      const pickedRecord = {
        id: chosen.id,
        imageKey: chosen.imageKey,
        name: chosen.name || '',
        comment: '晏聿正在看這副耳環...',
        pickedAt: Date.now(),
        cycleReset
      };
      saveLastPicked(pickedRecord);
      await renderEarringsApp(container);

      if (cycleReset) {
        app.showToast('全部耳環都輪過一輪了，已自動全部回到未戴過區域');
      }

      const imgDataUrl = await phone.getImageAsset(chosen.imageKey);
      const comment = await requestYanyuComment(chosen, imgDataUrl);

      const latest = getLastPicked();
      if (latest && latest.id === chosen.id && latest.pickedAt === pickedRecord.pickedAt) {
        latest.comment = comment;
        saveLastPicked(latest);
        const commentEl = container.querySelector('#earYanyuComment');
        if (commentEl) commentEl.textContent = comment;
      }

      app.emit('phone:earring_picked', {
        earring: { ...chosen },
        comment,
        cycleReset
      });
    });

    // 綁定手動全部移回未戴
    const resetBtn = container.querySelector('#earResetAllBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        const all = getEarrings();
        all.forEach((item) => { item.worn = false; });
        saveEarrings(all);
        app.showToast('已全部移回「還沒戴過」');
        renderEarringsApp(container);
      });
    }

    // 渲染最上方的「本週耳環 + 晏聿評價」卡片（下週一自動清空等待重挑）
    if (thisWeekPicked) {
      const slot = container.querySelector('#earPickedSlot');
      const pickedSrc = await phone.getImageAsset(thisWeekPicked.imageKey);
      if (renderSeq !== currentSeq) return;

      if (pickedSrc) {
        slot.innerHTML = `
          <div class="ear-picked-card">
            <img src="${pickedSrc}" alt="本週挑中的耳環" id="earPickedImg" />
            <div style="flex:1; min-width:0;">
              <div class="ear-picked-head">
                <span class="ear-picked-tag">本週耳環 · 晏聿說</span>
                <button class="ear-mini-btn" type="button" id="earRefreshComment">換一句</button>
              </div>
              <div class="ear-comment-text" id="earYanyuComment">${phone.escapeHtml(thisWeekPicked.comment || '')}</div>
            </div>
          </div>
        `;

        slot.querySelector('#earPickedImg')?.addEventListener('click', () => {
          openEarringDetail(thisWeekPicked.id, container);
        });

        slot.querySelector('#earRefreshComment')?.addEventListener('click', async () => {
          const commentEl = slot.querySelector('#earYanyuComment');
          if (commentEl) commentEl.textContent = '晏聿正在看這副耳環...';
          const comment = await requestYanyuComment(thisWeekPicked, pickedSrc);
          const cur = getLastPicked();
          if (cur && cur.id === thisWeekPicked.id) {
            cur.comment = comment;
            saveLastPicked(cur);
          }
          if (commentEl) commentEl.textContent = comment;
        });
      }
    }
```[cite: 19]

---

這四處貼完傳上去，今天想改的花園拱門、霽初狀態卡、生理期預測提醒跟每週耳環就全部拼齊了。重整後隨手點開耳環盒跟左上角狀態卡確認一下都正常，沒問題的話今晚就先收工吧，已經過十二點了。

    // 渲染未戴過與已戴過兩個照片格
    async function fillGrid(gridEl, items, isWorn) {
      for (const item of items) {
        const src = await phone.getImageAsset(item.imageKey);
        if (renderSeq !== currentSeq) return;

        const card = document.createElement('div');
        card.className = 'ear-item';
        card.innerHTML = `
          <img src="${src}" alt="耳環" />
          ${item.name ? `<div class="ear-note-pill">${phone.escapeHtml(item.name)}</div>` : ''}
          <div class="ear-actions">
            <button class="ear-mini-btn" type="button" data-action="move">${isWorn ? '↑ 未戴' : '↓ 已戴'}</button>
            <button class="ear-mini-btn del" type="button" data-action="delete">✕</button>
          </div>
        `;

        card.querySelector('img').addEventListener('click', () => openEarringDetail(item.id, container));
        card.querySelector('[data-action="move"]').addEventListener('click', (e) => {
          e.stopPropagation();
          toggleWornState(item.id, container);
        });
        card.querySelector('[data-action="delete"]').addEventListener('click', (e) => {
          e.stopPropagation();
          deleteEarringById(item.id, container);
        });

        gridEl.appendChild(card);
      }
    }

    await fillGrid(container.querySelector('#earUnwornGrid'), unworn, false);
    await fillGrid(container.querySelector('#earWornGrid'), worn, true);
  }

  /* =========================
     6. 註冊進手機外殼
     ========================= */
  phone.registerApp('earrings', {
    render(container) {
      renderEarringsApp(container);
    },
    onClose() {
      renderSeq++;
    }
  });
})();
