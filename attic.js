(() => {
  'use strict';

  const app = window.CabinApp;
  if (!app) {
    console.warn('attic.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 常數、預設設定與狀態讀寫
     ========================= */
  const MODULE_NAME = 'attic';
  const CFG_KEY = 'cabin_attic_config';
  const STATE_KEY = 'cabin_attic_state';
  const LISTS_KEY = 'cabin_attic_lists';
  const PICK_KEY = 'cabin_attic_monthly_picks';
  const BG_DB_KEY = 'attic_bg_blob';
  const SCREEN_BG_DB_KEY = 'attic_screen_bg_blob';
  const COVER_DB_PREFIX = 'attic_movie_cover_';
  const STYLE_ID = 'cabin-attic-styles';

  const MODE_META = {
    anime: { label: '追動漫', verb: '看動漫', placeholder: '例如：葬送的芙莉蓮、排球少年...' },
    movie: { label: '看電影', verb: '看電影', placeholder: '例如：絕命終結站、星際效應...' },
    game:  { label: '打遊戲', verb: '打遊戲', placeholder: '例如：薩爾達傳說、雙人成行...' }
  };

  const COZY_ACTIONS = [
    {
      id: 'snack',
      icon: '🍿',
      label: '拿零食',
      lines: [
        '抓了一小把爆米花，順手把碗往他那邊推過去一點。',
        '拆了桌上的點心，趁畫面切換的時候塞了一塊到他手邊。',
        '一邊盯著螢幕一邊伸手摸洋芋片，差點跟他的手指撞在一起。'
      ]
    },
    {
      id: 'drink',
      icon: '☕',
      label: '遞熱飲',
      lines: [
        '端起矮桌上溫熱的馬克杯抿了一口，又把另一杯推到他面前。',
        '替彼此續了點熱茶，杯口冒出來的暖氣把閣樓烘得更舒服了。',
        '把手心貼在溫熱的杯壁上取暖，順便提醒他茶快涼了。'
      ]
    },
    {
      id: 'cuddle',
      icon: '🧣',
      label: '貼貼蓋毯',
      lines: [
        '把針織毛毯拉高蓋過膝蓋，悄悄往他肩膀那邊靠過去一點。',
        '往懶人骨頭深處窩進去，順手把毛毯另一角分給身邊的他。',
        '調整了個最舒服的姿勢靠著他，閣樓裡只剩下投影機輕微的運轉聲。'
      ]
    },
    {
      id: 'rest',
      icon: '⏸',
      label: '中場休息',
      lines: [
        '先按了暫停，伸了個大大的懶腰，順便讓眼睛從螢幕移開喘口氣。',
        '暫停畫面稍微休息幾分鐘，靠在抱枕上聊了兩句剛剛的劇情。',
        '放下手把甩了甩手腕，打算喝口水再繼續下一回合。'
      ]
    }
  ];

  const LIGHTING_STOPS = [
    { h: 0.0,  dark: 0.56, r: 14, g: 16, b: 30, tint: [22, 34, 68, 0.16] },
    { h: 5.0,  dark: 0.46, r: 16, g: 20, b: 36, tint: [38, 52, 88, 0.14] },
    { h: 6.5,  dark: 0.20, r: 34, g: 26, b: 32, tint: [255, 206, 152, 0.14] },
    { h: 8.5,  dark: 0.05, r: 28, g: 22, b: 18, tint: [255, 232, 196, 0.05] },
    { h: 12.0, dark: 0.02, r: 20, g: 16, b: 12, tint: [255, 242, 220, 0.00] },
    { h: 15.0, dark: 0.06, r: 24, g: 18, b: 14, tint: [255, 220, 174, 0.05] },
    { h: 16.8, dark: 0.20, r: 42, g: 24, b: 16, tint: [242, 152, 82, 0.16] },
    { h: 18.0, dark: 0.34, r: 34, g: 20, b: 24, tint: [228, 118, 68, 0.18] },
    { h: 19.3, dark: 0.46, r: 18, g: 16, b: 30, tint: [42, 40, 76, 0.15] },
    { h: 21.0, dark: 0.54, r: 14, g: 16, b: 30, tint: [22, 34, 68, 0.16] },
    { h: 24.0, dark: 0.56, r: 14, g: 16, b: 30, tint: [22, 34, 68, 0.16] }
  ];

  function getCurrentMonthKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function formatMonthLabel(monthKey) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(monthKey || ''));
    if (!m) return `${new Date().getMonth() + 1}月`;
    return `${m[1]}年${Number(m[2])}月`;
  }

  const ANIME_SEASONS = [
    { code: '01', label: '冬' },
    { code: '04', label: '春' },
    { code: '07', label: '夏' },
    { code: '10', label: '秋' }
  ];

  function monthToSeasonCode(monthNum) {
    const m = Number(monthNum);
    if (!Number.isFinite(m) || m < 1 || m > 12) return '';
    if (m <= 3) return '01';
    if (m <= 6) return '04';
    if (m <= 9) return '07';
    return '10';
  }

  function normalizeSeasonKey(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    let m = /^(\d{4})[-/]?(\d{1,2})(?:[-/]\d{1,2})?$/.exec(s);
    if (m) {
      const code = monthToSeasonCode(Number(m[2]));
      return code ? `${m[1]}${code}` : m[1];
    }
    m = /^(\d{4})\s*[·・\-\s]*([冬春夏秋])$/.exec(s);
    if (m) {
      const map = { 冬: '01', 春: '04', 夏: '07', 秋: '10' };
      return `${m[1]}${map[m[2]]}`;
    }
    m = /^(\d{4})$/.exec(s);
    if (m) return m[1];
    return '';
  }

  function dateToSeasonKey(dateStr) {
    return normalizeSeasonKey(dateStr);
  }

  function splitSeasonKey(seasonKey) {
    const key = normalizeSeasonKey(seasonKey);
    if (!key) return { year: '', code: '' };
    if (key.length === 6) return { year: key.slice(0, 4), code: key.slice(4, 6) };
    return { year: key.slice(0, 4), code: '' };
  }

  function buildSeasonKeyFromInputs(yearVal, codeVal) {
    const yrRaw = String(yearVal || '').trim();
    const code = ['01', '04', '07', '10'].includes(String(codeVal || '').trim())
      ? String(codeVal).trim()
      : '';
    if (!yrRaw && !code) return { ok: true, value: '' };
    if (!/^\d{4}$/.test(yrRaw)) {
      return { ok: false, error: '年份請填 4 位數（例如 2022）' };
    }
    return { ok: true, value: code ? `${yrRaw}${code}` : yrRaw };
  }

  function formatSeasonLabel(seasonKey) {
    const { year, code } = splitSeasonKey(seasonKey);
    if (!year) return '未分類';
    const found = ANIME_SEASONS.find((s) => s.code === code);
    return found ? `${year} ${found.label}` : year;
  }

  function getSeasonSortNum(seasonKey) {
    const { year, code } = splitSeasonKey(seasonKey);
    if (!year) return 0;
    return Number(year) * 100 + (code ? Number(code) : 0);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function cleanSynopsis(str) {
    return String(str || '')
      .replace(/\r\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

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

  function compressImageToBlob(file, maxSide = 1600, quality = 0.85) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onerror = () => resolve(file);
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve(file);
        img.onload = () => {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w <= maxSide && h <= maxSide) {
            resolve(file);
            return;
          }
          if (w >= h) {
            h = Math.round((h * maxSide) / w);
            w = maxSide;
          } else {
            w = Math.round((w * maxSide) / h);
            h = maxSide;
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          canvas.toBlob((blob) => resolve(blob || file), 'image/jpeg', quality);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function getDeadlineInfo(dueDateStr, isDone) {
    if (!dueDateStr) return null;
    const parts = String(dueDateStr).split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
    const due = new Date(parts[0], parts[1] - 1, parts[2]);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.round((due.getTime() - today.getTime()) / 86400000);
    const md = `${parts[1]}/${parts[2]}`;

    if (isDone) return { text: `${md} · 已達成`, short: '已完成', cls: 'done', diffDays };
    if (diffDays < 0) return { text: `已逾期 ${Math.abs(diffDays)} 天 (${md})`, short: `逾期${Math.abs(diffDays)}天`, cls: 'overdue', diffDays };
    if (diffDays === 0) return { text: `今天截止 (${md})`, short: '今天截止', cls: 'urgent', diffDays };
    if (diffDays <= 3) return { text: `剩 ${diffDays} 天 (${md})`, short: `剩 ${diffDays} 天`, cls: 'urgent', diffDays };
    if (diffDays <= 7) return { text: `剩 ${diffDays} 天 (${md})`, short: `剩 ${diffDays} 天`, cls: 'soon', diffDays };
    return { text: `${md} 前（剩 ${diffDays} 天）`, short: `${md} 前`, cls: 'normal', diffDays };
  }

  function loadConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem(CFG_KEY) || '{}');
      return Object.assign({ lampMode: 'auto', tmdbApiKey: '' }, saved && typeof saved === 'object' ? saved : {});
    } catch {
      return { lampMode: 'auto', tmdbApiKey: '' };
    }
  }

  function saveConfig(cfg) {
    try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch {}
  }

  function loadRuntimeState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STATE_KEY) || '{}');
      return Object.assign({
        active: false,
        mode: 'anime',
        title: '',
        startedAt: 0,
        lastCozyAction: null,
        lastSessionSummary: null
      }, saved && typeof saved === 'object' ? saved : {});
    } catch {
      return {
        active: false,
        mode: 'anime',
        title: '',
        startedAt: 0,
        lastCozyAction: null,
        lastSessionSummary: null
      };
    }
  }

  function saveRuntimeState(st) {
    try { localStorage.setItem(STATE_KEY, JSON.stringify(st)); } catch {}
  }

  function loadLists() {
    try {
      const saved = JSON.parse(localStorage.getItem(LISTS_KEY) || '{}');
      return {
        anime: Array.isArray(saved?.anime) ? saved.anime : [],
        movie: Array.isArray(saved?.movie) ? saved.movie : [],
        game:  Array.isArray(saved?.game)  ? saved.game  : []
      };
    } catch {
      return { anime: [], movie: [], game: [] };
    }
  }

  function saveLists(data) {
    try { localStorage.setItem(LISTS_KEY, JSON.stringify(data)); } catch {}
    app.emit('attic:lists_change', getListsSnapshot());
  }

  function loadMonthlyPicks() {
    try {
      const saved = JSON.parse(localStorage.getItem(PICK_KEY) || '{}');
      return saved && typeof saved === 'object' ? saved : {};
    } catch {
      return {};
    }
  }

  function saveMonthlyPicks(picks) {
    try { localStorage.setItem(PICK_KEY, JSON.stringify(picks)); } catch {}
  }

  let config = loadConfig();
  let runtime = loadRuntimeState();
  let listsData = loadLists();
  let monthlyPicks = loadMonthlyPicks();

  /* =========================
     1.5 公開作品資料庫串接（Bangumi 動漫/遊戲 + TMDB 電影）
     ========================= */
  function buildBangumiMeta(item) {
    const parts = [];
    const yr = String(item.date || '').slice(0, 4);
    if (/^\d{4}$/.test(yr)) parts.push(`${yr} 年`);
    if (Number(item.eps) > 0) parts.push(`共 ${item.eps} 話`);
    if (Number(item.score) > 0) parts.push(`★ ${Number(item.score).toFixed(1)}`);
    return parts.join(' · ');
  }

  async function searchBangumi(keyword, typeCode = 2) {
    const q = String(keyword || '').trim();
    if (!q) return [];

    // 1. 優先使用 Bangumi v0 搜尋接口
    try {
      const res = await fetch('https://api.bgm.tv/v0/search/subjects?limit=6', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          keyword: q,
          filter: { type: [typeCode] }
        })
      });
      if (res.ok) {
        const json = await res.json();
        const arr = Array.isArray(json?.data) ? json.data : [];
        if (arr.length) {
          return arr.map((it) => {
            const cover = it.image || it.images?.medium || it.images?.common || it.images?.small || '';
            const rec = {
              source: 'bangumi',
              id: it.id,
              title: String(it.name_cn || it.name || '').trim(),
              origTitle: String(it.name || '').trim(),
              date: String(it.date || '').trim(),
              eps: Number(it.eps || it.total_episodes || 0),
              score: Number(it.score || it.rating?.score || 0),
              summary: cleanSynopsis(it.summary || ''),
              coverUrl: cover ? String(cover).replace(/^http:\/\//i, 'https://') : ''
            };
            rec.metaInfo = buildBangumiMeta(rec);
            return rec;
          }).filter((x) => x.title);
        }
      }
    } catch {}

    // 2. 備援：舊版公開搜尋接口
    const url = `https://api.bgm.tv/search/subject/${encodeURIComponent(q)}?type=${typeCode}&responseGroup=large&max_results=6`;
    const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
    if (!res.ok) throw new Error(`Bangumi 連線失敗 (${res.status})`);
    const data = await res.json();
    const list = Array.isArray(data?.list) ? data.list : [];
    return list.map((it) => {
      const cover = it.images?.medium || it.images?.common || it.images?.small || '';
      const rec = {
        source: 'bangumi',
        id: it.id,
        title: String(it.name_cn || it.name || '').trim(),
        origTitle: String(it.name || '').trim(),
        date: String(it.air_date || '').trim(),
        eps: Number(it.eps || it.eps_count || 0),
        score: Number(it.rating?.score || 0),
        summary: cleanSynopsis(it.summary || ''),
        coverUrl: cover ? String(cover).replace(/^http:\/\//i, 'https://') : ''
      };
      rec.metaInfo = buildBangumiMeta(rec);
      return rec;
    }).filter((x) => x.title);
  }

  async function enrichBangumiDetail(rec) {
    if (!rec?.id) return rec;
    try {
      const res = await fetch(`https://api.bgm.tv/v0/subjects/${encodeURIComponent(rec.id)}`, {
        headers: { 'Accept': 'application/json' }
      });
      if (!res.ok) return rec;
      const d = await res.json();
      const summary = cleanSynopsis(d?.summary || rec.summary || '');
      const eps = Number(d?.total_episodes || d?.eps || rec.eps || 0);
      const date = String(d?.date || rec.date || '').trim();
      const score = Number(d?.rating?.score || rec.score || 0);
      const next = { ...rec, summary, eps, date, score };
      next.metaInfo = buildBangumiMeta(next);
      return next;
    } catch {
      return rec;
    }
  }

  function getTmdbKey() {
    return String(config.tmdbApiKey || '').trim();
  }

  function isTmdbBearerToken(key) {
    return key.startsWith('eyJ') || key.length > 48;
  }

  async function tmdbFetchJson(pathAndQuery) {
    const key = getTmdbKey();
    if (!key) throw new Error('NO_TMDB_KEY');
    const bearer = isTmdbBearerToken(key);
    const sep = pathAndQuery.includes('?') ? '&' : '?';
    const url = bearer
      ? `https://api.themoviedb.org/3${pathAndQuery}`
      : `https://api.themoviedb.org/3${pathAndQuery}${sep}api_key=${encodeURIComponent(key)}`;
    const headers = { 'Accept': 'application/json' };
    if (bearer) headers.Authorization = `Bearer ${key}`;

    const res = await fetch(url, { headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401) throw new Error('TMDB API Key 無效，請檢查是否複製完整');
      throw new Error(data?.status_message || `TMDB 連線失敗 (${res.status})`);
    }
    return data;
  }

  async function searchTmdbMovies(keyword) {
    const q = String(keyword || '').trim();
    if (!q) return [];
    const data = await tmdbFetchJson(`/search/movie?query=${encodeURIComponent(q)}&language=zh-TW&include_adult=false&page=1`);
    const results = Array.isArray(data?.results) ? data.results.slice(0, 6) : [];
    return results.map((m) => {
      const year = String(m.release_date || '').slice(0, 4);
      const parts = [];
      if (/^\d{4}$/.test(year)) parts.push(`${year} 年`);
      if (Number(m.vote_average) > 0) parts.push(`★ ${Number(m.vote_average).toFixed(1)}`);
      const poster = m.poster_path && String(m.poster_path).startsWith('/')
        ? `https://image.tmdb.org/t/p/w500${m.poster_path}`
        : '';
      return {
        source: 'tmdb',
        id: m.id,
        title: String(m.title || m.original_title || '').trim(),
        origTitle: String(m.original_title || '').trim(),
        date: String(m.release_date || '').trim(),
        summary: cleanSynopsis(m.overview || ''),
        coverUrl: poster,
        metaInfo: parts.join(' · ')
      };
    }).filter((x) => x.title);
  }

  async function enrichTmdbDetail(rec) {
    if (!rec?.id || rec.summary) return rec;
    try {
      const zhCn = await tmdbFetchJson(`/movie/${encodeURIComponent(rec.id)}?language=zh-CN`);
      if (zhCn?.overview) {
        return { ...rec, summary: cleanSynopsis(zhCn.overview) };
      }
    } catch {}
    return rec;
  }

  // 電影 DVD 封面快取
  const movieCoverUrls = new Map();

  async function ensureMovieCoverUrl(itemId, fallbackUrl = '') {
    if (!itemId) return fallbackUrl || '';
    if (movieCoverUrls.has(itemId)) return movieCoverUrls.get(itemId);
    try {
      const blob = await app.db.get('kv', COVER_DB_PREFIX + itemId);
      if (blob instanceof Blob) {
        const url = URL.createObjectURL(blob);
        movieCoverUrls.set(itemId, url);
        return url;
      }
    } catch {}
    return fallbackUrl || '';
  }

  async function saveMovieCoverBlob(itemId, file) {
    if (!itemId || !file) return '';
    const blob = await compressImageToBlob(file, 720, 0.84);
    await app.db.set('kv', blob, COVER_DB_PREFIX + itemId);
    if (movieCoverUrls.has(itemId)) URL.revokeObjectURL(movieCoverUrls.get(itemId));
    const url = URL.createObjectURL(blob);
    movieCoverUrls.set(itemId, url);
    return url;
  }

  async function deleteMovieCoverBlob(itemId) {
    if (!itemId) return;
    try { await app.db.delete('kv', COVER_DB_PREFIX + itemId); } catch {}
    if (movieCoverUrls.has(itemId)) {
      URL.revokeObjectURL(movieCoverUrls.get(itemId));
      movieCoverUrls.delete(itemId);
    }
  }

  function getListsSnapshot() {
    return {
      anime: listsData.anime.slice(),
      movie: listsData.movie.slice(),
      game: listsData.game.slice()
    };
  }

  function isLampLit(env) {
    if (config.lampMode === 'on') return true;
    if (config.lampMode === 'off') return false;
    const slot = env?.effectiveTime || 'afternoon';
    const mins = typeof env?.minutes === 'number' ? env.minutes : (new Date().getHours() * 60 + new Date().getMinutes());
    const h = mins / 60;
    return slot === 'dusk' || slot === 'night' || h >= 16.8 || h < 6.5;
  }

  /* =========================
     2. 注入閣樓專屬樣式
     ========================= */
  document.getElementById(STYLE_ID)?.remove();
  const styleEl = document.createElement('style');
  styleEl.id = STYLE_ID;
  styleEl.textContent = `
    body.in-attic-screen #btnChat {
      display: none !important;
    }

    /* ---------- 閣樓主場景 ---------- */
    .at-overlay {
      position: fixed;
      inset: 0;
      z-index: 19;
      display: none;
      overflow: hidden;
      background: radial-gradient(circle at center, #241912 0%, #100c09 100%);
      color: #f6ece0;
      font-family: "Noto Serif TC", "PingFang TC", "Hiragino Sans CNS", "Microsoft JhengHei", sans-serif;
    }

    .at-overlay.open { display: block; }

    .at-viewport {
      position: relative;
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

    .at-viewport::-webkit-scrollbar { display: none; }
    .at-viewport.dragging { cursor: grabbing; }

    .at-stage {
      position: relative;
      flex: 0 0 auto;
      height: 100dvh;
      width: calc(100dvh * 9 / 16);
      margin: 0 auto;
      overflow: hidden;
      background: #1a130e;
      box-shadow: 0 0 60px rgba(0, 0, 0, 0.72);
    }

    .at-bg {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: fill;
      pointer-events: none;
      user-select: none;
      -webkit-user-drag: none;
    }

    .at-empty-bg {
      position: absolute;
      inset: 0;
      z-index: 2;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      padding: 28px;
      text-align: center;
      color: #cbbba7;
      background: radial-gradient(circle at 50% 35%, #2e2218 0%, #140f0b 100%);
    }

    .at-empty-bg.hidden { display: none; }

    .at-atmo-layer {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 3;
      transition: background 0.65s ease, opacity 0.65s ease;
    }

    .at-atmo-grade { mix-blend-mode: multiply; }

    .at-lamp-glow {
      background:
        radial-gradient(ellipse 34% 28% at 46.5% 47%, rgba(255, 206, 128, 0.50) 0%, rgba(235, 166, 82, 0.18) 46%, rgba(235, 166, 82, 0) 78%),
        radial-gradient(ellipse 42% 28% at 76% 45%, rgba(255, 218, 162, 0.24) 0%, rgba(196, 178, 224, 0.08) 54%, rgba(235, 166, 82, 0) 80%),
        radial-gradient(circle 16% at 24% 27%, rgba(255, 214, 144, 0.22) 0%, rgba(255, 198, 118, 0) 74%),
        radial-gradient(circle 16% at 54% 34%, rgba(255, 214, 144, 0.22) 0%, rgba(255, 198, 118, 0) 74%),
        radial-gradient(circle 18% at 86% 24%, rgba(255, 214, 144, 0.24) 0%, rgba(255, 198, 118, 0) 74%),
        radial-gradient(ellipse 46% 30% at 62% 68%, rgba(255, 198, 124, 0.16) 0%, rgba(235, 166, 82, 0) 76%);
      mix-blend-mode: screen;
      opacity: 0;
    }

    .at-hotspot {
      position: absolute;
      z-index: 6;
      border: none;
      background: transparent;
      cursor: pointer;
      padding: 0;
      border-radius: 16px;
      touch-action: manipulation;
    }

    .at-hotspot:hover,
    .at-hotspot:focus-visible {
      outline: none;
      background: rgba(255, 226, 182, 0.05);
    }

    .at-dot {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: rgba(255, 236, 206, 0.92);
      box-shadow: 0 0 9px rgba(255, 214, 150, 0.78);
      transform: translate(-50%, -50%) scale(1);
      animation: atPulse 2.8s infinite ease-in-out;
      pointer-events: none;
    }

    .at-label {
      position: absolute;
      left: 50%;
      top: calc(50% + 13px);
      transform: translateX(-50%);
      white-space: nowrap;
      font-size: 11px;
      letter-spacing: 0.08em;
      color: #f6ece0;
      background: rgba(20, 15, 12, 0.78);
      border: 1px solid rgba(250, 226, 196, 0.24);
      padding: 2px 9px;
      border-radius: 999px;
      pointer-events: none;
      opacity: 0.92;
      transition: opacity 0.2s ease;
    }

    body.hide-hints .at-dot,
    body.hide-hints .at-label { opacity: 0; animation: none; }
    body.hide-hints .at-hotspot:hover .at-label { opacity: 0.92; }

    @keyframes atPulse {
      0%, 100% { transform: translate(-50%, -50%) scale(0.92); opacity: 0.72; }
      50%      { transform: translate(-50%, -50%) scale(1.28); opacity: 1; }
    }

    .at-lamp-btn {
      position: absolute;
      left: 46.5%;
      top: 47%;
      transform: translate(-50%, -50%);
      z-index: 7;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 1px solid rgba(250, 226, 196, 0.22);
      background: rgba(20, 15, 12, 0.74);
      color: rgba(245, 232, 216, 0.8);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      touch-action: manipulation;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.38);
      transition: background 0.2s ease, border-color 0.2s ease, transform 0.12s ease, box-shadow 0.2s ease;
    }

    .at-lamp-btn:active { transform: translate(-50%, -50%) scale(0.92); }
    .at-lamp-btn.on {
      border-color: rgba(245, 198, 128, 0.82);
      background: rgba(66, 45, 24, 0.88);
      color: #ffe4ac;
      box-shadow: 0 0 16px rgba(242, 184, 96, 0.45);
    }

    .at-bottom-bar {
      position: absolute;
      left: 14px;
      right: 14px;
      bottom: calc(16px + env(safe-area-inset-bottom, 0px));
      z-index: 12;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      pointer-events: none;
    }

    .at-bottom-group {
      display: flex;
      align-items: center;
      gap: 7px;
      pointer-events: auto;
    }

    .at-pill {
      height: 34px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 0 13px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.2);
      background: rgba(20, 15, 12, 0.76);
      color: #f6ece0;
      font-size: 12px;
      font-family: inherit;
      letter-spacing: 0.06em;
      cursor: pointer;
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.34);
      transition: background 0.16s ease, border-color 0.16s ease, transform 0.12s ease;
    }

    .at-pill:hover {
      background: rgba(36, 26, 19, 0.9);
      border-color: rgba(229, 169, 103, 0.46);
    }
    .at-pill:active { transform: scale(0.95); }

    /* ---------- 投影幕互動全螢幕畫面 ---------- */
    .at-screen-overlay {
      position: fixed;
      inset: 0;
      z-index: 19;
      background: linear-gradient(180deg, #1d1612 0%, #0e0a08 100%);
      color: #f8f2ea;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "PingFang TC", "Noto Sans TC", sans-serif;
      display: none;
      flex-direction: column;
      justify-content: flex-end;
      overflow: hidden;
    }

    .at-screen-overlay.open { display: flex; }

    .at-screen-bg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.4s ease;
      z-index: 0;
    }

    .at-screen-bg.loaded { opacity: 1; }

    .at-screen-scrim {
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
      background: linear-gradient(
        180deg,
        rgba(12, 9, 8, 0.42) 0%,
        rgba(12, 9, 8, 0.08) 36%,
        rgba(12, 9, 8, 0.18) 64%,
        rgba(10, 8, 7, 0.68) 100%
      );
    }

    .at-screen-empty-hint {
      position: absolute;
      left: 50%;
      top: 44%;
      transform: translate(-50%, -50%);
      z-index: 4;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      padding: 16px 20px;
      border-radius: 16px;
      background: rgba(24, 17, 13, 0.62);
      border: 1px solid rgba(250, 226, 196, 0.2);
      color: rgba(255, 244, 232, 0.86);
      font-size: 13px;
      text-align: center;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }

    .at-screen-empty-hint.hidden { display: none; }

    .at-whisper {
      position: absolute;
      left: 50%;
      bottom: calc(198px + env(safe-area-inset-bottom, 0px));
      transform: translateX(-50%) translateY(10px);
      max-width: min(360px, calc(100vw - 32px));
      padding: 10px 16px;
      border-radius: 16px;
      background: rgba(22, 16, 13, 0.88);
      border: 1px solid rgba(229, 169, 103, 0.48);
      color: #f8efe4;
      font-size: 13px;
      line-height: 1.65;
      text-align: center;
      z-index: 8;
      opacity: 0;
      pointer-events: none;
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      transition: opacity 0.26s ease, transform 0.26s ease;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
    }

    .at-whisper.show { opacity: 1; transform: translateX(-50%) translateY(0); }

    .at-screen-lower-controls {
      position: relative;
      z-index: 5;
      width: 100%;
      max-width: 440px;
      margin: 0 auto;
      padding: 0 18px 8px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
    }

    .at-activity-pill {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 6px 14px;
      border-radius: 999px;
      border: 1px solid rgba(246, 214, 173, 0.34);
      background: rgba(24, 17, 13, 0.56);
      color: rgba(255, 244, 232, 0.94);
      font-size: 12.5px;
      font-family: inherit;
      letter-spacing: 0.05em;
      white-space: nowrap;
      max-width: 88vw;
      overflow: hidden;
      text-overflow: ellipsis;
      cursor: pointer;
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.28);
    }

    .at-activity-pill:active { transform: scale(0.96); }

    .at-warm-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #e5a967;
      box-shadow: 0 0 8px rgba(229, 169, 103, 0.85);
      flex-shrink: 0;
    }

    .at-cozy-row {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 8px;
      width: 100%;
    }

    .at-cozy-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 7px 12px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.22);
      background: rgba(24, 18, 14, 0.54);
      color: #f6ece0;
      font-size: 12px;
      font-family: inherit;
      letter-spacing: 0.04em;
      cursor: pointer;
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
      transition: background 0.16s ease, border-color 0.16s ease, transform 0.12s ease;
    }

    .at-cozy-btn:hover {
      background: rgba(48, 34, 24, 0.72);
      border-color: rgba(229, 169, 103, 0.55);
    }
    .at-cozy-btn:active { transform: scale(0.94); }

    .at-screen-bottom-bar {
      position: relative;
      z-index: 5;
      width: 100%;
      max-width: 440px;
      margin: 0 auto;
      padding: 8px 18px calc(28px + env(safe-area-inset-bottom, 0px));
      display: grid;
      grid-template-columns: 1fr 1.25fr 1fr;
      gap: 10px;
    }

    .at-action-btn {
      height: 50px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.24);
      background: rgba(24, 18, 14, 0.58);
      color: #f9f3eb;
      font-size: 14px;
      font-weight: 500;
      font-family: inherit;
      letter-spacing: 0.06em;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      cursor: pointer;
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.36);
      transition: background 0.2s ease, border-color 0.2s ease, transform 0.15s ease;
    }

    .at-action-btn:hover { background: rgba(42, 31, 24, 0.76); }
    .at-action-btn:active { transform: scale(0.96); }
    .at-action-btn.chat-btn {
      background: rgba(229, 169, 103, 0.28);
      border-color: rgba(242, 198, 142, 0.62);
      color: #fff6e8;
    }
    .at-action-btn.chat-btn:hover { background: rgba(229, 169, 103, 0.4); }
    .at-action-btn.phone-btn {
      border-color: rgba(156, 180, 244, 0.36);
      color: #e4ecff;
    }
    .at-action-btn svg {
      width: 16px;
      height: 16px;
      stroke: currentColor;
      fill: none;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
      flex-shrink: 0;
    }

    /* ======================================================
       全螢幕 DVD 展示櫃（黑灰壓克力＋強化玻璃層板）
       ====================================================== */
    .at-cab-overlay {
      position: fixed;
      inset: 0;
      z-index: 52;
      display: none;
      flex-direction: column;
      background: radial-gradient(circle at 50% 0%, #3a271c 0%, #1c120d 55%, #110b08 100%);
      color: #f6ece0;
      font-family: "Noto Serif TC", "PingFang TC", "Hiragino Sans CNS", "Microsoft JhengHei", sans-serif;
      overflow: hidden;
    }

    .at-cab-overlay.open { display: flex; }

    .at-cab-glow {
      position: absolute;
      top: -50px;
      left: 50%;
      transform: translateX(-50%);
      width: min(760px, 125vw);
      height: 210px;
      background: radial-gradient(ellipse at center, rgba(255, 200, 126, 0.24) 0%, rgba(229, 169, 103, 0.08) 48%, transparent 76%);
      pointer-events: none;
      z-index: 0;
    }

    .at-cab-header {
      position: relative;
      z-index: 3;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: calc(12px + env(safe-area-inset-top, 0px)) 14px 10px;
      background: rgba(18, 12, 9, 0.72);
      border-bottom: 1px solid rgba(250, 226, 196, 0.14);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      flex-shrink: 0;
    }

    .at-cab-title {
      font-size: 15.5px;
      font-weight: 600;
      letter-spacing: 0.08em;
      color: #faf0e2;
    }

    .at-cab-header-actions {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .at-cab-btn {
      padding: 6px 11px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.2);
      background: rgba(255, 255, 255, 0.06);
      color: #f6ece0;
      font-size: 12px;
      font-family: inherit;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.15s ease, border-color 0.15s ease, transform 0.12s ease;
    }

    .at-cab-btn:active { transform: scale(0.95); }
    .at-cab-btn.primary {
      background: rgba(229, 169, 103, 0.24);
      border-color: rgba(229, 169, 103, 0.68);
      color: #fff5e5;
      font-weight: 500;
    }

    .at-cab-scroll {
      position: relative;
      z-index: 2;
      flex: 1;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      padding: 14px 12px calc(32px + env(safe-area-inset-bottom, 0px));
    }

    .at-cab-inner {
      width: 100%;
      max-width: 560px;
      margin: 0 auto;
    }

    /* 隱藏式「放入電影」＆「備份/API設定」抽屜 */
    .at-cab-drawer {
      display: none;
      flex-direction: column;
      gap: 9px;
      padding: 13px;
      margin-bottom: 14px;
      border-radius: 14px;
      background: rgba(20, 21, 26, 0.92);
      border: 1px solid rgba(229, 169, 103, 0.34);
      box-shadow: 0 10px 24px rgba(0, 0, 0, 0.45);
    }

    .at-cab-drawer.open { display: flex; }

    /* 搜尋列與結果列表（暗色玻璃版：給電影抽屜與詳情彈窗） */
    .at-search-row {
      display: flex;
      gap: 7px;
      align-items: center;
    }

    .at-search-row .input {
      flex: 1;
      min-width: 0;
    }

    .at-search-btn {
      padding: 9px 12px;
      border-radius: 10px;
      border: 1px solid rgba(154, 198, 240, 0.45);
      background: rgba(94, 150, 214, 0.2);
      color: #dff0ff;
      font-size: 12px;
      font-family: inherit;
      white-space: nowrap;
      cursor: pointer;
      flex-shrink: 0;
    }

    .at-search-btn:disabled { opacity: 0.55; cursor: wait; }

    .at-tmdb-key-box {
      display: none;
      flex-direction: column;
      gap: 6px;
      padding: 10px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px dashed rgba(229, 169, 103, 0.4);
      font-size: 11.5px;
      color: #d8c8b6;
    }

    .at-tmdb-key-box.open { display: flex; }

    .at-search-results {
      display: none;
      flex-direction: column;
      gap: 6px;
      max-height: 230px;
      overflow-y: auto;
      padding: 4px 2px;
    }

    .at-search-results.open { display: flex; }

    .at-search-card {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      width: 100%;
      text-align: left;
      padding: 8px;
      border-radius: 10px;
      border: 1px solid rgba(250, 226, 196, 0.14);
      background: rgba(255, 255, 255, 0.045);
      color: #f6ece0;
      font-family: inherit;
      cursor: pointer;
      transition: background 0.14s ease, border-color 0.14s ease;
    }

    .at-search-card:hover {
      background: rgba(229, 169, 103, 0.14);
      border-color: rgba(229, 169, 103, 0.45);
    }

    .at-search-thumb {
      width: 40px;
      height: 58px;
      border-radius: 5px;
      object-fit: cover;
      flex-shrink: 0;
      background: rgba(0, 0, 0, 0.35);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 14px;
      color: rgba(255, 255, 255, 0.4);
    }

    .at-search-info {
      flex: 1;
      min-width: 0;
    }

    .at-search-name {
      font-size: 13px;
      font-weight: 600;
      color: #fff6ea;
      line-height: 1.35;
    }

    .at-search-meta {
      font-size: 10.5px;
      color: #e5b67c;
      margin-top: 2px;
    }

    .at-search-desc {
      font-size: 11px;
      color: rgba(235, 220, 204, 0.72);
      margin-top: 3px;
      line-height: 1.45;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .at-draft-cover-preview {
      display: none;
      align-items: center;
      gap: 9px;
      padding: 6px 8px;
      border-radius: 9px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(250, 226, 196, 0.16);
      font-size: 11.5px;
      color: #e3d5c3;
    }

    .at-draft-cover-preview.show { display: flex; }
    .at-draft-cover-preview img {
      width: 34px;
      height: 50px;
      border-radius: 4px;
      object-fit: cover;
      flex-shrink: 0;
    }

    /* 紙條內搜尋結果（淺紙深墨版：給動漫／遊戲紙條） */
    .at-paper-search-row {
      display: flex;
      gap: 6px;
      align-items: center;
    }

    .at-paper-search-row .at-paper-input { flex: 1; min-width: 0; }

    .at-paper-search-btn {
      padding: 7px 10px;
      border-radius: 8px;
      border: 1.2px solid #593e29;
      background: rgba(89, 62, 41, 0.14);
      color: #2f2014;
      font-size: 11.5px;
      font-weight: 700;
      font-family: inherit;
      white-space: nowrap;
      cursor: pointer;
      flex-shrink: 0;
    }

    .at-paper-search-btn:disabled { opacity: 0.5; cursor: wait; }

    .at-paper-search-results {
      display: none;
      flex-direction: column;
      gap: 5px;
      max-height: 190px;
      overflow-y: auto;
      padding-top: 2px;
    }

    .at-paper-search-results.open { display: flex; }

    .at-paper-search-card {
      display: flex;
      gap: 8px;
      align-items: flex-start;
      width: 100%;
      text-align: left;
      padding: 7px;
      border-radius: 8px;
      border: 1px solid rgba(89, 62, 41, 0.22);
      background: rgba(255, 253, 246, 0.82);
      color: #2f2014;
      font-family: inherit;
      cursor: pointer;
    }

    .at-paper-search-card:hover {
      background: #fff9eb;
      border-color: #7c5231;
    }

    .at-paper-search-thumb {
      width: 34px;
      height: 48px;
      border-radius: 4px;
      object-fit: cover;
      flex-shrink: 0;
      background: rgba(89, 62, 41, 0.12);
    }

    /* 黑灰霧面壓克力＋燻黑玻璃櫃體外框 */
    .at-wood-cabinet {
      position: relative;
      border-radius: 16px 16px 12px 12px;
      padding: 16px 12px 18px;
      background:
        radial-gradient(ellipse 85% 32% at 50% 0%, rgba(255, 244, 224, 0.14) 0%, transparent 70%),
        linear-gradient(180deg, rgba(36, 38, 43, 0.92) 0%, rgba(20, 21, 25, 0.96) 55%, rgba(13, 14, 17, 0.98) 100%);
      border: 2.5px solid rgba(155, 162, 174, 0.28);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.22),
        inset 0 0 32px rgba(0, 0, 0, 0.72),
        0 20px 46px rgba(0, 0, 0, 0.72);
    }

    .at-wood-cabinet::before {
      content: '';
      position: absolute;
      top: 0;
      left: 14%;
      right: 14%;
      height: 2px;
      border-radius: 999px;
      background: linear-gradient(90deg, transparent 0%, rgba(255, 236, 204, 0.78) 50%, transparent 100%);
      box-shadow: 0 2px 14px rgba(255, 226, 182, 0.55);
      pointer-events: none;
    }

    .at-pin-section {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-bottom: 16px;
    }

    .at-pinned-pick {
      position: relative;
      width: 100%;
      text-align: left;
      padding: 12px 14px 11px;
      border-radius: 10px;
      border: 1px solid rgba(210, 218, 230, 0.26);
      background: linear-gradient(135deg, rgba(48, 51, 58, 0.86) 0%, rgba(26, 28, 33, 0.92) 100%);
      color: #f4f5f7;
      font-family: inherit;
      cursor: pointer;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.14),
        0 8px 18px rgba(0, 0, 0, 0.45);
      transition: transform 0.15s ease, border-color 0.16s ease;
    }

    .at-pinned-pick:active { transform: scale(0.985); }

    .at-pinned-pick::before {
      content: '';
      position: absolute;
      top: -5px;
      left: 50%;
      transform: translateX(-50%);
      width: 11px;
      height: 11px;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 35%, #ffffff 0%, #9aa1ad 65%, #3d4148 100%);
      box-shadow: 0 2px 5px rgba(0, 0, 0, 0.65);
    }

    .at-pick-top-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 4px;
    }

    .at-pick-badge {
      font-size: 11px;
      color: #e9b97a;
      letter-spacing: 0.06em;
    }

    .at-pick-action-hint {
      font-size: 10.5px;
      color: rgba(226, 230, 238, 0.58);
    }

    .at-pick-title-line {
      font-size: 14px;
      font-weight: 600;
      color: #ffffff;
      line-height: 1.4;
    }

    .at-pick-excerpt {
      font-size: 11.5px;
      color: rgba(220, 224, 232, 0.76);
      margin-top: 3px;
      line-height: 1.5;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .at-sticky-pair {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      padding: 4px 2px 2px;
    }

    .at-sticky-note {
      position: relative;
      min-height: 112px;
      padding: 15px 11px 11px;
      border: none;
      text-align: left;
      cursor: pointer;
      font-family: inherit;
      display: flex;
      flex-direction: column;
      justify-content: flex-start;
      gap: 5px;
      box-shadow: 0 10px 20px rgba(0, 0, 0, 0.52), 0 1px 2px rgba(0, 0, 0, 0.3);
      transition: transform 0.18s ease, box-shadow 0.18s ease;
    }

    .at-sticky-note:active {
      transform: scale(0.96) rotate(0deg) !important;
    }

    .at-sticky-note::before {
      content: '';
      position: absolute;
      top: -7px;
      left: 50%;
      transform: translateX(-50%) rotate(-2deg);
      width: 44px;
      height: 14px;
      border-radius: 2px;
      background: rgba(225, 230, 238, 0.45);
      border-left: 1px dashed rgba(255, 255, 255, 0.4);
      border-right: 1px dashed rgba(255, 255, 255, 0.4);
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
    }

    .at-sticky-anime {
      border-radius: 3px 4px 12px 3px;
      transform: rotate(-1.3deg);
      color: #2f2a24;
      background-color: #f7f4ec;
      background-image:
        repeating-linear-gradient(180deg, transparent 0px, transparent 19px, rgba(140, 134, 124, 0.22) 19px, rgba(140, 134, 124, 0.22) 20px),
        linear-gradient(145deg, #fcfaf3 0%, #ede7d9 100%);
    }

    .at-sticky-game {
      border-radius: 3px 3px 14px 4px;
      transform: rotate(1.3deg);
      color: #35291a;
      background: linear-gradient(155deg, #f9ecbe 0%, #eed792 100%);
    }

    .at-sticky-game.has-urgent {
      background: linear-gradient(155deg, #fce2b6 0%, #f1be7a 100%);
    }

    .at-sticky-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      font-size: 11.5px;
      font-weight: 700;
      letter-spacing: 0.03em;
      padding-bottom: 3px;
      border-bottom: 1.2px dashed rgba(60, 52, 42, 0.28);
    }

    .at-sticky-count {
      font-size: 10px;
      font-weight: 600;
      opacity: 0.72;
      white-space: nowrap;
    }

    .at-sticky-lines {
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin-top: 2px;
      font-size: 11.5px;
      line-height: 1.38;
    }

    .at-sticky-line {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      min-width: 0;
    }

    .at-sticky-name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: 600;
    }

    .at-sticky-due-tag {
      flex-shrink: 0;
      font-size: 9.5px;
      font-weight: 700;
      padding: 1px 5px;
      border-radius: 999px;
      background: rgba(60, 52, 42, 0.14);
      color: #3f3220;
    }

    .at-sticky-due-tag.urgent,
    .at-sticky-due-tag.overdue {
      background: #c64538;
      color: #fff7f0;
    }

    .at-sticky-empty {
      font-size: 11px;
      opacity: 0.65;
      line-height: 1.5;
      margin-top: 4px;
    }

    .at-dvd-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 10px;
      padding: 0 2px;
    }

    .at-dvd-bar-title {
      font-size: 12px;
      font-weight: 600;
      color: #dfe3ea;
      letter-spacing: 0.08em;
    }

    .at-filter-pills {
      display: flex;
      align-items: center;
      gap: 5px;
      flex-wrap: wrap;
    }

    .at-chip {
      padding: 4px 9px;
      border-radius: 999px;
      border: 1px solid rgba(195, 204, 218, 0.22);
      background: rgba(16, 17, 21, 0.62);
      color: #cfd5df;
      font-size: 11px;
      font-family: inherit;
      cursor: pointer;
      transition: background 0.15s ease, border-color 0.15s ease;
    }

    .at-chip.active,
    .at-chip:hover {
      background: rgba(229, 169, 103, 0.24);
      border-color: rgba(229, 169, 103, 0.78);
      color: #fff6e8;
    }

    .at-shelves-stack {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .at-shelf-unit {
      position: relative;
      border-radius: 9px;
      overflow: hidden;
      background:
        linear-gradient(135deg, rgba(255, 255, 255, 0.06) 0%, rgba(255, 255, 255, 0) 36%),
        linear-gradient(180deg, rgba(11, 12, 15, 0.84) 0%, rgba(24, 26, 31, 0.62) 48%, rgba(12, 13, 17, 0.82) 100%);
      border: 1px solid rgba(175, 184, 198, 0.16);
      box-shadow:
        inset 0 12px 24px rgba(0, 0, 0, 0.75),
        inset 0 1px 0 rgba(255, 255, 255, 0.08);
    }

    .at-shelf-bay {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
      padding: 14px 12px 8px;
      min-height: 152px;
      align-items: end;
    }

    .at-shelf-plank {
      position: relative;
      height: 11px;
      background: linear-gradient(
        180deg,
        rgba(220, 232, 242, 0.34) 0%,
        rgba(140, 156, 172, 0.22) 32%,
        rgba(38, 43, 50, 0.68) 72%,
        rgba(195, 212, 224, 0.28) 100%
      );
      border-top: 1px solid rgba(235, 244, 252, 0.48);
      border-bottom: 1px solid rgba(180, 198, 214, 0.26);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      box-shadow:
        0 -1px 8px rgba(210, 226, 242, 0.12),
        0 8px 16px rgba(0, 0, 0, 0.68);
    }

    /* 擺在層板上的單盒 DVD */
    .at-dvd-case {
      position: relative;
      aspect-ratio: 2 / 3;
      width: 100%;
      border-radius: 3px 7px 7px 3px;
      overflow: hidden;
      cursor: pointer;
      border: 1px solid rgba(255, 240, 218, 0.24);
      background: linear-gradient(145deg, #3c2a20 0%, #1b130f 100%);
      box-shadow:
        -3px 0 0 rgba(16, 10, 7, 0.92),
        0 6px 10px rgba(0, 0, 0, 0.58),
        inset 3px 0 5px rgba(255, 255, 255, 0.15);
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      transition: transform 0.16s ease, box-shadow 0.16s ease;
    }

    .at-dvd-case:active { transform: translateY(-2px) scale(0.96); }

    .at-dvd-case::before {
      content: '';
      position: absolute;
      inset: 0;
      z-index: 2;
      pointer-events: none;
      background:
        linear-gradient(90deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.03) 7%, rgba(0,0,0,0.3) 9%, rgba(255,255,255,0) 16%),
        linear-gradient(125deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0) 40%);
    }

    .at-dvd-cover {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      z-index: 1;
    }

    .at-dvd-placeholder {
      position: absolute;
      inset: 0;
      z-index: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 10px 6px 26px;
      text-align: center;
      background: linear-gradient(160deg, #473227 0%, #241914 60%, #150e0b 100%);
      color: rgba(246, 228, 204, 0.82);
    }

    .at-dvd-caption {
      position: relative;
      z-index: 3;
      padding: 18px 5px 5px;
      background: linear-gradient(180deg, rgba(10, 7, 5, 0) 0%, rgba(10, 7, 5, 0.9) 72%);
      color: #faf3e8;
      font-size: 11px;
      font-weight: 600;
      line-height: 1.3;
      text-align: center;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      word-break: break-word;
    }

    .at-dvd-badge-done {
      position: absolute;
      left: 5px;
      top: 5px;
      z-index: 4;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: #7be0a3;
      color: #122018;
      font-size: 10px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.45);
    }

    .at-dvd-fav {
      position: absolute;
      right: 4px;
      top: 4px;
      z-index: 4;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      border: none;
      background: rgba(16, 11, 8, 0.58);
      color: rgba(255, 240, 224, 0.6);
      font-size: 11px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
    }

    .at-dvd-fav.active {
      color: #f08ca8;
      background: rgba(30, 14, 18, 0.82);
    }

    .at-dvd-ghost-slot {
      aspect-ratio: 2 / 3;
      width: 100%;
      border-radius: 6px;
      border: 1.5px dashed rgba(250, 226, 196, 0.22);
      background: rgba(255, 244, 228, 0.03);
      color: rgba(242, 222, 198, 0.52);
      font-size: 11.5px;
      font-family: inherit;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      cursor: pointer;
      transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
    }

    .at-dvd-ghost-slot:hover {
      background: rgba(229, 169, 103, 0.1);
      border-color: rgba(229, 169, 103, 0.5);
      color: #fae8d0;
    }

    /* ======================================================
       展開後的手繪紙條彈窗（動漫橫線紙條 / 遊戲倒數便利貼）
       ====================================================== */
    .at-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 58;
      background: rgba(10, 7, 5, 0.76);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }

    .at-modal-backdrop.open { display: flex; }
    #atticDetailModal { z-index: 66; }

    .at-paper-sheet {
      position: relative;
      width: 100%;
      max-width: 440px;
      max-height: 84dvh;
      display: flex;
      flex-direction: column;
      border-radius: 6px 8px 16px 8px;
      box-shadow: 0 22px 50px rgba(0, 0, 0, 0.62);
      overflow: hidden;
      font-family: "Noto Serif TC", "PingFang TC", "Hiragino Sans CNS", "Microsoft JhengHei", sans-serif;
    }

    .at-paper-sheet.anime-theme {
      color: #3a2a1e;
      background-color: #f8f1e1;
      background-image:
        linear-gradient(90deg, transparent 30px, rgba(206, 126, 114, 0.25) 30px, rgba(206, 126, 114, 0.25) 31px, transparent 31px),
        repeating-linear-gradient(180deg, transparent 0px, transparent 33px, rgba(168, 136, 98, 0.22) 33px, rgba(168, 136, 98, 0.22) 34px);
    }

    .at-paper-sheet.game-theme {
      color: #3a2918;
      background-color: #f9ecbe;
      background-image:
        repeating-linear-gradient(180deg, transparent 0px, transparent 33px, rgba(166, 126, 62, 0.18) 33px, rgba(166, 126, 62, 0.18) 34px),
        linear-gradient(180deg, #fcf2cf 0%, #f3df9e 100%);
    }

    .at-paper-tape {
      position: absolute;
      top: 0;
      left: 50%;
      transform: translateX(-50%);
      width: 78px;
      height: 12px;
      background: rgba(214, 182, 132, 0.6);
      border-bottom-left-radius: 4px;
      border-bottom-right-radius: 4px;
      pointer-events: none;
    }

    .at-paper-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 18px 16px 10px 20px;
      border-bottom: 1.5px dashed rgba(88, 62, 38, 0.26);
      flex-shrink: 0;
    }

    .at-paper-title {
      margin: 0;
      font-size: 17px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: #2f2014;
    }

    .at-paper-close {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      border: 1px solid rgba(74, 52, 34, 0.24);
      background: rgba(74, 52, 34, 0.08);
      color: #3a2a1e;
      font-size: 17px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .at-paper-body {
      padding: 10px 16px 18px 20px;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      flex: 1;
    }

    .at-paper-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 10px;
    }

    .at-paper-chip {
      padding: 4px 9px;
      border-radius: 999px;
      border: 1px solid rgba(82, 56, 34, 0.24);
      background: rgba(255, 255, 255, 0.42);
      color: #4f3a27;
      font-size: 11px;
      font-family: inherit;
      cursor: pointer;
    }

    .at-paper-chip.active {
      background: #4d3523;
      border-color: #4d3523;
      color: #fff6e8;
      font-weight: 600;
    }

    .at-paper-add-toggle {
      padding: 4px 11px;
      border-radius: 999px;
      border: 1.5px solid #6b4628;
      background: rgba(107, 70, 40, 0.12);
      color: #3d2614;
      font-size: 11.5px;
      font-weight: 700;
      font-family: inherit;
      cursor: pointer;
    }

    .at-paper-add-drawer {
      display: none;
      flex-direction: column;
      gap: 8px;
      padding: 10px 11px;
      margin-bottom: 12px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.56);
      border: 1.2px dashed rgba(94, 64, 38, 0.36);
    }

    .at-paper-add-drawer.open { display: flex; }

    .at-paper-input {
      width: 100%;
      box-sizing: border-box;
      padding: 8px 10px;
      border-radius: 8px;
      border: 1px solid rgba(94, 64, 38, 0.28);
      background: rgba(255, 253, 247, 0.85);
      color: #2f2014;
      font-size: 13px;
      font-family: inherit;
    }

    .at-paper-input::placeholder { color: rgba(94, 64, 38, 0.48); }

    .at-paper-submit {
      padding: 6px 14px;
      border-radius: 8px;
      border: none;
      background: #4f3522;
      color: #fff7ea;
      font-size: 12px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
    }

    .at-paper-hint {
      font-size: 11px;
      color: rgba(74, 52, 34, 0.62);
      margin-bottom: 6px;
      display: flex;
      justify-content: space-between;
    }

    .at-paper-season-row {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .at-paper-season-row .at-paper-input {
      flex: 1;
      min-width: 0;
      padding: 6px 9px;
      font-size: 12.5px;
    }

    .at-paper-select {
      flex: 0 0 auto;
      padding: 6px 8px;
      border-radius: 8px;
      border: 1px solid rgba(94, 64, 38, 0.28);
      background: rgba(255, 253, 247, 0.9);
      color: #2f2014;
      font-size: 12.5px;
      font-family: inherit;
    }

    .at-dark-select {
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(250, 226, 196, 0.22);
      color: #f6ece0;
      border-radius: 9px;
      padding: 6px 10px;
      font-size: 12px;
      font-family: inherit;
    }

    .at-dark-select option {
      background: #1f1916;
      color: #f6ece0;
    }

    .at-season-group {
      margin-bottom: 10px;
    }

    .at-season-group:last-child {
      margin-bottom: 0;
    }

    .at-season-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin: 12px 0 3px;
      padding: 4px 9px;
      border-radius: 6px;
      background: rgba(94, 64, 38, 0.11);
      border-left: 3px solid #6b4628;
      color: #3d2614;
      font-size: 12.5px;
      font-weight: 700;
      letter-spacing: 0.06em;
    }

    .at-season-group:first-child .at-season-header {
      margin-top: 4px;
    }

    .at-season-header.uncategorized {
      background: rgba(94, 64, 38, 0.06);
      border-left-color: rgba(94, 64, 38, 0.35);
      color: rgba(74, 52, 34, 0.72);
    }

    .at-season-count {
      font-size: 10.5px;
      font-weight: 600;
      opacity: 0.72;
    }

    .at-sketch-row {
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 9px 2px;
      border-bottom: 1px dashed rgba(102, 72, 44, 0.22);
      transition: opacity 0.16s ease;
    }

    .at-sketch-row:last-child { border-bottom: none; }
    .at-sketch-row.done { opacity: 0.54; }

    .at-paper-fav {
      width: 24px;
      height: 24px;
      border: none;
      background: transparent;
      color: rgba(98, 68, 42, 0.32);
      font-size: 16px;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
      flex-shrink: 0;
      transition: transform 0.14s ease, color 0.14s ease;
    }

    .at-paper-fav:active { transform: scale(0.84); }
    .at-paper-fav.active { color: #d65a7b; }

    .at-paper-check {
      width: 21px;
      height: 21px;
      border: 1.8px solid #593e29;
      border-radius: 6px 8px 5px 7px / 7px 5px 8px 6px;
      background: rgba(255, 255, 255, 0.55);
      color: #fff9ef;
      font-size: 13px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
      padding: 0;
      transform: rotate(-2deg);
      transition: background 0.15s ease, transform 0.12s ease;
    }

    .at-paper-check:active { transform: scale(0.9) rotate(2deg); }
    .at-sketch-row.done .at-paper-check {
      background: #593e29;
      border-color: #593e29;
    }

    .at-paper-text-btn {
      flex: 1;
      min-width: 0;
      border: none;
      background: transparent;
      text-align: left;
      padding: 2px 0;
      cursor: pointer;
      font-family: inherit;
      color: #2f2014;
    }

    .at-paper-name {
      display: block;
      font-size: 14.5px;
      font-weight: 600;
      line-height: 1.38;
      word-break: break-word;
    }

    .at-sketch-row.done .at-paper-name {
      text-decoration: line-through;
      text-decoration-thickness: 1.8px;
      text-decoration-color: rgba(94, 64, 38, 0.72);
    }

    .at-paper-sub {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 5px;
      margin-top: 3px;
      font-size: 11px;
      color: rgba(74, 52, 34, 0.72);
    }

    .at-paper-tag {
      font-size: 10px;
      font-weight: 700;
      padding: 1px 6px;
      border-radius: 999px;
      background: rgba(94, 64, 38, 0.12);
      color: #4f3522;
    }

    .at-paper-tag.urgent,
    .at-paper-tag.overdue {
      background: #c64538;
      color: #fff7f0;
    }

    .at-paper-tag.soon {
      background: #d9822b;
      color: #fff8ee;
    }

    .at-paper-tag.done {
      background: #4e8c67;
      color: #f4fff8;
    }

    /* ---------- 通用彈窗元素 ---------- */
    .at-tab-row {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 7px;
      margin-bottom: 12px;
    }

    .at-tab-btn {
      padding: 9px 6px;
      border-radius: 12px;
      border: 1px solid rgba(250, 226, 196, 0.14);
      background: rgba(255, 255, 255, 0.04);
      color: #dfd0be;
      font-size: 13px;
      font-family: inherit;
      cursor: pointer;
    }

    .at-tab-btn.active {
      background: rgba(229, 169, 103, 0.22);
      border-color: rgba(229, 169, 103, 0.76);
      color: #fff6e8;
      font-weight: 600;
    }

    .at-chip-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
    }

    .at-ai-box {
      margin-top: 10px;
      padding: 11px 13px;
      border-radius: 12px;
      background: rgba(54, 38, 25, 0.45);
      border: 1px solid rgba(229, 169, 103, 0.36);
      font-size: 12.5px;
      line-height: 1.7;
      color: #f4e6d5;
      display: none;
    }

    .at-ai-box.show { display: block; }

    .at-mini-btn {
      padding: 5px 10px;
      border-radius: 9px;
      border: 1px solid rgba(250, 226, 196, 0.18);
      background: rgba(255, 255, 255, 0.05);
      color: #f2e5d6;
      font-size: 11.5px;
      font-family: inherit;
      cursor: pointer;
    }

    .at-mini-btn:hover { background: rgba(255, 255, 255, 0.12); }
    .at-mini-btn.primary {
      background: rgba(229, 169, 103, 0.22);
      border-color: rgba(229, 169, 103, 0.62);
      color: #fff3e2;
    }
    .at-mini-btn.danger {
      border-color: rgba(217, 122, 108, 0.42);
      color: #f3b2a8;
    }

    .at-date-input {
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(250, 226, 196, 0.22);
      color: #f6ece0;
      border-radius: 9px;
      padding: 6px 10px;
      font-size: 12px;
      font-family: inherit;
    }

    .at-detail-hero {
      display: flex;
      gap: 14px;
      align-items: flex-start;
      margin-bottom: 14px;
    }

    .at-detail-cover-box {
      width: 96px;
      aspect-ratio: 2 / 3;
      border-radius: 8px;
      overflow: hidden;
      flex-shrink: 0;
      border: 1px solid rgba(250, 226, 196, 0.24);
      background: rgba(255, 255, 255, 0.05);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      font-size: 11px;
      color: #cbbba7;
      line-height: 1.5;
    }

    .at-detail-cover-box img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .at-item-yanyu {
      padding: 10px 12px;
      border-radius: 10px;
      background: rgba(229, 169, 103, 0.12);
      border-left: 3px solid rgba(229, 169, 103, 0.72);
      font-size: 12.5px;
      line-height: 1.7;
      color: #f4e5d2;
      margin-bottom: 12px;
    }

    .at-due-pill {
      display: inline-block;
      font-size: 11px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
      background: rgba(124, 192, 235, 0.18);
      color: #a8d8f8;
    }

    .at-due-pill.soon { background: rgba(235, 168, 108, 0.22); color: #f6c999; }
    .at-due-pill.urgent { background: rgba(235, 140, 82, 0.28); color: #ffd4ad; }
    .at-due-pill.overdue { background: rgba(240, 123, 117, 0.26); color: #ffb9b5; }
    .at-due-pill.done { background: rgba(127, 209, 168, 0.2); color: #a7e6c5; }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     3. 建立獨立 DOM
     ========================= */
  [
    'atticSceneOverlay',
    'atticScreenOverlay',
    'atticCabinetOverlay',
    'atticPromptModal',
    'atticMonthlyModal',
    'atticAnimeNoteModal',
    'atticGameNoteModal',
    'atticDetailModal',
    'atticListModal'
  ].forEach((id) => document.getElementById(id)?.remove());

  // 3.1 閣樓主場景
  const atticOverlay = document.createElement('div');
  atticOverlay.id = 'atticSceneOverlay';
  atticOverlay.className = 'at-overlay';
  atticOverlay.innerHTML = `
    <div class="at-viewport" id="atViewport">
      <div class="at-stage" id="atStage">
        <img class="at-bg" id="atBgImg" src="./attic.jpg" alt="二樓閣樓影音室" decoding="async" />

        <div class="at-empty-bg hidden" id="atEmptyBg">
          <div style="font-size:15px; color:#f6ece0;">還沒有放二樓閣樓的照片</div>
          <div style="font-size:12px; line-height:1.7;">可以直接在這裡選照片，或把圖片命名為 attic.jpg 放進同資料夾</div>
          <label class="btn primary" style="cursor:pointer;">
            選擇閣樓照片
            <input type="file" id="atEmptyBgInput" accept="image/*" hidden />
          </label>
        </div>

        <div class="at-atmo-layer at-atmo-grade" id="atAtmoGrade"></div>
        <div class="at-atmo-layer" id="atAtmoTint"></div>
        <div class="at-atmo-layer at-lamp-glow" id="atLampGlow"></div>

        <button class="at-hotspot" type="button" id="atBtnShelf"
          style="left: 3%; top: 47%; width: 36%; height: 13%;" aria-label="影音展示櫃">
          <span class="at-dot"></span>
          <span class="at-label">影音櫃</span>
        </button>

        <button class="at-lamp-btn" type="button" id="atLampBtn" aria-label="開關閣樓暖燈與串燈">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 18h6"/>
            <path d="M10 22h4"/>
            <path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>
          </svg>
        </button>

        <button class="at-hotspot" type="button" id="atBtnScreen"
          style="left: 56%; top: 36%; width: 40%; height: 19%;" aria-label="投影幕">
          <span class="at-dot"></span>
          <span class="at-label">投影幕</span>
        </button>

        <button class="at-hotspot" type="button" id="atBtnPhone"
          style="left: 46%; top: 62%; width: 34%; height: 14%;" aria-label="手機">
          <span class="at-dot"></span>
          <span class="at-label">手機</span>
        </button>
      </div>
    </div>

    <div class="at-bottom-bar">
      <div class="at-bottom-group">
        <button class="at-pill" type="button" id="atBtnBackBedroom">↓ 下樓回房間</button>
      </div>
      <div class="at-bottom-group">
        <label class="at-pill" style="cursor:pointer;">
          換閣樓照片
          <input type="file" id="atQuickBgInput" accept="image/*" hidden />
        </label>
      </div>
    </div>
  `;

  // 3.2 投影幕互動全螢幕畫面
  const screenOverlay = document.createElement('div');
  screenOverlay.id = 'atticScreenOverlay';
  screenOverlay.className = 'at-screen-overlay';
  screenOverlay.innerHTML = `
    <img id="atScreenBgImg" class="at-screen-bg" src="./attic_screen.jpg" alt="閣樓影音互動背景" />
    <div class="at-screen-scrim"></div>

    <div class="at-screen-empty-hint hidden" id="atScreenEmptyHint">
      <div>還沒有放觀影／遊戲互動背景照片</div>
      <label class="btn primary" style="cursor:pointer;">
        選擇互動背景照片
        <input type="file" id="atScreenEmptyBgInput" accept="image/*" hidden />
      </label>
    </div>

    <div class="at-whisper" id="atWhisper"></div>

    <div class="at-screen-lower-controls">
      <button class="at-activity-pill" id="atActivityPill" type="button" title="點擊更改作品、模式或更換背景">
        <span class="at-warm-dot"></span>
        <span id="atActivityText">閣樓 · 追動漫</span>
      </button>

      <div class="at-cozy-row" id="atCozyRow">
        ${COZY_ACTIONS.map((a) => `
          <button class="at-cozy-btn" type="button" data-cozy="${a.id}">
            <span>${a.icon}</span>
            <span>${a.label}</span>
          </button>
        `).join('')}
      </div>
    </div>

    <div class="at-screen-bottom-bar">
      <button class="at-action-btn" id="atScreenEndBtn" type="button">
        <svg viewBox="0 0 24 24">
          <path d="M18 6L6 18"/>
          <path d="M6 6l12 12"/>
        </svg>
        <span>結束</span>
      </button>

      <button class="at-action-btn chat-btn" id="atScreenChatBtn" type="button">
        <svg viewBox="0 0 24 24">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
        </svg>
        <span>和他說話</span>
      </button>

      <button class="at-action-btn phone-btn" id="atScreenPhoneBtn" type="button">
        <span>📱</span>
        <span>手機</span>
      </button>
    </div>
  `;

  // 3.3 全螢幕黑灰壓克力＋強化玻璃 DVD 展示櫃
  const cabinetOverlay = document.createElement('div');
  cabinetOverlay.id = 'atticCabinetOverlay';
  cabinetOverlay.className = 'at-cab-overlay';
  cabinetOverlay.innerHTML = `
    <div class="at-cab-glow"></div>
    <div class="at-cab-header">
      <button class="at-cab-btn" type="button" id="atCabCloseBtn">‹ 回閣樓</button>
      <div class="at-cab-title">閣樓影音櫃</div>
      <div class="at-cab-header-actions">
        <button class="at-cab-btn" type="button" id="atCabBackupToggle">備份／Key</button>
        <button class="at-cab-btn primary" type="button" id="atCabAddMovieToggle">＋ 放 DVD</button>
      </div>
    </div>

    <div class="at-cab-scroll">
      <div class="at-cab-inner">
        <!-- 隱藏式：新增電影 DVD 抽屜（含 TMDB 自動搜尋海報與簡介） -->
        <div class="at-cab-drawer" id="atCabAddMovieDrawer">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:12.5px; color:#f0cfa0; font-weight:600;">放入一張新的電影 DVD</span>
            <button class="at-mini-btn" type="button" id="atToggleInlineTmdbKey" style="font-size:10.5px; padding:3px 8px;">TMDB Key</button>
          </div>

          <div class="at-search-row">
            <input class="input" id="atNewMovieTitle" type="text" placeholder="輸入電影名稱..." />
            <button class="at-search-btn" type="button" id="atBtnSearchTmdb">查 TMDB</button>
          </div>

          <div class="at-tmdb-key-box" id="atTmdbKeyInlineBox">
            <div>貼上免費的 TMDB API Key（或讀取權杖），就能自動抓電影繁中海報與簡介：</div>
            <div class="at-search-row">
              <input class="input" id="atInlineTmdbKeyInput" type="password" placeholder="貼上 TMDB API Key..." style="font-size:12px; padding:7px 10px;" />
              <button class="at-mini-btn primary" type="button" id="atInlineTmdbKeySave">儲存</button>
            </div>
          </div>

          <div class="at-search-results" id="atTmdbSearchResults"></div>

          <textarea class="input" id="atNewMovieSynopsis" rows="2" placeholder="劇情簡介（按「查 TMDB」會自動填入，也可手動貼上給晏聿參考）" style="font-size:12px; padding:8px 11px; resize:vertical;"></textarea>
          <input class="input" id="atNewMovieNote" type="text" placeholder="我的評價或想一起看的備註（選填）" style="font-size:12.5px; padding:8px 11px;" />

          <div class="at-draft-cover-preview" id="atDraftCoverPreview">
            <img id="atDraftCoverPreviewImg" src="" alt="封面預覽" />
            <span id="atDraftCoverPreviewText" style="flex:1;">已套用 TMDB 海報</span>
            <button class="at-mini-btn danger" type="button" id="atDraftCoverClear" style="padding:3px 8px; font-size:11px;">清除</button>
          </div>

          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; font-size:12px; color:#d8c6b0;">
            <span>自訂 DVD 海報（選填）</span>
            <label class="at-mini-btn" style="cursor:pointer;">
              <span id="atDraftCoverLabel">手動選照片</span>
              <input type="file" id="atDraftCoverInput" accept="image/*" hidden />
            </label>
          </div>
          <div class="row-actions" style="justify-content:flex-end; margin-top:2px;">
            <button class="at-mini-btn" type="button" id="atCancelAddMovieBtn">收起</button>
            <button class="btn primary" type="button" id="atBtnAddMovie" style="padding:7px 14px; font-size:12.5px;">放上櫃子</button>
          </div>
        </div>

        <!-- 隱藏式：備份與 TMDB Key 設定抽屜 -->
        <div class="at-cab-drawer" id="atCabBackupDrawer">
          <div style="font-size:12px; color:#f0cfa0; font-weight:600;">電影資料庫：TMDB API Key</div>
          <div class="at-search-row">
            <input class="input" id="atCabTmdbKeyInput" type="password" placeholder="貼上免費 TMDB API Key 或讀取權杖（動漫 Bangumi 免 Key）" style="font-size:12px; padding:7px 10px;" />
            <button class="at-mini-btn primary" type="button" id="atCabTmdbKeySave">儲存 Key</button>
          </div>
          <div style="height:1px; background:rgba(250,226,196,0.12); margin:2px 0;"></div>
          <div style="font-size:12px; color:#dfd0be;">動漫、電影、遊戲文字、簡介與本月精選皆會自動存檔，也可手動打包留一份 JSON 備份（手動上傳的海報留在本機，TMDB 海報網址會一起備份）。</div>
          <div class="row-actions" style="justify-content:flex-end; gap:8px;">
            <button class="at-mini-btn primary" type="button" id="atBtnExportLists">打包匯出</button>
            <label class="at-mini-btn" style="cursor:pointer;">
              匯入還原
              <input type="file" id="atInputImportLists" accept=".json,application/json" hidden />
            </label>
          </div>
        </div>

        <!-- 黑灰壓克力＋強化玻璃展示櫃本體 -->
        <div class="at-wood-cabinet">
          <div class="at-pin-section">
            <button class="at-pinned-pick" type="button" id="atPinnedPickCard"></button>

            <div class="at-sticky-pair">
              <button class="at-sticky-note at-sticky-anime" type="button" id="atStickyAnimeBtn"></button>
              <button class="at-sticky-note at-sticky-game" type="button" id="atStickyGameBtn"></button>
            </div>
          </div>

          <div class="at-dvd-bar">
            <span class="at-dvd-bar-title" id="atDvdBarTitle">電影 DVD 收藏</span>
            <div class="at-filter-pills" id="atMovieFilterRow">
              <button class="at-chip active" type="button" data-mfilter="all">全部</button>
              <button class="at-chip" type="button" data-mfilter="fav">♥ 最愛</button>
              <button class="at-chip" type="button" data-mfilter="todo">未看</button>
              <button class="at-chip" type="button" data-mfilter="done">已看</button>
            </div>
          </div>

          <div class="at-shelves-stack" id="atDvdShelves"></div>
        </div>
      </div>
    </div>
  `;

  // 3.4 點投影幕時的活動選擇彈窗
  const promptModal = document.createElement('div');
  promptModal.id = 'atticPromptModal';
  promptModal.className = 'at-modal-backdrop';
  promptModal.innerHTML = `
    <div class="modal-card">
      <div class="modal-header">
        <h2 class="modal-title" id="atPromptTitle">今天在閣樓要做什麼？</h2>
        <button class="close-btn" type="button" id="atPromptClose">×</button>
      </div>
      <div class="modal-body">
        <div class="at-tab-row" id="atPromptModeTabs">
          <button class="at-tab-btn active" type="button" data-at-mode="anime">追動漫</button>
          <button class="at-tab-btn" type="button" data-at-mode="movie">看電影</button>
          <button class="at-tab-btn" type="button" data-at-mode="game">打遊戲</button>
        </div>

        <div class="field">
          <label for="atTitleInput" id="atTitleLabel">作品名稱（選填，可從下方待看清單直接點）</label>
          <input class="input" id="atTitleInput" type="text" placeholder="例如：葬送的芙莉蓮、排球少年..." />
          <div class="at-chip-row" id="atQuickListChips"></div>
        </div>

        <div class="row-actions" style="margin-bottom:10px;">
          <button class="btn" type="button" id="atBtnAiPick" style="font-size:12.5px;">✨ 讓晏聿幫我挑一部</button>
          <button class="btn" type="button" id="atBtnOpenListFromPrompt" style="font-size:12.5px;">打開影音櫃</button>
        </div>
        <div class="at-ai-box" id="atPromptAiBox"></div>

        <div class="row-actions" style="justify-content:space-between; margin-top:16px;">
          <label class="btn" style="cursor:pointer;">
            換互動背景圖
            <input type="file" id="atPromptScreenBgInput" accept="image/*" hidden />
          </label>
          <div class="row-actions">
            <button class="btn" type="button" id="atPromptCancel">取消</button>
            <button class="btn primary" type="button" id="atPromptConfirm">開始</button>
          </div>
        </div>
      </div>
    </div>
  `;

  // 3.5 晏聿的本月精選展開彈窗
  const monthlyModal = document.createElement('div');
  monthlyModal.id = 'atticMonthlyModal';
  monthlyModal.className = 'at-modal-backdrop';
  monthlyModal.innerHTML = `
    <div class="modal-card">
      <div class="modal-header">
        <h2 class="modal-title" id="atMonthlyModalTitle">晏聿的本月精選</h2>
        <button class="close-btn" type="button" id="atMonthlyModalClose">×</button>
      </div>
      <div class="modal-body" id="atMonthlyModalBody"></div>
    </div>
  `;

  // 3.6 展開後的「動漫手繪紙條」彈窗（含 Bangumi 搜尋）
  const animeNoteModal = document.createElement('div');
  animeNoteModal.id = 'atticAnimeNoteModal';
  animeNoteModal.className = 'at-modal-backdrop';
  animeNoteModal.innerHTML = `
    <div class="at-paper-sheet anime-theme">
      <div class="at-paper-tape"></div>
      <div class="at-paper-header">
        <h3 class="at-paper-title">✎ 動漫追番清單</h3>
        <button class="at-paper-close" type="button" id="atAnimeNoteClose">×</button>
      </div>
      <div class="at-paper-body">
        <div class="at-paper-toolbar">
          <div class="at-filter-pills" id="atAnimeFilterRow">
            <button class="at-paper-chip active" type="button" data-afilter="all">全部</button>
            <button class="at-paper-chip" type="button" data-afilter="fav">♥ 最愛</button>
            <button class="at-paper-chip" type="button" data-afilter="todo">未看</button>
            <button class="at-paper-chip" type="button" data-afilter="done">已打勾</button>
          </div>
          <button class="at-paper-add-toggle" type="button" id="atAnimeAddToggle">＋ 寫上新番</button>
        </div>

        <div class="at-paper-add-drawer" id="atAnimeAddDrawer">
          <div class="at-paper-search-row">
            <input class="at-paper-input" id="atNewAnimeTitle" type="text" placeholder="輸入動漫名稱..." />
            <button class="at-paper-search-btn" type="button" id="atBtnSearchBgmAnime">查 Bangumi</button>
          </div>
          <div class="at-paper-search-results" id="atBgmAnimeResults"></div>
          <div class="at-paper-season-row">
            <input class="at-paper-input" id="atNewAnimeYear" type="text" inputmode="numeric" maxlength="4" placeholder="年份（如 2022，選填）" />
            <select class="at-paper-select" id="atNewAnimeSeason" aria-label="播映季別">
              <option value="">季別（選填）</option>
              <option value="01">冬（1月）</option>
              <option value="04">春（4月）</option>
              <option value="07">夏（7月）</option>
              <option value="10">秋（10月）</option>
            </select>
          </div>
          <textarea class="at-paper-input" id="atNewAnimeSynopsis" rows="2" placeholder="作品簡介（查 Bangumi 會自動填入，選填）" style="font-size:12px; resize:vertical;"></textarea>
          <input class="at-paper-input" id="atNewAnimeNote" type="text" placeholder="進度或我的短評（選填，如看到第 6 集）" />
          <div style="display:flex; justify-content:flex-end; gap:8px;">
            <button class="at-paper-chip" type="button" id="atAnimeAddCancel">收起</button>
            <button class="at-paper-submit" type="button" id="atAnimeAddSubmit">寫上去</button>
          </div>
        </div>

        <div class="at-paper-hint">
          <span>♥ 收藏 · 點框打勾 · 點字看我們評價</span>
          <span id="atAnimeCountText"></span>
        </div>

        <div id="atAnimeNoteList"></div>
      </div>
    </div>
  `;

  // 3.7 展開後的「遊戲期限倒數便利貼」彈窗（含 Bangumi 遊戲搜尋）
  const gameNoteModal = document.createElement('div');
  gameNoteModal.id = 'atticGameNoteModal';
  gameNoteModal.className = 'at-modal-backdrop';
  gameNoteModal.innerHTML = `
    <div class="at-paper-sheet game-theme">
      <div class="at-paper-tape"></div>
      <div class="at-paper-header">
        <h3 class="at-paper-title">⏳ 遊戲劇情期限便條</h3>
        <button class="at-paper-close" type="button" id="atGameNoteClose">×</button>
      </div>
      <div class="at-paper-body">
        <div class="at-paper-toolbar">
          <div class="at-filter-pills" id="atGameFilterRow">
            <button class="at-paper-chip active" type="button" data-gfilter="all">全部</button>
            <button class="at-paper-chip" type="button" data-gfilter="fav">♥ 最愛</button>
            <button class="at-paper-chip" type="button" data-gfilter="todo">未完成</button>
            <button class="at-paper-chip" type="button" data-gfilter="done">已破關</button>
          </div>
          <button class="at-paper-add-toggle" type="button" id="atGameAddToggle">＋ 記一款</button>
        </div>

        <div class="at-paper-add-drawer" id="atGameAddDrawer">
          <div class="at-paper-search-row">
            <input class="at-paper-input" id="atNewGameTitle" type="text" placeholder="輸入遊戲名稱..." />
            <button class="at-paper-search-btn" type="button" id="atBtnSearchBgmGame">查 Bangumi</button>
          </div>
          <div class="at-paper-search-results" id="atBgmGameResults"></div>
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; font-size:12px; color:#4f3522;">
            <label for="atNewGameDue">目標看完劇情日期</label>
            <input class="at-paper-input" id="atNewGameDue" type="date" style="width:auto; padding:5px 8px; font-size:12px;" />
          </div>
          <textarea class="at-paper-input" id="atNewGameSynopsis" rows="2" placeholder="遊戲或劇情簡介（查 Bangumi 自動填入，選填）" style="font-size:12px; resize:vertical;"></textarea>
          <input class="at-paper-input" id="atNewGameNote" type="text" placeholder="備註或評價（選填，如活動期限／主線第幾章）" />
          <div style="display:flex; justify-content:flex-end; gap:8px;">
            <button class="at-paper-chip" type="button" id="atGameAddCancel">收起</button>
            <button class="at-paper-submit" type="button" id="atGameAddSubmit">記下來</button>
          </div>
        </div>

        <div class="at-paper-hint">
          <span>依目標日期由近到遠排序 · 點字看評價</span>
          <span id="atGameCountText"></span>
        </div>

        <div id="atGameNoteList"></div>
      </div>
    </div>
  `;

  // 3.8 作品詳情彈窗
  const detailModal = document.createElement('div');
  detailModal.id = 'atticDetailModal';
  detailModal.className = 'at-modal-backdrop';
  detailModal.innerHTML = `
    <div class="modal-card">
      <div class="modal-header">
        <h2 class="modal-title" id="atDetailHeading">作品詳情</h2>
        <button class="close-btn" type="button" id="atDetailClose">×</button>
      </div>
      <div class="modal-body" id="atDetailBody"></div>
    </div>
  `;

  document.body.appendChild(atticOverlay);
  document.body.appendChild(screenOverlay);
  document.body.appendChild(cabinetOverlay);
  document.body.appendChild(promptModal);
  document.body.appendChild(monthlyModal);
  document.body.appendChild(animeNoteModal);
  document.body.appendChild(gameNoteModal);
  document.body.appendChild(detailModal);

  /* =========================
     4. 設定面板加入閣樓照片與 TMDB Key 管理
     ========================= */
  const settingsModalBody = document.querySelector('#settingsModal .modal-body');
  if (settingsModalBody && !document.getElementById('atSettingsSection')) {
    const sec = document.createElement('div');
    sec.id = 'atSettingsSection';
    sec.className = 'section-block';
    sec.innerHTML = `
      <h3 class="section-title">二樓閣樓設定</h3>
      <div class="field">
        <label>閣樓主畫面背景</label>
        <div class="row-actions">
          <label class="btn primary" style="cursor:pointer;">
            選擇閣樓照片
            <input type="file" id="atSettingsBgInput" accept="image/*" hidden />
          </label>
          <button class="btn" type="button" id="atSettingsResetBg">恢復預設 (attic.jpg)</button>
        </div>
      </div>
      <div class="field">
        <label>投影互動畫面背景</label>
        <div class="row-actions">
          <label class="btn primary" style="cursor:pointer;">
            選擇互動背景
            <input type="file" id="atSettingsScreenBgInput" accept="image/*" hidden />
          </label>
          <button class="btn" type="button" id="atSettingsResetScreenBg">恢復預設 (attic_screen.jpg)</button>
        </div>
      </div>
      <div class="field" style="margin-bottom:0;">
        <label for="atSettingsTmdbKey">電影 TMDB API Key（選填，用於自動抓海報與簡介）</label>
        <div class="row-actions">
          <input class="input" id="atSettingsTmdbKey" type="password" placeholder="貼上免費 TMDB API Key 或讀取權杖" style="flex:1;" />
          <button class="btn primary" type="button" id="atSettingsSaveTmdbKey">儲存</button>
        </div>
      </div>
      <p class="hint-text">照片會存在瀏覽器本機資料庫裡，重整也不會不見；動漫 Bangumi 查詢免填 Key。</p>
    `;

    const rdSec = document.getElementById('rdSettingsSection');
    const brSec = document.getElementById('brSettingsSection');
    const firstSec = settingsModalBody.querySelector('.section-block');
    const anchor = rdSec || brSec || firstSec;
    if (anchor && anchor.nextSibling) settingsModalBody.insertBefore(sec, anchor.nextSibling);
    else settingsModalBody.appendChild(sec);
  }

  /* =========================
     5. DOM 參照與執行狀態
     ========================= */
  const atViewport = document.getElementById('atViewport');
  const atStage = document.getElementById('atStage');
  const atBgImg = document.getElementById('atBgImg');
  const atEmptyBg = document.getElementById('atEmptyBg');
  const atAtmoGrade = document.getElementById('atAtmoGrade');
  const atAtmoTint = document.getElementById('atAtmoTint');
  const atLampGlow = document.getElementById('atLampGlow');
  const atLampBtn = document.getElementById('atLampBtn');

  const atScreenBgImg = document.getElementById('atScreenBgImg');
  const atScreenEmptyHint = document.getElementById('atScreenEmptyHint');
  const atActivityText = document.getElementById('atActivityText');
  const atWhisper = document.getElementById('atWhisper');

  const atPromptTitle = document.getElementById('atPromptTitle');
  const atPromptConfirm = document.getElementById('atPromptConfirm');
  const atTitleInput = document.getElementById('atTitleInput');
  const atQuickListChips = document.getElementById('atQuickListChips');
  const atPromptAiBox = document.getElementById('atPromptAiBox');
  const atBtnAiPick = document.getElementById('atBtnAiPick');

  // 影音櫃 DOM
  const atCabAddMovieDrawer = document.getElementById('atCabAddMovieDrawer');
  const atCabBackupDrawer = document.getElementById('atCabBackupDrawer');
  const atNewMovieTitle = document.getElementById('atNewMovieTitle');
  const atNewMovieSynopsis = document.getElementById('atNewMovieSynopsis');
  const atNewMovieNote = document.getElementById('atNewMovieNote');
  const atBtnSearchTmdb = document.getElementById('atBtnSearchTmdb');
  const atTmdbKeyInlineBox = document.getElementById('atTmdbKeyInlineBox');
  const atInlineTmdbKeyInput = document.getElementById('atInlineTmdbKeyInput');
  const atTmdbSearchResults = document.getElementById('atTmdbSearchResults');
  const atDraftCoverPreview = document.getElementById('atDraftCoverPreview');
  const atDraftCoverPreviewImg = document.getElementById('atDraftCoverPreviewImg');
  const atDraftCoverPreviewText = document.getElementById('atDraftCoverPreviewText');
  const atDraftCoverInput = document.getElementById('atDraftCoverInput');
  const atDraftCoverLabel = document.getElementById('atDraftCoverLabel');
  const atCabTmdbKeyInput = document.getElementById('atCabTmdbKeyInput');
  const atSettingsTmdbKey = document.getElementById('atSettingsTmdbKey');
  const atPinnedPickCard = document.getElementById('atPinnedPickCard');
  const atStickyAnimeBtn = document.getElementById('atStickyAnimeBtn');
  const atStickyGameBtn = document.getElementById('atStickyGameBtn');
  const atDvdBarTitle = document.getElementById('atDvdBarTitle');
  const atDvdShelves = document.getElementById('atDvdShelves');

  // 展開紙條 DOM
  const atMonthlyModalTitle = document.getElementById('atMonthlyModalTitle');
  const atMonthlyModalBody = document.getElementById('atMonthlyModalBody');
  const atAnimeAddDrawer = document.getElementById('atAnimeAddDrawer');
  const atNewAnimeTitle = document.getElementById('atNewAnimeTitle');
  const atNewAnimeYear = document.getElementById('atNewAnimeYear');
  const atNewAnimeSeason = document.getElementById('atNewAnimeSeason');
  const atNewAnimeSynopsis = document.getElementById('atNewAnimeSynopsis');
  const atNewAnimeNote = document.getElementById('atNewAnimeNote');
  const atBtnSearchBgmAnime = document.getElementById('atBtnSearchBgmAnime');
  const atBgmAnimeResults = document.getElementById('atBgmAnimeResults');
  const atAnimeCountText = document.getElementById('atAnimeCountText');
  const atAnimeNoteList = document.getElementById('atAnimeNoteList');

  const atGameAddDrawer = document.getElementById('atGameAddDrawer');
  const atNewGameTitle = document.getElementById('atNewGameTitle');
  const atNewGameDue = document.getElementById('atNewGameDue');
  const atNewGameSynopsis = document.getElementById('atNewGameSynopsis');
  const atNewGameNote = document.getElementById('atNewGameNote');
  const atBtnSearchBgmGame = document.getElementById('atBtnSearchBgmGame');
  const atBgmGameResults = document.getElementById('atBgmGameResults');
  const atGameCountText = document.getElementById('atGameCountText');
  const atGameNoteList = document.getElementById('atGameNoteList');

  const atDetailHeading = document.getElementById('atDetailHeading');
  const atDetailBody = document.getElementById('atDetailBody');

  let isAtticOpen = false;
  let isScreenOpen = false;
  let isCabinetOpen = false;
  let promptMode = runtime.mode || 'anime';
  let movieFilter = 'all';
  let animeFilter = 'all';
  let gameFilter = 'all';
  let draftCoverFile = null;
  let draftMovieCoverUrl = '';
  let draftMovieMeta = '';
  let draftAnimeMeta = '';
  let draftGameMeta = '';
  let bgObjectUrl = null;
  let screenBgObjectUrl = null;
  let whisperTimer = null;
  let aiBusy = false;

  function syncTmdbKeyInputs() {
    const val = config.tmdbApiKey || '';
    if (atInlineTmdbKeyInput) atInlineTmdbKeyInput.value = val;
    if (atCabTmdbKeyInput) atCabTmdbKeyInput.value = val;
    if (atSettingsTmdbKey) atSettingsTmdbKey.value = val;
  }

  function updateTmdbApiKey(nextKey) {
    config.tmdbApiKey = String(nextKey || '').trim();
    saveConfig(config);
    syncTmdbKeyInputs();
    app.showToast(config.tmdbApiKey ? 'TMDB API Key 已儲存' : '已清除 TMDB API Key');
  }

  function resetMovieDraft() {
    draftCoverFile = null;
    draftMovieCoverUrl = '';
    draftMovieMeta = '';
    atDraftCoverLabel.textContent = '手動選照片';
    atDraftCoverInput.value = '';
    atDraftCoverPreview.classList.remove('show');
    atDraftCoverPreviewImg.src = '';
    atTmdbSearchResults.innerHTML = '';
    atTmdbSearchResults.classList.remove('open');
  }

  function showMovieDraftCoverPreview(src, label) {
    if (!src) {
      atDraftCoverPreview.classList.remove('show');
      atDraftCoverPreviewImg.src = '';
      return;
    }
    atDraftCoverPreviewImg.src = src;
    atDraftCoverPreviewText.textContent = label || '封面預覽';
    atDraftCoverPreview.classList.add('show');
  }

  syncTmdbKeyInputs();

  /* =========================
     6. 照片載入與舞台比例鎖定
     ========================= */
  function syncAtticStageSize(centerView = false) {
    if (!isAtticOpen) return;
    const ratio = (atBgImg.naturalWidth && atBgImg.naturalHeight)
      ? (atBgImg.naturalWidth / atBgImg.naturalHeight)
      : (9 / 16);
    const vh = window.innerHeight;
    const stageW = Math.round(vh * ratio);
    atStage.style.height = `${vh}px`;
    atStage.style.width = `${stageW}px`;

    if (centerView && atViewport.scrollWidth > atViewport.clientWidth) {
      atViewport.scrollLeft = (atViewport.scrollWidth - atViewport.clientWidth) / 2;
    }
  }

  async function loadSavedAtticImages() {
    try {
      const blob = await app.db.get('kv', BG_DB_KEY);
      if (blob instanceof Blob) {
        if (bgObjectUrl) URL.revokeObjectURL(bgObjectUrl);
        bgObjectUrl = URL.createObjectURL(blob);
        atBgImg.src = bgObjectUrl;
      }
    } catch {}

    try {
      const sBlob = await app.db.get('kv', SCREEN_BG_DB_KEY);
      if (sBlob instanceof Blob) {
        if (screenBgObjectUrl) URL.revokeObjectURL(screenBgObjectUrl);
        screenBgObjectUrl = URL.createObjectURL(sBlob);
        atScreenBgImg.src = screenBgObjectUrl;
      }
    } catch {}
  }

  async function saveAtticBgFile(file) {
    if (!file) return;
    try {
      const blob = await compressImageToBlob(file, 1600, 0.85);
      await app.db.set('kv', blob, BG_DB_KEY);
      if (bgObjectUrl) URL.revokeObjectURL(bgObjectUrl);
      bgObjectUrl = URL.createObjectURL(blob);
      atBgImg.src = bgObjectUrl;
      app.showToast('閣樓主畫面照片已更新並儲存');
    } catch {
      app.showToast('照片儲存失敗，請再試一次');
    }
  }

  async function saveScreenBgFile(file) {
    if (!file) return;
    try {
      const blob = await compressImageToBlob(file, 1600, 0.85);
      await app.db.set('kv', blob, SCREEN_BG_DB_KEY);
      if (screenBgObjectUrl) URL.revokeObjectURL(screenBgObjectUrl);
      screenBgObjectUrl = URL.createObjectURL(blob);
      atScreenBgImg.src = screenBgObjectUrl;
      app.showToast('閣樓互動背景照片已更新並儲存');
    } catch {
      app.showToast('照片儲存失敗，請再試一次');
    }
  }

  atBgImg.addEventListener('load', () => {
    atEmptyBg.classList.add('hidden');
    syncAtticStageSize(true);
  });
  atBgImg.addEventListener('error', () => {
    atEmptyBg.classList.remove('hidden');
    syncAtticStageSize(true);
  });
  atScreenBgImg.addEventListener('load', () => {
    atScreenBgImg.classList.add('loaded');
    atScreenEmptyHint.classList.add('hidden');
  });
  atScreenBgImg.addEventListener('error', () => {
    atScreenBgImg.classList.remove('loaded');
    atScreenEmptyHint.classList.remove('hidden');
  });

  ['atEmptyBgInput', 'atQuickBgInput', 'atSettingsBgInput'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', async (e) => {
      await saveAtticBgFile(e.target.files?.[0]);
      e.target.value = '';
    });
  });

  ['atScreenEmptyBgInput', 'atPromptScreenBgInput', 'atSettingsScreenBgInput'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', async (e) => {
      await saveScreenBgFile(e.target.files?.[0]);
      e.target.value = '';
    });
  });

  document.getElementById('atSettingsResetBg')?.addEventListener('click', async () => {
    await app.db.delete('kv', BG_DB_KEY);
    if (bgObjectUrl) { URL.revokeObjectURL(bgObjectUrl); bgObjectUrl = null; }
    atBgImg.src = './attic.jpg';
    app.showToast('已切回預設 attic.jpg');
  });

  document.getElementById('atSettingsResetScreenBg')?.addEventListener('click', async () => {
    await app.db.delete('kv', SCREEN_BG_DB_KEY);
    if (screenBgObjectUrl) { URL.revokeObjectURL(screenBgObjectUrl); screenBgObjectUrl = null; }
    atScreenBgImg.src = './attic_screen.jpg';
    app.showToast('已切回預設 attic_screen.jpg');
  });

  document.getElementById('atSettingsSaveTmdbKey')?.addEventListener('click', () => {
    updateTmdbApiKey(atSettingsTmdbKey?.value || '');
  });

  /* =========================
     7. 天色與燈光
     ========================= */
  function applyAtticLighting() {
    if (!isAtticOpen) return;
    const env = app.getEnvState ? app.getEnvState() : {
      minutes: new Date().getHours() * 60 + new Date().getMinutes(),
      effectiveTime: 'night',
      weather: 'clear'
    };
    const light = sampleLighting((env.minutes ?? 1200) / 60);
    const weatherBonus = env.weather === 'rain' ? 0.06 : (env.weather === 'fog' ? 0.03 : 0);
    const baseDark = Math.min(0.64, light.dark + weatherBonus);
    const lit = isLampLit(env);

    if (lit) {
      const topDark = (baseDark * 0.70).toFixed(3);
      const bottomDark = (baseDark * 0.30).toFixed(3);
      atAtmoGrade.style.background = `linear-gradient(180deg, rgba(${light.r},${light.g},${light.b},${topDark}) 0%, rgba(${light.r},${light.g},${light.b},${bottomDark}) 100%)`;
      atLampGlow.style.opacity = (0.36 + baseDark * 0.62).toFixed(2);
    } else {
      atAtmoGrade.style.background = `rgba(${light.r},${light.g},${light.b},${baseDark.toFixed(3)})`;
      atLampGlow.style.opacity = '0';
    }

    const [tr, tg, tb, ta] = light.tint;
    atAtmoTint.style.background = ta > 0.005 ? `rgba(${tr},${tg},${tb},${ta.toFixed(3)})` : 'transparent';
    atLampBtn.classList.toggle('on', lit);
    atLampBtn.title = lit ? '閣樓暖燈與串燈已點亮（點擊切換）' : '點亮閣樓落地燈與串燈';
  }

  atLampBtn.addEventListener('click', () => {
    const env = app.getEnvState ? app.getEnvState() : {};
    const currentlyLit = isLampLit(env);
    config.lampMode = currentlyLit ? 'off' : 'on';
    saveConfig(config);
    applyAtticLighting();
    app.showToast(currentlyLit ? '關暗了閣樓的燈' : '點亮了閣樓暖燈與串燈');
  });

  /* =========================
     8. 閣樓與投影互動畫面開關控制
     ========================= */
  function openAtticScene(params = {}) {
    config = loadConfig();
    runtime = loadRuntimeState();
    listsData = loadLists();
    monthlyPicks = loadMonthlyPicks();
    syncTmdbKeyInputs();

    isAtticOpen = true;
    atticOverlay.classList.add('open');
    syncAtticStageSize(true);
    applyAtticLighting();
    app.emit('attic:enter', { inAttic: true });

    if (params?.openScreen || runtime.active) {
      openScreenView();
    }
  }

  function closeAtticScene() {
    closeScreenViewOnly();
    closePromptModal();
    closeDetailModal();
    closeMonthlyModal();
    closeAnimeNoteModal();
    closeGameNoteModal();
    closeCabinetOverlay();
    isAtticOpen = false;
    atticOverlay.classList.remove('open');
    app.emit('attic:leave', { inAttic: false });
  }

  function updateActivityPill() {
    const meta = MODE_META[runtime.mode] || MODE_META.anime;
    const title = (runtime.title || '').trim();
    atActivityText.textContent = title
      ? `閣樓 · ${meta.label}《${title}》`
      : `閣樓 · 一起${meta.label}`;
  }

  function openScreenView() {
    isScreenOpen = true;
    document.body.classList.add('in-attic-screen');
    updateActivityPill();
    screenOverlay.classList.add('open');
  }

  function closeScreenViewOnly() {
    isScreenOpen = false;
    document.body.classList.remove('in-attic-screen');
    screenOverlay.classList.remove('open');
  }

  function showAtticWhisper(text) {
    atWhisper.textContent = text;
    atWhisper.classList.add('show');
    clearTimeout(whisperTimer);
    whisperTimer = setTimeout(() => atWhisper.classList.remove('show'), 3400);
  }

  function startOrUpdateSession(mode, titleText) {
    const validMode = MODE_META[mode] ? mode : 'anime';
    const cleanTitle = String(titleText || '').trim();
    const meta = MODE_META[validMode];
    const wasActive = runtime.active;

    runtime.active = true;
    runtime.mode = validMode;
    runtime.title = cleanTitle;
    if (!wasActive || !runtime.startedAt) runtime.startedAt = Date.now();
    saveRuntimeState(runtime);

    const presence = app.getPresence ? app.getPresence() : null;
    if (!presence || presence.yanyu?.mode === 'home') {
      const desc = cleanTitle
        ? `正窩在二樓閣樓陪霽初一起${meta.verb}《${cleanTitle}》。`
        : `正窩在二樓閣樓陪霽初一起${meta.label}。`;
      app.setYanyuPresence({ location: '小木屋 · 閣樓', activity: desc });
    }

    app.emit('attic:session_start', {
      mode: validMode,
      modeLabel: meta.label,
      title: cleanTitle,
      startedAt: runtime.startedAt
    });

    openScreenView();
    app.showToast(cleanTitle ? `開始在閣樓${meta.verb}《${cleanTitle}》` : `開始在閣樓${meta.label}`);
  }

  function endAtticSession() {
    const now = Date.now();
    const meta = MODE_META[runtime.mode] || MODE_META.anime;
    const prevTitle = runtime.title || '';
    const mins = runtime.startedAt ? Math.max(1, Math.round((now - runtime.startedAt) / 60000)) : 0;

    runtime.lastSessionSummary = {
      mode: runtime.mode,
      modeLabel: meta.label,
      title: prevTitle,
      durationMinutes: mins,
      endedAt: now
    };
    runtime.active = false;
    runtime.startedAt = 0;
    saveRuntimeState(runtime);

    closeScreenViewOnly();

    const presence = app.getPresence ? app.getPresence() : null;
    if (presence && presence.yanyu?.mode === 'home') {
      const doneText = prevTitle
        ? `剛在閣樓陪霽初${meta.verb}《${prevTitle}》完，正待在屋裡。`
        : `剛在閣樓陪霽初放鬆完，正待在屋裡。`;
      app.setYanyuPresence({ location: '小木屋 · 閣樓', activity: doneText });
    }

    app.emit('attic:session_end', runtime.lastSessionSummary);
    app.showToast('結束了投影時間，回到閣樓');
  }

  /* =========================
     9. 點投影幕的活動選擇彈窗
     ========================= */
  function syncPromptUI() {
    const meta = MODE_META[promptMode] || MODE_META.anime;
    promptModal.querySelectorAll('[data-at-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.atMode === promptMode);
    });
    atTitleInput.placeholder = meta.placeholder;
    atPromptTitle.textContent = isScreenOpen ? '更換正在看／玩的內容' : '今天在閣樓要做什麼？';
    atPromptConfirm.textContent = isScreenOpen ? '套用' : `開始${meta.label}`;

    const todos = (listsData[promptMode] || []).filter((x) => !x.done).slice(0, 8);
    if (todos.length) {
      atQuickListChips.innerHTML = todos.map((item) => `
        <button class="at-chip" type="button" data-pick-title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</button>
      `).join('');
      atQuickListChips.querySelectorAll('[data-pick-title]').forEach((btn) => {
        btn.addEventListener('click', () => { atTitleInput.value = btn.dataset.pickTitle; });
      });
    } else {
      atQuickListChips.innerHTML = `<span class="hint-text" style="margin:0;">（影音櫃裡還沒有待看的${meta.label.slice(1)}，也可以直接打字輸入）</span>`;
    }
  }

  function openPromptModal(presetMode = '', presetTitle = '') {
    promptMode = MODE_META[presetMode] ? presetMode : (runtime.mode || 'anime');
    atTitleInput.value = presetTitle || (isScreenOpen ? (runtime.title || '') : '');
    atPromptAiBox.classList.remove('show');
    atPromptAiBox.textContent = '';
    syncPromptUI();
    promptModal.classList.add('open');
  }

  function closePromptModal() { promptModal.classList.remove('open'); }

  async function askYanyuToPickForTonight() {
    if (aiBusy) return;
    const meta = MODE_META[promptMode] || MODE_META.anime;
    const todos = (listsData[promptMode] || []).filter((x) => !x.done);
    const allTodos = ['anime', 'movie', 'game'].flatMap((k) =>
      (listsData[k] || []).filter((x) => !x.done).map((x) => `[${MODE_META[k].label.slice(1)}] ${x.title}${x.note ? `（${x.note}）` : ''}`)
    );

    aiBusy = true;
    atBtnAiPick.disabled = true;
    atBtnAiPick.textContent = '晏聿正在挑...';
    atPromptAiBox.classList.add('show');
    atPromptAiBox.textContent = '正在翻你們的閣樓清單，幫你選一部適合今天的……';

    try {
      const env = app.getEnvState ? app.getEnvState() : {};
      const slotMap = { morning: '早上', afternoon: '午後', dusk: '傍晚', night: '晚上' };
      const timeLabel = slotMap[env.effectiveTime] || '今天';

      const listHint = todos.length
        ? `目前「${meta.label}」未完成清單有：${todos.map((x) => {
            const extra = [x.note, x.synopsis ? `簡介：${x.synopsis.slice(0, 70)}` : ''].filter(Boolean).join('；');
            return x.title + (extra ? `(${extra})` : '');
          }).join('、')}。請優先從中挑一部。`
        : (allTodos.length
          ? `目前這個分類還沒加待看清單，其他分類清單有：${allTodos.slice(0, 12).join('、')}。你可以推薦一部適合「${meta.label}」的作品。`
          : `目前清單還是空的，請依現在時間（${timeLabel}）推薦一部氣氛很適合在溫馨木屋閣樓一起「${meta.label}」的真實知名作品。`);

      const systemPrompt = '你是晏聿，35歲書系主編，霽初的年上伴侶。語氣溫和、自然、貼近、帶一點偏心與生活感，不要像客服或公式化條列。請嚴格只回傳 JSON：{"title":"作品名稱","reason":"用晏聿對霽初說話的口氣寫40到85字推薦理由，不要加書名號以外的格式符號"}。';
      const userPrompt = `現在是${timeLabel}，我們在二樓閣樓想「${meta.label}」。${listHint}`;

      const raw = await app.callAI({
        systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        temperature: 0.85
      });

      const match = raw.match(/\{[\s\S]*\}/);
      let pickedTitle = '';
      let reason = raw.trim();
      if (match) {
        try {
          const obj = JSON.parse(match[0]);
          pickedTitle = String(obj.title || '').replace(/[《》「」]/g, '').trim();
          reason = String(obj.reason || '').trim() || reason;
        } catch {}
      }

      if (pickedTitle) {
        atTitleInput.value = pickedTitle;
        atPromptAiBox.innerHTML = `<strong style="color:#ffe5bc; font-weight:500;">晏聿幫你選了《${escapeHtml(pickedTitle)}》</strong><div style="margin-top:4px;">「${escapeHtml(reason)}」</div>`;
      } else {
        atPromptAiBox.textContent = reason || '晏聿思考了一下，還是想聽聽你今天的心情。';
      }
    } catch (err) {
      atPromptAiBox.textContent = `暫時沒辦法連線挑片：${err.message || '請確認設定裡的 API Key'}`;
    } finally {
      aiBusy = false;
      atBtnAiPick.disabled = false;
      atBtnAiPick.textContent = '✨ 讓晏聿幫我挑一部';
    }
  }

  /* =========================
     10. 影音櫃資料操作與排序
     ========================= */
  function sortItems(category, list) {
    return list.slice().sort((a, b) => {
      const doneDiff = Number(Boolean(a.done)) - Number(Boolean(b.done));
      if (doneDiff !== 0) return doneDiff;

      if (category === 'game') {
        const aDue = a.dueDate || '9999-99-99';
        const bDue = b.dueDate || '9999-99-99';
        if (aDue !== bDue) return aDue.localeCompare(bDue);
      }

      const favDiff = Number(Boolean(b.favorite)) - Number(Boolean(a.favorite));
      if (favDiff !== 0) return favDiff;

      if (category === 'anime') {
        const seasonDiff = getSeasonSortNum(b.season || '') - getSeasonSortNum(a.season || '');
        if (seasonDiff !== 0) return seasonDiff;
      }

      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }

  function filterItems(list, filterMode) {
    return list.filter((item) => {
      if (filterMode === 'fav') return Boolean(item.favorite);
      if (filterMode === 'todo') return !item.done;
      if (filterMode === 'done') return Boolean(item.done);
      return true;
    });
  }

  async function addListItem(category, title, note = '', dueDate = '', coverFile = null, extra = {}) {
    const clean = String(title || '').trim();
    if (!clean) {
      app.showToast('先輸入作品名稱再加入喔');
      return false;
    }
    const cat = MODE_META[category] ? category : 'anime';
    const id = `at_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const item = {
      id,
      title: clean,
      note: String(note || '').trim(),
      synopsis: cleanSynopsis(extra?.synopsis || ''),
      metaInfo: String(extra?.metaInfo || '').trim(),
      coverUrl: cat === 'movie' ? String(extra?.coverUrl || '').trim() : '',
      season: cat === 'anime' ? normalizeSeasonKey(extra?.season || '') : '',
      dueDate: cat === 'game' ? String(dueDate || '').trim() : '',
      favorite: false,
      done: false,
      doneAt: 0,
      hasCover: false,
      yanyuNote: '',
      createdAt: Date.now()
    };

    if (cat === 'movie' && coverFile) {
      try {
        await saveMovieCoverBlob(id, coverFile);
        item.hasCover = true;
      } catch {
        app.showToast('封面儲存失敗，先幫你放上電影');
      }
    }

    listsData[cat] = [item, ...(listsData[cat] || [])];
    saveLists(listsData);
    refreshAllCabinetViews();
    app.showToast(`已收進${MODE_META[cat].label.slice(1)}：《${clean}》`);
    return true;
  }

  /* =========================
     10.5 搜尋結果清單渲染工具（TMDB & Bangumi）
     ========================= */
  function renderDarkSearchResults(container, items, onPick) {
    container.innerHTML = '';
    if (!items.length) {
      container.innerHTML = '<div style="font-size:12px; color:#c8b8a4; padding:6px 4px;">查不到相符的作品，可以試試換個關鍵字或原名。</div>';
      container.classList.add('open');
      return;
    }

    items.forEach((rec) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'at-search-card';
      btn.innerHTML = `
        ${rec.coverUrl
          ? `<img class="at-search-thumb" src="${escapeHtml(rec.coverUrl)}" alt="" loading="lazy" />`
          : '<div class="at-search-thumb">🎬</div>'}
        <div class="at-search-info">
          <div class="at-search-name">${escapeHtml(rec.title)}</div>
          ${(rec.metaInfo || (rec.origTitle && rec.origTitle !== rec.title))
            ? `<div class="at-search-meta">${escapeHtml([rec.metaInfo, rec.origTitle && rec.origTitle !== rec.title ? rec.origTitle : ''].filter(Boolean).join(' · '))}</div>`
            : ''}
          ${rec.summary ? `<div class="at-search-desc">${escapeHtml(rec.summary)}</div>` : ''}
        </div>
      `;
      btn.addEventListener('click', () => onPick(rec));
      container.appendChild(btn);
    });
    container.classList.add('open');
  }

  function renderPaperSearchResults(container, items, onPick) {
    container.innerHTML = '';
    if (!items.length) {
      container.innerHTML = '<div style="font-size:11.5px; color:rgba(74,52,34,0.7); padding:4px 2px;">Bangumi 找不到這部，試試看簡短關鍵字或日文原名。</div>';
      container.classList.add('open');
      return;
    }

    items.forEach((rec) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'at-paper-search-card';
      btn.innerHTML = `
        ${rec.coverUrl ? `<img class="at-paper-search-thumb" src="${escapeHtml(rec.coverUrl)}" alt="" loading="lazy" />` : ''}
        <div style="flex:1; min-width:0;">
          <div style="font-size:12.5px; font-weight:700; line-height:1.35;">${escapeHtml(rec.title)}</div>
          ${rec.metaInfo ? `<div style="font-size:10.5px; color:#7c5231; margin-top:2px;">${escapeHtml(rec.metaInfo)}</div>` : ''}
          ${rec.summary ? `<div style="font-size:10.5px; color:rgba(60,42,26,0.72); margin-top:2px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;">${escapeHtml(rec.summary)}</div>` : ''}
        </div>
      `;
      btn.addEventListener('click', () => onPick(rec));
      container.appendChild(btn);
    });
    container.classList.add('open');
  }

  /* =========================
     11. 黑灰玻璃 DVD 展示櫃渲染
     ========================= */
  function openCabinetOverlay(openTab = '') {
    config = loadConfig();
    listsData = loadLists();
    monthlyPicks = loadMonthlyPicks();
    syncTmdbKeyInputs();
    isCabinetOpen = true;
    cabinetOverlay.classList.add('open');
    refreshAllCabinetViews();

    if (openTab === 'anime') openAnimeNoteModal();
    else if (openTab === 'game') openGameNoteModal();
  }

  function closeCabinetOverlay() {
    isCabinetOpen = false;
    atCabAddMovieDrawer.classList.remove('open');
    atCabBackupDrawer.classList.remove('open');
    atTmdbKeyInlineBox.classList.remove('open');
    resetMovieDraft();
    cabinetOverlay.classList.remove('open');
  }

  function refreshAllCabinetViews() {
    renderPinnedPickCard();
    renderAnimeStickyPreview();
    renderGameStickyPreview();
    renderDvdShelves();
    if (animeNoteModal.classList.contains('open')) renderAnimeNoteList();
    if (gameNoteModal.classList.contains('open')) renderGameNoteList();
    if (monthlyModal.classList.contains('open')) renderMonthlyModalBody();
  }

  function renderPinnedPickCard() {
    const monthKey = getCurrentMonthKey();
    const label = formatMonthLabel(monthKey);
    const pick = monthlyPicks[monthKey];

    if (!pick) {
      atPinnedPickCard.innerHTML = `
        <div class="at-pick-top-row">
          <span class="at-pick-badge">✦ 晏聿的本月精選 · ${escapeHtml(label)}</span>
          <span class="at-pick-action-hint">點此請他挑選 ›</span>
        </div>
        <div class="at-pick-title-line" style="font-weight:500; color:#e5d3bc;">這個月還沒讓晏聿挑專屬推薦</div>
        <div class="at-pick-excerpt">點開就能依這個月的氛圍與你的清單挑一部動漫、電影或遊戲。</div>
      `;
      return;
    }

    const catMeta = MODE_META[pick.category] || MODE_META.movie;
    atPinnedPickCard.innerHTML = `
      <div class="at-pick-top-row">
        <span class="at-pick-badge">✦ 晏聿的本月精選 · ${escapeHtml(label)}（${catMeta.label.slice(1)}）</span>
        <span class="at-pick-action-hint">展開推薦 ›</span>
      </div>
      <div class="at-pick-title-line">《${escapeHtml(pick.title)}》</div>
      <div class="at-pick-excerpt">「${escapeHtml(pick.reason)}」</div>
    `;
  }

  function renderAnimeStickyPreview() {
    const all = sortItems('anime', listsData.anime || []);
    const todos = all.filter((x) => !x.done);
    const preview = (todos.length ? todos : all).slice(0, 3);

    atStickyAnimeBtn.innerHTML = `
      <div class="at-sticky-head">
        <span>✎ 動漫紙條</span>
        <span class="at-sticky-count">${todos.length ? `剩 ${todos.length} 部` : `${all.length} 部`}</span>
      </div>
      ${preview.length ? `
        <div class="at-sticky-lines">
          ${preview.map((it) => `
            <div class="at-sticky-line">
              <span class="at-sticky-name">${it.done ? '✓' : '□'} ${it.favorite ? '♥ ' : ''}${escapeHtml(it.title)}</span>
            </div>
          `).join('')}
        </div>
      ` : '<div class="at-sticky-empty">點開這張紙條，寫下想追的番吧</div>'}
    `;
  }

  function renderGameStickyPreview() {
    const all = sortItems('game', listsData.game || []);
    const todos = all.filter((x) => !x.done);
    const withDue = todos.filter((x) => Boolean(x.dueDate));
    const display = (withDue.length ? withDue : todos).slice(0, 3);

    const hasUrgent = withDue.some((x) => {
      const info = getDeadlineInfo(x.dueDate, false);
      return info && info.diffDays <= 3;
    });
    atStickyGameBtn.classList.toggle('has-urgent', hasUrgent);

    atStickyGameBtn.innerHTML = `
      <div class="at-sticky-head">
        <span>⏳ 遊戲期限</span>
        <span class="at-sticky-count">${todos.length ? `${todos.length} 款` : '已清空'}</span>
      </div>
      ${display.length ? `
        <div class="at-sticky-lines">
          ${display.map((it) => {
            const info = getDeadlineInfo(it.dueDate, it.done);
            return `
              <div class="at-sticky-line">
                <span class="at-sticky-name">${escapeHtml(it.title)}</span>
                ${info ? `<span class="at-sticky-due-tag ${info.cls}">${escapeHtml(info.short)}</span>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      ` : '<div class="at-sticky-empty">點開記下要破關或看劇情的遊戲期限</div>'}
    `;
  }

  function renderDvdShelves() {
    const raw = listsData.movie || [];
    const doneCount = raw.filter((x) => x.done).length;
    atDvdBarTitle.textContent = `電影 DVD 收藏 · ${raw.length} 片（已看 ${doneCount}）`;

    cabinetOverlay.querySelectorAll('[data-mfilter]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mfilter === movieFilter);
    });

    const filtered = sortItems('movie', filterItems(raw, movieFilter));
    const perRow = 3;
    const showGhostSlot = movieFilter === 'all';
    const totalSlots = filtered.length + (showGhostSlot ? 1 : 0);
    const rowCount = Math.max(3, Math.ceil(totalSlots / perRow));

    atDvdShelves.innerHTML = '';

    for (let r = 0; r < rowCount; r++) {
      const unit = document.createElement('div');
      unit.className = 'at-shelf-unit';

      const bay = document.createElement('div');
      bay.className = 'at-shelf-bay';

      const slice = filtered.slice(r * perRow, (r + 1) * perRow);
      slice.forEach((item) => {
        const box = document.createElement('div');
        box.className = 'at-dvd-case';
        box.innerHTML = `
          <div class="at-dvd-placeholder" data-cover-slot="${item.id}">
            <span style="font-size:20px; opacity:0.45;">💿</span>
          </div>
          ${item.done ? '<span class="at-dvd-badge-done">✓</span>' : ''}
          <button class="at-dvd-fav${item.favorite ? ' active' : ''}" type="button" aria-label="最愛">${item.favorite ? '♥' : '♡'}</button>
          <div class="at-dvd-caption">${escapeHtml(item.title)}</div>
        `;

        box.querySelector('.at-dvd-fav').addEventListener('click', (e) => {
          e.stopPropagation();
          item.favorite = !item.favorite;
          saveLists(listsData);
          refreshAllCabinetViews();
        });

        box.addEventListener('click', () => {
          openDetailModal('movie', item.id);
        });

        bay.appendChild(box);

        ensureMovieCoverUrl(item.id, item.coverUrl || '').then((url) => {
          if (!url || !box.isConnected) return;
          const slot = box.querySelector('[data-cover-slot]');
          if (slot) {
            const img = document.createElement('img');
            img.className = 'at-dvd-cover';
            img.src = url;
            img.alt = item.title;
            img.loading = 'lazy';
            slot.replaceWith(img);
          }
        });
      });

      if (showGhostSlot) {
        const ghostIndex = filtered.length;
        const ghostRow = Math.floor(ghostIndex / perRow);
        if (r === ghostRow) {
          const ghost = document.createElement('button');
          ghost.type = 'button';
          ghost.className = 'at-dvd-ghost-slot';
          ghost.innerHTML = '<span style="font-size:20px; line-height:1;">＋</span><span>放 DVD</span>';
          ghost.addEventListener('click', () => {
            atCabBackupDrawer.classList.remove('open');
            atCabAddMovieDrawer.classList.add('open');
            cabinetOverlay.querySelector('.at-cab-scroll')?.scrollTo({ top: 0, behavior: 'smooth' });
            atNewMovieTitle.focus();
          });
          bay.appendChild(ghost);
        }
      }

      const plank = document.createElement('div');
      plank.className = 'at-shelf-plank';

      unit.appendChild(bay);
      unit.appendChild(plank);
      atDvdShelves.appendChild(unit);
    }
  }

  /* =========================
     12. 晏聿本月精選彈窗
     ========================= */
  function openMonthlyModal() {
    renderMonthlyModalBody();
    monthlyModal.classList.add('open');
  }

  function closeMonthlyModal() {
    monthlyModal.classList.remove('open');
  }

  function renderMonthlyModalBody() {
    const monthKey = getCurrentMonthKey();
    const label = formatMonthLabel(monthKey);
    const pick = monthlyPicks[monthKey];
    atMonthlyModalTitle.textContent = `✦ 晏聿的本月精選 · ${label}`;

    if (!pick) {
      atMonthlyModalBody.innerHTML = `
        <p style="font-size:13.5px; line-height:1.75; color:#dfd0be; margin:0 0 16px;">
          這個月還沒讓晏聿挑一部專屬作品。按下面按鈕，他會依季節氛圍和你們閣樓的清單，幫你選一部適合一起看或玩的動漫、電影或遊戲。
        </p>
        <div class="row-actions" style="justify-content:flex-end;">
          <button class="btn primary" type="button" id="atBtnGenMonthly">讓晏聿選一部</button>
        </div>
      `;
      atMonthlyModalBody.querySelector('#atBtnGenMonthly').addEventListener('click', generateMonthlyPick);
      return;
    }

    const catMeta = MODE_META[pick.category] || MODE_META.movie;
    const alreadyInList = (listsData[pick.category] || []).some((x) => x.title === pick.title);

    atMonthlyModalBody.innerHTML = `
      <div style="font-size:11.5px; color:#e5a967; margin-bottom:6px;">分類：${catMeta.label.slice(1)}</div>
      <div style="font-size:18px; font-weight:600; color:#fff4e2; margin-bottom:10px;">《${escapeHtml(pick.title)}》</div>
      <div class="at-item-yanyu">「${escapeHtml(pick.reason)}」</div>
      <div class="row-actions" style="justify-content:space-between; flex-wrap:wrap; gap:8px;">
        <button class="at-mini-btn" type="button" id="atBtnGenMonthly">請他換一部</button>
        <div class="row-actions" style="gap:8px;">
          ${alreadyInList
            ? `<span class="hint-text" style="margin:0; font-size:11.5px;">已在${catMeta.label.slice(1)}清單中</span>`
            : `<button class="at-mini-btn" type="button" id="atBtnAddMonthly">＋ 收進清單</button>`}
          <button class="btn primary" type="button" id="atBtnPlayMonthly" style="padding:8px 14px; font-size:12.5px;">▶ 一起${catMeta.verb}</button>
        </div>
      </div>
    `;

    atMonthlyModalBody.querySelector('#atBtnGenMonthly').addEventListener('click', generateMonthlyPick);
    atMonthlyModalBody.querySelector('#atBtnPlayMonthly').addEventListener('click', () => {
      closeMonthlyModal();
      closeCabinetOverlay();
      startOrUpdateSession(pick.category, pick.title);
    });
    atMonthlyModalBody.querySelector('#atBtnAddMonthly')?.addEventListener('click', async () => {
      await addListItem(pick.category, pick.title, `晏聿 ${label} 推薦`);
      renderMonthlyModalBody();
    });
  }

  async function generateMonthlyPick() {
    if (aiBusy) return;
    const monthKey = getCurrentMonthKey();
    const label = formatMonthLabel(monthKey);
    const btn = atMonthlyModalBody.querySelector('#atBtnGenMonthly');

    aiBusy = true;
    if (btn) { btn.disabled = true; btn.textContent = '挑選中...'; }

    try {
      const doneTitles = ['anime', 'movie', 'game'].flatMap((k) =>
        (listsData[k] || []).filter((x) => x.done).map((x) => x.title)
      );
      const todoTitles = ['anime', 'movie', 'game'].flatMap((k) =>
        (listsData[k] || []).filter((x) => !x.done).map((x) => `[${k}]${x.title}`)
      );
      const prevPick = monthlyPicks[monthKey]?.title || '';

      const systemPrompt = '你是晏聿，35歲書系主編，霽初的年上伴侶。你要幫霽初挑選「本月專屬」的一部動漫、電影或遊戲（可以是她未完成清單裡的，也可以是一部很適合這個月份季節氛圍的真實佳作）。請嚴格只回傳 JSON：{"category":"anime 或 movie 或 game","title":"作品名稱","reason":"用晏聿溫柔自然、有畫面感的口氣寫50到95字推薦語，像在閣樓裡跟她提議一樣"}。';
      const userPrompt = `現在是 ${label}。${todoTitles.length ? `她的待看待玩清單：${todoTitles.slice(0, 15).join('、')}。` : ''}${doneTitles.length ? `已經看過玩過（避開重複）：${doneTitles.slice(0, 15).join('、')}。` : ''}${prevPick ? `請避開剛剛選過的《${prevPick}》。` : ''}`;

      const raw = await app.callAI({
        systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        temperature: 0.9
      });

      const match = raw.match(/\{[\s\S]*\}/);
      if (!match) throw new Error('回傳格式無法解析，請再試一次');
      const parsed = JSON.parse(match[0]);
      const category = ['anime', 'movie', 'game'].includes(parsed.category) ? parsed.category : 'movie';
      const title = String(parsed.title || '').replace(/[《》「」]/g, '').trim();
      const reason = String(parsed.reason || '').trim();
      if (!title) throw new Error('未取得推薦作品名稱');

      monthlyPicks[monthKey] = {
        monthKey,
        category,
        title,
        reason: reason || '覺得這部很適合這個月份窩在閣樓裡一起慢慢看。',
        createdAt: Date.now()
      };
      saveMonthlyPicks(monthlyPicks);
      refreshAllCabinetViews();
      app.showToast(`晏聿選了這個月的《${title}》`);
    } catch (err) {
      app.showToast(`本月推薦失敗：${err.message || '請確認 API 設定'}`);
      renderMonthlyModalBody();
    } finally {
      aiBusy = false;
    }
  }

  /* =========================
     13. 展開後的「動漫手繪紙條」＆「遊戲期限便利貼」
     ========================= */
  function openAnimeNoteModal() {
    atAnimeAddDrawer.classList.remove('open');
    atBgmAnimeResults.classList.remove('open');
    atBgmAnimeResults.innerHTML = '';
    renderAnimeNoteList();
    animeNoteModal.classList.add('open');
  }

  function closeAnimeNoteModal() {
    atAnimeAddDrawer.classList.remove('open');
    atBgmAnimeResults.classList.remove('open');
    animeNoteModal.classList.remove('open');
  }

  function renderAnimeNoteList() {
    animeNoteModal.querySelectorAll('[data-afilter]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.afilter === animeFilter);
    });

    const raw = listsData.anime || [];
    const doneCount = raw.filter((x) => x.done).length;
    atAnimeCountText.textContent = `${raw.length} 部 · 已勾 ${doneCount}`;

    const filtered = filterItems(raw, animeFilter);
    if (!filtered.length) {
      atAnimeNoteList.innerHTML = '<div style="padding:26px 8px; text-align:center; font-size:13px; color:rgba(74,52,34,0.6);">紙條上還空空的，點右上「＋ 寫上新番」記一部吧。</div>';
      return;
    }

    const groupMap = new Map();
    filtered.forEach((item) => {
      const key = normalizeSeasonKey(item.season || '');
      if (!groupMap.has(key)) groupMap.set(key, []);
      groupMap.get(key).push(item);
    });

    const sortedKeys = Array.from(groupMap.keys()).sort((a, b) => {
      return getSeasonSortNum(b) - getSeasonSortNum(a);
    });

    atAnimeNoteList.innerHTML = '';
    sortedKeys.forEach((key) => {
      const itemsInGroup = sortItems('anime', groupMap.get(key));
      const groupEl = document.createElement('div');
      groupEl.className = 'at-season-group';

      const header = document.createElement('div');
      header.className = `at-season-header${key ? '' : ' uncategorized'}`;
      header.innerHTML = `
        <span>${escapeHtml(formatSeasonLabel(key))}</span>
        <span class="at-season-count">${itemsInGroup.length} 部</span>
      `;
      groupEl.appendChild(header);

      itemsInGroup.forEach((item) => {
        const row = document.createElement('div');
        row.className = `at-sketch-row${item.done ? ' done' : ''}`;
        row.innerHTML = `
          <button class="at-paper-fav${item.favorite ? ' active' : ''}" type="button" aria-label="最愛">${item.favorite ? '♥' : '♡'}</button>
          <button class="at-paper-check" type="button" aria-label="打勾">${item.done ? '✓' : ''}</button>
          <button class="at-paper-text-btn" type="button">
            <span class="at-paper-name">${escapeHtml(item.title)}</span>
            ${(item.note || item.yanyuNote || item.synopsis) ? `
              <span class="at-paper-sub">
                ${item.note ? `<span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:165px;">${escapeHtml(item.note)}</span>` : ''}
                ${item.synopsis ? '<span class="at-paper-tag">有簡介</span>' : ''}
                ${item.yanyuNote ? '<span class="at-paper-tag">晏聿已評</span>' : ''}
              </span>` : ''}
          </button>
        `;

        row.querySelector('.at-paper-fav').addEventListener('click', () => {
          item.favorite = !item.favorite;
          saveLists(listsData);
          refreshAllCabinetViews();
        });

        row.querySelector('.at-paper-check').addEventListener('click', () => {
          item.done = !item.done;
          item.doneAt = item.done ? Date.now() : 0;
          saveLists(listsData);
          refreshAllCabinetViews();
        });

        row.querySelector('.at-paper-text-btn').addEventListener('click', () => {
          openDetailModal('anime', item.id);
        });

        groupEl.appendChild(row);
      });

      atAnimeNoteList.appendChild(groupEl);
    });
  }

  function openGameNoteModal() {
    atGameAddDrawer.classList.remove('open');
    atBgmGameResults.classList.remove('open');
    atBgmGameResults.innerHTML = '';
    renderGameNoteList();
    gameNoteModal.classList.add('open');
  }

  function closeGameNoteModal() {
    atGameAddDrawer.classList.remove('open');
    atBgmGameResults.classList.remove('open');
    gameNoteModal.classList.remove('open');
  }

  function renderGameNoteList() {
    gameNoteModal.querySelectorAll('[data-gfilter]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.gfilter === gameFilter);
    });

    const raw = listsData.game || [];
    const doneCount = raw.filter((x) => x.done).length;
    atGameCountText.textContent = `${raw.length} 款 · 已破關 ${doneCount}`;

    const filtered = sortItems('game', filterItems(raw, gameFilter));
    if (!filtered.length) {
      atGameNoteList.innerHTML = '<div style="padding:26px 8px; text-align:center; font-size:13px; color:rgba(74,52,34,0.6);">便利貼還空著，點右上「＋ 記一款」把目標日期寫上去吧。</div>';
      return;
    }

    atGameNoteList.innerHTML = '';
    filtered.forEach((item) => {
      const due = getDeadlineInfo(item.dueDate, item.done);
      const row = document.createElement('div');
      row.className = `at-sketch-row${item.done ? ' done' : ''}`;
      row.innerHTML = `
        <button class="at-paper-fav${item.favorite ? ' active' : ''}" type="button" aria-label="最愛">${item.favorite ? '♥' : '♡'}</button>
        <button class="at-paper-check" type="button" aria-label="破關打勾">${item.done ? '✓' : ''}</button>
        <button class="at-paper-text-btn" type="button">
          <span class="at-paper-name">${escapeHtml(item.title)}</span>
          <span class="at-paper-sub">
            ${due ? `<span class="at-paper-tag ${due.cls}">${escapeHtml(due.text)}</span>` : '<span class="at-paper-tag">未設期限</span>'}
            ${item.note ? `<span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:130px;">${escapeHtml(item.note)}</span>` : ''}
            ${item.synopsis ? '<span class="at-paper-tag">有簡介</span>' : ''}
            ${item.yanyuNote ? '<span class="at-paper-tag">晏聿已評</span>' : ''}
          </span>
        </button>
      `;

      row.querySelector('.at-paper-fav').addEventListener('click', () => {
        item.favorite = !item.favorite;
        saveLists(listsData);
        refreshAllCabinetViews();
      });

      row.querySelector('.at-paper-check').addEventListener('click', () => {
        item.done = !item.done;
        item.doneAt = item.done ? Date.now() : 0;
        saveLists(listsData);
        refreshAllCabinetViews();
      });

      row.querySelector('.at-paper-text-btn').addEventListener('click', () => {
        openDetailModal('game', item.id);
      });

      atGameNoteList.appendChild(row);
    });
  }

  /* =========================
     14. 作品詳情彈窗（含補抓 TMDB / Bangumi 簡介海報＋晏聿短評）
     ========================= */
  async function generateItemYanyuNote(category, itemId, btnEl, onDone = null) {
    if (aiBusy) return;
    const item = (listsData[category] || []).find((x) => x.id === itemId);
    if (!item) return;

    aiBusy = true;
    if (btnEl) { btnEl.disabled = true; btnEl.textContent = '晏聿正在寫...'; }

    try {
      const catName = MODE_META[category]?.label.slice(1) || '作品';
      const statusText = item.done ? '已經一起看完／破關了' : '放在待看／待玩清單裡，還沒開始';
      const systemPrompt = '你是晏聿，35歲書系主編，霽初的年上伴侶。語氣溫和細膩、真實有生活感，不要浮誇或像機器人摘要。請寫一段 45～90 字給霽初看的簡短筆記，直接輸出文字即可，不要加前綴標題。';
      const synopsisBlock = item.synopsis
        ? `\n作品簡介（請依此真實設定切入，不要杜撰不存在的劇情）：${item.synopsis.slice(0, 360)}`
        : '';
      const userPrompt = `作品：《${item.title}》（${catName}${item.metaInfo ? ` · ${item.metaInfo}` : ''}），目前狀態：${statusText}。${item.note ? `\n霽初的評價／備註：${item.note}` : ''}${synopsisBlock}\n請留一句你對這部作品的短評、陪看後記，或期待一起看的話。`;

      const reply = await app.callAI({
        systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        temperature: 0.85
      });

      item.yanyuNote = String(reply || '').trim();
      item.yanyuNoteAt = Date.now();
      saveLists(listsData);
      refreshAllCabinetViews();
      if (onDone) onDone(item);
      app.showToast('晏聿留下一句小筆記了');
    } catch (err) {
      app.showToast(`生成筆記失敗：${err.message || '請確認 API 設定'}`);
      if (btnEl) { btnEl.disabled = false; btnEl.textContent = '請晏聿寫短評'; }
    } finally {
      aiBusy = false;
    }
  }

  function closeDetailModal() {
    detailModal.classList.remove('open');
  }

  async function openDetailModal(category, itemId) {
    const item = (listsData[category] || []).find((x) => x.id === itemId);
    if (!item) return;

    const meta = MODE_META[category] || MODE_META.anime;
    const coverUrl = category === 'movie' ? await ensureMovieCoverUrl(item.id, item.coverUrl || '') : '';
    const due = category === 'game' ? getDeadlineInfo(item.dueDate, item.done) : null;
    const animeSeasonParts = category === 'anime' ? splitSeasonKey(item.season || '') : { year: '', code: '' };
    const animeSeasonLabel = category === 'anime' && item.season ? formatSeasonLabel(item.season) : '';
    const lookupLabel = category === 'movie' ? '🔍 查 TMDB 補海報／簡介' : '🔍 查 Bangumi 補簡介';

    atDetailHeading.textContent = `《${item.title}》`;
    atDetailBody.innerHTML = `
      <div class="at-detail-hero">
        ${category === 'movie' ? `
          <label class="at-detail-cover-box" style="cursor:pointer;" title="點擊放上或更換 DVD 海報">
            ${coverUrl ? `<img src="${escapeHtml(coverUrl)}" alt="${escapeHtml(item.title)}" />` : '<span>💿<br/>點此放<br/>封面照片</span>'}
            <input type="file" id="atDetailCoverInput" accept="image/*" hidden />
          </label>` : ''}
        <div style="flex:1; min-width:0;">
          ${item.metaInfo ? `<div style="font-size:11.5px; color:#e5b67c; margin-bottom:6px;">${escapeHtml(item.metaInfo)}</div>` : ''}
          <div style="display:flex; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
            <button class="at-mini-btn${item.favorite ? ' primary' : ''}" type="button" id="atDetFavBtn">
              ${item.favorite ? '♥ 最愛收藏' : '♡ 設為最愛'}
            </button>
            <button class="at-mini-btn${item.done ? ' primary' : ''}" type="button" id="atDetDoneBtn">
              ${item.done ? '✓ 已打勾完成' : '標記完成'}
            </button>
          </div>
          ${animeSeasonLabel ? `<div style="margin-bottom:8px;"><span class="at-due-pill">${escapeHtml(animeSeasonLabel)}</span></div>` : ''}
          ${due ? `<div style="margin-bottom:8px;"><span class="at-due-pill ${due.cls}">${escapeHtml(due.text)}</span></div>` : ''}
          <div style="display:flex; flex-wrap:wrap; gap:6px;">
            <button class="btn primary" type="button" id="atDetPlayBtn" style="padding:8px 14px; font-size:12.5px;">
              ▶ 一起${meta.verb}
            </button>
            <button class="at-mini-btn" type="button" id="atDetLookupBtn">${lookupLabel}</button>
          </div>
        </div>
      </div>

      <div class="at-search-results" id="atDetLookupResults" style="margin-bottom:10px;"></div>

      ${category === 'anime' ? `
        <div class="field" style="margin-bottom:12px;">
          <label for="atDetAnimeYear">播映年份與季別（可手動補充或調整分類）</label>
          <div class="row-actions" style="gap:8px; flex-wrap:nowrap;">
            <input class="at-date-input" id="atDetAnimeYear" type="text" inputmode="numeric" maxlength="4" placeholder="年份如 2022" value="${escapeHtml(animeSeasonParts.year)}" style="flex:1; min-width:0;" />
            <select class="at-dark-select" id="atDetAnimeSeason" aria-label="播映季別">
              <option value=""${animeSeasonParts.code === '' ? ' selected' : ''}>未選季別</option>
              <option value="01"${animeSeasonParts.code === '01' ? ' selected' : ''}>冬（1月）</option>
              <option value="04"${animeSeasonParts.code === '04' ? ' selected' : ''}>春（4月）</option>
              <option value="07"${animeSeasonParts.code === '07' ? ' selected' : ''}>夏（7月）</option>
              <option value="10"${animeSeasonParts.code === '10' ? ' selected' : ''}>秋（10月）</option>
            </select>
            <button class="at-mini-btn" type="button" id="atDetClearSeason">清除</button>
          </div>
        </div>` : ''}

            ${category === 'game' ? `
        <div class="field" style="margin-bottom:12px;">
          <label for="atDetDueInput">目標看完劇情的日期</label>
          <div class="row-actions" style="gap:8px;">
            <input class="at-date-input" id="atDetDueInput" type="date" value="${escapeHtml(item.dueDate || '')}" style="flex:1;" />
            <button class="at-mini-btn" type="button" id="atDetClearDue">清除</button>
          </div>
        </div>` : ''}

      <div class="field" style="margin-bottom:12px;">
        <label for="atDetSynopsisInput">劇情簡介（供晏聿寫短評與討論參考）</label>
        <textarea class="input" id="atDetSynopsisInput" rows="3" placeholder="點上方按鈕自動抓取，或自己貼上幾句大綱..." style="resize:vertical; font-size:12.5px;">${escapeHtml(item.synopsis || '')}</textarea>
      </div>

      <div class="field" style="margin-bottom:12px;">
        <label for="atDetNoteInput">我的評價／進度備註</label>
        <textarea class="input" id="atDetNoteInput" rows="2" placeholder="寫下看到哪裡、喜歡什麼、評分或心得..." style="resize:vertical; font-size:13px;">${escapeHtml(item.note || '')}</textarea>
      </div>

      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:6px;">
        <span style="font-size:12px; color:#e5a967; letter-spacing:0.06em;">✦ 晏聿的短評</span>
        <button class="at-mini-btn primary" type="button" id="atDetYanyuBtn">${item.yanyuNote ? '重寫短評' : '請晏聿寫短評'}</button>
      </div>
      ${item.yanyuNote
        ? `<div class="at-item-yanyu">「${escapeHtml(item.yanyuNote)}」</div>`
        : `<div class="hint-text" style="margin:0 0 12px; font-size:12px;">還沒請晏聿留短評，按右上角就能讓他看過簡介與你的評價後寫一段給你。</div>`}

      <div class="row-actions" style="justify-content:space-between; margin-top:14px;">
        <button class="at-mini-btn danger" type="button" id="atDetDelBtn">刪除這部</button>
        <div class="row-actions" style="gap:8px;">
          <button class="at-mini-btn" type="button" id="atDetCancelBtn">關閉</button>
          <button class="btn primary" type="button" id="atDetSaveBtn" style="padding:8px 16px; font-size:13px;">儲存</button>
        </div>
      </div>
    `;

    atDetailBody.querySelector('#atDetFavBtn').addEventListener('click', () => {
      item.favorite = !item.favorite;
      saveLists(listsData);
      refreshAllCabinetViews();
      openDetailModal(category, itemId);
    });

    atDetailBody.querySelector('#atDetDoneBtn').addEventListener('click', () => {
      item.done = !item.done;
      item.doneAt = item.done ? Date.now() : 0;
      saveLists(listsData);
      refreshAllCabinetViews();
      openDetailModal(category, itemId);
    });

    atDetailBody.querySelector('#atDetPlayBtn').addEventListener('click', () => {
      closeDetailModal();
      closeAnimeNoteModal();
      closeGameNoteModal();
      closeCabinetOverlay();
      startOrUpdateSession(category, item.title);
    });

    // 詳情頁一鍵補查 TMDB / Bangumi
    const lookupBtn = atDetailBody.querySelector('#atDetLookupBtn');
    const lookupResults = atDetailBody.querySelector('#atDetLookupResults');
    lookupBtn.addEventListener('click', async () => {
      lookupBtn.disabled = true;
      lookupBtn.textContent = '查詢中...';
      try {
        const results = category === 'movie'
          ? await searchTmdbMovies(item.title)
          : await searchBangumi(item.title, category === 'game' ? 4 : 2);
        renderDarkSearchResults(lookupResults, results, async (picked) => {
          lookupResults.classList.remove('open');
          const full = category === 'movie'
            ? await enrichTmdbDetail(picked)
            : await enrichBangumiDetail(picked);
          let seasonAutoFilled = false;
          if (full.summary) item.synopsis = full.summary;
          if (full.metaInfo) item.metaInfo = full.metaInfo;
          if (category === 'anime' && !item.season && full.date) {
            const autoSeason = dateToSeasonKey(full.date);
            if (autoSeason) {
              item.season = autoSeason;
              seasonAutoFilled = true;
            }
          }
          if (category === 'movie' && full.coverUrl) {
            item.coverUrl = full.coverUrl;
            if (!item.hasCover) {
              // 尚未手動上傳自訂封面時直接套用 TMDB 海報
              item.hasCover = false;
            }
          }
          saveLists(listsData);
          refreshAllCabinetViews();
          openDetailModal(category, itemId);
          app.showToast(category === 'movie' && full.coverUrl && !item.hasCover
            ? '已補上 TMDB 海報與簡介'
            : (seasonAutoFilled ? `已補上簡介與季別（${formatSeasonLabel(item.season)}）` : '已補上作品簡介'));
        });
      } catch (err) {
        if (err.message === 'NO_TMDB_KEY') {
          app.showToast('請先在「備份／Key」或設定中填寫免費 TMDB API Key');
        } else {
          app.showToast(`查詢失敗：${err.message || '請稍後再試'}`);
        }
      } finally {
        lookupBtn.disabled = false;
        lookupBtn.textContent = lookupLabel;
      }
    });

    const coverInput = atDetailBody.querySelector('#atDetailCoverInput');
    if (coverInput) {
      coverInput.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          await saveMovieCoverBlob(item.id, file);
          item.hasCover = true;
          saveLists(listsData);
          refreshAllCabinetViews();
          openDetailModal(category, itemId);
          app.showToast('DVD 封面已更新');
        } catch {
          app.showToast('封面更新失敗，請再試一次');
        }
      });
    }

    const dueInput = atDetailBody.querySelector('#atDetDueInput');
    const clearDue = atDetailBody.querySelector('#atDetClearDue');
    if (clearDue && dueInput) {
      clearDue.addEventListener('click', () => { dueInput.value = ''; });
    }

    const animeYearInput = atDetailBody.querySelector('#atDetAnimeYear');
    const animeSeasonSelect = atDetailBody.querySelector('#atDetAnimeSeason');
    const clearSeasonBtn = atDetailBody.querySelector('#atDetClearSeason');
    if (clearSeasonBtn && animeYearInput && animeSeasonSelect) {
      clearSeasonBtn.addEventListener('click', () => {
        animeYearInput.value = '';
        animeSeasonSelect.value = '';
      });
    }

    const applyDetailFields = () => {
      if (animeYearInput && animeSeasonSelect) {
        const parsedSeason = buildSeasonKeyFromInputs(animeYearInput.value, animeSeasonSelect.value);
        if (!parsedSeason.ok) {
          app.showToast(parsedSeason.error);
          animeYearInput.focus();
          return false;
        }
        item.season = parsedSeason.value;
      }
      item.synopsis = cleanSynopsis(atDetailBody.querySelector('#atDetSynopsisInput').value);
      item.note = atDetailBody.querySelector('#atDetNoteInput').value.trim();
      if (dueInput) item.dueDate = dueInput.value;
      return true;
    };

    const yanyuBtn = atDetailBody.querySelector('#atDetYanyuBtn');
    yanyuBtn.addEventListener('click', () => {
      if (!applyDetailFields()) return;
      saveLists(listsData);
      generateItemYanyuNote(category, item.id, yanyuBtn, () => {
        if (detailModal.classList.contains('open')) openDetailModal(category, itemId);
      });
    });

    atDetailBody.querySelector('#atDetSaveBtn').addEventListener('click', () => {
      if (!applyDetailFields()) return;
      saveLists(listsData);
      refreshAllCabinetViews();
      closeDetailModal();
      app.showToast('已儲存更新');
    });

    atDetailBody.querySelector('#atDetCancelBtn').addEventListener('click', closeDetailModal);

    atDetailBody.querySelector('#atDetDelBtn').addEventListener('click', async () => {
      if (!confirm(`確定要刪除《${item.title}》嗎？`)) return;
      listsData[category] = (listsData[category] || []).filter((x) => x.id !== item.id);
      if (category === 'movie') await deleteMovieCoverBlob(item.id);
      saveLists(listsData);
      closeDetailModal();
      refreshAllCabinetViews();
      app.showToast(`已刪除《${item.title}》`);
    });

    detailModal.classList.add('open');
  }

  /* =========================
     15. 事件綁定
     ========================= */
  let isDown = false;
  let startX = 0;
  let startScroll = 0;
  let moved = 0;

  atViewport.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    isDown = true;
    moved = 0;
    startX = e.pageX;
    startScroll = atViewport.scrollLeft;
    atViewport.classList.add('dragging');
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDown) return;
    const dx = e.pageX - startX;
    moved = Math.abs(dx);
    atViewport.scrollLeft = startScroll - dx;
  });

  window.addEventListener('mouseup', () => {
    isDown = false;
    atViewport.classList.remove('dragging');
  });

  atViewport.addEventListener('click', (e) => {
    if (moved > 8) {
      e.preventDefault();
      e.stopPropagation();
      moved = 0;
    }
  }, true);

  document.getElementById('atBtnBackBedroom').addEventListener('click', () => {
    const bedroomOpen = window.CabinBedroom?.isOpen?.();
    closeAtticScene();
    if (!bedroomOpen) app.openModule('bedroom');
  });

  document.getElementById('atBtnShelf').addEventListener('click', () => openCabinetOverlay());

  document.getElementById('atBtnScreen').addEventListener('click', () => {
    if (runtime.active) openScreenView();
    else openPromptModal();
  });

  document.getElementById('atBtnPhone').addEventListener('click', () => {
    app.openModule('phone', { from: 'attic' });
  });

  document.getElementById('atActivityPill').addEventListener('click', () => {
    openPromptModal(runtime.mode, runtime.title);
  });

  document.getElementById('atCozyRow').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cozy]');
    if (!btn) return;
    const action = COZY_ACTIONS.find((a) => a.id === btn.dataset.cozy);
    if (!action) return;
    const line = action.lines[Math.floor(Math.random() * action.lines.length)];
    runtime.lastCozyAction = { id: action.id, label: action.label, line, at: Date.now() };
    saveRuntimeState(runtime);
    showAtticWhisper(line);
    app.emit('attic:cozy_action', { ...runtime.lastCozyAction, mode: runtime.mode, title: runtime.title });
  });

  document.getElementById('atScreenEndBtn').addEventListener('click', endAtticSession);

  document.getElementById('atScreenChatBtn').addEventListener('click', () => {
    const meta = MODE_META[runtime.mode] || MODE_META.anime;
    const titlePart = runtime.title ? `《${runtime.title}》` : '';
    const cozyPart = runtime.lastCozyAction && (Date.now() - runtime.lastCozyAction.at < 20 * 60 * 1000)
      ? `（剛剛${runtime.lastCozyAction.label}）`
      : '';
    const matched = runtime.title
      ? (listsData[runtime.mode] || []).find((x) => x.title === runtime.title)
      : null;
    app.openModule('chat', {
      from: 'attic',
      presentation: 'gradient',
      inPerson: true,
      scene: '二樓閣樓影音室',
      activity: `在二樓閣樓一起${meta.verb}${titlePart}${cozyPart}`,
      synopsis: matched?.synopsis || '',
      note: matched?.note || ''
    });
  });

  document.getElementById('atScreenPhoneBtn').addEventListener('click', () => {
    app.openModule('phone', { from: 'attic_screen' });
  });

  document.getElementById('atPromptModeTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-at-mode]');
    if (!btn) return;
    promptMode = btn.dataset.atMode;
    syncPromptUI();
  });

  atBtnAiPick.addEventListener('click', askYanyuToPickForTonight);

  document.getElementById('atBtnOpenListFromPrompt').addEventListener('click', () => {
    closePromptModal();
    openCabinetOverlay(promptMode);
  });

  document.getElementById('atPromptClose').addEventListener('click', closePromptModal);
  document.getElementById('atPromptCancel').addEventListener('click', closePromptModal);
  promptModal.addEventListener('click', (e) => { if (e.target === promptModal) closePromptModal(); });

  const handleConfirmPrompt = () => {
    const t = atTitleInput.value.trim();
    closePromptModal();
    startOrUpdateSession(promptMode, t);
  };
  atPromptConfirm.addEventListener('click', handleConfirmPrompt);
  atTitleInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); handleConfirmPrompt(); }
  });

  // 影音櫃事件
  document.getElementById('atCabCloseBtn').addEventListener('click', closeCabinetOverlay);

  document.getElementById('atCabAddMovieToggle').addEventListener('click', () => {
    atCabBackupDrawer.classList.remove('open');
    const willOpen = !atCabAddMovieDrawer.classList.contains('open');
    atCabAddMovieDrawer.classList.toggle('open', willOpen);
    if (willOpen) atNewMovieTitle.focus();
  });

  document.getElementById('atCancelAddMovieBtn').addEventListener('click', () => {
    atCabAddMovieDrawer.classList.remove('open');
    atTmdbKeyInlineBox.classList.remove('open');
  });

  document.getElementById('atCabBackupToggle').addEventListener('click', () => {
    atCabAddMovieDrawer.classList.remove('open');
    syncTmdbKeyInputs();
    atCabBackupDrawer.classList.toggle('open');
  });

  document.getElementById('atToggleInlineTmdbKey').addEventListener('click', () => {
    syncTmdbKeyInputs();
    atTmdbKeyInlineBox.classList.toggle('open');
  });

  document.getElementById('atInlineTmdbKeySave').addEventListener('click', () => {
    updateTmdbApiKey(atInlineTmdbKeyInput.value);
    if (getTmdbKey()) atTmdbKeyInlineBox.classList.remove('open');
  });

  document.getElementById('atCabTmdbKeySave').addEventListener('click', () => {
    updateTmdbApiKey(atCabTmdbKeyInput.value);
  });

  // 電影抽屜：查詢 TMDB
  atBtnSearchTmdb.addEventListener('click', async () => {
    const q = atNewMovieTitle.value.trim();
    if (!getTmdbKey()) {
      atTmdbKeyInlineBox.classList.add('open');
      atInlineTmdbKeyInput.focus();
      app.showToast('先貼上免費的 TMDB API Key 就能自動抓海報囉');
      return;
    }
    if (!q) {
      app.showToast('先輸入要查的電影名稱');
      atNewMovieTitle.focus();
      return;
    }
    atBtnSearchTmdb.disabled = true;
    atBtnSearchTmdb.textContent = '查詢中...';
    try {
      const results = await searchTmdbMovies(q);
      renderDarkSearchResults(atTmdbSearchResults, results, async (picked) => {
        atTmdbSearchResults.classList.remove('open');
        const full = await enrichTmdbDetail(picked);
        atNewMovieTitle.value = full.title;
        if (full.summary) atNewMovieSynopsis.value = full.summary;
        draftMovieMeta = full.metaInfo || '';
        if (full.coverUrl) {
          draftCoverFile = null;
          draftMovieCoverUrl = full.coverUrl;
          atDraftCoverLabel.textContent = '手動選照片';
          showMovieDraftCoverPreview(full.coverUrl, `已套用 TMDB 海報${full.metaInfo ? `（${full.metaInfo}）` : ''}`);
        }
        app.showToast(`已填入《${full.title}》的資料`);
      });
    } catch (err) {
      if (err.message === 'NO_TMDB_KEY') {
        atTmdbKeyInlineBox.classList.add('open');
      }
      app.showToast(`TMDB 查詢失敗：${err.message || '請稍後再試'}`);
    } finally {
      atBtnSearchTmdb.disabled = false;
      atBtnSearchTmdb.textContent = '查 TMDB';
    }
  });

  atDraftCoverInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) {
      draftCoverFile = file;
      draftMovieCoverUrl = '';
      atDraftCoverLabel.textContent = `已選：${file.name.slice(0, 10)}`;
      const localUrl = URL.createObjectURL(file);
      showMovieDraftCoverPreview(localUrl, `手動封面：${file.name.slice(0, 14)}`);
    }
  });

  document.getElementById('atDraftCoverClear').addEventListener('click', () => {
    draftCoverFile = null;
    draftMovieCoverUrl = '';
    atDraftCoverInput.value = '';
    atDraftCoverLabel.textContent = '手動選照片';
    showMovieDraftCoverPreview('', '');
  });

  const handleAddMovie = async () => {
    const ok = await addListItem(
      'movie',
      atNewMovieTitle.value,
      atNewMovieNote.value,
      '',
      draftCoverFile,
      {
        synopsis: atNewMovieSynopsis.value,
        metaInfo: draftMovieMeta,
        coverUrl: draftMovieCoverUrl
      }
    );
    if (ok) {
      atNewMovieTitle.value = '';
      atNewMovieSynopsis.value = '';
      atNewMovieNote.value = '';
      resetMovieDraft();
      atCabAddMovieDrawer.classList.remove('open');
    }
  };
  document.getElementById('atBtnAddMovie').addEventListener('click', handleAddMovie);
  atNewMovieTitle.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); handleAddMovie(); }
  });

  document.getElementById('atMovieFilterRow').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mfilter]');
    if (!btn) return;
    movieFilter = btn.dataset.mfilter;
    renderDvdShelves();
  });

  atPinnedPickCard.addEventListener('click', openMonthlyModal);
  atStickyAnimeBtn.addEventListener('click', openAnimeNoteModal);
  atStickyGameBtn.addEventListener('click', openGameNoteModal);

  // 本月精選彈窗
  document.getElementById('atMonthlyModalClose').addEventListener('click', closeMonthlyModal);
  monthlyModal.addEventListener('click', (e) => { if (e.target === monthlyModal) closeMonthlyModal(); });

  // 動漫手繪紙條彈窗（含 Bangumi 查詢）
  document.getElementById('atAnimeNoteClose').addEventListener('click', closeAnimeNoteModal);
  animeNoteModal.addEventListener('click', (e) => { if (e.target === animeNoteModal) closeAnimeNoteModal(); });

  document.getElementById('atAnimeFilterRow').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-afilter]');
    if (!btn) return;
    animeFilter = btn.dataset.afilter;
    renderAnimeNoteList();
  });

  document.getElementById('atAnimeAddToggle').addEventListener('click', () => {
    const willOpen = !atAnimeAddDrawer.classList.contains('open');
    atAnimeAddDrawer.classList.toggle('open', willOpen);
    if (willOpen) atNewAnimeTitle.focus();
  });
  document.getElementById('atAnimeAddCancel').addEventListener('click', () => {
    atAnimeAddDrawer.classList.remove('open');
    atBgmAnimeResults.classList.remove('open');
  });

  atBtnSearchBgmAnime.addEventListener('click', async () => {
    const q = atNewAnimeTitle.value.trim();
    if (!q) {
      app.showToast('先輸入要查的動漫名稱');
      atNewAnimeTitle.focus();
      return;
    }
    atBtnSearchBgmAnime.disabled = true;
    atBtnSearchBgmAnime.textContent = '查詢中...';
    try {
      const results = await searchBangumi(q, 2);
      renderPaperSearchResults(atBgmAnimeResults, results, async (picked) => {
        atBgmAnimeResults.classList.remove('open');
        const full = await enrichBangumiDetail(picked);
        atNewAnimeTitle.value = full.title;
        if (full.summary) atNewAnimeSynopsis.value = full.summary;
        const seasonKey = dateToSeasonKey(full.date);
        if (seasonKey) {
          const { year, code } = splitSeasonKey(seasonKey);
          atNewAnimeYear.value = year;
          atNewAnimeSeason.value = code;
        }
        draftAnimeMeta = full.metaInfo || '';
        app.showToast(seasonKey
          ? `已填入《${full.title}》的簡介與季別（${formatSeasonLabel(seasonKey)}）`
          : `已填入《${full.title}》的簡介`);
      });
    } catch (err) {
      app.showToast(`Bangumi 查詢失敗：${err.message || '請稍後再試'}`);
    } finally {
      atBtnSearchBgmAnime.disabled = false;
      atBtnSearchBgmAnime.textContent = '查 Bangumi';
    }
  });

  const handleAddAnime = async () => {
    const parsedSeason = buildSeasonKeyFromInputs(atNewAnimeYear.value, atNewAnimeSeason.value);
    if (!parsedSeason.ok) {
      app.showToast(parsedSeason.error);
      atNewAnimeYear.focus();
      return;
    }
    const ok = await addListItem('anime', atNewAnimeTitle.value, atNewAnimeNote.value, '', null, {
      synopsis: atNewAnimeSynopsis.value,
      metaInfo: draftAnimeMeta,
      season: parsedSeason.value
    });
    if (ok) {
      atNewAnimeTitle.value = '';
      atNewAnimeYear.value = '';
      atNewAnimeSeason.value = '';
      atNewAnimeSynopsis.value = '';
      atNewAnimeNote.value = '';
      draftAnimeMeta = '';
      atBgmAnimeResults.classList.remove('open');
      atBgmAnimeResults.innerHTML = '';
      atAnimeAddDrawer.classList.remove('open');
    }
  };
  document.getElementById('atAnimeAddSubmit').addEventListener('click', handleAddAnime);
  atNewAnimeTitle.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); handleAddAnime(); }
  });

  // 遊戲期限便利貼彈窗（含 Bangumi 遊戲查詢）
  document.getElementById('atGameNoteClose').addEventListener('click', closeGameNoteModal);
  gameNoteModal.addEventListener('click', (e) => { if (e.target === gameNoteModal) closeGameNoteModal(); });

  document.getElementById('atGameFilterRow').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-gfilter]');
    if (!btn) return;
    gameFilter = btn.dataset.gfilter;
    renderGameNoteList();
  });

  document.getElementById('atGameAddToggle').addEventListener('click', () => {
    const willOpen = !atGameAddDrawer.classList.contains('open');
    atGameAddDrawer.classList.toggle('open', willOpen);
    if (willOpen) atNewGameTitle.focus();
  });
  document.getElementById('atGameAddCancel').addEventListener('click', () => {
    atGameAddDrawer.classList.remove('open');
    atBgmGameResults.classList.remove('open');
  });

  atBtnSearchBgmGame.addEventListener('click', async () => {
    const q = atNewGameTitle.value.trim();
    if (!q) {
      app.showToast('先輸入要查的遊戲名稱');
      atNewGameTitle.focus();
      return;
    }
    atBtnSearchBgmGame.disabled = true;
    atBtnSearchBgmGame.textContent = '查詢中...';
    try {
      const results = await searchBangumi(q, 4);
      renderPaperSearchResults(atBgmGameResults, results, async (picked) => {
        atBgmGameResults.classList.remove('open');
        const full = await enrichBangumiDetail(picked);
        atNewGameTitle.value = full.title;
        if (full.summary) atNewGameSynopsis.value = full.summary;
        draftGameMeta = full.metaInfo || '';
        app.showToast(`已填入《${full.title}》的簡介`);
      });
    } catch (err) {
      app.showToast(`Bangumi 查詢失敗：${err.message || '請稍後再試'}`);
    } finally {
      atBtnSearchBgmGame.disabled = false;
      atBtnSearchBgmGame.textContent = '查 Bangumi';
    }
  });

  const handleAddGame = async () => {
    const ok = await addListItem('game', atNewGameTitle.value, atNewGameNote.value, atNewGameDue.value, null, {
      synopsis: atNewGameSynopsis.value,
      metaInfo: draftGameMeta
    });
    if (ok) {
      atNewGameTitle.value = '';
      atNewGameDue.value = '';
      atNewGameSynopsis.value = '';
      atNewGameNote.value = '';
      draftGameMeta = '';
      atBgmGameResults.classList.remove('open');
      atBgmGameResults.innerHTML = '';
      atGameAddDrawer.classList.remove('open');
    }
  };
  document.getElementById('atGameAddSubmit').addEventListener('click', handleAddGame);
  atNewGameTitle.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); handleAddGame(); }
  });

  // 詳情彈窗關閉
  document.getElementById('atDetailClose').addEventListener('click', closeDetailModal);
  detailModal.addEventListener('click', (e) => { if (e.target === detailModal) closeDetailModal(); });

  // 打包匯出 / 匯入還原
  document.getElementById('atBtnExportLists').addEventListener('click', () => {
    const payload = {
      type: 'cabin_attic_lists_backup',
      version: 4,
      exportedAt: new Date().toISOString(),
      lists: listsData,
      monthlyPicks
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    a.href = url;
    a.download = `閣樓清單備份_${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    app.showToast('已打包匯出閣樓清單備份');
  });

  document.getElementById('atInputImportLists').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const nextLists = parsed?.lists;
      if (!nextLists || typeof nextLists !== 'object') {
        throw new Error('檔案格式不是閣樓清單備份');
      }
      listsData = {
        anime: Array.isArray(nextLists.anime) ? nextLists.anime : [],
        movie: Array.isArray(nextLists.movie) ? nextLists.movie : [],
        game:  Array.isArray(nextLists.game)  ? nextLists.game  : []
      };
      saveLists(listsData);
      if (parsed.monthlyPicks && typeof parsed.monthlyPicks === 'object') {
        monthlyPicks = parsed.monthlyPicks;
        saveMonthlyPicks(monthlyPicks);
      }
      refreshAllCabinetViews();
      app.showToast('已還原閣樓清單備份');
    } catch (err) {
      app.showToast(`匯入失敗：${err.message || '檔案格式有誤'}`);
    } finally {
      e.target.value = '';
    }
  });

  /* =========================
     16. 註冊模組、事件監聽與對外橋接
     ========================= */
  app.registerModule(MODULE_NAME, {
    title: '閣樓',
    open(_mount, { close, params }) {
      close();
      openAtticScene(params);
    }
  });

  window.addEventListener('resize', () => {
    if (isAtticOpen) syncAtticStageSize(false);
  });

  app.on('env:change', () => {
    if (isAtticOpen) applyAtticLighting();
  });

  app.on('presence:change', (presence) => {
    const jMode = presence?.jichu?.mode || 'home';
    if (isAtticOpen && (jMode === 'away' || jMode === 'together')) {
      closeAtticScene();
    }
  });

  loadSavedAtticImages();
  if (runtime.active) {
    const initPresence = app.getPresence ? app.getPresence() : null;
    const jMode = initPresence?.jichu?.mode || 'home';
    if (jMode !== 'away' && jMode !== 'together') {
      setTimeout(() => { openAtticScene({ openScreen: true }); }, 60);
    }
  }

  window.CabinAttic = {
    isOpen: () => isAtticOpen,
    isScreenOpen: () => isScreenOpen,
    isActive: () => Boolean(runtime.active),
    getState: () => {
      const matched = runtime.title
        ? (listsData[runtime.mode] || []).find((x) => x.title === runtime.title)
        : null;
      return {
        open: isAtticOpen,
        screenOpen: isScreenOpen,
        active: Boolean(runtime.active),
        mode: runtime.mode,
        modeLabel: (MODE_META[runtime.mode] || MODE_META.anime).label,
        title: runtime.title || '',
        synopsis: matched?.synopsis || '',
        note: matched?.note || '',
        startedAt: runtime.startedAt,
        lastCozyAction: runtime.lastCozyAction,
        lastSessionSummary: runtime.lastSessionSummary,
        monthlyPick: monthlyPicks[getCurrentMonthKey()] || null
      };
    },
    getLists: getListsSnapshot,
    getMonthlyPick: (monthKey) => monthlyPicks[monthKey || getCurrentMonthKey()] || null,
    open: (params) => openAtticScene(params),
    close: closeAtticScene,
    openLists: (tab) => openCabinetOverlay(tab),
    endSession: endAtticSession
  };
})();
