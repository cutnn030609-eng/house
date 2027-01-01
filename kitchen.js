(() => {
  'use strict';

  const app = window.CabinApp;
  if (!app) {
    console.warn('kitchen.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  const STORAGE_KEY = 'cabin_kitchen_state_v1';
  const BG_DB_KEY = 'kitchen_bg_blob';
  const DEFAULT_BG_URL = './kitchen.jpg';

  /* =========================
     1. 初始冰箱食材、食譜、外食與飲品庫（已全面避開香菇、木耳、牛肉）
     ========================= */
  const CAT_META = {
    fresh:  { label: '冷藏食材', order: 1 },
    snack:  { label: '點心水果', order: 2 },
    frozen: { label: '冷凍宵夜', order: 3 },
    drink:  { label: '飲品茶罐', order: 4 }
  };

  const DEFAULT_FRIDGE = [
    // 冷藏食材
    { id: 'ing_egg',     name: '雞蛋',       cat: 'fresh',  qty: 6, maxQty: 8, unit: '顆', lowAt: 2 },
    { id: 'ing_chicken', name: '雞腿肉',     cat: 'fresh',  qty: 2, maxQty: 3, unit: '份', lowAt: 1 },
    { id: 'ing_pork',    name: '梅花豬肉片', cat: 'fresh',  qty: 2, maxQty: 3, unit: '盒', lowAt: 1 },
    { id: 'ing_salmon',  name: '鮭魚菲力',   cat: 'fresh',  qty: 2, maxQty: 3, unit: '片', lowAt: 1 },
    { id: 'ing_shrimp',  name: '鮮蝦仁',     cat: 'fresh',  qty: 2, maxQty: 3, unit: '份', lowAt: 1 },
    { id: 'ing_clam',    name: '蛤蜊',       cat: 'fresh',  qty: 1, maxQty: 2, unit: '袋', lowAt: 1 },
    { id: 'ing_tofu',    name: '嫩豆腐',     cat: 'fresh',  qty: 2, maxQty: 3, unit: '盒', lowAt: 1 },
    { id: 'ing_cabbage', name: '高麗菜',     cat: 'fresh',  qty: 2, maxQty: 3, unit: '份', lowAt: 1 },
    { id: 'ing_bokchoy', name: '青江菜',     cat: 'fresh',  qty: 2, maxQty: 3, unit: '把', lowAt: 1 },
    { id: 'ing_tomato',  name: '大番茄',     cat: 'fresh',  qty: 3, maxQty: 4, unit: '顆', lowAt: 1 },
    { id: 'ing_onion',   name: '洋蔥',       cat: 'fresh',  qty: 2, maxQty: 3, unit: '顆', lowAt: 1 },
    { id: 'ing_rice',    name: '白米',       cat: 'fresh',  qty: 4, maxQty: 6, unit: '杯', lowAt: 1 },
    { id: 'ing_udon',    name: '烏龍麵',     cat: 'fresh',  qty: 2, maxQty: 4, unit: '包', lowAt: 1 },
    { id: 'ing_pasta',   name: '義大利麵',   cat: 'fresh',  qty: 2, maxQty: 4, unit: '份', lowAt: 1 },
    // 點心水果
    { id: 'ing_shiopan', name: '鹽可頌',     cat: 'snack',  qty: 3, maxQty: 4, unit: '個', lowAt: 1 },
    { id: 'ing_toast',   name: '鮮奶吐司',   cat: 'snack',  qty: 3, maxQty: 5, unit: '片', lowAt: 1 },
    { id: 'ing_berry',   name: '當季草莓',   cat: 'snack',  qty: 2, maxQty: 2, unit: '盒', lowAt: 1 },
    { id: 'ing_apple',   name: '蜜蘋果',     cat: 'snack',  qty: 3, maxQty: 4, unit: '顆', lowAt: 1 },
    { id: 'ing_pudding', name: '焦糖布丁',   cat: 'snack',  qty: 2, maxQty: 3, unit: '個', lowAt: 1 },
    { id: 'ing_basque',  name: '巴斯克乳酪', cat: 'snack',  qty: 2, maxQty: 2, unit: '塊', lowAt: 1 },
    // 冷凍宵夜
    { id: 'ing_dumpling',name: '高麗菜水餃', cat: 'frozen', qty: 3, maxQty: 4, unit: '份', lowAt: 1 },
    { id: 'ing_scallion',name: '蔥抓餅',     cat: 'frozen', qty: 3, maxQty: 4, unit: '片', lowAt: 1 },
    { id: 'ing_nugget',  name: '椒鹽雞塊',   cat: 'frozen', qty: 2, maxQty: 3, unit: '份', lowAt: 1 },
    // 飲品茶罐
    { id: 'ing_milk',    name: '鮮奶',       cat: 'drink',  qty: 4, maxQty: 5, unit: '杯', lowAt: 1 },
    { id: 'ing_hojicha', name: '焙茶葉',     cat: 'drink',  qty: 5, maxQty: 6, unit: '泡', lowAt: 1 },
    { id: 'ing_oolong',  name: '凍頂烏龍',   cat: 'drink',  qty: 5, maxQty: 6, unit: '泡', lowAt: 1 },
    { id: 'ing_blacktea',name: '蜜香紅茶',   cat: 'drink',  qty: 5, maxQty: 6, unit: '泡', lowAt: 1 },
    { id: 'ing_oatmilk', name: '燕麥奶',     cat: 'drink',  qty: 3, maxQty: 4, unit: '杯', lowAt: 1 },
    { id: 'ing_sparkle', name: '氣泡水',     cat: 'drink',  qty: 3, maxQty: 4, unit: '瓶', lowAt: 1 }
  ];

  const HOME_RECIPES = [
    // 早餐
    { name: '法式吐司配溫鮮奶',         slots: ['breakfast'],               uses: ['鮮奶吐司', '雞蛋', '鮮奶'],           desc: '外層煎得微焦帶點蛋香，旁邊留了一杯溫熱鮮奶。' },
    { name: '嫩煎蛋沙拉吐司',           slots: ['breakfast'],               uses: ['鮮奶吐司', '雞蛋'],                   desc: '夾著溫熱滑蛋的厚片吐司，切成了剛好入口的大小。' },
    { name: '酥煎蔥抓餅加半熟蛋',       slots: ['breakfast', 'supper'],     uses: ['蔥抓餅', '雞蛋'],                     desc: '表皮煎得蓬鬆微脆，裡頭夾著半熟太陽蛋。' },
    { name: '烤熱鹽可頌與熱烏龍',       slots: ['breakfast', 'tea'],        uses: ['鹽可頌', '凍頂烏龍'],                 desc: '剛回烤過的鹽可頌帶著奶油香，配一壺清亮烏龍。' },
    { name: '鮭魚茶泡飯',               slots: ['breakfast', 'lunch'],      uses: ['鮭魚菲力', '白米', '焙茶葉'],         desc: '香煎鮭魚撥碎鋪在熱飯上，淋上剛沖好的熱焙茶。' },
    // 午／晚餐
    { name: '番茄炒蛋配白飯與燙青江菜', slots: ['lunch', 'dinner'],         uses: ['大番茄', '雞蛋', '白米', '青江菜'],   desc: '酸甜多汁的番茄滑蛋，搭一盤清爽的燙青江菜。' },
    { name: '日式滑蛋親子丼',           slots: ['lunch', 'dinner'],         uses: ['雞腿肉', '雞蛋', '洋蔥', '白米'],     desc: '洋蔥煮出甜味，雞腿肉裹著半熟滑蛋蓋在熱飯上。' },
    { name: '奶油白醬燉雞腿',           slots: ['lunch', 'dinner'],         uses: ['雞腿肉', '洋蔥', '鮮奶'],             desc: '小火慢燉到湯汁濃順，溫熱的奶香很下飯。' },
    { name: '香煎鮭魚配嫩豆腐味噌湯',   slots: ['lunch', 'dinner'],         uses: ['鮭魚菲力', '嫩豆腐', '白米'],         desc: '鮭魚表皮煎得微脆，旁邊溫著一碗嫩豆腐味噌湯。' },
    { name: '蒜香蛤蜊義大利麵',         slots: ['lunch', 'dinner'],         uses: ['蛤蜊', '義大利麵'],                   desc: '蒜末爆香後把蛤蜊的鮮甜全收進麵條裡。' },
    { name: '鮮蝦滑蛋蓋飯',             slots: ['lunch', 'dinner'],         uses: ['鮮蝦仁', '雞蛋', '白米'],             desc: '彈脆蝦仁拌進半熟嫩蛋裡，淋一點清淡醬汁。' },
    { name: '薑汁洋蔥燒豬肉',           slots: ['lunch', 'dinner'],         uses: ['梅花豬肉片', '洋蔥', '白米'],         desc: '洋蔥炒到微焦回甘，豬肉片裹著鹹甜薑汁。' },
    { name: '日式豬肉高麗菜炒烏龍',     slots: ['lunch', 'dinner'],         uses: ['梅花豬肉片', '高麗菜', '烏龍麵'],     desc: '烏龍麵吸飽柴魚醬香，搭脆口高麗菜與豬肉片。' },
    { name: '鮮蝦高麗菜熱湯烏龍',       slots: ['lunch', 'dinner', 'supper'], uses: ['鮮蝦仁', '高麗菜', '烏龍麵'],       desc: '清爽鮮甜的熱湯烏龍，喝起來胃裡暖呼呼的。' },
    { name: '番茄鮮蝦義大利麵',         slots: ['lunch', 'dinner'],         uses: ['大番茄', '鮮蝦仁', '義大利麵'],       desc: '新鮮大番茄慢炒成紅醬，拌入彈牙鮮蝦仁。' },
    { name: '照燒雞腿排配蒜炒高麗菜',   slots: ['lunch', 'dinner'],         uses: ['雞腿肉', '高麗菜', '白米'],           desc: '雞皮煎出焦香醬色，配一盤清甜的蒜炒高麗菜。' },
    { name: '蛤蜊嫩豆腐湯配香煎豬肉片', slots: ['lunch', 'dinner'],         uses: ['梅花豬肉片', '嫩豆腐', '蛤蜊'],       desc: '一碗鮮美的薑絲蛤蜊豆腐湯，配微焦的香煎豬肉片。' },
    // 下午茶
    { name: '巴斯克乳酪配蜜香紅茶',     slots: ['tea'],                     uses: ['巴斯克乳酪', '蜜香紅茶'],             desc: '切好一塊微涼綿密的巴斯克，配剛沖開的蜜香紅茶。' },
    { name: '焦糖布丁配熱焙茶',         slots: ['tea'],                     uses: ['焦糖布丁', '焙茶葉'],                 desc: '帶點微苦焦糖香的手工布丁，跟焙茶很搭。' },
    { name: '烤熱鹽可頌配燕麥拿鐵',     slots: ['tea', 'breakfast'],        uses: ['鹽可頌', '燕麥奶'],                   desc: '外酥內軟的鹽可頌，配一杯滑順的燕麥奶咖啡。' },
    { name: '草莓與蜜蘋果切盤',         slots: ['tea'],                     uses: ['當季草莓', '蜜蘋果'],                 desc: '洗乾淨切好擺在小盤裡，順手冰得涼涼的。' },
    // 宵夜
    { name: '現煮高麗菜水餃',           slots: ['supper', 'lunch'],         uses: ['高麗菜水餃'],                         desc: '剛起鍋的飽滿水餃，旁邊調了一小碟清爽蘸醬。' },
    { name: '熱烤椒鹽雞塊配冰氣泡水',   slots: ['supper', 'tea'],           uses: ['椒鹽雞塊', '氣泡水'],                 desc: '烤得酥香不油膩，配一口冰涼氣泡水剛好解饞。' }
  ];

  const TAKEOUT_POOL = [
    // 早餐
    { name: '巷口紫米飯糰配溫豆漿',         slots: ['breakfast'],               desc: '從鎮上順路帶回來的暖呼呼飯糰，還包著紙袋保溫。' },
    { name: '鮪魚起司蛋餅配鮮奶茶',         slots: ['breakfast'],               desc: '外帶盒裡裝著剛煎好的蛋餅，奶茶留了微糖去冰。' },
    { name: '烘焙坊現烤菠蘿麵包與拿鐵',     slots: ['breakfast', 'tea'],        desc: '紙袋裡飄出烤酥皮的香氣，順手帶了杯熱拿鐵。' },
    // 午／晚餐
    { name: '日式炸豬排咖哩飯（外帶）',     slots: ['lunch', 'dinner'],         desc: '醬汁跟脆豬排分開裝著，趁熱淋上去剛剛好。' },
    { name: '澎湃海鮮鍋燒意麵',             slots: ['lunch', 'dinner'],         desc: '鎮上老店買回來的鍋燒意麵，裡頭有蝦子、蛤蜊和半熟蛋。' },
    { name: '嘉義火雞肉飯便當配燙青菜',     slots: ['lunch', 'dinner'],         desc: '油蔥香氣很足，另外多帶了一盒清爽的燙青菜。' },
    { name: '綜合鮭魚壽司餐盒',             slots: ['lunch', 'dinner'],         desc: '冰涼鮮甜的鮭魚壽司盒，懶得開火時吃起來很輕鬆。' },
    { name: '泰式打拋豬餐盒（微辣）',       slots: ['lunch', 'dinner'],         desc: '開胃微辣還附了一顆邊緣焦脆的荷包蛋。' },
    { name: '鎮上小館乾拌麵與鮮蝦餛飩湯',   slots: ['lunch', 'dinner'],         desc: '麵條和熱湯分開打包回來，打開還冒著熱氣。' },
    { name: '去骨海南雞飯外帶',             slots: ['lunch', 'dinner'],         desc: '雞肉嫩口不油膩，附了薑蔥醬和一小碗清雞湯。' },
    // 下午茶
    { name: '四季春微糖去冰配雞蛋糕',       slots: ['tea'],                     desc: '熱呼呼的奶油雞蛋糕，配一杯清爽不甜膩的四季春。' },
    { name: '甜點店檸檬塔與熱烏龍',         slots: ['tea'],                     desc: '酸甜清爽的小檸檬塔，冰在紙盒裡等你切開。' },
    { name: '古早味豆花加芋圓（微冰）',     slots: ['tea'],                     desc: '順路外帶的滑嫩豆花，糖水調得不會太甜。' },
    // 宵夜
    { name: '巷口鹽酥雞配甜不辣與四季豆',   slots: ['supper'],                  desc: '偶爾放縱買回來的宵夜紙袋，瀝得很乾爽。' },
    { name: '鮮肉小籠包配貢丸湯',           slots: ['supper', 'dinner'],        desc: '剛蒸好的湯包盒，配一碗加了芹菜末的熱貢丸湯。' },
    { name: '熱壓起司火腿吐司',             slots: ['supper', 'breakfast'],     desc: '外帶回來的熱壓吐司，切開還帶點拉絲。' }
  ];

  const DRINK_POOL = [
    { name: '熱焙茶',         ing: '焙茶葉',   note: '帶著暖烘烘的烘焙茶香，溫潤不刺激。' },
    { name: '凍頂烏龍',       ing: '凍頂烏龍', note: '茶湯清亮回甘，適合慢慢喝。' },
    { name: '蜜香紅茶',       ing: '蜜香紅茶', note: '帶著淡淡果蜜香氣，單喝就很順口。' },
    { name: '溫鮮奶茶',       ing: '鮮奶',     note: '現沖紅茶加進熱鮮奶，微溫柔順。' },
    { name: '燕麥奶拿鐵',     ing: '燕麥奶',   note: '帶著溫潤穀物香的拿鐵，不苦不澀。' },
    { name: '手沖咖啡加牛奶', ing: '鮮奶',     note: '溫順的咖啡加上足量鮮奶，剛剛好不刮胃。' },
    { name: '黑糖薑茶',       ing: '',         note: '暖身微甜的黑糖薑茶，天冷或生理期喝很舒服。' },
    { name: '溫熱可可',       ing: '鮮奶',     note: '不死甜的濃醇熱可可，捧在手裡暖暖的。' },
    { name: '冰涼氣泡水',     ing: '氣泡水',   note: '加了一片檸檬的氣泡水，清口解膩。' }
  ];

  const SURPRISE_POOL = [
    { name: '當季草莓',   cat: 'snack', qty: 1, maxQty: 2, unit: '盒' },
    { name: '鹽可頌',     cat: 'snack', qty: 2, maxQty: 4, unit: '個' },
    { name: '焦糖布丁',   cat: 'snack', qty: 2, maxQty: 3, unit: '個' },
    { name: '巴斯克乳酪', cat: 'snack', qty: 1, maxQty: 2, unit: '塊' },
    { name: '蜜蘋果',     cat: 'snack', qty: 2, maxQty: 4, unit: '顆' },
    { name: '氣泡水',     cat: 'drink', qty: 2, maxQty: 4, unit: '瓶' }
  ];

  const MEAL_SLOTS = [
    { id: 'breakfast', label: '早餐',   startMin: 6 * 60 + 30,  endMin: 10 * 60 + 30 },
    { id: 'lunch',     label: '午餐',   startMin: 11 * 60 + 30, endMin: 14 * 60 + 30 },
    { id: 'tea',       label: '下午茶', startMin: 14 * 60 + 30, endMin: 17 * 60 },
    { id: 'dinner',    label: '晚餐',   startMin: 17 * 60 + 30, endMin: 20 * 60 + 30 },
    { id: 'supper',    label: '宵夜',   startMin: 21 * 60,      endMin: 23 * 60 + 30 }
  ];

  /* =========================
     2. 工具函式與狀態讀寫
     ========================= */
  function pad2(n) { return String(n).padStart(2, '0'); }
  function todayYMD(d = new Date()) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
  function formatHM(ts = Date.now()) { const d = new Date(ts); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; }
  function pickOne(arr) { return Array.isArray(arr) && arr.length ? arr[Math.floor(Math.random() * arr.length)] : null; }
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function cloneDefaultFridge() {
    return DEFAULT_FRIDGE.map((x) => ({ ...x }));
  }

  function loadState() {
    const def = {
      fridge: cloneDefaultFridge(),
      taste: {
        favorites: ['草莓', '鮭魚', '鹽可頌'],
        cravings: [],
        dislikes: ['香菇', '木耳', '牛肉'],
        periodDrinks: ['黑糖薑茶', '溫熱可可', '溫鮮奶茶']
      },
      currentMeal: null,   // { date, slotId, slotLabel, name, desc, mode: 'homemade'|'takeout'|'quick', modeLabel, by, at, eaten, eatenAt, usedItems }
      currentDrink: null,  // { name, note, by, at }
      lastRestock: null,   // { at, where, items, surprise }
      mealHistory: []      // 最近 8 餐，避免連續重複
    };
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!raw || typeof raw !== 'object') return def;
      const st = Object.assign({}, def, raw);
      if (!Array.isArray(st.fridge) || !st.fridge.length) st.fridge = cloneDefaultFridge();
      st.taste = Object.assign({}, def.taste, raw.taste || {});
      ['favorites', 'cravings', 'dislikes', 'periodDrinks'].forEach((k) => {
        if (!Array.isArray(st.taste[k])) st.taste[k] = [...def.taste[k]];
      });
      if (!Array.isArray(st.mealHistory)) st.mealHistory = [];
      return st;
    } catch {
      return def;
    }
  }

  let state = loadState();
  let isOpenFlag = false;
  let currentBgObjectUrl = null;
  let activeCardKey = null; // 'stove' | 'island' | 'fridge' | 'notes'
  let fridgeFilterCat = 'all';
  let islandPicks = [];

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    refreshBadges();
  }

  function getPresenceSafe() {
    return app.getPresence
      ? app.getPresence()
      : { yanyu: { mode: 'home', location: '小木屋 · 客廳' }, jichu: { mode: 'home', location: '小木屋 · 客廳' } };
  }

  function getCurrentMinutes() {
    const env = app.getEnvState ? app.getEnvState() : null;
    if (env && typeof env.minutes === 'number') return env.minutes;
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }

  function getCurrentMealSlot(min = getCurrentMinutes()) {
    return MEAL_SLOTS.find((s) => min >= s.startMin && min < s.endMin) || null;
  }

  function getUpcomingOrCurrentSlot(min = getCurrentMinutes()) {
    return getCurrentMealSlot(min)
      || MEAL_SLOTS.find((s) => min < s.startMin)
      || MEAL_SLOTS[MEAL_SLOTS.length - 1];
  }

  function getSlotById(slotId) {
    return MEAL_SLOTS.find((s) => s.id === slotId) || null;
  }

  /* 過時段自動收桌，避免早上吃過的早餐一路掛到傍晚 */
  function pruneStaleMeal({ persist = true } = {}) {
    const cur = state.currentMeal;
    if (!cur) return null;

    const now = Date.now();
    const today = todayYMD(new Date(now));
    if (cur.date !== today) {
      state.currentMeal = null;
      if (persist) saveState();
      return null;
    }

    const curMin = getCurrentMinutes();
    const slot = getSlotById(cur.slotId);
    if (slot) {
      if (cur.eaten) {
        const refTs = Number(cur.eatenAt || cur.at || 0);
        if (curMin >= slot.endMin + 30 && (now - refTs) >= 30 * 60000) {
          state.currentMeal = null;
          if (persist) saveState();
          return null;
        }
      } else if (curMin >= slot.endMin + 150 && (now - Number(cur.at || 0)) >= 3 * 3600000) {
        state.currentMeal = null;
        if (persist) saveState();
        return null;
      }
    }
    return state.currentMeal;
  }

  function getActiveMeal() {
    return pruneStaleMeal({ persist: true });
  }

  function getActiveDrink() {
    const d = state.currentDrink;
    if (!d || !d.at) return null;
    if ((Date.now() - Number(d.at)) > 4 * 3600000) {
      state.currentDrink = null;
      saveState();
      return null;
    }
    return d;
  }

  function canYanyuCookNow() {
    const p = getPresenceSafe();
    const yMode = p.yanyu?.mode || 'home';
    const jMode = p.jichu?.mode || 'home';
    if (window.CabinDate?.isOnDate?.()) return { ok: false, reason: 'date', text: '你們現在正在外面約會，廚房暫時空著。' };
    if (yMode === 'together' || jMode === 'together') return { ok: false, reason: 'date', text: '你們現在一起出門約會中，廚房還沒開火。' };
    if (yMode === 'away') return { ok: false, reason: 'away', text: `晏聿現在外出中（${p.yanyu?.location || '外面'}），廚房還沒開火。` };
    if (yMode === 'sleeping') return { ok: false, reason: 'sleeping', text: '晏聿現在還在房間睡覺，廚房安安靜靜的。' };
    if (window.CabinYanyu?.isInCompanionActivityNow?.()) return { ok: false, reason: 'companion', text: '晏聿現在正陪著妳，還沒進廚房忙。' };
    return { ok: true, reason: 'ok', text: '' };
  }

  /* =========================
     3. 忌口過濾、冰箱庫存與補貨邏輯
     ========================= */
  function getDislikeTokens() {
    const list = Array.isArray(state.taste?.dislikes) ? state.taste.dislikes : [];
    const tokens = [];
    list.forEach((raw) => {
      const s = String(raw || '').trim();
      if (!s) return;
      tokens.push(s);
      if (s === '香菇') tokens.push('菇');
    });
    return tokens;
  }

  function violatesDislikes(text) {
    const str = String(text || '');
    if (!str) return false;
    return getDislikeTokens().some((tk) => tk && str.includes(tk));
  }

  function findFridgeItem(name) {
    return state.fridge.find((x) => x && x.name === name) || null;
  }

  function hasIngredients(uses = []) {
    return uses.every((name) => {
      const item = findFridgeItem(name);
      return item && (Number(item.qty) || 0) >= 1;
    });
  }

  function deductIngredients(uses = []) {
    const deducted = [];
    uses.forEach((name) => {
      const item = findFridgeItem(name);
      if (item && (Number(item.qty) || 0) > 0) {
        item.qty = Math.max(0, Number(item.qty) - 1);
        deducted.push(name);
      }
    });
    return deducted;
  }

  function getLowAndEmptyItems() {
    const empty = [];
    const low = [];
    state.fridge.forEach((it) => {
      if (!it || violatesDislikes(it.name)) return;
      const q = Number(it.qty) || 0;
      const th = Number.isFinite(Number(it.lowAt)) ? Number(it.lowAt) : 1;
      if (q <= 0) empty.push(it);
      else if (q <= th) low.push(it);
    });
    return { empty, low, allNeed: [...empty, ...low] };
  }

  function isRestockNeeded() {
    const { empty, allNeed } = getLowAndEmptyItems();
    return empty.length >= 2 || allNeed.length >= 5;
  }

  function isUrgentRestockNeeded() {
    const { empty, allNeed } = getLowAndEmptyItems();
    return empty.length >= 4 || allNeed.length >= 8;
  }

  function getLowItemsSummary(limit = 5) {
    const { empty, low } = getLowAndEmptyItems();
    const picked = [...empty, ...low].slice(0, limit).map((x) => x.name);
    return picked.join('、');
  }

  function restockFromOuting({ where = '鎮上生鮮超市', activity = '', isGrocery = false, ts = Date.now(), force = false } = {}) {
    const need = getLowAndEmptyItems();
    const groceryLike = Boolean(force || isGrocery || /超市|市場|買菜|生鮮|雜貨|補貨|烘焙|小店/.test(`${where} ${activity}`));
    if (!groceryLike && !isRestockNeeded()) return { restocked: false };

    const targets = need.allNeed.length
      ? need.allNeed
      : state.fridge.filter((it) => it && (Number(it.qty) || 0) < (Number(it.maxQty) || 3)).slice(0, 4);

    const restockedNames = [];
    if (groceryLike) {
      targets.forEach((it) => {
        const targetQty = Math.max(2, Number(it.maxQty) || 3);
        if ((Number(it.qty) || 0) < targetQty) {
          it.qty = targetQty;
          restockedNames.push(it.name);
        }
      });
    }

    // 順手帶回一樣小驚喜（優先從「最近嘴饞」挑，沒有再從點心水果挑）
    let surpriseName = '';
    const cravings = (state.taste?.cravings || []).filter((c) => c && !violatesDislikes(c));
    if (cravings.length && (groceryLike || Math.random() < 0.5)) {
      const pickedCraving = pickOne(cravings);
      if (pickedCraving) {
        surpriseName = pickedCraving;
        const exist = findFridgeItem(pickedCraving);
        if (exist) {
          exist.qty = Math.min((exist.maxQty || 4) + 1, (Number(exist.qty) || 0) + 1);
        } else {
          state.fridge.push({
            id: `ing_crv_${Date.now().toString(36)}`,
            name: pickedCraving,
            cat: 'snack',
            qty: 1,
            maxQty: 2,
            unit: '份',
            lowAt: 0
          });
        }
        state.taste.cravings = state.taste.cravings.filter((x) => x !== pickedCraving);
      }
    } else if (groceryLike && Math.random() < 0.65) {
      const pool = SURPRISE_POOL.filter((s) => !violatesDislikes(s.name));
      const picked = pickOne(pool);
      if (picked) {
        surpriseName = picked.name;
        const exist = findFridgeItem(picked.name);
        if (exist) {
          exist.qty = Math.min(exist.maxQty || picked.maxQty, (Number(exist.qty) || 0) + picked.qty);
        } else {
          state.fridge.push({
            id: `ing_sup_${Date.now().toString(36)}`,
            name: picked.name,
            cat: picked.cat,
            qty: picked.qty,
            maxQty: picked.maxQty,
            unit: picked.unit,
            lowAt: 1
          });
        }
      }
    }

    if (!restockedNames.length && !surpriseName) return { restocked: false };

    state.lastRestock = {
      at: ts,
      where: where || '鎮上生鮮超市',
      items: restockedNames.slice(0, 8),
      surprise: surpriseName
    };
    saveState();

    const itemBrief = restockedNames.length
      ? `${restockedNames.slice(0, 4).join('、')}${restockedNames.length > 4 ? `等 ${restockedNames.length} 樣食材` : ''}`
      : '';
    const surpriseBrief = surpriseName ? `順手帶了「${surpriseName}」回來` : '';
    const timelineText = itemBrief && surpriseBrief
      ? `補齊了${itemBrief}，還${surpriseBrief}`
      : (itemBrief ? `去「${where}」補齊了${itemBrief}` : `從「${where}」${surpriseBrief}`);
    const factText = itemBrief && surpriseBrief
      ? `你剛從「${where}」補齊了冰箱裡的${itemBrief}，還順手帶了「${surpriseName}」放進冰箱`
      : (itemBrief
          ? `你剛從「${where}」把冰箱裡快見底的${itemBrief}都補齊了`
          : `你剛從「${where}」順手帶了「${surpriseName}」放進冰箱`);

    app.emit('kitchen:restocked', { where, items: restockedNames, surprise: surpriseName, at: ts });
    return { restocked: true, items: restockedNames, surprise: surpriseName, timelineText, factText };
  }

  /* =========================
     4. 餐點決定（65% 自己下廚 / 25% 外食 / 10% 簡單弄）
     ========================= */
  function pickHomemadeForSlot(slotId, avoidName = '') {
    const recent = new Set(state.mealHistory.slice(0, 4));
    if (avoidName) recent.add(avoidName);
    const valid = HOME_RECIPES.filter((r) =>
      r.slots.includes(slotId) &&
      !violatesDislikes(r.name) &&
      !r.uses.some((u) => violatesDislikes(u)) &&
      hasIngredients(r.uses)
    );
    const fresh = valid.filter((r) => !recent.has(r.name));
    return pickOne(fresh.length ? fresh : valid);
  }

  function pickTakeoutForSlot(slotId, avoidName = '') {
    const recent = new Set(state.mealHistory.slice(0, 4));
    if (avoidName) recent.add(avoidName);
    const valid = TAKEOUT_POOL.filter((t) =>
      t.slots.includes(slotId) &&
      !violatesDislikes(t.name) &&
      !violatesDislikes(t.desc)
    );
    const fresh = valid.filter((t) => !recent.has(t.name));
    return pickOne(fresh.length ? fresh : valid);
  }

  function pickQuickForSlot(slotId, avoidName = '') {
    const readyCats = slotId === 'supper' ? ['frozen', 'snack'] : ['snack', 'frozen'];
    const readyItems = state.fridge.filter((it) =>
      it &&
      readyCats.includes(it.cat) &&
      (Number(it.qty) || 0) >= 1 &&
      !violatesDislikes(it.name) &&
      it.name !== avoidName
    );
    const item = pickOne(readyItems);
    if (!item) return null;
    const drinkItem = pickOne(state.fridge.filter((it) => it && it.cat === 'drink' && (Number(it.qty) || 0) >= 1));
    const name = drinkItem ? `${item.name}配${drinkItem.name.replace(/葉$/, '')}` : `簡單的${item.name}`;
    const uses = drinkItem ? [item.name, drinkItem.name] : [item.name];
    return {
      name,
      uses,
      desc: '這餐不想弄太複雜，從冰箱拿了現成的東西簡單弄好擺在中島上。'
    };
  }

  function commitMeal({ slot, mode, name, desc, uses = [], by = '晏聿', at = Date.now() }) {
    const usedItems = (mode === 'homemade' || mode === 'quick') ? deductIngredients(uses) : [];
    const modeLabel = mode === 'homemade' ? '晏聿現煮' : (mode === 'takeout' ? '鎮上外帶' : '冰箱簡單弄');
    state.currentMeal = {
      date: todayYMD(new Date(at)),
      slotId: slot.id,
      slotLabel: slot.label,
      name,
      desc,
      mode,
      modeLabel,
      by,
      at,
      eaten: false,
      eatenAt: 0,
      usedItems
    };
    state.mealHistory = [name, ...state.mealHistory.filter((x) => x !== name)].slice(0, 8);
    saveState();
    return state.currentMeal;
  }

  function generateMealForSlot(slot, { preferredMode = 'auto', avoidName = '', by = '晏聿' } = {}) {
    let mode = preferredMode;
    if (mode === 'auto') {
      const r = Math.random();
      mode = r < 0.65 ? 'homemade' : (r < 0.90 ? 'takeout' : 'quick');
    }

    let picked = null;
    if (mode === 'homemade') {
      picked = pickHomemadeForSlot(slot.id, avoidName);
      if (!picked) {
        mode = 'takeout';
        picked = pickTakeoutForSlot(slot.id, avoidName);
      }
    } else if (mode === 'quick') {
      picked = pickQuickForSlot(slot.id, avoidName);
      if (!picked) {
        mode = 'homemade';
        picked = pickHomemadeForSlot(slot.id, avoidName);
      }
      if (!picked) {
        mode = 'takeout';
        picked = pickTakeoutForSlot(slot.id, avoidName);
      }
    } else {
      picked = pickTakeoutForSlot(slot.id, avoidName);
    }

    if (!picked) {
      picked = pickTakeoutForSlot('lunch', avoidName) || { name: '鎮上外帶簡餐', desc: '順路帶回來的熱食。', uses: [] };
      mode = 'takeout';
    }

    return commitMeal({
      slot,
      mode,
      name: picked.name,
      desc: picked.desc,
      uses: picked.uses || [],
      by
    });
  }

  // 由 yanyu_mind.js 心跳呼叫：嚴格遵守不在家／約會／睡覺不自動冒出餐點
  function syncMeal({ allowAuto = true } = {}) {
    pruneStaleMeal({ persist: true });
    if (!allowAuto) return { created: false };
    const guard = canYanyuCookNow();
    if (!guard.ok) return { created: false, reason: guard.reason };

    const slot = getCurrentMealSlot();
    if (!slot) return { created: false, reason: 'not_meal_time' };

    const today = todayYMD();
    const cur = state.currentMeal;
    if (cur && cur.date === today && cur.slotId === slot.id) {
      return { created: false, reason: 'already_exists' };
    }

    // 宵夜與下午茶不一定每次都自動準備（留一點生活彈性），正餐則固定準備
    if ((slot.id === 'tea' || slot.id === 'supper') && Math.random() >= 0.65) {
      return { created: false, reason: 'skipped_optional_slot' };
    }

    const meal = generateMealForSlot(slot, { preferredMode: 'auto', avoidName: cur?.name || '', by: '晏聿' });
    const verb = meal.mode === 'takeout' ? '外帶了' : (meal.mode === 'quick' ? '簡單弄了' : '在廚房煮了');
    return {
      created: true,
      meal,
      at: meal.at,
      timelineText: `${slot.label}${verb}「${meal.name}」`,
      factText: `你剛替${slot.label}${verb}「${meal.name}」放在廚房檯面上`
    };
  }

  function buildIslandRecommendations() {
    const slot = getUpcomingOrCurrentSlot();
    const curMeal = getActiveMeal();
    const picks = [];

    const home = pickHomemadeForSlot(slot.id, curMeal?.name || '');
    if (home) {
      picks.push({
        tag: '用冰箱現煮',
        mode: 'homemade',
        name: home.name,
        desc: `會用到：${home.uses.join('、')}`,
        fullDesc: home.desc,
        uses: home.uses
      });
    }

    const out = pickTakeoutForSlot(slot.id, curMeal?.name || '');
    if (out) {
      picks.push({
        tag: '今天買外食',
        mode: 'takeout',
        name: out.name,
        desc: out.desc,
        fullDesc: out.desc,
        uses: []
      });
    }

    const cravings = (state.taste?.cravings || []).filter((c) => c && !violatesDislikes(c));
    if (cravings.length) {
      const c = pickOne(cravings);
      picks.push({
        tag: '最近嘴饞清單',
        mode: 'takeout',
        name: c,
        desc: '妳之前寫在冰箱便條上想吃的，乾脆今天就吃這個。',
        fullDesc: '照著冰箱便條上寫的嘴饞清單準備好了。',
        uses: []
      });
    } else {
      const quick = pickQuickForSlot(slot.id, curMeal?.name || '') || pickHomemadeForSlot('lunch', home?.name || '');
      if (quick) {
        picks.push({
          tag: '輕鬆簡單吃',
          mode: 'quick',
          name: quick.name,
          desc: quick.desc,
          fullDesc: quick.desc,
          uses: quick.uses || []
        });
      }
    }

    islandPicks = picks;
    return picks;
  }

  /* =========================
     5. 給晏聿大腦的廚房快照（常駐短狀態＋注意力展開）與每日規劃提示
     ========================= */
  function getDailyPlanHint() {
    const { empty, low } = getLowAndEmptyItems();
    const inStock = state.fridge
      .filter((x) => x && (Number(x.qty) || 0) >= 1 && !violatesDislikes(x.name))
      .slice(0, 10)
      .map((x) => x.name)
      .join('、');
    const dislikes = (state.taste?.dislikes || []).join('、');
    const parts = [];
    if (inStock) parts.push(`冰箱目前有：${inStock}`);
    if (empty.length || low.length) {
      const lowStr = [...empty, ...low].slice(0, 5).map((x) => x.name).join('、');
      parts.push(`快用完／缺貨：${lowStr}${isRestockNeeded() ? '（今天適合安排去鎮上生鮮超市補貨）' : ''}`);
    }
    if (dislikes) parts.push(`忌口不碰：${dislikes}`);
    return parts.join('；');
  }

  function getSnapshotLines({ focusMode = 'full', userText = '' } = {}) {
    const isConversational = focusMode === 'chat' || focusMode === 'phone';
    const now = Date.now();
    const slot = getCurrentMealSlot();
    const curMeal = getActiveMeal();
    const curDrink = getActiveDrink();
    const recentMeal = Boolean(curMeal && (now - curMeal.at) < 3.5 * 3600000);
    const recentDrink = Boolean(curDrink && (now - curDrink.at) < 2.5 * 3600000);
    const recentRestock = Boolean(state.lastRestock && (now - state.lastRestock.at) < 4 * 3600000);
    const textStr = String(userText || '');
    const mentionedFood = /餓|吃|喝|飯|菜|煮|餐|宵夜|點心|甜點|麵包|茶|咖啡|奶|冰箱|廚房|超市|買菜|外送|外帶|泡|水果|口味|忌口|不吃|嘴饞/.test(textStr);
    const mentionedPeriod = /生理期|月經|經痛|肚子痛|不舒服|暖/.test(textStr);

    const expandDetail = !isConversational || isOpenFlag || Boolean(slot) || recentMeal || recentDrink || recentRestock || mentionedFood || mentionedPeriod;

    // 非用餐且未聊食物時，固定只帶極短一行檯面實況，省 token 又避免憑空編造檯面食物
    if (!expandDetail) {
      if (curMeal) {
        const eatenStr = curMeal.eaten ? '已吃過' : '還留著';
        return [`廚房檯面目前有：${curMeal.slotLabel}「${curMeal.name}」（${eatenStr}）；提及廚房食物請以此為準，勿憑空編造檯面上不存在的餐點。`];
      }
      return [`廚房檯面目前空著沒擺餐點${curDrink ? `（中島放著${curDrink.name}）` : ''}；除非真的現做或拿冰箱現有東西，勿憑空說檯面上留著麵包或餐點。`];
    }

    const lines = [];
    if (curMeal) {
      const eatenStr = curMeal.eaten ? '（霽初已經吃過了）' : '（還留著等吃）';
      lines.push(`廚房檯面目前餐點（${curMeal.slotLabel} · ${curMeal.modeLabel}）：${curMeal.name}${eatenStr}。`);
    } else if (slot) {
      const guard = canYanyuCookNow();
      lines.push(guard.ok ? `廚房檯面目前空著，還沒準備這餐（${slot.label}）。` : `廚房檯面目前空著沒開火（${guard.text}）。`);
    } else {
      lines.push('廚房檯面目前空著沒擺餐點。');
    }

    if (recentDrink && curDrink) {
      lines.push(`中島上剛泡好的飲品：${curDrink.name}（${formatHM(curDrink.at)}）。`);
    }

    const inStock = state.fridge
      .filter((x) => x && (Number(x.qty) || 0) >= 1 && !violatesDislikes(x.name))
      .slice(0, 12)
      .map((x) => `${x.name}×${x.qty}`)
      .join('、');
    if (inStock && (mentionedFood || isOpenFlag || !isConversational)) {
      lines.push(`冰箱現有食材參考：${inStock}。`);
    }

    const lowStr = getLowItemsSummary(5);
    if (lowStr && (isRestockNeeded() || mentionedFood || isOpenFlag)) {
      lines.push(`冰箱快見底／用完的項目：${lowStr}。`);
    }

    if (recentRestock && state.lastRestock) {
      const lr = state.lastRestock;
      const parts = [];
      if (lr.items?.length) parts.push(`補齊了${lr.items.slice(0, 5).join('、')}`);
      if (lr.surprise) parts.push(`順手帶了${lr.surprise}`);
      if (parts.length) lines.push(`稍早採買紀錄（${formatHM(lr.at)} · ${lr.where}）：${parts.join('，')}。`);
    }

    const dislikes = (state.taste?.dislikes || []).filter(Boolean);
    if (dislikes.length) {
      lines.push(`霽初絕對不吃的忌口食材：${dislikes.join('、')}（嚴禁端出或提議含有這些食材的料理）。`);
    }

    const favorites = (state.taste?.favorites || []).filter(Boolean);
    if (favorites.length && (mentionedFood || isOpenFlag || !isConversational)) {
      lines.push(`冰箱門便條寫著她特別愛吃：${favorites.join('、')}。`);
    }

    const cravings = (state.taste?.cravings || []).filter(Boolean);
    if (cravings.length && (mentionedFood || isOpenFlag || !isConversational)) {
      lines.push(`冰箱門便條寫著她最近嘴饞想吃：${cravings.join('、')}。`);
    }

    const periodDrinks = (state.taste?.periodDrinks || []).filter(Boolean);
    if (periodDrinks.length && (mentionedPeriod || isOpenFlag || !isConversational)) {
      lines.push(`她生理期想喝的熱飲偏好：${periodDrinks.join('、')}。`);
    }

    lines.push('（聊到吃喝或三餐時，請嚴格以廚房檯面實際狀態、冰箱現有食材或外食為準，不要憑空編造檯面上沒有的食物，也不要老是重複端熱粥、溫水或固定幾樣飲品。）');
    return lines;
  }

  /* =========================
     6. 廚房專屬樣式注入（獨立全螢幕層，比照 bedroom.js）
     ========================= */
  const oldStyle = document.getElementById('cabin-kitchen-styles');
  if (oldStyle) oldStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'cabin-kitchen-styles';
  styleEl.textContent = `
    /* 廚房主場景層：位在客廳(1)之上、頂部 HUD(20)與彈窗(50)之下 */
    .kit-overlay {
      position: fixed;
      inset: 0;
      z-index: 18;
      background: #140e0a;
      color: var(--warm-text, #f6ece0);
      font-family: "Noto Serif TC", "PingFang TC", "Microsoft JhengHei", sans-serif;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.35s ease;
    }

    .kit-overlay.open {
      opacity: 1;
      pointer-events: auto;
    }

    .kit-ambient-backdrop {
      position: absolute;
      inset: 0;
      background: radial-gradient(circle at center, #261b13 0%, #140e0a 100%);
      pointer-events: none;
      z-index: 0;
    }

    .kit-viewport {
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
    .kit-viewport::-webkit-scrollbar { display: none; }
    .kit-viewport.dragging { cursor: grabbing; }

    .kit-stage {
      position: relative;
      flex: 0 0 auto;
      height: 100dvh;
      width: calc(100dvh * 9 / 16);
      margin: 0 auto;
      overflow: hidden;
      background: #1c140e;
    }

    .kit-bg {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: fill;
      pointer-events: none;
      user-select: none;
      -webkit-user-drag: none;
    }

    .kit-empty-bg {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 10px;
      padding: 28px;
      text-align: center;
      background: radial-gradient(circle at center, #2c2017 0%, #150f0b 100%);
      color: var(--warm-muted, #c6b5a2);
      font-size: 14px;
      line-height: 1.7;
      z-index: 2;
    }
    .kit-empty-bg.hidden { display: none; }

    /* 最左側直式「← 回客廳」按鈕（樣式與高度對齊 bedroom.js 的回客廳按鈕） */
    .kit-exit-btn {
      position: fixed;
      left: 8px;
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
      font-family: inherit;
      letter-spacing: 0.12em;
      writing-mode: vertical-rl;
      cursor: pointer;
      touch-action: manipulation;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.36);
      transition: transform 0.2s ease, background 0.2s ease, border-color 0.2s ease;
    }

    .kit-exit-btn:hover {
      background: rgba(38, 28, 21, 0.88);
      border-color: rgba(229, 169, 103, 0.55);
      transform: translateY(-50%) translateX(-2px);
    }

    /* 爐灶上方待吃餐點小泡泡（比照水母肚子餓泡泡，點了直接吃掉） */
    .kit-meal-bubble {
      position: absolute;
      left: 57.5%;
      top: 44.5%;
      transform: translate(-50%, -100%);
      z-index: 8;
      display: none;
      align-items: center;
      gap: 6px;
      max-width: 74%;
      padding: 6px 12px;
      border-radius: 999px;
      border: 1px solid rgba(242, 194, 132, 0.48);
      background: rgba(32, 22, 15, 0.86);
      color: #fff2e0;
      font-size: 11.5px;
      font-family: inherit;
      letter-spacing: 0.05em;
      cursor: pointer;
      touch-action: manipulation;
      box-shadow: 0 5px 18px rgba(0, 0, 0, 0.42);
      animation: kitBubbleFloat 2.8s ease-in-out infinite;
    }

    .kit-meal-bubble.show {
      display: inline-flex;
    }

    .kit-meal-bubble:hover {
      background: rgba(48, 34, 22, 0.94);
      border-color: rgba(242, 194, 132, 0.78);
    }

    .kit-meal-bubble::after {
      content: "";
      position: absolute;
      left: 50%;
      bottom: -5px;
      transform: translateX(-50%) rotate(45deg);
      width: 8px;
      height: 8px;
      background: rgba(32, 22, 15, 0.86);
      border-right: 1px solid rgba(242, 194, 132, 0.42);
      border-bottom: 1px solid rgba(242, 194, 132, 0.42);
    }

    .kit-meal-bubble-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #f2be7a;
      box-shadow: 0 0 7px #f2be7a;
      flex-shrink: 0;
    }

    .kit-meal-bubble-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
    }

    @keyframes kitBubbleFloat {
      0%, 100% { transform: translate(-50%, -100%) translateY(0px); }
      50% { transform: translate(-50%, -100%) translateY(-5px); }
    }

    /* 吃完餐點原位飄出的 😋 小泡泡 */
    .kit-meal-ate-bubble {
      position: absolute;
      left: 57.5%;
      top: 44.5%;
      transform: translate(-50%, -100%);
      z-index: 9;
      pointer-events: none;
      opacity: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 5px 11px;
      border-radius: 999px;
      border: 1px solid rgba(242, 194, 132, 0.55);
      background: rgba(38, 26, 18, 0.88);
      font-size: 13px;
      line-height: 1;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.36);
    }

    .kit-meal-ate-bubble.pop {
      animation: kitAtePop 1.7s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }

    @keyframes kitAtePop {
      0% { opacity: 0; transform: translate(-50%, -85%) scale(0.7); }
      18% { opacity: 1; transform: translate(-50%, -108%) scale(1.06); }
      70% { opacity: 1; transform: translate(-50%, -125%) scale(1); }
      100% { opacity: 0; transform: translate(-50%, -152%) scale(0.92); }
    }

    /* 四個透明互動熱區 */
    .kit-hotspot {
      position: absolute;
      z-index: 6;
      border: none;
      background: transparent;
      cursor: pointer;
      padding: 0;
      border-radius: 14px;
      touch-action: manipulation;
    }
    .kit-hotspot:hover,
    .kit-hotspot:focus-visible {
      outline: none;
      background: rgba(255, 224, 178, 0.08);
    }
    .kit-hs-dot {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: rgba(255, 236, 206, 0.92);
      box-shadow: 0 0 9px rgba(255, 214, 150, 0.8);
      transform: translate(-50%, -50%);
      animation: softPulseGPU 2.8s infinite ease-in-out;
      pointer-events: none;
    }
    .kit-hs-dot.warn {
      background: #f2a666;
      box-shadow: 0 0 11px rgba(242, 166, 102, 0.95);
    }
    .kit-hs-label {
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
      transition: opacity 0.2s ease;
    }
    body.hide-hints .kit-hs-dot,
    body.hide-hints .kit-hs-label {
      opacity: 0;
      animation: none;
    }

    /* 彈出小卡片（獨立掛在 body 上，位於 top-hud 之上） */
    .kit-sheet-mask {
      position: fixed;
      inset: 0;
      z-index: 62;
      background: rgba(10, 7, 5, 0.66);
      display: none;
      align-items: flex-end;
      justify-content: center;
      padding: 14px 12px calc(14px + env(safe-area-inset-bottom, 0px));
      color: var(--warm-text, #f6ece0);
      font-family: "Noto Serif TC", "PingFang TC", "Microsoft JhengHei", sans-serif;
    }
    .kit-sheet-mask.open { display: flex; }

    .kit-sheet {
      width: min(460px, 100%);
      max-height: 78dvh;
      display: flex;
      flex-direction: column;
      background: rgba(27, 20, 16, 0.97);
      border: 1px solid rgba(250, 226, 196, 0.2);
      border-radius: 20px;
      box-shadow: 0 18px 46px rgba(0, 0, 0, 0.6);
      overflow: hidden;
    }
    .kit-sheet-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 13px 16px;
      border-bottom: 1px solid rgba(250, 226, 196, 0.12);
    }
    .kit-sheet-title {
      font-size: 15px;
      font-weight: 500;
      letter-spacing: 0.08em;
    }
    .kit-sheet-body {
      padding: 15px 16px 18px;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
      flex: 1;
    }

    .kit-card-box {
      padding: 13px 14px;
      border-radius: 14px;
      background: rgba(15, 11, 8, 0.56);
      border: 1px solid rgba(250, 226, 196, 0.14);
      margin-bottom: 12px;
    }
    .kit-card-box:last-child { margin-bottom: 0; }

    .kit-tag {
      display: inline-block;
      font-size: 11px;
      padding: 2px 8px;
      border-radius: 999px;
      background: rgba(229, 169, 103, 0.18);
      border: 1px solid rgba(229, 169, 103, 0.45);
      color: #f6d5aa;
      margin-right: 6px;
    }
    .kit-tag.ok {
      background: rgba(123, 224, 163, 0.14);
      border-color: rgba(123, 224, 163, 0.45);
      color: #b7f0cc;
    }
    .kit-tag.low {
      background: rgba(242, 166, 102, 0.18);
      border-color: rgba(242, 166, 102, 0.55);
      color: #ffd0a6;
    }
    .kit-tag.empty {
      background: rgba(217, 122, 108, 0.18);
      border-color: rgba(217, 122, 108, 0.55);
      color: #f7b8ae;
    }

    .kit-dish-name {
      font-size: 17px;
      font-weight: 500;
      margin: 8px 0 5px;
      color: #fff4e6;
    }
    .kit-muted {
      font-size: 12.5px;
      color: #c6b5a2;
      line-height: 1.65;
    }
    .kit-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      margin-top: 10px;
    }
    .kit-btn {
      padding: 8px 13px;
      border-radius: 10px;
      border: 1px solid rgba(250, 226, 196, 0.2);
      background: rgba(255, 255, 255, 0.05);
      color: #f6ece0;
      font-size: 12.5px;
      font-family: inherit;
      cursor: pointer;
    }
    .kit-btn:hover { background: rgba(255, 255, 255, 0.12); }
    .kit-btn.primary {
      background: rgba(229, 169, 103, 0.22);
      border-color: rgba(229, 169, 103, 0.72);
      color: #fff4e4;
    }
    .kit-btn.sm { padding: 5px 10px; font-size: 12px; }

    .kit-tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 12px;
    }
    .kit-tab {
      padding: 5px 11px;
      border-radius: 999px;
      border: 1px solid rgba(250, 226, 196, 0.16);
      background: rgba(255, 255, 255, 0.04);
      color: #c6b5a2;
      font-size: 12px;
      font-family: inherit;
      cursor: pointer;
    }
    .kit-tab.active {
      background: rgba(229, 169, 103, 0.22);
      border-color: #e5a967;
      color: #fff3e2;
    }

    .kit-ing-list {
      display: flex;
      flex-direction: column;
      gap: 7px;
      max-height: 36dvh;
      overflow-y: auto;
      padding-right: 2px;
    }
    .kit-ing-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 10px;
      border-radius: 11px;
      background: rgba(255, 255, 255, 0.035);
      border: 1px solid rgba(250, 226, 196, 0.1);
    }
    .kit-qty-ctrl {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }
    .kit-qty-btn {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      border: 1px solid rgba(250, 226, 196, 0.22);
      background: rgba(255, 255, 255, 0.06);
      color: #f6ece0;
      font-size: 13px;
      line-height: 1;
      cursor: pointer;
    }

    .kit-chip-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
    }
    .kit-chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 9px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(250, 226, 196, 0.18);
      font-size: 12px;
      color: #f6ece0;
    }
    .kit-chip.dislike {
      background: rgba(217, 122, 108, 0.15);
      border-color: rgba(217, 122, 108, 0.45);
      color: #f7c3ba;
    }
    .kit-chip button {
      border: none;
      background: transparent;
      color: inherit;
      opacity: 0.7;
      cursor: pointer;
      padding: 0 2px;
      font-size: 13px;
    }

    .kit-input-row {
      display: flex;
      gap: 6px;
      margin-top: 8px;
    }
    .kit-input {
      flex: 1;
      min-width: 0;
      padding: 8px 10px;
      border-radius: 10px;
      border: 1px solid rgba(250, 226, 196, 0.18);
      background: rgba(14, 10, 8, 0.65);
      color: #f6ece0;
      font-size: 13px;
      font-family: inherit;
      outline: none;
    }
    .kit-input:focus { border-color: #e5a967; }

    .kit-drink-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 7px;
      margin-top: 8px;
    }
    .kit-drink-btn {
      padding: 9px 6px;
      border-radius: 11px;
      border: 1px solid rgba(250, 226, 196, 0.16);
      background: rgba(255, 255, 255, 0.04);
      color: #f6ece0;
      font-size: 12px;
      font-family: inherit;
      cursor: pointer;
      text-align: center;
    }
    .kit-drink-btn:hover,
    .kit-drink-btn.active {
      background: rgba(229, 169, 103, 0.22);
      border-color: #e5a967;
    }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     7. 建立獨立廚房場景與彈出卡片 DOM（並掛入右上角設定）
     ========================= */
  document.getElementById('kitchenSceneOverlay')?.remove();
  document.getElementById('kitSheetMask')?.remove();

  const kitchenOverlay = document.createElement('div');
  kitchenOverlay.id = 'kitchenSceneOverlay';
  kitchenOverlay.className = 'kit-overlay';
  kitchenOverlay.innerHTML = `
    <div class="kit-ambient-backdrop"></div>

    <!-- 最左側直式：回到客廳 -->
    <button class="kit-exit-btn" id="kitExitBtn" type="button" aria-label="回到客廳">
      ← 回客廳
    </button>

    <div class="kit-viewport" id="kitViewport">
      <div class="kit-stage" id="kitStage">
        <img class="kit-bg" id="kitBgImg" src="${DEFAULT_BG_URL}" alt="小木屋廚房" decoding="async" />
        <div class="kit-empty-bg hidden" id="kitEmptyBg">
          <div>還沒有放廚房照片</div>
          <div style="font-size:12px;">點右上角設定就能上傳廚房背景，或把圖片命名為 kitchen.jpg 放進同資料夾</div>
        </div>

        <!-- 爐灶待吃餐點小泡泡（點了直接吃掉） -->
        <button class="kit-meal-bubble" id="kitMealBubble" type="button" aria-label="檯面餐點，點擊直接吃掉">
          <span class="kit-meal-bubble-dot"></span>
          <span class="kit-meal-bubble-text" id="kitMealBubbleText"></span>
        </button>

        <!-- 吃完餐點彈出的 😋 小泡泡 -->
        <div class="kit-meal-ate-bubble" id="kitMealAteBubble" aria-hidden="true">😋</div>

        <!-- 1. 中間爐灶與鍋具：點本體打開今日檯面詳情 -->
        <button class="kit-hotspot" type="button" data-kit-card="stove"
          style="left:46%; top:45%; width:23%; height:12%;" aria-label="今日檯面菜色">
          <span class="kit-hs-dot"></span>
          <span class="kit-hs-label">今日檯面</span>
        </button>

        <!-- 2. 前景中島吧台：今天吃什麼／泡杯喝的 -->
        <button class="kit-hotspot" type="button" data-kit-card="island"
          style="left:25%; top:58%; width:44%; height:14%;" aria-label="中島吧台">
          <span class="kit-hs-dot"></span>
          <span class="kit-hs-label">中島吧台</span>
        </button>

        <!-- 3. SMEG 冰箱上門便利貼：口味小本本 -->
        <button class="kit-hotspot" type="button" data-kit-card="notes"
          style="left:82%; top:46%; width:17%; height:11%;" aria-label="口味便條">
          <span class="kit-hs-dot"></span>
          <span class="kit-hs-label">口味便條</span>
        </button>

        <!-- 4. 奶油白 SMEG 冰箱主體：冰箱食材庫 -->
        <button class="kit-hotspot" type="button" data-kit-card="fridge"
          style="left:81%; top:58%; width:18%; height:20%;" aria-label="冰箱食材">
          <span class="kit-hs-dot" id="kitFridgeDot"></span>
          <span class="kit-hs-label">冰箱食材</span>
        </button>
      </div>
    </div>
  `;

  const kitSheetMask = document.createElement('div');
  kitSheetMask.id = 'kitSheetMask';
  kitSheetMask.className = 'kit-sheet-mask';
  kitSheetMask.innerHTML = `
    <div class="kit-sheet">
      <div class="kit-sheet-head">
        <div class="kit-sheet-title" id="kitSheetTitle">廚房</div>
        <button class="close-btn" type="button" id="kitSheetClose">×</button>
      </div>
      <div class="kit-sheet-body" id="kitSheetBody"></div>
    </div>
  `;

  document.body.appendChild(kitchenOverlay);
  document.body.appendChild(kitSheetMask);

  /* 在主畫面的「⚙ 設定」中加入廚房照片設定（比照 bedroom.js） */
  const settingsModalBody = document.querySelector('#settingsModal .modal-body');
  if (settingsModalBody && !document.getElementById('kitSettingsSection')) {
    const sec = document.createElement('div');
    sec.id = 'kitSettingsSection';
    sec.className = 'section-block';
    sec.innerHTML = `
      <h3 class="section-title">廚房畫面照片</h3>
      <div class="field" style="margin-bottom:0;">
        <label>廚房背景</label>
        <div class="row-actions">
          <label class="btn primary" style="cursor:pointer;">
            選擇廚房照片
            <input type="file" id="kitBgFileInput" accept="image/*" hidden />
          </label>
          <button class="btn" type="button" id="kitResetBgBtn">恢復預設 (kitchen.jpg)</button>
        </div>
      </div>
      <p class="hint-text">照片會永久存在瀏覽器本機資料庫裡，重整也不會不見。</p>
    `;

    const brSec = document.getElementById('brSettingsSection');
    const firstSection = settingsModalBody.querySelector('.section-block');
    if (brSec && brSec.nextSibling) {
      settingsModalBody.insertBefore(sec, brSec.nextSibling);
    } else if (firstSection && firstSection.nextSibling) {
      settingsModalBody.insertBefore(sec, firstSection.nextSibling);
    } else {
      settingsModalBody.appendChild(sec);
    }
  }

  /* =========================
     8. 爐灶小泡泡與 4 張熱區彈出卡片渲染
     ========================= */
  const kitViewport = document.getElementById('kitViewport');
  const kitStage = document.getElementById('kitStage');
  const kitBgImg = document.getElementById('kitBgImg');
  const kitEmptyBg = document.getElementById('kitEmptyBg');
  const kitFridgeDot = document.getElementById('kitFridgeDot');
  const kitMealBubble = document.getElementById('kitMealBubble');
  const kitMealBubbleText = document.getElementById('kitMealBubbleText');
  const kitMealAteBubble = document.getElementById('kitMealAteBubble');
  const kitSheetTitle = document.getElementById('kitSheetTitle');
  const kitSheetBody = document.getElementById('kitSheetBody');

  function showMealAteBubble() {
    if (!kitMealAteBubble) return;
    kitMealAteBubble.classList.remove('pop');
    void kitMealAteBubble.offsetWidth;
    kitMealAteBubble.classList.add('pop');
  }

  function refreshBadges() {
    if (kitFridgeDot) {
      kitFridgeDot.classList.toggle('warn', isRestockNeeded());
    }
    if (kitMealBubble && kitMealBubbleText) {
      const curMeal = pruneStaleMeal({ persist: false });
      const showBubble = Boolean(curMeal && !curMeal.eaten);
      kitMealBubble.classList.toggle('show', showBubble);
      if (showBubble) {
        kitMealBubbleText.textContent = `${curMeal.slotLabel} · ${curMeal.name}`;
      }
    }
  }

  function eatCurrentMeal({ fromBubble = false } = {}) {
    const curMeal = getActiveMeal();
    if (!curMeal) return;
    if (curMeal.eaten) {
      app.showToast(`「${curMeal.name}」已經吃過囉`);
      return;
    }
    curMeal.eaten = true;
    curMeal.eatenAt = Date.now();
    saveState();
    if (fromBubble) showMealAteBubble();
    app.emit('kitchen:ate', { name: curMeal.name, type: curMeal.mode });
    app.showToast(`吃了「${curMeal.name}」 😋`);
  }

  function closeSheet() {
    activeCardKey = null;
    kitSheetMask.classList.remove('open');
  }

  function openSheet(key) {
    activeCardKey = key;
    const titles = {
      stove:  '爐灶與今日檯面',
      island: '中島吧台 · 吃什麼與泡杯喝的',
      fridge: '奶油白 SMEG 冰箱',
      notes:  '冰箱門口味便條'
    };
    kitSheetTitle.textContent = titles[key] || '廚房';
    kitSheetMask.classList.add('open');

    if (key === 'stove') renderStoveCard(kitSheetBody);
    else if (key === 'island') renderIslandCard(kitSheetBody);
    else if (key === 'fridge') renderFridgeCard(kitSheetBody);
    else if (key === 'notes') renderNotesCard(kitSheetBody);
  }

  function renderStoveCard(body) {
    const curMeal = getActiveMeal();
    const guard = canYanyuCookNow();
    const slot = getUpcomingOrCurrentSlot();

    let mealHtml = '';
    if (curMeal) {
      const usedHtml = curMeal.usedItems?.length
        ? `<div class="kit-muted" style="margin-top:6px;">消耗冰箱食材：${esc(curMeal.usedItems.join('、'))}</div>`
        : '';
      mealHtml = `
        <div class="kit-card-box">
          <div>
            <span class="kit-tag">${esc(curMeal.slotLabel)}</span>
            <span class="kit-tag ${curMeal.mode === 'takeout' ? '' : 'ok'}">${esc(curMeal.modeLabel)}</span>
            <span class="kit-muted" style="font-size:11px;">${formatHM(curMeal.at)}</span>
          </div>
          <div class="kit-dish-name">${esc(curMeal.name)}</div>
          <div class="kit-muted">${esc(curMeal.desc || '')}</div>
          ${usedHtml}
          <div class="kit-row">
            <button class="kit-btn primary" type="button" id="kitBtnEat">
              ${curMeal.eaten ? '已吃過這餐 ✓' : '吃一口 / 吃了這餐'}
            </button>
            ${guard.ok ? '<button class="kit-btn" type="button" id="kitBtnCookAgain">換一道自煮</button>' : ''}
            ${guard.ok ? '<button class="kit-btn" type="button" id="kitBtnBuyOut">改買外食</button>' : ''}
          </div>
        </div>
      `;
    } else {
      mealHtml = `
        <div class="kit-card-box">
          <div class="kit-dish-name" style="margin-top:0;">檯面上目前還沒擺餐點</div>
          <div class="kit-muted">${esc(guard.ok ? `現在還沒開火，要讓晏聿照冰箱食材弄一餐${slot.label}，或去買外食嗎？` : guard.text)}</div>
          ${guard.ok ? `
            <div class="kit-row">
              <button class="kit-btn primary" type="button" id="kitBtnCookAgain">讓晏聿下廚（扣冰箱）</button>
              <button class="kit-btn" type="button" id="kitBtnBuyOut">買外食回來</button>
            </div>
          ` : ''}
        </div>
      `;
    }

    body.innerHTML = `
      ${mealHtml}
      <div class="kit-card-box">
        <div style="font-size:13px; margin-bottom:4px;">自己記錄今天想吃／吃過的東西</div>
        <div class="kit-muted">寫下去之後，轉頭跟晏聿聊天他就會知道妳吃了什麼。</div>
        <div class="kit-input-row">
          <input class="kit-input" id="kitCustomMealInput" type="text" maxlength="30" placeholder="例如：剛叫了鍋貼、自己煮了泡麵..." />
          <button class="kit-btn primary" type="button" id="kitCustomMealBtn">記下來</button>
        </div>
      </div>
    `;

    body.querySelector('#kitBtnEat')?.addEventListener('click', () => {
      eatCurrentMeal({ fromBubble: false });
      renderStoveCard(body);
    });

    body.querySelector('#kitBtnCookAgain')?.addEventListener('click', () => {
      const meal = generateMealForSlot(slot, { preferredMode: 'homemade', avoidName: curMeal?.name || '', by: '晏聿' });
      app.emit('kitchen:meal_changed', { name: meal.name, modeLabel: meal.modeLabel });
      app.showToast(`晏聿準備了「${meal.name}」`);
      renderStoveCard(body);
    });

    body.querySelector('#kitBtnBuyOut')?.addEventListener('click', () => {
      const meal = generateMealForSlot(slot, { preferredMode: 'takeout', avoidName: curMeal?.name || '', by: '晏聿' });
      app.emit('kitchen:meal_changed', { name: meal.name, modeLabel: meal.modeLabel });
      app.showToast(`外帶了「${meal.name}」`);
      renderStoveCard(body);
    });

    body.querySelector('#kitCustomMealBtn')?.addEventListener('click', () => {
      const val = body.querySelector('#kitCustomMealInput')?.value.trim();
      if (!val) return;
      const meal = commitMeal({
        slot,
        mode: 'takeout',
        name: val,
        desc: '霽初自己記下來擺在檯面上的餐點。',
        uses: [],
        by: '霽初'
      });
      meal.modeLabel = '霽初自記';
      saveState();
      app.emit('kitchen:meal_changed', { name: meal.name, modeLabel: meal.modeLabel });
      app.showToast(`已記下「${val}」`);
      renderStoveCard(body);
    });
  }

  function renderIslandCard(body) {
    if (!islandPicks.length) buildIslandRecommendations();
    const guard = canYanyuCookNow();
    const curDrink = getActiveDrink();
    const slot = getUpcomingOrCurrentSlot();

    const picksHtml = islandPicks.map((p, idx) => `
      <div class="kit-card-box" style="margin-bottom:8px;">
        <div><span class="kit-tag">${esc(p.tag)}</span><strong style="font-size:14px; font-weight:500;">${esc(p.name)}</strong></div>
        <div class="kit-muted" style="margin-top:4px;">${esc(p.desc)}</div>
        <div class="kit-row" style="margin-top:8px;">
          <button class="kit-btn sm primary" type="button" data-pick-idx="${idx}">今天就選這個</button>
        </div>
      </div>
    `).join('');

    const drinksHtml = DRINK_POOL.map((d) => `
      <button class="kit-drink-btn ${curDrink?.name === d.name ? 'active' : ''}" type="button" data-drink-name="${esc(d.name)}">
        ${esc(d.name)}
      </button>
    `).join('');

    body.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <span style="font-size:13px; color:#e5a967; letter-spacing:0.06em;">不知道吃什麼？幫妳挑三個</span>
        <button class="kit-btn sm" type="button" id="kitRerollPicks">換一批</button>
      </div>
      ${picksHtml}

      <div class="kit-card-box" style="margin-top:12px;">
        <div style="font-size:13px; color:#e5a967; letter-spacing:0.06em;">泡杯喝的帶回客廳</div>
        <div class="kit-muted" style="margin-top:3px;">
          ${curDrink ? `中島上目前放著：${esc(curDrink.name)}（${formatHM(curDrink.at)}）` : '點一杯就能泡好帶走，聊天時他會知道。'}
        </div>
        <div class="kit-drink-grid">${drinksHtml}</div>
      </div>
    `;

    body.querySelector('#kitRerollPicks')?.addEventListener('click', () => {
      buildIslandRecommendations();
      renderIslandCard(body);
    });

    body.querySelectorAll('[data-pick-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const picked = islandPicks[Number(btn.dataset.pickIdx)];
        if (!picked) return;
        const meal = commitMeal({
          slot,
          mode: picked.mode,
          name: picked.name,
          desc: picked.fullDesc || picked.desc,
          uses: picked.uses || [],
          by: guard.ok ? '晏聿' : '霽初'
        });
        app.emit('kitchen:meal_changed', { name: meal.name, modeLabel: meal.modeLabel });
        app.showToast(`已決定：${meal.name}`);
        openSheet('stove');
      });
    });

    body.querySelectorAll('[data-drink-name]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dName = btn.dataset.drinkName;
        const meta = DRINK_POOL.find((x) => x.name === dName);
        if (!meta) return;
        if (meta.ing) deductIngredients([meta.ing]);
        state.currentDrink = { name: meta.name, note: meta.note, by: '霽初', at: Date.now() };
        saveState();
        app.emit('kitchen:brewed', { name: meta.name });
        app.showToast(`泡好了一杯「${meta.name}」`);
        renderIslandCard(body);
      });
    });
  }

  function renderFridgeCard(body) {
    const { empty, low } = getLowAndEmptyItems();
    const restockNeed = isRestockNeeded();

    const statusBanner = restockNeed
      ? `<span class="kit-tag low">快見底</span> 已有 ${empty.length} 樣用完、${low.length} 樣偏少，晏聿下次出門會順路去超市補貨。`
      : `<span class="kit-tag ok">庫存充足</span> 冰箱裡的食材還夠用${empty.length || low.length ? `（${empty.length + low.length} 樣偏少）` : ''}。`;

    const lastRestockHtml = state.lastRestock
      ? `<div class="kit-muted" style="margin-top:5px;">上次補貨：${formatHM(state.lastRestock.at)}（${esc(state.lastRestock.where)}）${state.lastRestock.surprise ? ` · 帶回了${esc(state.lastRestock.surprise)}` : ''}</div>`
      : '';

    const tabs = [['all', '全部'], ...Object.entries(CAT_META).map(([k, v]) => [k, v.label])];
    const tabsHtml = tabs.map(([k, label]) => `
      <button class="kit-tab ${fridgeFilterCat === k ? 'active' : ''}" type="button" data-cat="${k}">${label}</button>
    `).join('');

    const items = state.fridge
      .filter((it) => it && (fridgeFilterCat === 'all' || it.cat === fridgeFilterCat))
      .sort((a, b) => (Number(a.qty) || 0) - (Number(b.qty) || 0));

    const listHtml = items.map((it) => {
      const q = Number(it.qty) || 0;
      const th = Number.isFinite(Number(it.lowAt)) ? Number(it.lowAt) : 1;
      const badge = q <= 0
        ? '<span class="kit-tag empty">已用完</span>'
        : (q <= th ? '<span class="kit-tag low">快沒了</span>' : '');
      return `
        <div class="kit-ing-row">
          <div style="min-width:0;">
            <span style="font-size:13.5px;">${esc(it.name)}</span>
            <span style="margin-left:6px;">${badge}</span>
          </div>
          <div class="kit-qty-ctrl">
            <button class="kit-qty-btn" type="button" data-dec="${esc(it.id)}">−</button>
            <span style="font-size:12.5px; min-width:36px; text-align:center;">${q} ${esc(it.unit || '份')}</span>
            <button class="kit-qty-btn" type="button" data-inc="${esc(it.id)}">＋</button>
          </div>
        </div>
      `;
    }).join('');

    body.innerHTML = `
      <div class="kit-card-box">
        <div style="font-size:12.5px; line-height:1.6;">${statusBanner}</div>
        ${lastRestockHtml}
        <div class="kit-row" style="margin-top:9px;">
          <button class="kit-btn sm primary" type="button" id="kitManualRestock">一鍵把缺貨補滿</button>
        </div>
      </div>

      <div class="kit-tabs">${tabsHtml}</div>
      <div class="kit-ing-list">${listHtml || '<div class="kit-muted">這個分類暫時空空的。</div>'}</div>

      <div class="kit-card-box" style="margin-top:12px;">
        <div style="font-size:12.5px; color:#c6b5a2;">往冰箱塞新東西</div>
        <div class="kit-input-row">
          <input class="kit-input" id="kitAddIngName" type="text" maxlength="16" placeholder="品名（例如：舒芙蕾、抹茶粉）" />
          <select class="kit-input" id="kitAddIngCat" style="flex:0 0 94px;">
            <option value="snack">點心水果</option>
            <option value="fresh">冷藏食材</option>
            <option value="frozen">冷凍宵夜</option>
            <option value="drink">飲品茶罐</option>
          </select>
          <button class="kit-btn primary" type="button" id="kitAddIngBtn">放進去</button>
        </div>
      </div>
    `;

    body.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        fridgeFilterCat = btn.dataset.cat;
        renderFridgeCard(body);
      });
    });

    body.querySelectorAll('[data-inc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const it = state.fridge.find((x) => x.id === btn.dataset.inc);
        if (!it) return;
        it.qty = Math.min(20, (Number(it.qty) || 0) + 1);
        saveState();
        renderFridgeCard(body);
      });
    });

    body.querySelectorAll('[data-dec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const it = state.fridge.find((x) => x.id === btn.dataset.dec);
        if (!it) return;
        it.qty = Math.max(0, (Number(it.qty) || 0) - 1);
        saveState();
        renderFridgeCard(body);
      });
    });

    body.querySelector('#kitManualRestock')?.addEventListener('click', () => {
      const res = restockFromOuting({ where: '手動補貨', isGrocery: true, force: true });
      app.showToast(res.restocked ? '已把冰箱缺貨都補齊了' : '冰箱原本就很滿了');
      renderFridgeCard(body);
    });

    body.querySelector('#kitAddIngBtn')?.addEventListener('click', () => {
      const name = body.querySelector('#kitAddIngName')?.value.trim();
      const cat = body.querySelector('#kitAddIngCat')?.value || 'snack';
      if (!name) return;
      const exist = findFridgeItem(name);
      if (exist) {
        exist.qty = Math.min(20, (Number(exist.qty) || 0) + 2);
      } else {
        state.fridge.push({
          id: `ing_u_${Date.now().toString(36)}`,
          name,
          cat,
          qty: 2,
          maxQty: 3,
          unit: '份',
          lowAt: 1
        });
      }
      saveState();
      app.showToast(`已把「${name}」放進冰箱`);
      renderFridgeCard(body);
    });
  }

  function renderNotesCard(body) {
    const sections = [
      { key: 'favorites',    title: '超愛吃',                   placeholder: '例如：明太子、焦糖布丁',     cls: '' },
      { key: 'cravings',     title: '最近嘴饞（超市會優先帶）', placeholder: '例如：草莓大福、鹹蛋黃餅乾', cls: '' },
      { key: 'dislikes',     title: '絕對不吃（地雷）',         placeholder: '例如：香菜、青椒',           cls: 'dislike' },
      { key: 'periodDrinks', title: '生理期想喝的',             placeholder: '例如：熱可可、黑糖薑茶',     cls: '' }
    ];

    body.innerHTML = sections.map((sec) => {
      const list = Array.isArray(state.taste[sec.key]) ? state.taste[sec.key] : [];
      const chips = list.length
        ? list.map((item) => `
            <span class="kit-chip ${sec.cls}">
              ${esc(item)}
              <button type="button" data-del-key="${sec.key}" data-del-val="${esc(item)}" aria-label="移除">×</button>
            </span>
          `).join('')
        : '<span class="kit-muted" style="font-size:12px;">還沒寫東西</span>';

      return `
        <div class="kit-card-box">
          <div style="font-size:13px; color:#e5a967; letter-spacing:0.05em;">${sec.title}</div>
          <div class="kit-chip-wrap">${chips}</div>
          <div class="kit-input-row">
            <input class="kit-input" data-in-key="${sec.key}" type="text" maxlength="16" placeholder="${sec.placeholder}" />
            <button class="kit-btn sm primary" type="button" data-add-key="${sec.key}">記上</button>
          </div>
        </div>
      `;
    }).join('');

    body.querySelectorAll('[data-del-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.delKey;
        const v = btn.dataset.delVal;
        state.taste[k] = (state.taste[k] || []).filter((x) => x !== v);
        saveState();
        renderNotesCard(body);
      });
    });

    const addEntry = (k) => {
      const input = body.querySelector(`[data-in-key="${k}"]`);
      const val = input?.value.trim();
      if (!val) return;
      const list = Array.isArray(state.taste[k]) ? state.taste[k] : [];
      if (!list.includes(val)) {
        list.push(val);
        state.taste[k] = list;
        saveState();
        const labelMap = { favorites: '超愛吃', cravings: '最近嘴饞', dislikes: '不吃的地雷', periodDrinks: '生理期想喝' };
        app.emit('kitchen:taste_updated', { key: k, value: val, summary: `${labelMap[k]}新增了「${val}」` });
      }
      renderNotesCard(body);
    };

    body.querySelectorAll('[data-add-key]').forEach((btn) => {
      btn.addEventListener('click', () => addEntry(btn.dataset.addKey));
    });
    body.querySelectorAll('[data-in-key]').forEach((inp) => {
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          addEntry(inp.dataset.inKey);
        }
      });
    });
  }

  /* =========================
     9. 照片儲存、舞台比例鎖定與滑動（比照 bedroom.js）
     ========================= */
  function syncKitchenStageSize(centerView = false) {
    const ratio = (kitBgImg.naturalWidth && kitBgImg.naturalHeight)
      ? kitBgImg.naturalWidth / kitBgImg.naturalHeight
      : 9 / 16;
    const vh = window.innerHeight;
    kitStage.style.height = `${vh}px`;
    kitStage.style.width = `${Math.round(vh * ratio)}px`;

    if (centerView && kitViewport.scrollWidth > kitViewport.clientWidth) {
      kitViewport.scrollLeft = (kitViewport.scrollWidth - kitViewport.clientWidth) / 2;
    }
  }

  async function loadSavedKitchenBg() {
    try {
      const blob = await app.db?.get('kv', BG_DB_KEY);
      if (blob instanceof Blob) {
        if (currentBgObjectUrl) URL.revokeObjectURL(currentBgObjectUrl);
        currentBgObjectUrl = URL.createObjectURL(blob);
        kitBgImg.src = currentBgObjectUrl;
        return;
      }
    } catch (err) {
      console.warn('讀取廚房背景失敗：', err);
    }
    if (kitBgImg.complete && kitBgImg.naturalWidth > 0) {
      kitEmptyBg.classList.add('hidden');
      syncKitchenStageSize(true);
    }
  }

  kitBgImg.addEventListener('load', () => {
    kitEmptyBg.classList.add('hidden');
    syncKitchenStageSize(true);
  });

  kitBgImg.addEventListener('error', () => {
    kitEmptyBg.classList.remove('hidden');
    syncKitchenStageSize(true);
  });

  window.addEventListener('resize', () => {
    if (isOpenFlag) syncKitchenStageSize(false);
  });

  document.getElementById('kitBgFileInput')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await app.db?.set('kv', file, BG_DB_KEY);
      if (currentBgObjectUrl) URL.revokeObjectURL(currentBgObjectUrl);
      currentBgObjectUrl = URL.createObjectURL(file);
      kitBgImg.src = currentBgObjectUrl;
      app.showToast('廚房照片已更新並儲存');
    } catch {
      app.showToast('廚房照片儲存失敗，請再試一次');
    } finally {
      e.target.value = '';
    }
  });

  document.getElementById('kitResetBgBtn')?.addEventListener('click', async () => {
    await app.db?.delete('kv', BG_DB_KEY);
    if (currentBgObjectUrl) {
      URL.revokeObjectURL(currentBgObjectUrl);
      currentBgObjectUrl = null;
    }
    kitBgImg.src = DEFAULT_BG_URL;
    app.showToast('已切回預設 kitchen.jpg');
  });

  // 桌機滑鼠左右拖曳
  let kitPointerDown = false;
  let kitStartX = 0;
  let kitStartScroll = 0;
  let kitDragDist = 0;

  kitViewport.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    kitPointerDown = true;
    kitDragDist = 0;
    kitStartX = e.pageX;
    kitStartScroll = kitViewport.scrollLeft;
    kitViewport.classList.add('dragging');
  });

  window.addEventListener('mousemove', (e) => {
    if (!kitPointerDown) return;
    const dx = e.pageX - kitStartX;
    kitDragDist = Math.abs(dx);
    kitViewport.scrollLeft = kitStartScroll - dx;
  });

  window.addEventListener('mouseup', () => {
    kitPointerDown = false;
    kitViewport.classList.remove('dragging');
  });

  kitViewport.addEventListener('click', (e) => {
    if (kitDragDist > 8) {
      e.preventDefault();
      e.stopPropagation();
      kitDragDist = 0;
    }
  }, true);

  /* =========================
     10. 進出廚房控制與事件連動（比照 bedroom.js）
     ========================= */
  function openKitchenScene() {
    if (window.CabinBedroom?.isOpen?.()) {
      window.CabinBedroom.close();
    }
    isOpenFlag = true;
    pruneStaleMeal({ persist: true });
    kitchenOverlay.classList.add('open');
    syncKitchenStageSize(true);
    refreshBadges();
    app.emit('kitchen:enter', { inKitchen: true });
  }

  function closeKitchenScene() {
    isOpenFlag = false;
    kitchenOverlay.classList.remove('open');
    closeSheet();
    app.emit('kitchen:leave', { inKitchen: false });
  }

  document.getElementById('kitExitBtn')?.addEventListener('click', closeKitchenScene);
  document.getElementById('kitSheetClose')?.addEventListener('click', closeSheet);
  kitSheetMask.addEventListener('click', (e) => {
    if (e.target === kitSheetMask) closeSheet();
  });

  kitMealBubble?.addEventListener('click', (e) => {
    e.stopPropagation();
    eatCurrentMeal({ fromBubble: true });
  });

  kitchenOverlay.querySelectorAll('[data-kit-card]').forEach((btn) => {
    btn.addEventListener('click', () => openSheet(btn.dataset.kitCard));
  });

  app.registerModule('kitchen', {
    title: '廚房',
    open(_mount, { close }) {
      close();
      openKitchenScene();
    }
  });

  app.on('bedroom:enter', () => {
    if (isOpenFlag) closeKitchenScene();
  });

  app.on('presence:change', (presence) => {
    const jMode = presence?.jichu?.mode;
    if (jMode && jMode !== 'home' && isOpenFlag) {
      closeKitchenScene();
    }
  });

  setInterval(() => {
    if (isOpenFlag) {
      pruneStaleMeal({ persist: true });
      refreshBadges();
    }
  }, 60000);

  window.CabinKitchen = {
    open: openKitchenScene,
    close: closeKitchenScene,
    isOpen: () => isOpenFlag,
    openSheet,
    eatCurrentMeal,
    getState: () => JSON.parse(JSON.stringify(state)),
    syncMeal,
    isRestockNeeded,
    isUrgentRestockNeeded,
    getLowItemsSummary,
    restockFromOuting,
    getDailyPlanHint,
    getSnapshotLines
  };

  /* 初始化 */
  pruneStaleMeal({ persist: true });
  loadSavedKitchenBg();
  refreshBadges();
})();
