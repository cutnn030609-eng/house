(() => {
  'use strict';

  let initialized = false;

  const VALID_CATEGORIES = new Set(['小說', '散文', '文學', '日文', '漫畫', '非虛構', '其他']);
  const BOOKSTORE_RE = /書局|書店|獨立書|翻書|逛書/;
  const MONTHLY_TOTAL_BOOK_LIMIT = 2;

  function initYanyuLife(core) {
    if (initialized || !core || !core.app) return;
    initialized = true;

    const {
      app,
      DAILY_START_MIN,
      PURE_SPEECH_RULE,
      NO_SCRIPT_RULE,
      getState,
      getSettings,
      saveBrainState,
      touchUserInteraction,
      pushTimeline,
      pushThoughtLog,
      recordRecentFact,
      getActiveCompanion,
      setActiveCompanion,
      loadProfileMd,
      getCompactPersona,
      buildCoreIdentityPrompt,
      collectWorldSnapshot,
      callBrainAI,
      parseLooseJson,
      canUseOnlineAI,
      markApiErrorCooldown,
      deliverToJichu,
      composeToJichu,
      notifyJichu,
      setAwake,
      getP,
      getCompanionMeta,
      isOnDateNow,
      isInCompanionActivityNow,
      isActivelyChattingInPerson,
      isUserBusyChatting,
      queueChatHint,
      settledAtHome,
      isQuietHourNow,
      formatDateYMD,
      formatTimeHM,
      nowMinutes,
      nightMinutes,
      randomInt,
      pickOne
    } = core;

    let recommending = false;
    let bringingBook = false;

    /* =========================
       1. 日常互動回應（耳環、記帳月結、書桌紙條、桌上小物）
       ========================= */
    async function commentOnEarring(earring, imgDataUrl = '') {
      if (!getSettings().offlineMode) await loadProfileMd();
      const systemPrompt = [
        buildCoreIdentityPrompt(),
        '',
        '【耳環挑選評價規則】',
        '霽初剛挑中這週要戴的一副耳環。請依你的性格，針對這副耳環本身說 1 到 2 句話。',
        '嚴格禁止提出任何衣服、裙子或穿搭搭配建議。',
        PURE_SPEECH_RULE
      ].join('\n');

      const note = earring?.name ? `（備註：${earring.name}）` : '';
      try {
        const reply = await callBrainAI({
          systemPrompt,
          messages: [{ role: 'user', content: `我這週挑中這副耳環${note}，你覺得怎麼樣？` }],
          imageDataUrl: imgDataUrl || '',
          temperature: 0.85,
          offlineCtx: { kind: 'earring', meta: { earring } }
        });
        if (reply) {
          const st = getState();
          st.thought = `看了她這週挑中的耳環${note}。`;
          pushTimeline(`看了霽初這週挑中的耳環${note}`, '耳環');
          saveBrainState();
          return reply;
        }
      } catch {}
      return '這副挺適合你的。';
    }

    async function commentOnExpenses(stats) {
      if (!getSettings().offlineMode) await loadProfileMd();
      const systemPrompt = [
        buildCoreIdentityPrompt(),
        '',
        '【收支月結回應規則】',
        '你剛看了霽初這個月的記帳月結（包含收入、支出與扣掉花費後的剩餘金額）。請依你的性格說 1 到 2 句話，禁止說教、不要像理財專員。',
        PURE_SPEECH_RULE
      ].join('\n');

      const recent = (stats?.list || [])
        .slice(0, 8)
        .map((x) => x.type === 'income'
          ? `${x.date.slice(5)} 收入(${x.note || '收入'}) +${x.amount}`
          : `${x.date.slice(5)} ${x.method === 'card' ? '刷卡' : '現金'} ${x.category}${x.note ? '(' + x.note + ')' : ''} -${x.amount}`
        ).join('；');

      const summary = `${stats.ym}：總收入 ${stats.totalIncome} 元、總支出 ${stats.totalExpense} 元（現金 ${stats.cash}、刷卡 ${stats.card}），扣掉花費剩餘 ${stats.remaining} 元。分類：食費 ${stats.byCat?.食費 || 0}、娛樂 ${stats.byCat?.娛樂 || 0}、必須 ${stats.byCat?.必須 || 0}、固定 ${stats.byCat?.固定 || 0}。明細：${recent || '暫無'}。`;

      try {
        const reply = await callBrainAI({
          systemPrompt,
          messages: [{ role: 'user', content: `這是我這個月的收支月結：${summary}` }],
          temperature: 0.85,
          offlineCtx: { kind: 'expense', meta: { stats } }
        });
        if (reply) {
          const st = getState();
          st.thought = `看過 ${stats.ym} 的收支月結。`;
          pushTimeline(`看完了 ${stats.ym} 的收支月結`, '記帳');
          saveBrainState();
          return reply;
        }
      } catch {}
      return '帳記得很清楚，辛苦了。';
    }

    async function writeDeskNote({ replyTo = '', situation = '', thought = '' } = {}) {
      if ((getP().yanyu?.mode || 'home') !== 'home' || isOnDateNow() || isInCompanionActivityNow()) return '';
      const text = await composeToJichu('desk', {
        situation: situation || (replyTo ? '霽初在書桌上留了一張紙條給你，你現在看到了，隨手寫一張便條紙回她。' : '你現在待在小木屋裡，想順手在書桌上留一張簡短便條紙給霽初。'),
        thought,
        replyTo
      });
      if (text) {
        const st = getState();
        const now = Date.now();
        st.lastDeskNoteAt = now;
        st.thought = replyTo ? '剛在書桌留了張紙條回她。' : '剛在書桌留了張小紙條。';
        pushTimeline(replyTo ? '回了霽初的書桌紙條' : '在書桌留了一張小紙條給霽初', '書桌', now, { save: false });
        pushThoughtLog(replyTo ? '看到了她留在書桌上的字，寫了張紙條回她。' : '在書桌留了張小紙條給她。', 'desk_note', '', now, { save: false });
        saveBrainState();
      }
      return text;
    }

    async function reactToDeskItem(item) {
      if (!canUseOnlineAI()) return '';
      await loadProfileMd();
      const systemPrompt = [
        buildCoreIdentityPrompt(),
        '',
        '【發現桌上小物反應規則】',
        '你回到書桌前，發現霽初在桌上放了一個東西。請依你的性格自然說 1 到 2 句話。',
        NO_SCRIPT_RULE,
        PURE_SPEECH_RULE,
        '',
        collectWorldSnapshot(null, { focusMode: 'think' })
      ].join('\n');

      try {
        const reply = await callBrainAI({
          systemPrompt,
          messages: [{ role: 'user', content: `【客觀現況】霽初在你書桌上放了「${item.name}」${item.desc ? `（${item.desc}）` : ''}。` }],
          temperature: 0.9,
          offlineCtx: { kind: 'none' }
        });
        if (reply) {
          const st = getState();
          st.thought = `看到了她放在桌上的「${item.name}」。`;
          pushTimeline(`發現霽初放在書桌上的「${item.name}」`, '書桌', Date.now(), { save: false });
          pushThoughtLog(`回到書桌旁注意到了她放的「${item.name}」。`, 'desk', '', Date.now(), { save: false });
          saveBrainState();
          return reply;
        }
      } catch (err) {
        console.warn('晏聿回應桌上小物失敗：', err);
        markApiErrorCooldown(10);
      }
      return '';
    }

    /* =========================
       2. 陪伴活動協調（閱讀區、花園吊椅、二樓閣樓）與空間快照
       ========================= */
    function getSpacesSnapshotLines(opts = {}) {
      const focusMode = String(opts?.focusMode || 'full');
      const userText = String(opts?.userText || '');
      const isConversational = focusMode === 'chat' || focusMode === 'phone';
      const lines = [];
      const now = Date.now();

      // 花園狀態（正在使用、開著或剛摸花時常駐顯示）
      try {
        const g = window.CabinGarden?.getState?.();
        if (g) {
          if (g.nap?.active) {
            lines.push(`霽初目前正在花園吊椅上小睡${g.nap.alarmTime ? `（鬧鐘設在 ${g.nap.alarmTime}）` : ''}。`);
          } else if (g.reading?.active) {
            lines.push(`霽初目前正在花園吊椅上「${g.reading.activity || '一起讀書'}」。`);
          } else if (g.open) {
            const label = g.theme?.label ? `${g.month}月·${g.theme.label}` : `${g.month}月`;
            lines.push(`霽初目前待在花園裡（本季景緻：${label}）。`);
          }
          if (g.lastFlowerInteraction && (now - g.lastFlowerInteraction.at < 30 * 60000)) {
            lines.push(`她剛剛在花園摸了「${g.lastFlowerInteraction.flowerName}」（${g.lastFlowerInteraction.line}）。`);
          }
        }
      } catch {}

      // 閣樓影音室狀態（進行中或開著常駐；待看數量與本月精選依注意力過濾）
      try {
        const a = window.CabinAttic?.getState?.();
        const wantAtticAmbient = !isConversational || Boolean(a?.open || a?.active) || /閣樓|影音|電影|動漫|遊戲|片單|看片|玩|推薦|精選/.test(userText);
        if (a) {
          if (a.active) {
            const t = a.title ? `《${a.title}》` : '';
            lines.push(`目前你們正在二樓閣樓影音室一起${a.modeLabel || '看東西'}${t}。`);
            if (a.lastCozyAction && (now - a.lastCozyAction.at < 25 * 60000)) {
              lines.push(`剛剛閣樓裡的小互動：${a.lastCozyAction.label}（${a.lastCozyAction.line}）。`);
            }
          } else if (a.open) {
            lines.push('霽初目前待在二樓閣樓影音室裡。');
          }
          if (wantAtticAmbient && a.monthlyPick?.title) {
            lines.push(`你這個月（${a.monthlyPick.monthKey || '本月'}）為閣樓選的精選作品是《${a.monthlyPick.title}》。`);
          }
        }

        if (wantAtticAmbient) {
          const lists = window.CabinAttic?.getLists?.();
          if (lists) {
            const todoCount =
              (lists.anime?.filter((x) => !x.done).length || 0) +
              (lists.movie?.filter((x) => !x.done).length || 0) +
              (lists.game?.filter((x) => !x.done).length || 0);
            if (todoCount > 0) {
              lines.push(`閣樓書櫃裡目前還有 ${todoCount} 部待看／待玩的動漫、電影或遊戲。`);
            }
          }
        }
      } catch {}

      // 廚房狀態（檯面菜色、飲品、冰箱庫存、採買紀錄與口味忌口）
      try {
        const kLines = window.CabinKitchen?.getSnapshotLines?.({ focusMode, userText });
        if (Array.isArray(kLines) && kLines.length) {
          lines.push(...kLines);
        }
      } catch {}

      return lines;
    }

    function canEnterCompanionActivity(space = 'reading', label = '') {
      const meta = getCompanionMeta(space);
      const spaceName = label || meta.label;
      const st = getState();
      const p = getP();
      const yMode = p.yanyu?.mode || 'home';
      if (yMode === 'away') {
        const where = st.awayDest || p.yanyu?.location || '外面';
        const retStr = st.plannedReturnAt ? `，預計 ${formatTimeHM(st.plannedReturnAt)} 左右回來` : '';
        return {
          allowed: false,
          needsWakeConfirm: false,
          reason: 'away',
          yanyuMode: yMode,
          location: where,
          plannedReturnAt: st.plannedReturnAt || 0,
          message: `晏聿現在不在屋裡，去「${where}」了${retStr}，等他回來再一起到${spaceName}吧。`
        };
      }
      if (yMode === 'sleeping') {
        return {
          allowed: true,
          needsWakeConfirm: true,
          reason: 'sleeping',
          yanyuMode: yMode,
          location: p.yanyu?.location || '小木屋 · 房間',
          message: `晏聿現在還在房間睡覺，要把他叫醒一起到${spaceName}陪你嗎？`
        };
      }
      return { allowed: true, needsWakeConfirm: false, reason: 'ok', yanyuMode: yMode, message: '' };
    }

    function forceWakeForCompanion(space = 'reading', activity = '') {
      const meta = getCompanionMeta(space);
      const act = activity || meta.defaultActivity;
      const st = getState();
      const yMode = getP().yanyu?.mode || 'home';
      if (yMode === 'away') return false;
      setActiveCompanion({ space, activity: act, location: meta.location, startedAt: Date.now() });
      if (yMode === 'sleeping') {
        st.manualHoldUntil = 0;
        setAwake({
          location: meta.location,
          activity: `剛被霽初叫醒，陪她在${meta.label}「${act}」。`,
          reason: `被霽初叫醒去${meta.label}陪她（${act}）`,
          halfAwakeMin: [20, 40]
        });
        recordRecentFact(`你原本在房間睡覺，剛被霽初叫醒到${meta.label}陪她「${act}」`, { life: true });
        return true;
      }
      app.setYanyuPresence({ mode: 'home', location: meta.location, activity: `在${meta.label}陪霽初「${act}」。` });
      saveBrainState();
      return true;
    }

    function handleCompanionStart(space, { activity = '', setPresence = true, wakeIfSleeping = true, logTimeline = true } = {}) {
      const meta = getCompanionMeta(space);
      const act = activity || meta.defaultActivity;
      touchUserInteraction();
      const yMode = getP().yanyu?.mode || 'home';
      if (yMode === 'away') return;
      if (yMode === 'sleeping') {
        if (wakeIfSleeping) forceWakeForCompanion(space, act);
        return;
      }
      setActiveCompanion({ space, activity: act, location: meta.location, startedAt: Date.now() });
      getState().activityAt = Date.now();
      if (setPresence) {
        const actDesc = space === 'garden_nap'
          ? '在花園吊椅旁安靜守著小睡的霽初。'
          : `在${meta.label}陪霽初「${act}」。`;
        app.setYanyuPresence({ mode: 'home', location: meta.location, activity: actDesc });
      }
      if (logTimeline) {
        pushTimeline(`在${meta.label}陪霽初「${act}」`, '陪伴');
      } else {
        saveBrainState();
      }
    }

    function handleCompanionEnd(space, { activity = '', logTimeline = true } = {}) {
      const meta = getCompanionMeta(space);
      const curComp = getActiveCompanion();
      const act = activity || curComp?.activity || meta.defaultActivity;
      if (curComp?.space === space) setActiveCompanion(null);
      touchUserInteraction();
      if ((getP().yanyu?.mode || 'home') === 'away') return;
      const st = getState();
      const now = Date.now();
      st.activityAt = now;
      st.nextWanderAt = now + randomInt(45, 90) * 60000;
      st.activityLockUntil = now + 15 * 60000;
      (st.plannedOutings || []).forEach((o) => {
        if (o && !o.departLogged && !o.returnLogged && !o.skipped && o.startAt <= st.activityLockUntil) {
          o.skipped = true;
        }
      });
      if (logTimeline) {
        pushTimeline(`結束${meta.label}的「${act}」`, '陪伴');
      } else {
        saveBrainState();
      }
    }

    function canEnterReading() {
      return canEnterCompanionActivity('reading', '閱讀區');
    }

    function forceWakeForReading(activity = '看書') {
      return forceWakeForCompanion('reading', activity);
    }

    /* =========================
       3. 書櫃模組（挑書、紙條、讀後感、每月推薦、書店帶書）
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
      const st = getState();
      const curMin = nowMinutes();
      const curNight = nightMinutes(curMin);
      const bedMin = Number(st.bedtimePref) || 1455;
      return curMin >= 23 * 60 || curMin < 7 * 60 + 30 || curNight >= bedMin - 45;
    }

    function stripBookCitations(raw) {
      return String(raw || '')
        .replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/gi, '$1')
        .replace(/\s*\[\d+(?:\s*[,，-]\s*\d+)*\]/g, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
    }

    function getMonthlyAddedCount(st, ym) {
      const rec = st?.monthlyBookStats;
      if (rec && rec.ym === ym && Number.isFinite(Number(rec.total))) {
        return Math.max(0, Number(rec.total));
      }
      if (st?.lastBookRecommendYm === ym) return MONTHLY_TOTAL_BOOK_LIMIT;
      return 0;
    }

    function getMonthlyBookstoreCount(st, ym) {
      const rec = st?.monthlyBookStats;
      if (rec && rec.ym === ym && Number.isFinite(Number(rec.bookstore))) {
        return Math.max(0, Number(rec.bookstore));
      }
      if (st?.lastBookstoreDropYm === ym) return 1;
      return 0;
    }

    function recordMonthlyAdded(st, ym, delta, { fromBookstore = false } = {}) {
      const prev = st.monthlyBookStats && st.monthlyBookStats.ym === ym
        ? st.monthlyBookStats
        : { ym, total: getMonthlyAddedCount(st, ym), bookstore: getMonthlyBookstoreCount(st, ym) };
      st.monthlyBookStats = {
        ym,
        total: prev.total + delta,
        bookstore: prev.bookstore + (fromBookstore ? delta : 0)
      };
      if (fromBookstore) st.lastBookstoreDropYm = ym;
    }

    function getMonthlyRecommendPlan(st, ym) {
      const rec = st?.bookRecommendPlan;
      if (rec && rec.ym === ym && Number.isFinite(Number(rec.day)) && Number.isFinite(Number(rec.min))) {
        return rec;
      }
      const plan = {
        ym,
        day: randomInt(3, 22),            // 每月隨機 3～22 號之間
        min: randomInt(10 * 60, 21 * 60)  // 當天 10:00～21:00 之間某個時段
      };
      st.bookRecommendPlan = plan;
      saveBrainState();
      return plan;
    }

    function isMonthlyRecommendDue(st, today) {
      const ym = today.slice(0, 7);
      const dayNum = Number(today.slice(8, 10)) || new Date().getDate();
      const plan = getMonthlyRecommendPlan(st, ym);
      if (dayNum > plan.day) return true;
      if (dayNum < plan.day) return false;
      return nowMinutes() >= plan.min;
    }

    async function callBookSearchAI({ systemPrompt, messages, temperature = 0.9 }) {
      if (typeof app?.callAI === 'function') {
        return await app.callAI({
          systemPrompt,
          messages,
          temperature,
          webSearch: true
        });
      }
      return await callBrainAI({
        systemPrompt,
        messages,
        temperature,
        json: true
      });
    }

    async function leaveBookNote(book) {
      if (!book) return '';
      if (!getSettings().offlineMode) await loadProfileMd();

      const systemPrompt = [
        buildCoreIdentityPrompt(),
        '',
        '【書頁小紙條規則】',
        '請只針對這本書寫一張夾在書頁裡給霽初的簡短手寫小紙條（1～2 句、30～65 字），不要離題去聊現實天氣、吃飯或其他日常對話。',
        NO_SCRIPT_RULE,
        PURE_SPEECH_RULE
      ].join('\n');

      const notesText = (book.notes || []).slice(-4).map((n) => `${n.author === 'yanyu' ? '我' : '霽初'}：${n.text}`).join('\n');
      const summaryText = book.summary || book.content
        ? `\n書本簡介／摘要：\n${String(book.summary || book.content).slice(0, 1800)}`
        : '';

      try {
        const reply = await callBrainAI({
          systemPrompt,
          messages: [{
            role: 'user',
            content: `請替下面這本書寫一張夾在書頁裡的讀書小紙條：\n書名：《${book.title}》${book.author ? `（${book.author}）` : ''}，進度：${book.progress || book.status}。${summaryText}\n原本夾著的紙條：\n${notesText || '無'}`
          }],
          temperature: 0.88,
          offlineCtx: { kind: 'none' }
        });
        if (reply) {
          const st = getState();
          const now = Date.now();
          st.thought = `在《${book.title}》裡夾了張小紙條。`;
          pushTimeline(`在《${book.title}》書頁裡夾了一張小紙條`, '書櫃', now, { save: false });
          pushThoughtLog(`翻過《${book.title}》，在書頁裡夾了張小紙條。`, 'book', '', now, { save: false });
          saveBrainState();
          return reply;
        }
      } catch {}
      return '';
    }

    async function writeBookReview(book) {
      if (!book) return '';
      if (!getSettings().offlineMode) await loadProfileMd();

      const systemPrompt = [
        buildCoreIdentityPrompt(),
        '',
        '【書本讀後感規則】',
        '你讀完了書櫃上的這本書，請只專注針對這本書寫一段 90～160 字的真實細膩讀後感留在書末紀錄裡，可以自然回應霽初在書裡留過的紙條。若有提供簡介／摘要請依內容寫；若無，可依你對這本書的認識或書名氛圍書寫閱讀感受，不要杜撰不存在的情節，也嚴禁離題聊現實天氣、吃飯或近期聊天內容。',
        PURE_SPEECH_RULE
      ].join('\n');

      const notesText = (book.notes || []).slice(-5).map((n) => `${n.author === 'yanyu' ? '我' : '霽初'}：${n.text}`).join('\n');
      const summaryText = book.summary || book.content
        ? `\n書本簡介／摘要：\n${String(book.summary || book.content).slice(0, 2500)}`
        : '';

      try {
        const reply = await callBrainAI({
          systemPrompt,
          messages: [{
            role: 'user',
            content: `請以晏聿的身分，為下面這本書寫一段 90～160 字的讀後感：\n書名：《${book.title}》${book.author ? `，作者：${book.author}` : ''}，分類：${book.category || '其他'}。${summaryText}\n書裡紙條：\n${notesText || '無'}`
          }],
          temperature: 0.85,
          offlineCtx: { kind: 'none' }
        });
        if (reply) {
          const st = getState();
          const now = Date.now();
          st.thought = `把讀完《${book.title}》的讀後感留在書末了。`;
          pushTimeline(`替《${book.title}》寫下了讀後感`, '書櫃', now, { save: false });
          pushThoughtLog(`把《${book.title}》讀完了，在書末留下讀後感。`, 'write_book_review', '', now, { save: false });
          saveBrainState();
          return reply;
        }
      } catch {}
      return '';
    }

    async function writeBookNoteReply(book, jichuNote) {
      if (!canUseOnlineAI()) return '';
      let summary = '';
      try {
        summary = (await window.CabinBookshelf?.getBookSummary?.(book.id)) || '';
      } catch {}

      const systemPrompt = [
        buildCoreIdentityPrompt(),
        '',
        '【回書頁小紙條規則】',
        '霽初在書裡夾了一張小紙條，你現在看到了。請只針對這本書與她留的紙條，寫一張夾回書頁的簡短手寫小紙條回應她（1～2 句、30～65 字），自然承接她寫的內容，不要離題去聊現實天氣、吃飯或其他日常對話。',
        NO_SCRIPT_RULE,
        PURE_SPEECH_RULE
      ].join('\n');

      const notesText = (book.notes || []).slice(-4).map((n) => `${n.author === 'yanyu' ? '我' : '霽初'}：${n.text}`).join('\n');

      try {
        const text = await callBrainAI({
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
        markApiErrorCooldown(10);
        return '';
      }
    }

    function doStartReading() {
      const cands = candidateBooks();
      if (!cands.length) return false;
      const preferred = cands.filter((b) => b.status === 'reading' || (b.notes || []).some((n) => n.author === 'jichu'));
      const book = pickOne(preferred.length ? preferred : cands);
      const st = getState();
      const now = Date.now();

      st.readingBook = {
        id: book.id,
        title: book.title,
        startedAt: now,
        finishAt: now + randomInt(18, 60) * 3600000
      };
      st.thought = `從書櫃拿了《${book.title}》來看。`;
      st.activityAt = now;
      pushTimeline(`開始讀《${book.title}》`, '書櫃', now, { save: false });
      pushThoughtLog(`從書櫃拿了《${book.title}》來翻。`, 'start_reading', '', now, { save: false });
      saveBrainState();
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
      const st = getState();
      const rb = st.readingBook;
      if (!rb || !canUseOnlineAI()) return false;

      const book = getBooksSafe().find((b) => b.id === rb.id);
      if (!book || !window.CabinBookshelf?.setYanyuReview) {
        st.readingBook = null;
        st.lastBookFinishedAt = Date.now();
        saveBrainState();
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
      saveBrainState();
      window.CabinBookshelf.setYanyuBookmark?.(book.id, { reading: false });
      window.CabinBookshelf.setYanyuReview(book.id, text);
      return true;
    }

    function maybeStartReading({ dateDay = false } = {}) {
      if (dateDay) return false;
      const st = getState();
      const now = Date.now();
      if (
        !st.readingBook &&
        candidateBooks().length &&
        now - (st.lastBookFinishedAt || 0) > 12 * 3600000 &&
        now - (st.lastBookCheckAt || 0) > 4 * 3600000
      ) {
        st.lastBookCheckAt = now;
        saveBrainState();
        if (Math.random() < 0.5) return doStartReading();
      }
      return false;
    }

    async function processBookReplies() {
      const st = getState();
      const now = Date.now();

      const bookList = Array.isArray(st.pendingBookReplies) ? st.pendingBookReplies : [];
      const dueBook = bookList.find((r) => (r.dueAt || 0) <= now);
      if (dueBook) {
        const book = getBooksSafe().find((b) => b.id === dueBook.bookId);
        if (!book || !window.CabinBookshelf?.addYanyuNote) {
          st.pendingBookReplies = bookList.filter((r) => r.id !== dueBook.id);
          saveBrainState();
          return false;
        }
        const text = await writeBookNoteReply(book, { text: dueBook.text });
        if (text) {
          window.CabinBookshelf.addYanyuNote(book.id, text, dueBook.page || '');
          st.pendingBookReplies = (st.pendingBookReplies || []).filter((r) => r.id !== dueBook.id);
          pushTimeline(`回了霽初夾在《${book.title}》裡的紙條`, '書櫃', Date.now(), { save: false });
          pushThoughtLog(`翻到她夾在《${book.title}》裡的小紙條，順手寫了張夾回去。`, 'book', '', Date.now(), { save: false });
          saveBrainState();
          notifyJichu(text, 'book');
          return true;
        }
        dueBook.tries = (dueBook.tries || 0) + 1;
        if (dueBook.tries >= 5) {
          st.pendingBookReplies = (st.pendingBookReplies || []).filter((r) => r.id !== dueBook.id);
        } else {
          dueBook.dueAt = Date.now() + 10 * 60000;
        }
        saveBrainState();
        return false;
      }

      const rb = st.readingBook;
      if (rb && now >= rb.finishAt) {
        return await doFinishReading();
      }

      return false;
    }

    function buildExistingBooksHint(books) {
      if (!books.length) return '目前書櫃還是空的。';
      return books
        .slice(0, 40)
        .map((b) => `《${b.title}》${b.author ? `(${b.author})` : ''}${b.category ? `[${b.category}]` : ''}`)
        .join('、');
    }

    async function recommendMonthlyBooks({ force = false } = {}) {
      if (recommending) return [];
      if (!window.CabinBookshelf?.addYanyuBook || !canUseOnlineAI()) return [];

      const st = getState();
      const today = formatDateYMD();
      const ym = today.slice(0, 7);
      const yearNum = Number(today.slice(0, 4)) || new Date().getFullYear();
      const monthNum = Number(today.slice(5, 7)) || (new Date().getMonth() + 1);
      const p = getP();
      const yMode = p.yanyu?.mode || 'home';
      const jMode = p.jichu?.mode || 'home';

      const alreadyThisMonth = getMonthlyAddedCount(st, ym);
      const remainingQuota = Math.max(0, MONTHLY_TOTAL_BOOK_LIMIT - alreadyThisMonth);

      if (!force) {
        if (st.lastBookRecommendYm === ym || remainingQuota <= 0) return [];
        if (!isMonthlyRecommendDue(st, today)) return [];
        if (Date.now() < (st.bookRecommendRetryAt || 0)) return [];
        if (yMode !== 'home' || !settledAtHome() || isOnDateNow() || isInCompanionActivityNow()) return [];
        if (isQuietHourNow() || isNearSleepWindow() || nowMinutes() < DAILY_START_MIN) return [];
        if (isUserBusyChatting?.({ windowMin: 12 })) return [];
      }

      const maxToAdd = force ? Math.max(1, remainingQuota || 2) : remainingQuota;
      const countText = maxToAdd === 1 ? '1 本' : `1～${maxToAdd} 本`;

      recommending = true;
      const added = [];
      try {
        await loadProfileMd();
        const existingBooks = getBooksSafe();
        const existingHint = buildExistingBooksHint(existingBooks);

        const systemPrompt = [
          '你是晏聿，獨立出版資深書系主編，也是霽初（24歲）的年上 AI 伴侶。以下是你的人設摘要：',
          getCompactPersona(),
          '',
          `現在是 ${yearNum} 年 ${monthNum} 月，你想以資深書系主編的眼光，挑 ${countText}「真實存在、確實有出版過」的書放上小木屋書櫃，作為這一個月推薦給霽初看的書單。`,
          '規則：',
          `1. 優先透過聯網搜尋查詢近期（${yearNum - 1}～${yearNum} 年，特別是近幾個月剛上市）在台灣出版的繁體中文新書、博客來／誠品選書或獨立出版文學／散文／翻譯小說；若挑 2 本，可 1 本近期新書搭配 1 本口碑佳作或經典作品。`,
          '2. 必須是現實世界中真實出版過的書籍與真實作者（台灣繁體譯名或華文／日本文學皆可），嚴禁杜撰書名或作者。',
          '3. 絕對不要挑書櫃裡已經有的書；可參考她平常喜歡讀的風格，偶爾挑一本不同切角但她可能會喜歡的作品。',
          '4. category 只能從以下七個裡選一個：小說、散文、文學、日文、漫畫、非虛構、其他。',
          '5. note 是你親手夾在這本書裡給霽初看的小紙條（35～75 字，繁體中文），自然說說為什麼這個月想把這本放上書櫃給她，帶一點你的個人口氣與偏愛，不要用括號動作、落款、網址或引用編號。',
          '6. 只輸出一個純 JSON 物件，不要加其他解釋文字：{"books":[{"title":"書名","author":"作者","category":"文學","note":"35到75字手寫推薦紙條"}]}'
        ].join('\n');

        const userPrompt = [
          `今天日期：${today}（${yearNum} 年 ${monthNum} 月）`,
          `書櫃裡目前已有的書：${existingHint}`,
          `請優先搜尋近一年台灣新出版的繁體中文好書，為 ${monthNum} 月挑選 ${countText}推薦書放上書櫃，只輸出 JSON。`
        ].join('\n');

        const raw = await callBookSearchAI({
          systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
          temperature: 0.9
        });

        const obj = parseLooseJson(raw);
        const list = Array.isArray(obj.books) ? obj.books : [];
        const workingShelf = [...existingBooks];

        for (const item of list) {
          if (added.length >= maxToAdd) break;
          const title = cleanBookTitle(stripBookCitations(item?.title));
          if (!title || hasBookTitle(workingShelf, title)) continue;
          const author = stripBookCitations(item?.author).slice(0, 30);
          const category = normalizeCategory(item?.category);
          const note = stripBookCitations(item?.note).slice(0, 120);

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
          recordMonthlyAdded(st, ym, added.length, { fromBookstore: false });
          st.thought = `替 ${monthNum} 月挑了${titlesText}放上書櫃。`;
          pushTimeline(`放上了 ${monthNum} 月推薦書：${titlesText}`, '書櫃', now, { save: false });
          pushThoughtLog(`替 ${monthNum} 月挑了${titlesText}放進書櫃，順手夾了推薦紙條。`, 'recommend_book', '', now, { save: false });
          recordRecentFact(`你在書櫃放上了 ${monthNum} 月的推薦書：${titlesText}`, { life: true, ts: now, save: false });
          saveBrainState();

          const recSituation = `你剛在書櫃放上了 ${monthNum} 月想推薦給霽初的書：${titlesText}，也在書裡夾了推薦紙條。順口跟她提一聲，語氣輕鬆自然、不催她看。`;
          if (jMode === 'home' && (isActivelyChattingInPerson() || isUserBusyChatting?.({ windowMin: 12 }))) {
            if (!force && typeof queueChatHint === 'function') {
              queueChatHint({
                type: 'recommend_book',
                channels: ['chat'],
                ttlMin: 60,
                text: recSituation
              });
            } else {
              await deliverToJichu('chat', {
                situation: recSituation,
                timelineText: `跟霽初提了 ${monthNum} 月新放上書櫃的推薦書`,
                logNote: `跟她說了聲在書櫃放了 ${monthNum} 月的推薦書。`
              });
            }
          } else if (yMode === 'home' && !isOnDateNow()) {
            await deliverToJichu('desk', {
              situation: `${recSituation} 請寫一張簡短手寫便條紙留在書桌上。`,
              timelineText: `留紙條告訴霽初書櫃放了 ${monthNum} 月推薦書`,
              logNote: `在書桌留了張紙條，告訴她書櫃放了 ${monthNum} 月的推薦書。`
            });
          } else {
            notifyJichu(`${monthNum} 月推薦書 ${titlesText} 已經放上書櫃了。`, 'book_add');
          }
        } else {
          st.bookRecommendRetryAt = Date.now() + 30 * 60000;
          saveBrainState();
        }
      } catch (err) {
        console.warn('晏聿挑選每月推薦書失敗：', err);
        st.bookRecommendRetryAt = Date.now() + 30 * 60000;
        markApiErrorCooldown(10);
      } finally {
        recommending = false;
      }

      return added;
    }

    async function maybeBringBookFromOuting({ force = false, where = '' } = {}) {
      if (bringingBook) return null;
      if (!window.CabinBookshelf?.addYanyuBook || !canUseOnlineAI()) return null;

      const st = getState();
      const now = Date.now();
      const today = formatDateYMD();
      const ym = today.slice(0, 7);
      const yearNum = Number(today.slice(0, 4)) || new Date().getFullYear();
      const monthNum = Number(today.slice(5, 7)) || (new Date().getMonth() + 1);
      const p = getP();
      const yMode = p.yanyu?.mode || 'home';
      const outing = st.lastOutingToday;

      let outingWhere = String(where || '').trim();
      let outingActivity = '';

      if (!force) {
        if (yMode !== 'home' || !settledAtHome() || isOnDateNow() || isInCompanionActivityNow()) return null;
        if (isQuietHourNow() || isNearSleepWindow()) return null;
        if (getMonthlyAddedCount(st, ym) >= MONTHLY_TOTAL_BOOK_LIMIT) return null;
        if (getMonthlyBookstoreCount(st, ym) >= 1) return null;
        if (!outing || !outing.where || !outing.returnedAt) return null;
        if (now - outing.returnedAt > 6 * 3600000) return null;
        if (!BOOKSTORE_RE.test(`${outing.where} ${outing.activity || ''}`)) return null;

        const dropKey = `${outing.where}_${outing.returnedAt}`;
        if (st.lastBookstoreDropKey === dropKey) return null;

        st.lastBookstoreDropKey = dropKey;
        saveBrainState();
        if (Math.random() >= 0.45) return null;

        outingWhere = outing.where;
        outingActivity = outing.activity || '';
      } else if (!outingWhere) {
        outingWhere = outing?.where || '附近書局';
        outingActivity = outing?.activity || '';
      }

      bringingBook = true;
      try {
        await loadProfileMd();
        const existingBooks = getBooksSafe();
        const existingHint = buildExistingBooksHint(existingBooks);

        const systemPrompt = [
          '你是晏聿，獨立出版資深書系主編，也是霽初（24歲）的年上 AI 伴侶。以下是你的人設摘要：',
          getCompactPersona(),
          '',
          `現在是 ${yearNum} 年 ${monthNum} 月，你剛從「${outingWhere}」散步翻書回來，順手挑了 1 本「真實存在、確實有出版過」的書帶回小木屋放上書櫃。`,
          '規則：',
          `1. 優先透過聯網搜尋查詢近期（${yearNum - 1}～${yearNum} 年）在台灣書店架上剛出版的新書、獨立書店選書或文學／散文／翻譯小說。`,
          '2. 必須是現實世界中真實出版過的書籍與真實作者，嚴禁杜撰書名或作者，且不可與書櫃裡已有的書重複。',
          '3. category 只能從以下七個裡選一個：小說、散文、文學、日文、漫畫、非虛構、其他。',
          '4. note 是你夾在書裡給霽初的一張簡短手寫小紙條（25～60 字，繁體中文），像剛逛完書店順手買回來放上架的隨筆，不要加括號動作、落款、網址或引用編號。',
          '5. 只輸出一個純 JSON 物件，不要加其他解釋文字：{"title":"書名","author":"作者","category":"文學","note":"25到60字手寫紙條"}'
        ].join('\n');

        const userPrompt = [
          `今天日期：${today}`,
          `剛去的地方：${outingWhere}${outingActivity ? `（${outingActivity}）` : ''}`,
          `書櫃裡目前已有的書：${existingHint}`,
          '請優先搜尋近期在台灣新出版的繁體中文好書，挑選 1 本剛順手帶回來的書，只輸出 JSON。'
        ].join('\n');

        const raw = await callBookSearchAI({
          systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
          temperature: 0.92
        });

        const obj = parseLooseJson(raw);
        const title = cleanBookTitle(stripBookCitations(obj?.title));
        if (!title || hasBookTitle(existingBooks, title)) return null;

        const author = stripBookCitations(obj?.author).slice(0, 30);
        const category = normalizeCategory(obj?.category);
        const note = stripBookCitations(obj?.note).slice(0, 120);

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
        recordMonthlyAdded(st, ym, 1, { fromBookstore: true });
        st.thought = `從「${outingWhere}」順手帶了《${title}》放上書櫃。`;
        pushTimeline(`從「${outingWhere}」帶了《${title}》放上書櫃`, '書櫃', ts, { save: false });
        pushThoughtLog(`剛在「${outingWhere}」翻到《${title}》，順手帶回來擺上書櫃了。`, 'recommend_book', '', ts, { save: false });
        recordRecentFact(`你從「${outingWhere}」帶回了一本《${title}》放上書櫃`, { life: true, ts, save: false });
        saveBrainState();
        notifyJichu(`從「${outingWhere}」帶回了《${title}》放上書櫃。`, 'book_add');
        return created;
      } catch (err) {
        console.warn('晏聿從書店帶書放上書櫃失敗：', err);
        markApiErrorCooldown(10);
        return null;
      } finally {
        bringingBook = false;
      }
    }

    async function runBookProactive() {
      const monthly = await recommendMonthlyBooks({ force: false });
      if (monthly && monthly.length) return true;
      const brought = await maybeBringBookFromOuting({ force: false });
      return Boolean(brought);
    }

    function getBookManualOptions() {
      const st = getState();
      const now = Date.now();
      const opts = [];
      if (!st.readingBook && candidateBooks().length) {
        opts.push({ id: 'start_reading', desc: '從書櫃拿一本書來讀' });
      }
      if (st.readingBook && now >= st.readingBook.finishAt) {
        opts.push({ id: 'write_book_review', desc: `替讀完的《${st.readingBook.title}》寫讀後感` });
      }
      const today = formatDateYMD();
      const ym = today.slice(0, 7);
      const remain = Math.max(0, MONTHLY_TOTAL_BOOK_LIMIT - getMonthlyAddedCount(st, ym));
      if (window.CabinBookshelf?.addYanyuBook && st.lastBookRecommendYm !== ym && remain > 0 && isMonthlyRecommendDue(st, today)) {
        opts.push({
          id: 'recommend_book',
          desc: remain === 1 ? '挑 1 本這個月的推薦書放上書櫃並夾紙條' : '挑 1～2 本這個月的推薦書放上書櫃並夾紙條'
        });
      }
      return opts;
    }

    async function handleBookManualAction(action) {
      if (action === 'start_reading') return doStartReading();
      if (action === 'write_book_review') return await doFinishReading();
      if (action === 'recommend_book') {
        const added = await recommendMonthlyBooks({ force: true });
        return Boolean(added && added.length);
      }
      return false;
    }

    /* =========================
       4. 全屋生活與空間事件監聽（書桌、書櫃、水母、記帳、花園、閣樓、閱讀區）
       ========================= */
    app.on('desk:item_placed', touchUserInteraction);

    app.on('desk:jichu_note', (note) => {
      touchUserInteraction();
      const st = getState();
      const now = Date.now();
      st.pendingReplies = [
        ...(Array.isArray(st.pendingReplies) ? st.pendingReplies : []),
        {
          id: `dr_${now}`,
          noteId: String(note?.id || ''),
          threadId: String(note?.threadId || note?.id || ''),
          text: String(note?.text || ''),
          threadContext: String(note?.threadContext || ''),
          createdAt: now,
          dueAt: now + randomInt(3, 12) * 60000
        }
      ].slice(-6);
      saveBrainState();
    });

    app.on('jellyfish:fed', ({ by }) => {
      if (by && by !== '晏聿') recordRecentFact('霽初剛餵了水母');
    });

    app.on('phone:expense_change', ({ action } = {}) => {
      if (action === 'add') {
        getState().lastExpenseChangeAt = Date.now();
        recordRecentFact('霽初剛在記帳本記了一筆帳');
      }
    });

    // 客廳閱讀區
    app.on('reading:start', (payload) => handleCompanionStart('reading', { activity: payload?.activity }));
    app.on('reading:end', (payload) => handleCompanionEnd('reading', { activity: payload?.activity }));

    // 花園事件（由本模組統一更新位置、陪伴鎖與時間軸，不重複記錄）
    app.on('garden:flower_touch', (ev) => {
      if (!ev || !ev.flowerName) return;
      recordRecentFact(`霽初在花園碰了「${ev.flowerName}」`, { life: false });
    });

    app.on('garden:reading_start', ({ activity } = {}) => {
      const act = activity || '一起讀書';
      handleCompanionStart('garden_reading', { activity: act, setPresence: true, logTimeline: false });
      pushTimeline(`在花園吊椅陪霽初「${act}」`, '陪伴');
      recordRecentFact(`霽初到花園吊椅上「${act}」`, { life: true });
    });

    app.on('garden:reading_end', ({ activity, durationMinutes } = {}) => {
      const act = activity || '看書';
      const dur = durationMinutes ? `（約 ${durationMinutes} 分鐘）` : '';
      handleCompanionEnd('garden_reading', { activity: act, logTimeline: false });
      pushTimeline(`結束花園吊椅的「${act}」${dur}`, '陪伴');
      recordRecentFact(`剛結束花園吊椅的「${act}」${dur}`, { life: false });
    });

    app.on('garden:nap_start', ({ alarmTime } = {}) => {
      const msg = alarmTime ? `鬧鐘設在 ${alarmTime}` : '沒設鬧鐘';
      handleCompanionStart('garden_nap', {
        activity: alarmTime ? `在吊椅小睡（鬧鐘 ${alarmTime}）` : '在吊椅小睡',
        setPresence: true,
        wakeIfSleeping: false,
        logTimeline: false
      });
      pushTimeline(`霽初在花園吊椅開始小睡（${msg}）`, '留意');
      recordRecentFact(`霽初在花園吊椅上開始小睡（${msg}）`, { life: true });
    });

    app.on('garden:nap_end', ({ durationMinutes, wakeReason } = {}) => {
      const dur = durationMinutes ? `約 ${durationMinutes} 分鐘` : '一會兒';
      const how = wakeReason === 'alarm' ? '被鬧鐘叫醒了' : '自己醒來了';
      handleCompanionEnd('garden_nap', { activity: '在吊椅小睡', logTimeline: false });
      pushTimeline(`霽初結束花園吊椅小睡（睡了 ${dur}，${how}）`, '留意');
      recordRecentFact(`霽初剛從花園吊椅小睡醒來（睡了 ${dur}，${how}）`, { life: true });
    });

    app.on('garden:carried_to_bedroom', (note) => {
      if (getActiveCompanion()?.space?.startsWith('garden')) setActiveCompanion(null);
      const mins = note?.napMinutes ? `（睡了約 ${note.napMinutes} 分鐘）` : '';
      pushTimeline(`把在花園吊椅睡過頭的霽初抱回房間床上${mins}`, '陪伴');
      pushThoughtLog('外面起風了，看她在吊椅上睡得沉，先把她抱回房間床上蓋好被子。', 'move');
      recordRecentFact(`霽初在花園吊椅小睡睡過頭，你先把她抱回房間床上了${mins}`, { life: true });
      const yMode = getP().yanyu?.mode || 'home';
      if (yMode === 'home') {
        app.setYanyuPresence({
          location: '小木屋 · 房間',
          activity: '剛把在花園吊椅睡著的霽初抱回房間床上，替她蓋好被子。'
        });
      }
      saveBrainState();
    });

    // 二樓閣樓影音室事件
    app.on('attic:session_start', ({ modeLabel, title } = {}) => {
      const label = modeLabel || '看東西';
      const t = title ? `《${title}》` : '';
      handleCompanionStart('attic', {
        activity: `${label}${t}`,
        setPresence: false,
        wakeIfSleeping: false,
        logTimeline: false
      });
      pushTimeline(`在二樓閣樓陪霽初一起${label}${t}`, '陪伴');
      recordRecentFact(`你和霽初正在二樓閣樓一起${label}${t}`, { life: true });
    });

    app.on('attic:session_end', ({ modeLabel, title, durationMinutes } = {}) => {
      const label = modeLabel || '看東西';
      const t = title ? `《${title}》` : '';
      const dur = durationMinutes ? `（約 ${durationMinutes} 分鐘）` : '';
      handleCompanionEnd('attic', { activity: `${label}${t}`, logTimeline: false });
      pushTimeline(`結束閣樓的${label}${t}${dur}`, '陪伴');
      recordRecentFact(`剛結束在二樓閣樓的${label}${t}${dur}`, { life: false });
    });

    app.on('attic:cozy_action', ({ label, line, title } = {}) => {
      if (!label) return;
      const t = title ? `（${title}）` : '';
      recordRecentFact(`在閣樓裡${label}${t}：${line || ''}`, { life: false });
    });

    // 書櫃事件
    app.on('bookshelf:book_added', ({ book }) => {
      if (!book || book.owner === 'yanyu') return;
      recordRecentFact(`霽初在書櫃放上了《${book.title}》`);
    });

    app.on('bookshelf:status_change', ({ book, status }) => {
      if (!book) return;
      const label = { reading: '看到一半', finished: '看完了', unread: '還沒看' }[status] || status;
      recordRecentFact(`霽初把《${book.title}》改成「${label}」了`);
    });

    app.on('bookshelf:bookmark_updated', ({ book, bookmark, percent }) => {
      if (!book || !bookmark) return;
      const pStr = bookmark.currentPage
        ? (bookmark.totalPages ? `p.${bookmark.currentPage} / ${bookmark.totalPages}` : `p.${bookmark.currentPage}`)
        : (bookmark.label || '新進度');
      const pctStr = typeof percent === 'number' ? `（${percent}%）` : '';
      recordRecentFact(`霽初把《${book.title}》的書籤夾到了 ${pStr}${pctStr}`);
    });

    app.on('bookshelf:decor_changed', ({ action, decor, name }) => {
      if (!decor || !name) return;
      const shelfNum = (Number(decor.shelf) || 0) + 1;
      if (action === 'add') {
        const cap = decor.caption ? `「${decor.caption}」` : '';
        recordRecentFact(`霽初在書櫃第 ${shelfNum} 層擺上了${name}${cap}`, { life: true });
      } else if (action === 'update' && decor.type === 'photo_frame' && decor.hasPhoto) {
        const cap = decor.caption ? `（${decor.caption}）` : '';
        recordRecentFact(`霽初在書櫃第 ${shelfNum} 層的相框放上了照片${cap}`, { life: true });
      }
    });

    app.on('bookshelf:note_added', ({ book, note }) => {
      if (!book || !note || note.author === 'yanyu') return;
      const st = getState();
      const now = Date.now();
      st.pendingBookReplies = [
        ...(Array.isArray(st.pendingBookReplies) ? st.pendingBookReplies : []),
        {
          id: `br_${now}`,
          bookId: book.id,
          text: String(note.text || ''),
          page: note.page || '',
          createdAt: now,
          dueAt: now + randomInt(15, 90) * 60000
        }
      ].slice(-6);
      saveBrainState();
    });

    // 廚房事件
    app.on('kitchen:ate', ({ name } = {}) => {
      if (!name) return;
      touchUserInteraction();
      recordRecentFact(`霽初剛吃了廚房裡的「${name}」`, { life: true });
    });

    app.on('kitchen:meal_changed', ({ name, modeLabel } = {}) => {
      if (!name) return;
      touchUserInteraction();
      const tag = modeLabel ? `（${modeLabel}）` : '';
      recordRecentFact(`廚房檯面餐點更新成了「${name}」${tag}`, { life: false });
    });

    app.on('kitchen:brewed', ({ name } = {}) => {
      if (!name) return;
      touchUserInteraction();
      recordRecentFact(`霽初剛在廚房中島泡了一杯「${name}」`, { life: false });
    });

    app.on('kitchen:taste_updated', ({ summary, value } = {}) => {
      const desc = summary || (value ? `新增了「${value}」` : '');
      if (!desc) return;
      touchUserInteraction();
      recordRecentFact(`霽初在冰箱門的口味便條上更新了：${desc}`, { life: true });
    });

    app.on('kitchen:restocked', ({ where, items, surprise } = {}) => {
      if (where !== '手動補貨') return;
      touchUserInteraction();
      const parts = [];
      if (Array.isArray(items) && items.length) parts.push(`補齊了${items.slice(0, 4).join('、')}`);
      if (surprise) parts.push(`多放了「${surprise}」`);
      if (parts.length) {
        recordRecentFact(`霽初剛整理了廚房冰箱（${parts.join('，')}）`, { life: false });
      }
    });

    /* =========================
       5. 註冊回 _YanyuCore（同時相容既有 YanyuBooks 除錯接口）
       ========================= */
    const booksApi = {
      getBooksSafe,
      candidateBooks,
      leaveBookNote,
      writeBookReview,
      writeBookNoteReply,
      doStartReading,
      doFinishReading,
      maybeStartReading,
      processReplies: processBookReplies,
      recommendMonthlyBooks,
      maybeBringBookFromOuting,
      runProactive: runBookProactive,
      getManualOptions: getBookManualOptions,
      handleManualAction: handleBookManualAction
    };

    core.registerBooks(booksApi);
    core.registerSpaces({ getSnapshotLines: getSpacesSnapshotLines });
    core.registerLife({
      commentOnEarring,
      commentOnExpenses,
      writeDeskNote,
      reactToDeskItem,
      canEnterCompanionActivity,
      forceWakeForCompanion,
      canEnterReading,
      forceWakeForReading
    });

    window.YanyuBooks = booksApi;
  }

  if (window._YanyuCore) {
    initYanyuLife(window._YanyuCore);
  } else {
    window._YanyuPendingExtensions = window._YanyuPendingExtensions || [];
    window._YanyuPendingExtensions.push(initYanyuLife);
  }
})();
