(() => {
  'use strict';

  function registerSpacesExtension(core) {
    if (!core || !core.app) return;
    const {
      app,
      getP,
      isOnDateNow,
      recordRecentFact,
      pushTimeline,
      pushThoughtLog,
      saveBrainState,
      formatTimeHM
    } = core;

    /* =========================
       1. 收集花園與閣樓的即時狀態，餵給晏聿的大腦（collectWorldSnapshot）
       ========================= */
    function getSpacesSnapshotLines() {
      const lines = [];
      const now = Date.now();

      // 花園狀態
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

      // 閣樓影音室狀態
      try {
        const a = window.CabinAttic?.getState?.();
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
          if (a.monthlyPick?.title) {
            lines.push(`你這個月（${a.monthlyPick.monthKey || '本月'}）為閣樓選的精選作品是《${a.monthlyPick.title}》。`);
          }
        }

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
      } catch {}

      return lines;
    }

    /* =========================
       2. 花園事件監聽（記錄日常、不打斷活動）
       ========================= */
    app.on('garden:flower_touch', (ev) => {
      if (!ev || !ev.flowerName) return;
      recordRecentFact(`霽初在花園碰了「${ev.flowerName}」`, { life: false });
    });

    app.on('garden:reading_start', ({ activity } = {}) => {
      const act = activity || '一起讀書';
      const yMode = getP().yanyu?.mode || 'home';
      if (yMode === 'home' && !isOnDateNow()) {
        app.setYanyuPresence({
          location: '小木屋 · 花園',
          activity: `陪著霽初在花園吊椅上「${act}」。`
        });
      }
      pushTimeline(`在花園吊椅陪霽初「${act}」`, '陪伴');
      recordRecentFact(`霽初到花園吊椅上「${act}」`, { life: true });
    });

    app.on('garden:reading_end', ({ activity, durationMinutes } = {}) => {
      const act = activity || '看書';
      const dur = durationMinutes ? `（約 ${durationMinutes} 分鐘）` : '';
      pushTimeline(`結束花園吊椅的「${act}」${dur}`, '陪伴');
      recordRecentFact(`剛結束花園吊椅的「${act}」${dur}`, { life: false });
    });

    app.on('garden:nap_start', ({ alarmTime } = {}) => {
      const msg = alarmTime ? `鬧鐘設在 ${alarmTime}` : '沒設鬧鐘';
      pushTimeline(`霽初在花園吊椅開始小睡（${msg}）`, '留意');
      recordRecentFact(`霽初在花園吊椅上開始小睡（${msg}）`, { life: true });
    });

    app.on('garden:nap_end', ({ durationMinutes, wakeReason } = {}) => {
      const dur = durationMinutes ? `約 ${durationMinutes} 分鐘` : '一會兒';
      const how = wakeReason === 'alarm' ? '被鬧鐘叫醒了' : '自己醒來了';
      pushTimeline(`霽初結束花園吊椅小睡（睡了 ${dur}，${how}）`, '留意');
      recordRecentFact(`霽初剛從花園吊椅小睡醒來（睡了 ${dur}，${how}）`, { life: true });
    });

    app.on('garden:carried_to_bedroom', (note) => {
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

    /* =========================
       3. 閣樓影音室事件監聽
       ========================= */
    app.on('attic:session_start', ({ modeLabel, title } = {}) => {
      const label = modeLabel || '看東西';
      const t = title ? `《${title}》` : '';
      pushTimeline(`在二樓閣樓陪霽初一起${label}${t}`, '陪伴');
      recordRecentFact(`你和霽初正在二樓閣樓一起${label}${t}`, { life: true });
    });

    app.on('attic:session_end', ({ modeLabel, title, durationMinutes } = {}) => {
      const label = modeLabel || '看東西';
      const t = title ? `《${title}》` : '';
      const dur = durationMinutes ? `（約 ${durationMinutes} 分鐘）` : '';
      pushTimeline(`結束閣樓的${label}${t}${dur}`, '陪伴');
      recordRecentFact(`剛結束在二樓閣樓的${label}${t}${dur}`, { life: false });
    });

    app.on('attic:cozy_action', ({ label, line, title } = {}) => {
      if (!label) return;
      const t = title ? `（${title}）` : '';
      recordRecentFact(`在閣樓裡${label}${t}：${line || ''}`, { life: false });
    });

    /* =========================
       4. 註冊給 _YanyuCore 使用
       ========================= */
    if (typeof core.registerSpaces === 'function') {
      core.registerSpaces({
        getSnapshotLines: getSpacesSnapshotLines
      });
    }
  }

  if (window._YanyuCore) {
    registerSpacesExtension(window._YanyuCore);
  } else {
    window._YanyuPendingExtensions = window._YanyuPendingExtensions || [];
    window._YanyuPendingExtensions.push(registerSpacesExtension);
  }
})();
