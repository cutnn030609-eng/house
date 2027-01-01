(() => {
  const app = window.CabinApp;
  if (!app) {
    console.warn('phone_map.js 需要先載入 index.html 的 CabinApp');
    return;
  }

  /* =========================
     1. 全屋空間單一資料來源（格局、座標、熱區、Prompt 全統一在這裡）
     ========================= */
  const MAP_ASSETS = {
    bgKey: 'phone_map_bg_image',
    jichuAvatarKey: 'phone_map_avatar_jichu',
    yanyuAvatarKey: 'phone_map_avatar_yanyu',
    defaultBgUrl: './house_map.jpg',
    settingsKey: 'cabin_phone_map_settings'
  };

  // 座標對應「左私右公」新版直式剖面圖：
  // 2F＝閣樓影音室、1F左後＝浴室、1F左前＝房間、1F右後＝廚房、1F右前＝客廳、右前方前廊＝花園涼亭與玄關、右下拱門外＝外出
  const HOUSE_SPACES = {
    living: {
      id: 'living',
      name: '客廳',
      shortName: '客廳',
      floor: '1F 右前',
      locationText: '小木屋 · 客廳',
      moduleName: null,
      furniture: ['沙發', '茶几', '黑色鑄鐵火爐', '大書櫃', '書桌', '落地窗與白紗簾', '暖黃落地燈'],
      desc: '一樓右側主要活動空間，靠左隔間牆是大書櫃與通往房間的木門，靠右牆是黑色鑄鐵火爐與沙發，前方落地窗與大門連著玄關前廊與花園涼亭。',
      connections: ['房間（往左進門）', '廚房（客廳後方）', '花園涼亭與玄關（推開前方落地窗或大門）', '沙發閱讀區'],
      pin: { x: 69, y: 57 },
      hotspot: { left: 44, top: 50, width: 50, height: 16, label: '客廳' }
    },
    reading: {
      id: 'reading',
      name: '沙發閱讀區',
      shortName: '閱讀區',
      floor: '1F 右前（客廳沙發區）',
      locationText: '小木屋 · 閱讀區',
      moduleName: 'reading',
      furniture: ['沙發', '茶几', '黑色鑄鐵火爐', '暖黃落地燈', '地毯'],
      desc: '位於客廳右側鑄鐵火爐與沙發這一帶，適合靠在一起安靜看書、取暖休息。',
      connections: ['客廳', '廚房', '花園涼亭', '房間'],
      pin: { x: 74, y: 56 },
      hotspot: null
    },
    desk: {
      id: 'desk',
      name: '書桌',
      shortName: '書桌',
      floor: '1F 右前（客廳靠窗與書櫃旁）',
      locationText: '小木屋 · 書桌',
      moduleName: 'desk',
      furniture: ['木書桌', '檯燈', '筆架', '便條紙', '筆記本'],
      desc: '位於客廳落地窗與大書櫃之間，處理書稿、寫紙條與放生活小物的地方。',
      connections: ['客廳', '花園涼亭', '房間'],
      pin: { x: 58, y: 63 },
      hotspot: null
    },
    kitchen: {
   id: 'kitchen',
   name: '廚房',
   shortName: '廚房',
   floor: '1F 右後（半開放式）',
   locationText: '小木屋 · 廚房',
   moduleName: 'kitchen',
   furniture: ['原木L型流理台與白瓷水槽', '中島吧台與高腳木凳', '奶油白復古 SMEG 冰箱與門上便條', '爐灶與銅壺湯鍋', '壁掛層板與玻璃密封罐'],
   desc: '緊鄰客廳後方的半開放式原木小廚房，靠右是奶油白復古 SMEG 冰箱（門上貼著口味便條），中間是爐灶、吊鍋與中島吧台，用來做飯、放外帶餐食、泡茶與囤食材。',
   connections: ['客廳'],
   pin: { x: 61, y: 47 },
   hotspot: { left: 48, top: 40, width: 30, height: 10, label: '廚房' }
 },
    bedroom: {
      id: 'bedroom',
      name: '房間',
      shortName: '房間',
      floor: '1F 左前',
      locationText: '小木屋 · 房間',
      moduleName: 'bedroom',
      furniture: ['低矮原木雙人床', '毛茸茸黃色鴨鴨玩偶', '暖黃床頭燈', '發光水母缸', '床頭木層板與綠植'],
      desc: '從客廳往左推門進來的私密臥室，深灰炭色牆面沉靜安穩，床邊放著發光水母缸與大隻黃鴨鴨，後方接著木質浴室，往內有木樓梯直通二樓閣樓影音室。',
      connections: ['客廳（往右回客廳）', '浴室（往後方走）', '二樓閣樓影音室（走木樓梯往上）'],
      pin: { x: 24, y: 66 },
      hotspot: { left: 5, top: 52, width: 36, height: 20, label: '房間' }
    },
    bathroom: {
      id: 'bathroom',
      name: '浴室',
      shortName: '浴室',
      floor: '1F 左後（房間後方）',
      locationText: '小木屋 · 浴室',
      moduleName: null,
      furniture: ['深泡澡木浴缸', '木頭洗手台與鏡子', '小森林窗', '毛巾架'],
      desc: '緊貼臥室後方的溫潤木質小浴室，靠窗放著深浴缸，適合洗熱水澡、泡澡放鬆。',
      connections: ['房間'],
      pin: { x: 22, y: 47 },
      hotspot: null
    },
    attic: {
      id: 'attic',
      name: '閣樓影音室',
      shortName: '閣樓',
      floor: '2F 樓上（一樓後方正上方）',
      locationText: '小木屋 · 影音室',
      moduleName: 'attic',
      furniture: ['投影機與大布幕', 'L型大懶人沙發與針織毯', '矮木桌', '天窗', '暖黃串燈', '矮木書櫃'],
      desc: '小木屋唯一的二樓空間（「樓上」固定指這裡），從一樓左側走木樓梯上來，專門用來窩在 L 型大懶人沙發上看電影、追劇、看動漫與打遊戲。',
      connections: ['房間與浴室（下木樓梯）'],
      pin: { x: 49, y: 31 },
      hotspot: { left: 22, top: 15, width: 55, height: 24, label: '閣樓影音室' }
    },
    garden: {
      id: 'garden',
      name: '花園涼亭',
      shortName: '花園',
      floor: '1F 戶外前廊（客廳正前方）',
      locationText: '小木屋 · 花園',
      moduleName: 'garden',
      furniture: ['木造前廊與玄關鞋凳', '木頭涼亭', '編織吊椅', '小木桌', '暖色提燈', '左側小池塘與石板花徑'],
      desc: '客廳正前方延伸出去的一體式木頭前廊，右半是玄關大門，左半連著落地窗外的木涼亭與編織吊椅，階梯下去是石板花徑、小池塘與木柵欄拱門。',
      connections: ['客廳（推開落地窗或玄關大門）', '木柵欄拱門（外出小徑）'],
      pin: { x: 50, y: 78 },
      hotspot: { left: 34, top: 67, width: 52, height: 18, label: '花園涼亭' }
    },
    outside: {
      id: 'outside',
      name: '外出中',
      shortName: '外出',
      floor: '大門外',
      locationText: '外出中',
      moduleName: 'outside',
      furniture: [],
      desc: '離開小木屋木柵欄拱門、外出走走或約會中。',
      connections: ['花園涼亭'],
      pin: { x: 80, y: 92 },
      hotspot: null
    }
  };

  // 供 yanyu.js 共用的地點名稱對照表
  const PLACE_MAP = {
    客廳: '小木屋 · 客廳',
    玄關: '小木屋 · 客廳',
    書桌: '小木屋 · 書桌',
    閱讀區: '小木屋 · 閱讀區',
    沙發閱讀區: '小木屋 · 閱讀區',
    廚房: '小木屋 · 廚房',
    花園: '小木屋 · 花園',
    涼亭: '小木屋 · 花園',
    前廊: '小木屋 · 花園',
    花園涼亭: '小木屋 · 花園',
    房間: '小木屋 · 房間',
    臥室: '小木屋 · 房間',
    浴室: '小木屋 · 浴室',
    影音室: '小木屋 · 影音室',
    視聽室: '小木屋 · 影音室',
    閣樓: '小木屋 · 影音室',
    閣樓影音室: '小木屋 · 影音室',
    二樓閣樓: '小木屋 · 影音室',
    樓上: '小木屋 · 影音室'
  };

  // 供 yanyu.js 共用的陪伴活動空間設定
  const COMPANION_SPACES = {
    reading: { id: 'reading', location: '小木屋 · 閱讀區', label: '閱讀區', defaultActivity: '看書' },
    garden_reading: { id: 'garden', location: '小木屋 · 花園', label: '花園', defaultActivity: '一起讀書' },
    garden_nap: { id: 'garden', location: '小木屋 · 花園', label: '花園', defaultActivity: '在吊椅小睡' },
    attic: { id: 'attic', location: '小木屋 · 影音室', label: '閣樓影音室', defaultActivity: '看影片' }
  };

  function resolveSpaceId(input) {
    const raw = String(input || '').trim();
    if (!raw) return 'living';
    if (HOUSE_SPACES[raw]) return raw;
    if (/閣樓|影音|視聽|樓上|二樓|attic/i.test(raw)) return 'attic';
    if (/花園|涼亭|吊椅|庭院|前廊|池塘|garden/i.test(raw)) return 'garden';
    if (/浴室|洗澡|泡澡|bath/i.test(raw)) return 'bathroom';
    if (/房間|臥室|睡覺|床|bedroom/i.test(raw)) return 'bedroom';
    if (/閱讀區|reading/i.test(raw)) return 'reading';
    if (/書桌|desk/i.test(raw)) return 'desk';
    if (/廚房|kitchen/i.test(raw)) return 'kitchen';
    if (/客廳|玄關|living/i.test(raw)) return 'living';
    if (/出門|外出|約會|outside|date/i.test(raw)) return 'outside';
    return 'living';
  }

  function getSpace(spaceOrKeyword) {
    return HOUSE_SPACES[resolveSpaceId(spaceOrKeyword)] || HOUSE_SPACES.living;
  }

  function getLocationText(spaceOrKeyword) {
    const raw = String(spaceOrKeyword || '').trim();
    if (PLACE_MAP[raw]) return PLACE_MAP[raw];
    return getSpace(raw).locationText;
  }

  function getSpaceLabel(spaceOrKeyword) {
    return getSpace(spaceOrKeyword).shortName;
  }

  function getPresenceSafe() {
    return app.getPresence
      ? app.getPresence()
      : {
          jichu: { mode: 'home', location: '小木屋 · 客廳' },
          yanyu: { mode: 'home', location: '小木屋 · 客廳', activity: '' }
        };
  }

  /* =========================
     2. 即時位置偵測（含活動狀態與外出狀態）
     ========================= */
  function getCurrentJichuPosition() {
    const p = getPresenceSafe();
    const jMode = p.jichu?.mode || 'home';
    const jLoc = String(p.jichu?.location || '小木屋 · 客廳');
    const activeMod = app.getActiveModule ? app.getActiveModule() : null;

    if (window.CabinDate?.isOnDate?.() || jMode === 'together') {
      const dest = window.CabinDate?.getDestination?.() || jLoc.replace(/^和晏聿一起出門|^和晏聿出門中/, '').trim() || '約會中';
      return { spaceId: 'outside', mode: 'together', label: dest || '一起外出', activity: '一起出門約會中' };
    }
    if (window.CabinOutside?.isOutside?.() || jMode === 'away') {
      const dest = window.CabinOutside?.getDestination?.() || jLoc.replace(/^獨自出門中/, '').trim() || '外出中';
      return { spaceId: 'outside', mode: 'away', label: dest || '外出中', activity: '獨自外出中' };
    }

    // 優先序：閣樓（可能在房間上層）> 花園 > 閱讀區 > 房間 > 書桌 > 浴室 > 客廳
    if (window.CabinAttic?.isOpen?.() || window.CabinAttic?.isActive?.() || activeMod === 'attic' || /閣樓|影音/.test(jLoc)) {
      const st = window.CabinAttic?.getState?.();
      const act = st?.modeLabel ? `${st.modeLabel}${st.title ? `《${st.title}》` : ''}` : '';
      return { spaceId: 'attic', mode: jMode, label: '閣樓', activity: act };
    }
    if (window.CabinGarden?.isOpen?.() || window.CabinGarden?.isNapping?.() || window.CabinGarden?.isReading?.() || activeMod === 'garden' || /花園/.test(jLoc)) {
      const act = window.CabinGarden?.isNapping?.()
        ? '吊椅小睡'
        : (window.CabinGarden?.isReading?.() ? (window.CabinGarden?.getState?.()?.reading?.activity || '一起讀書') : '');
      return { spaceId: 'garden', mode: window.CabinGarden?.isNapping?.() ? 'sleeping' : jMode, label: '花園', activity: act };
    }
    if (window.CabinReading?.isActive?.() || activeMod === 'reading' || /閱讀/.test(jLoc)) {
      const act = window.CabinReading?.getActivity?.() || '一起看書';
      return { spaceId: 'reading', mode: jMode, label: '閱讀區', activity: act };
    }
    if (window.CabinBedroom?.isOpen?.() || activeMod === 'bedroom' || /房間/.test(jLoc) || jMode === 'sleeping') {
      return { spaceId: 'bedroom', mode: jMode, label: '房間', activity: jMode === 'sleeping' ? '睡覺中' : '' };
    }

    if (window.CabinKitchen?.isOpen?.() || activeMod === 'kitchen' || /廚房/.test(jLoc)) {
   return { spaceId: 'kitchen', mode: jMode, label: '廚房', activity: '' };
 }
    if (activeMod === 'desk' || /書桌/.test(jLoc)) {
      return { spaceId: 'desk', mode: jMode, label: '書桌', activity: '' };
    }
    if (/浴室/.test(jLoc)) {
      return { spaceId: 'bathroom', mode: jMode, label: '浴室', activity: '' };
    }
    return { spaceId: 'living', mode: jMode, label: '客廳', activity: '' };
  }

  function getCurrentYanyuPosition() {
    const p = getPresenceSafe();
    const yMode = p.yanyu?.mode || 'home';
    const yLoc = String(p.yanyu?.location || '小木屋 · 客廳');
    const yAct = String(p.yanyu?.activity || '');

    if (window.CabinDate?.isOnDate?.() || yMode === 'together') {
      const dest = window.CabinDate?.getDestination?.() || yLoc.replace(/^和霽初一起出門/, '').trim() || '約會中';
      return { spaceId: 'outside', mode: 'together', label: dest || '一起外出', activity: yAct };
    }
    if (yMode === 'away') {
      return { spaceId: 'outside', mode: 'away', label: yLoc || '外出中', activity: yAct };
    }
    if (yMode === 'sleeping') {
      return { spaceId: 'bedroom', mode: 'sleeping', label: '房間', activity: yAct || '睡覺中' };
    }

    const spaceId = resolveSpaceId(yLoc);
    return {
      spaceId: spaceId === 'outside' ? 'living' : spaceId,
      mode: yMode,
      label: getSpaceLabel(spaceId),
      activity: yAct
    };
  }

  /* =========================
     3. 給晏聿大腦讀取的格局 Prompt 與關鍵字移動判斷
     ========================= */
  function buildHouseLayoutPrompt(currentSpaceKey = '') {
    const jPos = getCurrentJichuPosition();
    const yPos = getCurrentYanyuPosition();
    const activeSpace = currentSpaceKey ? getSpace(currentSpaceKey) : getSpace(jPos.spaceId);

    const floorList = ['living', 'kitchen', 'bedroom', 'bathroom', 'attic', 'garden']
      .map((id) => {
        const s = HOUSE_SPACES[id];
        const furn = s.furniture.length ? `（家具：${s.furniture.join('、')}）` : '';
        return `- ${s.floor}「${s.name}」${furn}：${s.desc}`;
      })
      .join('\n');

    return [
      '【林間小木屋格局（以手機地圖為準，務必遵守）】',
      floorList,
      '',
      '【空間互動鐵則】',
      '1. 「樓上」固定指二樓的「閣樓影音室」（從一樓左側走木樓梯上去），絕對不要反問哪一層是樓上。',
      '2. 動線為「左私右公」：右前是客廳、右後是半開放式廚房、客廳正前方落地窗與大門連著玄關前廊與花園涼亭；客廳往左推門進房間、房間後方是木質浴室；從左側走木樓梯上樓即為閣樓影音室。',
      `3. 你們此刻位置：霽初在「${getSpace(jPos.spaceId).name}」，你在「${yPos.spaceId === 'outside' ? yPos.label : getSpace(yPos.spaceId).name}」。`,
      activeSpace && activeSpace.id !== 'outside' && activeSpace.furniture.length
        ? `4. 目前對話空間「${activeSpace.name}」裡有的家具為：${activeSpace.furniture.join('、')}。不要憑空互動其他房間才有的家具（例如人在客廳不要挪椅子到床邊、人在房間不要把筆放回客廳書桌筆架）。`
        : '4. 互動時只使用目前所在空間裡實際有的家具，不要把不同房間的家具混在一起。'
    ].join('\n');
  }

  // 判斷目前是否處於互動介面（閣樓打遊戲／看片、看書、花園讀書／小睡）或房間睡覺介面
  function isInLockedActivity() {
    const p = getPresenceSafe();
    const jMode = p.jichu?.mode || 'home';
    return Boolean(
      jMode === 'sleeping' ||
      window.CabinBedroom?.isSleeping?.() ||
      window.CabinAttic?.isActive?.() ||
      window.CabinReading?.isActive?.() ||
      window.CabinGarden?.isReading?.() ||
      window.CabinGarden?.isNapping?.()
    );
  }

  // 偵測使用者對話中的「帶我一起去某個空間」關鍵字
  function detectMoveIntent(userText, currentSpaceId = '') {
    if (isInLockedActivity()) return null;

    const t = String(userText || '').trim();
    if (!t) return null;

    // 排除否定、延後（做完再過去）、假設、過去式，或只是叫對方自己先去
    if (/(?:別|不要|不想|先不|還不想|還沒(?:有)?要|不是要|才不要|不用|不必)(?:去|上|回|進|玩|看|睡|躺|讀)/.test(t)) {
      return null;
    }
    if (
      /(?:晚點|晚一點|晚些|等一下|等一會|等會|待會|等等|過一下|過一會|稍後|之後|明天|下次|改天)(?:兒)?(?:再|才)?(?:去|上|回|進|玩|看|睡|躺|讀)/.test(t) ||
      /(?:完|結束|好|一下|一會兒|一會|點點)(?:了|後|之後)?(?:再|才)(?:去|上|回|進|玩|看|睡|躺|讀)/.test(t) ||
      /(?:再|才)(?:去|上|回|進)(?:房間|臥室|睡覺|睡|躺|客廳|廚房|花園|涼亭|閣樓|樓上|二樓|影音室|閱讀區)/.test(t)
    ) {
      return null;
    }
    if (/(?:你先|你自己|你要不要先)(?:去|回|進|上)(?:睡|躺|房間|臥室|客廳|廚房|花園|閣樓)/.test(t) && !/(?:陪我|一起|我們|帶我)/.test(t)) {
      return null;
    }
    if (/(?:剛才|剛剛|之前|以前|昨天|昨晚|上次|平常)(?:是不是)?(?:在|去|回|進|上)/.test(t) && !/(?:現在|走吧|這就|陪我|一起)/.test(t)) {
      return null;
    }

    const cur = resolveSpaceId(currentSpaceId || getCurrentJichuPosition().spaceId);

    // 1) 閣樓影音室（打遊戲／看電影／追劇／上樓）
    if (
      /(?:陪我|一起|我們|帶我|去|上|到).{0,6}(?:閣樓|樓上|二樓|影音室|視聽室|打遊戲|玩遊戲|看電影|追劇|看劇|看動漫|看影片|看片)/.test(t) ||
      /(?:陪我玩|一起玩遊戲|上閣樓|去樓上)/.test(t)
    ) {
      return {
        spaceId: 'attic',
        moveTag: '影音室',
        activity: /遊戲|玩/.test(t) ? '在閣樓影音室陪霽初打遊戲。' : '在閣樓影音室陪霽初看影片。',
        timeline: /遊戲|玩/.test(t) ? '陪霽初上閣樓影音室打遊戲' : '陪霽初上閣樓影音室看片'
      };
    }

    // 2) 花園涼亭
    if (/(?:陪我|一起|我們|帶我|去|到|走去|出來).{0,5}(?:花園|涼亭|吊椅|吹吹風|吹風|透透氣)/.test(t)) {
      return {
        spaceId: 'garden',
        moveTag: '花園',
        activity: '陪霽初走到花園涼亭吹風休息。',
        timeline: '陪霽初一起去花園涼亭'
      };
    }

    // 3) 閱讀區／讀書（如果人原本就在花園，就留在花園一起讀書）
    if (/(?:陪我|一起|我們|帶我|去|到).{0,5}(?:閱讀區|讀書|看書)/.test(t)) {
      if (cur === 'garden') {
        return {
          spaceId: 'garden',
          moveTag: '花園',
          activity: '在花園吊椅陪霽初一起看書。',
          timeline: '在花園陪霽初一起看書'
        };
      }
      return {
        spaceId: 'reading',
        moveTag: '閱讀區',
        activity: '在客廳沙發閱讀區陪霽初一起讀書。',
        timeline: '陪霽初到閱讀區一起讀書'
      };
    }

    // 4) 房間／睡覺
    if (
      /(?:陪我|一起|我們|帶我|去|回|進).{0,5}(?:房間|臥室|睡覺|躺著|躺一下)/.test(t) ||
      /(?:在|去|回|進)房間.{0,6}(?:睡|躺|休息)|先去睡|先睡了|我要先睡|我先睡|我去睡了|去睡吧|回房睡/.test(t)
    ) {
      return {
        spaceId: 'bedroom',
        moveTag: '房間',
        isSleepCue: /睡|躺|休息/.test(t),
        activity: /睡/.test(t) ? '陪著霽初在房間裡安頓好，在旁邊看書守著她先睡。' : '陪著霽初回到房間裡。',
        timeline: '陪霽初一起回到房間'
      };
    }

    // 4.5) 廚房
 if (/(?:陪我|一起|我們|帶我|去|到|走去|進).{0,5}(?:廚房|中島|冰箱|煮點|弄點吃的|泡茶|倒水)/.test(t)) {
   return {
     spaceId: 'kitchen',
     moveTag: '廚房',
     activity: '陪霽初走到廚房弄點吃的或喝的。',
     timeline: '陪霽初一起去廚房'
   };
 }

    // 5) 回客廳
    if (/(?:陪我|一起|我們|帶我|回|去|出來|下樓).{0,5}(?:客廳)/.test(t)) {
      return {
        spaceId: 'living',
        moveTag: '客廳',
        activity: '陪著霽初來到客廳。',
        timeline: '陪霽初回到客廳'
      };
    }

    return null;
  }

  /* =========================
     4. 場景跳轉控制（從地圖點擊或對話關鍵字觸發）
     ========================= */
  function navigateToSpace(spaceOrKeyword, { closePhone = true, silent = false } = {}) {
    const target = resolveSpaceId(spaceOrKeyword);

    if (closePhone && window.CabinPhone?.isOpen?.()) {
      window.CabinPhone.close();
    }

    if (target === 'outside') {
      const p = getPresenceSafe();
      const jMode = p.jichu?.mode || 'home';
      if (jMode === 'together' || jMode === 'away') {
        app.openModule('outside', { mode: jMode });
      } else if (!silent) {
        app.showToast('目前人還在小木屋裡喔');
      }
      return true;
    }

    // 先安全關掉其他空間覆蓋層，避免重疊或左上角地點抓錯
    if (target !== 'attic') {
      try { if (window.CabinAttic?.close) window.CabinAttic.close(); } catch {}
    }
    if (target !== 'garden') {
      try { if (window.CabinGarden?.close) window.CabinGarden.close(); } catch {}
    }
    if (target !== 'reading') {
      try { if (window.CabinReading?.close) window.CabinReading.close(); } catch {}
    }
    if (target !== 'bedroom' && target !== 'bathroom') {
      try { if (window.CabinBedroom?.close) window.CabinBedroom.close(); } catch {}
    }
    if (target !== 'kitchen') {
   try { if (window.CabinKitchen?.close) window.CabinKitchen.close(); } catch {}
    }
    if (typeof app.closeModule === 'function') {
      try { app.closeModule(); } catch {}
    }

   // 依目標開啟對應空間
    if (target === 'living') {
      // 回到客廳主畫面（closeModule 已重置 activeModuleName 與客廳位置）
    } else if (target === 'kitchen') {
      if (window.CabinKitchen?.open) window.CabinKitchen.open();
      else app.openModule('kitchen');
    } else if (target === 'desk') {
      app.openModule('desk');
    } else if (target === 'reading') {
      app.openModule('reading');
    } else if (target === 'bedroom' || target === 'bathroom') {
      app.openModule('bedroom');
    } else if (target === 'garden') {
      app.openModule('garden');
    } else if (target === 'attic') {
      app.openModule('attic');
    }

    app.emit('map:navigate', { spaceId: target, locationText: getLocationText(target) });
    if (window.CabinChat?.isOpen?.()) {
      // 觸發聊天頂部標籤即時更新
      app.emit('presence:change', getPresenceSafe());
    }
    return true;
  }

  /* =========================
     5. 地圖 App 專屬樣式注入
     ========================= */
  const oldStyle = document.getElementById('phone-map-styles');
  if (oldStyle) oldStyle.remove();

  const styleEl = document.createElement('style');
  styleEl.id = 'phone-map-styles';
  styleEl.textContent = `
    .pm-wrap {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
      background: #14110f;
      overflow: hidden;
    }

    .pm-canvas-wrap {
      position: relative;
      flex: 1;
      min-height: 0;
      container-type: size;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 8px 10px 6px;
      overflow: hidden;
    }

    .pm-stage {
      --pm-ratio: 0.5625;
      position: relative;
      width: min(100cqw, calc(100cqh * var(--pm-ratio)));
      height: min(100cqh, calc(100cqw / var(--pm-ratio)));
      border-radius: 18px;
      overflow: hidden;
      background: radial-gradient(circle at 50% 45%, #2a211b 0%, #16110e 100%);
      border: 1px solid rgba(250, 226, 196, 0.16);
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
    }

    .pm-bg-img {
      width: 100%;
      height: 100%;
      display: block;
      object-fit: cover;
      pointer-events: none;
      user-select: none;
      -webkit-user-drag: none;
    }

    .pm-empty-bg {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 24px;
      gap: 8px;
      color: rgba(246, 236, 224, 0.72);
      font-size: 13px;
      line-height: 1.65;
      pointer-events: none;
    }
    .pm-empty-bg.hidden { display: none; }

    /* 四個房間可點擊熱區 */
    .pm-hotspot {
      position: absolute;
      z-index: 3;
      border: 1px solid transparent;
      background: transparent;
      border-radius: 14px;
      cursor: pointer;
      padding: 0;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      padding-bottom: 6px;
      transition: background 0.18s ease, border-color 0.18s ease, transform 0.14s ease;
      -webkit-tap-highlight-color: transparent;
    }
    .pm-hotspot:hover,
    .pm-hotspot:active {
      background: rgba(255, 226, 178, 0.16);
      border-color: rgba(255, 224, 172, 0.52);
    }

    .pm-hotspot-tag {
      font-size: 10px;
      letter-spacing: 0.06em;
      color: #fff6ea;
      background: rgba(18, 13, 10, 0.74);
      border: 1px solid rgba(250, 226, 196, 0.28);
      padding: 2px 8px;
      border-radius: 999px;
      box-shadow: 0 3px 8px rgba(0, 0, 0, 0.36);
      pointer-events: none;
      white-space: nowrap;
      transition: opacity 0.2s ease;
    }
    .pm-stage.hide-labels .pm-hotspot-tag {
      opacity: 0;
    }

    /* 外出大門點擊熱區（對準右下木柵欄拱門） */
    .pm-outside-hit {
      position: absolute;
      left: 60%;
      top: 84%;
      width: 36%;
      height: 15%;
      z-index: 3;
      background: transparent;
      border: none;
      cursor: pointer;
      padding: 0;
    }

    /* 水滴型地圖頭像標點 */
    .pm-pin {
      position: absolute;
      z-index: 6;
      transform: translate(-50%, -100%);
      display: flex;
      flex-direction: column;
      align-items: center;
      pointer-events: none;
      transition: left 0.45s cubic-bezier(0.22, 1, 0.36, 1), top 0.45s cubic-bezier(0.22, 1, 0.36, 1), transform 0.35s ease, opacity 0.25s ease;
    }
    .pm-pin.offset-left {
      transform: translate(calc(-50% - 19px), -100%);
    }
    .pm-pin.offset-right {
      transform: translate(calc(-50% + 19px), -100%);
    }

    .pm-pin-head {
      position: relative;
      width: 38px;
      height: 38px;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      padding: 3px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.52);
    }

    .pm-pin.jichu .pm-pin-head {
      background: linear-gradient(145deg, #f3e8ff, #c9b4f2);
      border: 1.5px solid rgba(255, 255, 255, 0.9);
    }
    .pm-pin.yanyu .pm-pin-head {
      background: linear-gradient(145deg, #f5d8b1, #d89d5b);
      border: 1.5px solid rgba(255, 248, 236, 0.92);
    }

    .pm-pin.mode-sleeping .pm-pin-head {
      background: linear-gradient(145deg, #cddaf8, #8aa6e8);
      box-shadow: 0 0 14px rgba(156, 180, 244, 0.65), 0 6px 14px rgba(0, 0, 0, 0.5);
    }
    .pm-pin.mode-together .pm-pin-head {
      background: linear-gradient(145deg, #ffd6e5, #ee8eb0);
      box-shadow: 0 0 14px rgba(244, 151, 182, 0.68), 0 6px 14px rgba(0, 0, 0, 0.5);
    }
    .pm-pin.mode-away {
      opacity: 0.84;
    }
    .pm-pin.mode-away .pm-pin-head {
      filter: saturate(0.55);
      border-color: rgba(255, 255, 255, 0.65);
    }

    .pm-pin-avatar {
      width: 100%;
      height: 100%;
      border-radius: 50%;
      transform: rotate(45deg);
      overflow: hidden;
      background: #221c18;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff6ea;
      font-size: 13px;
      font-weight: 600;
      font-family: "Noto Serif TC", "PingFang TC", sans-serif;
    }
    .pm-pin-avatar img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .pm-pin-sleep-badge {
      position: absolute;
      top: -6px;
      right: -6px;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: #233052;
      border: 1px solid #9cb4f4;
      color: #e4ecff;
      font-size: 9px;
      display: flex;
      align-items: center;
      justify-content: center;
      transform: rotate(45deg);
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.45);
    }

    .pm-pin-shadow {
      width: 14px;
      height: 5px;
      border-radius: 50%;
      background: rgba(0, 0, 0, 0.45);
      margin-top: 2px;
      filter: blur(1px);
    }

    .pm-pin-pill {
      margin-top: 3px;
      padding: 2px 7px;
      border-radius: 999px;
      background: rgba(18, 14, 11, 0.86);
      border: 1px solid rgba(250, 226, 196, 0.28);
      color: #f8efe4;
      font-size: 10px;
      white-space: nowrap;
      max-width: 112px;
      overflow: hidden;
      text-overflow: ellipsis;
      box-shadow: 0 3px 8px rgba(0, 0, 0, 0.45);
    }
    .pm-pin.mode-together .pm-pin-pill {
      border-color: rgba(244, 151, 182, 0.58);
      color: #ffe2ec;
    }

    /* 底部即時雙人狀態列 */
    .pm-footer {
      flex-shrink: 0;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      padding: 8px 12px 12px;
      background: rgba(16, 13, 11, 0.96);
      border-top: 1px solid rgba(255, 255, 255, 0.08);
    }

    .pm-status-chip {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 10px;
      border-radius: 13px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.08);
      min-width: 0;
      cursor: pointer;
      text-align: left;
      color: #f7f2ec;
      font-family: inherit;
    }
    .pm-status-chip:active {
      background: rgba(255, 255, 255, 0.1);
    }

    .pm-chip-mini {
      width: 26px;
      height: 26px;
      border-radius: 50%;
      flex-shrink: 0;
      overflow: hidden;
      background: rgba(255, 255, 255, 0.12);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      font-weight: 600;
      border: 1.5px solid rgba(255, 255, 255, 0.35);
    }
    .pm-chip-mini img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .pm-chip-info {
      min-width: 0;
      flex: 1;
    }
    .pm-chip-name {
      font-size: 11px;
      color: rgba(255, 255, 255, 0.62);
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .pm-chip-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #7be0a3;
    }
    .pm-chip-dot.sleeping { background: #9cb4f4; }
    .pm-chip-dot.away { background: rgba(255, 240, 225, 0.35); }
    .pm-chip-dot.together { background: #f497b6; }
    .pm-chip-loc {
      font-size: 12px;
      font-weight: 500;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-top: 1px;
    }
  `;
  document.head.appendChild(styleEl);

  /* =========================
     6. 地圖 App UI 渲染與設定 Sheet
     ========================= */
  let currentContainer = null;
  let mapBgDataUrl = '';
  let jichuAvatarUrl = '';
  let yanyuAvatarUrl = '';
  let assetsLoaded = false;

  function loadMapSettings() {
    try {
      return Object.assign(
        { showLabels: true },
        JSON.parse(localStorage.getItem(MAP_ASSETS.settingsKey) || '{}')
      );
    } catch {
      return { showLabels: true };
    }
  }

  function saveMapSettings(next) {
    localStorage.setItem(MAP_ASSETS.settingsKey, JSON.stringify(next));
  }

  async function ensureMapAssetsLoaded() {
    const phone = window.CabinPhone;
    if (!phone) return;
    if (assetsLoaded) return;
    assetsLoaded = true;
    try {
      mapBgDataUrl = (await phone.getImageAsset(MAP_ASSETS.bgKey)) || '';
      jichuAvatarUrl = (await phone.getImageAsset(MAP_ASSETS.jichuAvatarKey)) || '';
      yanyuAvatarUrl = (await phone.getImageAsset(MAP_ASSETS.yanyuAvatarKey)) || '';
    } catch {}
  }

  function escapeSafe(str) {
    return window.CabinPhone?.escapeHtml
      ? window.CabinPhone.escapeHtml(str)
      : String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function renderPinHtml(who, pos, avatarUrl, offsetClass, showOutsidePill) {
    const space = getSpace(pos.spaceId);
    const pin = space.pin || { x: 50, y: 50 };
    const fallbackChar = who === 'jichu' ? '初' : '聿';
    const modeClass = `mode-${pos.mode || 'home'}`;
    const avatarInner = avatarUrl
      ? `<img src="${avatarUrl}" alt="${who === 'jichu' ? '霽初' : '晏聿'}" />`
      : `<span>${fallbackChar}</span>`;

    let pillText = '';
    if (pos.spaceId === 'outside' && showOutsidePill) {
      pillText = pos.mode === 'together'
        ? `一起外出 · ${pos.label}`
        : `外出 · ${pos.label}`;
    } else if (pos.spaceId === 'kitchen') {
      pillText = '廚房';
    } else if (pos.spaceId === 'desk') {
      pillText = '書桌';
    } else if (pos.spaceId === 'bathroom') {
      pillText = '浴室';
    }

    return `
      <div class="pm-pin ${who} ${modeClass} ${offsetClass}" style="left:${pin.x}%; top:${pin.y}%;">
        <div class="pm-pin-head">
          <div class="pm-pin-avatar">${avatarInner}</div>
          ${pos.mode === 'sleeping' ? '<span class="pm-pin-sleep-badge">z</span>' : ''}
        </div>
        <div class="pm-pin-shadow"></div>
        ${pillText ? `<div class="pm-pin-pill">${escapeSafe(pillText)}</div>` : ''}
      </div>
    `;
  }

  function updatePinsAndFooter() {
    if (!currentContainer) return;
    const pinsLayer = currentContainer.querySelector('#pmPinsLayer');
    const footerEl = currentContainer.querySelector('#pmFooter');
    const stageEl = currentContainer.querySelector('#pmStage');
    if (!pinsLayer || !footerEl || !stageEl) return;

    const jPos = getCurrentJichuPosition();
    const yPos = getCurrentYanyuPosition();

    // 計算兩個標點是否太近，需要自動左右錯開
    const jPin = getSpace(jPos.spaceId).pin || { x: 50, y: 50 };
    const yPin = getSpace(yPos.spaceId).pin || { x: 50, y: 50 };
    const dist = Math.hypot(jPin.x - yPin.x, jPin.y - yPin.y);
    const tooClose = dist < 10;

    const jOffset = tooClose ? 'offset-left' : '';
    const yOffset = tooClose ? 'offset-right' : '';

    // 如果兩人一起出門，只在晏聿或霽初其中一個底下顯示共用標籤，避免擠在一起
    const bothTogether = jPos.spaceId === 'outside' && yPos.spaceId === 'outside' && jPos.mode === 'together' && yPos.mode === 'together';

    pinsLayer.innerHTML = [
      renderPinHtml('jichu', jPos, jichuAvatarUrl, jOffset, !bothTogether),
      renderPinHtml('yanyu', yPos, yanyuAvatarUrl, yOffset, true)
    ].join('');

    // 更新熱區「目前所在」高亮
    stageEl.querySelectorAll('.pm-hotspot').forEach((btn) => {
      const sid = btn.dataset.space;
      const isHere =
        sid === jPos.spaceId ||
        (sid === 'living' && ['reading', 'desk'].includes(jPos.spaceId)) ||
        (sid === 'bedroom' && jPos.spaceId === 'bathroom');
      btn.classList.toggle('is-here', isHere);
    });

    const jLocText = jPos.spaceId === 'outside'
      ? (jPos.mode === 'together' ? `一起出門 · ${jPos.label}` : `外出 · ${jPos.label}`)
      : `${getSpace(jPos.spaceId).shortName}${jPos.activity ? ` · ${jPos.activity}` : ''}`;

    const yLocText = yPos.spaceId === 'outside'
      ? (yPos.mode === 'together' ? `一起出門 · ${yPos.label}` : `外出 · ${yPos.label}`)
      : `${getSpace(yPos.spaceId).shortName}${yPos.mode === 'sleeping' ? ' · 睡覺中' : ''}`;

    footerEl.innerHTML = `
      <button class="pm-status-chip" type="button" id="pmChipJichu">
        <span class="pm-chip-mini">${jichuAvatarUrl ? `<img src="${jichuAvatarUrl}" alt="霽初" />` : '初'}</span>
        <div class="pm-chip-info">
          <div class="pm-chip-name"><span class="pm-chip-dot ${jPos.mode}"></span>霽初</div>
          <div class="pm-chip-loc">${escapeSafe(jLocText)}</div>
        </div>
      </button>
      <button class="pm-status-chip" type="button" id="pmChipYanyu">
        <span class="pm-chip-mini">${yanyuAvatarUrl ? `<img src="${yanyuAvatarUrl}" alt="晏聿" />` : '聿'}</span>
        <div class="pm-chip-info">
          <div class="pm-chip-name"><span class="pm-chip-dot ${yPos.mode}"></span>晏聿</div>
          <div class="pm-chip-loc">${escapeSafe(yLocText)}</div>
        </div>
      </button>
    `;

    footerEl.querySelector('#pmChipJichu')?.addEventListener('click', () => {
      if (jPos.spaceId === 'outside') navigateToSpace('outside', { closePhone: true });
      else navigateToSpace(jPos.spaceId, { closePhone: true });
    });

    footerEl.querySelector('#pmChipYanyu')?.addEventListener('click', () => {
      if (yPos.spaceId === 'outside') {
        app.showToast(yPos.mode === 'together' ? `正和晏聿一起在「${yPos.label}」` : `晏聿目前外出中：${yPos.label}`);
        if (yPos.mode === 'together') navigateToSpace('outside', { closePhone: true });
      } else {
        navigateToSpace(yPos.spaceId, { closePhone: true });
      }
    });
  }

  function openMapSettingsSheet() {
    const phone = window.CabinPhone;
    if (!phone) return;
    const cfg = loadMapSettings();

    phone.openSheet('地圖底圖與頭像設定', (body) => {
      body.innerHTML = `
        <div class="ph-card">
          <div class="ph-card-title">小屋地圖底圖</div>
          <div class="ph-row">
            <label class="ph-btn primary" style="cursor:pointer;">
              上傳地圖底圖
              <input type="file" id="pmUploadBg" accept="image/*" hidden />
            </label>
            <button class="ph-btn" type="button" id="pmResetBg">使用預設 (house_map.jpg)</button>
          </div>
          <div class="ph-muted" style="margin-top:8px;">也可直接把剖面圖命名為 <code>house_map.jpg</code> 放進 GitHub 同資料夾。</div>
        </div>

        <div class="ph-card">
          <div class="ph-card-title">地圖頭標圓形頭像</div>
          <div class="ph-row" style="margin-bottom:10px;">
            <label class="ph-btn soft" style="cursor:pointer;">
              設定霽初頭像
              <input type="file" id="pmUploadJichu" accept="image/*" hidden />
            </label>
            ${jichuAvatarUrl ? '<button class="ph-btn danger sm" type="button" id="pmClearJichu">清除</button>' : ''}
          </div>
          <div class="ph-row">
            <label class="ph-btn soft" style="cursor:pointer;">
              設定晏聿頭像
              <input type="file" id="pmUploadYanyu" accept="image/*" hidden />
            </label>
            ${yanyuAvatarUrl ? '<button class="ph-btn danger sm" type="button" id="pmClearYanyu">清除</button>' : ''}
          </div>
          <div class="ph-muted" style="margin-top:8px;">圖片會存在本機資料庫，不會影響 GitHub 文字同步。</div>
        </div>

        <div class="ph-card">
          <label style="display:flex; align-items:center; justify-content:space-between; font-size:13px; cursor:pointer;">
            <span>在地圖上顯示房間名稱標籤</span>
            <input type="checkbox" id="pmToggleLabels" ${cfg.showLabels !== false ? 'checked' : ''} />
          </label>
        </div>
      `;

      body.querySelector('#pmUploadBg')?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await phone.compressImageToDataUrl(file, 1400, 0.86);
          await phone.saveImageAsset(MAP_ASSETS.bgKey, dataUrl);
          mapBgDataUrl = dataUrl;
          app.showToast('已更新地圖底圖');
          if (currentContainer) renderMapApp(currentContainer);
          phone.closeSheet();
        } catch {
          app.showToast('讀取底圖失敗');
        }
      });

      body.querySelector('#pmResetBg')?.addEventListener('click', async () => {
        await phone.deleteImageAsset(MAP_ASSETS.bgKey);
        mapBgDataUrl = '';
        app.showToast('已恢復讀取 house_map.jpg');
        if (currentContainer) renderMapApp(currentContainer);
        phone.closeSheet();
      });

      body.querySelector('#pmUploadJichu')?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await phone.compressImageToDataUrl(file, 280, 0.86);
          await phone.saveImageAsset(MAP_ASSETS.jichuAvatarKey, dataUrl);
          jichuAvatarUrl = dataUrl;
          app.showToast('已更新霽初的地圖頭像');
          updatePinsAndFooter();
          phone.closeSheet();
        } catch {
          app.showToast('頭像讀取失敗');
        }
      });

      body.querySelector('#pmClearJichu')?.addEventListener('click', async () => {
        await phone.deleteImageAsset(MAP_ASSETS.jichuAvatarKey);
        jichuAvatarUrl = '';
        updatePinsAndFooter();
        phone.closeSheet();
      });

      body.querySelector('#pmUploadYanyu')?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await phone.compressImageToDataUrl(file, 280, 0.86);
          await phone.saveImageAsset(MAP_ASSETS.yanyuAvatarKey, dataUrl);
          yanyuAvatarUrl = dataUrl;
          app.showToast('已更新晏聿的地圖頭像');
          updatePinsAndFooter();
          phone.closeSheet();
        } catch {
          app.showToast('頭像讀取失敗');
        }
      });

      body.querySelector('#pmClearYanyu')?.addEventListener('click', async () => {
        await phone.deleteImageAsset(MAP_ASSETS.yanyuAvatarKey);
        yanyuAvatarUrl = '';
        updatePinsAndFooter();
        phone.closeSheet();
      });

      body.querySelector('#pmToggleLabels')?.addEventListener('change', (e) => {
        const next = { ...loadMapSettings(), showLabels: e.target.checked };
        saveMapSettings(next);
        currentContainer?.querySelector('#pmStage')?.classList.toggle('hide-labels', !next.showLabels);
      });
    });
  }

  async function renderMapApp(container) {
    currentContainer = container;
    await ensureMapAssetsLoaded();
    if (currentContainer !== container) return;

    const phone = window.CabinPhone;
    const cfg = loadMapSettings();
    const bgSrc = mapBgDataUrl || MAP_ASSETS.defaultBgUrl;

    const hotspotButtonsHtml = ['attic', 'kitchen', 'living', 'bedroom', 'garden']
      .map((id) => {
        const s = HOUSE_SPACES[id];
        const h = s.hotspot;
        if (!h) return '';
        return `
          <button
            class="pm-hotspot"
            type="button"
            data-space="${s.id}"
            style="left:${h.left}%; top:${h.top}%; width:${h.width}%; height:${h.height}%;"
            aria-label="前往${s.name}"
          >
            <span class="pm-hotspot-tag">${escapeSafe(h.label)}</span>
          </button>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="ph-nav">
        <button class="ph-nav-btn" type="button" id="pmBackBtn">‹ 主畫面</button>
        <div class="ph-nav-title">小木屋地圖</div>
        <div class="ph-nav-right">
          <button class="ph-nav-btn" type="button" id="pmSettingsBtn">設定</button>
        </div>
      </div>

      <div class="pm-wrap">
        <div class="pm-canvas-wrap">
          <div class="pm-stage ${cfg.showLabels === false ? 'hide-labels' : ''}" id="pmStage">
            <img class="pm-bg-img" id="pmBgImg" src="${bgSrc}" alt="林間小木屋空間地圖" />
            <div class="pm-empty-bg hidden" id="pmEmptyBg">
              <div>還沒放小屋地圖底圖</div>
              <div style="font-size:12px; opacity:0.8;">點右上角「設定」就能直接上傳，或將圖片命名為 house_map.jpg 放進資料夾</div>
            </div>

            ${hotspotButtonsHtml}
            <button class="pm-outside-hit" type="button" id="pmOutsideHit" aria-label="大門外"></button>
            <div id="pmPinsLayer"></div>
          </div>
        </div>

        <div class="pm-footer" id="pmFooter"></div>
      </div>
    `;

    container.querySelector('#pmBackBtn')?.addEventListener('click', () => phone?.leaveApp());
    container.querySelector('#pmSettingsBtn')?.addEventListener('click', openMapSettingsSheet);

    const stageEl = container.querySelector('#pmStage');
    const bgImg = container.querySelector('#pmBgImg');
    const emptyBg = container.querySelector('#pmEmptyBg');

    bgImg.addEventListener('load', () => {
      emptyBg.classList.add('hidden');
      if (bgImg.naturalWidth && bgImg.naturalHeight) {
        stageEl.style.setProperty('--pm-ratio', String(bgImg.naturalWidth / bgImg.naturalHeight));
      }
    });
    bgImg.addEventListener('error', () => {
      emptyBg.classList.remove('hidden');
    });

    container.querySelectorAll('.pm-hotspot').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigateToSpace(btn.dataset.space, { closePhone: true });
      });
    });

    container.querySelector('#pmOutsideHit')?.addEventListener('click', () => {
      const jPos = getCurrentJichuPosition();
      const yPos = getCurrentYanyuPosition();
      if (jPos.spaceId === 'outside') {
        navigateToSpace('outside', { closePhone: true });
      } else if (yPos.spaceId === 'outside') {
        app.showToast(`晏聿目前外出中：${yPos.label}`);
      } else {
        navigateToSpace('garden', { closePhone: true });
      }
    });

    updatePinsAndFooter();
  }

  function onCloseMapApp() {
    currentContainer = null;
  }

  /* =========================
     7. 註冊進手機 App & 全屋事件同步監聽
     ========================= */
  function registerIntoPhone() {
    if (!window.CabinPhone || typeof window.CabinPhone.registerApp !== 'function') return false;
    window.CabinPhone.registerApp('map', {
      render: renderMapApp,
      onClose: onCloseMapApp
    });
    return true;
  }

  if (!registerIntoPhone()) {
    document.addEventListener('DOMContentLoaded', registerIntoPhone);
  }

  // 任何位置或陪伴活動變動，只要地圖開著就即時移動頭標
  [
    'presence:change',
    'yanyu:state_change',
    'reading:start',
    'reading:end',
    'garden:reading_start',
    'garden:reading_end',
    'garden:nap_start',
    'garden:nap_end',
    'garden:carried_to_bedroom',
    'attic:session_start',
    'attic:session_end',
    'outside:depart',
    'outside:location_change',
    'outside:return',
    'date:start',
    'date:location_change',
    'date:return',
    'bedroom:enter',
    'bedroom:leave',
    'kitchen:enter',
    'kitchen:leave',
    'map:navigate'
  ].forEach((ev) => {
    app.on(ev, () => {
      if (currentContainer) updatePinsAndFooter();
    });
  });

  /* =========================
     8. 開放 window.CabinMap 給 yanyu.js / chat.js 共用
     ========================= */
  window.CabinMap = {
    SPACES: HOUSE_SPACES,
    PLACE_MAP,
    COMPANION_SPACES,
    resolveSpaceId,
    getSpace,
    getLocationText,
    getSpaceLabel,
    getCurrentJichuPosition,
    getCurrentYanyuPosition,
    buildHouseLayoutPrompt,
    detectMoveIntent,
    isInLockedActivity,
    navigateToSpace,
    refreshUI: updatePinsAndFooter
  };
})();
