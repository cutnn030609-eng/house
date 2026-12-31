(() => {
  const app = window.CabinApp;
  const phone = window.CabinPhone;
  if (!app || !phone) {
    console.warn('phone_messages.js 需要先載入 index.html 與 phone.js');
    return;
  }

  /* =========================
     1. 注入訊息與記憶面板專屬樣式
     ========================= */
  const oldStyle = document.getElementById('phone-messages-styles');
  if (oldStyle) oldStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'phone-messages-styles';
  styleEl.textContent = `
    .msg-root {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .msg-nav-title-wrap {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .msg-status-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .msg-status-dot.home {
      background: #7be0a3;
      box-shadow: 0 0 7px rgba(123, 224, 163, 0.78);
    }

    .msg-status-dot.away {
      background: rgba(255, 255, 255, 0.25);
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.3);
    }

    .msg-status-dot.together {
      background: #f497b6;
      box-shadow: 0 0 8px rgba(244, 151, 182, 0.85);
    }

    .msg-status-dot.sleeping {
      background: #9cb4f4;
      box-shadow: 0 0 8px rgba(156, 180, 244, 0.82);
    }

    .msg-presence-bar {
      flex-shrink: 0;
      padding: 7px 14px;
      font-size: 11px;
      color: rgba(255, 255, 255, 0.72);
      background: rgba(255, 255, 255, 0.04);
      border-bottom: 1px solid rgba(255, 255, 255, 0.07);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }

    .msg-list {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      overscroll-behavior: contain;
      padding: 14px 12px 18px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .msg-load-more {
      align-self: center;
      padding: 6px 14px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(255, 255, 255, 0.08);
      color: rgba(255, 255, 255, 0.82);
      font-size: 12px;
      font-family: inherit;
      cursor: pointer;
    }

    .msg-load-more:active {
      transform: scale(0.96);
    }

    .msg-date-divider {
      align-self: center;
      padding: 3px 10px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.07);
      color: rgba(255, 255, 255, 0.55);
      font-size: 11px;
      margin: 4px 0;
    }

    .msg-row {
      display: flex;
      flex-direction: column;
      max-width: 82%;
      border-radius: 15px;
      padding: 2px;
      transition: background 0.16s ease, border-color 0.16s ease;
    }

    .msg-row.me {
      align-self: flex-end;
      align-items: flex-end;
    }

    .msg-row.yanyu {
      align-self: flex-start;
      align-items: flex-start;
    }

    .msg-row.selectable {
      cursor: pointer;
      padding: 6px 8px;
      border: 1px dashed rgba(255, 255, 255, 0.16);
    }

    .msg-row.selected {
      background: var(--ph-soft);
      border: 1px solid var(--ph-accent);
    }

    .msg-bubble {
      padding: 9px 13px;
      border-radius: 17px;
      font-size: 14px;
      line-height: 1.58;
      word-break: break-word;
      white-space: pre-wrap;
    }

    .msg-row.me .msg-bubble {
      background: var(--ph-bubble-me);
      color: #ffffff;
      border-bottom-right-radius: 5px;
    }

    .msg-row.yanyu .msg-bubble {
      background: rgba(255, 255, 255, 0.12);
      color: #f6f4f0;
      border-bottom-left-radius: 5px;
    }

    .msg-img {
      max-width: 210px;
      max-height: 240px;
      border-radius: 14px;
      display: block;
      margin-bottom: 4px;
      object-fit: cover;
      cursor: pointer;
      background: rgba(0, 0, 0, 0.35);
    }

    .msg-meta {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 10px;
      color: rgba(255, 255, 255, 0.46);
      margin-top: 3px;
      padding: 0 4px;
      font-variant-numeric: tabular-nums;
    }

    .msg-del-btn {
      background: transparent;
      border: none;
      color: rgba(255, 162, 156, 0.72);
      font-size: 10px;
      font-family: inherit;
      cursor: pointer;
      padding: 0;
    }

    .msg-del-btn:hover {
      color: #ff9c96;
    }

    .msg-regen-btn {
      background: transparent;
      border: none;
      color: var(--ph-accent, #e5a967);
      opacity: 0.85;
      font-size: 10px;
      font-family: inherit;
      cursor: pointer;
      padding: 0;
    }

    .msg-regen-btn:hover {
      opacity: 1;
    }

    .msg-typing {
      align-self: flex-start;
      padding: 8px 13px;
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.08);
      color: rgba(255, 255, 255, 0.65);
      font-size: 12px;
    }

    .msg-pending-preview {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 12px;
      background: rgba(28, 28, 34, 0.96);
      border-top: 1px solid rgba(255, 255, 255, 0.08);
    }

    .msg-pending-preview img {
      width: 46px;
      height: 46px;
      border-radius: 9px;
      object-fit: cover;
    }

    .msg-inputbar {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 9px 12px;
      background: rgba(18, 18, 22, 0.96);
      border-top: 1px solid rgba(255, 255, 255, 0.08);
    }

    .msg-select-bar {
      flex-shrink: 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px 10px;
      padding: 10px 12px;
      background: rgba(26, 22, 32, 0.96);
      border-top: 1px solid var(--ph-accent);
    }

    .msg-select-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
      margin-left: auto;
    }

    .msg-event-card {
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.09);
      border-radius: 14px;
      padding: 12px;
      margin-bottom: 10px;
    }

    .msg-event-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 7px;
      font-size: 11px;
      color: rgba(255, 255, 255, 0.56);
    }

    .msg-zoom-img {
      width: 100%;
      max-height: 62dvh;
      object-fit: contain;
      border-radius: 14px;
      background: rgba(0, 0, 0, 0.45);
      display: block;
    }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     2. 資料讀寫與狀態
     ========================= */
  const DEFAULT_MESSAGES = [
    {
      id: 'msg_init_welcome',
      sender: 'yanyu',
      text: '出門在外或想找我的時候，隨時傳訊息過來。',
      imageKey: '',
      time: Date.now() - 60000
    }
  ];

  const VISIBLE_STEP = 50; // 每次預設／分段載入的訊息則數，避免長列表卡頓或顯存不足
  let activeContainer = null;
  let renderSeq = 0;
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

  function getMessages() {
    const raw = phone.loadJSON(phone.KEYS.messages, null);
    if (Array.isArray(raw)) return raw;
    phone.saveJSON(phone.KEYS.messages, DEFAULT_MESSAGES);
    return DEFAULT_MESSAGES.slice();
  }

  function saveMessages(list) {
    phone.saveJSON(phone.KEYS.messages, list);
  }

  function getImportantEvents() {
    const list = phone.loadJSON(phone.KEYS.events, []);
    return Array.isArray(list) ? list : [];
  }

  function saveImportantEvents(list) {
    phone.saveJSON(phone.KEYS.events, list);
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

  /* =========================
     3. 晏聿重要事件記錄編輯器（支援匯入 .md / .txt）
     ========================= */
  // 匯入的 .md / .txt：依標題或空行分成「一段一則」事件，而不是一行一則
  function groupImportedText(rawText) {
    const lines = String(rawText || '').split(/\r?\n/);
    const isHeading = (l) => /^\s*#{1,6}\s+\S/.test(l);
    const hasHeading = lines.some(isHeading);
    const clean = (l) => l.replace(/^\s*([-*•]|\d+[.)、])\s*/, '').replace(/\*\*/g, '').replace(/[。；;]+$/, '').trim();
    const blocks = [];
    let cur = null;
    const flush = () => { if (cur && cur.body.length) blocks.push(cur); cur = null; };

    lines.forEach((l) => {
      if (isHeading(l)) {
        flush();
        cur = { title: l.replace(/^\s*#{1,6}\s+/, '').replace(/\*\*/g, '').trim(), body: [] };
        return;
      }
      if (!l.trim()) {
        if (!hasHeading) flush();
        return;
      }
      if (!cur) cur = { title: '', body: [] };
      const c = clean(l);
      if (c) cur.body.push(c);
    });
    flush();

    const out = [];
    blocks.forEach((b) => {
      const prefix = b.title ? `${b.title}：` : '';
      let chunk = [];
      let len = 0;
      b.body.forEach((line) => {
        if (len + line.length > 200 && chunk.length) {
          out.push(prefix + chunk.join('；'));
          chunk = [];
          len = 0;
        }
        chunk.push(line);
        len += line.length;
      });
      if (chunk.length) out.push(prefix + chunk.join('；'));
    });
    return out;
  }

  function openImportantEventsEditor() {
    phone.openSheet('晏聿的重要事件記錄', (body) => {
      const renderEditor = () => {
        const events = getImportantEvents();
        const sourceMap = {
          messages: '來自手機訊息',
          chat: '來自客廳對話',
          manual: '手動新增',
          import: '匯入檔案',
          yanyu: '晏聿記下'
        };

        body.innerHTML = `
          <div class="ph-card">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
              <div class="ph-card-title" style="margin:0;">新增重要事件</div>
              <label class="ph-btn sm soft" style="cursor:pointer;">
                ＋ 匯入 .md / .txt
                <input type="file" id="ieImportFile" accept=".md,.txt,text/markdown,text/plain" hidden />
              </label>
            </div>
            <textarea class="ph-textarea" id="ieNewText" rows="2" placeholder="輸入想讓晏聿一直記住的事情..."></textarea>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:8px;">
              <span class="ph-muted" style="font-size:11px;">匯入檔案時會自動依標題或段落拆成事件記憶</span>
              <button class="ph-btn primary sm" type="button" id="ieAddBtn">新增進記憶</button>
            </div>
          </div>

          <div>
            ${events.length === 0
              ? '<div class="ph-muted" style="text-align:center; padding:18px 0;">還沒有重要事件紀錄。<br>點訊息右上角「儲存」就能挑選一段對話自動整理進來，或直接匯入 .md / .txt 檔。</div>'
              : events.map((ev) => `
                <div class="msg-event-card">
                  <div class="msg-event-head">
                    <span>${phone.escapeHtml(ev.date || '')} · ${phone.escapeHtml(sourceMap[ev.source] || '重要紀錄')}</span>
                    <button class="ph-btn sm danger" type="button" data-ie-del="${ev.id}">刪除</button>
                  </div>
                  <textarea class="ph-textarea" rows="2" data-ie-input="${ev.id}">${phone.escapeHtml(ev.summary || '')}</textarea>
                  <div style="display:flex; justify-content:flex-end; margin-top:7px;">
                    <button class="ph-btn sm soft" type="button" data-ie-save="${ev.id}">儲存修改</button>
                  </div>
                </div>
              `).join('')}
          </div>
        `;

        body.querySelector('#ieImportFile').addEventListener('change', async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          try {
            const rawText = await file.text();
            const blocks = groupImportedText(rawText);

            if (!blocks.length) {
              app.showToast('檔案裡沒有可匯入的文字');
              return;
            }

            // 太長的段落請晏聿整理成一則簡短事件；整理失敗就保留原段落，不會遺失內容
            const items = [];
            let tidied = 0;
            for (let i = 0; i < blocks.length; i++) {
              let text = blocks[i];
              if (text.length > 120 && tidied < 12 && window.CabinYanyu?.summarizeEvent && app.getApiConfig?.().apiKey) {
                app.showToast(`正在整理第 ${i + 1} / ${blocks.length} 段…`);
                try {
                  const s = await window.CabinYanyu.summarizeEvent(text, { kind: 'note' });
                  if (s) { text = s; tidied++; }
                } catch {}
              }
              items.push(text);
            }

            const today = phone.formatDateYMD(new Date());
            const now = Date.now();
            const next = getImportantEvents();
            items.slice().reverse().forEach((line, idx) => {
              next.unshift({
                id: phone.uid(`evt_imp${idx}`),
                date: today,
                summary: line,
                source: 'import',
                createdAt: now + idx
              });
            });
            saveImportantEvents(next);
            app.showToast(`已從「${file.name}」匯入 ${items.length} 則事件記憶`);
            renderEditor();
          } catch {
            app.showToast('檔案讀取失敗，請確認是 .md 或 .txt 純文字檔');
          } finally {
            e.target.value = '';
          }
        });

        body.querySelector('#ieAddBtn').addEventListener('click', () => {
          const text = body.querySelector('#ieNewText').value.trim();
          if (!text) {
            app.showToast('請先輸入內容');
            return;
          }
          const next = getImportantEvents();
          next.unshift({
            id: phone.uid('evt'),
            date: phone.formatDateYMD(new Date()),
            summary: text,
            source: 'manual',
            createdAt: Date.now()
          });
          saveImportantEvents(next);
          app.showToast('已加入重要事件記錄');
          renderEditor();
        });

        body.querySelectorAll('[data-ie-save]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.ieSave;
            const ta = body.querySelector(`[data-ie-input="${id}"]`);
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

        body.querySelectorAll('[data-ie-del]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.ieDel;
            const next = getImportantEvents().filter((x) => x.id !== id);
            saveImportantEvents(next);
            app.showToast('已刪除該則重要事件');
            renderEditor();
          });
        });
      };

      renderEditor();
    });
  }

  /* =========================
     4. 區間對話自動摘要存入重要事件
     ========================= */
  async function summarizeSelectedMessages() {
    const { min, max } = getSelectedBounds();
    const list = getMessages();
    if (min < 0 || max < min || max >= list.length) return;

    const slice = list.slice(min, max + 1);
    const transcript = slice
      .map((m) => {
        const who = m.sender === 'me' ? '霽初' : '晏聿';
        const imgTag = m.imageKey ? '[傳了一張圖片]' : '';
        const body = [imgTag, m.text || ''].filter(Boolean).join(' ');
        return `${who}：${body}`;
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
          systemPrompt: '請把下面霽初與晏聿的手機對話片段，整理成一到兩句簡潔、保留關鍵細節的「重要事件備忘」（不要條列、不要超過 75 字），之後會放進晏聿的長期記憶裡。',
          messages: [{ role: 'user', content: transcript }],
          temperature: 0.35
        });
      } catch (err) {
        console.warn('整理重要事件 API 呼叫失敗：', err);
      }
    }

    if (!summary) {
      usedFallback = true;
      const joined = slice.map((m) => m.text || (m.imageKey ? '[分享照片]' : '')).filter(Boolean).join('；');
      summary = joined.length > 72 ? `${joined.slice(0, 72)}...` : (joined || '兩人傳了照片聊了一陣子。');
    }

    const nextEvents = getImportantEvents();
    nextEvents.unshift({
      id: phone.uid('evt'),
      date: phone.formatDateYMD(new Date()),
      summary: String(summary).trim(),
      source: 'messages',
      createdAt: Date.now()
    });
    saveImportantEvents(nextEvents);

    ui.selectMode = false;
    ui.rangeStart = null;
    ui.rangeEnd = null;
    app.showToast(usedFallback ? '整理失敗，先把原句暫存起來了，可以在編輯器裡自己修改' : '已整理成重要事件並存入記憶');

    if (activeContainer) {
      await renderMessagesApp(activeContainer, false);
    }
    openImportantEventsEditor();
  }

  async function deleteSelectedMessages() {
    const { min, max, count } = getSelectedBounds();
    const list = getMessages();
    if (min < 0 || max < min || max >= list.length || count <= 0) return;

    const ok = window.confirm(`確定要刪除 #${min + 1} ～ #${max + 1}（共 ${count} 則）訊息嗎？刪除後無法復原。`);
    if (!ok) return;

    const removed = list.splice(min, count);
    saveMessages(list);

    for (const item of removed) {
      if (item && item.imageKey) {
        await phone.deleteImageAsset(item.imageKey);
      }
    }

    ui.selectMode = false;
    ui.rangeStart = null;
    ui.rangeEnd = null;
    app.showToast(`已刪除 ${removed.length} 則訊息`);

    if (activeContainer) {
      await renderMessagesApp(activeContainer, false);
    }
  }

  /* =========================
     5. 呼叫晏聿回覆手機訊息（優先交給 yanyu.js）
     ========================= */
  async function requestYanyuReply(userText, hasImage) {
    const history = getMessages().slice(-14);
    const presence = app.getPresence ? app.getPresence() : { jichu: { mode: 'home' }, yanyu: { mode: 'home' } };

    // 只要已接上 yanyu.js 就直接交給大腦處理，報錯往上拋出提示，不偷走無設定備援 API
    if (window.CabinYanyu && typeof window.CabinYanyu.replyToPhoneMessage === 'function') {
      const reply = await window.CabinYanyu.replyToPhoneMessage({
        text: userText,
        hasImage,
        history,
        presence
      });
      return reply ? String(reply).trim() : '';
    }

    const cfg = app.getApiConfig ? app.getApiConfig() : {};
    if (cfg && cfg.apiKey) {
      const events = getImportantEvents()
        .slice(0, 8)
        .map((e) => `- ${e.date}：${e.summary}`)
        .join('\n');

      const formattedHistory = history.map((m) => ({
        role: m.sender === 'me' ? 'user' : 'assistant',
        content: [m.imageKey ? '[傳送了一張圖片]' : '', m.text || ''].filter(Boolean).join(' ')
      }));

      const jLoc = presence.jichu?.location || '小木屋';
      const yLoc = presence.yanyu?.location || '小木屋';

      const reply = await app.callAI({
        systemPrompt: `你是晏聿，35歲，霽初的年上伴侶，性格溫柔引導、理性高情商、細膩有體溫。現在你們正在用手機傳訊息（目前霽初位置：${jLoc}；晏聿位置：${yLoc}）。請像真實伴侶傳 LINE / iMessage 一樣自然回覆，簡短親切、不要長篇小說體、不要說教也不要像客服。\n\n重要事件記憶：\n${events || '暫無'}`,
        messages: formattedHistory,
        temperature: 0.85
      });
      if (reply) return reply.trim();
    }

    if (hasImage && !userText) {
      return '照片我看到了。等你在右上角設定裡填好 API Key 或接上 yanyu.js，我就能直接跟你聊天。';
    }
    return '收到你的訊息了。目前還沒設定 API Key，設定好之後我就會真的回覆你。';
  }

  /* =========================
     6. 圖片大圖檢視
     ========================= */
  function openImagePreview(src) {
    phone.openSheet('檢視圖片', (body) => {
      body.innerHTML = `<img class="msg-zoom-img" src="${src}" alt="對話圖片" />`;
    });
  }

  /* =========================
     7. 局部更新工具（避免跳回最上面與洗掉草稿）
     ========================= */
  function getPresenceStatus() {
    const presence = app.getPresence
      ? app.getPresence()
      : { jichu: { mode: 'home', location: '小木屋' }, yanyu: { mode: 'home', location: '小木屋' } };
    const yMode = presence.yanyu?.mode || 'home';
    const jMode = presence.jichu?.mode || 'home';

    let statusText = '';
    if (yMode === 'sleeping') {
      statusText = '晏聿正在房間裡睡覺 · 訊息他醒來會看';
    } else if (jMode === 'home' && yMode === 'home') {
      statusText = '兩人都在小木屋裡 · 也可以傳訊留話';
    } else if (jMode === 'together' || yMode === 'together') {
      statusText = '兩人正一起出門中';
    } else {
      statusText = `霽初：${presence.jichu?.location || '外出中'} ｜ 晏聿：${presence.yanyu?.location || '小木屋'}`;
    }
    return { yMode, statusText };
  }

  function refreshPresenceUI() {
    if (!phone.isOpen() || phone.getActiveApp() !== 'messages' || !activeContainer) return;
    const { yMode, statusText } = getPresenceStatus();
    const dotEl = activeContainer.querySelector('#msgStatusDot');
    const txtEl = activeContainer.querySelector('#msgPresenceText');
    if (dotEl) dotEl.className = `msg-status-dot ${yMode}`;
    if (txtEl) txtEl.textContent = statusText;
  }

  function syncSelectionUI() {
    if (!activeContainer) return;
    const bounds = getSelectedBounds();
    const listEl = activeContainer.querySelector('#msgListEl');
    if (listEl) {
      listEl.querySelectorAll('.msg-row[data-msg-idx]').forEach((el) => {
        const idx = Number(el.dataset.msgIdx);
        const selected = ui.selectMode && bounds.min >= 0 && idx >= bounds.min && idx <= bounds.max;
        el.classList.toggle('selected', selected);
      });
    }

    const infoEl = activeContainer.querySelector('#msgSelectInfo');
    if (infoEl) {
      infoEl.textContent = bounds.count > 0
        ? `已選 #${bounds.min + 1} ～ #${bounds.max + 1}（共 ${bounds.count} 則）`
        : '先點起始那則，再點結束那則';
    }

    const saveBtn = activeContainer.querySelector('#msgConfirmSaveBtn');
    if (saveBtn) {
      saveBtn.disabled = bounds.count === 0 || ui.summarizing;
      saveBtn.textContent = ui.summarizing ? '整理中...' : '存進記憶';
    }

    const delBtn = activeContainer.querySelector('#msgDeleteRangeBtn');
    if (delBtn) {
      delBtn.disabled = bounds.count === 0 || ui.summarizing;
      delBtn.textContent = bounds.count > 0 ? `刪除 (${bounds.count})` : '刪除';
    }
  }

  /* =========================
     8. 主畫面渲染（支援分段載入、草稿與捲動位置保留）
     ========================= */
  async function renderMessagesApp(container, arg = true) {
    const opts = typeof arg === 'object' && arg !== null
      ? arg
      : { scrollToBottom: Boolean(arg) };
    const scrollToBottom = Boolean(opts.scrollToBottom);
    const keepBottomOffset = Boolean(opts.keepBottomOffset);

    activeContainer = container;
    const currentSeq = ++renderSeq;
    const list = getMessages();
    const { yMode, statusText } = getPresenceStatus();
    const bounds = getSelectedBounds();
    const startIdx = Math.max(0, list.length - ui.visibleLimit);

    // 重繪前記住原本的捲動位置與輸入草稿
    const prevList = container.querySelector('#msgListEl');
    const savedScrollTop = prevList ? prevList.scrollTop : null;
    const savedDistFromBottom = prevList ? (prevList.scrollHeight - prevList.scrollTop) : null;
    const wasNearBottom = prevList
      ? (prevList.scrollHeight - prevList.scrollTop - prevList.clientHeight) < 80
      : false;
    const prevInput = container.querySelector('#msgTextInput');
    const savedDraft = prevInput ? prevInput.value : '';

    container.innerHTML = `
      <div class="ph-nav">
        <button class="ph-nav-btn" type="button" id="msgBackHome">‹ 主畫面</button>
        <div class="msg-nav-title-wrap">
          <span class="msg-status-dot ${yMode}" id="msgStatusDot"></span>
          <div class="ph-nav-title">晏聿</div>
        </div>
        <div class="ph-nav-right">
          <button class="ph-nav-btn" type="button" id="msgToggleSelectBtn">${ui.selectMode ? '取消' : '儲存'}</button>
          <button class="ph-nav-btn" type="button" id="msgMemoryBtn" title="查看與編輯重要事件">記憶</button>
        </div>
      </div>

      <div class="msg-root">
        <div class="msg-presence-bar">
          <span id="msgPresenceText">${phone.escapeHtml(statusText)}</span>
          ${ui.selectMode ? '<span style="color:var(--ph-accent);">點頭尾兩則全選</span>' : ''}
        </div>

        <div class="msg-list" id="msgListEl"></div>

        ${ui.selectMode ? `
          <div class="msg-select-bar">
            <div id="msgSelectInfo" style="font-size:12px;">
              ${bounds.count > 0
                ? `已選 #${bounds.min + 1} ～ #${bounds.max + 1}（共 ${bounds.count} 則）`
                : '先點起始那則，再點結束那則'}
            </div>
            <div class="msg-select-actions">
              <button class="ph-btn sm danger" type="button" id="msgDeleteRangeBtn" ${bounds.count === 0 || ui.summarizing ? 'disabled' : ''}>
                ${bounds.count > 0 ? `刪除 (${bounds.count})` : '刪除'}
              </button>
              <button class="ph-btn primary sm" type="button" id="msgConfirmSaveBtn" ${bounds.count === 0 || ui.summarizing ? 'disabled' : ''}>
                ${ui.summarizing ? '整理中...' : '存進記憶'}
              </button>
            </div>
          </div>
        ` : `
          ${ui.pendingImageDataUrl ? `
            <div class="msg-pending-preview">
              <img src="${ui.pendingImageDataUrl}" alt="待傳送圖片" />
              <div class="ph-muted" style="flex:1;">已選好圖片，可直接按傳送或補充一句話</div>
              <button class="ph-btn sm danger" type="button" id="msgCancelImgBtn">移除</button>
            </div>
          ` : ''}

          <div class="msg-inputbar">
            <label class="ph-btn sm" style="cursor:pointer; padding:8px 10px; flex-shrink:0;" title="傳送圖片">
              ＋圖
              <input type="file" id="msgImgInput" accept="image/*" hidden />
            </label>
            <input class="ph-input" id="msgTextInput" type="text" placeholder="傳訊息給晏聿..." style="flex:1; padding:9px 12px;" ${ui.sending ? 'disabled' : ''} />
            <button class="ph-btn primary sm" type="button" id="msgSendBtn" style="padding:9px 14px; flex-shrink:0;" ${ui.sending ? 'disabled' : ''}>
              ${ui.sending ? '...' : '傳送'}
            </button>
          </div>
        `}
      </div>
    `;

    container.querySelector('#msgBackHome').addEventListener('click', () => phone.leaveApp());
    container.querySelector('#msgMemoryBtn').addEventListener('click', openImportantEventsEditor);
    container.querySelector('#msgToggleSelectBtn').addEventListener('click', () => {
      ui.selectMode = !ui.selectMode;
      ui.rangeStart = null;
      ui.rangeEnd = null;
      renderMessagesApp(container, false);
    });

    const listEl = container.querySelector('#msgListEl');

    if (startIdx > 0) {
      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = 'msg-load-more';
      moreBtn.textContent = `載入更早的訊息（還有 ${startIdx} 則）`;
      moreBtn.addEventListener('click', () => {
        ui.visibleLimit += VISIBLE_STEP;
        renderMessagesApp(container, { scrollToBottom: false, keepBottomOffset: true });
      });
      listEl.appendChild(moreBtn);
    }

    let lastDateStr = '';

    for (let i = startIdx; i < list.length; i++) {
      const m = list[i];
      const dStr = phone.formatDateYMD(new Date(m.time || Date.now()));
      if (dStr !== lastDateStr) {
        lastDateStr = dStr;
        const div = document.createElement('div');
        div.className = 'msg-date-divider';
        div.textContent = dStr === phone.formatDateYMD(new Date()) ? '今天' : dStr;
        listEl.appendChild(div);
      }

      const isSelected = ui.selectMode && bounds.min >= 0 && i >= bounds.min && i <= bounds.max;
      const row = document.createElement('div');
      row.dataset.msgIdx = String(i);
      row.className = [
        'msg-row',
        m.sender === 'me' ? 'me' : 'yanyu',
        ui.selectMode ? 'selectable' : '',
        isSelected ? 'selected' : ''
      ].filter(Boolean).join(' ');

      let imgSrc = '';
      if (m.imageKey) {
        imgSrc = await phone.getImageAsset(m.imageKey);
        if (renderSeq !== currentSeq) return;
      }

      const canRegen = !ui.selectMode
        && !ui.sending
        && i === list.length - 1
        && m.sender === 'yanyu'
        && m.id !== 'msg_init_welcome'
        && i > 0
        && list[i - 1]?.sender === 'me';

      row.innerHTML = `
        ${imgSrc ? `<img class="msg-img" src="${imgSrc}" alt="圖片訊息" loading="lazy" decoding="async" />` : ''}
        ${m.text ? `<div class="msg-bubble">${phone.escapeHtml(m.text)}</div>` : ''}
        <div class="msg-meta">
          <span>#${i + 1} · ${phone.formatTimeHM(m.time || Date.now())}</span>
          ${canRegen ? `<button class="msg-regen-btn" type="button" data-regen-msg="${m.id}">重跑</button>` : ''}
          ${!ui.selectMode ? `<button class="msg-del-btn" type="button" data-del-msg="${m.id}">刪除</button>` : ''}
        </div>
      `;

      if (ui.selectMode) {
        row.addEventListener('click', () => {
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
      } else if (imgSrc) {
        row.querySelector('.msg-img')?.addEventListener('click', () => openImagePreview(imgSrc));
      }

      listEl.appendChild(row);
    }

    if (ui.sending) {
      const typingEl = document.createElement('div');
      typingEl.className = 'msg-typing';
      typingEl.textContent = '晏聿正在輸入...';
      listEl.appendChild(typingEl);
    }

    const restoreScroll = () => {
      if (keepBottomOffset && savedDistFromBottom !== null) {
        listEl.scrollTop = Math.max(0, listEl.scrollHeight - savedDistFromBottom);
      } else if (scrollToBottom || (wasNearBottom && savedScrollTop !== null)) {
        listEl.scrollTop = listEl.scrollHeight;
      } else if (savedScrollTop !== null) {
        listEl.scrollTop = savedScrollTop;
      }
    };
    restoreScroll();
    requestAnimationFrame(restoreScroll);

    if (ui.selectMode) {
      container.querySelector('#msgConfirmSaveBtn')?.addEventListener('click', async () => {
        const curBounds = getSelectedBounds();
        if (curBounds.count === 0 || ui.summarizing) return;
        ui.summarizing = true;
        syncSelectionUI();
        try {
          await summarizeSelectedMessages();
        } finally {
          ui.summarizing = false;
          if (ui.selectMode) syncSelectionUI();
        }
      });

      container.querySelector('#msgDeleteRangeBtn')?.addEventListener('click', async () => {
        if (ui.summarizing) return;
        await deleteSelectedMessages();
      });
      return;
    }

    listEl.querySelectorAll('[data-del-msg]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = btn.dataset.delMsg;
        const current = getMessages();
        const idx = current.findIndex((x) => x.id === id);
        if (idx < 0) return;
        const [removed] = current.splice(idx, 1);
        saveMessages(current);
        if (removed.imageKey) {
          await phone.deleteImageAsset(removed.imageKey);
        }
        app.showToast('已刪除這則訊息');
        renderMessagesApp(container, false);
      });
    });

    listEl.querySelectorAll('[data-regen-msg]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (ui.sending) return;
        const id = btn.dataset.regenMsg;
        const current = getMessages();
        const idx = current.length - 1;
        if (idx < 1 || current[idx].id !== id || current[idx].sender !== 'yanyu') return;

        const prevMe = current[idx - 1];
        if (!prevMe || prevMe.sender !== 'me') return;

        const backup = current.pop();
        saveMessages(current);

        ui.sending = true;
        await renderMessagesApp(container, true);

        let renderedByReceive = false;
        try {
          const replyText = await requestYanyuReply(prevMe.text || '', Boolean(prevMe.imageKey));
          ui.sending = false;
          if (replyText) {
            renderedByReceive = phone.isOpen() && phone.getActiveApp() === 'messages' && Boolean(activeContainer);
            receiveYanyuMessage({ text: replyText, markUnread: true });
          } else {
            const restore = getMessages();
            restore.push(backup);
            saveMessages(restore);
            app.showToast('重跑沒有取得新回覆，已保留原本這則');
          }
        } catch (err) {
          const restore = getMessages();
          restore.push(backup);
          saveMessages(restore);
          app.showToast(`重跑失敗（已保留原回覆）：${err.message}`);
        } finally {
          ui.sending = false;
          if (phone.isOpen() && phone.getActiveApp() === 'messages' && activeContainer && !renderedByReceive) {
            renderMessagesApp(activeContainer, true);
          }
        }
      });
    });

    container.querySelector('#msgCancelImgBtn')?.addEventListener('click', () => {
      ui.pendingImageDataUrl = '';
      renderMessagesApp(container, false);
    });

    container.querySelector('#msgImgInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        ui.pendingImageDataUrl = await phone.compressImageToDataUrl(file, 960, 0.8);
        renderMessagesApp(container, true);
      } catch {
        app.showToast('圖片讀取失敗');
      } finally {
        e.target.value = '';
      }
    });

    const textInput = container.querySelector('#msgTextInput');
    if (savedDraft && !ui.sending) {
      textInput.value = savedDraft;
    }

    textInput.addEventListener('input', () => {
      lastTypingAt = Date.now();
    });
    textInput.addEventListener('compositionstart', () => {
      lastTypingAt = Date.now();
    });

    const handleSend = async () => {
      if (ui.sending) return;
      const text = textInput.value.trim();
      const hasImg = Boolean(ui.pendingImageDataUrl);
      if (!text && !hasImg) return;

      let imageKey = '';
      if (hasImg) {
        imageKey = `phone_msg_img_${phone.uid('img')}`;
        await phone.saveImageAsset(imageKey, ui.pendingImageDataUrl);
        ui.pendingImageDataUrl = '';
      }

      const myMsg = {
        id: phone.uid('msg'),
        sender: 'me',
        text,
        imageKey,
        time: Date.now()
      };

      const nextList = getMessages();
      nextList.push(myMsg);
      saveMessages(nextList);
      app.emit('phone:message_sent', myMsg);

      textInput.value = '';
      lastTypingAt = 0;
      ui.sending = true;
      await renderMessagesApp(container, true);

      let renderedByReceive = false;
      try {
        const replyText = await requestYanyuReply(text, Boolean(imageKey));
        ui.sending = false;
        if (replyText) {
          renderedByReceive = phone.isOpen() && phone.getActiveApp() === 'messages' && Boolean(activeContainer);
          receiveYanyuMessage({ text: replyText, markUnread: true });
        }
      } catch (err) {
        app.showToast(`回覆失敗：${err.message}`);
      } finally {
        ui.sending = false;
        if (phone.isOpen() && phone.getActiveApp() === 'messages' && activeContainer && !renderedByReceive) {
          renderMessagesApp(activeContainer, true);
        }
      }
    };

    container.querySelector('#msgSendBtn').addEventListener('click', handleSend);
    textInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    });
  }

  /* =========================
     9. 接收晏聿主動傳訊（同步所有場景手機紅點）
     ========================= */
  function receiveYanyuMessage({ text = '', imageKey = '', markUnread = true } = {}) {
    if (!text && !imageKey) return null;
    const msg = {
      id: phone.uid('msg'),
      sender: 'yanyu',
      text: String(text || '').trim(),
      imageKey: imageKey || '',
      time: Date.now()
    };

    const list = getMessages();
    list.push(msg);
    saveMessages(list);
    app.emit('phone:message_received', msg);

    const viewingNow = phone.isOpen() && phone.getActiveApp() === 'messages';
    if (viewingNow && activeContainer) {
      phone.setUnreadCount(0);
      renderMessagesApp(activeContainer, !ui.selectMode);
    } else if (markUnread) {
      phone.setUnreadCount(phone.getUnreadCount() + 1);
      app.showToast('手機收到晏聿的新訊息');
    }
    return msg;
  }

  /* =========================
     10. 註冊進手機外殼與共用接口
     ========================= */
  phone.receiveYanyuMessage = receiveYanyuMessage;
  phone.isUserTyping = () => {
    if (!phone.isOpen() || phone.getActiveApp() !== 'messages' || !activeContainer) return false;
    if (ui.sending || ui.pendingImageDataUrl) return true;
    const inp = activeContainer.querySelector('#msgTextInput');
    if (inp && String(inp.value || '').trim().length > 0) return true;
    return (Date.now() - lastTypingAt) < 15000;
  };
  phone.getRecentMessages = (limit = 6) => getMessages().slice(-limit);
  phone.openImportantEvents = () => {
    if (!phone.isOpen()) phone.open('messages');
    else if (phone.getActiveApp() !== 'messages') phone.openApp('messages');
    openImportantEventsEditor();
  };

  app.on('presence:change', refreshPresenceUI);

  phone.registerApp('messages', {
    render(container) {
      ui.visibleLimit = VISIBLE_STEP;
      phone.setUnreadCount(0);
      renderMessagesApp(container, true);
    },
    onClose() {
      renderSeq++;
      lastTypingAt = 0;
      ui.selectMode = false;
      ui.rangeStart = null;
      ui.rangeEnd = null;
      ui.pendingImageDataUrl = '';
      activeContainer = null;
    }
  });
})();
