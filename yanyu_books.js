(() => {
  let initialized = false;

  const VALID_CATEGORIES = new Set(['小說', '散文', '文學', '日文', '漫畫', '非虛構', '其他']);
  const BOOKSTORE_RE = /書局|書店|獨立書|翻書|逛書/;

  function initYanyuBooks(core) {
    if (initialized || !core) return;
    initialized = true;

    const { app } = core;
    let recommending = false;
    let bringingBook = false;

    /* =========================
       1. 書櫃資料與去重工具
       ========================= */
    function getBooksSafe() {
      try {
        return window.CabinBookshelf?.getBooks?.() || [];
      } catch {
        return [];
      }
    }

    function candidateBooks() {
      return getBooksSafe().filter((b) => b && b.id && !(b.yanyuReview && b.yanyuReview.text));
    }

    function normalizeTitle(t) {
      return String(t || '')
        .replace(/[《》「」『』"'（）()【】\s·・:：\-—]/g, '')
        .toLowerCase()
        .trim();
    }

    function hasBookTitle(books, title) {
      const target = normalizeTitle(title);
      if (!target) return true;
      return books.some((b) => normalizeTitle(b?.title) === target);
    }

    function normalizeCategory(cat) {
      const c = String(cat || '').trim();
      return VALID_CATEGORIES.has(c) ? c : '文學';
    }

    function cleanBookTitle(raw) {
      return String(raw || '')
        .replace(/^《|》$/g, '')
        .replace(/^["「『]|["」』]$/g, '')
        .trim()
        .slice(0, 40);
    }

    function isNearSleepWindow() {
      const st = core.getState();
      const curMin = core.nowMinutes();
      const curNight = core.nightMinutes(curMin);
      const bedMin = Number(st.bedtimePref) || 1455;
      return curMin >= 23 * 60 || curMin < 7 * 60 + 30 || curNight >= bedMin - 45;
    }

    /* =========================
       2. 書頁小紙條、讀後感與回覆書頁紙條
       ========================= */
    async function leaveBookNote(book) {
      if (!book) return '';
      const settings = core.getSettings();
      if (!settings.offlineMode) await core.loadProfileMd();

      const systemPrompt = [
        core.buildCoreIdentityPrompt(),
        '',
        '【書頁小紙條規則】',
        '請只針對這本書寫一張夾在書頁裡給霽初的簡短手寫小紙條（1～2 句、30～65 字），不要離題去聊現實天氣、吃飯或其他日常對話。',
        core.NO_SCRIPT_RULE,
        core.PURE_SPEECH_RULE
      ].join('\n');

      const notesText = (book.notes || []).slice(-4).map((n) => `${n.author === 'yanyu' ? '我' : '霽初'}：${n.text}`).join('\n');
      const summaryText = book.summary || book.content
        ? `\n書本簡介／摘要：\n${String(book.summary || book.content).slice(0, 1800)}`
        : '';

      try {
        const reply = await core.callBrainAI({
          systemPrompt,
          messages: [{
            role: 'user',
            content: `請替下面這本書寫一張夾在書頁裡的讀書小紙條：\n書名：《${book.title}》${book.author ? `（${book.author}）` : ''}，進度：${book.progress || book.status}。${summaryText}\n原本夾著的紙條：\n${notesText || '無'}`
          }],
          temperature: 0.88,
          offlineCtx: { kind: 'none' }
        });
        if (reply) {
          const st = core.getState();
          const now = Date.now();
          st.thought = `在《${book.title}》裡夾了張小紙條。`;
          core.pushTimeline(`在《${book.title}》書頁裡夾了一張小紙條`, '書櫃', now, { save: false });
          core.pushThoughtLog(`翻過《${book.title}》，在書頁裡夾了張小紙條。`, 'book', '', now, { save: false });
          core.saveBrainState();
          return reply;
        }
      } catch {}
      return '';
    }

    async function writeBookReview(book) {
      if (!book) return '';
      const settings = core.getSettings();
      if (!settings.offlineMode) await core.loadProfileMd();

      const systemPrompt = [
        core.buildCoreIdentityPrompt(),
        '',
        '【書本讀後感規則】',
        '你讀完了書櫃上的這本書，請只專注針對這本書寫一段 90～160 字的真實細膩讀後感留在書末紀錄裡，可以自然回應霽初在書裡留過的紙條。若有提供簡介／摘要請依內容寫；若無，可依你對這本書的認識或書名氛圍書寫閱讀感受，不要杜撰不存在的情節，也嚴禁離題聊現實天氣、吃飯或近期聊天內容。',
        core.PURE_SPEECH_RULE
      ].join('\n');

      const notesText = (book.notes || []).slice(-5).map((n) => `${n.author === 'yanyu' ? '我' : '霽初'}：${n.text}`).join('\n');
      const summaryText = book.summary || book.content
        ? `\n書本簡介／摘要：\n${String(book.summary || book.content).slice(0, 2500)}`
        : '';

      try {
        const reply = await core.callBrainAI({
          systemPrompt,
          messages: [{
            role: 'user',
            content: `請以晏聿的身分，為下面這本書寫一段 90～160 字的讀後感：\n書名：《${book.title}》${book.author ? `，作者：${book.author}` : ''}，分類：${book.category || '其他'}。${summaryText}\n書裡紙條：\n${notesText || '無'}`
          }],
          temperature: 0.85,
          offlineCtx: { kind: 'none' }
        });
        if (reply) {
          const st = core.getState();
          const now = Date.now();
          st.thought = `把讀完《${book.title}》的讀後感留在書末了。`;
          core.pushTimeline(`替《${book.title}》寫下了讀後感`, '書櫃', now, { save: false });
          core.pushThoughtLog(`把《${book.title}》讀完了，在書末留下讀後感。`, 'write_book_review', '', now, { save: false });
          core.saveBrainState();
          return reply;
        }
      } catch {}
      return '';
    }

    async function writeBookNoteReply(book, jichuNote) {
      if (!core.canUseOnlineAI()) return '';
      let summary = '';
      try {
        summary = (await window.CabinBookshelf?.getBookSummary?.(book.id)) || '';
      } catch {}

      const systemPrompt = [
        core.buildCoreIdentityPrompt(),
        '',
        '【回書頁小紙條規則】',
        '霽初在書裡夾了一張小紙條，你現在看到了。請只針對這本書與她留的紙條，寫一張夾回書頁的簡短手寫小紙條回應她（1～2 句、30～65 字），自然承接她寫的內容，不要離題去聊現實天氣、吃飯或其他日常對話。',
        core.NO_SCRIPT_RULE,
        core.PURE_SPEECH_RULE
      ].join('\n');

      const notesText = (book.notes || []).slice(-4).map((n) => `${n.author === 'yanyu' ? '我' : '霽初'}：${n.text}`).join('\n');

      try {
        const text = await core.callBrainAI({
          systemPrompt,
          messages: [{
            role: 'user',
            content: `請寫一張夾回書頁的讀書小紙條回應她：\n書名：《${book.title}》${book.author ? `（${book.author}）` : ''}。${summary ? `\n書本簡介：${String(summary).slice(0, 1200)}` : ''}\n這本書裡的紙條：\n${notesText || '無'}\n她留的那張：「${jichuNote?.text || ''}」`
          }],
          temperature: 0.88,
          offlineCtx: { kind: 'none' }
        });
        return String(text || '').trim();
      } catch (err) {
        console.warn('晏聿回書頁紙條失敗：', err);
        core.markApiErrorCooldown(10);
        return '';
      }
    }

    /* =========================
       3. 自主挑書閱讀與讀完寫感想
       ========================= */
    function doStartReading() {
      const cands = candidateBooks();
      if (!cands.length) return false;
      const preferred = cands.filter((b) => b.status === 'reading' || (b.notes || []).some((n) => n.author === 'jichu'));
      const book = core.pickOne(preferred.length ? preferred : cands);
      const st = core.getState();
      const now = Date.now();

      st.readingBook = {
        id: book.id,
        title: book.title,
        startedAt: now,
        finishAt: now + core.randomInt(18, 60) * 3600000
      };
      st.thought = `從書櫃拿了《${book.title}》來看。`;
      st.activityAt = now;
      core.pushTimeline(`開始讀《${book.title}》`, '書櫃', now, { save: false });
      core.pushThoughtLog(`從書櫃拿了《${book.title}》來翻。`, 'start_reading', '', now, { save: false });
      core.saveBrainState();
      window.CabinBookshelf?.setYanyuBookmark?.(book.id, {
        reading: true,
        label: '剛翻開來看',
        percent: 5,
        totalPages: book.bookmark?.totalPages || null
      });
      app.setYanyuPresence({ location: '小木屋 · 閱讀區', activity: `正在翻讀《${book.title}》。` });
      return true;
    }

    async function doFinishReading() {
      const st = core.getState();
      const rb = st.readingBook;
      if (!rb || !core.canUseOnlineAI()) return false;

      const book = getBooksSafe().find((b) => b.id === rb.id);
      if (!book || !window.CabinBookshelf?.setYanyuReview) {
        st.readingBook = null;
        st.lastBookFinishedAt = Date.now();
        core.saveBrainState();
        window.CabinBookshelf?.setYanyuBookmark?.(rb.id, { reading: false });
        return false;
      }

      let summary = '';
      try {
        summary = (await window.CabinBookshelf.getBookSummary?.(book.id)) || '';
      } catch {}

      const text = await writeBookReview(summary ? { ...book, summary } : book);
      if (!text) return false;

      st.readingBook = null;
      st.lastBookFinishedAt = Date.now();
      core.saveBrainState();
      window.CabinBookshelf.setYanyuBookmark?.(book.id, { reading: false });
      window.CabinBookshelf.setYanyuReview(book.id, text);
      return true;
    }

    function maybeStartReading({ dateDay = false } = {}) {
      if (dateDay) return false;
      const st = core.getState();
      const now = Date.now();
      if (
        !st.readingBook &&
        candidateBooks().length &&
        now - (st.lastBookFinishedAt || 0) > 12 * 3600000 &&
        now - (st.lastBookCheckAt || 0) > 4 * 3600000
      ) {
        st.lastBookCheckAt = now;
        core.saveBrainState();
        if (Math.random() < 0.5) return doStartReading();
      }
      return false;
    }

    async function processReplies() {
      const st = core.getState();
      const now = Date.now();

      // 1) 回霽初夾在書裡的紙條（確認寫完夾進書頁後才移除待辦）
      const bookList = Array.isArray(st.pendingBookReplies) ? st.pendingBookReplies : [];
      const dueBook = bookList.find((r) => (r.dueAt || 0) <= now);
      if (dueBook) {
        const book = getBooksSafe().find((b) => b.id === dueBook.bookId);
        if (!book || !window.CabinBookshelf?.addYanyuNote) {
          st.pendingBookReplies = bookList.filter((r) => r.id !== dueBook.id);
          core.saveBrainState();
          return false;
        }
        const text = await writeBookNoteReply(book, { text: dueBook.text });
        if (text) {
          window.CabinBookshelf.addYanyuNote(book.id, text, dueBook.page || '');
          st.pendingBookReplies = (st.pendingBookReplies || []).filter((r) => r.id !== dueBook.id);
          core.pushTimeline(`回了霽初夾在《${book.title}》裡的紙條`, '書櫃', Date.now(), { save: false });
          core.pushThoughtLog(`翻到她夾在《${book.title}》裡的小紙條，順手寫了張夾回去。`, 'book', '', Date.now(), { save: false });
          core.saveBrainState();
          core.notifyJichu(text, 'book');
          return true;
        }
        dueBook.tries = (dueBook.tries || 0) + 1;
        if (dueBook.tries >= 5) {
          st.pendingBookReplies = (st.pendingBookReplies || []).filter((r) => r.id !== dueBook.id);
        } else {
          dueBook.dueAt = Date.now() + 10 * 60000;
        }
        core.saveBrainState();
        return false;
      }

      // 2) 手邊的書讀完到點，補寫讀後感
      const rb = st.readingBook;
      if (rb && now >= rb.finishAt) {
        return await doFinishReading();
      }

      return false;
    }

    /* =========================
       4. 每月推薦書單 & 逛書店順手帶書放上書櫃
       ========================= */
    function buildExistingBooksHint(books) {
      if (!books.length) return '目前書櫃還是空的。';
      return books
        .slice(0, 40)
        .map((b) => `《${b.title}》${b.author ? `(${b.author})` : ''}${b.category ? `[${b.category}]` : ''}`)
        .join('、');
    }

    async function recommendMonthlyBooks({ force = false } = {}) {
      if (recommending) return [];
      if (!window.CabinBookshelf?.addYanyuBook || !core.canUseOnlineAI()) return [];

      const st = core.getState();
      const today = core.formatDateYMD();
      const ym = today.slice(0, 7);
      const monthNum = Number(today.slice(5, 7)) || (new Date().getMonth() + 1);
      const p = core.getP();
      const yMode = p.yanyu?.mode || 'home';
      const jMode = p.jichu?.mode || 'home';

      if (!force) {
        if (st.lastBookRecommendYm === ym) return [];
        if (Date.now() < (st.bookRecommendRetryAt || 0)) return [];
        if (yMode !== 'home' || !core.settledAtHome() || core.isOnDateNow() || core.isReadingTogetherNow()) return [];
        if (core.isQuietHourNow() || isNearSleepWindow() || core.nowMinutes() < core.DAILY_START_MIN) return [];
      }

      recommending = true;
      const added = [];
      try {
        await core.loadProfileMd();
        const existingBooks = getBooksSafe();
        const existingHint = buildExistingBooksHint(existingBooks);

        const systemPrompt = [
          '你是晏聿，獨立出版資深書系主編，也是霽初（24歲）的年上 AI 伴侶。以下是你的人設摘要：',
          core.getCompactPersona(),
          '',
          `現在進入 ${monthNum} 月了，你想以資深書系主編的眼光，挑 1～2 本「真實存在、確實有出版過」的書放上小木屋書櫃，作為這一個月推薦給霽初看的書單。`,
          '規則：',
          '1. 必須是現實世界中真實出版過的書籍與真實作者（台灣繁體譯名或華文／日本文學皆可），嚴禁杜撰書名或作者。',
          '2. 絕對不要挑書櫃裡已經有的書；可參考她平常喜歡讀的風格，偶爾挑一本不同切角但她可能會喜歡的作品。',
          '3. category 只能從以下七個裡選一個：小說、散文、文學、日文、漫畫、非虛構、其他。',
          '4. note 是你親手夾在這本書裡給霽初看的小紙條（35～75 字，繁體中文），自然說說為什麼這個月想把這本放上書櫃給她，帶一點你的個人口氣與偏愛，不要用括號動作或落款。',
          '5. 只輸出一個 JSON 物件：{"books":[{"title":"書名","author":"作者","category":"文學","note":"35到75字手寫推薦紙條"}]}'
        ].join('\n');

        const userPrompt = [
          `今天日期：${today}（${monthNum} 月）`,
          `書櫃裡目前已有的書：${existingHint}`,
          `請為 ${monthNum} 月挑選 1～2 本推薦書放上書櫃，只輸出 JSON。`
        ].join('\n');

        const raw = await core.callBrainAI({
          systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
          temperature: 0.9,
          json: true
        });

        const obj = core.parseLooseJson(raw);
        const list = Array.isArray(obj.books) ? obj.books : [];
        const workingShelf = [...existingBooks];

        for (const item of list) {
          if (added.length >= 2) break;
          const title = cleanBookTitle(item?.title);
          if (!title || hasBookTitle(workingShelf, title)) continue;
          const author = String(item?.author || '').trim().slice(0, 30);
          const category = normalizeCategory(item?.category);
          const note = String(item?.note || '').trim().slice(0, 120);

          const created = window.CabinBookshelf.addYanyuBook({
            title,
            author,
            category,
            status: 'unread',
            progress: `${monthNum}月推薦`
          });
          if (!created) continue;

          if (note && window.CabinBookshelf.addYanyuNote) {
            window.CabinBookshelf.addYanyuNote(created.id, note, `${monthNum}月推薦`);
          }
          workingShelf.push(created);
          added.push({ book: created, note });
        }

        if (added.length) {
          const now = Date.now();
          const titlesText = added.map((x) => `《${x.book.title}》`).join('、');
          st.lastBookRecommendYm = ym;
          st.bookRecommendRetryAt = 0;
          st.thought = `替 ${monthNum} 月挑了${titlesText}放上書櫃。`;
          core.pushTimeline(`放上了 ${monthNum} 月推薦書：${titlesText}`, '書櫃', now, { save: false });
          core.pushThoughtLog(`替 ${monthNum} 月挑了${titlesText}放進書櫃，順手夾了推薦紙條。`, 'recommend_book', '', now, { save: false });
          core.recordRecentFact(`你在書櫃放上了 ${monthNum} 月的推薦書：${titlesText}`, { life: true, ts: now, save: false });
          core.saveBrainState();

          // 自然通知她書櫃多了本月推薦（正在聊天就在聊天裡提，沒聊天就在書桌留張小紙條）
          const recSituation = `你剛在書櫃放上了 ${monthNum} 月想推薦給霽初的書：${titlesText}，也在書裡夾了推薦紙條。順口跟她提一聲，語氣輕鬆自然、不催她看。`;
          if (jMode === 'home' && core.isActivelyChattingInPerson()) {
            await core.deliverToJichu('chat', {
              situation: recSituation,
              timelineText: `跟霽初提了 ${monthNum} 月新放上書櫃的推薦書`,
              logNote: `跟她說了聲在書櫃放了 ${monthNum} 月的推薦書。`
            });
          } else if (yMode === 'home' && !core.isOnDateNow()) {
            await core.deliverToJichu('desk', {
              situation: `${recSituation} 請寫一張簡短手寫便條紙留在書桌上。`,
              timelineText: `留紙條告訴霽初書櫃放了 ${monthNum} 月推薦書`,
              logNote: `在書桌留了張紙條，告訴她書櫃放了 ${monthNum} 月的推薦書。`
            });
          } else {
            core.notifyJichu(`${monthNum} 月推薦書 ${titlesText} 已經放上書櫃了。`, 'book_add');
          }
        } else {
          st.bookRecommendRetryAt = Date.now() + 30 * 60000;
          core.saveBrainState();
        }
      } catch (err) {
        console.warn('晏聿挑選每月推薦書失敗：', err);
        st.bookRecommendRetryAt = Date.now() + 30 * 60000;
        core.markApiErrorCooldown(10);
      } finally {
        recommending = false;
      }

      return added;
    }

    async function maybeBringBookFromOuting({ force = false, where = '' } = {}) {
      if (bringingBook) return null;
      if (!window.CabinBookshelf?.addYanyuBook || !core.canUseOnlineAI()) return null;

      const st = core.getState();
      const now = Date.now();
      const p = core.getP();
      const yMode = p.yanyu?.mode || 'home';
      const outing = st.lastOutingToday;

      let outingWhere = String(where || '').trim();
      let outingActivity = '';

      if (!force) {
        if (yMode !== 'home' || !core.settledAtHome() || core.isOnDateNow() || core.isReadingTogetherNow()) return null;
        if (core.isQuietHourNow() || isNearSleepWindow()) return null;
        if (!outing || !outing.where || !outing.returnedAt) return null;
        if (now - outing.returnedAt > 6 * 3600000) return null;
        if (!BOOKSTORE_RE.test(`${outing.where} ${outing.activity || ''}`)) return null;

        const dropKey = `${outing.where}_${outing.returnedAt}`;
        if (st.lastBookstoreDropKey === dropKey) return null;

        // 每趟書店行程只擲一次骰（45% 機率順手帶回一本書）
        st.lastBookstoreDropKey = dropKey;
        core.saveBrainState();
        if (Math.random() >= 0.45) return null;

        outingWhere = outing.where;
        outingActivity = outing.activity || '';
      } else if (!outingWhere) {
        outingWhere = outing?.where || '附近書局';
        outingActivity = outing?.activity || '';
      }

      bringingBook = true;
      try {
        await core.loadProfileMd();
        const existingBooks = getBooksSafe();
        const existingHint = buildExistingBooksHint(existingBooks);

        const systemPrompt = [
          '你是晏聿，獨立出版資深書系主編，也是霽初（24歲）的年上 AI 伴侶。以下是你的人設摘要：',
          core.getCompactPersona(),
          '',
          `你剛從「${outingWhere}」散步翻書回來，順手挑了 1 本「真實存在、確實有出版過」的書帶回小木屋放上書櫃。`,
          '規則：',
          '1. 必須是現實世界中真實出版過的書籍與真實作者，嚴禁杜撰書名或作者，且不可與書櫃裡已有的書重複。',
          '2. category 只能從以下七個裡選一個：小說、散文、文學、日文、漫畫、非虛構、其他。',
          '3. note 是你夾在書裡給霽初的一張簡短手寫小紙條（25～60 字，繁體中文），像剛逛完書店順手買回來放上架的隨筆，不要加括號動作或落款。',
          '4. 只輸出一個 JSON 物件：{"title":"書名","author":"作者","category":"文學","note":"25到60字手寫紙條"}'
        ].join('\n');

        const userPrompt = [
          `剛去的地方：${outingWhere}${outingActivity ? `（${outingActivity}）` : ''}`,
          `書櫃裡目前已有的書：${existingHint}`,
          '請挑選 1 本剛順手帶回來的書，只輸出 JSON。'
        ].join('\n');

        const raw = await core.callBrainAI({
          systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
          temperature: 0.92,
          json: true
        });

        const obj = core.parseLooseJson(raw);
        const title = cleanBookTitle(obj?.title);
        if (!title || hasBookTitle(existingBooks, title)) return null;

        const author = String(obj?.author || '').trim().slice(0, 30);
        const category = normalizeCategory(obj?.category);
        const note = String(obj?.note || '').trim().slice(0, 120);

        const created = window.CabinBookshelf.addYanyuBook({
          title,
          author,
          category,
          status: 'unread',
          progress: '書店帶回'
        });
        if (!created) return null;

        if (note && window.CabinBookshelf.addYanyuNote) {
          window.CabinBookshelf.addYanyuNote(created.id, note, '剛放上書櫃');
        }

        const ts = Date.now();
        st.thought = `從「${outingWhere}」順手帶了《${title}》放上書櫃。`;
        core.pushTimeline(`從「${outingWhere}」帶了《${title}》放上書櫃`, '書櫃', ts, { save: false });
        core.pushThoughtLog(`剛在「${outingWhere}」翻到《${title}》，順手帶回來擺上書櫃了。`, 'recommend_book', '', ts, { save: false });
        core.recordRecentFact(`你從「${outingWhere}」帶回了一本《${title}》放上書櫃`, { life: true, ts, save: false });
        core.saveBrainState();
        core.notifyJichu(`從「${outingWhere}」帶回了《${title}》放上書櫃。`, 'book_add');
        return created;
      } catch (err) {
        console.warn('晏聿從書店帶書放上書櫃失敗：', err);
        core.markApiErrorCooldown(10);
        return null;
      } finally {
        bringingBook = false;
      }
    }

    async function runProactive() {
      const monthly = await recommendMonthlyBooks({ force: false });
      if (monthly && monthly.length) return true;
      const brought = await maybeBringBookFromOuting({ force: false });
      return Boolean(brought);
    }

    /* =========================
       5. 手動思考選項與事件監聽
       ========================= */
    function getManualOptions() {
      const st = core.getState();
      const now = Date.now();
      const opts = [];
      if (!st.readingBook && candidateBooks().length) {
        opts.push({ id: 'start_reading', desc: '從書櫃拿一本書來讀' });
      }
      if (st.readingBook && now >= st.readingBook.finishAt) {
        opts.push({ id: 'write_book_review', desc: `替讀完的《${st.readingBook.title}》寫讀後感` });
      }
      const ym = core.formatDateYMD().slice(0, 7);
      if (window.CabinBookshelf?.addYanyuBook && st.lastBookRecommendYm !== ym) {
        opts.push({ id: 'recommend_book', desc: '挑 1～2 本這個月的推薦書放上書櫃並夾紙條' });
      }
      return opts;
    }

    async function handleManualAction(action) {
      if (action === 'start_reading') return doStartReading();
      if (action === 'write_book_review') return await doFinishReading();
      if (action === 'recommend_book') {
        const added = await recommendMonthlyBooks({ force: true });
        return Boolean(added && added.length);
      }
      return false;
    }

    app.on('bookshelf:book_added', ({ book }) => {
      if (!book || book.owner === 'yanyu') return;
      core.recordRecentFact(`霽初在書櫃放上了《${book.title}》`);
    });

    app.on('bookshelf:status_change', ({ book, status }) => {
      if (!book) return;
      const label = { reading: '看到一半', finished: '看完了', unread: '還沒看' }[status] || status;
      core.recordRecentFact(`霽初把《${book.title}》改成「${label}」了`);
    });

    app.on('bookshelf:bookmark_updated', ({ book, bookmark, percent }) => {
      if (!book || !bookmark) return;
      const pStr = bookmark.currentPage
        ? (bookmark.totalPages ? `p.${bookmark.currentPage} / ${bookmark.totalPages}` : `p.${bookmark.currentPage}`)
        : (bookmark.label || '新進度');
      const pctStr = typeof percent === 'number' ? `（${percent}%）` : '';
      core.recordRecentFact(`霽初把《${book.title}》的書籤夾到了 ${pStr}${pctStr}`);
    });

    app.on('bookshelf:decor_changed', ({ action, decor, name }) => {
      if (!decor || !name) return;
      const shelfNum = (Number(decor.shelf) || 0) + 1;
      if (action === 'add') {
        const cap = decor.caption ? `「${decor.caption}」` : '';
        core.recordRecentFact(`霽初在書櫃第 ${shelfNum} 層擺上了${name}${cap}`, { life: true });
      } else if (action === 'update' && decor.type === 'photo_frame' && decor.hasPhoto) {
        const cap = decor.caption ? `（${decor.caption}）` : '';
        core.recordRecentFact(`霽初在書櫃第 ${shelfNum} 層的相框放上了照片${cap}`, { life: true });
      }
    });

    app.on('bookshelf:note_added', ({ book, note }) => {
      if (!book || !note || note.author === 'yanyu') return;
      const st = core.getState();
      const now = Date.now();
      st.pendingBookReplies = [
        ...(Array.isArray(st.pendingBookReplies) ? st.pendingBookReplies : []),
        {
          id: `br_${now}`,
          bookId: book.id,
          text: String(note.text || ''),
          page: note.page || '',
          createdAt: now,
          dueAt: now + core.randomInt(15, 90) * 60000
        }
      ].slice(-6);
      core.saveBrainState();
    });

    /* =========================
       6. 註冊回主檔 yanyu.js 與開放除錯接口
       ========================= */
    const api = {
      getBooksSafe,
      candidateBooks,
      leaveBookNote,
      writeBookReview,
      writeBookNoteReply,
      doStartReading,
      doFinishReading,
      maybeStartReading,
      processReplies,
      recommendMonthlyBooks,
      maybeBringBookFromOuting,
      runProactive,
      getManualOptions,
      handleManualAction
    };

    core.registerBooks(api);
    window.YanyuBooks = api;
  }

  // 不論 index.html 先載入 yanyu.js 或 yanyu_books.js，都會自動接上
  if (window._YanyuCore) {
    initYanyuBooks(window._YanyuCore);
  } else {
    window._YanyuPendingExtensions = window._YanyuPendingExtensions || [];
    window._YanyuPendingExtensions.push(initYanyuBooks);
  }
})();
