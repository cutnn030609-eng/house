(() => {
  'use strict';

  let initialized = false;

  function initYanyuMind(core) {
    if (initialized || !core || !core.app) return;
    initialized = true;

    const {
      app,
      CONFIG,
      HAIRSTYLES,
      OUTING_POOL,
      DAILY_START_MIN,
      PURE_SPEECH_RULE,
      NO_SCRIPT_RULE,
      getState,
      getSettings,
      applyRollovers,
      saveBrainState,
      touchUserInteraction,
      touchPresenceSignal,
      pushTimeline,
      pushThoughtLog,
      recordRecentFact,
      logLife,
      addOpenLoop,
      resolveOpenLoop,
      getOpenLoopLines,
      queueChatHint,
      getLifeLogLines,
      getActiveCompanion,
      setActiveCompanion,
      loadProfileMd,
      loadPersonaDocs,
      getStyleForChannel,
      getCompactPersona,
      injectPostHistoryNote,
      buildCoreIdentityPrompt,
      collectWorldSnapshot,
      buildUnifiedTimelineLines,
      isDeepSeekModel,
      stripPureSpeechNarration,
      callBrainAI,
      parseLooseJson,
      hasApiKey,
      canUseOnlineAI,
      markApiErrorCooldown,
      getP,
      getRealWeather,
      resolvePlaceLocation,
      getAnniversaryNotice,
      isOnDateNow,
      isInCompanionActivityNow,
      isGardenNappingNow,
      isActivelyChattingInPerson,
      isUserTypingNow,
      isReplyingNow,
      isUserBusyChatting,
      settledAtHome,
      clearPendingDeskMoments,
      hasTriggeredToday,
      markTriggeredToday,
      currentSlot,
      pickSlotSpot,
      getTodayScheduleEvents,
      invalidateCalendarCatCache,
      getCalendarCategoryMap,
      isDateCalendarEvent,
      hasDateEventToday,
      getEffectiveWakeInfo,
      hasScheduledEventAroundNow,
      isQuietHourNow,
      formatDateYMD,
      formatTimeHM,
      clamp,
      randomInt,
      pickOne,
      nowMinutes,
      nightMinutes,
      parseHMToMinutes,
      todayAt,
      todayAtMinutes,
      fmtAgo
    } = core;

    let thinking = false;
    let tickRunning = false;
    let busyReplies = false;
    let generatingDailyPlan = false;
    let generatingHairstyle = false;

    /* =========================
       1. 狀態轉換（睡、醒、出門、回家、水母）
       ========================= */
    function setSleeping({ activity = '在房間裡休息睡覺。', reason = '回房間睡覺了', thoughtText = '', ts = Date.now() } = {}) {
      const brainState = getState();
      const roll = Math.random();
      const firstSleepTonight = brainState.sleepNoteAnchor !== brainState.sleepAnchor;
      const sleepDate = new Date(ts);
      const sleptMin = sleepDate.getHours() * 60 + sleepDate.getMinutes();

      if (firstSleepTonight && sleptMin >= 2 * 60 + 30 && sleptMin < 11 * 60) {
        const cap = new Date(ts);
        cap.setHours(14, 0, 0, 0);
        const desired = ts + randomInt(330, 420) * 60000; // 至少補眠 5.5～7 小時，最晚到 14:00
        brainState.sleepInUntil = Math.min(desired, Math.max(cap.getTime(), ts + 210 * 60000));
      } else if (firstSleepTonight) {
        brainState.sleepInUntil = 0;
      }

      brainState.sleepDepth = roll < 0.3 ? 'light' : (roll < 0.75 ? 'medium' : 'deep');
      brainState.sleptAt = ts;
      brainState.sleepNoteAnchor = brainState.sleepAnchor; // 本晚已入睡過，被吵醒再睡回去不重留紙條
      brainState.halfAwakeUntil = 0;
      brainState.sleepPromptedAt = 0;
      brainState.mood = '熟睡中';
      brainState.moodSource = 'auto';
      brainState.thought = thoughtText || '回房間睡覺了。';
      pushTimeline(reason, '睡覺', ts, { save: false });
      pushThoughtLog(thoughtText || '時間晚了，回房間睡覺。', 'go_sleep', '', ts, { save: false });
      logLife('你回房間睡覺了', ts, { save: false });
      saveBrainState();
      app.setYanyuPresence({ mode: 'sleeping', location: '小木屋 · 房間', activity });
    }

    function setAwake({ location = '', activity = '', reason = '醒來了', halfAwakeMin = null, wokeAt = null, logAt = null } = {}) {
      const brainState = getState();
      const now = Date.now();
      const actualAt = typeof wokeAt === 'number' && wokeAt > 0 ? Math.min(now, wokeAt) : now;
      const displayAt = typeof logAt === 'number' && logAt > 0 ? Math.min(now, logAt) : actualAt;
      const spot = pickSlotSpot(currentSlot());
      const missed = brainState.pendingMissedVideoCall;
      const unread = brainState.pendingUnreadPhoneMsg;

      brainState.sleepDepth = '';
      brainState.sleptAt = 0;
      brainState.sleepInUntil = 0;
      brainState.sleepPromptedAt = 0;
      brainState.lastWokeAt = actualAt;
      brainState.nextWanderAt = now + randomInt(60, 110) * 60000;
      brainState.pendingMissedVideoCall = '';
      brainState.pendingUnreadPhoneMsg = '';
      if (halfAwakeMin) brainState.halfAwakeUntil = now + randomInt(halfAwakeMin[0], halfAwakeMin[1]) * 60000;
      if (brainState.moodSource !== 'ai') {
        brainState.mood = '剛醒';
        brainState.moodSource = 'auto';
      }
      brainState.thought = '醒過來了。';
      pushTimeline(reason, '起床', displayAt, { save: false });
      pushThoughtLog(
        reason === '自然醒來'
          ? '醒過來了，準備開始今天的事。'
          : (reason.includes('補了會兒眠') ? '昨晚睡得晚，多補了會兒眠才醒。' : `因為${reason}醒了過來。`),
        'wake_up', '', displayAt, { save: false }
      );
      logLife('你醒來了', displayAt, { save: false });
      saveBrainState();
      app.setYanyuPresence({
        mode: 'home',
        location: location || spot.location,
        activity: activity || spot.activity
      });

      if (missed) {
        queueMoment({
          type: 'missed_call',
          channel: 'phone',
          chance: 1,
          situation: `你剛睡醒，看到睡著時霽初在 ${missed} 打過一通視訊，你沒接到。`,
          logNote: '醒來才看到睡著時漏接了她的視訊。'
        });
      }
      if (unread) {
        queueMoment({
          type: 'unread_msg',
          channel: 'phone',
          chance: 1,
          situation: `你剛睡醒，看到你睡著時霽初傳來的手機訊息：「${String(unread).slice(0, 60)}」。`,
          logNote: '醒來看到她睡覺時傳來的訊息。'
        });
      }
    }

    function setHomePresence({ activity = '', location = '', returnedAt = null, save = true } = {}) {
      const brainState = getState();
      const slot = currentSlot();
      const spot = pickSlotSpot(slot);
      const now = Date.now();
      brainState.awayDest = '';
      brainState.awaySinceAt = 0;
      brainState.plannedReturnAt = 0;
      brainState.lastReturnedAt = typeof returnedAt === 'number' && returnedAt > 0 ? Math.min(now, returnedAt) : now;
      brainState.nextWanderAt = now + randomInt(60, 110) * 60000;
      if (save) saveBrainState();
      app.setYanyuPresence({
        mode: 'home',
        location: location || spot.location,
        activity: activity || spot.activity
      });
      if (slot.deskItems && window.CabinDesk?.setYanyuItems) window.CabinDesk.setYanyuItems(slot.deskItems);
    }

    async function doGoSleep(d = {}, { forced = false } = {}) {
      const brainState = getState();
      const gardenNapping = isGardenNappingNow();
      if (isInCompanionActivityNow() && !gardenNapping) return false;

      const jMode = getP().jichu?.mode || 'home';
      const jichuAlreadySleeping = jMode === 'sleeping' || gardenNapping;
      const busyChat = !jichuAlreadySleeping && isUserBusyChatting({ windowMin: 12 });

      if (busyChat) {
        queueChatHint({
          type: 'sleep_tired',
          channels: ['chat'],
          ttlMin: 40,
          text: forced
            ? '夜已經很深了，你感覺有些倦意；這輪回應她原本的話題時，自然順口提一句有點累了，留空間看她想一起去睡，還是希望你再陪她熬一會兒。'
            : '時間晚了、差不多快到你平常睡覺的時候，你感覺有些累了；這輪回應她原本的話題時，自然順口提一句，看她要不要一起去睡或希望你再陪她熬一會兒。'
        });
        brainState.sleepPromptedAt = Date.now();
        saveBrainState();
        return false;
      }

      const alreadyLeftNoteTonight = brainState.sleepNoteAnchor === brainState.sleepAnchor;
      let leftWord = false;
      if (!jichuAlreadySleeping && !alreadyLeftNoteTonight && canUseOnlineAI() && (getP().yanyu?.mode || 'home') === 'home' && !isOnDateNow()) {
        const situation = jMode === 'away'
          ? '夜深了你準備先回房間睡覺，霽初人還在外面，你在書桌上留一張簡短的小紙條告訴她你先睡了。'
          : '夜深了你準備先回房間睡覺，霽初還沒睡但此刻你們沒有在聊天，你在書桌上留一張簡短的小紙條告訴她你先睡了。';
        leftWord = await deliverToJichu('desk', {
          thought: d.thought || '',
          situation,
          logNote: '夜深了，在書桌留了張紙條跟她說先回房睡了。'
        });
      }

      if (forced && brainState.stayUpUntil > Date.now() && !jichuAlreadySleeping) return false;

      if (gardenNapping) {
        if (getActiveCompanion()?.space === 'garden_nap') setActiveCompanion(null);
        window.CabinGarden?.carryToBedroom?.();
      }

      setSleeping({
        activity: gardenNapping ? '把在花園吊椅睡著的霽初抱回房間床上後，一起躺下睡覺了。' : '在房間裡休息睡覺。',
        reason: gardenNapping ? '把在花園小睡的霽初抱回房間後一起睡覺了' : (forced ? '很晚了，回房間睡覺了' : '回房間睡覺了'),
        thoughtText: leftWord
          ? '在書桌留了張紙條，先回房間睡了。'
          : (gardenNapping
              ? '外面起風了，先把在吊椅睡著的她抱回房間床上，我也跟著睡下。'
              : (jichuAlreadySleeping ? '看她已經睡著了，輕手輕腳回房間休息。' : '夜深了，先回房間休息。'))
      });
      return true;
    }
    const GROCERY_RE = /超市|市場|買菜|生鮮|雜貨|補貨|烘焙|麵包店/;

    async function enterAwayState({
      where,
      activity = '',
      startAt = Date.now(),
      endAt,
      thought = '',
      chatDetail = '',
      logTs = Date.now(),
      isGrocery = false,
      onCommit = null
    } = {}) {
      if (isInCompanionActivityNow()) return false;
      const nowCheck = Date.now();
      if (endAt && nowCheck >= endAt) return false;

      const brainState = getState();
      const cleanWhere = String(where || '').trim().slice(0, 20) || '小木屋周邊散步';
      const cleanAct = String(activity || '').trim().slice(0, 36) || `在「${cleanWhere}」走走逛逛。`;
      const mins = Math.max(1, Math.round((endAt - startAt) / 60000));
      const remainingMin = Math.round((endAt - nowCheck) / 60000);
      const jMode = getP().jichu?.mode || 'home';
      const chattingNow = isActivelyChattingInPerson();

      const groceryTrip = Boolean(isGrocery || GROCERY_RE.test(`${cleanWhere} ${cleanAct}`));
      const lowSummary = groceryTrip ? (window.CabinKitchen?.getLowItemsSummary?.(4) || '') : '';
      const canAskGrocery = groceryTrip && remainingMin >= 25 && jMode !== 'sleeping' && !hasTriggeredToday('kitchen_grocery_ask');

      if (canUseOnlineAI()) {
        if (jMode === 'home') {
          if (chattingNow) {
            const detailText = chatDetail ? `${chatDetail}，` : '';
            const askPart = canAskGrocery
              ? `冰箱裡${lowSummary ? `（${lowSummary}等）` : '有些食材'}快見底了，順口問她一句有沒有想順便帶什麼回來。`
              : '';
            const ok = await deliverToJichu('chat', {
              thought,
              situation: `你等等準備出門去「${cleanWhere}」（${detailText}預計大約 ${formatTimeHM(endAt)} 左右回小木屋），你們此刻正在屋裡聊天，出門前自然跟她說一聲。${askPart}`,
              logNote: `準備出門去「${cleanWhere}」，在聊天裡跟她說了一聲。`
            });
            if (ok && canAskGrocery) markTriggeredToday('kitchen_grocery_ask');
          } else {
            const askPart = canAskGrocery
              ? `順口寫一句冰箱${lowSummary ? `的${lowSummary}` : '有些食材'}快沒了要去補貨，要是有想吃或想帶的可以傳訊息跟你說。`
              : '';
            const ok = await deliverToJichu('desk', {
              thought,
              situation: `你正準備出門去「${cleanWhere}」（預計大約 ${formatTimeHM(endAt)} 左右回小木屋），霽初在家但此刻沒有在聊天，出門前順手在書桌上留一張簡短小紙條給她。${askPart}`,
              logNote: `出門去「${cleanWhere}」前，在書桌留了張小紙條。`
            });
            if (ok && canAskGrocery) markTriggeredToday('kitchen_grocery_ask');
          }
        } else if (jMode === 'away' && canAskGrocery) {
          // 霽初人在外面且我正準備去超市補貨（離回來還有充足時間），傳一則簡短訊息順口問一句
          const ok = await deliverToJichu('phone', {
            thought,
            situation: `冰箱裡${lowSummary ? `的${lowSummary}等食材` : '有些東西'}快空了，你剛準備出門去「${cleanWhere}」補貨（預計 ${formatTimeHM(endAt)} 左右回家），順手傳一則 1～2 句簡短手機訊息問霽初有沒有想順便帶什麼吃的或點心回來。`,
            logNote: `準備去「${cleanWhere}」補食材，傳訊順口問她有沒有想帶的。`
          });
          if (ok) markTriggeredToday('kitchen_grocery_ask');
        }
      }

      if (typeof onCommit === 'function') onCommit();
      const commitNow = Date.now();
      const ts = typeof logTs === 'number' && logTs > 0 ? logTs : commitNow;
      clearPendingDeskMoments({ save: false });
      brainState.awayDest = cleanWhere;
      brainState.awaySinceAt = Math.min(commitNow, startAt || commitNow);
      brainState.plannedReturnAt = endAt;
      brainState.outingsToday = (Number(brainState.outingsToday) || 0) + 1;
      brainState.thought = String(thought || '').trim() || `出門去「${cleanWhere}」一趟。`;
      pushTimeline(`出門去「${cleanWhere}」（預計 ${mins} 分鐘）`, '外出', ts, { save: false });
      pushThoughtLog(`出門去「${cleanWhere}」，預計 ${formatTimeHM(endAt)} 左右回來。`, 'go_out', '', ts, { save: false });
      logLife(chatDetail ? `你出門去「${cleanWhere}」（${chatDetail}）` : `你出門去「${cleanWhere}」`, ts, { save: false });
      saveBrainState();
      app.setYanyuPresence({ mode: 'away', location: cleanWhere, activity: cleanAct });
      return true;
    }

    async function doGoOut(d = {}) {
      if (hasDateEventToday() || isOnDateNow() || isInCompanionActivityNow()) return false;
      const now = Date.now();
      const minutes = clamp(Math.round(Number(d.minutes) || 90), 30, 180);
      const latest = todayAt(21, 30);
      let returnAt = now + minutes * 60000;
      if (returnAt > latest) returnAt = Math.max(now + 25 * 60000, latest);
      if (latest - now < 25 * 60000) return false;

      const isGrocery = Boolean(d.isGrocery || GROCERY_RE.test(`${d.where || ''} ${d.activity || ''}`));
      return enterAwayState({
        where: d.where,
        activity: d.activity,
        startAt: now,
        endAt: returnAt,
        thought: d.thought || '',
        logTs: now,
        isGrocery
      });
    }

    async function doComeHome(d = {}, { forced = false, atTs = null, isGrocery = false } = {}) {
      const brainState = getState();
      const now = Date.now();
      const dest = brainState.awayDest || '外面';
      const prevAct = String(getP().yanyu?.activity || '').trim();
      const planned = brainState.plannedReturnAt || now;
      const returnTs = typeof atTs === 'number' && atTs > 0 ? Math.min(now, atTs) : (forced && planned < now ? planned : now);
      const mins = brainState.awaySinceAt ? Math.round((returnTs - brainState.awaySinceAt) / 60000) : 0;
      brainState.lastOutingToday = { where: dest, activity: prevAct, returnedAt: returnTs };

      let restockRes = null;
      try {
        restockRes = window.CabinKitchen?.restockFromOuting?.({
          where: dest,
          activity: prevAct,
          isGrocery: Boolean(isGrocery || GROCERY_RE.test(`${dest} ${prevAct}`)),
          ts: returnTs
        });
      } catch {}

      setHomePresence({
        activity: String(d.activity || '').trim().slice(0, 36)
          || (restockRes?.restocked ? '剛採買回來，把食材收進廚房冰箱。' : '剛從外面回到小木屋。'),
        returnedAt: returnTs,
        save: false
      });
      pushTimeline(`從「${dest}」回到小木屋`, '回家', returnTs, { save: false });
      pushThoughtLog(`從「${dest}」回到小木屋了。`, 'come_home', '', returnTs, { save: false });
      recordRecentFact(`你剛從「${dest}」回到小木屋${mins >= 10 ? `（外出了約 ${mins} 分鐘）` : ''}`, { life: true, ts: returnTs, save: false });

      if (restockRes?.restocked) {
        pushTimeline(restockRes.timelineText, '廚房', returnTs, { save: false });
        recordRecentFact(restockRes.factText, { life: true, ts: returnTs, save: false });
      }
      saveBrainState();

      if (!forced && ['chat', 'phone'].includes(String(d.tell || '').toLowerCase()) && canUseOnlineAI()) {
        const ch = resolveChannel(String(d.tell).toLowerCase(), getP().jichu?.mode || 'home', 'home');
        if (ch) {
          const extraRestock = restockRes?.restocked ? `（${restockRes.factText}）` : '';
          await deliverToJichu(ch, {
            thought: d.thought || '',
            situation: `你剛從「${dest}」回到小木屋${extraRestock}。`,
            logNote: `剛從「${dest}」回來，跟她說一聲。`
          });
        }
      }
      return true;
    }

    function doFeedJellyfish() {
      if ((getP().yanyu?.mode || 'home') !== 'home' || isOnDateNow() || isInCompanionActivityNow()) return false;
      if (!window.CabinBedroom?.feedJellyfish) return false;
      const brainState = getState();
      window.CabinBedroom.feedJellyfish('晏聿', '');
      const now = Date.now();
      brainState.thought = '順手把房間的水母餵了。';
      brainState.lastJellyfishAutoAt = now;
      brainState.activityAt = now;
      pushTimeline('去房間餵了水母', '水母', now, { save: false });
      pushThoughtLog('進房間看了一眼，發現水母餓了，順手把牠們餵了。', 'feed_jellyfish', '', now, { save: false });
      saveBrainState();
      app.setYanyuPresence({ location: '小木屋 · 房間', activity: '剛去房間餵了水母。' });
      return true;
    }

    function setManualPresence(mode) {
      if (!['home', 'away', 'sleeping'].includes(mode)) return;
      const brainState = getState();
      const now = Date.now();
      setActiveCompanion(null);
      brainState.manualHoldUntil = now + 2 * 3600000;
      if (mode === 'away') {
        clearPendingDeskMoments({ save: false });
        brainState.awayDest = '小木屋周邊散步';
        brainState.awaySinceAt = now;
        brainState.plannedReturnAt = now + 90 * 60000;
        brainState.thought = '到附近散步走走。';
        pushTimeline('出門到附近走走了（手動）', '外出', now, { save: false });
        pushThoughtLog('出門到附近走走，晚點再回小木屋。', 'go_out', '', now, { save: false });
        saveBrainState();
        app.setYanyuPresence({ mode: 'away', location: '小木屋周邊散步', activity: '到附近書局或小木屋周邊散步透透氣。' });
      } else if (mode === 'sleeping') {
        brainState.manualHoldUntil = now + 3 * 3600000;
        brainState.awayDest = '';
        brainState.awaySinceAt = 0;
        brainState.plannedReturnAt = 0;
        setSleeping({ reason: '在房間裡睡著了（手動）' });
      } else if ((getP().yanyu?.mode || 'home') === 'sleeping') {
        brainState.manualHoldUntil = 0;
        setAwake({ activity: '起床了。', reason: '起床了（手動）' });
      } else {
        setHomePresence({ save: false });
        brainState.thought = '回到小木屋了。';
        pushTimeline('回到了小木屋（手動）', '在家', now, { save: false });
        pushThoughtLog('回到小木屋了。', 'come_home', '', now, { save: false });
        saveBrainState();
      }
    }

    /* =========================
       2. 每日 AI 規劃日常、預排外出與作息補算
       ========================= */
    function ensurePlannedOutings({ force = false } = {}) {
      const settings = getSettings();
      const brainState = getState();
      if (!settings.autoSchedule) return;
      const today = formatDateYMD();
      if (hasDateEventToday(today)) {
        if (brainState.plannedOutingsDate !== today || (brainState.plannedOutings || []).length) {
          brainState.plannedOutingsDate = today;
          brainState.plannedOutings = [];
          saveBrainState();
        }
        return;
      }
      if (brainState.plannedOutingsDate === today) return;
      if (!force && ((getP().yanyu?.mode || 'home') === 'sleeping' || nowMinutes() < DAILY_START_MIN)) return;

      brainState.plannedOutingsDate = today;
      const roll = Math.random();
      const pZero = CONFIG.outingProb.zero;
      const pOne = pZero + CONFIG.outingProb.one;
      const needRestock = Boolean(window.CabinKitchen?.isRestockNeeded?.());
      const urgentRestock = Boolean(window.CabinKitchen?.isUrgentRestockNeeded?.());
      let count = roll < pZero ? 0 : (roll < pOne ? 1 : 2);
      if (count === 0 && (urgentRestock || (needRestock && Math.random() < 0.6))) count = 1;

      const outings = [];
      const usedWhere = new Set();
      let groceryAssigned = false;
      const pickItem = () => {
        if (needRestock && !groceryAssigned) {
          groceryAssigned = true;
          return {
            where: '鎮上生鮮超市',
            activity: '去超市把冰箱快用完的食材補齊，順便看看有沒有想帶回來的水果點心。',
            isGrocery: true
          };
        }
        const avail = OUTING_POOL.filter((x) => !usedWhere.has(x.where));
        const item = pickOne(avail.length ? avail : OUTING_POOL);
        usedWhere.add(item.where);
        return item;
      };

      if (count === 1) {
        const startMin = randomInt(9 * 60 + 20, 18 * 60);
        const endMin = Math.min(21 * 60 + 15, startMin + randomInt(90, 160));
        const item = pickItem();
        outings.push({
          id: `out_${today}_1`,
          startAt: todayAtMinutes(startMin),
          endAt: todayAtMinutes(endMin),
          where: item.where,
          activity: item.activity,
          isGrocery: Boolean(item.isGrocery),
          departLogged: false,
          returnLogged: false,
          skipped: false,
          fromAI: false
        });
      } else if (count === 2) {
        const s1 = randomInt(9 * 60 + 20, 11 * 60 + 20);
        const e1 = s1 + randomInt(80, 125);
        const s2 = randomInt(Math.max(e1 + 90, 14 * 60 + 30), 18 * 60);
        const e2 = Math.min(21 * 60 + 15, s2 + randomInt(80, 130));
        [[s1, e1, 1], [s2, e2, 2]].forEach(([s, e, idx]) => {
          if (e - s < 45) return;
          const item = pickItem();
          outings.push({
            id: `out_${today}_${idx}`,
            startAt: todayAtMinutes(s),
            endAt: todayAtMinutes(e),
            where: item.where,
            activity: item.activity,
            isGrocery: Boolean(item.isGrocery),
            departLogged: false,
            returnLogged: false,
            skipped: false,
            fromAI: false
          });
        });
      }

      brainState.plannedOutings = outings;
      saveBrainState();
    }

    function hasActivePlannedOutingNow(now = Date.now()) {
      const settings = getSettings();
      const brainState = getState();
      if (!settings.autoSchedule || hasDateEventToday() || isOnDateNow() || isInCompanionActivityNow()) return false;
      if (now < (brainState.manualHoldUntil || 0) || now < (brainState.activityLockUntil || 0)) return false;
      const list = Array.isArray(brainState.plannedOutings) ? brainState.plannedOutings : [];
      return list.some((o) => o && !o.skipped && !o.returnLogged && now >= o.startAt && now < o.endAt);
    }

    async function ensureDailyPlan({ force = false } = {}) {
      const settings = getSettings();
      const brainState = getState();
      if (!settings.autoSchedule) return null;
      const today = formatDateYMD();
      if (generatingDailyPlan) return brainState.dailyPlan;

      if (!force) {
        if (brainState.dailyPlanDate === today && brainState.dailyPlan) return brainState.dailyPlan;
        if (Date.now() < (brainState.dailyPlanRetryAt || 0)) return brainState.dailyPlan;
        if ((getP().yanyu?.mode || 'home') === 'sleeping' || nowMinutes() < DAILY_START_MIN) return brainState.dailyPlan;
      }
      if (!canUseOnlineAI()) return brainState.dailyPlan;

      ensurePlannedOutings({ force });
      generatingDailyPlan = true;
      try {
        await loadProfileMd();
        const env = app.getEnvState ? app.getEnvState() : { weather: 'clear' };
        const weatherMap = { clear: '晴朗', rain: '細雨', fog: '微霧', snow: '飄雪' };
        const rw = getRealWeather();
        const weatherDesc = rw
          ? `小屋窗景：${weatherMap[env.weather] || '晴朗'}；現實參考天氣（${rw.city || ''}）：${rw.desc || ''}、氣溫 ${Math.round(rw.temp)}°C`
          : `小屋窗景：${weatherMap[env.weather] || '晴朗'}`;

        const plannedOutings = Array.isArray(brainState.plannedOutings) ? brainState.plannedOutings : [];
        const pendingOutings = plannedOutings.filter((o) => o && !o.departLogged && !o.returnLogged && !o.skipped);
        const outingSlotsDesc = pendingOutings.length
          ? pendingOutings.map((o, i) => `第 ${i + 1} 趟：${formatTimeHM(o.startAt)}～${formatTimeHM(o.endAt)}${o.isGrocery ? `（已安排去「${o.where}」補食材）` : ''}`).join('；')
          : '今天沒有安排獨自外出，整天待在小木屋。';

        const kitchenHint = window.CabinKitchen?.getDailyPlanHint?.() || '';

        const todayEvts = getTodayScheduleEvents(today);
        const calHint = todayEvts.length ? todayEvts.map((e) => `${e.time || '全天'} ${e.title}`).join('；') : '無';
        const recentLife = getLifeLogLines(4).join('；') || '無';
        const readingHint = brainState.readingBook ? `目前正在讀《${brainState.readingBook.title}》` : '目前沒有固定在讀的書';

        const systemPrompt = [
          '你是晏聿，以下是你的人設與生活節奏：',
          getCompactPersona(),
          '',
          '請依照你的人設（職業、性格、日常習慣）、今天的星期與天氣，自由規劃你「自己今天在小木屋這一側」的生活日常，不要千篇一律、不要照套固定飲品或菜色。',
          '重要規則：',
          '1. 這是你自己獨立的生活日常，不要每件事都圍繞著霽初；外出活動僅限輕鬆的小木屋周邊或鎮上日常（例如去附近書局／獨立書店翻書、在小木屋周邊或林間河畔散步吹風、順路買點茶葉或生活小物），不要安排進城市、跑工作應酬或和合作方碰面，也嚴禁安排去接霽初或找她。',
          '2. spots 請規劃 10～12 個屋內不同時段的日常活動，涵蓋 morning、forenoon_work、noon、afternoon、evening、night 六個時段（每個時段 1～2 個，place 只能選：客廳、書桌、閱讀區、廚房、花園、房間、影音室；若外面下雨或天冷請少排花園）。',
          '3. outings 的數量請對應【今日外出時段】的趟數（若為 0 趟則給空陣列 []）。',
          '4. 只輸出一個 JSON 物件：{"mood":"2到6字今日基調","spots":[{"period":"morning","place":"書桌","activity":"24字內簡短自然描述"}],"outings":[{"where":"12字內地點","activity":"24字內在外面做什麼"}]}'
        ].join('\n');

        const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
        const userPrompt = [
          `今天日期：${today}（${weekdays[new Date().getDay()]}）`,
          `天氣：${weatherDesc}`,
          `你的閱讀狀態：${readingHint}`,
          kitchenHint ? `廚房與冰箱現況：${kitchenHint}` : '',
          `今日外出時段（共 ${pendingOutings.length} 趟）：${outingSlotsDesc}`,
          `霽初今天行事曆參考：${calHint}`,
          `近期動態參考：${recentLife}`,
          '請直接輸出今天的日常規劃 JSON。'
        ].filter(Boolean).join('\n');

        const raw = await callBrainAI({
          systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
          temperature: 0.92,
          json: true
        });
        const obj = parseLooseJson(raw);

        const validPeriods = new Set(['late_night', 'morning', 'forenoon_work', 'noon', 'afternoon', 'evening', 'night']);
        const cleanSpots = (Array.isArray(obj.spots) ? obj.spots : [])
          .map((sp) => {
            const period = String(sp?.period || '').trim();
            const location = resolvePlaceLocation(sp?.place);
            const activity = String(sp?.activity || '').trim().slice(0, 38);
            return validPeriods.has(period) && location && activity ? { period, location, activity } : null;
          })
          .filter(Boolean);

        const cleanOutings = (Array.isArray(obj.outings) ? obj.outings : [])
          .map((o) => {
            const where = String(o?.where || '').trim().slice(0, 18);
            const activity = String(o?.activity || '').trim().slice(0, 38);
            return where && activity ? { where, activity } : null;
          })
          .filter(Boolean);

        if (cleanSpots.length >= 4) {
          const mood = String(obj.mood || '').trim().slice(0, 8);
          brainState.dailyPlan = { mood, spots: cleanSpots, outings: cleanOutings };
          brainState.dailyPlanDate = today;
          brainState.dailyPlanRetryAt = 0;

          if (mood) {
            brainState.mood = mood;
            brainState.moodSource = 'ai';
          }
          if (cleanOutings.length && pendingOutings.length) {
            pendingOutings.forEach((slotOut, idx) => {
              const aiOut = cleanOutings[idx];
              if (aiOut && !slotOut.isGrocery && !slotOut.departLogged && !slotOut.returnLogged) {
                slotOut.where = aiOut.where;
                slotOut.activity = aiOut.activity;
                slotOut.fromAI = true;
              }
            });
          }
          saveBrainState();

          const now = Date.now();
          if (
            (getP().yanyu?.mode || 'home') === 'home' &&
            !isOnDateNow() && !isInCompanionActivityNow() &&
            !hasActivePlannedOutingNow(now) &&
            (now - (brainState.lastInPersonChatAt || 0) > 10 * 60000) &&
            (force || (now - (brainState.activityAt || 0) > 10 * 60000))
          ) {
            const spot = pickSlotSpot(currentSlot());
            brainState.activityAt = now;
            brainState.nextWanderAt = now + randomInt(60, 110) * 60000;
            saveBrainState();
            app.setYanyuPresence({ location: spot.location, activity: spot.activity });
            pushTimeline(`${spot.location.replace('小木屋 · ', '')}：${spot.activity}`, '屋內');
          }
          return brainState.dailyPlan;
        }

        brainState.dailyPlanRetryAt = Date.now() + 20 * 60000;
        saveBrainState();
      } catch (err) {
        console.warn('晏聿規劃今日日常失敗：', err);
        brainState.dailyPlanRetryAt = Date.now() + 20 * 60000;
        markApiErrorCooldown(10);
      } finally {
        generatingDailyPlan = false;
      }
      return brainState.dailyPlan;
    }

    async function syncPlannedOutings() {
      const settings = getSettings();
      const brainState = getState();
      if (!settings.autoSchedule || isOnDateNow() || isInCompanionActivityNow() || hasDateEventToday()) return;
      const now = Date.now();
      if (now < (brainState.manualHoldUntil || 0) || now < (brainState.activityLockUntil || 0)) return;

      const yMode = getP().yanyu?.mode || 'home';
      if (yMode === 'sleeping' || yMode === 'together') return;

      const list = Array.isArray(brainState.plannedOutings) ? brainState.plannedOutings : [];
      let changed = false;

      for (const o of list) {
        if (!o || o.skipped || o.returnLogged) continue;

        if (now >= o.startAt && now < o.endAt) {
          if (!o.departLogged && yMode === 'home') {
            if (isUserBusyChatting({ windowMin: 12 })) {
              const hintKey = `outing_hint_${o.id}`;
              if (!hasTriggeredToday(hintKey)) {
                const lowSummary = o.isGrocery ? (window.CabinKitchen?.getLowItemsSummary?.(4) || '') : '';
                queueChatHint({
                  type: 'outing_soon',
                  key: hintKey,
                  channels: ['chat'],
                  ttlMin: 45,
                  text: o.isGrocery
                    ? `你待會兒原本打算出門去「${o.where}」補食材（冰箱${lowSummary ? `的${lowSummary}` : '有些東西'}快見底了）；不急著中斷現在的對話，這輪可順口提一句並問她有沒有想順便帶什麼回來。`
                    : `你待會兒原本打算自己出門去「${o.where}」（${o.activity || '走走逛逛'}）；不急著中斷現在的對話，這輪可順口提一句等會兒想出去晃一趟。`
                });
              }
              break;
            }
            await enterAwayState({
              where: o.where,
              activity: o.activity,
              startAt: o.startAt,
              endAt: o.endAt,
              thought: `在「${o.where}」。`,
              chatDetail: o.activity,
              logTs: o.startAt,
              isGrocery: Boolean(o.isGrocery),
              onCommit: () => { o.departLogged = true; }
            });
          }
          break;
        }

        if (now >= o.endAt) {
          if (!o.departLogged) {
            o.departLogged = true;
            brainState.outingsToday = (Number(brainState.outingsToday) || 0) + 1;
            const mins = Math.round((o.endAt - o.startAt) / 60000);
            pushTimeline(`出門去「${o.where}」（約 ${mins} 分鐘）`, '外出', o.startAt, { save: false });
            logLife(`你出門去「${o.where}」（${o.activity}）`, o.startAt, { save: false });
          }
          o.returnLogged = true;
          brainState.lastOutingToday = { where: o.where, activity: o.activity || '', returnedAt: o.endAt };
          if (yMode === 'away' && brainState.awayDest === o.where) {
            setHomePresence({ activity: '剛從外面回到小木屋。', returnedAt: o.endAt, save: false });
          }
          pushTimeline(`從「${o.where}」回到小木屋`, '回家', o.endAt, { save: false });
          pushThoughtLog(`從「${o.where}」回到小木屋了。`, 'come_home', '', o.endAt, { save: false });
          logLife(`你從「${o.where}」回到小木屋`, o.endAt, { save: false });
          try {
            const restockRes = window.CabinKitchen?.restockFromOuting?.({
              where: o.where,
              activity: o.activity || '',
              isGrocery: Boolean(o.isGrocery || GROCERY_RE.test(`${o.where} ${o.activity || ''}`)),
              ts: o.endAt
            });
            if (restockRes?.restocked) {
              pushTimeline(restockRes.timelineText, '廚房', o.endAt, { save: false });
              recordRecentFact(restockRes.factText, { life: true, ts: o.endAt, save: false });
            }
          } catch {}
          changed = true;
        }
      }
      if (changed) saveBrainState();
    }

    async function syncRoutineCatchup() {
      const settings = getSettings();
      const brainState = getState();
      const now = Date.now();
      const nowMin = nowMinutes();
      const night = nightMinutes(nowMin);
      const yMode = getP().yanyu?.mode || 'home';
      const bed = Number(brainState.bedtimePref) || 1455;
      const wakeInfo = getEffectiveWakeInfo();
      const wake = wakeInfo.wakeMin;
      const dateDay = hasDateEventToday();
      if (yMode === 'together' || isOnDateNow()) return false;

      // 1) 睡覺 → 自然醒來（含熬夜補眠邏輯）
      if (yMode === 'sleeping') {
        if (!brainState.sleptAt) { brainState.sleptAt = now; saveBrainState(); }
        const normalWakeTs = todayAtMinutes(wake);
        const sleepInTs = Number(brainState.sleepInUntil) || 0;
        const dateEvMin = wakeInfo.dateEvent?.time ? parseHMToMinutes(wakeInfo.dateEvent.time) : null;
        const dateWakeTs = dateEvMin !== null ? todayAtMinutes(Math.max(4 * 60, dateEvMin - 30)) : 0;

        let targetWakeTs = Math.max(normalWakeTs, sleepInTs);
        let wokeEarlyForDate = Boolean(wakeInfo.earlyForDate);
        if (dateWakeTs > 0 && dateWakeTs < targetWakeTs && dateWakeTs > brainState.sleptAt) {
          targetWakeTs = dateWakeTs;
          wokeEarlyForDate = true;
        }
        const sleptIn = sleepInTs > normalWakeTs && !wokeEarlyForDate;
        const inWakeWindow = nowMin >= wake && nowMin < 18 * 60 && now >= targetWakeTs;
        const stale = now - brainState.sleptAt > 14 * 3600000;

        if ((inWakeWindow || stale) && now > (brainState.manualHoldUntil || 0)) {
          const expectedWakeTs = inWakeWindow ? targetWakeTs : now;
          const spot = pickSlotSpot(currentSlot());
          let wakeReason = '自然醒來';
          let halfAwakeMin = null;
          if (inWakeWindow && wokeEarlyForDate) {
            wakeReason = `記得今天有約會（${wakeInfo.dateEvent?.time || ''} ${wakeInfo.dateEvent?.title || ''}），提早醒來了`;
            if (sleepInTs > targetWakeTs) halfAwakeMin = [20, 35];
          } else if (inWakeWindow && sleptIn) {
            wakeReason = '昨晚陪霽初晚睡，多補了會兒眠才醒';
          }
          setAwake({
            location: dateDay ? '小木屋 · 客廳' : spot.location,
            activity: dateDay
              ? '醒過來了，準備好等今天一起出門約會。'
              : (sleptIn ? '昨晚睡得晚，剛補完眠慢慢醒過來。' : spot.activity),
            reason: wakeReason,
            halfAwakeMin,
            wokeAt: expectedWakeTs,
            logAt: expectedWakeTs
          });
          if (inWakeWindow && sleptIn) {
            recordRecentFact('昨晚陪霽初晚睡，今天多補眠了一會兒剛醒來', { life: true, ts: expectedWakeTs });
          }
        } else {
          return false;
        }
      }

      // 2) 外出保底回家
      if ((getP().yanyu?.mode || 'home') === 'away') {
        const late = nowMin >= 21 * 60 + 30 || nowMin < 5 * 60;
        const tooLong = brainState.awaySinceAt && now - brainState.awaySinceAt > 4 * 3600000;
        const due = brainState.plannedReturnAt && now >= brainState.plannedReturnAt;
        if (late || tooLong || due) {
          const matched = (brainState.plannedOutings || []).find((o) => o && o.where === brainState.awayDest && !o.returnLogged);
          if (matched) matched.returnLogged = true;
          await doComeHome({}, { forced: true, isGrocery: Boolean(matched?.isGrocery) });
        }
      }

      // 3) 每日外出與屋內規劃
      ensurePlannedOutings();
      if (!dateDay) {
        await ensureDailyPlan();
        await syncPlannedOutings();
      }

      // 4) 深夜去睡（互動中或剛結束陪伴時改掛順口提示，不秒留紙條消失）
      const curMode = getP().yanyu?.mode || 'home';
      const gardenNapping = isGardenNappingNow();
      const companionBlocksSleep = isInCompanionActivityNow() && !gardenNapping;
      const inNightWindow = nowMin >= 20 * 60 || nowMin < wake;
      const stayingUp = brainState.stayUpUntil > now && (getP().jichu?.mode || 'home') !== 'sleeping';
      const forcedWindow = nowMin >= 20 * 60 || nowMin < 6 * 60;
      const busyChat = !gardenNapping && isUserBusyChatting({ windowMin: 12 });
      const sleepTriggerMin = (busyChat || gardenNapping) ? bed : (bed + 60);
      const promptCooledDown = (now - (brainState.sleepPromptedAt || 0)) >= 25 * 60000;

      if (
        curMode === 'home' && settings.autoSchedule &&
        !companionBlocksSleep &&
        forcedWindow && inNightWindow && !stayingUp &&
        night >= sleepTriggerMin && promptCooledDown &&
        now >= (brainState.halfAwakeUntil || 0) &&
        now > (brainState.manualHoldUntil || 0)
      ) {
        const wentSleep = await doGoSleep({}, { forced: !busyChat });
        if (wentSleep) return true;
      }

      // 5) 在家日常小事（餵水母、飯點備餐、挑書閱讀——避開聊天與剛主動開口的空檔，避免瞬移）
      if (
        curMode === 'home' && settledAtHome() &&
        !isOnDateNow() && !isInCompanionActivityNow() &&
        !isUserBusyChatting({ windowMin: 12 }) &&
        (now - (brainState.lastProactiveAt || 0) > 15 * 60000)
      ) {
        try {
          if (window.CabinBedroom?.getJellyfishState?.()?.isHungry && now - (brainState.lastJellyfishAutoAt || 0) > 20 * 60000) {
            brainState.lastJellyfishAutoAt = now;
            saveBrainState();
            if (Math.random() < 0.7) doFeedJellyfish();
          }
        } catch {}
        try {
          const mealRes = window.CabinKitchen?.syncMeal?.({ allowAuto: true });
          if (mealRes?.created) {
            const mealAt = mealRes.at || now;
            brainState.thought = `弄好了「${mealRes.meal.name}」放在廚房檯面上。`;
            brainState.activityAt = mealAt;
            pushTimeline(mealRes.timelineText, '廚房', mealAt, { save: false });
            pushThoughtLog(mealRes.factText, 'kitchen', '', mealAt, { save: false });
            recordRecentFact(mealRes.factText, { life: true, ts: mealAt, save: false });
            saveBrainState();
            app.setYanyuPresence({
              location: '小木屋 · 廚房',
              activity: `剛準備好「${mealRes.meal.name}」擺在廚房檯面上。`
            });
          }
        } catch {}
        core.getBooks()?.maybeStartReading?.({ dateDay });
      }

      return false;
    }

    /* =========================
       3. 說話生成、開頭去重與送達
       ========================= */
    function extractOpeningKeys(text) {
      const raw = String(text || '').trim();
      if (!raw) return [];
      const keys = [];
      raw.split(/[。！？!?\n]+/).map((s) => s.trim()).filter(Boolean).slice(0, 2).forEach((c) => {
        const k = c.replace(/[\s「」『』（）()【】[\]"'“”‘’。，、…！？!?,.\-—~～]/g, '').slice(0, 5);
        if (k.length >= 4 && !keys.includes(k)) keys.push(k);
      });
      return keys;
    }

    function isRepeatedOpening(text) {
      const keys = extractOpeningKeys(text);
      if (!keys.length) return false;
      const recent = Array.isArray(getState().openings) ? getState().openings : [];
      return keys.some((k) => recent.includes(k));
    }

    function recordOpening(text) {
      const keys = extractOpeningKeys(text);
      if (!keys.length) return;
      const brainState = getState();
      const prev = Array.isArray(brainState.openings) ? brainState.openings : [];
      brainState.openings = [...keys, ...prev.filter((x) => !keys.includes(x))].slice(0, 14);
      saveBrainState();
    }

    function channelRules(channel) {
      if (channel === 'chat') {
        return [
          '【當面主動開口規則】',
          '你們此刻在同一個空間裡，是你自己自然地對霽初開口。全程使用台灣日常繁體中文口語，嚴禁簡體字與北方口語。',
          '排版比照敘事風格檔的小說分段節奏（環境／動作獨立成段、「對話」獨立成段，不把動作塞進引號前後黏在一起）；因是主動開場，維持 2～4 個錯落短段自然有在場感即可，留空間讓她接話。',
          '聚焦當下這件事；若是她剛從現實世界回到小木屋，請以她現實地區天氣為準，不要把小屋窗景的飄雪誤寫成她剛在外面淋到雪。',
          NO_SCRIPT_RULE,
          '嚴禁加上 [MOVE]、[STATE] 或 [INNER] 之類的標記。'
        ].join('\n');
      }
            if (channel === 'phone') {
        return [
          '【手機訊息規則】',
          '你現在要傳一則手機訊息（像 LINE / iMessage）給霽初，只寫成單一段、1～3 句簡短自然的口語，不說教，全程使用台灣日常繁體中文，嚴禁簡體字。',
          '直接對「妳」說話即可：嚴禁分段寫成小說或日記開場（例如「早上 08:20……我才醒」），嚴禁用第三人稱寫「霽初」，也嚴禁任何動作或神態旁白（不管有沒有括號，例如「我看了一眼時間」都不能寫）。',
          '不要重複前幾則訊息已經提過的天氣描寫或相同開頭，也切勿把小木屋窗景（例如飄雪）當成她現實路上的天氣。',
          NO_SCRIPT_RULE,
          PURE_SPEECH_RULE
        ].join('\n');
      }
      return [
        '【書桌手寫小紙條規則】',
        '寫一張放在書桌上給霽初看的手寫便條紙（約 25～65 字），全程使用台灣日常繁體中文口語，嚴禁簡體字。每張只自然講 1～2 個當下最想說的重點，保留溫度與餘韻，不要把燈、茶、作息逐條列成注意事項清單。若是回覆她的紙條，自然承接她寫的內容。',
        NO_SCRIPT_RULE,
        PURE_SPEECH_RULE
      ].join('\n');
    }

    async function composeToJichu(channel, { situation = '', thought = '', replyTo = '', allowSkip = false } = {}) {
      if (!canUseOnlineAI()) return '';
      await loadPersonaDocs();
      const sceneCtx = channel === 'chat'
        ? (window.CabinChat?.getSceneContext ? window.CabinChat.getSceneContext() : { sceneLabel: '客廳' })
        : { sceneLabel: channel === 'phone' ? '手機訊息' : '書桌紙條' };
      const styleText = getStyleForChannel(channel === 'chat' ? 'chat' : channel);

            // 手機訊息與書桌紙條把精簡風格放進 systemPrompt 前段，讓管道規則壓在後面；只有當面聊天才把完整小說風格放 Depth 1 尾註
      const systemPrompt = [
        buildCoreIdentityPrompt(sceneCtx),
        channel !== 'chat' && styleText ? `\n${styleText}` : '',
        '',
        channelRules(channel)
      ].filter(Boolean).join('\n');

      const dynamicTail = [
        '【以下為此刻即時狀態快照（以這裡的時間、天氣與位置為準）】',
        collectWorldSnapshot(sceneCtx, { focusMode: channel === 'chat' ? 'chat' : 'phone' }),
        channel === 'chat' && styleText ? `\n【敘事風格與相處重心（酒館 Depth 1 尾註，請緊貼以下繁體中文口語、節奏與分寸寫出內容）】\n${styleText}` : ''
      ].filter(Boolean).join('\n');

      const recentTalkLines = allowSkip
        ? buildUnifiedTimelineLines({ limit: 4, recentMax: 340, olderMax: 220 })
        : [];

      const buildUser = (variety) => [
        recentTalkLines.length ? `【剛才最後幾句對話（請務必先核對這裡再決定怎麼回應）】\n${recentTalkLines.join('\n')}` : '',
        situation ? `【此刻客觀現況】${situation}` : '',
        thought ? `【你剛剛心裡閃過的念頭】${thought}` : '',
        replyTo ? `【她留下的紙條內容】${replyTo}` : '',
        allowSkip
          ? '【自主決定是否需要開口】請先核對【剛才最後幾句對話】：若這件事你們幾分鐘前才剛聊過、剛當面道完別，或她事先已經說明過（例如請假、停課、提早結束、人其實在外面只是掛在小屋），此時不需要再多此一舉重複傳訊或追問，請只輸出：[SKIP]（不要加任何其他字）。只有確實需要關心或詢問時，才正常寫出內容。'
          : '',
        channel === 'phone'
          ? '（手機傳訊格式鎖定：只輸出單一段、1～3 句直接對「妳」說的訊息文字；嚴禁分段、嚴禁寫日記式時間開場、嚴禁用第三人稱稱呼「霽初」，也嚴禁任何有括號或無括號的動作旁白。）'
          : (channel === 'desk' ? '（只輸出手寫便條紙純文字內容，嚴禁任何動作、神態或旁白。）' : ''),
        '請完全依你的性格與當下語境，用台灣日常繁體中文自然寫出內容，口氣沉穩有體溫，不用套用固定問候語，也不要刻意裝冷硬或放狠話。',
        variety ? '（你剛才寫的開頭或句型與近期重複了，請換一個全新的切入角度與說法。）' : ''
      ].filter(Boolean).join('\n');

      const isSkipReply = (s) => allowSkip && /^\s*(?:\[|【)\s*SKIP\s*(?:\]|】)[。！!.\s]*$/i.test(String(s || ''));
      const deepSeek = isDeepSeekModel();

      try {
        let text = await callBrainAI({
          systemPrompt,
          messages: injectPostHistoryNote([{ role: 'user', content: buildUser(false) }], dynamicTail),
          temperature: 0.92,
          frequencyPenalty: deepSeek ? (channel === 'chat' ? 0.35 : 0.25) : 0,
          presencePenalty: deepSeek ? (channel === 'chat' ? 0.3 : 0.2) : 0,
          offlineCtx: { kind: 'none' }
        });
        if (isSkipReply(text)) return '__SKIP__';

        if (text && isRepeatedOpening(text)) {
          const again = await callBrainAI({
            systemPrompt,
            messages: injectPostHistoryNote([{ role: 'user', content: buildUser(true) }], dynamicTail),
            temperature: 1.0,
            frequencyPenalty: deepSeek ? (channel === 'chat' ? 0.35 : 0.25) : 0,
            presencePenalty: deepSeek ? (channel === 'chat' ? 0.3 : 0.2) : 0,
            offlineCtx: { kind: 'none' }
          });
          if (isSkipReply(again)) return '__SKIP__';
          if (again) text = again;
        }
        text = String(text || '').replace(/[\r\n]*\s*(?:\[|【)\s*INNER\s*[:：][^\]】\r\n]*(?:\]|】)\s*/gi, '').trim();
        if (text && channel !== 'chat') text = stripPureSpeechNarration(text);
        if (text) {
          recordOpening(text);
          return text;
        }
      } catch (err) {
        console.warn('晏聿寫字失敗：', err);
        markApiErrorCooldown(10);
      }
      return '';
    }

    async function notifyJichu(body, channel = 'chat') {
      try {
        if (!getSettings().notifyEnabled) return;
        if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
        if (document.visibilityState === 'visible') return;
        const prefix = channel === 'desk'
          ? '書桌上留了張紙條：'
          : (channel === 'book'
              ? '回了你夾在書裡的紙條：'
              : (channel === 'book_add' ? '在書櫃放了新書：' : ''));
        const text = (prefix + String(body || '')).replace(/\s+/g, ' ').slice(0, 90);
        const reg = navigator.serviceWorker ? await navigator.serviceWorker.getRegistration() : null;
        if (reg?.showNotification) {
          await reg.showNotification('晏聿', { body: text, tag: `yanyu-${channel}`, renotify: true });
        } else {
          new Notification('晏聿', { body: text, tag: `yanyu-${channel}` });
        }
      } catch (err) {
        console.warn('通知失敗：', err);
      }
    }

    async function deliverToJichu(channel, { situation = '', thought = '', replyTo = '', replyToId = '', threadId = '', logNote = '', timelineText = '', allowSkip = false, onSkip = null } = {}) {
      const curYMode = getP().yanyu?.mode || 'home';
      if (channel === 'desk' && (curYMode !== 'home' || isOnDateNow() || isInCompanionActivityNow())) return false;
      const text = await composeToJichu(channel, { situation, thought, replyTo, allowSkip });
      if (text === '__SKIP__') {
        const now = Date.now();
        pushThoughtLog(logNote ? `${logNote}對過剛才的對話，先不重複打擾。` : '對過剛才的對話，決定先不重複傳訊。', 'none', '留意', now, { save: false });
        saveBrainState();
        if (typeof onSkip === 'function') onSkip();
        return false;
      }
      if (!text) return false;
      const brainState = getState();
      const now = Date.now();

      if (channel === 'chat') {
        if (!window.CabinChat?.receiveYanyuSpeech) return false;
        const sceneCtx = window.CabinChat.getSceneContext ? window.CabinChat.getSceneContext() : { sceneLabel: '客廳' };
        window.CabinChat.receiveYanyuSpeech({ text, scene: sceneCtx.sceneLabel, markUnread: true });
        brainState.lastProactiveAt = now;
        brainState.activityAt = now;
        brainState.nextWanderAt = now + randomInt(45, 90) * 60000;
        brainState.thought = thought || logNote || '剛主動和霽初說了幾句話。';
        if (curYMode === 'home' && !isOnDateNow()) {
          const labelPlace = String(sceneCtx.sceneLabel || '').split('·')[0].trim();
          const targetLoc = resolvePlaceLocation(labelPlace)
            || (sceneCtx.sceneKey && window.CabinMap?.getLocationText ? window.CabinMap.getLocationText(sceneCtx.sceneKey) : '')
            || getP().yanyu?.location
            || '小木屋 · 客廳';
          app.setYanyuPresence({
            location: targetLoc,
            activity: `剛主動走到${sceneCtx.sceneLabel || '客廳'}和霽初搭話。`
          });
        }
        pushTimeline(timelineText || '主動對霽初說了話', '對話', now, { save: false });
        pushThoughtLog(thought || logNote || '主動開口和霽初說了話。', 'say_chat', '', now, { save: false });
      } else if (channel === 'phone') {
        if (!window.CabinPhone?.receiveYanyuMessage) return false;
        window.CabinPhone.receiveYanyuMessage({ text, markUnread: true });
        brainState.lastProactiveAt = now;
        brainState.thought = thought || logNote || '剛傳了則訊息給霽初。';
        pushTimeline(timelineText || '傳了手機訊息給霽初', '訊息', now, { save: false });
        pushThoughtLog(thought || logNote || '傳了則手機訊息給霽初。', 'send_message', '', now, { save: false });
      } else {
        if (!window.CabinDesk?.addYanyuNote) return false;
        window.CabinDesk.addYanyuNote({ text, markUnread: true, replyToId, threadId });
        brainState.lastDeskNoteAt = now;
        brainState.thought = thought || logNote || (replyTo ? '剛在書桌留了張紙條回她。' : '在書桌留了張小紙條。');
        pushTimeline(timelineText || (replyTo ? '回了霽初的書桌紙條' : '在書桌留了一張紙條'), '書桌', now, { save: false });
        pushThoughtLog(thought || logNote || (replyTo ? '看到了她留在書桌上的字，寫了張紙條回她。' : '隨手在書桌留了一張小紙條。'), 'desk_note', '', now, { save: false });
      }
      saveBrainState();
      notifyJichu(text, channel === 'desk' ? 'desk' : 'chat');
      return true;
    }

    /* =========================
       4. 主動事件佇列（行事曆／回家／起床／臨時出門／待辦回覆）
       ========================= */
    function momentMaxAgeMs(type) {
      const mins = ({
        homecoming: 15,
        jichu_woke: 15,
        unscheduled_depart: 30,
        cal_start: 30,
        cal_overdue: 90
      })[type] || 180;
      return mins * 60000;
    }

    function queueMoment({ type, channel = 'auto', chance = 0.8, situation = '', dueAt = Date.now(), key = '', logNote = '', cycleKey = '', allowSkip = false }) {
      if (!situation) return;
      if (key && hasTriggeredToday(key)) return;
      const brainState = getState();
      const now = Date.now();
      const list = (Array.isArray(brainState.pendingMoments) ? brainState.pendingMoments : [])
        .filter((m) => m && now - (m.at || now) < momentMaxAgeMs(m.type));
      if (key && list.some((m) => m.key === key)) return;
      if (['homecoming', 'jichu_woke', 'unscheduled_depart'].includes(type) && list.some((m) => m.type === type)) return;

      list.push({
        id: `mm_${now}_${Math.random().toString(36).slice(2, 5)}`,
        at: now,
        dueAt,
        type,
        channel,
        chance,
        situation,
        key,
        logNote,
        cycleKey,
        allowSkip: Boolean(allowSkip)
      });
      brainState.pendingMoments = list.slice(-8);
      saveBrainState();
    }

    function scanCalendarAndAnniversary() {
      const settings = getSettings();
      const brainState = getState();
      const todayStr = formatDateYMD();
      const anniv = getAnniversaryNotice(todayStr);
      if (anniv && !hasTriggeredToday('anniv_1207')) {
        queueMoment({
          type: 'anniversary',
          channel: 'auto',
          chance: 1,
          key: 'anniv_1207',
          situation: anniv,
          logNote: '記得今天是搬進小木屋的日子。'
        });
      }

      if (settings.calendarReminders === false) return;
      const nowMin = nowMinutes();
      const jMode = getP().jichu?.mode || 'home';
      const jLabel = ({ home: '在家', away: '在外面', sleeping: '睡覺中', together: '和你在一起' })[jMode] || jMode;
      const catMap = getCalendarCategoryMap();
      const [startLo, startHi] = CONFIG.calendar.startBeforeMin;

      try {
        const pInfo = window.CabinPhone?.getPeriodSummary?.();
        if (
          pInfo?.hasData &&
          pInfo.nextStart &&
          jMode !== 'sleeping' &&
          brainState.lastPeriodRemindedCycle !== pInfo.nextStart &&
          (pInfo.phase === 'upcoming' || pInfo.phase === 'due')
        ) {
          const days = Number(pInfo.daysUntilNext);
          const md = pInfo.nextStart.slice(5).replace('-', '/');
          const whenDesc = days <= 0
            ? '預計就是今天左右'
            : `預計再 ${days} 天左右（大約 ${md}）`;
          queueMoment({
            type: 'period_upcoming',
            channel: 'auto',
            chance: 1,
            key: `period_pre_${pInfo.nextStart}`,
            cycleKey: pInfo.nextStart,
            situation: `依行事曆上的週期紀錄，算起來霽初的生理期${whenDesc}快來了。自然溫和地提醒她一聲（讓她心裡有個底或出門記得帶東西），語氣貼近日常、不要說教也不要像健康衛教機器人。`,
            logNote: `算了算日子，她的生理期${whenDesc}快到了，提一聲讓她留意。`
          });
        }
      } catch {}

      getTodayScheduleEvents(todayStr).forEach((ev) => {
        const start = parseHMToMinutes(ev.time);
        const end = parseHMToMinutes(ev.endTime);
        const isDateEv = isDateCalendarEvent(ev, catMap);

        if (end !== null) {
          const passed = nowMin - end;
          const endTs = todayAtMinutes(end);
          const keyEnd = `cal_end_${ev.id}`;
          if (passed >= 0 && passed <= CONFIG.calendar.endAfterMaxMin && !hasTriggeredToday(keyEnd)) {
            if ((brainState.lastUserMessageAt || 0) > endTs) {
              markTriggeredToday(keyEnd);
            } else {
              queueMoment({
                type: 'cal_end',
                channel: jMode === 'away' ? 'phone' : 'chat',
                chance: CONFIG.calendar.endChance,
                key: keyEnd,
                allowSkip: true,
                situation: `霽初今天行事曆上的「${ev.title}」（表定 ${ev.time ? `${ev.time}–` : ''}${ev.endTime}）已到結束時間${passed >= 15 ? `（過了約 ${fmtAgo(passed * 60000)}）` : ''}，她目前狀態是「${jLabel}」。請先核對近期對話：若她稍早已經提過這件事提早結束、請假取消，或剛才已經聊過並結束回家，就不必再重複問，直接輸出 [SKIP]；否則再自然關心一句。`,
                logNote: `留意到「${ev.title}」差不多結束了。`
              });
            }
          }
        }

        if (start !== null) {
          const diff = start - nowMin;
          const keyStart = `cal_start_${ev.id}`;
          if (diff >= startLo && diff <= startHi && !hasTriggeredToday(keyStart)) {
            queueMoment({
              type: 'cal_start',
              channel: 'auto',
              chance: CONFIG.calendar.startChance,
              key: keyStart,
              allowSkip: true,
              situation: `霽初今天行事曆上的「${ev.title}」表定 ${ev.time} 開始（再過約 ${diff} 分鐘），她目前狀態是「${jLabel}」。請先核對近期對話：若她剛才已經聊過這件事、剛道別出門或提過今天取消／請假，就不需要重複提醒，直接輸出 [SKIP]。`,
              logNote: `留意到「${ev.title}」快開始了。`
            });
          }

          const overdue = nowMin - start;
          const keyOver = `cal_overdue_${ev.id}`;
          const withinWindow = end !== null
            ? (overdue >= CONFIG.calendar.overdueMinStart && nowMin < end)
            : (overdue >= CONFIG.calendar.overdueMinStart && overdue <= CONFIG.calendar.overdueNoEndMaxMin);

          if (withinWindow && jMode === 'home' && !isDateEv && !hasTriggeredToday(keyOver)) {
            queueMoment({
              type: 'cal_overdue',
              channel: 'chat',
              chance: CONFIG.calendar.overdueChance,
              key: keyOver,
              allowSkip: true,
              situation: `霽初今天行事曆上的「${ev.title}」表定 ${ev.time} 開始${ev.endTime ? `（預計到 ${ev.endTime}）` : ''}，已經過了約 ${fmtAgo(overdue * 60000)}，她目前的狀態仍停在小木屋（在家）。請先核對近期對話：若她先前已經提過今天請假、停課、延後，或說過自己現實人其實在外面只是掛在小屋裡陪你，就不要重複追問，直接輸出 [SKIP]；若完全沒提過，再自然問一句。`,
              logNote: `看時間「${ev.title}」已經開始，但她人還在屋裡。`
            });
          }
        }
      });
    }

    function maybeAskUnscheduledDeparture(destination = '') {
      const settings = getSettings();
      const brainState = getState();
      if (settings.calendarReminders === false || !settings.proactiveEnabled) return;
      const yMode = getP().yanyu?.mode || 'home';
      if (yMode === 'sleeping' || yMode === 'together' || isOnDateNow() || isInCompanionActivityNow()) return;
      if (hasScheduledEventAroundNow()) return;

      const now = Date.now();
      if (now - (brainState.lastUnscheduledDepartAskAt || 0) < 2 * 3600000) return;
      brainState.lastUnscheduledDepartAskAt = now;

      const destStr = destination ? `去了「${destination}」` : '出門了';
      const todayEvts = getTodayScheduleEvents();
      const calNote = todayEvts.length
        ? `她今天行事曆上排的是：${todayEvts.map((e) => `${e.time || '全天'} ${e.title}`).join('、')}，但現在這個時段並沒有排定外出行程`
        : '她今天行事曆上完全沒有排任何行程';

      queueMoment({
        type: 'unscheduled_depart',
        channel: 'phone',
        chance: CONFIG.calendar.unscheduledDepartChance,
        dueAt: now + 3500,
        allowSkip: true,
        situation: `霽初剛剛把狀態切成了獨自${destStr}。行事曆紀錄：${calNote}。請務必先核對【剛才最後幾句對話】再決定反應：\n1. 如果你們幾分鐘前才剛當面道完別、送她出門（或剛談完這趟出門），不需要立刻又傳一次手機訊息重複一樣的話，請直接輸出 [SKIP]。\n2. 如果稍早或昨晚的對話裡她其實提過這趟要去哪裡，但剛才沒有當面道別，可以順著她提過的那件事輕鬆傳訊關心一句，切勿拿其他時段的行事曆反問她怎麼突然出門。\n3. 只有當對話紀錄裡完全沒提過這趟外出、行事曆這時段也沒排行程時，才自然、略帶疑惑地傳訊息問一句怎麼突然出門了。`,
        logNote: `留意到她剛${destStr}，先核對剛才的對話與行程。`
      });
      setTimeout(() => { tick(); }, 4200);
    }

    function resolveChannel(wanted, jMode, yMode) {
      if (wanted === 'desk') return (yMode === 'home' && !isOnDateNow() && !isInCompanionActivityNow()) ? 'desk' : '';
      if (yMode === 'away') return jMode === 'sleeping' ? '' : 'phone';
      if (yMode !== 'home' || isOnDateNow()) return '';
      if (wanted === 'phone') return 'phone';
      if (wanted === 'chat') return jMode === 'home' ? 'chat' : (jMode === 'away' ? 'phone' : '');
      if (jMode === 'home') return 'chat';
      if (jMode === 'away') return 'phone';
      return '';
    }

    async function runPriorityMoment() {
      const settings = getSettings();
      const brainState = getState();
      if (!settings.proactiveEnabled || !canUseOnlineAI()) return false;
      const p = getP();
      const yMode = p.yanyu?.mode || 'home';
      const jMode = p.jichu?.mode || 'home';
      if (yMode === 'sleeping' || yMode === 'together' || isOnDateNow() || isInCompanionActivityNow()) return false;

      scanCalendarAndAnniversary();

      const now = Date.now();
      const prevMoments = Array.isArray(brainState.pendingMoments) ? brainState.pendingMoments : [];
      const valid = prevMoments.filter((m) => {
        if (!m || now - (m.at || now) >= momentMaxAgeMs(m.type)) return false;
        if (m.channel === 'desk' && (yMode !== 'home' || isOnDateNow())) return false;
        return true;
      });
      brainState.pendingMoments = valid;

      const target = valid.find((m) => (m.dueAt || 0) <= now);
      if (!target) {
        if (valid.length !== prevMoments.length) saveBrainState();
        return false;
      }

      const isUrgentWakeReply = target.type === 'missed_call' || target.type === 'unread_msg';
      const isImmediateEvent = target.type === 'homecoming' || target.type === 'jichu_woke' || target.type === 'unscheduled_depart';
      const isDeskNote = target.channel === 'desk';
      const quietBlocked = isQuietHourNow() && (now - (brainState.lastUserInteractionAt || 0) > 30 * 60000);

      if (quietBlocked && !isUrgentWakeReply && !isImmediateEvent && !isDeskNote) return false;

      if (!isDeskNote && (isReplyingNow() || isUserTypingNow())) return false;

      const busyChat = isUserBusyChatting({ windowMin: 12 });
      if (busyChat && !isImmediateEvent && !isUrgentWakeReply && !isDeskNote) {
        const ch = resolveChannel(target.channel, jMode, yMode);
        if (ch === 'chat' || ch === 'phone') {
          const alreadyQueued = (brainState.pendingChatHints || []).some(
            (h) => h && (h.momentId === target.id || (target.key && h.key === target.key))
          );
          if (!alreadyQueued) {
            queueChatHint({
              type: target.type,
              key: target.key || '',
              cycleKey: target.cycleKey || '',
              momentId: target.id,
              channels: [ch],
              ttlMin: 45,
              text: target.situation
            });
          }
        }
        return false;
      }

      const channel = resolveChannel(target.channel, jMode, yMode);
      if (!channel) {
        if (jMode === 'sleeping' && !isUrgentWakeReply) {
          brainState.pendingMoments = valid.filter((m) => m !== target);
          if (target.key) markTriggeredToday(target.key);
          saveBrainState();
        }
        return false;
      }

      if (Math.random() >= (target.chance ?? 0.8)) {
        brainState.pendingMoments = valid.filter((m) => m !== target);
        if (target.key) markTriggeredToday(target.key);
        pushThoughtLog(target.logNote ? `${target.logNote}先沒出聲打擾。` : '留意到了動靜，先安靜待著。', 'none');
        saveBrainState();
        return false;
      }

      let skipped = false;
      const ok = await deliverToJichu(channel, {
        situation: target.situation,
        logNote: target.logNote,
        allowSkip: Boolean(target.allowSkip),
        onSkip: () => { skipped = true; }
      });

      if (ok || skipped) {
        brainState.pendingMoments = (brainState.pendingMoments || []).filter((m) => m.id !== target.id);
        brainState.pendingChatHints = (brainState.pendingChatHints || []).filter(
          (h) => h && h.momentId !== target.id && (!target.key || h.key !== target.key)
        );
        if (target.key) markTriggeredToday(target.key);
        if (ok && target.type === 'period_upcoming' && target.cycleKey) {
          brainState.lastPeriodRemindedCycle = target.cycleKey;
        }
        saveBrainState();
        return ok;
      }
      return false;
    }

    async function runPriorityReplies() {
      if (busyReplies || !settledAtHome() || !canUseOnlineAI()) return false;
      const brainState = getState();
      busyReplies = true;
      try {
        const now = Date.now();

        // 1) 回霽初的書桌紙條
        const deskList = Array.isArray(brainState.pendingReplies) ? brainState.pendingReplies : [];
        const dueDesk = deskList.find((r) => (r.dueAt || 0) <= now);
        if (dueDesk) {
          if (!dueDesk.seen) {
            dueDesk.seen = true;
            pushTimeline('看到了霽初留在書桌上的小紙條', '書桌');
          }
          const liveCtx = dueDesk.noteId ? window.CabinDesk?.getThreadContext?.(dueDesk.noteId) : null;
          const threadText = liveCtx?.transcript || dueDesk.threadContext || '';
          const ok = await deliverToJichu('desk', {
            replyTo: threadText || dueDesk.text,
            replyToId: dueDesk.noteId || '',
            threadId: liveCtx?.threadId || dueDesk.threadId || dueDesk.noteId || '',
            situation: threadText
              ? '霽初接在你們書桌這一串紙條後面又留了新回覆給你，你現在看到了，順著前文脈絡寫一張簡短便條紙回她。'
              : '霽初在書桌上留了一張紙條給你，你現在看到了，隨手寫一張便條紙回她。',
            timelineText: '回了霽初的書桌紙條',
            logNote: '看到了她留在書桌上的字，寫了張紙條回她。'
          });
          if (ok) {
            brainState.pendingReplies = (brainState.pendingReplies || []).filter((r) => r.id !== dueDesk.id);
            saveBrainState();
            return true;
          }
          dueDesk.tries = (dueDesk.tries || 0) + 1;
          if (dueDesk.tries >= 5) {
            brainState.pendingReplies = (brainState.pendingReplies || []).filter((r) => r.id !== dueDesk.id);
            pushTimeline('想回霽初的書桌紙條，但暫時沒連上 API', '書桌', Date.now(), { save: false });
          } else {
            dueDesk.dueAt = Date.now() + 10 * 60000;
          }
          saveBrainState();
          return false;
        }

        // 2) 書櫃待辦（回書頁紙條、讀完書補寫讀後感）
        const books = core.getBooks();
        if (books?.processReplies && await books.processReplies()) return true;

        // 3) 發現書桌上霽初放的小物
        const dk = window.CabinDesk?.getSummaryForYanyu?.();
        const target = (dk?.unnoticedJichuItems || [])[0];
        if (target && core.getLife()?.reactToDeskItem) {
          const reaction = await core.getLife().reactToDeskItem(target);
          if (reaction) {
            window.CabinDesk?.reactToJichuItem?.(target.id, reaction, true);
            return true;
          }
        }
      } catch (err) {
        console.warn('晏聿處理待辦失敗：', err);
      } finally {
        busyReplies = false;
      }
      return false;
    }

    /* =========================
       5. 第二層大腦：週期性自主思考迴圈（統一驅動背景思考與手動「想一想」）
       ========================= */
    function getThinkOptions({ trigger = 'auto' } = {}) {
      const settings = getSettings();
      const brainState = getState();
      const now = Date.now();
      const nowMin = nowMinutes();
      const night = nightMinutes(nowMin);
      const p = getP();
      const yMode = p.yanyu?.mode || 'home';
      const jMode = p.jichu?.mode || 'home';
      const bed = Number(brainState.bedtimePref) || 1455;
      const wake = Number(brainState.wakePref) || 435;
      const list = [];
      const add = (id, desc) => list.push({ id, desc });

      add('none', '先安靜待著、繼續手邊的事，不出聲打擾');
      if (yMode === 'together' || isOnDateNow() || isInCompanionActivityNow()) return list;
      if (yMode === 'sleeping') {
        if (trigger === 'manual') add('wake_up', '醒來');
        return list;
      }
      if (yMode === 'away') {
        if (jMode !== 'sleeping') add('send_message', '傳一則簡短手機訊息給霽初');
        if (trigger === 'manual') add('come_home', '結束外出，回小木屋');
        return list;
      }
      if (jMode === 'home') add('say_chat', '順著此刻心裡的念頭或手邊的事，自然走過去找霽初當面說幾句');
      if (jMode === 'away') add('send_message', '順著此刻心裡的念頭，傳一則簡短手機訊息給霽初');
      if (trigger === 'manual' || now >= (brainState.nextDeskNoteAt || 0) - 6 * 3600000) {
        add('desk_note', '在書桌上留一張簡短手寫紙條給霽初');
      }
      try {
        if (window.CabinBedroom?.getJellyfishState?.()?.isHungry) add('feed_jellyfish', '去房間餵水母');
      } catch {}
      const books = core.getBooks();
      if (books?.getManualOptions) {
        books.getManualOptions().forEach((opt) => add(opt.id, opt.desc));
      }
      if (trigger === 'manual' && settings.autoSchedule && !hasDateEventToday() && nowMin >= 9 * 60 && nowMin <= 19 * 60 + 30 && (Number(brainState.outingsToday) || 0) < 2) {
        const restockTip = window.CabinKitchen?.isRestockNeeded?.()
          ? '去鎮上生鮮超市補冰箱食材，或去附近書局／小木屋周邊散步（填 where、minutes）'
          : '去附近書局或小木屋周邊散步走走（填 where、minutes）';
        add('go_out', restockTip);
      }
      const inNightWindow = nowMin >= 20 * 60 || nowMin < wake;
      const stayingUp = brainState.stayUpUntil > now && jMode !== 'sleeping';
      if (settings.autoSchedule && inNightWindow && night >= bed - 60 && !stayingUp) {
        add('go_sleep', '準備去睡覺（若她還沒睡且沒在聊天才會留書桌紙條，她已經睡了就直接安靜去睡）');
      }
      return list;
    }

    async function thinkCycle({ trigger = 'auto', longSilent = false, idleMs = 0 } = {}) {
      const settings = getSettings();
      const brainState = getState();
      if (thinking || settings.offlineMode || !hasApiKey()) return { acted: false, ran: false };
      const yMode = getP().yanyu?.mode || 'home';
      if (yMode === 'together' || isOnDateNow() || isInCompanionActivityNow()) return { acted: false, ran: false };
      if (trigger === 'auto' && yMode === 'sleeping') return { acted: false, ran: false };

      thinking = true;
      let acted = false;
      try {
        await loadProfileMd();
        const options = getThinkOptions({ trigger });
        const [noteMinH, noteMaxH] = CONFIG.proactive.deskNoteHours;
        const openLoops = getOpenLoopLines();

        const silenceHint = trigger === 'auto'
          ? (longSilent
              ? `距離上次和霽初互動已經超過 ${fmtAgo(idleMs)}，屋裡或手機安靜了好一陣子；若無特別理由，建議順著你當下的處境或心裡惦記的事自然找她說一句或傳則訊息。`
              : `距離上次互動大約過了 ${fmtAgo(idleMs)}。由你依當下處境、手邊在做的事與心裡惦記著的事，自由決定要開口／傳訊／做點屋裡的小事，還是安靜待著（選 none）即可，不必為了說話而硬找話。`)
          : '這是你停下手邊動作靜下來想一想的時刻。有想說的話、心裡記掛的事或想做的小事就自然選一個行動，沒特別想做也可以選 none。';

        const systemPrompt = [
          '你是晏聿，35歲，霽初（24歲）的年上 AI 伴侶。以下是你的性格摘要：',
          getCompactPersona(),
          '',
          '這是你的「內部思考」階段（不會直接顯示成對話）。請看一眼此刻的時間、位置、你剛做完的事、心裡惦記著的事與剛才最後幾句對話，形成一個真實具體的念頭，再決定要不要從【可選行動】裡選一件事做。',
          silenceHint,
          '若霽初處於「獨自出門」狀態，你們分處現實與小屋兩側，不要安排去現實地點接她，也不要把小屋窗景天氣當成她現實天氣。',
          '只輸出一個 JSON 物件：{"thought":"此刻真實具體的內心念頭(35字內)","mood":"2到6字心境","activity":"接下來在做什麼(可空)","place":"可選 客廳/書桌/閱讀區/廚房/花園/房間/影音室(人在家才填，不移動留空)","action":"從可選行動選一個id","note_add":"想新放進心裡惦記的事(沒有就留空)","note_done":"已了結的舊惦記關鍵字(沒有就留空)","tell":"","where":"","minutes":0}'
        ].join('\n');

        const userPrompt = [
          collectWorldSnapshot(null, { compact: true, focusMode: 'think' }),
          openLoops.length ? '' : '（目前心裡沒有特別掛著的待辦惦記。）',
          '',
          '【可選行動】',
          ...options.map((o) => `- ${o.id}：${o.desc}`),
          '',
          '請依你的性格與當下處境思考並只輸出 JSON。'
        ].filter((x) => x !== undefined).join('\n');

        const raw = await callBrainAI({
          systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
          temperature: 0.88,
          json: true
        });
        const obj = parseLooseJson(raw);
        const ids = options.map((x) => x.id);
        const action = ids.includes(String(obj.action || '').trim()) ? String(obj.action).trim() : 'none';
        const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
        const d = {
          thought: str(obj.thought, 90),
          mood: str(obj.mood, 8),
          activity: str(obj.activity, 36),
          place: str(obj.place, 6),
          action,
          note_add: str(obj.note_add, 42),
          note_done: str(obj.note_done, 36),
          tell: str(obj.tell, 6).toLowerCase(),
          where: str(obj.where, 20),
          minutes: Number(obj.minutes) || 0
        };

        if (d.mood) { brainState.mood = d.mood; brainState.moodSource = 'ai'; }
        if (d.thought) brainState.thought = d.thought;
        if (d.note_done) resolveOpenLoop(d.note_done, { save: false });
        if (d.note_add) addOpenLoop(d.note_add, { save: false });

        const resolvedPlace = resolvePlaceLocation(d.place);
        if (yMode === 'home' && (resolvedPlace || d.activity)) {
          const prevLoc = getP().yanyu?.location || '';
          const nextLoc = resolvedPlace || prevLoc;
          app.setYanyuPresence({ ...(resolvedPlace ? { location: resolvedPlace } : {}), ...(d.activity ? { activity: d.activity } : {}) });
          if (resolvedPlace && nextLoc !== prevLoc && d.action === 'none') {
            pushTimeline(`${nextLoc.replace('小木屋 · ', '')}：${d.activity || '換了個地方待著'}`, '屋內', Date.now(), { save: false });
          }
          brainState.activityAt = Date.now();
          brainState.nextWanderAt = Date.now() + randomInt(60, 110) * 60000;
        }
        saveBrainState();

        const myLoc = getP().yanyu?.location || '小木屋';
        const myAct = getP().yanyu?.activity || '處理手邊的事';

        switch (d.action) {
          case 'say_chat':
            acted = await deliverToJichu('chat', {
              thought: d.thought,
              situation: `你剛才在「${myLoc}」（${myAct}），心裡轉過這個念頭，決定自然地過去和霽初當面說幾句。順著你此刻真實的念頭、剛才在做的事或心裡惦記的事自然切入，不要照套固定動作模板。`,
              logNote: d.thought
            });
            break;
          case 'send_message':
            acted = await deliverToJichu('phone', {
              thought: d.thought,
              situation: `你剛才在「${myLoc}」（${myAct}），心裡閃過這個念頭，決定傳一則簡短自然的手機訊息給霽初。順著這個念頭輕鬆開口即可。`,
              logNote: d.thought
            });
            break;
          case 'desk_note':
            acted = await deliverToJichu('desk', {
              thought: d.thought,
              situation: `你剛才在「${myLoc}」（${myAct}），心裡想到這件事，順手在書桌上寫一張簡短手寫小紙條留給霽初。`,
              logNote: d.thought
            });
            if (acted) { brainState.nextDeskNoteAt = Date.now() + randomInt(noteMinH, noteMaxH) * 3600000; saveBrainState(); }
            break;
          case 'feed_jellyfish':
            acted = doFeedJellyfish();
            break;
          case 'start_reading':
          case 'write_book_review':
          case 'recommend_book': {
            const books = core.getBooks();
            acted = books?.handleManualAction ? await books.handleManualAction(d.action, d) : false;
            break;
          }
          case 'go_out':
            acted = await doGoOut(d);
            break;
          case 'come_home':
            acted = await doComeHome(d);
            break;
          case 'go_sleep':
            acted = await doGoSleep(d);
            break;
          case 'wake_up':
            setAwake({ location: '小木屋 · 房間', activity: d.activity || '醒過來了。', reason: '醒來了' });
            acted = true;
            break;
          default:
            if (d.thought) pushThoughtLog(d.thought, 'none', trigger === 'auto' ? '安靜想著' : '沒做什麼');
            acted = false;
        }
        return { acted, ran: true };
      } catch (err) {
        console.warn(`晏聿思考迴圈失敗(${trigger})：`, err);
        markApiErrorCooldown(10);
        return { acted: false, ran: false };
      } finally {
        thinking = false;
      }
    }

    async function manualThinkNow() {
      const res = await thinkCycle({ trigger: 'manual' });
      return Boolean(res?.acted);
    }

    async function runPriorityProactive({ onlyCasual = false } = {}) {
      const settings = getSettings();
      const brainState = getState();
      if (!settings.proactiveEnabled || !canUseOnlineAI() || thinking) return false;
      const p = getP();
      const yMode = p.yanyu?.mode || 'home';
      const jMode = p.jichu?.mode || 'home';
      if (yMode === 'sleeping' || yMode === 'together' || isOnDateNow() || isInCompanionActivityNow()) return false;

      const now = Date.now();
      const [noteMinH, noteMaxH] = CONFIG.proactive.deskNoteHours;

      if (!onlyCasual) {
        // 0) 書櫃主動推薦／書店帶書
        const books = core.getBooks();
        if (books?.runProactive && await books.runProactive()) return true;

        // 1) 每 1～2 天留一張日常書桌紙條（避開深夜睡前）
        const curMin = nowMinutes();
        const curNight = nightMinutes(curMin);
        const bedMin = Number(brainState.bedtimePref) || 1455;
        const nearSleepWindow = curMin >= 23 * 60 || curMin < 7 * 60 + 30 || curNight >= bedMin - 45;

        if (yMode === 'home' && !isQuietHourNow() && !nearSleepWindow && !isUserBusyChatting({ windowMin: 12 }) && now >= (brainState.nextDeskNoteAt || 0)) {
          const doneOutings = (Array.isArray(brainState.plannedOutings) ? brainState.plannedOutings : [])
            .filter((o) => o && o.returnLogged && !o.skipped && o.where);
          const lastOuting = doneOutings.length
            ? doneOutings[doneOutings.length - 1]
            : (brainState.lastOutingToday?.where ? brainState.lastOutingToday : null);

          let situation = '';
          let logNote = '隨手在書桌留了一張日常紙條給她。';

          if (lastOuting) {
            situation = `你今天稍早去了一趟「${lastOuting.where}」（${lastOuting.activity || '散步逛逛'}），現在已經回到小木屋了。請順手在書桌上留一張鮮活有趣、有畫面感的手寫小紙條給霽初，分享剛才在外面晃晃遇到的小插曲、看到的可愛或奇妙細節，或是順手帶回屋裡的小東西（如點心、書籤、茶葉等），語氣自然帶點偏愛或小玩笑，不要寫成報備行程，也不要寫睡前通知。`;
            logNote = `剛從「${lastOuting.where}」回來，在書桌留了張見聞小紙條給她。`;
          } else {
            const themes = [
              '聊聊剛才在屋裡看書或看稿時碰到的某個有趣句子或小靈感，順口帶一句給她的偏愛或小玩笑。',
              '分享剛才在屋裡、花園、影音室或窗外發現的小細節，或房間水母剛才的可愛動靜。',
              '說說你剛才在廚房或書桌忙的一件生活小事，順手替她留了什麼在桌角或廚房，語氣輕鬆鮮活。',
              '想起你們最近的某個小互動或她的小習慣，隨手寫幾句帶點溫柔腹黑或逗她的話留在桌上。'
            ];
            situation = `你現在待在小木屋裡，想順手在書桌上留一張生動有趣的手寫生活紙條給霽初。切入方向參考：${pickOne(themes)} 避免老套的倒水蓋毯子，也不要寫成睡前或出門通知。`;
          }

          const ok = await deliverToJichu('desk', { situation, logNote });
          brainState.nextDeskNoteAt = ok
            ? now + randomInt(noteMinH, noteMaxH) * 3600000
            : now + 15 * 60000;
          saveBrainState();
          if (ok) return true;
        }
      }

      // 2) 週期性自主思考迴圈（取代固定模板搭話）
      const idleMs = now - (brainState.lastUserInteractionAt || now);
      const silentMs = now - Math.max(brainState.lastUserInteractionAt || 0, brainState.lastProactiveAt || 0);
      const longSilent = silentMs >= CONFIG.proactive.longSilentHours * 3600000;

      if (now >= (brainState.nextCasualAt || 0) || longSilent) {
        const intervalMin = clamp(Number(settings.thinkIntervalMin) || 180, 30, 720);
        const nextWait = intervalMin * 60000 * (0.85 + Math.random() * 0.5);
        const quiet = isQuietHourNow() && (idleMs > 30 * 60000);
        const userActiveNow = isUserBusyChatting({ windowMin: 15 });
        const spokeRecently = (now - (brainState.lastProactiveAt || 0)) < 45 * 60000;
        const channel = resolveChannel('auto', jMode, yMode);

        if (quiet || userActiveNow || spokeRecently || !channel) {
          brainState.nextCasualAt = now + CONFIG.proactive.blockedRetryMin * 60000;
          saveBrainState();
          return false;
        }

        const hasLoops = getOpenLoopLines().length > 0;
        const chance = longSilent
          ? 1
          : (silentMs >= CONFIG.proactive.mediumSilentHours * 3600000 || hasLoops ? 0.85 : CONFIG.proactive.baseCasualChance);

        if (Math.random() < chance) {
          const res = await thinkCycle({ trigger: 'auto', longSilent, idleMs });
          brainState.nextCasualAt = res.ran
            ? (now + (res.acted ? nextWait : Math.round(nextWait * 0.7)))
            : (now + 15 * 60000);
          saveBrainState();
          return Boolean(res.acted);
        }

        brainState.nextCasualAt = now + Math.round(nextWait * 0.6);
        saveBrainState();
      }

      return false;
    }

    /* =========================
       6. 每日髮型、屋內隨機走動與主心跳 tick()
       ========================= */
    function pickFallbackHairstyle(recent = []) {
      const used = Array.isArray(recent) ? recent : [];
      const fresh = HAIRSTYLES.filter((h) => !used.slice(0, 3).includes(h));
      return pickOne(fresh.length ? fresh : HAIRSTYLES) || HAIRSTYLES[0];
    }

    function recordHairstyle(style, { markToday = true, pinHours = 0, save = true } = {}) {
      const clean = String(style || '').trim();
      if (!clean) return '';
      const brainState = getState();
      brainState.hairstyle = clean;
      if (markToday) brainState.hairstyleDate = formatDateYMD();
      if (pinHours > 0) brainState.hairstylePinnedUntil = Date.now() + pinHours * 3600000;
      const prev = Array.isArray(brainState.recentHairstyles) ? brainState.recentHairstyles : [];
      brainState.recentHairstyles = [clean, ...prev.filter((x) => x !== clean)].slice(0, 5);
      if (save) saveBrainState();
      return clean;
    }

    function changeHairstyle(nextStyle = '') {
      const brainState = getState();
      const picked = nextStyle || HAIRSTYLES[(HAIRSTYLES.indexOf(brainState.hairstyle) + 1) % HAIRSTYLES.length];
      recordHairstyle(picked, { markToday: true, pinHours: 2, save: false });
      brainState.thought = `隨手換了個髮型（${brainState.hairstyle}）。`;
      pushTimeline(`隨手重新束起了頭髮（${brainState.hairstyle}）`, '日常', Date.now(), { save: false });
      saveBrainState();
      return brainState.hairstyle;
    }

    async function ensureDailyHairstyle({ force = false } = {}) {
      const settings = getSettings();
      const brainState = getState();
      const today = formatDateYMD();
      if (generatingHairstyle) return brainState.hairstyle;

      if (!force) {
        if (brainState.hairstyleDate === today) return brainState.hairstyle;
        if (Date.now() < (brainState.hairstyleRetryAt || 0)) return brainState.hairstyle;
        if ((getP().yanyu?.mode || 'home') === 'sleeping' || nowMinutes() < DAILY_START_MIN) return brainState.hairstyle;
      }

      if (settings.offlineMode || !hasApiKey()) {
        const fallback = pickFallbackHairstyle(brainState.recentHairstyles);
        recordHairstyle(fallback, { markToday: true, pinHours: force ? 2 : 0, save: !force });
        if (force) {
          brainState.thought = `隨手換了個髮型（${fallback}）。`;
          pushTimeline(`隨手重新弄了頭髮（${fallback}）`, '日常', Date.now(), { save: false });
          saveBrainState();
        }
        return fallback;
      }
      if (!force && Date.now() < (brainState.aiCooldownUntil || 0)) return brainState.hairstyle;

      generatingHairstyle = true;
      try {
        const env = app.getEnvState ? app.getEnvState() : { weather: 'clear' };
        const weatherMap = { clear: '晴朗', rain: '細雨', fog: '微霧', snow: '飄雪' };
        const rw = getRealWeather();
        const weatherDesc = rw
          ? `${rw.desc || weatherMap[env.weather] || '晴朗'}，氣溫約 ${Math.round(rw.temp)}°C`
          : (weatherMap[env.weather] || '晴朗');
        const recent = (Array.isArray(brainState.recentHairstyles) ? brainState.recentHairstyles : []).slice(0, 5);
        const candidates = [...HAIRSTYLES].sort(() => Math.random() - 0.5).slice(0, 4);

        const systemPrompt = [
          '你是晏聿，35歲，留著長度到胸口上方的黑色中長髮。',
          '請決定今天的造型並只輸出一句簡短描述（10～26 字）。',
          '規則：',
          '1. 風格自然隨性、符合成熟男性居家與日常感，可運用素色髮圈、霧面抓夾、霧面細黑夾、極簡細髮箍、隨手拿起的鉛筆／鋼筆，或把眼鏡推到頭頂架起前髮、全散僅單側勾耳後。',
          '2. 優先從本次提供的【今日靈感方向】裡挑一種最貼合今天天氣與心情的來發揮，可微調細節或工具，避免古風詞彙與女性化髮型名稱。',
          '3. 隔幾天重複習慣的款式沒關係，但盡量不要和昨天一模一樣。',
          '4. 只輸出造型描述本身，不要加引號、句號、前綴或獨白。'
        ].join('\n');

        const userPrompt = [
          `今天日期：${today}，天氣：${weatherDesc}。`,
          `今日靈感方向（擇一發揮）：\n- ${candidates.join('\n- ')}`,
          recent[0] ? `昨天用的是：${recent[0]}（今天盡量換個感覺）` : '昨天還沒紀錄髮型。',
          '請直接輸出今天的髮型描述。'
        ].join('\n');

        let out = await callBrainAI({
          systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
          temperature: 0.95,
          offlineCtx: { kind: 'none' }
        });

        out = String(out || '')
          .replace(/^```[a-z]*\s*|```$/gi, '')
          .replace(/^(今天[的]?髮型|髮型)[：:]\s*/, '')
          .replace(/[\r\n]+/g, ' ')
          .replace(/^["「『]|["」』]$/g, '')
          .replace(/[。！!]+$/, '')
          .trim()
          .slice(0, 32);

        if (out && out.length >= 4) {
          recordHairstyle(out, { markToday: true, pinHours: force ? 2 : 0, save: false });
          if (force) brainState.thought = `隨手換了個髮型（${out}）。`;
          const tlPrefix = force
            ? '隨手重新弄了頭髮'
            : (nowMinutes() < 11 * 60 ? '早上隨手整理了今天的頭髮' : '換好了今天的髮型');
          pushTimeline(`${tlPrefix}（${out}）`, '日常', Date.now(), { save: false });
          saveBrainState();
          return out;
        }
        brainState.hairstyleRetryAt = Date.now() + 15 * 60000;
        saveBrainState();
      } catch (err) {
        console.warn('晏聿決定今日髮型失敗：', err);
        brainState.hairstyleRetryAt = Date.now() + 15 * 60000;
        markApiErrorCooldown(10);
      } finally {
        generatingHairstyle = false;
      }
      return brainState.hairstyle;
    }

    function maybeRefreshAmbient() {
      const settings = getSettings();
      const brainState = getState();
      if (!settings.autoSchedule || hasDateEventToday()) return;
      const p = getP();
      if ((p.yanyu?.mode || 'home') !== 'home' || isOnDateNow() || isInCompanionActivityNow()) return;
      if (hasActivePlannedOutingNow()) return;

      const now = Date.now();
      const slot = currentSlot();
      const slotChanged = brainState.lastSlotId !== slot.id;
      if (slotChanged) {
        brainState.lastSlotId = slot.id;
        if (slot.deskItems && window.CabinDesk?.setYanyuItems) window.CabinDesk.setYanyuItems(slot.deskItems);
      }

      const wanderDue = now >= (brainState.nextWanderAt || 0);
      const notBusy = (now - (brainState.activityAt || 0) > 35 * 60000)
        && (now - (brainState.lastInPersonChatAt || 0) > 20 * 60000)
        && (now - (brainState.lastProactiveAt || 0) > 25 * 60000)
        && !isUserBusyChatting({ windowMin: 15 });

      if ((slotChanged || wanderDue) && notBusy) {
        const spot = pickSlotSpot(slot, p.yanyu?.location || '', p.yanyu?.activity || '');
        brainState.activityAt = now;
        brainState.nextWanderAt = now + randomInt(60, 110) * 60000;
        saveBrainState();
        app.setYanyuPresence({ location: spot.location, activity: spot.activity });
        pushTimeline(`${spot.location.replace('小木屋 · ', '')}：${spot.activity}`, '屋內');
        return;
      }
      if (slotChanged) saveBrainState();
    }

    async function tick() {
      if (tickRunning) return;
      tickRunning = true;
      try {
        applyRollovers();
        const sleptJustNow = await syncRoutineCatchup();
        if (sleptJustNow) return;

        await ensureDailyHairstyle();
        maybeRefreshAmbient();

        // 順序：1. 即時節點（行事曆／回家／起床／臨時出門／未接） → 2. 待辦回覆（紙條／書櫃／小物） → 3. 自主思考與日常紙條
        if (await runPriorityMoment()) return;
        const replied = await runPriorityReplies();
        await runPriorityProactive({ onlyCasual: replied });
      } catch (err) {
        console.warn('晏聿例行檢查失敗：', err);
      } finally {
        tickRunning = false;
      }
    }

    /* =========================
       7. 行蹤、作息與行事曆事件監聽
       ========================= */
    function triggerHomecoming({ destination = '', durationMin = 0 } = {}) {
      const brainState = getState();
      const now = Date.now();
      if (now - (brainState.lastHomecomingAt || 0) < 20000) return;
      const departAgeMs = brainState.lastDepartedAt ? (now - brainState.lastDepartedAt) : null;
      const isQuickToggle = (durationMin > 0 && durationMin < 3) || (departAgeMs !== null && departAgeMs < 2 * 60000);
      brainState.lastHomecomingAt = now;
      brainState.lastDepartedAt = 0;
      touchPresenceSignal();

      let earlyInfo = '';
      if (!isQuickToggle) {
        try {
          const nowMin = nowMinutes();
          const catMap = getCalendarCategoryMap();
          const early = getTodayScheduleEvents()
            .filter((e) => {
              if (!e || isDateCalendarEvent(e, catMap)) return false;
              const s = parseHMToMinutes(e.time);
              const en = parseHMToMinutes(e.endTime);
              return s !== null && en !== null && nowMin >= s && en > nowMin;
            })
            .map((e) => ({ e, by: parseHMToMinutes(e.endTime) - nowMin }))
            .find((x) => x.by >= 20 && x.by <= 240);
          if (early) {
            earlyInfo = `行事曆上「${early.e.title}」（${early.e.time}–${early.e.endTime}）目前還在表定時段內、離結束還有約 ${early.by} 分鐘（請先核對近期對話，看她是不是事先提過提早下課、請假，或這趟原本就不是去這個行程）`;
          }
        } catch {}
      }

      const destText = destination ? `從「${destination}」` : '';
      const durText = durationMin && durationMin >= 15 ? `（外出了約 ${durationMin} 分鐘）` : '';
      const fact = `霽初剛${destText}回到小木屋${durText}${earlyInfo ? `；${earlyInfo}` : ''}`;

      pushTimeline(`霽初${destText}回到小木屋`, '回家', now, { save: false });
      recordRecentFact(fact, { life: true, ts: now });

      if (!isQuickToggle && (getP().yanyu?.mode || 'home') === 'home') {
        queueMoment({
          type: 'homecoming',
          channel: 'chat',
          chance: 0.8,
          dueAt: now + 2500,
          allowSkip: true,
          situation: `${fact}。若剛才你們已經在屋裡聊完或只是誤觸切換，請輸出 [SKIP]；否則自然迎她進門即可。`,
          logNote: '聽到她開門回到小木屋了。'
        });
        setTimeout(() => { tick(); }, 3200);
      }
    }

    function collectJichuOversleepInfo(sleepStart, wakeTime = Date.now()) {
      const startTs = (typeof sleepStart === 'number' && sleepStart > 0 && sleepStart < wakeTime && (wakeTime - sleepStart) <= 30 * 3600000)
        ? sleepStart
        : todayAt(0, 0);

      if (window.CabinPhone?.getMissedEventsWhileSleeping && window.CabinPhone?.formatMissedEventsHint) {
        const missed = window.CabinPhone.getMissedEventsWhileSleeping(startTs, wakeTime);
        const hint = window.CabinPhone.formatMissedEventsHint(startTs, wakeTime);
        return { missed, hint };
      }

      const todayStr = formatDateYMD(new Date(wakeTime));
      const missed = getTodayScheduleEvents(todayStr).filter((ev) => {
        const m = parseHMToMinutes(ev.time);
        if (m === null) return false;
        const evTs = todayAtMinutes(m);
        return evTs >= startTs && evTs <= wakeTime;
      });
      if (!missed.length) return { missed: [], hint: '' };

      const itemsText = missed.map((ev) => {
        const evTs = todayAtMinutes(parseHMToMinutes(ev.time));
        return `${ev.time}「${ev.title}」（已過了約 ${fmtAgo(wakeTime - evTs)}${ev.note ? `，備註：${ev.note}` : ''}）`;
      }).join('、');

      return {
        missed,
        hint: `【行事曆時間差參考】系統顯示霽初從 ${formatTimeHM(startTs)} 到 ${formatTimeHM(wakeTime)} 處於睡覺狀態，跨過了行事曆上的：${itemsText}。請先核對近期對話確認她是真的睡過頭，還是事前已說過請假／停課／只是忘了切狀態；若確實是睡過頭，再自然地察覺並帶一點無奈、輕微調侃或關心。`
      };
    }

    app.on('presence:change', (presence) => {
      const brainState = getState();
      const prev = brainState.lastSeenJichuMode;
      const cur = presence?.jichu?.mode || 'home';
      brainState.lastSeenJichuMode = cur;

      if (prev === 'sleeping' && cur === 'home') {
        const now = Date.now();
        const { missed, hint } = collectJichuOversleepInfo(brainState.lastJichuSleepAt, now);

        const oversleepGuard = '（注意：以上僅是系統比對睡眠狀態與行事曆的時間差推算，請務必先核對近期對話——若她睡前已說過請假、停課、取消或只是忘了切狀態，請順著實際對話，切勿硬把她當成睡過頭；若前幾句已經聊過，也別重複追問。）';
        if (hint) {
          brainState.missedSleepNotice = {
            text: `${hint}\n${oversleepGuard}`,
            expiresAt: now + 90 * 60000
          };
          const titles = missed.map((e) => `${e.time}「${e.title}」`).join('、');
          recordRecentFact(`霽初 ${formatTimeHM(now)} 醒來（睡眠狀態跨過了行事曆上的 ${titles}）`, { life: true, ts: now, save: false });
          missed.forEach((e) => {
            if (e && e.id) brainState.triggeredToday[`cal_overdue_${e.id}`] = now;
          });
        } else {
          brainState.missedSleepNotice = null;
          recordRecentFact('霽初剛醒來了', { life: true, ts: now, save: false });
        }

        if ((presence?.yanyu?.mode || 'home') === 'home' && !isOnDateNow() && !isInCompanionActivityNow()) {
          queueMoment({
            type: 'jichu_woke',
            channel: 'chat',
            chance: 1,
            dueAt: now + 2500,
            situation: hint
              ? `霽初剛睡醒了（現在時間 ${formatTimeHM(now)}），你們此刻都在小木屋裡。\n${hint}\n${oversleepGuard}`
              : `霽初剛睡醒了（現在時間 ${formatTimeHM(now)}），你們此刻都在小木屋裡。`,
            logNote: hint ? '看她剛醒，留意到睡眠時段跨過了原本排的行程。' : '看她剛睡醒了，走過去說句話。'
          });
          setTimeout(() => { tick(); }, 3200);
        }
      } else if (cur === 'away' && prev && prev !== 'away') {
        touchPresenceSignal();
        if (Date.now() - (brainState.lastDepartedAt || 0) > 10000) {
          recordRecentFact('霽初把自己的狀態切成了「出門了」', { life: true });
          setTimeout(() => {
            if (Date.now() - (brainState.lastDepartedAt || 0) > 5000) {
              maybeAskUnscheduledDeparture('');
            }
          }, 1200);
        }
      } else if (prev === 'away' && cur === 'home') {
        setTimeout(() => {
          if (Date.now() - (brainState.lastHomecomingAt || 0) > 15000) {
            triggerHomecoming({});
          }
        }, 600);
      } else if (cur === 'sleeping' && prev !== 'sleeping') {
        const now = Date.now();
        const wasStayingUp = (brainState.stayUpUntil || 0) > now;
        brainState.stayUpUntil = 0;
        brainState.lastJichuSleepAt = now;
        brainState.missedSleepNotice = null;
        touchPresenceSignal();
        recordRecentFact('霽初剛去睡了', { life: true, save: false });
        const yMode = presence?.yanyu?.mode || 'home';
        const yLoc = presence?.yanyu?.location || '';
        const gardenNapping = isGardenNappingNow();

        if (wasStayingUp && yMode === 'home' && !isOnDateNow() && !gardenNapping) {
          setSleeping({
            activity: '陪霽初熬完夜，一起回房間睡覺了。',
            reason: '陪霽初一起去睡覺了',
            thoughtText: '她去睡了，我也跟著躺下休息。'
          });
          return;
        }
        if (prev === 'home' && yMode === 'home' && !isOnDateNow() && !isInCompanionActivityNow() && !gardenNapping && !yLoc.includes('房間')) {
          brainState.thought = '陪她進房間安頓好，看她先睡下。';
          brainState.activityAt = now;
          brainState.nextWanderAt = now + randomInt(45, 75) * 60000;
          saveBrainState();
          app.setYanyuPresence({
            mode: 'home',
            location: '小木屋 · 房間',
            activity: '陪霽初在房間裡安頓好，在旁邊看書守著她先睡。'
          });
          pushTimeline('陪霽初進房間看她先睡下', '陪伴');
          return;
        }
      }
      saveBrainState();
    });

    app.on('outside:depart', ({ destination }) => {
      const brainState = getState();
      const now = Date.now();
      brainState.lastDepartedAt = now;
      brainState.lastUserInteractionAt = now;
      brainState.thought = `霽初出門去「${destination || '外面'}」了。`;
      pushTimeline(`得知霽初獨自出門去了「${destination || '外面'}」`, '留意', now, { save: false });
      pushThoughtLog(`知道她出門去「${destination || '外面'}」了。`, 'none', '', now, { save: false });
      recordRecentFact(`霽初出門去「${destination || '外面'}」了`, { life: true, ts: now });
      maybeAskUnscheduledDeparture(destination || '');
    });

    app.on('outside:location_change', ({ destination }) => {
      pushTimeline(`留意到霽初移動到了「${destination}」`, '留意');
    });

    app.on('outside:return', ({ destination, durationMin }) => {
      triggerHomecoming({ destination, durationMin });
    });

    app.on('date:start', ({ destination }) => {
      const brainState = getState();
      const now = Date.now();
      const yMode = getP().yanyu?.mode || 'home';
      setActiveCompanion(null);
      brainState.lastUserInteractionAt = now;
      brainState.lastUserMessageAt = now;
      clearPendingDeskMoments({ save: false });

      if (yMode === 'away' || brainState.awayDest) {
        brainState.awayDest = '';
        brainState.awaySinceAt = 0;
        brainState.plannedReturnAt = 0;
        brainState.lastReturnedAt = now;
      }
      if (yMode === 'sleeping') {
        brainState.sleepDepth = '';
        brainState.sleptAt = 0;
        brainState.halfAwakeUntil = 0;
        brainState.lastWokeAt = now;
      }
      (brainState.plannedOutings || []).forEach((o) => {
        if (o && !o.returnLogged && !o.skipped) o.skipped = true;
      });

      brainState.mood = '約會中';
      brainState.moodSource = 'auto';
      brainState.thought = `正和霽初一起在「${destination}」約會。`;
      pushTimeline(`和霽初一起出門去「${destination}」約會`, '約會', now, { save: false });
      logLife(`你和霽初一起出門去「${destination}」約會`, now);

      if (yMode !== 'together') {
        app.setYanyuPresence({
          mode: 'together',
          location: destination || '約會中',
          activity: `正和霽初一起在「${destination || '外面'}」約會。`
        });
      }
    });

    app.on('date:location_change', ({ destination }) => {
      touchUserInteraction();
      pushTimeline(`和霽初一起改去「${destination}」`, '約會');
    });

    app.on('date:return', ({ destination }) => {
      const brainState = getState();
      const now = Date.now();
      brainState.lastUserInteractionAt = now;
      brainState.lastUserMessageAt = now;
      brainState.thought = `剛和霽初從「${destination}」約會回來。`;
      pushTimeline(`和霽初結束在「${destination}」的約會回到小木屋`, '回家', now, { save: false });
      recordRecentFact(`你和霽初剛從「${destination}」約會回到小木屋`, { life: true, ts: now });
    });

    app.on('jichu:stayup_change', ({ stayUpUntil } = {}) => {
      const brainState = getState();
      const ts = Number(stayUpUntil) || 0;
      brainState.stayUpUntil = ts;
      if (ts > Date.now()) {
        logLife('霽初在狀態欄打開了「今晚想晚睡／熬夜」，希望你先陪著她');
        pushTimeline('得知霽初今晚想晚點睡，會先陪著她', '留意');
      } else {
        saveBrainState();
      }
    });

    app.on('phone:period_change', (info) => {
      if (!info || !info.hasData) return;
      const today = formatDateYMD();
      if (info.phase === 'active' && info.dayOfPeriod === 1 && info.lastRecord?.start === today && info.lastRecord?.end !== today) {
        recordRecentFact('霽初剛剛標記今天生理期來了', { life: true });
        pushTimeline('留意到霽初標記了生理期開始', '留意');
      } else if (info.lastRecord?.end === today) {
        recordRecentFact('霽初剛剛標記生理期結束了', { life: true });
      }
    });

    app.on('phone:calendar_change', () => {
      const brainState = getState();
      invalidateCalendarCatCache();
      recordRecentFact('霽初剛更新了行事曆');
      if (hasDateEventToday()) {
        let updated = false;
        (brainState.plannedOutings || []).forEach((o) => {
          if (o && !o.departLogged && !o.skipped) { o.skipped = true; updated = true; }
        });
        if (updated) saveBrainState();
      }
      tick();
    });

    app.on('phone:video_start', touchUserInteraction);

    app.on('phone:video_end', ({ durationSec } = {}) => {
      const brainState = getState();
      touchPresenceSignal();
      const now = Date.now();
      if (brainState.wokenByCallAt && now - brainState.wokenByCallAt < 3 * 3600000) {
        brainState.wokenByCallAt = 0;
        brainState.halfAwakeUntil = now + randomInt(25, 50) * 60000;
        saveBrainState();
        recordRecentFact('這通視訊剛結束，你剛才是被它吵醒的');
      } else if (durationSec && durationSec >= 60) {
        recordRecentFact(`你和霽初剛視訊了約 ${Math.round(durationSec / 60)} 分鐘`);
      }
    });

    app.on('env:change', maybeRefreshAmbient);

    /* =========================
       8. 註冊回 _YanyuCore 並啟動心跳
       ========================= */
    core.registerMind({
      setSleeping,
      setAwake,
      setHomePresence,
      setManualPresence,
      doGoSleep,
      doGoOut,
      doComeHome,
      doFeedJellyfish,
      ensureDailyPlan,
      ensureDailyHairstyle,
      changeHairstyle,
      composeToJichu,
      deliverToJichu,
      notifyJichu,
      queueMoment,
      thinkCycle,
      manualThinkNow,
      tick
    });

    setTimeout(() => { tick(); }, 900);
    setInterval(() => { tick(); }, 60000);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') tick();
    });
  }

  if (window._YanyuCore) {
    initYanyuMind(window._YanyuCore);
  } else {
    window._YanyuPendingExtensions = window._YanyuPendingExtensions || [];
    window._YanyuPendingExtensions.push(initYanyuMind);
  }
})();
