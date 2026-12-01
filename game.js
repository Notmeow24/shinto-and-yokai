// ==========================================
// TỰ ĐỘNG PHÁT HIỆN CODE MỚI (THAY CHO CTRL + F5)
// ==========================================
async function autoSyncLatestBuild() {
  try {
    const res = await fetch('game.js', { method: 'HEAD', cache: 'no-cache' });
    const serverStamp = res.headers.get('etag') || res.headers.get('last-modified');
    if (!serverStamp) return;

    const localStamp = localStorage.getItem('shintoQuestBuildStamp');
    if (localStamp && localStamp !== serverStamp) {
      localStorage.setItem('shintoQuestBuildStamp', serverStamp);
      if (!sessionStorage.getItem('shintoAutoReloaded')) {
        sessionStorage.setItem('shintoAutoReloaded', '1');
        await Promise.allSettled([
          fetch('game.js', { cache: 'reload' }),
          fetch('data.js', { cache: 'reload' }),
          fetch('style.css', { cache: 'reload' })
        ]);
        window.location.reload();
      }
      return;
    }
    localStorage.setItem('shintoQuestBuildStamp', serverStamp);
  } catch (err) {
    // Bỏ qua khi chạy offline (file://)
  }
}
autoSyncLatestBuild();

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const TILE_SIZE = 32;
let VIEW_COLS = 15;
let VIEW_ROWS = 11;
let hoveredTile = null;
let animTick = 0;

const SAVE_STORAGE_KEY = 'shintoQuestSave_v1';
const GAME_COMPLETED_KEY = 'shintoQuestCompleted';
const UNLOCKED_LORE_KEY = 'shintoUnlockedSecretLore';

const PIXEL_SPRITE_CANDIDATES = {
  // Ngũ Thần
  inari: ['assets/pixel/Inari pixel.png', 'assets/pixel/inari pixel.png', 'assets/pixel/inari.png'],
  uzume: ['assets/pixel/uzume pixel.png', 'assets/pixel/Uzume pixel.png', 'assets/pixel/uzume.png'],
  tsukuyomi: ['assets/pixel/Tsukuyomi pixel.png', 'assets/pixel/tsukuyomi pixel.png', 'assets/pixel/tsukuyomi.png'],
  susanoo: ['assets/pixel/susanoo pixel.png', 'assets/pixel/Susanoo pixel.png', 'assets/pixel/susanoo.png'],
  amaterasu: ['assets/pixel/amaterasu pixel.png', 'assets/pixel/Amaterasu pixel.png', 'assets/pixel/amaterasu.png'],
  // Thập Đại Yokai
  tanuki: ['assets/pixel/tanuki pixel.png', 'assets/pixel/Tanuki pixel.png', 'assets/pixel/bake-danuki pixel.png', 'assets/pixel/tanuki.png'],
  kitsune: ['assets/pixel/kitsune pixel.png', 'assets/pixel/Kitsune pixel.png', 'assets/pixel/kitsune.png'],
  tengu: ['assets/pixel/tengu pixel.png', 'assets/pixel/Tengu pixel.png', 'assets/pixel/karasu-tengu pixel.png', 'assets/pixel/tengu.png'],
  kappa: ['assets/pixel/kappa pixel.png', 'assets/pixel/Kappa pixel.png', 'assets/pixel/kappa.png'],
  oni: ['assets/pixel/oni pixel.png', 'assets/pixel/Oni pixel.png', 'assets/pixel/oni.png'],
  yuki_onna: ['assets/pixel/yuki-onna pixel.png', 'assets/pixel/yuki_onna pixel.png', 'assets/pixel/Yuki-onna pixel.png', 'assets/pixel/yuki-onna.png'],
  nekomata: ['assets/pixel/nekomata pixel.png', 'assets/pixel/Nekomata pixel.png', 'assets/pixel/nekomata.png'],
  rokurokubi: ['assets/pixel/rokurokubi pixel.png', 'assets/pixel/Rokurokubi pixel.png', 'assets/pixel/rokurokubi.png'],
  kuchisake_onna: ['assets/pixel/kuchisake-onna pixel.png', 'assets/pixel/kuchisake_onna pixel.png', 'assets/pixel/Kuchisake-onna pixel.png', 'assets/pixel/kuchisake-onna.png'],
  zashiki_warashi: ['assets/pixel/zashiki-warashi pixel.png', 'assets/pixel/zashiki_warashi pixel.png', 'assets/pixel/Zashiki-warashi pixel.png', 'assets/pixel/zashiki-warashi.png']
};

function getPixelSpriteList(entityId, explicitSprite) {
  const list = [];
  if (explicitSprite && explicitSprite.includes('pixel')) list.push(explicitSprite);
  if (entityId && PIXEL_SPRITE_CANDIDATES[entityId]) {
    list.push(...PIXEL_SPRITE_CANDIDATES[entityId]);
  }
  if (entityId) {
    const hyphenId = entityId.replace(/_/g, '-');
    list.push(`assets/pixel/${entityId} pixel.png`, `assets/pixel/${hyphenId} pixel.png`, `assets/pixel/${entityId}.png`);
  }
  return [...new Set(list)];
}

function getEntityMedia(dexId, fallbackImg) {
  const pool = typeof validShintoEntities !== 'undefined'
    ? validShintoEntities
    : (typeof shintoEntities !== 'undefined' ? shintoEntities : []);
  const found = pool.find(e => e.id === dexId);
  const regularImg = found?.image || fallbackImg;
  const candidates = getPixelSpriteList(dexId, found?.battleSprite);
  return {
    image: regularImg,
    battleSprite: candidates[0] || regularImg,
    pixelCandidates: candidates
  };
}

// ==========================================
// 0. KHÓA / MỞ KHÓA TRANG SHINTO-DEX
// ==========================================
function isShintoDexUnlocked() {
  return localStorage.getItem(GAME_COMPLETED_KEY) === 'true';
}

function updateShintoDexLockUI() {
  const navLink = document.getElementById('nav-shinto-dex');
  if (!navLink) return;

  if (isShintoDexUnlocked()) {
    navLink.innerHTML = '▶ Shinto-Dex';
    navLink.className = 'hover:text-amber-300 text-white transition cursor-pointer';
  } else {
    navLink.innerHTML = '🔒 Shinto-Dex';
    navLink.className = 'text-stone-400 hover:text-rose-400 transition cursor-not-allowed';
  }
}

function handleShintoDexNav(event) {
  if (isShintoDexUnlocked()) return true;

  event.preventDefault();
  window.ShintoAudio?.playSfx('ui_error');
  const lockMsg = '🔒 Trang Shinto-Dex chỉ mở khóa sau khi bạn hoàn thành game ít nhất 1 lần (thu thập đủ 5 Thần Ấn và mở Cổng Phong Ấn cực Bắc)!';
  if (gameState === 'EXPLORE') {
    queueDialogues([{ speaker: 'Phong Ấn Hệ Thống', text: lockMsg }]);
  } else {
    alert(lockMsg);
  }
  return false;
}

// ==========================================
// 1. BỘ LỜI THOẠI ĐẶC TRƯNG CỦA AME
// ==========================================
const AME_DIALOGUES = {
  meetPart1: "Ame ame ame, cơn mưa nhẹ nhàng ôm lấy bầu trời và trái tim mọi người, Ame-dayoo!! 🌧🎀... Ủa khoan, người thật hả?! Không phải ảo ảnh do mấy con Tanuki biến ra đúng không?! Yayyy! Cuối cùng cũng có người nói chuyện với Ame rồi! Này, đừng có bơ Ame mà đi thẳng như thế chứ, ở Linh Giới này mà đi một mình là bị Yokai nuốt chửng đấy!",
  meetPart2: "Cậu bị lạc qua cổng Torii rồi! Muốn về Nhân Giới thì phải đi qua 5 Cổng Ngũ Sắc ở Thánh Vực này tới 5 Lãnh Địa Thần Thoại để xin đủ 5 Thần Ấn cơ. Khi Ame đeo đủ 2 Thần Ấn sẽ kích hoạt Tuyệt Kỹ Cộng Hưởng cực mạnh! Mà này... xong việc cậu phải dẫn Ame đi ăn bánh kem dâu với nghe bài Remember Summer Days đấy nhé!",
  tutorial: "Nhìn con Yokai kia kìa, linh khí của vùng đất này mạnh thật đấy! Cậu dùng linh thú đánh cho nó mệt bở hơi tai đi, xong ném lá bùa Ofuda này ra mời nó vào hội bạn thân của tụi mình nhé!",
  yokaidex: "Tadaa~ Ứng dụng Yōkaidex sẽ tự động ghi chép mỗi khi tụi mình chạm trán hoặc thu phục được Kami và Yokai! Những ô còn dấu ??? là tụi mình chưa gặp bao giờ, chịu khó đi khám phá cả 5 lãnh địa nhé!",
  idle: "Nàyyyyy! Cậu đang nghĩ gì mà đứng đơ ra thế? Đừng có bơ Ame mà! Ame buồn đấy nhaaaa! Hay là cậu đói bụng rồi? Ước gì ở đây có tiệm bánh ngọt nhỉ..."
};

// ==========================================
// 2. NGŨ THẦN ẤN & 10 TUYỆT KỸ CỘNG HƯỞNG CỦA AME
// ==========================================
const SACRED_SEALS = {
  inari_seal: {
    id: 'inari_seal',
    name: 'Thần Ấn Inari (Bông Lúa Vàng)',
    type: 'equip',
    bonusAtk: 10,
    bonusDef: 6,
    desc: 'Trang bị cho Ame: +10 ATK, +6 DEF và mở khóa [Phước Lành Mùa Màng].',
    unlockMove: { name: 'Phước Lành Mùa Màng', power: 52, type: 'Thảo', effect: 'heal_self_flat', value: 80, desc: 'Gây sát thương và hồi lại 80 HP cho Ame.' }
  },
  uzume_seal: {
    id: 'uzume_seal',
    name: 'Thần Ấn Uzume (Chuông Kagura)',
    type: 'equip',
    bonusAtk: 12,
    bonusDef: 8,
    desc: 'Trang bị cho Ame: +12 ATK, +8 DEF và mở khóa [Vũ Điệu Thần Lạc].',
    unlockMove: { name: 'Vũ Điệu Thần Lạc', power: 58, type: 'Lễ Hội', effect: 'damage_buff', spdBoost: 4, evaBoost: 10, desc: 'Gây sát thương, tăng +4 SPD và +10% Né Tránh.' }
  },
  tsukuyomi_seal: {
    id: 'tsukuyomi_seal',
    name: 'Thần Ấn Tsukuyomi (Ngọc Nguyệt Quang)',
    type: 'equip',
    bonusAtk: 15,
    bonusDef: 10,
    desc: 'Trang bị cho Ame: +15 ATK, +10 DEF và mở khóa [Nguyệt Ảnh Trảm].',
    unlockMove: { name: 'Nguyệt Ảnh Trảm', power: 66, type: 'Nguyệt', pierceDef: 0.25, effect: 'debuff_atk', value: 4, desc: 'Xuyên 25% DEF và giảm -4 ATK đối thủ.' }
  },
  susanoo_seal: {
    id: 'susanoo_seal',
    name: 'Thần Ấn Susanoo (Kiếm Kusanagi)',
    type: 'equip',
    bonusAtk: 22,
    bonusDef: 5,
    desc: 'Trang bị cho Ame: +22 ATK, +5 DEF và mở khóa [Lôi Kiếm Trảm].',
    unlockMove: { name: 'Lôi Kiếm Trảm', power: 80, type: 'Lôi', effect: 'damage', desc: 'Đòn chém sấm sét đơn mục tiêu cực mạnh.' }
  },
  amaterasu_seal: {
    id: 'amaterasu_seal',
    name: 'Thần Ấn Amaterasu (Gương Yata)',
    type: 'equip',
    bonusAtk: 25,
    bonusDef: 20,
    desc: 'Trang bị cho Ame: +25 ATK, +20 DEF và mở khóa [Thiên Chiếu Quang].',
    unlockMove: { name: 'Thiên Chiếu Quang', power: 92, type: 'Quang', effect: 'damage_clear_buffs', desc: 'Ánh sáng tối thượng gây sát thương và xóa buff địch.' }
  }
};

const RESONANCE_MOVES = {
  'amaterasu_seal+susanoo_seal': {
    name: '✨ Thiên Lôi Nhật Thực',
    power: 105,
    type: 'Lôi / Hỏa',
    effect: 'damage',
    desc: 'Cộng hưởng Kusanagi & Gương Yata: Đòn đánh đơn mục tiêu uy lực nhất.'
  },
  'susanoo_seal+tsukuyomi_seal': {
    name: '✨ Bão Tố Đêm Trăng',
    power: 92,
    type: 'Lôi / Nguyệt',
    pierceDef: 0.35,
    effect: 'debuff_spd',
    value: 6,
    desc: 'Cộng hưởng Kusanagi & Ngọc Trăng: Xuyên 35% DEF và giảm -6 SPD.'
  },
  'susanoo_seal+uzume_seal': {
    name: '✨ Lôi Vũ Cuồng Phong',
    power: 88,
    type: 'Lôi / Phong',
    priority: true,
    effect: 'damage_buff',
    atkBoost: 6,
    desc: 'Cộng hưởng Kusanagi & Chuông Kagura: Luôn đánh trước và tăng +6 ATK.'
  },
  'inari_seal+susanoo_seal': {
    name: '✨ Mưa Lôi Tưới Mát',
    power: 84,
    type: 'Lôi / Thảo',
    effect: 'heal_party_pct',
    pct: 0.25,
    desc: 'Cộng hưởng Kusanagi & Bông Lúa: Giáng sét và hồi 25% HP toàn đội.'
  },
  'amaterasu_seal+tsukuyomi_seal': {
    name: '✨ Nhật Nguyệt Giao Hòa',
    power: 95,
    type: 'Quang / Nguyệt',
    effect: 'harmony_clear',
    desc: 'Cộng hưởng Gương Yata & Ngọc Trăng: Xóa sạch buff địch và giải debuff phe ta.'
  },
  'amaterasu_seal+uzume_seal': {
    name: '✨ Bình Minh Khai Hội',
    power: 86,
    type: 'Quang / Lễ Hội',
    effect: 'damage_buff',
    atkBoost: 5,
    defBoost: 5,
    spdBoost: 5,
    desc: 'Cộng hưởng Gương Yata & Chuông Kagura: Tăng +5 ATK, +5 DEF, +5 SPD.'
  },
  'amaterasu_seal+inari_seal': {
    name: '✨ Thái Dương Sinh Khí',
    power: 80,
    type: 'Quang / Thảo',
    effect: 'heal_party_pct',
    pct: 0.4,
    desc: 'Cộng hưởng Gương Yata & Bông Lúa: Gây sát thương và hồi 40% HP toàn đội.'
  },
  'tsukuyomi_seal+uzume_seal': {
    name: '✨ Dạ Vũ Mê Hoặc',
    power: 82,
    type: 'Nguyệt / Tâm Linh',
    stunChance: 0.55,
    effect: 'debuff_def',
    value: 6,
    desc: 'Cộng hưởng Ngọc Trăng & Chuông Kagura: Giảm -6 DEF & 55% gây choáng.'
  },
  'inari_seal+tsukuyomi_seal': {
    name: '✨ Sương Đêm Tĩnh Lặng',
    power: 78,
    type: 'Thủy / Thảo',
    effect: 'drain_and_debuff_atk',
    pct: 0.5,
    value: 6,
    desc: 'Cộng hưởng Ngọc Trăng & Bông Lúa: Hút 50% sát thương thành HP & giảm -6 ATK.'
  },
  'inari_seal+uzume_seal': {
    name: '✨ Lễ Hội Được Mùa',
    power: 76,
    type: 'Lễ Hội / Thảo',
    effect: 'heal_self_pct_eva',
    pct: 0.3,
    evaBoost: 20,
    desc: 'Cộng hưởng Chuông Kagura & Bông Lúa: Hồi 30% HP & tăng +20% Né Tránh.'
  }
};

function getResonanceMove(equippedIds) {
  if (!equippedIds || equippedIds.length < 2) return null;
  const key = [...equippedIds].slice(0, 2).sort().join('+');
  return RESONANCE_MOVES[key] || null;
}

// ==========================================
// 3. THÔNG SỐ, NỘI TẠI & CHIÊU THỨC NGŨ THẦN
// ==========================================
const GYM_LEADERS = [
  {
    id: 'gym_inari',
    dexId: 'inari',
    realmId: 'REALM_INARI',
    portalX: 4, portalY: 11,
    altarX: 11, altarY: 3,
    name: 'Inari Okami',
    title: 'Thần Lúa Gạo • Thiên Hồi Phục',
    color: '#F59E0B',
    level: 12,
    maxHp: 1050,
    atk: 20,
    def: 22,
    spd: 20,
    image: 'assets/images/Inari-Okami.jpg',
    battleSprite: 'assets/pixel/Inari pixel.png',
    rewardItem: 'inari_seal',
    defeated: false,
    passive: {
      id: 'harvest_field',
      name: 'Mùa Màng Trù Phú',
      badge: '🌾 Cánh Đồng Vàng',
      startMsg: '🌾 Nội tại [Mùa Màng Trù Phú]: Cánh đồng lúa vàng hồi 55 HP cho Inari mỗi cuối lượt & kháng giảm chỉ số!'
    },
    moves: [
      { name: 'Bông Lúa Trù Phú', type: 'Thảo', power: 0, effect: 'heal', value: 180 },
      { name: 'Phước Lành Mùa Màng', type: 'Quang', power: 36, effect: 'drain', value: 90 },
      { name: 'Hồ Hỏa Vũ', type: 'Hỏa', power: 42, effect: 'damage' },
      { name: 'Lời Chúc Được Mùa', type: 'Thảo', power: 0, effect: 'buff_cleanse', defBoost: 6 }
    ],
    introText: 'Chào mừng tới Đền Fushimi Inari! Sinh lực của mùa màng là vô tận. Hãy cùng đồng đội của ngươi thử vượt qua cánh đồng lúa của ta!',
    winText: 'Khá lắm! Hãy nhận lấy [Thần Ấn Inari] và trang bị trong Túi Đồ để Ame học chiêu mới!'
  },
  {
    id: 'gym_uzume',
    dexId: 'uzume',
    realmId: 'REALM_UZUME',
    portalX: 18, portalY: 11,
    altarX: 11, altarY: 3,
    name: 'Ame-no-Uzume',
    title: 'Thần Lễ Hội • Thiên Cường Hóa',
    color: '#EC4899',
    level: 15,
    maxHp: 1200,
    atk: 26,
    def: 18,
    spd: 34,
    image: 'assets/images/uzume.jpg',
    battleSprite: 'assets/pixel/uzume pixel.png',
    rewardItem: 'uzume_seal',
    defeated: false,
    passive: {
      id: 'kagura_rhythm',
      name: 'Nhịp Điệu Thần Lạc',
      badge: '🪭 Cao Trào Lễ Hội',
      startMsg: '🪭 Nội tại [Nhịp Điệu Thần Lạc]: Uzume tăng +4 ATK & +3 SPD mỗi cuối lượt và có +15% né đòn vật lý!'
    },
    moves: [
      { name: 'Vũ Điệu Kagura', type: 'Lễ Hội', power: 0, effect: 'buff_self', atkBoost: 8, defBoost: 5, spdBoost: 4 },
      { name: 'Khúc Ca Mê Hoặc', type: 'Tâm Linh', power: 40, effect: 'debuff_def', value: 4 },
      { name: 'Tiếng Trống Khai Hội', type: 'Âm', power: 48, aoe: true, effect: 'damage' },
      { name: 'Nụ Cười Xua Bóng Tối', type: 'Quang', power: 0, effect: 'heal_buff', value: 120, evaBoost: 15 }
    ],
    introText: 'Chào mừng tới Vũ Đài Kagura! Đừng đứng im như tượng thế, hãy cùng nhảy múa một trận tưng bừng theo nhịp trống của ta nhé!',
    winText: 'Tuyệt vời! Năng lượng của hai cậu vui nhộn hệt như lễ hội vậy! Nhận [Thần Ấn Uzume] nè!'
  },
  {
    id: 'gym_tsukuyomi',
    dexId: 'tsukuyomi',
    realmId: 'REALM_TSUKUYOMI',
    portalX: 4, portalY: 5,
    altarX: 11, altarY: 3,
    name: 'Tsukuyomi-no-Mikoto',
    title: 'Thần Mặt Trăng • Thiên Khống Chế',
    color: '#A855F7',
    level: 18,
    maxHp: 1400,
    atk: 30,
    def: 28,
    spd: 26,
    image: 'assets/images/Tsukuyomi.jpeg',
    battleSprite: 'assets/pixel/Tsukuyomi pixel.png',
    rewardItem: 'tsukuyomi_seal',
    defeated: false,
    passive: {
      id: 'silent_moon',
      name: 'Đêm Trăng Tĩnh Mịch',
      badge: '🌙 Môi Trường: Nguyệt Thực',
      startMsg: '🌙 Nội tại [Đêm Trăng Tĩnh Mịch]: Giảm 30% hiệu quả hồi máu của phe ta & giảm 20% sát thương phi nguyên tố!'
    },
    moves: [
      { name: 'Nguyệt Thực Tĩnh Mịch', type: 'Nguyệt', power: 36, effect: 'debuff_atk', value: 6 },
      { name: 'Thủy Triều Đêm Đen', type: 'Thủy', power: 48, effect: 'debuff_spd', value: 5 },
      { name: 'Lưỡi Hái Trăng Khuyết', type: 'Nguyệt', power: 54, pierceDef: 0.25, effect: 'damage' },
      { name: 'Gương Trăng Phản Chiếu', type: 'Nguyệt', power: 0, effect: 'reflect' }
    ],
    introText: 'Ngươi đã bước vào Nguyệt Điện. Dưới ánh trăng tĩnh mịch, mọi sự nóng vội đều vô nghĩa.',
    winText: 'Tĩnh lặng và chuẩn xác. Hãy nhận lấy [Thần Ấn Tsukuyomi].'
  },
  {
    id: 'gym_susanoo',
    dexId: 'susanoo',
    realmId: 'REALM_SUSANOO',
    portalX: 18, portalY: 5,
    altarX: 11, altarY: 3,
    name: 'Susanoo-no-Mikoto',
    title: 'Thần Bão Tố • Thiên Tấn Công',
    color: '#3B82F6',
    level: 21,
    maxHp: 1650,
    atk: 52,
    def: 16,
    spd: 30,
    image: 'assets/images/susanoo.jpg',
    battleSprite: 'assets/pixel/susanoo pixel.png',
    rewardItem: 'susanoo_seal',
    defeated: false,
    passive: {
      id: 'raging_storm',
      name: 'Cuồng Phong Bão Tố',
      badge: '⚡ Môi Trường: Bão Tố',
      startMsg: '⚡ Nội tại [Cuồng Phong Bão Tố]: Tăng +30% chiêu Lôi/Phong của Susanoo (+20% chiêu Thủy của Ame) & giáng sét cuối lượt!'
    },
    moves: [
      { name: 'Gầm Thét Bão Tố', type: 'Lôi', power: 0, effect: 'buff_self', atkBoost: 12, defBoost: -2 },
      { name: 'Chém Ngang Không Trung', type: 'Vật Lý', power: 48, alwaysHit: true, effect: 'damage' },
      { name: 'Cuồng Phong Nộ Hải', type: 'Phong', power: 55, aoe: true, effect: 'damage' },
      { name: 'Thiên Lôi Kusanagi', type: 'Lôi', power: 65, effect: 'damage' }
    ],
    introText: 'GÀOOO! Kẻ phàm trần dám bước vào Đền Cuồng Phong của Susanoo ta sao? Đỡ lấy sấm sét của ta đi!',
    winText: 'Hahaha! Kiếm khí của ngươi rất sắc bén! Cầm lấy [Thần Ấn Susanoo] này đi!'
  },
  {
    id: 'gym_amaterasu',
    dexId: 'amaterasu',
    realmId: 'REALM_AMATERASU',
    portalX: 11, portalY: 4,
    altarX: 11, altarY: 3,
    name: 'Amaterasu Omikami',
    title: 'Nữ Thần Mặt Trời • Tối Cao',
    color: '#EF4444',
    level: 25,
    maxHp: 2200,
    atk: 58,
    def: 32,
    spd: 35,
    image: 'assets/images/Amaterasu.jpeg',
    battleSprite: 'assets/pixel/amaterasu pixel.png',
    rewardItem: 'amaterasu_seal',
    defeated: false,
    passive: {
      id: 'eternal_sun',
      name: 'Thái Dương Vĩnh Cửu',
      badge: '☀️ Nắng Gắt & Gương Yata',
      startMsg: '☀️ Nội tại [Thái Dương Vĩnh Cửu]: Tăng +25% chiêu Quang/Hỏa, giảm 50% chiêu Thủy & giảm 20% sát thương khi trên 50% HP!'
    },
    moves: [
      { name: 'Gương Thần Phản Chiếu', type: 'Quang', power: 0, effect: 'heal_buff', value: 220, defBoost: 6 },
      { name: 'Thái Dương Thần Quang', type: 'Quang', power: 68, aoe: true, effect: 'damage' },
      { name: 'Bình Minh Vĩnh Cửu', type: 'Hỏa', power: 75, effect: 'damage' },
      { name: 'Thiên Nhãn Soi Chiếu', type: 'Tâm Linh', power: 0, effect: 'clear_enemy_buffs' }
    ],
    introText: 'Chào mừng tới Thánh Điện Thái Dương. Muốn mở Cổng Phong Ấn trở về Nhân Giới, ngươi phải vượt qua ánh sáng tối cao của ta!',
    winText: 'Ánh sáng của hai ngươi thật ấm áp! Hãy nhận [Thần Ấn Amaterasu], cánh cổng phía Bắc ở Thánh Vực đã mở!'
  }
];

// ==========================================
// 3B. BỘ CÂU HỎI KHẢO THÍ TRƯỚC KHI ĐẤU THẦN
// ==========================================
const GOD_TRIVIA_BANK = {
  inari: [
    {
      q: 'Thần Inari Ōkami thường được miêu tả với ngoại hình và tính cách như thế nào trong dân gian?',
      options: [
        'Biến hóa đa dạng (ông lão phúc hậu vác bao gạo hoặc nữ thần dịu dàng), tính tình nhân từ, gần gũi',
        'Luôn đeo mặt nạ quỷ dữ dằn để dọa người qua đường',
        'Tính tình kiêu ngạo, chỉ tiếp đón các bậc vua chúa quyền quý',
        'Thân hình khổng lồ bằng đá, quanh năm ngủ vùi trên đỉnh núi'
      ],
      answer: 0,
      hint: 'Ngài rất gần gũi với dân lành và có thể hóa thân thành ông lão vác bao gạo hoặc nữ thần.'
    },
    {
      q: 'Tên gọi "Inari" bắt nguồn từ cụm từ cổ "Ine-nari", gắn liền với câu chuyện thần thoại nào?',
      options: [
        'Cây lúa sinh sôi trĩu hạt từ nữ thần lương thực Ukemochi và được Inari nhân giống cứu đói nhân gian',
        'Ngọn lửa bất diệt cháy trên đỉnh núi Phú Sĩ',
        'Cuộc thi nấu rượu sake giữa tám vị thần biển cả',
        'Cây anh đào nở hoa giữa mùa đông tuyết trắng'
      ],
      answer: 0,
      hint: '"Ine-nari" mang nghĩa là cây lúa đơm bông trĩu hạt.'
    },
    {
      q: 'Loài linh thú nào là sứ giả trung thành của Inari, thường ngậm vật gì ở tượng đá trước đền và cực mê món ăn nào?',
      options: [
        'Cáo trắng Kitsune — ngậm chìa khóa kho thóc hoặc cuộn kinh/ngọc quý, và cực mê đậu hũ chiên Aburaage',
        'Chồn Tanuki — ôm bình rượu sake và thích ăn bánh mochi',
        'Quạ ba chân Yatagarasu — ngậm cành đào và thích ăn quả hồng',
        'Thỏ ngọc — cầm chày giã thuốc và thích ăn dango'
      ],
      answer: 0,
      hint: 'Đôi tượng đá quàng yếm đỏ trước cổng đền chính là loài linh thú này.'
    }
  ],
  uzume: [
    {
      q: 'Ngoại hình và tính cách đặc trưng nào khiến Ame-no-Uzume luôn nổi bật giữa chư thần?',
      options: [
        'Vẻ ngoài tươi tắn, đầu quấn vòng dây leo xanh, tay cầm chuông lục lạc, tính tình lém lỉnh và cực kỳ tự tin',
        'Áo giáp đen kịt, gương mặt lạnh lùng ít nói và luôn giữ khoảng cách với mọi người',
        'Dáng vẻ u sầu, mặc kimono trắng toát và hay khóc một mình dưới trăng',
        'Thân hình vạm vỡ, râu tóc xồm xoàm và thích gầm vang như sấm'
      ],
      answer: 0,
      hint: 'Nữ thần lễ hội luôn rạng rỡ với vòng dây leo xanh trên đầu và chiếc chuông Kagura.'
    },
    {
      q: 'Để dụ Nữ Thần Mặt Trời Amaterasu bước ra khỏi hang đá, Uzume đã làm điều gì khiến 8 triệu vị thần cười vang trời?',
      options: [
        'Úp ngược một chiếc thùng gỗ làm sàn nhảy, giậm chân gõ nhịp vang dội và múa điệu hài hước đầy phóng khoáng',
        'Thổi một khúc sáo buồn da diết suốt ba ngày ba đêm',
        'Tổ chức cuộc thi đấu vật Sumo ngay trước cửa hang',
        'Dùng phép thuật biến toàn bộ đá quanh hang thành hoa anh đào'
      ],
      answer: 0,
      hint: 'Cô ấy dùng một chiếc thùng gỗ úp ngược làm bục nhảy và gõ nhịp tưng bừng.'
    },
    {
      q: 'Khi đoàn thần gặp vị thần khổng lồ mũi dài Sarutahiko đứng chặn ngã tư trời, Uzume đã xử trí ra sao?',
      options: [
        'Mạnh dạn bước ra trò chuyện vui vẻ, dùng nụ cười duyên dáng hóa giải căng thẳng rồi nên duyên vợ chồng cùng ngài',
        'Lập tức rút kiếm thách đấu tay đôi suốt bảy ngày',
        'Quay đầu bỏ chạy về báo tin cho Susanoo',
        'Dùng tiếng trống làm Sarutahiko giật mình ngã xuống biển'
      ],
      answer: 0,
      hint: 'Cô ấy dùng chính nụ cười tự tin và sự duyên dáng của mình để làm mềm lòng vị thần khổng lồ.'
    }
  ],
  tsukuyomi: [
    {
      q: 'Đặc điểm ngoại hình và tính cách nào miêu tả đúng nhất về thần Mặt Trăng Tsukuyomi?',
      options: [
        'Dáng vẻ thanh tao, khoác trường bào đêm xanh bạc, trầm lặng nhưng cực kỳ khắt khe về phép tắc',
        'Mái tóc đỏ rực như lửa, tính tình bốc đồng và thích bày trò trêu chọc',
        'Thân hình nhỏ bé như trẻ thơ, thích chia kẹo ngọt cho lữ khách',
        'Ăn mặc xuề xòa, cười nói oang oang khắp núi rừng'
      ],
      answer: 0,
      hint: 'Ngài mang vẻ đẹp thanh tú như trăng rằm nhưng lại vô cùng nguyên tắc và ghét sự cẩu thả.'
    },
    {
      q: 'Vì sao Tsukuyomi lại tức giận rút kiếm chém nữ thần lương thực Ukemochi trong một bữa tiệc?',
      options: [
        'Vì thấy Ukemochi nhả thức ăn từ miệng ra đãi khách nên cho rằng đó là hành động mất vệ sinh, thiếu tôn trọng',
        'Vì Ukemochi quên chuẩn bị rượu sake dâng lên thiên đình',
        'Vì bữa tiệc bắt đầu muộn sau lúc trăng lặn',
        'Vì Ukemochi vô tình làm vỡ chiếc gương bạc của ngài'
      ],
      answer: 0,
      hint: 'Sự nguyên tắc thái quá khiến ngài không chấp nhận cách dọn tiệc kỳ lạ từ miệng của nữ thần lương thực.'
    },
    {
      q: 'Sau biến cố với nữ thần Ukemochi, mối quan hệ giữa Mặt Trời (Amaterasu) và Mặt Trăng (Tsukuyomi) thay đổi ra sao?',
      options: [
        'Amaterasu giận dữ thề không bao giờ nhìn mặt Tsukuyomi nữa, khiến ngày và đêm vĩnh viễn tách biệt',
        'Hai vị thần cùng nhau cai quản bầu trời vào giữa trưa',
        'Tsukuyomi xin lỗi và được phong làm người giữ cửa Cao Thiên Nguyên',
        'Cả hai cùng xuống trần gian mở một tiệm bánh mochi'
      ],
      answer: 0,
      hint: 'Từ lời thề không bao giờ gặp mặt của người chị Amaterasu mà Mặt Trời và Mặt Trăng chia đôi ngày – đêm.'
    }
  ],
  susanoo: [
    {
      q: 'Ngoại hình và tính cách của Susanoo thay đổi ra sao từ khi ở Cao Thiên Nguyên đến lúc xuống trần gian?',
      options: [
        'Tóc tai bù xù như mây giông, từng ngang tàng mít ướt và hay phá phách, nhưng xuống trần lại hóa thành anh hùng hào hiệp',
        'Luôn giữ vẻ ngoài chải chuốt gọn gàng, trầm mặc ít nói từ đầu đến cuối',
        'Nhút nhát, yếu đuối và luôn trốn sau lưng chị gái Amaterasu',
        'Chỉ thích mặc lụa là gấm vóc và thưởng trà ngắm hoa suốt ngày'
      ],
      answer: 0,
      hint: 'Vị thần tóc rối như mây giông từng quậy phá trên trời nhưng rất trọng tình nghĩa khi cứu giúp dân lành.'
    },
    {
      q: 'Để cứu công chúa Kushinada-hime ở vùng Izumo, Susanoo đã đối đầu với quái vật nào?',
      options: [
        'Mãnh xà tám đầu tám đuôi Yamata-no-Orochi',
        'Cáo chín đuôi Tamamo-no-Mae',
        'Đại bàng Tengu khổng lồ núi Kurama',
        'Rùa thần bốn chân Genbu biển Bắc'
      ],
      answer: 0,
      hint: 'Con quái vật khổng lồ có tới tám cái đầu và tám cái đuôi.'
    },
    {
      q: 'Susanoo đã dùng mưu kế gì để hạ gục mãnh xà Yamata-no-Orochi và tìm thấy thanh thần kiếm Kusanagi ở đâu?',
      options: [
        'Chuốc say quái vật bằng 8 chum rượu sake mạnh, rồi tìm thấy kiếm bên trong một chiếc đuôi của nó',
        'Dùng lưới sắt trói chặt quái vật và nhặt kiếm dưới đáy sông',
        'Thi đấu vật thắng quái vật để đổi lấy thanh kiếm',
        'Gọi sấm sét đốt cháy khu rừng và đào kiếm dưới lớp tro tàn'
      ],
      answer: 0,
      hint: 'Ngài đặt 8 chum rượu sake cực mạnh cho từng cái đầu rắn uống say bí tỉ rồi rút kiếm từ đuôi nó.'
    }
  ],
  amaterasu: [
    {
      q: 'Theo thần thoại Kojiki, Nữ thần Amaterasu được sinh ra từ đâu khi đấng sáng thế Izanagi thanh tẩy cơ thể?',
      options: [
        'Từ con mắt bên trái của thần Izanagi',
        'Từ giọt nước mắt rơi xuống biển cả',
        'Từ hơi thở đầu tiên lúc bình minh',
        'Từ chiếc lược cài trên mái tóc của ngài'
      ],
      answer: 0,
      hint: 'Khi Izanagi rửa con mắt bên trái, ánh hào quang rực rỡ bùng lên và Nữ thần chào đời.'
    },
    {
      q: 'Khi quá buồn bã và tức giận trước trò quậy phá của em trai Susanoo, Amaterasu đã làm gì?',
      options: [
        'Tự nhốt mình vào hang đá Ama-no-Iwato và đẩy tảng đá lớn chặn kín cửa hang, khiến cả thế gian chìm trong bóng tối',
        'Bay lên đỉnh núi Phú Sĩ và đóng băng toàn bộ bầu trời',
        'Trao lại ngôi vị Cao Thiên Nguyên cho thần Mặt Trăng',
        'Hóa thành chim hạc trắng bay xuống trần gian ở ẩn'
      ],
      answer: 0,
      hint: 'Nữ thần đã trốn vào hang đá Ama-no-Iwato và lấp kín cửa hang.'
    },
    {
      q: 'Điều gì ở tính cách của Amaterasu cùng bảo vật gương đồng Yata no Kagami đã giúp đưa ánh sáng trở lại thế gian?',
      options: [
        'Dù uy nghiêm và hiền hậu, Nữ thần lại rất tò mò — khi hé cửa hang thấy ánh phản chiếu rực rỡ của mình trong gương Yata no Kagami, bà liền bước ra',
        'Nữ thần dùng gương Yata no Kagami bắn tia lửa làm tan chảy tảng đá chặn cửa hang',
        'Nữ thần nhìn thấy bóng của Susanoo trong gương nên mở cửa ra mắng',
        'Chiếc gương tự phát ra tiếng nhạc ru Nữ thần ngủ say'
      ],
      answer: 0,
      hint: 'Chính sự tò mò đáng yêu khi thấy hình ảnh rạng rỡ của bản thân trong gương Yata no Kagami đã kéo Nữ thần bước ra.'
    }
  ]
};

let activeTriviaSession = null;

function buildTriviaPoolForGym(gym) {
  const allowedGodIds = new Set([gym.dexId]);
  GYM_LEADERS.forEach(g => {
    if (g.defeated) allowedGodIds.add(g.dexId);
  });

  const combined = [];
  allowedGodIds.forEach(godId => {
    const bank = GOD_TRIVIA_BANK[godId] || [];
    bank.forEach(item => combined.push({ ...item, godId }));
  });

  return combined;
}

function startGodTriviaChallenge(gym) {
  resetIdleTimer();
  const pool = buildTriviaPoolForGym(gym);
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const selected = shuffled.slice(0, Math.min(3, shuffled.length));

  if (selected.length === 0) {
    startGymBattle(gym);
    return;
  }

  gameState = 'TRIVIA';
  activeTriviaSession = {
    gym,
    questions: selected,
    currentIdx: 0
  };
  window.ShintoAudio?.playSfx('ui_open');
  renderGodTriviaModal();
}

function renderGodTriviaModal() {
  const modal = document.getElementById('god-trivia-modal');
  if (!modal || !activeTriviaSession) return;

  const { gym, questions, currentIdx } = activeTriviaSession;
  const qObj = questions[currentIdx];
  const godMeta = GYM_LEADERS.find(g => g.dexId === qObj.godId) || gym;

  const progressEl = document.getElementById('trivia-progress');
  const sourceEl = document.getElementById('trivia-god-tag');
  const qTextEl = document.getElementById('trivia-question-text');
  const feedbackEl = document.getElementById('trivia-feedback');
  const optsEl = document.getElementById('trivia-options');

  if (progressEl) progressEl.textContent = `Câu ${currentIdx + 1}/${questions.length}`;
  if (sourceEl) sourceEl.textContent = `Chủ đề: ${godMeta.name}`;
  if (qTextEl) qTextEl.textContent = qObj.q;
  if (feedbackEl) {
    feedbackEl.textContent = `Trả lời đúng đủ ${questions.length} câu hỏi để mở khóa trận đấu với ${gym.name}.`;
    feedbackEl.className = 'text-xs md:text-sm text-amber-200 bg-stone-950 border border-stone-700 p-2';
  }

  if (optsEl) {
    optsEl.innerHTML = '';
    qObj.options.forEach((optText, oIdx) => {
      const btn = document.createElement('button');
      btn.className = 'w-full text-left px-3 py-2.5 bg-stone-800 hover:bg-amber-400 hover:text-stone-900 text-white font-bold border-2 border-stone-500 transition text-xs md:text-sm';
      btn.textContent = `${String.fromCharCode(65 + oIdx)}. ${optText}`;
      btn.onclick = () => submitTriviaAnswer(oIdx);
      optsEl.appendChild(btn);
    });
  }

  modal.classList.remove('hidden');
}

function submitTriviaAnswer(chosenIdx) {
  if (!activeTriviaSession) return;
  const { gym, questions, currentIdx } = activeTriviaSession;
  const qObj = questions[currentIdx];
  const feedbackEl = document.getElementById('trivia-feedback');

  if (chosenIdx === qObj.answer) {
    window.ShintoAudio?.playSfx('ui_select');
    if (currentIdx + 1 < questions.length) {
      activeTriviaSession.currentIdx++;
      renderGodTriviaModal();
    } else {
      activeTriviaSession = null;
      document.getElementById('god-trivia-modal')?.classList.add('hidden');
      gameState = 'EXPLORE';
      startGymBattle(gym);
    }
  } else {
    window.ShintoAudio?.playSfx('ui_error');
    if (feedbackEl) {
      feedbackEl.textContent = `❌ Chưa chính xác! Gợi ý: ${qObj.hint}`;
      feedbackEl.className = 'text-xs md:text-sm text-rose-300 bg-rose-950/70 border border-rose-500 p-2 font-bold';
    }
  }
}

function cancelGodTrivia() {
  window.ShintoAudio?.playSfx('ui_close', { volume: 0.5 });
  activeTriviaSession = null;
  document.getElementById('god-trivia-modal')?.classList.add('hidden');
  gameState = 'EXPLORE';
  drawGame();
}

// ==========================================
// 4. 15 NPC KỂ CHUYỆN THẦN THOẠI (3 NPC MỖI LÃNH ĐỊA)
// ==========================================
const STORY_NPCS = [
  // --- 1. LÃNH ĐỊA INARI ---
  {
    id: 'npc_inari_fox',
    realmId: 'REALM_INARI',
    relatedGodId: 'inari',
    name: 'Tiểu Hồ Ly Mê Đậu Hũ 🦊',
    x: 9, y: 14,
    furColor: '#F59E0B',
    accentColor: '#DC2626',
    talked: false,
    secretLore: '📜 Giai thoại: Tên "Inari" bắt nguồn từ "Ine-nari" (cây lúa trĩu hạt). Lúa gạo nảy mầm từ nữ thần lương thực Ukemochi và được Inari nhân giống cứu đói nhân gian; cáo trắng Kitsune làm sứ giả ngậm chìa khóa kho thóc, cuộn kinh và cực mê đậu hũ chiên Aburaage.',
    storyLines: [
      { speaker: 'Tiểu Hồ Ly 🦊', text: 'Khịt khịt... Cậu có mang theo đậu hũ chiên Aburaage không? Ngày xưa thần Inari đã nâng niu từng hạt lúa nảy mầm từ nữ thần lương thực Ukemochi để cứu đói nhân gian đấy!' },
      { speaker: 'Tiểu Hồ Ly 🦊', text: 'Chữ "Inari" cũng bắt nguồn từ cụm từ cổ "Ine-nari", nghĩa là cây lúa sinh sôi đơm bông trĩu hạt! Còn tụi cáo trắng Kitsune bọn tôi làm sứ giả, tượng đá trước đền thường ngậm chìa khóa kho thóc hoặc cuộn kinh quý — cơ mà hễ thấy đĩa đậu hũ chiên là tụi tôi quên mất giờ về!' },
      { speaker: 'Ame 🎀', text: 'Đậu hũ chiên ngọt thì Ame ăn được chứ bảo hóa phép thức ăn từ miệng như bà Ukemochi thì thôi xin kiếu!' }
    ],
    giftItem: { id: 'dango', name: 'Bánh Dango Mật Ong', type: 'heal', amount: 180, count: 1, desc: 'Hồi phục 180 HP cho linh thể được chọn.' },
    giftText: '🎁 Tiểu Hồ Ly tặng bạn 1 [Bánh Dango Mật Ong] và mở khóa Giai Thoại Bí Mật trong Yōkaidex!'
  },
  {
    id: 'npc_inari_farmer',
    realmId: 'REALM_INARI',
    relatedGodId: 'inari',
    name: 'Lão Nông Giữ Cổng Torii 🌾',
    x: 13, y: 14,
    furColor: '#CA8A04',
    accentColor: '#15803D',
    talked: false,
    secretLore: '📜 Nhân dạng: Thần Inari biến hóa muôn hình vạn trạng — khi là ông lão râu bạc phúc hậu vác bao gạo, khi là nữ thần dịu dàng, tính tình nhân từ và gần gũi với người lao động.',
    storyLines: [
      { speaker: 'Lão Nông Giữ Cổng 🌾', text: 'Người ta hay hỏi thần Inari trông như thế nào. Thực ra ngài biến hóa đa dạng lắm: lúc là một ông lão râu bạc phúc hậu vác bao gạo trên vai, lúc lại hóa thành một vị nữ thần dịu dàng, thanh nhã.' },
      { speaker: 'Lão Nông Giữ Cổng 🌾', text: 'Dù hiện thân ra sao, tính tình ngài vẫn luôn nhân từ, bao dung và cực kỳ gần gũi với dân lành, luôn trân trọng từng giọt mồ hôi của người lao động.' },
      { speaker: 'Ame 🎀', text: 'Một vị thần vừa ấm áp vừa dễ gần như vậy hèn chi đi đâu cũng thấy người dân lập đền thờ!' }
    ],
    giftItem: { id: 'ofuda', name: 'Lá Bùa Ofuda', type: 'catch', count: 2, desc: 'Ném ra để thu phục Yokai/Kami hoang dã vào đội hình.' },
    giftText: '🎁 Lão Nông tặng bạn 2 [Lá Bùa Ofuda] và mở khóa Giai Thoại Bí Mật trong Yōkaidex!'
  },
  {
    id: 'npc_inari_weaver',
    realmId: 'REALM_INARI',
    relatedGodId: 'inari',
    name: 'Miko Quàng Yếm Đỏ 🧣',
    x: 9, y: 12,
    furColor: '#FDE68A',
    accentColor: '#B91C1C',
    talked: false,
    secretLore: '📜 Tín ngưỡng: Hàng ngàn cổng Torii đỏ son ở đền Inari là lễ vật tạ ơn của nông dân, thợ rèn và thương nhân khi mùa màng bội thu, công việc hanh thông.',
    storyLines: [
      { speaker: 'Miko Quàng Yếm Đỏ 🧣', text: 'Có lần thần Inari giả làm một ông lão bán bánh gạo rách rưới để thử lòng người: gã thương nhân giàu có xua đuổi ngài liền bị chim trắng bay mất hết kho thóc, còn bác nông dân nghèo chia nửa chiếc bánh lại được ngài ban cho mùa màng bội thu suốt đời.' },
      { speaker: 'Miko Quàng Yếm Đỏ 🧣', text: 'Đôi tượng cáo đá trước Chính Điện cũng được người dân quàng yếm đỏ tươi để cảm ơn sự che chở của ngài đấy!' },
      { speaker: 'Ame 🎀', text: 'Đúng là ở hiền gặp lành! Sẵn sàng bước lên bệ thờ gặp thần Inari chưa cậu?' }
    ],
    giftItem: { id: 'dango', name: 'Bánh Dango Mật Ong', type: 'heal', amount: 180, count: 1, desc: 'Hồi phục 180 HP cho linh thể được chọn.' },
    giftText: '🎁 Miko Quàng Yếm Đỏ tặng bạn 1 [Bánh Dango Mật Ong]!'
  },

  // --- 2. LÃNH ĐỊA UZUME ---
  {
    id: 'npc_uzume_tanuki',
    realmId: 'REALM_UZUME',
    relatedGodId: 'uzume',
    name: 'Chú Chồn Tanuki Ôm Trống 🦝',
    x: 9, y: 14,
    furColor: '#92400E',
    accentColor: '#EC4899',
    talked: false,
    secretLore: '📜 Giai thoại: Uzume từng úp ngược thùng gỗ nhảy điệu Kagura hài hước khiến 8 triệu vị thần cười vang lừa Nữ Thần Mặt Trời mở cửa hang, và dùng nụ cười thu phục thần khổng lồ Sarutahiko.',
    storyLines: [
      { speaker: 'Chú Chồn Tanuki 🦝', text: 'Bùm bùm! Hồi xưa khi Nữ Thần Mặt Trời trốn trong hang đá khiến cả thế giới tối om, chính thần Uzume đã úp ngược một chiếc thùng gỗ làm sàn nhảy, giậm chân gõ nhịp vang dội như sấm!' },
      { speaker: 'Chú Chồn Tanuki 🦝', text: 'Điệu múa của cô ấy vừa sôi động phóng khoáng vừa hài hước tới mức 8 triệu vị thần cười nghiêng ngả rung chuyển cả thiên đình, làm Amaterasu tò mò hé cửa hang ra xem!' },
      { speaker: 'Ame 🎀', text: 'Dùng tiếng cười đánh bại bóng tối đúng chuẩn phong cách của Ame luôn!' }
    ],
    giftItem: { id: 'ofuda', name: 'Lá Bùa Ofuda', type: 'catch', count: 2, desc: 'Ném ra để thu phục Yokai/Kami hoang dã vào đội hình.' },
    giftText: '🎁 Chú Chồn Tanuki tặng bạn 2 [Lá Bùa Ofuda] và mở khóa Giai Thoại Bí Mật trong Yōkaidex!'
  },
  {
    id: 'npc_uzume_dancer',
    realmId: 'REALM_UZUME',
    relatedGodId: 'uzume',
    name: 'Miko Cầm Chuông Kagura 🎐',
    x: 13, y: 14,
    furColor: '#F472B6',
    accentColor: '#76134B',
    talked: false,
    secretLore: '📜 Di sản: Ame-no-Uzume luôn tươi tắn, đầu quấn vòng dây leo xanh, tay lắc chuông lục lạc Kagura với tính cách lém lỉnh, tự tin và tràn đầy sức sống.',
    storyLines: [
      { speaker: 'Miko Cầm Chuông 🎐', text: 'Cậu dễ dàng nhận ra thần Uzume ngay từ ánh nhìn đầu tiên: dáng vẻ lúc nào cũng tươi tắn rạng rỡ, đầu quấn vòng dây leo xanh mướt, tay lắc chùm chuông lục lạc leng keng!' },
      { speaker: 'Miko Cầm Chuông 🎐', text: 'Tính cách của ngài thì lém lỉnh, phóng khoáng và cực kỳ tự tin — không bao giờ biết e dè hay u sầu trước bất kỳ tình huống nào.' },
      { speaker: 'Ame 🎀', text: 'Nghe miêu tả thôi đã thấy tràn đầy năng lượng lễ hội rồi!' }
    ],
    giftItem: { id: 'dango', name: 'Bánh Dango Mật Ong', type: 'heal', amount: 180, count: 1, desc: 'Hồi phục 180 HP cho linh thể được chọn.' },
    giftText: '🎁 Miko Cầm Chuông tặng bạn 1 [Bánh Dango Mật Ong] và mở khóa Giai Thoại Bí Mật trong Yōkaidex!'
  },
  {
    id: 'npc_uzume_mask',
    realmId: 'REALM_UZUME',
    relatedGodId: 'uzume',
    name: 'Nghệ Nhân Mặt Nạ Lễ Hội 🎭',
    x: 9, y: 12,
    furColor: '#FBBF24',
    accentColor: '#9D174D',
    talked: false,
    secretLore: '📜 Giai thoại: Khi thần khổng lồ Sarutahiko đứng chặn ngã tư trời, Uzume đã bước ra trò chuyện vui vẻ, dùng sự duyên dáng hóa giải căng thẳng và nên duyên vợ chồng cùng ngài.',
    storyLines: [
      { speaker: 'Nghệ Nhân Mặt Nạ 🎭', text: 'Có lần đoàn thần chạm trán vị thần khổng lồ mũi dài Sarutahiko đứng chặn ngay ngã tư trời, ánh mắt rực lửa khiến ai nấy đều run sợ.' },
      { speaker: 'Nghệ Nhân Mặt Nạ 🎭', text: 'Chỉ riêng Uzume mạnh dạn bước ra trò chuyện vui vẻ, dùng nụ cười duyên dáng hóa giải hết căng thẳng — kết quả là ông khổng lồ đổ gục trước sự hoạt bát của cô ấy và hai người nên duyên vợ chồng luôn!' },
      { speaker: 'Ame 🎀', text: 'Đỉnh thật sự! Sự duyên dáng đúng là vũ khí lợi hại nhất!' }
    ],
    giftItem: { id: 'dango', name: 'Bánh Dango Mật Ong', type: 'heal', amount: 180, count: 1, desc: 'Hồi phục 180 HP cho linh thể được chọn.' },
    giftText: '🎁 Nghệ Nhân Mặt Nạ tặng bạn 1 [Bánh Dango Mật Ong]!'
  },

  // --- 3. LÃNH ĐỊA TSUKUYOMI ---
  {
    id: 'npc_tsukuyomi_rabbit',
    realmId: 'REALM_TSUKUYOMI',
    relatedGodId: 'tsukuyomi',
    name: 'Thỏ Ngọc Giã Bánh Mochi 🐇',
    x: 9, y: 14,
    furColor: '#F8FAFC',
    accentColor: '#7C3AED',
    talked: false,
    secretLore: '📜 Giai thoại: Vì thấy nữ thần Ukemochi nhả thức ăn từ miệng ra đãi khách nên Tsukuyomi cho là mất vệ sinh, thiếu tôn trọng và rút kiếm chém bà; Amaterasu giận dữ thề không nhìn mặt em trai nữa, chia đôi ngày và đêm.',
    storyLines: [
      { speaker: 'Thỏ Ngọc 🐇', text: 'Chuyện buồn nhất ở Nguyệt Điện này là mối bất hòa giữa thần Tsukuyomi và chị gái Amaterasu. Lần nọ ngài thay chị dự tiệc của nữ thần lương thực Ukemochi.' },
      { speaker: 'Thỏ Ngọc 🐇', text: 'Thấy chủ nhà quay đầu nhả cơm, cá và thú rừng từ trong miệng ra đãi khách, ngài cho rằng quá mất vệ sinh và thiếu tôn trọng nên rút kiếm chém luôn! Amaterasu biết tin liền giận dữ thề không bao giờ nhìn mặt em trai nữa — từ đó Mặt Trời và Mặt Trăng mãi chia đôi ngày và đêm!' },
      { speaker: 'Ame 🎀', text: 'Hóa ra đằng sau vẻ lạnh lùng của ngài Tsukuyomi lại là một biến cố như vậy...' }
    ],
    giftItem: { id: 'dango', name: 'Bánh Dango Mật Ong', type: 'heal', amount: 180, count: 1, desc: 'Hồi phục 180 HP cho linh thể được chọn.' },
    giftText: '🎁 Thỏ Ngọc tặng bạn 1 [Bánh Dango Mật Ong] và mở khóa Giai Thoại Bí Mật trong Yōkaidex!'
  },
  {
    id: 'npc_tsukuyomi_tide',
    realmId: 'REALM_TSUKUYOMI',
    relatedGodId: 'tsukuyomi',
    name: 'Linh Hồn Thủy Triều Đêm 🌊',
    x: 13, y: 14,
    furColor: '#38BDF8',
    accentColor: '#1E1B4B',
    talked: false,
    secretLore: '📜 Tính cách: Tsukuyomi có dáng vẻ thanh tao, khoác trường bào đêm xanh bạc, trầm lặng nhưng cực kỳ khắt khe về phép tắc và trật tự.',
    storyLines: [
      { speaker: 'Linh Hồn Thủy Triều 🌊', text: 'Ngài Tsukuyomi mang dáng vẻ thanh tao tuyệt mỹ, khoác tấm trường bào đêm màu xanh thẫm ánh bạc tựa ánh trăng rằm soi xuống mặt hồ tĩnh lặng.' },
      { speaker: 'Linh Hồn Thủy Triều 🌊', text: 'Nhưng đừng để vẻ trầm lặng ít nói ấy đánh lừa: ngài thuộc tuýp cực kỳ nguyên tắc, khắt khe về lễ nghi phép tắc và ghét nhất sự cẩu thả, bừa bộn.' },
      { speaker: 'Ame 🎀', text: 'Nghe giống mấy anh hội trưởng hội học sinh nghiêm khắc ghê, tụi mình nhớ giữ lễ phép khi gặp ngài nhé!' }
    ],
    giftItem: { id: 'ofuda', name: 'Lá Bùa Ofuda', type: 'catch', count: 2, desc: 'Ném ra để thu phục Yokai/Kami hoang dã vào đội hình.' },
    giftText: '🎁 Linh Hồn Thủy Triều tặng bạn 2 [Lá Bùa Ofuda] và mở khóa Giai Thoại Bí Mật trong Yōkaidex!'
  },
  {
    id: 'npc_tsukuyomi_owl',
    realmId: 'REALM_TSUKUYOMI',
    relatedGodId: 'tsukuyomi',
    name: 'Cú Đêm Rừng Trúc 🦉',
    x: 9, y: 12,
    furColor: '#94A3B8',
    accentColor: '#312E81',
    talked: false,
    secretLore: '📜 Nguồn gốc: Tsukuyomi ra đời từ con mắt bên phải của đấng sáng thế Izanagi và cai quản bầu trời đêm cùng nhịp thủy triều.',
    storyLines: [
      { speaker: 'Cú Đêm Rừng Trúc 🦉', text: 'Cậu có biết không, khi đấng sáng thế Izanagi thanh tẩy đôi mắt, Amaterasu sinh ra từ mắt trái rực nắng, còn Tsukuyomi chào đời từ con mắt bên phải dịu ánh trăng bạc.' },
      { speaker: 'Cú Đêm Rừng Trúc 🦉', text: 'Mỗi hoàng hôn ngài đều tự tay lau chiếc gương trăng cho sáng bóng không một hạt bụi rồi mới lặng lẽ bước lên bầu trời đêm.' },
      { speaker: 'Ame 🎀', text: 'Tỉ mỉ đến từng hạt bụi luôn! Đúng chuẩn vị thần cầu toàn nhất Linh Giới rồi!' }
    ],
    giftItem: { id: 'dango', name: 'Bánh Dango Mật Ong', type: 'heal', amount: 180, count: 1, desc: 'Hồi phục 180 HP cho linh thể được chọn.' },
    giftText: '🎁 Cú Đêm Rừng Trúc tặng bạn 1 [Bánh Dango Mật Ong]!'
  },

  // --- 4. LÃNH ĐỊA SUSANOO ---
  {
    id: 'npc_susanoo_tengu',
    realmId: 'REALM_SUSANOO',
    relatedGodId: 'susanoo',
    name: 'Quạ Đen Tengu Tập Sự 👺',
    x: 9, y: 14,
    furColor: '#1E293B',
    accentColor: '#DC2626',
    talked: false,
    secretLore: '📜 Tính cách: Susanoo tóc tai bù xù như mây giông, hồi trẻ ngang tàng, mít ướt và hay phá phách trên thiên đình, nhưng khi xuống trần gian lại trở thành vị anh hùng hào hiệp bảo vệ con người.',
    storyLines: [
      { speaker: 'Quạ Đen Tengu 👺', text: 'Suỵt, kể nhỏ thôi! Ngài Susanoo tóc tai bù xù như mây giông, hồi trên thiên đình tính tình ngang tàng hay phá phách lắm — thậm chí lúc mới sinh dù mọc râu dài rồi vẫn mít ướt khóc đòi mẹ Izanami đến cạn khô cả sông suối!' },
      { speaker: 'Quạ Đen Tengu 👺', text: 'Ấy thế mà khi bị đày xuống trần gian, ngài lại lột xác hoàn toàn thành một vị anh hùng hào hiệp, trượng nghĩa, luôn xả thân bảo vệ con người!' },
      { speaker: 'Ame 🎀', text: 'Phụt—! Ông chú Susanoo hồi bé mít ướt à?! Vào đền đừng nhắc chuyện đó kẻo chú ấy nổi bão đấy!' }
    ],
    giftItem: { id: 'ofuda', name: 'Lá Bùa Ofuda', type: 'catch', count: 2, desc: 'Ném ra để thu phục Yokai/Kami hoang dã vào đội hình.' },
    giftText: '🎁 Quạ Đen Tengu tặng bạn 2 [Lá Bùa Ofuda] và mở khóa Giai Thoại Bí Mật trong Yōkaidex!'
  },
  {
    id: 'npc_susanoo_mariner',
    realmId: 'REALM_SUSANOO',
    relatedGodId: 'susanoo',
    name: 'Thủy Thủ Đảo Bão Tố ⚓',
    x: 13, y: 14,
    furColor: '#0284C7',
    accentColor: '#FACC15',
    talked: false,
    secretLore: '📜 Huyền thoại: Tại vùng Izumo, Susanoo đã chuốc say mãnh xà tám đầu tám đuôi Yamata-no-Orochi bằng 8 chum rượu sake để cứu công chúa Kushinada-hime, rồi rút thanh thần kiếm Kusanagi từ đuôi con quái vật.',
    storyLines: [
      { speaker: 'Thủy Thủ Đảo Bão Tố ⚓', text: 'Ở vùng Izumo từng xuất hiện con mãnh xà khổng lồ tám đầu tám đuôi Yamata-no-Orochi đòi ăn thịt công chúa Kushinada-hime. Để cứu nàng, Susanoo đã bày một mưu kế cực kỳ thông minh!' },
      { speaker: 'Thủy Thủ Đảo Bão Tố ⚓', text: 'Ngài sai nấu 8 chum rượu sake cực mạnh đặt sau 8 cánh cổng; cả 8 cái đầu rắn thò vào uống say bí tỉ rồi ngủ gục, nhờ vậy ngài vung kiếm hạ gục nó và tìm thấy thanh thần kiếm Kusanagi giấu bên trong một chiếc đuôi!' },
      { speaker: 'Ame 🎀', text: 'Vừa dũng mãnh vừa mưu trí — dùng 8 chum rượu hạ rắn tám đầu đúng là bậc thầy!' }
    ],
    giftItem: { id: 'dango', name: 'Bánh Dango Mật Ong', type: 'heal', amount: 180, count: 1, desc: 'Hồi phục 180 HP cho linh thể được chọn.' },
    giftText: '🎁 Thủy Thủ Đảo Bão Tố tặng bạn 1 [Bánh Dango Mật Ong] và mở khóa Giai Thoại Bí Mật trong Yōkaidex!'
  },
  {
    id: 'npc_susanoo_smith',
    realmId: 'REALM_SUSANOO',
    relatedGodId: 'susanoo',
    name: 'Thợ Rèn Lưỡi Kiếm Gió ⚔️',
    x: 9, y: 12,
    furColor: '#64748B',
    accentColor: '#1D4ED8',
    talked: false,
    secretLore: '📜 Giai thoại: Sau khi đoạt được thần kiếm Kusanagi, Susanoo đã dâng thanh kiếm cho chị gái Amaterasu để làm hòa và cưới công chúa Kushinada-hime.',
    storyLines: [
      { speaker: 'Thợ Rèn Lưỡi Kiếm Gió ⚔️', text: 'Dù bề ngoài hầm hố và giọng nói vang như sấm rền, Susanoo lại là người rất trọng tình cảm gia đình.' },
      { speaker: 'Thợ Rèn Lưỡi Kiếm Gió ⚔️', text: 'Sau khi rút được thanh thần kiếm Kusanagi từ đuôi rắn, ngài đã trân trọng gửi dâng bảo vật ấy lên chị gái Amaterasu để chuộc lỗi năm xưa, rồi cùng công chúa Kushinada-hime xây dựng cuộc sống bình yên ở Izumo.' },
      { speaker: 'Ame 🎀', text: 'Đúng kiểu ngoài lạnh trong nóng! Vào gặp chú ấy thôi cậu ơi!' }
    ],
    giftItem: { id: 'dango', name: 'Bánh Dango Mật Ong', type: 'heal', amount: 180, count: 1, desc: 'Hồi phục 180 HP cho linh thể được chọn.' },
    giftText: '🎁 Thợ Rèn Lưỡi Kiếm Gió tặng bạn 1 [Bánh Dango Mật Ong]!'
  },

  // --- 5. LÃNH ĐỊA AMATERASU ---
  {
    id: 'npc_amaterasu_crow',
    realmId: 'REALM_AMATERASU',
    relatedGodId: 'amaterasu',
    name: 'Quạ Ba Chân Yatagarasu 🐦‍⬛',
    x: 9, y: 14,
    furColor: '#0F172A',
    accentColor: '#FACC15',
    talked: false,
    secretLore: '📜 Giai thoại: Khi Amaterasu tủi thân tự nhốt mình vào hang đá Ama-no-Iwato và đẩy tảng đá chặn kín cửa hang khiến thế giới chìm vào bóng tối, chiếc gương đồng bát giác Yata no Kagami đã phản chiếu ánh sáng rực rỡ dẫn lối Nữ Thần bước ra.',
    storyLines: [
      { speaker: 'Quạ Ba Chân Yatagarasu 🐦‍⬛', text: 'Ngày xưa, vì quá tủi thân và giận dữ trước những trò phá phách của em trai Susanoo, Nữ Thần Amaterasu đã trốn vào hang đá Ama-no-Iwato rồi đẩy tảng đá khổng lồ chặn kín cửa hang, khiến cả thế gian chìm trong bóng tối vĩnh cửu.' },
      { speaker: 'Quạ Ba Chân Yatagarasu 🐦‍⬛', text: 'Chư thần phải rèn chiếc gương đồng bát giác Yata no Kagami treo trước cửa hang. Khi Nữ Thần hé cửa tò mò nhìn ra, ánh phản chiếu rực rỡ của chính mình trong gương đã thu hút bà bước ra, mang ánh nắng trở lại nhân gian!' },
      { speaker: 'Ame 🎀', text: 'Tự nhốt mình trong bóng tối một mình cô đơn lắm... May mà có chiếc gương Yata no Kagami dẫn lối!' }
    ],
    giftItem: { id: 'dango', name: 'Bánh Dango Mật Ong', type: 'heal', amount: 180, count: 2, desc: 'Hồi phục 180 HP cho linh thể được chọn.' },
    giftText: '🎁 Quạ Ba Chân Yatagarasu tặng bạn 2 [Bánh Dango Mật Ong] và mở khóa Giai Thoại Bí Mật trong Yōkaidex!'
  },
  {
    id: 'npc_amaterasu_sunbeam',
    realmId: 'REALM_AMATERASU',
    relatedGodId: 'amaterasu',
    name: 'Sứ Giả Bình Minh ☀️',
    x: 13, y: 14,
    furColor: '#FACC15',
    accentColor: '#DC2626',
    talked: false,
    secretLore: '📜 Nhân dạng & Tính cách: Amaterasu khoác y phục trắng viền vàng rực rỡ, mái tóc đen tỏa nắng ấm; tính tình hiền hậu, bao dung nhưng cũng rất tò mò.',
    storyLines: [
      { speaker: 'Sứ Giả Bình Minh ☀️', text: 'Nữ Thần Amaterasu khoác bộ y phục trắng tinh khôi viền vàng óng ả, mái tóc đen dài tỏa ánh nắng ban mai dịu dàng mà uy nghiêm.' },
      { speaker: 'Sứ Giả Bình Minh ☀️', text: 'Dù là đấng tối cao trị vì Cao Thiên Nguyên với trái tim hiền hậu bao dung, Nữ Thần lại có nét tính cách rất đáng yêu: cực kỳ tò mò trước những điều mới mẻ!' },
      { speaker: 'Ame 🎀', text: 'Bảo sao nghe tiếng cười ngoài hang đá là Nữ Thần tò mò hé cửa nhìn liền!' }
    ],
    giftItem: { id: 'ofuda', name: 'Lá Bùa Ofuda', type: 'catch', count: 2, desc: 'Ném ra để thu phục Yokai/Kami hoang dã vào đội hình.' },
    giftText: '🎁 Sứ Giả Bình Minh tặng bạn 2 [Lá Bùa Ofuda] và mở khóa Giai Thoại Bí Mật trong Yōkaidex!'
  },
  {
    id: 'npc_amaterasu_cloud',
    realmId: 'REALM_AMATERASU',
    relatedGodId: 'amaterasu',
    name: 'Mây Trắng Đỉnh Thiên Sơn ☁️',
    x: 9, y: 12,
    furColor: '#F8FAFC',
    accentColor: '#F59E0B',
    talked: false,
    secretLore: '📜 Nguồn gốc: Theo thần thoại Kojiki, Amaterasu ra đời từ con mắt bên trái của đấng sáng thế Izanagi khi ngài thanh tẩy cơ thể.',
    storyLines: [
      { speaker: 'Mây Trắng Đỉnh Thiên Sơn ☁️', text: 'Theo cổ thư Kojiki kể lại, khi đấng sáng thế Izanagi thực hiện nghi lễ thanh tẩy dưới dòng suối và rửa con mắt bên trái của mình...' },
      { speaker: 'Mây Trắng Đỉnh Thiên Sơn ☁️', text: '...một luồng hào quang chói lòa rực rỡ đã bùng lên chiếu sáng cả trời đất, và Nữ Thần Amaterasu Ōmikami chào đời từ chính ánh sáng ấy!' },
      { speaker: 'Ame 🎀', text: 'Sinh ra từ con mắt bên trái tỏa nắng của đấng sáng thế — ngầu thật sự! Tụi mình sẵn sàng rồi chứ cậu?' }
    ],
    giftItem: { id: 'dango', name: 'Bánh Dango Mật Ong', type: 'heal', amount: 180, count: 1, desc: 'Hồi phục 180 HP cho linh thể được chọn.' },
    giftText: '🎁 Mây Trắng Đỉnh Thiên Sơn tặng bạn 1 [Bánh Dango Mật Ong]!'
  }
];

function getUnlockedLoreIds() {
  return JSON.parse(localStorage.getItem(UNLOCKED_LORE_KEY) || '[]');
}

function unlockGodSecretLore(godId) {
  if (!godId) return;
  const list = getUnlockedLoreIds();
  if (!list.includes(godId)) {
    list.push(godId);
    localStorage.setItem(UNLOCKED_LORE_KEY, JSON.stringify(list));
  }
}

// ==========================================
// 5. KIẾN TRÚC MAP KHỞI ĐẦU (17x15) & ĐA LÃNH ĐỊA (WORLD_MAPS)
// ==========================================
const realShrineMap = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1,  1, 1, 1, 1, 1, 1, 1, 1],
  [1, 1, 0, 0, 0, 0, 0, 0, 16, 0, 0, 0, 0, 0, 0, 1, 1],
  [1, 0, 0, 0, 0, 0, 0, 0, 0,  0, 0, 0, 0, 0, 0, 0, 1],
  [1, 0, 0, 0, 0, 0, 1, 1, 1,  1, 1, 0, 0, 0, 0, 0, 1],
  [1, 0, 0, 0, 0, 0, 1, 1, 1,  1, 1, 0, 0, 0, 0, 0, 1],
  [1, 0, 0, 0, 0, 4, 10, 0, 9, 0, 10, 4, 0, 0, 0, 0, 1],
  [1, 0, 0, 0, 0, 0, 0, 0, 17, 0, 0, 0, 0, 0, 0, 0, 1],
  [1, 0, 0, 0, 8, 0, 0, 0, 17, 0, 0, 0, 15, 0, 0, 0, 1],
  [1, 0, 0, 0, 0, 0, 4, 0, 17, 0, 4, 0, 0, 0, 0, 0, 1],
  [1, 1, 0, 0, 0, 0, 0, 0, 17, 0, 0, 0, 0, 0, 0, 1, 1],
  [1, 1, 1, 1, 1, 1, 1, 3, 14, 3, 1, 1, 1, 1, 1, 1, 1],
  [1, 1, 1, 1, 1, 1, 0, 0, 17, 0, 0, 1, 1, 1, 1, 1, 1],
  [1, 1, 1, 1, 1, 1, 0, 0, 17, 0, 0, 1, 1, 1, 1, 1, 1],
  [1, 1, 1, 1, 1, 1, 0, 0, 17, 0, 0, 1, 1, 1, 1, 1, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1,  1, 1, 1, 1, 1, 1, 1, 1]
];

function generateSpiritHubMap() {
  const rows = 18, cols = 23;
  const map = Array.from({ length: rows }, () => Array(cols).fill(0));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r === 0 || r === rows - 1 || c === 0 || c === cols - 1) map[r][c] = 1;
    }
  }

  map[1][10] = 3; map[1][11] = 3; map[1][12] = 3;
  map[2][9] = 4; map[2][13] = 4;

  map[10][11] = 9;
  map[11][9] = 8;
  map[11][13] = 7;
  map[14][9] = 4; map[14][13] = 4;

  GYM_LEADERS.forEach(gym => {
    map[gym.portalY][gym.portalX - 1] = 1;
    map[gym.portalY][gym.portalX] = 5;
    map[gym.portalY][gym.portalX + 1] = 1;
  });

  return map;
}

function generateGodRealmMap(realmId) {
  const rows = 20, cols = 23;
  const map = Array.from({ length: rows }, () => Array(cols).fill(0));

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r === 0 || r === rows - 1 || c === 0 || c === cols - 1) map[r][c] = 1;
    }
  }

  for (let r = 1; r <= 2; r++) {
    for (let c = 9; c <= 13; c++) map[r][c] = 1;
  }

  map[3][8] = 4;
  map[3][9] = 10;
  map[3][13] = 10;
  map[3][14] = 4;

  map[5][9] = 9;

  map[18][11] = 6;
  map[16][9] = 8;
  map[16][13] = 7;

  if (realmId === 'REALM_INARI') {
    for (let r = 7; r <= 12; r++) map[r][11] = 11;
    for (let r = 7; r <= 13; r++) {
      for (let c = 3; c <= 8; c++) map[r][c] = 2;
      for (let c = 14; c <= 19; c++) map[r][c] = 2;
    }
    map[7][10] = 10; map[7][12] = 10;
  } else if (realmId === 'REALM_UZUME') {
    map[6][9] = 12; map[6][13] = 12;
    map[8][7] = 4; map[8][15] = 4;
    map[12][7] = 4; map[12][15] = 4;
    for (let r = 8; r <= 13; r++) {
      for (let c = 3; c <= 6; c++) map[r][c] = 2;
      for (let c = 16; c <= 19; c++) map[r][c] = 2;
    }
  } else if (realmId === 'REALM_TSUKUYOMI') {
    for (let r = 8; r <= 11; r++) {
      for (let c = 4; c <= 7; c++) map[r][c] = 13;
      for (let c = 15; c <= 18; c++) map[r][c] = 13;
    }
    for (let r = 12; r <= 14; r++) {
      for (let c = 3; c <= 8; c++) map[r][c] = 2;
      for (let c = 14; c <= 19; c++) map[r][c] = 2;
    }
    map[7][5] = 4; map[7][17] = 4;
  } else if (realmId === 'REALM_SUSANOO') {
    for (let r = 1; r <= 18; r++) {
      for (let c = 1; c <= 3; c++) map[r][c] = 13;
      for (let c = 19; c <= 21; c++) map[r][c] = 13;
    }
    for (let r = 7; r <= 13; r++) {
      for (let c = 5; c <= 8; c++) map[r][c] = 2;
      for (let c = 14; c <= 17; c++) map[r][c] = 2;
    }
  } else if (realmId === 'REALM_AMATERASU') {
    for (let r = 1; r <= 18; r++) {
      for (let c = 1; c <= 3; c++) map[r][c] = 13;
      for (let c = 19; c <= 21; c++) map[r][c] = 13;
    }
    for (let r = 7; r <= 13; r++) {
      for (let c = 5; c <= 8; c++) map[r][c] = 2;
      for (let c = 14; c <= 17; c++) map[r][c] = 2;
    }
  }

  return map;
}

const WORLD_MAPS = {
  REAL: {
    name: 'Đền Cổ Trần Gian',
    theme: 'ANCIENT',
    floorColor: '#D5D3BA',
    pathColor: '#E7B9AA',
    wallColor: '#726867',
    wallAccent: '#649E8F',
    grassColor: '#649E8F',
    grassBlade: '#E7B9AA',
    haidenRoof: '#726867',
    haidenWood: '#BD706A',
    haidenTrim: '#D5D3BA',
    lanternGlow: '#E7B9AA',
    statueType: 'komainu',
    envDesc: 'Ngôi đền cổ phủ rêu xanh ẩn mình giữa rừng tuyết tùng lúc hoàng hôn. Hãy đi qua Cổng Torii đá ở lối vào và tiến tới Chính Điện Haiden nằm ở chính giữa khuôn viên.',
    specialtyText: 'Không có Yokai hoang dã',
    levelRange: [1, 1],
    yokaiWeights: {},
    map: realShrineMap
  },
  SPIRIT: {
    name: 'Thánh Vực Trung Tâm',
    theme: 'HUB',
    floorColor: '#cdede2',
    pathColor: '#83d8c1',
    wallColor: '#2dadb1',
    wallAccent: '#76134b',
    grassColor: '#2dadb1',
    grassBlade: '#cdede2',
    haidenRoof: '#76134b',
    haidenWood: '#e43b50',
    haidenTrim: '#cdede2',
    lanternGlow: '#e43b50',
    statueType: 'komainu',
    envDesc: 'Giao lộ linh khí an toàn kết nối 5 Lãnh Địa Thần Thoại qua 5 Cổng Torii Ngũ Sắc.',
    specialtyText: 'Khu vực an toàn (5 Cổng Lãnh Địa)',
    levelRange: [5, 5],
    yokaiWeights: {},
    map: generateSpiritHubMap()
  },
  REALM_INARI: {
    name: 'Cánh Đồng Lúa Hoàng Kim',
    theme: 'INARI',
    floorColor: '#A16207',
    pathColor: '#FDE68A',
    wallColor: '#78350F',
    wallAccent: '#DC2626',
    grassColor: '#EAB308',
    grassBlade: '#16A34A',
    haidenRoof: '#991B1B',
    haidenWood: '#D97706',
    haidenTrim: '#FEF08A',
    lanternGlow: '#FACC15',
    statueType: 'kitsune',
    envDesc: 'Lối đi Senbon Torii đỏ rực xuyên qua cánh đồng lúa chín vàng óng của thần Inari Ōkami.',
    specialtyText: 'Kitsune, Bake-danuki',
    levelRange: [6, 9],
    yokaiWeights: { kitsune: 5, tanuki: 4 },
    map: generateGodRealmMap('REALM_INARI')
  },
  REALM_UZUME: {
    name: 'Phố Đèn Lồng Đêm Hội',
    theme: 'UZUME',
    floorColor: '#4C1D95',
    pathColor: '#F472B6',
    wallColor: '#831843',
    wallAccent: '#FBBF24',
    grassColor: '#DB2777',
    grassBlade: '#FDE047',
    haidenRoof: '#9D174D',
    haidenWood: '#F59E0B',
    haidenTrim: '#FDE68A',
    lanternGlow: '#FDE047',
    statueType: 'komainu',
    envDesc: 'Sân khấu lễ hội Kagura ngoài trời rộn ràng tiếng trống Taiko và mưa hoa anh đào.',
    specialtyText: 'Zashiki-warashi, Nekomata, Bake-danuki',
    levelRange: [9, 12],
    yokaiWeights: { zashiki_warashi: 5, nekomata: 4, tanuki: 2 },
    map: generateGodRealmMap('REALM_UZUME')
  },
  REALM_TSUKUYOMI: {
    name: 'Rừng Trúc Sương Bạc',
    theme: 'TSUKUYOMI',
    floorColor: '#1E1B4B',
    pathColor: '#6366F1',
    wallColor: '#1E293B',
    wallAccent: '#38BDF8',
    grassColor: '#0F766E',
    grassBlade: '#BAE6FD',
    haidenRoof: '#312E81',
    haidenWood: '#475569',
    haidenTrim: '#E0F2FE',
    lanternGlow: '#7DD3FC',
    statueType: 'komainu',
    envDesc: 'Rừng tre tối màu bao quanh hồ nước phẳng lặng phản chiếu bóng trăng tròn và đèn lồng xanh lam lạnh.',
    specialtyText: 'Rokurokubi, Kuchisake-onna, Yuki-onna',
    levelRange: [12, 15],
    yokaiWeights: { rokurokubi: 5, kuchisake_onna: 4, yuki_onna: 3 },
    map: generateGodRealmMap('REALM_TSUKUYOMI')
  },
  REALM_SUSANOO: {
    name: 'Hẻm Núi Cuồng Phong',
    theme: 'SUSANOO',
    floorColor: '#1E3A5F',
    pathColor: '#38BDF8',
    wallColor: '#0F172A',
    wallAccent: '#FACC15',
    grassColor: '#0369A1',
    grassBlade: '#FDE047',
    haidenRoof: '#1D4ED8',
    haidenWood: '#334155',
    haidenTrim: '#93C5FD',
    lanternGlow: '#38BDF8',
    statueType: 'komainu',
    envDesc: 'Vách đá cheo leo ven biển với gỗ đền nhuốm muối, dây thừng chằng bão và bọt sóng trắng xóa.',
    specialtyText: 'Oni, Karasu-tengu, Kappa',
    levelRange: [15, 18],
    yokaiWeights: { oni: 5, tengu: 4, kappa: 3 },
    map: generateGodRealmMap('REALM_SUSANOO')
  },
  REALM_AMATERASU: {
    name: 'Đỉnh Thiên Sơn',
    theme: 'AMATERASU',
    floorColor: '#FEF9C3',
    pathColor: '#FDBA74',
    wallColor: '#B45309',
    wallAccent: '#EF4444',
    grassColor: '#FB923C',
    grassBlade: '#FEF08A',
    haidenRoof: '#DC2626',
    haidenWood: '#F59E0B',
    haidenTrim: '#FEF08A',
    lanternGlow: '#FEF08A',
    statueType: 'komainu',
    envDesc: 'Thánh điện trên đỉnh núi cao vút giữa tầng mây trắng trôi chậm, tỏa sáng hào quang Gương Đồng Yata.',
    specialtyText: 'Kitsune, Karasu-tengu',
    levelRange: [18, 22],
    yokaiWeights: { kitsune: 4, tengu: 4 },
    map: generateGodRealmMap('REALM_AMATERASU')
  }
};

function getCurrentWorldConfig() {
  return WORLD_MAPS[currentRealm] || WORLD_MAPS.SPIRIT;
}

function getActiveMapData() {
  return getCurrentWorldConfig().map;
}

function pickRegionalYokai(pool, weights) {
  if (!pool || pool.length === 0) return null;
  const weightedList = [];
  pool.forEach(entity => {
    const w = weights[entity.id] || 0;
    for (let i = 0; i < w; i++) weightedList.push(entity);
  });
  const source = weightedList.length > 0 ? weightedList : pool;
  return source[Math.floor(Math.random() * source.length)];
}

// ==========================================
// 6. HÀM VẼ PIXEL ART NHÂN VẬT & KIẾN TRÚC ĐỀN THỜ
// ==========================================
function drawAmeSprite(targetCtx, offsetX, offsetY, scale = 2) {
  const p = (x, y, w, h, color) => {
    targetCtx.fillStyle = color;
    targetCtx.fillRect(offsetX + x * scale, offsetY + y * scale, w * scale, h * scale);
  };

  p(3, 0, 3, 2, '#F43F5E'); p(10, 0, 3, 2, '#F43F5E');
  p(6, 1, 4, 2, '#FB7185'); p(7, 1, 2, 1, '#FFE4E6');
  p(3, 2, 10, 5, '#38BDF8'); p(2, 4, 2, 4, '#0284C7'); p(12, 4, 2, 4, '#0284C7');
  p(4, 4, 8, 4, '#FFE4E6'); p(5, 5, 1, 2, '#0369A1'); p(10, 5, 1, 2, '#0369A1');
  p(4, 6, 1, 1, '#FDA4AF'); p(11, 6, 1, 1, '#FDA4AF');
  p(4, 8, 8, 4, '#FFFFFF'); p(5, 8, 6, 2, '#3F3F46');
  p(6, 9, 4, 2, '#F43F5E'); p(7, 9, 2, 1, '#FFFFFF');
  p(3, 8, 1, 3, '#FFE4E6'); p(12, 8, 1, 3, '#FFE4E6');
  p(4, 12, 8, 2, '#3F3F46'); p(4, 13, 8, 1, '#FB7185');
  p(5, 14, 2, 1, '#FFFFFF'); p(9, 14, 2, 1, '#FFFFFF');
  p(5, 15, 2, 1, '#18181B'); p(9, 15, 2, 1, '#18181B');
}

function drawStoryNpcSprite(targetCtx, offsetX, offsetY, npc, tick) {
  const s = 2;
  const p = (x, y, w, h, color) => {
    targetCtx.fillStyle = color;
    targetCtx.fillRect(offsetX + x * s, offsetY + y * s, w * s, h * s);
  };

  targetCtx.fillStyle = 'rgba(0,0,0,0.3)';
  targetCtx.fillRect(offsetX + 6, offsetY + 26, 20, 4);

  p(4, 2, 2, 3, npc.furColor);
  p(10, 2, 2, 3, npc.furColor);
  p(4, 4, 8, 6, npc.furColor);
  p(5, 6, 1, 2, '#18181B');
  p(10, 6, 1, 2, '#18181B');
  p(4, 10, 8, 4, npc.accentColor);
  p(5, 14, 2, 1, npc.furColor);
  p(9, 14, 2, 1, npc.furColor);

  const bob = Math.sin(tick * 0.25) * 2;
  const bx = offsetX + 7;
  const by = offsetY - 12 + bob;
  targetCtx.fillStyle = npc.talked ? '#94A3B8' : '#FFFFFF';
  targetCtx.fillRect(bx, by, 18, 11);
  targetCtx.strokeStyle = '#18181B';
  targetCtx.lineWidth = 1.5;
  targetCtx.strokeRect(bx, by, 18, 11);
  targetCtx.fillStyle = npc.talked ? '#475569' : '#DC2626';
  targetCtx.fillRect(bx + 4, by + 4, 2, 2);
  targetCtx.fillRect(bx + 8, by + 4, 2, 2);
  targetCtx.fillRect(bx + 12, by + 4, 2, 2);
}

function drawHaidenFacade(camX, camY, startCol, startRow, worldCfg) {
  const x = (startCol - camX) * TILE_SIZE;
  const y = (startRow - camY) * TILE_SIZE;
  const w = 5 * TILE_SIZE;
  const h = 2 * TILE_SIZE;

  if (x + w < 0 || x > canvas.width || y + h < 0 || y > canvas.height) return;

  ctx.fillStyle = worldCfg.haidenWood;
  ctx.fillRect(x + 12, y + 26, w - 24, h - 26);

  ctx.fillStyle = worldCfg.haidenTrim;
  [14, 44, w - 50, w - 20].forEach(pxOff => {
    ctx.fillRect(x + pxOff, y + 26, 6, h - 26);
  });

  ctx.fillStyle = '#18181B';
  ctx.fillRect(x + 56, y + 32, w - 112, h - 32);

  if (worldCfg.theme === 'AMATERASU') {
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + 46, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (worldCfg.theme === 'TSUKUYOMI') {
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + 46, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (worldCfg.theme === 'UZUME') {
    const curtainColors = ['#F43F5E', '#FACC15', '#38BDF8', '#A855F7', '#4ADE80'];
    curtainColors.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(x + 56 + i * 10, y + 30, 9, 10);
    });
  } else if (worldCfg.theme === 'SUSANOO') {
    ctx.fillStyle = '#D97706';
    ctx.fillRect(x + 12, y + 38, 10, 6);
    ctx.fillRect(x + w - 22, y + 38, 10, 6);
  }

  ctx.fillStyle = worldCfg.haidenRoof;
  ctx.fillRect(x + 8, y + 10, w - 16, 18);
  ctx.fillRect(x + 2, y + 6, 12, 8);
  ctx.fillRect(x + w - 14, y + 6, 12, 8);
  ctx.fillStyle = worldCfg.haidenTrim;
  ctx.fillRect(x + 16, y + 8, w - 32, 4);

  ctx.fillStyle = '#D97706';
  ctx.fillRect(x + 34, y + 27, w - 68, 6);
  ctx.fillStyle = '#FACC15';
  for (let sx = x + 38; sx < x + w - 42; sx += 10) {
    ctx.fillRect(sx, y + 28, 5, 4);
  }

  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 5; i++) {
    const shideX = x + 44 + i * 17;
    ctx.fillRect(shideX, y + 33, 4, 4);
    ctx.fillRect(shideX + 2, y + 37, 4, 4);
    ctx.fillRect(shideX, y + 41, 4, 4);
  }
}

function drawGrandTorii(camX, camY, centerCol, row, colorPrimary, colorRoof, isMossy = false) {
  const x = (centerCol - 1 - camX) * TILE_SIZE;
  const y = (row - 1 - camY) * TILE_SIZE;
  const w = 3 * TILE_SIZE;
  const h = 2 * TILE_SIZE;

  if (x + w < 0 || x > canvas.width || y + h < 0 || y > canvas.height) return;

  ctx.fillStyle = colorPrimary;
  ctx.fillRect(x + 18, y + 16, 10, h - 16);
  ctx.fillRect(x + w - 28, y + 16, 10, h - 16);
  ctx.fillRect(x + 10, y + 26, w - 20, 6);

  ctx.fillStyle = colorRoof;
  ctx.fillRect(x + 2, y + 10, w - 4, 8);
  ctx.fillRect(x, y + 7, 8, 5);
  ctx.fillRect(x + w - 8, y + 7, 8, 5);

  ctx.fillStyle = '#18181B';
  ctx.fillRect(x + w / 2 - 6, y + 18, 12, 12);
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + w / 2 - 6, y + 18, 12, 12);

  if (isMossy) {
    ctx.fillStyle = '#4ADE80';
    ctx.fillRect(x + 6, y + 10, 14, 3);
    ctx.fillRect(x + w - 24, y + 10, 12, 3);
    ctx.fillRect(x + 18, y + h - 10, 10, 6);
    ctx.fillRect(x + w - 28, y + h - 8, 10, 5);
  }
}

function renderTitleAme() {
  const titleCanvas = document.getElementById('title-ame-canvas');
  if (titleCanvas) {
    const tCtx = titleCanvas.getContext('2d');
    tCtx.clearRect(0, 0, 64, 64);
    drawAmeSprite(tCtx, 0, 0, 4);
  }
}

// ==========================================
// 7. TRẠNG THÁI GAME, ĐỘI HÌNH & SAVE/LOAD
// ==========================================
let gameState = 'TITLE';
let currentRealm = 'REAL';
let dialogueQueue = [];
let inBattleModalMode = false;
let showAmeYokaidexTip = false;
let hasSeenBattleTutorial = false;
let lastActionTime = Date.now();

function syncRealmThemeClass() {
  const isSpirit = currentRealm !== 'REAL';
  document.body.classList.toggle('mode-spirit', isSpirit);
  document.body.classList.toggle('realm-spirit', isSpirit);
  document.body.classList.toggle('realm-real', !isSpirit);
  return isSpirit;
}

function resetIdleTimer() {
  lastActionTime = Date.now();
}

setInterval(() => {
  if (gameState === 'EXPLORE' && currentRealm !== 'REAL' && ameNPC.joined) {
    if (Date.now() - lastActionTime >= 15000) {
      resetIdleTimer();
      queueDialogues([{ speaker: 'Ame 🎀', text: AME_DIALOGUES.idle }]);
    }
  }
}, 1000);

function attachAmeMethods(member) {
  if (!member || !member.isAme) return member;
  member.getMoves = function () {
    const list = [...this.baseMoves];
    this.equippedIds.forEach(eqId => {
      if (SACRED_SEALS[eqId]) list.push(SACRED_SEALS[eqId].unlockMove);
    });
    const resMove = getResonanceMove(this.equippedIds);
    if (resMove) list.push(resMove);
    return list;
  };
  member.getAtk = function () {
    const bonus = this.equippedIds.reduce((sum, eqId) => sum + (SACRED_SEALS[eqId]?.bonusAtk || 0), 0);
    return this.baseAtk + bonus;
  };
  member.getDef = function () {
    const bonus = this.equippedIds.reduce((sum, eqId) => sum + (SACRED_SEALS[eqId]?.bonusDef || 0), 0);
    return this.baseDef + bonus;
  };
  return member;
}

function createAmeData() {
  return attachAmeMethods({
    id: 'ame_partner',
    name: 'Ame 🎀',
    isAme: true,
    level: 8,
    exp: 0,
    maxExp: 60,
    hp: 220,
    maxHp: 220,
    baseAtk: 28,
    baseDef: 18,
    spd: 24,
    equippedIds: [],
    baseMoves: [
      { name: 'Bong Bóng Mưa', power: 36, type: 'Thủy', effect: 'damage', desc: 'Tạo bong bóng nước thanh tẩy nhẹ nhàng.' },
      { name: 'Nơ Hồng Trói Buộc', power: 44, type: 'Tâm Linh', effect: 'debuff_spd', value: 4, desc: 'Dùng ruy băng hồng gây sát thương và giảm -4 SPD.' }
    ]
  });
}

function getInitialBag() {
  return [
    {
      id: 'phone',
      name: 'Điện Thoại Cá Nhân',
      type: 'phone',
      count: 1,
      hasYokaidex: false,
      desc: 'Chiếc smartphone bạn mang theo từ Nhân Giới. Mở để xem Nhiệm Vụ, Bản Đồ & Yōkaidex.'
    }
  ];
}

const player = {
  x: 8, y: 13,
  prevX: 8, prevY: 13,
  dirX: 0, dirY: -1,
  party: [],
  bag: getInitialBag(),
  seenIds: JSON.parse(localStorage.getItem('shintoSeen')) || [],
  caughtIds: JSON.parse(localStorage.getItem('shintoCaught')) || []
};

function registerDexSeen(entityId) {
  if (!entityId) return;
  if (!player.seenIds.includes(entityId)) {
    player.seenIds.push(entityId);
    localStorage.setItem('shintoSeen', JSON.stringify(player.seenIds));
  }
}

function registerDexCaught(entityId) {
  if (!entityId) return;
  registerDexSeen(entityId);
  if (!player.caughtIds.includes(entityId)) {
    player.caughtIds.push(entityId);
    localStorage.setItem('shintoCaught', JSON.stringify(player.caughtIds));
  }
}

const ameNPC = { x: 11, y: 13, joined: false };

function getDefeatedGymsCount() {
  return GYM_LEADERS.filter(g => g.defeated).length;
}

function getAmeLevelCap() {
  const count = getDefeatedGymsCount();
  const LEVEL_CAPS = [10, 13, 16, 19, 22, 25];
  return LEVEL_CAPS[Math.min(count, LEVEL_CAPS.length - 1)];
}

function checkSaveAvailability() {
  const raw = localStorage.getItem(SAVE_STORAGE_KEY);
  const loadBtn = document.getElementById('load-game-btn');
  const metaInfo = document.getElementById('save-meta-info');
  if (!loadBtn) return;

  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      loadBtn.classList.remove('hidden');
      const ameLv = parsed.player?.party?.[0]?.level || 8;
      const badges = (parsed.defeatedGyms || []).length;
      metaInfo.textContent = `Bản lưu gần nhất: ${parsed.savedAt || ''} • Ame Lv.${ameLv} • ${badges}/5 Thần Ấn`;
      metaInfo.classList.remove('hidden');
    } catch (e) {
      loadBtn.classList.add('hidden');
    }
  } else {
    loadBtn.classList.add('hidden');
    metaInfo.classList.add('hidden');
  }
}

function saveGame() {
  resetIdleTimer();
  if (gameState !== 'EXPLORE') {
    window.ShintoAudio?.playSfx('ui_error');
    alert('Chỉ có thể lưu game khi đang di chuyển trên bản đồ!');
    return;
  }

  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} ${now.getDate()}/${now.getMonth() + 1}`;

  const savePayload = {
    savedAt: timeStr,
    currentRealm,
    player: {
      x: player.x,
      y: player.y,
      prevX: player.prevX,
      prevY: player.prevY,
      dirX: player.dirX,
      dirY: player.dirY,
      party: player.party,
      bag: player.bag,
      seenIds: player.seenIds,
      caughtIds: player.caughtIds
    },
    ameJoined: ameNPC.joined,
    showAmeYokaidexTip,
    hasSeenBattleTutorial,
    defeatedGyms: GYM_LEADERS.filter(g => g.defeated).map(g => g.id),
    talkedNpcs: STORY_NPCS.filter(n => n.talked).map(n => n.id),
    questHint: document.getElementById('quest-hint').textContent
  };

  localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(savePayload));
  checkSaveAvailability();
  window.ShintoAudio?.playSfx('ui_select');
  queueDialogues([{ speaker: 'Hệ Thống Lưu Trữ', text: `💾 Đã lưu tiến trình phiêu lưu thành công lúc ${timeStr}!` }]);
}

function migrateSaveData(data) {
  const freshAme = createAmeData();
  const pool = typeof validShintoEntities !== 'undefined'
    ? validShintoEntities
    : (typeof shintoEntities !== 'undefined' ? shintoEntities : []);

  data.player.party = (data.player.party || []).map(member => {
    if (member.isAme) {
      member.baseMoves = freshAme.baseMoves;
      member.equippedIds = Array.isArray(member.equippedIds) ? member.equippedIds : [];
      return attachAmeMethods(member);
    }
    const template = pool.find(e => e.id === member.id);
    const media = getEntityMedia(member.id, member.image);
    if (template && Array.isArray(template.moves)) {
      member.moves = template.moves;
    }
    member.image = media.image;
    member.battleSprite = media.battleSprite;
    return member;
  });

  if (!Array.isArray(data.player.bag) || data.player.bag.length === 0) {
    data.player.bag = getInitialBag();
  }
  const phone = data.player.bag.find(i => i.id === 'phone');
  if (phone && data.ameJoined) {
    phone.hasYokaidex = true;
  }

  return data;
}

function loadGame() {
  resetIdleTimer();
  const raw = localStorage.getItem(SAVE_STORAGE_KEY);
  if (!raw) return;

  try {
    const data = migrateSaveData(JSON.parse(raw));
    currentRealm = WORLD_MAPS[data.currentRealm] ? data.currentRealm : 'SPIRIT';
    player.x = data.player.x;
    player.y = data.player.y;
    player.prevX = data.player.prevX;
    player.prevY = data.player.prevY;
    player.dirX = data.player.dirX || 0;
    player.dirY = data.player.dirY || -1;
    player.party = data.player.party;
    player.bag = data.player.bag;
    player.seenIds = data.player.seenIds || [];
    player.caughtIds = data.player.caughtIds || [];

    ameNPC.joined = Boolean(data.ameJoined);
    showAmeYokaidexTip = Boolean(data.showAmeYokaidexTip);
    hasSeenBattleTutorial = Boolean(data.hasSeenBattleTutorial);

    const defeatedSet = new Set(data.defeatedGyms || []);
    GYM_LEADERS.forEach(g => { g.defeated = defeatedSet.has(g.id); });

    const talkedSet = new Set(data.talkedNpcs || []);
    STORY_NPCS.forEach(n => { n.talked = talkedSet.has(n.id); });

    if (data.questHint) {
      document.getElementById('quest-hint').textContent = data.questHint;
    }

    document.getElementById('title-screen').classList.add('hidden');
    document.getElementById('ending-screen').classList.add('hidden');
    gameState = 'EXPLORE';
    window.ShintoAudio?.playSfx('ui_select');
    window.ShintoAudio?.playBgm('exploration');
    updateHUD();
    drawGame();
    queueDialogues([{ speaker: 'Hệ Thống Lưu Trữ', text: `📂 Đã tải lại bản lưu (${data.savedAt}). Chào mừng bạn và Ame quay trở lại!` }]);
  } catch (err) {
    console.error('Lỗi tải save:', err);
    window.ShintoAudio?.playSfx('ui_error');
    alert('Dữ liệu bản lưu bị hỏng, vui lòng bắt đầu chơi mới!');
  }
}

function updateHUD() {
  syncRealmThemeClass();
  const realmEl = document.getElementById('hud-realm');
  const cfg = getCurrentWorldConfig();
  realmEl.textContent = cfg.name;
  realmEl.className = currentRealm === 'REAL' ? 'text-amber-300' : (currentRealm === 'SPIRIT' ? 'text-purple-300' : 'text-rose-300');

  document.getElementById('hud-badges').textContent = `${getDefeatedGymsCount()}/5`;

  const saveBtn = document.getElementById('btn-save');
  if (gameState !== 'TITLE') saveBtn.classList.remove('hidden');
  else saveBtn.classList.add('hidden');

  const partyBtn = document.getElementById('btn-party');
  if (ameNPC.joined && player.party.length > 0) {
    partyBtn.classList.remove('hidden');
    document.getElementById('hud-party-count').textContent = player.party.length;
  } else {
    partyBtn.classList.add('hidden');
  }
}

// ==========================================
// 8. VẼ BẢN ĐỒ PIXEL ART & HIỆU ỨNG MÔI TRƯỜNG
// ==========================================
function syncViewportCanvasSize() {
  const frame = document.getElementById('game-frame');
  if (!frame) return;
  const rect = frame.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const scale = window.innerWidth >= 768 ? 1.5 : 1;
  VIEW_COLS = Math.max(11, Math.ceil(rect.width / (TILE_SIZE * scale)));
  VIEW_ROWS = Math.max(9, Math.ceil(rect.height / (TILE_SIZE * scale)));

  const targetW = VIEW_COLS * TILE_SIZE;
  const targetH = VIEW_ROWS * TILE_SIZE;
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
    ctx.imageSmoothingEnabled = false;
  }
}

function getCameraCoords(mapCols, mapRows) {
  const camX = mapCols >= VIEW_COLS
    ? Math.max(0, Math.min(player.x - Math.floor(VIEW_COLS / 2), mapCols - VIEW_COLS))
    : -Math.floor((VIEW_COLS - mapCols) / 2);

  const camY = mapRows >= VIEW_ROWS
    ? Math.max(0, Math.min(player.y - Math.floor(VIEW_ROWS / 2), mapRows - VIEW_ROWS))
    : -Math.floor((VIEW_ROWS - mapRows) / 2);

  return { camX, camY };
}

function drawTileAuraRing(px, py, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.72;
  ctx.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
  ctx.restore();
}

function drawPixelHeartIcon(cx, cy, color = '#F43F5E') {
  ctx.fillStyle = '#18181B';
  ctx.fillRect(cx - 7, cy - 5, 14, 11);
  ctx.fillStyle = color;
  ctx.fillRect(cx - 5, cy - 4, 4, 4);
  ctx.fillRect(cx + 1, cy - 4, 4, 4);
  ctx.fillRect(cx - 6, cy - 2, 12, 4);
  ctx.fillRect(cx - 4, cy + 2, 8, 2);
  ctx.fillRect(cx - 2, cy + 4, 4, 2);
  ctx.fillStyle = '#FFE4E6';
  ctx.fillRect(cx - 4, cy - 3, 2, 2);
}

function drawTileFunctionBadge(px, py, tile, tick) {
  const bob = Math.round(Math.sin(tick * 0.24 + (px + py) * 0.05) * 2);
  const cx = px + TILE_SIZE / 2;
  const topY = Math.max(6, py - 7 + bob);

  if (tile === 9) {
    drawPixelHeartIcon(cx, topY, '#F43F5E');
    return;
  }

  if (tile === 8) {
    ctx.fillStyle = '#18181B';
    ctx.fillRect(cx - 5, topY - 5, 10, 11);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(cx - 2, topY - 4, 4, 3);
    ctx.fillRect(cx - 4, topY - 1, 8, 4);
    ctx.fillRect(cx - 3, topY + 3, 6, 2);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(cx - 2, topY - 1, 2, 2);
    return;
  }

  if (tile === 7) {
    ctx.fillStyle = '#18181B';
    ctx.fillRect(cx - 4, topY - 5, 8, 11);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(cx - 3, topY - 4, 6, 9);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(cx - 2, topY - 2, 4, 2);
    ctx.fillRect(cx - 2, topY + 1, 4, 2);
    return;
  }

  if (tile === 12) {
    ctx.fillStyle = '#18181B';
    ctx.fillRect(cx - 5, topY - 5, 10, 11);
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(cx + 1, topY - 4, 2, 7);
    ctx.fillRect(cx - 3, topY - 4, 6, 2);
    ctx.fillRect(cx - 4, topY + 1, 4, 3);
    ctx.fillRect(cx, topY, 4, 3);
    return;
  }

  if (tile === 15) {
    ctx.fillStyle = '#18181B';
    ctx.fillRect(cx - 5, topY - 5, 10, 11);
    ctx.fillStyle = '#FDE68A';
    ctx.fillRect(cx - 3, topY - 3, 6, 7);
    ctx.fillStyle = '#78350F';
    ctx.fillRect(cx - 2, topY - 1, 4, 1);
    ctx.fillRect(cx - 2, topY + 1, 3, 1);
    return;
  }

  if (tile === 16) {
    ctx.fillStyle = '#18181B';
    ctx.fillRect(cx - 5, topY - 5, 10, 11);
    ctx.fillStyle = '#4ADE80';
    ctx.fillRect(cx - 3, topY - 3, 6, 5);
    ctx.fillRect(cx - 1, topY + 2, 2, 3);
  }
}

function drawGame() {
  const isSpiritRealm = syncRealmThemeClass();
  syncViewportCanvasSize();
  ctx.imageSmoothingEnabled = false;

  if (!isSpiritRealm) {
    ctx.fillStyle = '#726867';
  } else if (currentRealm === 'REALM_INARI') {
    ctx.fillStyle = '#713F12';
  } else if (currentRealm === 'REALM_UZUME') {
    ctx.fillStyle = '#3B0764';
  } else if (currentRealm === 'REALM_TSUKUYOMI') {
    ctx.fillStyle = '#090D16';
  } else if (currentRealm === 'REALM_SUSANOO') {
    ctx.fillStyle = '#0C4A6E';
  } else if (currentRealm === 'REALM_AMATERASU') {
    ctx.fillStyle = '#FEF3C7';
  } else {
    ctx.fillStyle = '#2dadb1';
  }
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const cfg = getCurrentWorldConfig();
  const map = cfg.map;
  const mapRows = map.length;
  const mapCols = map[0].length;
  const { camX, camY } = getCameraCoords(mapCols, mapRows);

  for (let r = 0; r < VIEW_ROWS; r++) {
    for (let c = 0; c < VIEW_COLS; c++) {
      const mapR = camY + r;
      const mapC = camX + c;
      const isOutOfBounds = mapR < 0 || mapR >= mapRows || mapC < 0 || mapC >= mapCols;
      const tile = isOutOfBounds ? 1 : map[mapR][mapC];
      const px = c * TILE_SIZE;
      const py = r * TILE_SIZE;

      ctx.fillStyle = cfg.floorColor;
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

      if (!isOutOfBounds && mapC >= 10 && mapC <= 12 && currentRealm !== 'REAL') {
        ctx.fillStyle = cfg.pathColor;
        ctx.fillRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
      }

      if (tile === 1) {
        ctx.fillStyle = cfg.wallColor;
        ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        ctx.fillStyle = cfg.wallAccent;
        if (cfg.theme === 'TSUKUYOMI') {
          ctx.fillRect(px + 6, py + 2, 5, TILE_SIZE - 4);
          ctx.fillRect(px + 19, py + 2, 5, TILE_SIZE - 4);
          ctx.fillStyle = '#022C22';
          ctx.fillRect(px + 6, py + 14, 5, 2);
          ctx.fillRect(px + 19, py + 20, 5, 2);
        } else if (cfg.theme === 'ANCIENT') {
          ctx.fillRect(px + 8, py + 4, 16, 10);
          ctx.fillRect(px + 5, py + 12, 22, 12);
          ctx.fillStyle = '#451A03';
          ctx.fillRect(px + 13, py + 24, 6, 6);
        } else {
          ctx.fillRect(px + 7, py + 7, TILE_SIZE - 14, TILE_SIZE - 14);
        }
      } else if (tile === 2) {
        if (cfg.theme === 'INARI') {
          const sway = Math.round(Math.sin(animTick * 0.22 + mapR * 0.8 + mapC * 0.5) * 2);
          ctx.fillStyle = '#CA8A04';
          ctx.fillRect(px + 1, py + 2, TILE_SIZE - 2, TILE_SIZE - 4);
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(px + 3, py + 4, TILE_SIZE - 6, TILE_SIZE - 8);

          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(px + 5 + sway, py + 6, 4, 14);
          ctx.fillRect(px + 14 + sway, py + 5, 4, 15);
          ctx.fillRect(px + 23 + sway, py + 7, 4, 13);

          ctx.fillStyle = '#15803D';
          ctx.fillRect(px + 10 + sway, py + 9, 3, 11);
          ctx.fillRect(px + 19 + sway, py + 8, 3, 12);
        } else {
          ctx.fillStyle = cfg.grassColor;
          ctx.fillRect(px + 2, py + 4, TILE_SIZE - 4, TILE_SIZE - 6);
          ctx.fillStyle = cfg.grassBlade;
          ctx.fillRect(px + 6, py + 8, 4, 12);
          ctx.fillRect(px + 14, py + 6, 4, 14);
          ctx.fillRect(px + 22, py + 10, 4, 10);
        }
      } else if (tile === 4) {
        ctx.fillStyle = '#78716C';
        ctx.fillRect(px + 8, py + 22, 16, 6);
        ctx.fillRect(px + 11, py + 14, 10, 8);
        ctx.fillRect(px + 6, py + 5, 20, 4);
        ctx.fillStyle = cfg.lanternGlow;
        ctx.fillRect(px + 12, py + 9, 8, 5);
        drawTileAuraRing(px, py, cfg.lanternGlow);
      } else if (tile === 6) {
        ctx.fillStyle = '#18181B';
        ctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(px + 8, py + 10, 16, 12);
        drawTileAuraRing(px, py, '#38BDF8');
      } else if (tile === 7) {
        ctx.fillStyle = '#78350F';
        ctx.fillRect(px + 5, py + 16, TILE_SIZE - 10, 12);
        ctx.fillStyle = '#FDE047';
        ctx.fillRect(px + 10, py + 4, 12, 16);
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(px + 13, py + 7, 6, 9);
        drawTileAuraRing(px, py, '#FACC15');
      } else if (tile === 8) {
        ctx.fillStyle = '#57534E';
        ctx.fillRect(px + 4, py + 14, TILE_SIZE - 8, 14);
        ctx.fillStyle = '#2DD4BF';
        ctx.fillRect(px + 7, py + 16, TILE_SIZE - 14, 8);
        ctx.fillStyle = '#A3E635';
        ctx.fillRect(px + 6, py + 14, 18, 2);
        ctx.fillStyle = '#78350F';
        ctx.fillRect(px + 2, py + 3, TILE_SIZE - 4, 5);
        ctx.fillRect(px + 5, py + 8, 3, 6);
        ctx.fillRect(px + TILE_SIZE - 8, py + 8, 3, 6);
        drawTileAuraRing(px, py, '#2DD4BF');
      } else if (tile === 9) {
        ctx.fillStyle = '#92400E';
        ctx.fillRect(px + 4, py + 15, TILE_SIZE - 8, 13);
        ctx.fillStyle = '#18181B';
        ctx.fillRect(px + 7, py + 17, TILE_SIZE - 14, 2);
        ctx.fillRect(px + 7, py + 21, TILE_SIZE - 14, 2);
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(px + 16, py + 8, 5, 0, Math.PI * 2);
        ctx.fill();
        drawTileAuraRing(px, py, '#FACC15');
      } else if (tile === 10) {
        ctx.fillStyle = '#57534E';
        ctx.fillRect(px + 6, py + 22, 20, 7);
        if (cfg.statueType === 'kitsune') {
          ctx.fillStyle = '#E5E7EB';
          ctx.fillRect(px + 10, py + 9, 12, 13);
          ctx.fillRect(px + 10, py + 5, 3, 4);
          ctx.fillRect(px + 19, py + 5, 3, 4);
          ctx.fillStyle = '#DC2626';
          ctx.fillRect(px + 10, py + 13, 12, 3);
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(px + 7, py + 15, 4, 5);
        } else {
          ctx.fillStyle = '#A8A29E';
          ctx.fillRect(px + 8, py + 8, 16, 14);
          ctx.fillStyle = '#78716C';
          ctx.fillRect(px + 9, py + 6, 14, 5);
        }
      } else if (tile === 11) {
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(px + 3, py + 6, 4, 24);
        ctx.fillRect(px + 25, py + 6, 4, 24);
        ctx.fillRect(px + 1, py + 4, 30, 5);
        ctx.fillStyle = '#18181B';
        ctx.fillRect(px + 3, py + 26, 4, 4);
        ctx.fillRect(px + 25, py + 26, 4, 4);
      } else if (tile === 12) {
        ctx.fillStyle = '#78350F';
        ctx.fillRect(px + 6, py + 22, 20, 6);
        ctx.fillStyle = '#B91C1C';
        ctx.fillRect(px + 7, py + 8, 18, 14);
        ctx.fillStyle = '#FEF3C7';
        ctx.fillRect(px + 9, py + 10, 14, 10);
        drawTileAuraRing(px, py, '#F472B6');
      } else if (tile === 13) {
        if (cfg.theme === 'TSUKUYOMI') {
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          if ((mapC === 5 || mapC === 16) && mapR === 9) {
            ctx.fillStyle = '#FEF08A';
            ctx.globalAlpha = 0.75;
            ctx.beginPath();
            ctx.arc(px + 16, py + 16, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1.0;
          }
        } else if (cfg.theme === 'SUSANOO') {
          ctx.fillStyle = '#0284C7';
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          const waveShift = Math.sin(animTick * 0.25 + mapR) * 4;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(px + 4 + waveShift, py + 10, 18, 3);
          ctx.fillRect(px + 8 - waveShift, py + 22, 16, 3);
        } else if (cfg.theme === 'AMATERASU') {
          ctx.fillStyle = '#BAE6FD';
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          const cloudShift = ((animTick * 0.6 + mapR * 7) % 24) - 8;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(px + 4 + cloudShift, py + 12, 20, 8);
          ctx.fillRect(px + 8 + cloudShift, py + 8, 12, 5);
        }
      } else if (tile === 15) {
        ctx.fillStyle = '#78716C';
        ctx.fillRect(px + 8, py + 6, 16, 22);
        ctx.fillStyle = '#57534E';
        ctx.fillRect(px + 6, py + 24, 20, 5);
        ctx.fillStyle = '#FDE68A';
        ctx.fillRect(px + 11, py + 10, 4, 5);
        ctx.fillRect(px + 17, py + 12, 4, 5);
        drawTileAuraRing(px, py, '#FDE68A');
      } else if (tile === 16) {
        ctx.fillStyle = '#78350F';
        ctx.fillRect(px + 10, py + 12, 12, 18);
        ctx.fillStyle = '#15803D';
        ctx.fillRect(px + 3, py + 2, 26, 14);
        ctx.fillStyle = '#22C55E';
        ctx.fillRect(px + 6, py + 4, 20, 8);
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(px + 9, py + 18, 14, 4);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(px + 11, py + 22, 3, 4);
        ctx.fillRect(px + 18, py + 22, 3, 4);
        drawTileAuraRing(px, py, '#4ADE80');
      } else if (tile === 17) {
        ctx.fillStyle = '#D6CCB2';
        ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        ctx.fillStyle = '#F5F5F4';
        ctx.fillRect(px + 6, py + 4, TILE_SIZE - 12, 10);
        ctx.fillRect(px + 6, py + 18, TILE_SIZE - 12, 10);
      }
    }
  }

  for (let r = 0; r < VIEW_ROWS; r++) {
    for (let c = 0; c < VIEW_COLS; c++) {
      const mapR = camY + r;
      const mapC = camX + c;
      if (mapR < 0 || mapR >= mapRows || mapC < 0 || mapC >= mapCols) continue;

      const tile = map[mapR][mapC];
      if ([7, 8, 9, 12, 15, 16].includes(tile)) {
        drawTileFunctionBadge(c * TILE_SIZE, r * TILE_SIZE, tile, animTick);
      }
    }
  }

  if (currentRealm === 'REAL') {
    drawHaidenFacade(camX, camY, 6, 3, cfg);
    drawGrandTorii(camX, camY, 8, 10, '#78716C', '#57534E', true);
  } else if (currentRealm === 'SPIRIT') {
    const isUnlocked = getDefeatedGymsCount() >= 5;
    drawGrandTorii(camX, camY, 11, 1, isUnlocked ? '#38BDF8' : '#9333EA', isUnlocked ? '#0284C7' : '#6B21A8', false);
    GYM_LEADERS.forEach(gym => {
      const gateCol = gym.defeated ? '#64748B' : gym.color;
      drawGrandTorii(camX, camY, gym.portalX, gym.portalY, gateCol, '#18181B', false);
    });
  } else {
    drawHaidenFacade(camX, camY, 9, 1, cfg);
  }

  const realmGod = GYM_LEADERS.find(g => g.realmId === currentRealm);
  if (realmGod) {
    const gx = (realmGod.altarX - camX) * TILE_SIZE;
    const gy = (realmGod.altarY - camY) * TILE_SIZE;
    ctx.fillStyle = realmGod.defeated ? '#52525B' : realmGod.color;
    ctx.fillRect(gx + 3, gy + 24, 26, 6);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(gx + 8, gy + 12, 16, 12);
    ctx.fillStyle = realmGod.color;
    ctx.fillRect(gx + 10, gy + 14, 12, 8);
    ctx.fillStyle = '#FDE68A';
    ctx.fillRect(gx + 9, gy + 4, 14, 8);
    ctx.fillStyle = '#18181B';
    ctx.fillRect(gx + 11, gy + 1, 10, 4);
    drawTileAuraRing(gx, gy, realmGod.color);
  }

  const realmNpcs = STORY_NPCS.filter(n => n.realmId === currentRealm);
  realmNpcs.forEach(realmNpc => {
    const nx = (realmNpc.x - camX) * TILE_SIZE;
    const ny = (realmNpc.y - camY) * TILE_SIZE;
    if (nx >= -TILE_SIZE && nx < canvas.width && ny >= -TILE_SIZE && ny < canvas.height) {
      drawStoryNpcSprite(ctx, nx, ny, realmNpc, animTick);
    }
  });

  if (currentRealm !== 'REAL') {
    const ameWorldX = ameNPC.joined ? player.prevX : ameNPC.x;
    const ameWorldY = ameNPC.joined ? player.prevY : ameNPC.y;
    const ax = (ameWorldX - camX) * TILE_SIZE;
    const ay = (ameWorldY - camY) * TILE_SIZE;
    if (ax >= 0 && ax < canvas.width && ay >= 0 && ay < canvas.height) {
      drawAmeSprite(ctx, ax, ay, 2);
    }
  }

  const pX = (player.x - camX) * TILE_SIZE;
  const pY = (player.y - camY) * TILE_SIZE;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(pX + 6, pY + 26, 20, 4);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(pX + 8, pY + 18, 16, 10);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(pX + 8, pY + 10, 16, 8);
  ctx.fillStyle = '#FDE68A';
  ctx.fillRect(pX + 9, pY + 3, 14, 8);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(pX + 8, pY + 2, 16, 4);

  if (cfg.theme === 'UZUME') {
    ctx.fillStyle = '#F9A8D4';
    for (let i = 0; i < 12; i++) {
      const sx = ((i * 53 + animTick * 2) % canvas.width);
      const sy = ((i * 37 + animTick * 3) % canvas.height);
      ctx.fillRect(sx, sy, 4, 3);
    }
  }

  if (gameState === 'EXPLORE' && hoveredTile) {
    const hx = hoveredTile.viewCol * TILE_SIZE;
    const hy = hoveredTile.viewRow * TILE_SIZE;
    ctx.save();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2;
    ctx.strokeRect(hx + 1, hy + 1, TILE_SIZE - 2, TILE_SIZE - 2);
    ctx.restore();
  }
}

setInterval(() => {
  if (gameState === 'EXPLORE') {
    animTick++;
    drawGame();
  }
}, 140);

function setupMobileTouchControls() {
  let holdTimer = null;
  const stopHold = () => {
    if (holdTimer) {
      clearInterval(holdTimer);
      holdTimer = null;
    }
  };

  document.querySelectorAll('[data-dpad]').forEach(btn => {
    const dx = Number(btn.dataset.dx || 0);
    const dy = Number(btn.dataset.dy || 0);

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      stopHold();
      movePlayer(dx, dy);
      holdTimer = setInterval(() => {
        if (gameState === 'EXPLORE') movePlayer(dx, dy);
        else stopHold();
      }, 165);
    });

    ['pointerup', 'pointerleave', 'pointercancel'].forEach(evt => {
      btn.addEventListener(evt, stopHold);
    });
  });

  const btnA = document.getElementById('mobile-btn-a');
  if (btnA) {
    btnA.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      handleInteract();
    });
  }

  window.addEventListener('resize', () => {
    if (gameState === 'EXPLORE') drawGame();
  });
}

document.addEventListener('DOMContentLoaded', setupMobileTouchControls);

// ==========================================
// 9. DI CHUYỂN, CHUYỂN LÃNH ĐỊA & TƯƠNG TÁC KIẾN TRÚC
// ==========================================
function startGame() {
  resetIdleTimer();
  window.ShintoAudio?.playSfx('ui_select');
  window.ShintoAudio?.playBgm('exploration');
  document.getElementById('title-screen').classList.add('hidden');
  gameState = 'EXPLORE';
  updateHUD();
  drawGame();
  queueDialogues([
    { speaker: 'Dẫn Chuyện', text: 'Bạn đang đứng trước lối vào một ngôi đền cổ phủ rêu xanh lúc hoàng hôn...' },
    { speaker: 'Nhiệm Vụ', text: 'Hãy bước qua Cổng Torii đá ở lối vào, tiến tới Chính Điện Haiden ở chính giữa sân đền và bấm Space (hoặc nút A).' }
  ]);
}

function resetGame() {
  resetIdleTimer();
  window.ShintoAudio?.playSfx('ui_select');
  window.ShintoAudio?.playBgm('exploration');
  currentRealm = 'REAL';
  player.x = 8; player.y = 13; player.prevX = 8; player.prevY = 13;
  player.dirX = 0; player.dirY = -1;
  player.party = [];
  player.bag = getInitialBag();
  player.seenIds = [];
  player.caughtIds = [];
  localStorage.removeItem('shintoSeen');
  localStorage.removeItem('shintoCaught');
  ameNPC.joined = false;
  showAmeYokaidexTip = false;
  hasSeenBattleTutorial = false;
  GYM_LEADERS.forEach(g => g.defeated = false);
  STORY_NPCS.forEach(n => n.talked = false);
  document.getElementById('ending-screen').classList.add('hidden');
  document.getElementById('quest-hint').textContent = '🎯 Nhiệm vụ: Đi qua Cổng Torii lối vào và tiến tới Chính Điện Haiden ở trung tâm.';
  updateHUD();
  gameState = 'EXPLORE';
  drawGame();
}

function queueDialogues(list, onComplete = null) {
  resetIdleTimer();
  dialogueQueue = list;
  dialogueQueue.onComplete = onComplete;
  showNextDialogue();
}

function showNextDialogue() {
  resetIdleTimer();
  const isInBattle = gameState === 'BATTLE' || Boolean(currentBattle);

  if (dialogueQueue.length === 0) {
    document.getElementById('dialogue-box').classList.add('hidden');
    if (!isInBattle && gameState !== 'TRIVIA') {
      gameState = 'EXPLORE';
    }
    if (dialogueQueue.onComplete) {
      const cb = dialogueQueue.onComplete;
      dialogueQueue.onComplete = null;
      cb();
    }
    return;
  }

  if (!isInBattle && gameState !== 'TRIVIA') {
    gameState = 'DIALOGUE';
  }
  window.ShintoAudio?.playSfx('ui_select', { volume: 0.45 });
  const current = dialogueQueue.shift();
  document.getElementById('dialogue-speaker').textContent = current.speaker;
  document.getElementById('dialogue-text').textContent = current.text;
  document.getElementById('dialogue-box').classList.remove('hidden');
}

function warpToMap(targetRealm, targetX, targetY, prevX, prevY, afterWarpCallback = null) {
  window.ShintoAudio?.playSfx('portal_warp');
  const flash = document.getElementById('warp-flash');
  flash.classList.remove('hidden');
  setTimeout(() => {
    currentRealm = targetRealm;
    player.x = targetX;
    player.y = targetY;
    player.prevX = prevX;
    player.prevY = prevY;
    if (gameState !== 'BATTLE' && gameState !== 'TRIVIA') {
      gameState = 'EXPLORE';
    }
    resetIdleTimer();
    updateHUD();
    drawGame();
    flash.classList.add('hidden');
    if (afterWarpCallback) afterWarpCallback();
  }, 320);
}

function isTileWalkable(tile) {
  return tile === 0 || tile === 2 || tile === 6 || tile === 11 || tile === 14 || tile === 17;
}

function movePlayer(dx, dy) {
  resetIdleTimer();
  if (gameState !== 'EXPLORE') return;
  player.dirX = dx; player.dirY = dy;
  const nextX = player.x + dx;
  const nextY = player.y + dy;
  const cfg = getCurrentWorldConfig();
  const map = cfg.map;

  if (currentRealm === 'SPIRIT' && !ameNPC.joined && nextX === ameNPC.x && nextY === ameNPC.y) {
    meetAme();
    return;
  }

  const realmGod = GYM_LEADERS.find(g => g.realmId === currentRealm);
  if (realmGod && nextX === realmGod.altarX && nextY === realmGod.altarY) return;

  const realmNpcs = STORY_NPCS.filter(n => n.realmId === currentRealm);
  if (realmNpcs.some(n => nextX === n.x && nextY === n.y)) return;

  if (nextY >= 0 && nextY < map.length && nextX >= 0 && nextX < map[0].length) {
    const tile = map[nextY][nextX];
    if (isTileWalkable(tile)) {
      player.prevX = player.x; player.prevY = player.y;
      player.x = nextX; player.y = nextY;
      window.ShintoAudio?.playStep();
      updateHUD();
      drawGame();

      if (tile === 6 && realmGod) {
        warpToMap('SPIRIT', realmGod.portalX, realmGod.portalY + 1, realmGod.portalX, realmGod.portalY);
        return;
      }

      if (currentRealm !== 'REAL' && currentRealm !== 'SPIRIT' && ameNPC.joined && tile === 2 && Math.random() < 0.28) {
        startWildBattle();
      }
    }
  }
}

function meetAme() {
  ameNPC.joined = true;
  showAmeYokaidexTip = true;
  resetIdleTimer();
  window.ShintoAudio?.playSfx('resonance_chime');

  player.party.push(createAmeData());

  const phoneItem = player.bag.find(i => i.id === 'phone');
  if (phoneItem) {
    phoneItem.hasYokaidex = true;
    phoneItem.name = 'Điện Thoại [App: Yōkaidex]';
    phoneItem.desc = 'Đã được Ame phù phép bắt sóng ở Linh Giới! Bấm Sử Dụng hoặc nút [📱 ĐT] để mở.';
  }
  player.bag.push(
    { id: 'dango', name: 'Bánh Dango Mật Ong', type: 'heal', amount: 180, count: 6, desc: 'Hồi phục 180 HP cho linh thể được chọn.' },
    { id: 'ofuda', name: 'Lá Bùa Ofuda', type: 'catch', count: 8, desc: 'Ném ra để thu phục Yokai/Kami hoang dã vào đội hình.' }
  );

  updateHUD();
  drawGame();

  document.getElementById('quest-hint').textContent = '🎯 Nhiệm vụ: Đi qua 5 Cổng Torii Ngũ Sắc tới 5 Lãnh Địa để thu phục Yokai & xin đủ 5 Thần Ấn!';

  queueDialogues([
    { speaker: 'Ame 🎀', text: AME_DIALOGUES.meetPart1 },
    { speaker: 'Ame 🎀', text: AME_DIALOGUES.meetPart2 }
  ]);
}

function supplyCaptureTalismans() {
  if (!ameNPC.joined) {
    window.ShintoAudio?.playSfx('ui_error');
    queueDialogues([{ speaker: 'Bệ Thỉnh Bùa Cổ', text: 'Bệ đá khắc ấn chú thu phục Yokai. Hãy nói chuyện với cô gái tóc xanh phía trước để nhận túi đựng bùa trước đã!' }]);
    return;
  }

  const targetOfuda = 10;
  let ofuda = player.bag.find(i => i.id === 'ofuda' || i.type === 'catch');
  if (!ofuda) {
    ofuda = { id: 'ofuda', name: 'Lá Bùa Ofuda', type: 'catch', count: 0, desc: 'Ném ra để thu phục Yokai/Kami hoang dã vào đội hình.' };
    player.bag.push(ofuda);
  }

  window.ShintoAudio?.playSfx('resonance_chime');
  if (ofuda.count < targetOfuda) {
    const added = targetOfuda - ofuda.count;
    ofuda.count = targetOfuda;
    queueDialogues([
      { speaker: 'Bệ Thỉnh Bùa Ofuda 🧿', text: `Linh khí hội tụ! Bạn được cấp thêm ${added} Lá Bùa Ofuda (Hiện có: ${ofuda.count} lá). Hãy dùng chúng để thu phục Yokai tại các lãnh địa!` }
    ]);
  } else {
    queueDialogues([
      { speaker: 'Bệ Thỉnh Bùa Ofuda 🧿', text: `Túi của bạn đã đầy đủ ${ofuda.count} Lá Bùa Ofuda rồi!` }
    ]);
  }
}

function interactWithStoryNpc(npc) {
  window.ShintoAudio?.playSfx('ui_select');
  const lines = [...npc.storyLines];
  if (!npc.talked) {
    npc.talked = true;
    unlockGodSecretLore(npc.relatedGodId);

    const existing = player.bag.find(i => i.id === npc.giftItem.id);
    if (existing) existing.count += npc.giftItem.count;
    else player.bag.push({ ...npc.giftItem });

    setTimeout(() => window.ShintoAudio?.playSfx('resonance_chime'), 160);
    lines.push({ speaker: 'Quà Kể Chuyện ✨', text: npc.giftText });
  }
  queueDialogues(lines);
}

function enterGodPortal(gym) {
  if (!ameNPC.joined) {
    window.ShintoAudio?.playSfx('ui_error');
    queueDialogues([{ speaker: 'Cổng Torii Ngũ Sắc', text: 'Hãy gặp cô gái tóc xanh ở phía Nam trước khi bước vào các lãnh địa!' }]);
    return;
  }
  if (!gym) return;

  if (gym.id === 'gym_amaterasu' && getDefeatedGymsCount() < 4) {
    window.ShintoAudio?.playSfx('ui_error');
    queueDialogues([
      { speaker: 'Phong Ấn Đỉnh Thiên Sơn ☀️', text: `Cổng dẫn lên Đỉnh Thiên Sơn của Nữ Thần Amaterasu cần thu thập đủ 4 Thần Ấn trước mới mở khóa (Hiện tại: ${getDefeatedGymsCount()}/4)!` }
    ]);
    return;
  }

  const targetCfg = WORLD_MAPS[gym.realmId];
  warpToMap(gym.realmId, 11, 17, 11, 18, () => {
    queueDialogues([{
      speaker: targetCfg.name,
      text: `Bạn đã đặt chân tới ${targetCfg.name} (Yokai: ${targetCfg.specialtyText} • Lv.${targetCfg.levelRange[0]}–${targetCfg.levelRange[1]}).`
    }]);
  });
}

function handleInteract() {
  resetIdleTimer();
  if (gameState === 'BATTLE' || currentBattle || gameState === 'TRIVIA') return;
  if (gameState === 'TITLE') { startGame(); return; }
  if (gameState === 'DIALOGUE') { showNextDialogue(); return; }
  if (gameState !== 'EXPLORE') return;

  const checkX = player.x + player.dirX;
  const checkY = player.y + player.dirY;
  const cfg = getCurrentWorldConfig();
  const map = cfg.map;

  if (currentRealm === 'SPIRIT' && !ameNPC.joined && checkX === ameNPC.x && checkY === ameNPC.y) {
    meetAme();
    return;
  }

  const realmNpc = STORY_NPCS.find(n => n.realmId === currentRealm && checkX === n.x && checkY === n.y);
  if (realmNpc) {
    interactWithStoryNpc(realmNpc);
    return;
  }

  const realmGod = GYM_LEADERS.find(g => g.realmId === currentRealm);
  if (realmGod && checkX === realmGod.altarX && checkY === realmGod.altarY) {
    registerDexSeen(realmGod.dexId);
    window.ShintoAudio?.playYokaiCry(realmGod.dexId);
    if (realmGod.defeated) {
      queueDialogues([
        { speaker: realmGod.name, text: 'Ngươi đã nhận được Thần Ấn của ta rồi. Hãy trả lời 3 câu hỏi khảo thí nếu muốn tái đấu!' }
      ], () => startGodTriviaChallenge(realmGod));
    } else {
      const lines = [{ speaker: `${realmGod.name} [${realmGod.title}]`, text: realmGod.introText }];
      if (player.party.length < 2) {
        lines.push({ speaker: 'Ame 🎀', text: 'Đấu với các vị Thần là trận Đánh Đôi (2 linh thể), hiện chỉ có mình tớ nhưng tớ sẽ cố hết sức bảo vệ cậu!' });
      }
      lines.push({ speaker: 'Thử Thách Tri Thức 📜', text: 'Trước khi khai chiến, hãy vượt qua 3 câu hỏi thần thoại!' });
      queueDialogues(lines, () => startGodTriviaChallenge(realmGod));
    }
    return;
  }

  if (currentRealm === 'SPIRIT') {
    const portalGym = GYM_LEADERS.find(
      g => (g.portalX === checkX && g.portalY === checkY) || (g.portalX === player.x && g.portalY === player.y)
    );
    if (portalGym) {
      enterGodPortal(portalGym);
      return;
    }
  }

  if (map[checkY]) {
    const tile = map[checkY][checkX];

    if (tile === 7) {
      supplyCaptureTalismans();
      return;
    }

    if (tile === 8) {
      window.ShintoAudio?.playSfx('buff_heal');
      if (player.party.length > 0) {
        player.party.forEach(m => {
          m.hp = Math.min(m.maxHp, m.hp + Math.floor(m.maxHp * 0.3));
        });
        queueDialogues([{ speaker: 'Bể Tẩy Uế Chōzuya 💧', text: 'Bạn dùng gáo tre múc dòng nước xanh ngọc rửa tay thanh tẩy bụi trần. Toàn đội hồi phục 30% HP!' }]);
      } else {
        queueDialogues([{ speaker: 'Bể Tẩy Uế Chōzuya 💧', text: 'Bồn đá nhỏ có mái che gỗ, bên trên gác gáo tre và mặt nước xanh ngọc mát lạnh để tẩy uế trước khi vào Chính Điện.' }]);
      }
      return;
    }

    if (tile === 9) {
      if (currentRealm === 'REAL') {
        warpToMap('SPIRIT', 11, 15, 11, 16, () => {
          document.getElementById('quest-hint').textContent = '🎯 Nhiệm vụ: Nói chuyện với cô gái tóc xanh phía trước.';
          queueDialogues([
            { speaker: 'Chuông Suzu & Dây Shimenawa', text: 'Keng~ Keng~ Tiếng chuông đồng vang vọng dưới sợi dây thừng Shimenawa! Một khe nứt không gian mở ra hút bạn vào Thánh Vực Linh Giới!' },
            { speaker: 'Thánh Vực Linh Giới', text: 'Điện thoại của bạn đã mất sóng... Phía trước có một cô gái tóc xanh đang vẫy tay gọi bạn.' }
          ]);
        });
        return;
      }

      window.ShintoAudio?.playSfx('buff_heal');
      if (player.party.length > 0) {
        player.party.forEach(m => m.hp = m.maxHp);
        queueDialogues([{ speaker: 'Hòm Công Đức & Chuông Suzu 🔔', text: 'Keng~ Keng~! Bạn thành tâm cầu nguyện trước Chính Điện Haiden. Toàn bộ đội hình đã hồi phục 100% HP!' }]);
      }
      return;
    }

    if (tile === 10) {
      window.ShintoAudio?.playSfx('ui_select');
      if (cfg.statueType === 'kitsune') {
        queueDialogues([{ speaker: 'Tượng Cáo Kitsune Quàng Yếm Đỏ 🦊', text: 'Bức tượng cáo đá uy nghiêm quàng yếm đỏ tươi: tượng bên trái ngậm chìa khóa kho thóc, tượng bên phải ngậm cuộn kinh thư của thần Inari.' }]);
      } else {
        queueDialogues([{ speaker: 'Tượng Sư Tử Đá Komainu 🦁', text: 'Cặp linh thú Komainu trấn giữ bậc thang dẫn lên Chính Điện Haiden, xua đuổi tà khí xâm nhập.' }]);
      }
      return;
    }

    if (tile === 12) {
      window.ShintoAudio?.playSfx('hit_heavy');
      queueDialogues([
        { speaker: 'Trống Lễ Hội Taiko 🥁', text: 'ĐÙNG! ĐÙNG! ĐÙNG! Tiếng trống Taiko vang dội khắp sân khấu Kagura!' },
        { speaker: 'Ame 🎀', text: 'Ya-hooo! Nghe tiếng trống này là chân Ame tự động muốn nhún nhảy theo luôn ấy!' }
      ]);
      return;
    }

    if (tile === 15) {
      window.ShintoAudio?.playSfx('ui_select');
      queueDialogues([{ speaker: 'Bia Đá Cổ & Thẻ Gỗ Ema 📜', text: 'Dòng chữ khắc mờ trên đá: "Khi tiếng chuông đồng dưới dây Shimenawa ngân vang lúc hoàng hôn, cánh cửa nối liền Nhân Giới và Ngũ Đại Thần Điện sẽ mở ra."' }]);
      return;
    }

    if (tile === 16) {
      window.ShintoAudio?.playSfx('ui_select');
      queueDialogues([{ speaker: 'Cây Thiêng Goshinboku 🌳', text: 'Cây tuyết tùng cổ thụ hàng trăm năm tuổi đứng sừng sững sau lưng Chính Điện, thân cây quấn sợi dây thừng bện Shimenawa tỏa linh khí ấm áp.' }]);
      return;
    }

    if (currentRealm === 'SPIRIT' && tile === 3) {
      if (getDefeatedGymsCount() >= 5) {
        localStorage.setItem(GAME_COMPLETED_KEY, 'true');
        updateShintoDexLockUI();
        gameState = 'ENDING';
        window.ShintoAudio?.playSfx('victory');
        document.getElementById('ending-screen').classList.remove('hidden');
      } else {
        window.ShintoAudio?.playSfx('ui_error');
        queueDialogues([
          { speaker: 'Cổng Phong Ấn Cực Bắc', text: `Cổng trở về Nhân Giới cần đủ 5 Thần Ấn để kích hoạt (Hiện tại: ${getDefeatedGymsCount()}/5).` }
        ]);
      }
    }
  }
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') movePlayer(0, -1);
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') movePlayer(0, 1);
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') movePlayer(-1, 0);
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') movePlayer(1, 0);
  if (e.code === 'Space' || e.key === 'Enter') handleInteract();
});

// ==========================================
// 9B. MENU ĐIỆN THOẠI CÁ NHÂN (NHIỆM VỤ • BẢN ĐỒ • YŌKAIDEX)
// ==========================================
const SHRINE_DIRECTIONS = {
  gym_inari: 'Cổng Vàng • Tây Nam Thánh Vực (Lv.8–12)',
  gym_uzume: 'Cổng Hồng • Đông Nam Thánh Vực (Lv.11–15)',
  gym_tsukuyomi: 'Cổng Tím • Tây Bắc Thánh Vực (Lv.14–18)',
  gym_susanoo: 'Cổng Xanh • Đông Bắc Thánh Vực (Lv.17–21)',
  gym_amaterasu: 'Cổng Đỏ • Chính Bắc Thánh Vực (Mở khi đủ 4 Ấn)'
};

function openPhoneModal(defaultTab = 'quest') {
  resetIdleTimer();
  if (gameState === 'TITLE' || gameState === 'BATTLE') return;
  window.ShintoAudio?.playSfx('ui_open');

  ['party-modal', 'bag-modal', 'yokaidex-modal'].forEach(id => {
    document.getElementById(id)?.classList.add('hidden');
  });

  const signalEl = document.getElementById('phone-signal-status');
  if (signalEl) {
    if (ameNPC.joined) {
      signalEl.textContent = '📶 Linh Giới • Ame-Net (Đã kết nối)';
      signalEl.className = 'text-emerald-300 font-bold truncate';
    } else {
      signalEl.textContent = '📵 Ngoại Tuyến (Chế độ Bản Đồ & Ghi Chú)';
      signalEl.className = 'text-amber-300 font-bold truncate';
    }
  }

  document.getElementById('phone-toast')?.classList.add('hidden');
  document.getElementById('phone-modal')?.classList.remove('hidden');
  switchPhoneTab(defaultTab);
}

function switchPhoneTab(tabName) {
  window.ShintoAudio?.playSfx('ui_select');
  const questView = document.getElementById('phone-view-quest');
  const mapView = document.getElementById('phone-view-map');
  const navQuest = document.getElementById('phone-nav-quest');
  const navMap = document.getElementById('phone-nav-map');

  if (!questView || !mapView) return;

  if (tabName === 'map') {
    questView.classList.add('hidden');
    mapView.classList.remove('hidden');
    navMap.className = 'min-h-[40px] py-2 px-2 bg-amber-400 text-stone-900 border-2 border-white uppercase';
    navQuest.className = 'min-h-[40px] py-2 px-2 bg-stone-800 hover:bg-stone-700 text-white border-2 border-stone-500 uppercase';
    renderPhoneMapTab();
  } else {
    mapView.classList.add('hidden');
    questView.classList.remove('hidden');
    navQuest.className = 'min-h-[40px] py-2 px-2 bg-amber-400 text-stone-900 border-2 border-white uppercase';
    navMap.className = 'min-h-[40px] py-2 px-2 bg-stone-800 hover:bg-stone-700 text-white border-2 border-stone-500 uppercase';
    renderPhoneQuestTab();
  }
}

function renderPhoneQuestTab() {
  const fullTextEl = document.getElementById('phone-quest-full-text');
  const badgeCountEl = document.getElementById('phone-quest-badge-count');
  const checklistEl = document.getElementById('phone-shrine-checklist');
  const ameNoteEl = document.getElementById('phone-quest-ame-note');

  const rawQuest = document.getElementById('quest-hint')?.textContent || '🎯 Nhiệm vụ: Khám phá Linh Giới.';
  if (fullTextEl) fullTextEl.textContent = rawQuest;

  const defeatedCount = getDefeatedGymsCount();
  if (badgeCountEl) badgeCountEl.textContent = `${defeatedCount}/5 Thần Ấn`;

  if (checklistEl) {
    checklistEl.innerHTML = GYM_LEADERS.map(gym => {
      const done = gym.defeated;
      return `
        <div class="p-2 border ${done ? 'bg-emerald-950/60 border-emerald-400 text-emerald-200' : 'bg-stone-950 border-stone-700 text-stone-200'}">
          <div class="flex items-center justify-between gap-1 font-bold">
            <span class="truncate">${done ? '✅' : '⛩️'} ${gym.name}</span>
            <span class="text-[11px] px-1.5 py-0.5 ${done ? 'bg-emerald-600 text-white' : 'bg-stone-800 text-amber-300'} shrink-0">
              ${done ? 'Đã nhận Ấn' : `Lv.${gym.level}`}
            </span>
          </div>
          <p class="text-[11px] text-stone-400 mt-0.5">${SHRINE_DIRECTIONS[gym.id] || 'Linh Giới'}</p>
        </div>
      `;
    }).join('');
  }

  if (ameNoteEl) {
    if (!ameNPC.joined) {
      ameNoteEl.textContent = 'Bạn chưa gặp người đồng hành ở Linh Giới. Hãy đi qua Cổng Torii lối vào và rung chuông trước Chính Điện Haiden ở giữa sân đền!';
    } else if (defeatedCount >= 5) {
      ameNoteEl.textContent = 'Tụi mình đã có đủ 5 Thần Ấn rồi! Mau tiến thẳng lên Cổng Phong Ấn cực Bắc ở Thánh Vực Trung Tâm để về Nhân Giới thôi!';
    } else {
      const ame = player.party.find(m => m.isAme);
      const eqCount = ame?.equippedIds?.length || 0;
      ameNoteEl.textContent = `Hiện cấp tối đa của Ame là Lv.${getAmeLevelCap()} (${defeatedCount}/5 Thần Ấn) và đang đeo ${eqCount}/2 Ấn. Đừng quên trò chuyện với các linh thú kể chuyện (💬) ở mỗi lãnh địa để nhận quà nhé!`;
    }
  }
}

function renderPhoneMapTab() {
  const mapCanvas = document.getElementById('phone-map-canvas');
  if (!mapCanvas) return;
  const mCtx = mapCanvas.getContext('2d');
  const cfg = getCurrentWorldConfig();
  const map = cfg.map;
  const rows = map.length;
  const cols = map[0].length;

  const regionNameEl = document.getElementById('phone-map-region-name');
  const coordsEl = document.getElementById('phone-map-coords');
  const regionDescEl = document.getElementById('phone-map-region-desc');

  if (coordsEl) coordsEl.textContent = `Cột ${player.x + 1}, Hàng ${player.y + 1}`;
  if (regionNameEl) regionNameEl.textContent = cfg.name;
  if (regionDescEl) regionDescEl.textContent = `${cfg.envDesc} (Yokai: ${cfg.specialtyText}).`;

  mCtx.clearRect(0, 0, mapCanvas.width, mapCanvas.height);
  const cellW = mapCanvas.width / cols;
  const cellH = mapCanvas.height / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tile = map[r][c];
      let color = cfg.floorColor;

      if (tile === 1) color = cfg.wallColor;
      else if (tile === 2) color = cfg.grassColor;
      else if (tile === 3 || tile === 14) color = '#DC2626';
      else if (tile === 4 || tile === 8 || tile === 16) color = '#4ADE80';
      else if (tile === 6) color = '#38BDF8';
      else if (tile === 7 || tile === 9 || tile === 15) color = '#FACC15';
      else if (tile === 11) color = '#EF4444';
      else if (tile === 13) color = '#0284C7';
      else if (tile === 17) color = '#F5F5F4';
      else if (tile === 5) {
        const gym = GYM_LEADERS.find(g => g.portalX === c && g.portalY === r);
        color = gym ? (gym.defeated ? '#64748B' : gym.color) : '#F59E0B';
      }

      mCtx.fillStyle = color;
      mCtx.fillRect(c * cellW, r * cellH, Math.ceil(cellW), Math.ceil(cellH));

      if (tile === 5 || tile === 3 || tile === 7 || tile === 9) {
        mCtx.strokeStyle = '#FFFFFF';
        mCtx.lineWidth = 1.5;
        mCtx.strokeRect(c * cellW + 0.5, r * cellH + 0.5, cellW - 1, cellH - 1);
      }
    }
  }

  const realmGod = GYM_LEADERS.find(g => g.realmId === currentRealm);
  if (realmGod) {
    mCtx.fillStyle = realmGod.color;
    mCtx.fillRect(realmGod.altarX * cellW, realmGod.altarY * cellH, cellW, cellH);
  }

  const px = player.x * cellW;
  const py = player.y * cellH;
  mCtx.fillStyle = '#FFFFFF';
  mCtx.fillRect(px, py, Math.max(6, cellW), Math.max(6, cellH));
  mCtx.strokeStyle = '#F43F5E';
  mCtx.lineWidth = 2;
  mCtx.strokeRect(px, py, Math.max(6, cellW), Math.max(6, cellH));
}

function openYokaidexFromPhone() {
  if (!ameNPC.joined) {
    window.ShintoAudio?.playSfx('ui_error');
    const toast = document.getElementById('phone-toast');
    if (toast) {
      toast.textContent = '🔒 Ứng dụng Yōkaidex chưa có sóng! Hãy gặp cô gái tóc xanh ở Linh Giới để kích hoạt.';
      toast.classList.remove('hidden');
    }
    return;
  }
  document.getElementById('phone-modal')?.classList.add('hidden');
  openYokaidexModal();
}

// ==========================================
// 10. MODAL BẢNG THÔNG SỐ ĐỘI HÌNH, TÚI ĐỒ & YŌKAIDEX
// ==========================================
let selectedPartyDetailIdx = 0;

function openPartyModal(fromBattle = false) {
  if (fromBattle && currentBattle?.type === 'PVP') {
    window.ShintoAudio?.playSfx('ui_error');
    alert('🚫 Trận đấu 2v2 PvP không có linh thể dự bị!');
    return;
  }
  resetIdleTimer();
  if (!ameNPC.joined || player.party.length === 0) return;
  if (gameState !== 'EXPLORE' && !fromBattle) return;
  window.ShintoAudio?.playSfx('ui_open');
  inBattleModalMode = fromBattle;
  if (selectedPartyDetailIdx >= player.party.length) selectedPartyDetailIdx = 0;

  renderPartyStatsTable();
  selectPartyDetail(selectedPartyDetailIdx);
  document.getElementById('party-modal').classList.remove('hidden');
}

function renderPartyStatsTable() {
  const tbody = document.getElementById('party-table-body');
  tbody.innerHTML = '';
  const ameCap = getAmeLevelCap();

  player.party.forEach((member, idx) => {
    const baseAtk = member.isAme ? member.baseAtk : member.atk;
    const totalAtk = member.isAme ? member.getAtk() : member.atk;
    const bonusAtk = totalAtk - baseAtk;

    const baseDef = member.isAme ? member.baseDef : member.def;
    const totalDef = member.isAme ? member.getDef() : member.def;
    const bonusDef = totalDef - baseDef;

    let slotTag = '<span class="bg-stone-700 text-stone-300 px-1.5 py-0.5 text-[10px] font-bold">Dự bị</span>';
    if (idx === 0) slotTag = '<span class="bg-sky-600 text-white px-1.5 py-0.5 text-[10px] font-bold">VT 1</span>';
    else if (idx === 1) slotTag = '<span class="bg-amber-400 text-stone-900 px-1.5 py-0.5 text-[10px] font-bold">VT 2</span>';

    const isAtCap = member.isAme && member.level >= ameCap;
    const expPct = isAtCap ? 100 : Math.min(100, Math.floor((member.exp / member.maxExp) * 100));
    const lvLabel = member.isAme ? `Lv.${member.level}/${ameCap}` : `Lv.${member.level}`;
    const expLabel = isAtCap ? 'MAX (Trần Ấn)' : `${member.exp}/${member.maxExp}`;

    const tr = document.createElement('tr');
    tr.className = `cursor-pointer hover:bg-stone-800 ${selectedPartyDetailIdx === idx ? 'bg-sky-950/70' : ''}`;
    tr.onclick = () => selectPartyDetail(idx);

    tr.innerHTML = `
      <td class="p-1.5 whitespace-nowrap">${slotTag}</td>
      <td class="p-1.5 font-bold text-amber-300 whitespace-nowrap">${member.name}</td>
      <td class="p-1.5 text-center whitespace-nowrap">
        <div class="font-bold text-white">${lvLabel}</div>
        <div class="w-14 h-1.5 bg-stone-700 mx-auto mt-0.5 border border-stone-500">
          <div class="h-full ${isAtCap ? 'bg-amber-400' : 'bg-sky-400'}" style="width:${expPct}%"></div>
        </div>
        <div class="text-[9px] ${isAtCap ? 'text-amber-300' : 'text-stone-400'}">${expLabel}</div>
      </td>
      <td class="p-1.5 text-center font-bold ${member.hp > 0 ? 'text-emerald-400' : 'text-rose-500'} whitespace-nowrap">${member.hp}/${member.maxHp}</td>
      <td class="p-1.5 text-center font-bold text-rose-300 whitespace-nowrap">${totalAtk}${bonusAtk > 0 ? `<span class="text-[10px] text-amber-300">(+${bonusAtk})</span>` : ''}</td>
      <td class="p-1.5 text-center font-bold text-sky-300 whitespace-nowrap">${totalDef}${bonusDef > 0 ? `<span class="text-[10px] text-amber-300">(+${bonusDef})</span>` : ''}</td>
      <td class="p-1.5 text-center font-bold text-purple-300 whitespace-nowrap">${member.spd}</td>
      <td class="p-1.5 text-center whitespace-nowrap" onclick="event.stopPropagation()">
        ${member.hp > 0 ? `
          <div class="flex justify-center gap-1">
            ${idx !== 0 ? `<button onclick="assignPartySlot(${idx}, 0)" class="px-1.5 py-0.5 bg-sky-600 hover:bg-sky-500 text-white font-bold text-[10px] border border-white">VT1</button>` : ''}
            ${idx !== 1 && player.party.length > 1 ? `<button onclick="assignPartySlot(${idx}, 1)" class="px-1.5 py-0.5 bg-amber-400 hover:bg-amber-300 text-stone-900 font-bold text-[10px] border border-white">VT2</button>` : ''}
          </div>
        ` : '<span class="text-[10px] text-rose-400">Gục</span>'}
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function selectPartyDetail(idx) {
  window.ShintoAudio?.playSfx('ui_select', { volume: 0.45 });
  selectedPartyDetailIdx = idx;
  renderPartyStatsTable();
  const member = player.party[idx];
  if (!member) return;

  const movesList = member.isAme ? member.getMoves() : member.moves;
  const equippedText = member.isAme
    ? (member.equippedIds.length > 0 ? member.equippedIds.map(id => SACRED_SEALS[id].name).join(' + ') : 'Chưa đeo Thần Ấn nào')
    : 'Linh thể đồng hành';

  const lvText = member.isAme ? `Lv.${member.level}/${getAmeLevelCap()}` : `Lv.${member.level}`;
  const detailEl = document.getElementById('party-member-detail');
  detailEl.innerHTML = `
    <div class="flex flex-wrap justify-between items-center gap-1 mb-1">
      <strong class="text-amber-300">${member.name} (${lvText})</strong>
      <span class="text-[11px] text-rose-300">Trang bị: ${equippedText}</span>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px]">
      ${movesList.map(m => `<div class="bg-stone-900 px-1.5 py-0.5 border ${m.name.startsWith('✨') ? 'border-amber-400 text-amber-200' : 'border-stone-600'} truncate">▸ <span class="font-bold">${m.name}</span> <span class="text-sky-300">[${m.type} • PWR ${m.power}]</span></div>`).join('')}
    </div>
  `;
}

function assignPartySlot(fromIdx, targetSlot) {
  resetIdleTimer();
  window.ShintoAudio?.playSfx('ui_select');
  const temp = player.party[targetSlot];
  player.party[targetSlot] = player.party[fromIdx];
  player.party[fromIdx] = temp;
  selectedPartyDetailIdx = targetSlot;

  if (inBattleModalMode && currentBattle) {
    closeModals();
    syncActiveSlots();
    updateBattleUI();
    queuePlayerBattleAction({ type: 'switch', actorSlot: currentBattle.commandingSlot });
  } else {
    renderPartyStatsTable();
    selectPartyDetail(targetSlot);
  }
}

function openBagModal(fromBattle = false) {
  if (fromBattle && currentBattle?.type === 'PVP') {
    window.ShintoAudio?.playSfx('ui_error');
    alert('🚫 Chế độ PvP khóa hoàn toàn Túi Đồ & Bánh Dango!');
    return;
  }
  resetIdleTimer();
  if (gameState !== 'EXPLORE' && !fromBattle) return;
  window.ShintoAudio?.playSfx('ui_open');
  inBattleModalMode = fromBattle;

  const noticeEl = document.getElementById('bag-notice');
  const ame = player.party.find(m => m.isAme);
  const resMove = ame ? getResonanceMove(ame.equippedIds) : null;

  if (showAmeYokaidexTip && !fromBattle) {
    noticeEl.innerHTML = `<strong class="text-rose-400">Ame 🎀:</strong> "Tớ vừa phù phép cài ứng dụng <strong class="text-amber-300">Yōkaidex</strong> vào điện thoại của cậu rồi đó! Bấm <strong class="text-amber-300">[Sử Dụng]</strong> điện thoại để mở tra cứu nhé!"`;
    noticeEl.classList.remove('hidden');
  } else if (resMove) {
    noticeEl.innerHTML = `✨ <strong class="text-amber-300">Cộng Hưởng Kích Hoạt:</strong> Ame đã mở khóa chiêu <strong class="text-sky-300">${resMove.name} [PWR ${resMove.power}]</strong> — ${resMove.desc}`;
    noticeEl.classList.remove('hidden');
  } else {
    noticeEl.classList.add('hidden');
  }

  const listEl = document.getElementById('bag-list');
  listEl.innerHTML = '';

  player.bag.forEach((item, idx) => {
    if (item.count <= 0 && item.type !== 'equip' && item.type !== 'phone') return;
    const isEquipped = item.type === 'equip' && ame && ame.equippedIds.includes(item.id);
    const showCount = item.type !== 'equip' && item.type !== 'phone';

    const row = document.createElement('div');
    row.className = 'bg-stone-800 border-2 border-stone-600 p-2.5 flex justify-between items-center gap-2 text-sm';
    row.innerHTML = `
      <div>
        <p class="font-bold text-amber-300 text-base">${item.name} ${showCount ? `(x${item.count})` : ''}</p>
        <p class="text-xs text-stone-300">${item.desc}</p>
      </div>
      <button onclick="useBagItem(${idx})" class="px-3 py-1.5 font-bold uppercase text-xs shrink-0 border-2 border-white ${
        isEquipped ? 'bg-emerald-500 text-stone-900' : (item.type === 'phone' ? 'bg-sky-600 text-white' : 'bg-rose-600 text-white')
      }">
        ${item.type === 'equip' ? (isEquipped ? 'Đang Đeo' : 'Trang Bị') : 'Sử Dụng'}
      </button>
    `;
    listEl.appendChild(row);
  });

  document.getElementById('bag-modal').classList.remove('hidden');
}

function useBagItem(idx) {
  resetIdleTimer();
  const item = player.bag[idx];
  const ame = player.party.find(m => m.isAme);

  if (item.type === 'phone') {
    window.ShintoAudio?.playSfx('ui_select');
    if (item.hasYokaidex) showAmeYokaidexTip = false;
    document.getElementById('bag-modal').classList.add('hidden');
    openPhoneModal('quest');
    return;
  }

  if (item.type === 'equip') {
    const eqIdx = ame.equippedIds.indexOf(item.id);
    if (eqIdx !== -1) {
      ame.equippedIds.splice(eqIdx, 1);
      window.ShintoAudio?.playSfx('seal_toggle');
    } else {
      if (ame.equippedIds.length >= 2) ame.equippedIds.shift();
      ame.equippedIds.push(item.id);
      window.ShintoAudio?.playSfx('seal_equip');
      if (getResonanceMove(ame.equippedIds)) {
        setTimeout(() => window.ShintoAudio?.playSfx('resonance_chime'), 150);
      }
    }
    openBagModal(inBattleModalMode);
    if (inBattleModalMode) updateBattleUI();
    return;
  }

  if (item.type === 'heal') {
    const targetIdx = inBattleModalMode ? currentBattle.activeSlotIndices[currentBattle.commandingSlot] : 0;
    const targetMember = player.party[targetIdx] || player.party[0];
    if (targetMember.hp >= targetMember.maxHp) {
      window.ShintoAudio?.playSfx('ui_error');
      alert(`${targetMember.name} đã đầy máu rồi!`);
      return;
    }
    item.count--;
    window.ShintoAudio?.playSfx('buff_heal');
    let healAmt = item.amount;
    if (inBattleModalMode && currentBattle.type === 'GYM' && currentBattle.gymRef.passive.id === 'silent_moon') {
      healAmt = Math.floor(healAmt * 0.7);
    }
    targetMember.hp = Math.min(targetMember.maxHp, targetMember.hp + healAmt);
    closeModals();
    if (inBattleModalMode) {
      updateBattleUI();
      queuePlayerBattleAction({
        type: 'item_heal',
        actorSlot: currentBattle.commandingSlot,
        itemName: item.name,
        targetName: targetMember.name,
        healAmt
      });
    }
  } else if (item.type === 'catch') {
    if (!inBattleModalMode) {
      window.ShintoAudio?.playSfx('ui_error');
      alert('Chỉ có thể ném Lá Bùa Ofuda khi đang chạm trán Yokai/Kami hoang dã!');
      return;
    }
    window.ShintoAudio?.playSfx('ofuda_throw');
    closeModals();
    attemptCatchWildSpirit(item);
  }
}

// ==========================================
// ỨNG DỤNG YŌKAIDEX (DÙNG ART THƯỜNG item.image)
// ==========================================
let ydexFiltered = [];

function getDexEntityPool() {
  if (typeof validShintoEntities !== 'undefined' && Array.isArray(validShintoEntities)) {
    return validShintoEntities;
  }
  return typeof shintoEntities !== 'undefined' ? shintoEntities : [];
}

function openYokaidexModal() {
  resetIdleTimer();
  window.ShintoAudio?.playSfx('ui_open');
  const totalPool = getDexEntityPool();
  document.getElementById('ydex-progress').textContent = `Đã gặp: ${player.seenIds.length}/${totalPool.length} • Thu phục: ${player.caughtIds.length}/${totalPool.length}`;
  document.getElementById('ydex-ame-quote').textContent = `"${AME_DIALOGUES.yokaidex}"`;
  filterYokaidex('all');
  document.getElementById('yokaidex-modal').classList.remove('hidden');
}

function filterYokaidex(category) {
  window.ShintoAudio?.playSfx('ui_select', { volume: 0.5 });
  const pool = getDexEntityPool();
  ydexFiltered = category === 'all' ? [...pool] : pool.filter(e => e.category === category);

  document.querySelectorAll('.ydex-filter').forEach(btn => {
    const isMatch = btn.textContent.toLowerCase().includes(category) || (category === 'all' && btn.textContent.includes('Tất'));
    btn.classList.toggle('bg-amber-300', isMatch);
    btn.classList.toggle('bg-white', !isMatch);
  });

  renderYokaidexList();
  if (ydexFiltered.length > 0) selectYokaidexEntry(0);
}

function renderYokaidexList() {
  const listEl = document.getElementById('ydex-list');
  listEl.innerHTML = '';

  ydexFiltered.forEach((item, idx) => {
    const isCaught = player.caughtIds.includes(item.id);
    const isSeen = isCaught || player.seenIds.includes(item.id);
    const numStr = String(idx + 1).padStart(3, '0');

    const displayName = isSeen ? item.name : '?????';
    const statusIcon = isCaught
      ? '<span class="text-emerald-400 font-bold shrink-0">★</span>'
      : (isSeen ? '<span class="text-sky-400 font-bold shrink-0">👁️</span>' : '<span class="text-stone-500 text-xs shrink-0">🔒</span>');

    const btn = document.createElement('button');
    btn.className = `ydex-row w-full text-left px-2 py-1.5 bg-stone-800 hover:bg-stone-700 ${isSeen ? 'text-white' : 'text-stone-400'} border border-stone-600 flex items-center justify-between gap-1 text-xs md:text-sm`;
    btn.innerHTML = `
      <span class="truncate"><strong class="text-amber-300">#${numStr}</strong> ${displayName}</span>
      ${statusIcon}
    `;
    btn.onclick = () => selectYokaidexEntry(idx);
    listEl.appendChild(btn);
  });
}

function selectYokaidexEntry(idx) {
  const item = ydexFiltered[idx];
  if (!item) return;

  const isCaught = player.caughtIds.includes(item.id);
  const isSeen = isCaught || player.seenIds.includes(item.id);
  const unlockedLoreIds = getUnlockedLoreIds();

  if (isSeen) {
    window.ShintoAudio?.playYokaiCry(item.id);
  }

  document.querySelectorAll('.ydex-row').forEach((row, rIdx) => {
    row.classList.toggle('bg-amber-300', rIdx === idx);
    row.classList.toggle('text-stone-900', rIdx === idx);
    row.classList.toggle('font-bold', rIdx === idx);
    row.classList.toggle('bg-stone-800', rIdx !== idx);
    if (rIdx !== idx) {
      const rowItem = ydexFiltered[rIdx];
      const rowSeen = player.caughtIds.includes(rowItem.id) || player.seenIds.includes(rowItem.id);
      row.classList.toggle('text-white', rowSeen);
      row.classList.toggle('text-stone-400', !rowSeen);
    }
  });

  document.getElementById('ydex-num').textContent = `#${String(idx + 1).padStart(3, '0')}`;

  const imgEl = document.getElementById('ydex-img');
  const unknownIcon = document.getElementById('ydex-unknown-icon');
  const statusBadge = document.getElementById('ydex-status-badge');
  const statsBox = document.getElementById('ydex-stats-box');
  const movesEl = document.getElementById('ydex-moves');
  movesEl.innerHTML = '';

  const godSecretLores = STORY_NPCS
    .filter(n => n.relatedGodId === item.id)
    .map(n => n.secretLore);
  const secretLoreSuffix = (godSecretLores.length > 0 && unlockedLoreIds.includes(item.id))
    ? `\n\n${godSecretLores.join('\n')}`
    : '';

  if (!isSeen) {
    imgEl.classList.add('hidden');
    unknownIcon.classList.remove('hidden');
    statusBadge.textContent = '🔒 CHƯA GẶP';
    statusBadge.className = 'bg-stone-700 text-stone-200 px-1 font-bold text-[10px]';

    document.getElementById('ydex-kanji').textContent = '？？？';
    document.getElementById('ydex-name').textContent = '????? (Chưa khám phá)';
    document.getElementById('ydex-element').textContent = '???';
    statsBox.textContent = 'HP: ???  |  ATK: ???  |  DEF: ???  |  SPD: ???';
    document.getElementById('ydex-lore').textContent = 'Chưa có dữ liệu! Hãy khám phá 5 Lãnh Địa Thần Thoại để chạm trán thực thể này.' + secretLoreSuffix;

    movesEl.innerHTML = `<div class="bg-stone-200 border border-stone-500 px-2 py-1.5 text-stone-600 text-center font-bold">🔒 Dữ liệu chiêu thức đang bị khóa</div>`;
    return;
  }

  imgEl.classList.remove('hidden', 'img-pixel');
  imgEl.classList.add('img-illustration');
  imgEl.onerror = () => {
    imgEl.onerror = null;
    if (item.battleSprite) imgEl.src = item.battleSprite;
  };
  imgEl.src = item.image;
  unknownIcon.classList.add('hidden');

  document.getElementById('ydex-kanji').textContent = item.kanji;
  document.getElementById('ydex-name').textContent = item.name;
  document.getElementById('ydex-element').textContent = item.element || 'Tâm Linh';

  if (isCaught) {
    statusBadge.textContent = item.category === 'kami' ? '★ ĐÃ NHẬN THẦN ẤN' : '★ ĐÃ THU PHỤC';
    statusBadge.className = 'bg-emerald-500 text-stone-900 px-1 font-bold text-[10px]';

    const st = item.stats || { hp: '?', atk: '?', def: '?', spd: '?' };
    statsBox.textContent = `HP: ${st.hp}  |  ATK: ${st.atk}  |  DEF: ${st.def}  |  SPD: ${st.spd}`;
    document.getElementById('ydex-lore').textContent = item.details + secretLoreSuffix;

    (item.moves || []).forEach(m => {
      const tag = document.createElement('div');
      tag.className = 'bg-stone-100 border border-stone-900 px-2 py-1 text-xs';
      tag.innerHTML = `
        <div class="flex justify-between font-bold text-stone-900">
          <span>▸ ${m.name}</span>
          <span class="text-red-700">[${m.type} • PWR ${m.power}]</span>
        </div>
        <div class="text-[10px] text-stone-700">${m.desc || ''}</div>
      `;
      movesEl.appendChild(tag);
    });
  } else {
    statusBadge.textContent = '👁️ ĐÃ CHẠM TRÁN';
    statusBadge.className = 'bg-sky-500 text-white px-1 font-bold text-[10px]';

    statsBox.textContent = 'HP: ???  |  ATK: ???  |  DEF: ???  |  SPD: ??? (Thu phục để mở)';
    document.getElementById('ydex-lore').textContent = `${item.summary} (Hãy thu phục bằng Lá Bùa Ofuda hoặc đánh bại để mở khóa truyền thuyết chi tiết!)` + secretLoreSuffix;

    movesEl.innerHTML = `<div class="bg-amber-100 border border-amber-600 px-2 py-1.5 text-stone-800 text-center">👁️ Đã ghi nhận hệ <strong>${item.element}</strong>. Thu phục để giải mã bộ 4 chiêu thức!</div>`;
  }
}

function closeModals() {
  window.ShintoAudio?.playSfx('ui_close', { volume: 0.5 });
  document.getElementById('party-modal')?.classList.add('hidden');
  document.getElementById('bag-modal')?.classList.add('hidden');
  document.getElementById('phone-modal')?.classList.add('hidden');
  document.getElementById('yokaidex-modal')?.classList.add('hidden');
  inBattleModalMode = false;
}

// ==========================================
// 11. HỆ THỐNG CHIẾN ĐẤU (DÙNG PIXEL ART battleSprite)
// ==========================================
let currentBattle = null;
let isTurnBusy = false;

function createCombatModifiers() {
  return { atkMod: 0, defMod: 0, spdMod: 0, evaMod: 0, stunned: false, burn: 0, evadeTurn: false, reflectTurn: false, danceStacks: 0 };
}

function applySpriteWithFallback(imgEl, primarySrc, fallbackSrc, entityId = null) {
  if (!imgEl) return;
  const candidates = [
    ...getPixelSpriteList(entityId, primarySrc),
    ...(primarySrc && !primarySrc.includes('pixel') ? [primarySrc] : []),
    ...(fallbackSrc ? [fallbackSrc] : [])
  ].filter(Boolean);

  const uniqueQueue = [...new Set(candidates)];
  let attempt = 0;

  const tryLoadNext = () => {
    if (attempt >= uniqueQueue.length) return;
    const rawPath = uniqueQueue[attempt++];
    imgEl.onerror = tryLoadNext;
    imgEl.src = encodeURI(rawPath);
  };

  tryLoadNext();
}

function startWildBattle() {
  resetIdleTimer();
  try {
    const cfg = getCurrentWorldConfig();
    const pool = getDexEntityPool().filter(e => e.category === 'yokai');

    const tpl = pickRegionalYokai(pool, cfg.yokaiWeights) || {
      id: 'tanuki',
      name: 'Bake-danuki',
      image: 'assets/images/Tanuki.jpeg',
      battleSprite: 'assets/pixel/tanuki pixel.png',
      stats: { hp: 160, atk: 21, def: 17, spd: 20 },
      moves: [
        { name: 'Cú Húc Bụng Mỡ', type: 'Vật Lý', power: 36, effect: 'damage' },
        { name: 'Trống Bụng Bùm Bùm', type: 'Âm', power: 32, effect: 'damage' }
      ]
    };

    const wildMedia = getEntityMedia(tpl.id, tpl.image);

    registerDexSeen(tpl.id);
    window.ShintoAudio?.playSfx('battle_start');
    window.ShintoAudio?.playYokaiCry(tpl.id);
    window.ShintoAudio?.resetLowHpWarnings();

    const [minLv, maxLv] = cfg.levelRange || [5, 8];
    const wildLv = minLv + Math.floor(Math.random() * (maxLv - minLv + 1));
    const scaleFactor = 1 + Math.max(0, wildLv - 6) * 0.08;
    const baseSt = tpl.stats || { hp: 150, atk: 22, def: 16, spd: 20 };

    const scaledHp = Math.floor(baseSt.hp * scaleFactor);
    const scaledAtk = Math.floor(baseSt.atk * scaleFactor);
    const scaledDef = Math.floor(baseSt.def * scaleFactor);
    const scaledSpd = Math.floor(baseSt.spd * scaleFactor);

    gameState = 'BATTLE';
    isTurnBusy = false;
    currentBattle = {
      type: 'WILD',
      maxSlots: 1,
      activeSlotIndices: [],
      slotMods: [createCombatModifiers(), createCombatModifiers()],
      commandingSlot: 0,
      queuedActions: [],
      enemy: {
        id: tpl.id,
        name: tpl.name,
        image: wildMedia.image,
        battleSprite: wildMedia.battleSprite,
        level: wildLv,
        hp: scaledHp,
        maxHp: scaledHp,
        atk: scaledAtk,
        def: scaledDef,
        spd: scaledSpd,
        moves: tpl.moves || [{ name: 'Tập Kích', type: 'Vật Lý', power: 35, effect: 'damage' }],
        mods: createCombatModifiers()
      }
    };

    closeBattleAuraModal();
    setupBattleScreen(`⚠️ ${currentBattle.enemy.name} (Lv.${wildLv} • ${cfg.name}) xuất hiện!`);

    if (!hasSeenBattleTutorial) {
      hasSeenBattleTutorial = true;
      document.getElementById('battle-tutorial-text').textContent = `"${AME_DIALOGUES.tutorial}"`;
      document.getElementById('battle-tutorial-overlay').classList.remove('hidden');
    }
  } catch (err) {
    console.error('Lỗi khởi tạo trận đấu:', err);
    gameState = 'EXPLORE';
    isTurnBusy = false;
  }
}

function closeBattleTutorial() {
  resetIdleTimer();
  window.ShintoAudio?.playSfx('ui_close');
  document.getElementById('battle-tutorial-overlay').classList.add('hidden');
}

function startGymBattle(gym) {
  resetIdleTimer();
  try {
    registerDexSeen(gym.dexId);
    window.ShintoAudio?.playBgm('god_battle');
    window.ShintoAudio?.playSfx('battle_start');
    window.ShintoAudio?.playYokaiCry(gym.dexId);
    window.ShintoAudio?.resetLowHpWarnings();

    gameState = 'BATTLE';
    isTurnBusy = false;

    const media = getEntityMedia(gym.dexId, gym.image);

    currentBattle = {
      type: 'GYM',
      gymRef: gym,
      maxSlots: 2,
      activeSlotIndices: [],
      slotMods: [createCombatModifiers(), createCombatModifiers()],
      commandingSlot: 0,
      queuedActions: [],
      amaterasuShieldBroken: false,
      enemy: {
        id: gym.id,
        dexId: gym.dexId,
        name: gym.name,
        image: media.image,
        battleSprite: media.battleSprite,
        level: gym.level,
        hp: gym.maxHp,
        maxHp: gym.maxHp,
        atk: gym.atk,
        def: gym.def,
        spd: gym.spd,
        moves: gym.moves,
        passive: gym.passive,
        mods: createCombatModifiers()
      }
    };

    closeBattleAuraModal();
    setupBattleScreen(gym.passive.startMsg);
  } catch (err) {
    console.error('Lỗi khởi tạo trận đấu Thần:', err);
    gameState = 'EXPLORE';
    isTurnBusy = false;
  }
}

function syncActiveSlots() {
  if (!player.party.some(m => m.hp > 0)) {
    player.party.forEach(m => m.hp = m.maxHp);
  }
  const aliveIndices = [];
  player.party.forEach((m, idx) => {
    if (m.hp > 0 && aliveIndices.length < currentBattle.maxSlots) {
      aliveIndices.push(idx);
    }
  });
  currentBattle.activeSlotIndices = aliveIndices;
}

function setupBattleScreen(introLog) {
  syncActiveSlots();
  currentBattle.commandingSlot = 0;
  currentBattle.queuedActions = [];
  updateBattleUI();
  promptCommandForCurrentSlot(introLog);
  document.getElementById('battle-screen').classList.remove('hidden');
}

function promptCommandForCurrentSlot(prefixMsg = '') {
  showMainBattleMenu();
  const slotIdx = currentBattle.commandingSlot;
  const member = player.party[currentBattle.activeSlotIndices[slotIdx]];
  const logEl = document.getElementById('battle-log');
  if (prefixMsg) {
    logEl.textContent = `${prefixMsg} ▸ Lượt chọn của ${member.name}:`;
  } else {
    logEl.textContent = `▸ Lượt chọn hành động của ${member.name}:`;
  }
}

function updateBattleUI() {
  const enemy = currentBattle.enemy;

  document.getElementById('enemy-name').textContent = enemy.name;
  document.getElementById('enemy-lv').textContent = `Lv.${enemy.level}`;

  const enemySpriteEl = document.getElementById('enemy-sprite');
  enemySpriteEl.classList.remove('img-illustration');
  enemySpriteEl.classList.add('img-pixel');
  applySpriteWithFallback(enemySpriteEl, enemy.battleSprite || enemy.image, enemy.image, enemy.dexId || enemy.id);

  document.getElementById('enemy-hp-text').textContent = `${Math.max(0, enemy.hp)}/${enemy.maxHp}`;
  document.getElementById('enemy-hp-bar').style.width = `${Math.max(0, (enemy.hp / enemy.maxHp) * 100)}%`;

  const passiveBadge = document.getElementById('enemy-passive-badge');
  if (passiveBadge) {
    if (enemy.passive) {
      passiveBadge.textContent = enemy.passive.badge;
      passiveBadge.classList.remove('hidden');
    } else {
      passiveBadge.classList.add('hidden');
    }
  }

  const envBadge = document.getElementById('battle-env-badge');
  if (envBadge) {
    if (currentBattle.type === 'GYM' && currentBattle.gymRef) {
      const realmCfg = WORLD_MAPS[currentBattle.gymRef.realmId];
      envBadge.textContent = `⛩️ ${realmCfg ? realmCfg.name : 'Thần Điện'}`;
      envBadge.classList.remove('hidden');
    } else {
      envBadge.classList.add('hidden');
    }
  }

  const ameCap = getAmeLevelCap();

  for (let s = 0; s < 2; s++) {
    const slotContainer = document.getElementById(`ally-slot-${s}`);
    if (!slotContainer) continue;

    const partyIdx = currentBattle.activeSlotIndices[s];
    if (partyIdx === undefined || !player.party[partyIdx]) {
      slotContainer.classList.add('hidden');
      continue;
    }

    slotContainer.classList.remove('hidden');
    const ally = player.party[partyIdx];
    const isCommanding = !isTurnBusy && currentBattle.commandingSlot === s;
    slotContainer.classList.toggle('ring-4', isCommanding);
    slotContainer.classList.toggle('ring-amber-300', isCommanding);

    const isAtCap = ally.isAme && ally.level >= ameCap;
    document.getElementById(`player-name-${s}`).textContent = ally.name;
    document.getElementById(`player-lv-${s}`).textContent = ally.isAme ? `Lv.${ally.level}/${ameCap}` : `Lv.${ally.level}`;
    document.getElementById(`player-hp-${s}`).textContent = `${Math.max(0, ally.hp)}/${ally.maxHp}`;
    document.getElementById(`player-hp-bar-${s}`).style.width = `${Math.max(0, (ally.hp / ally.maxHp) * 100)}%`;
    document.getElementById(`player-exp-${s}`).textContent = isAtCap ? 'MAX' : `${ally.exp}/${ally.maxExp}`;

    const ameCanvas = document.getElementById(`battle-ame-canvas-${s}`);
    const allyImg = document.getElementById(`battle-ally-img-${s}`);
    if (ally.isAme) {
      ameCanvas.classList.remove('hidden');
      allyImg.classList.add('hidden');
      const bCtx = ameCanvas.getContext('2d');
      bCtx.clearRect(0, 0, 64, 64);
      drawAmeSprite(bCtx, 0, 0, 4);
    } else {
      ameCanvas.classList.add('hidden');
      allyImg.classList.remove('hidden', 'img-illustration');
      allyImg.classList.add('img-pixel');
      applySpriteWithFallback(allyImg, ally.battleSprite || ally.image, ally.image, ally.id);
    }
  }
}

function showMainBattleMenu() {
  document.getElementById('battle-main-menu').classList.remove('hidden');
  document.getElementById('battle-moves-menu').classList.add('hidden');
}

function showMovesMenu() {
  if (currentBattle?.type === 'PVP') { pvpShowMovesMenu(); return; }
  if (isTurnBusy) return;
  window.ShintoAudio?.playSfx('ui_open');
  const partyIdx = currentBattle.activeSlotIndices[currentBattle.commandingSlot];
  const ally = player.party[partyIdx];
  const moves = ally.isAme ? ally.getMoves() : ally.moves;
  const container = document.getElementById('battle-moves-menu');
  container.innerHTML = '';

  moves.forEach(move => {
    const isRes = move.name.startsWith('✨');
    const btn = document.createElement('button');
    btn.className = `${isRes ? 'bg-amber-500 hover:bg-amber-400 text-stone-900' : 'bg-sky-600 hover:bg-sky-500 text-white'} min-h-[44px] py-1.5 px-2 border-2 border-white text-left leading-tight`;
    btn.innerHTML = `<div class="truncate">${move.name}</div><div class="text-[10px] ${isRes ? 'text-stone-900' : 'text-amber-200'}">[${move.type} • PWR ${move.power}]</div>`;
    btn.onclick = () => {
      window.ShintoAudio?.playSfx('ui_select');
      queuePlayerBattleAction({
        type: 'move',
        actorSlot: currentBattle.commandingSlot,
        move
      });
    };
    container.appendChild(btn);
  });

  const backBtn = document.createElement('button');
  backBtn.className = 'min-h-[44px] bg-stone-600 hover:bg-stone-500 text-white py-1.5 px-2 border-2 border-white uppercase';
  backBtn.textContent = '↩ Quay Lại';
  backBtn.onclick = () => {
    window.ShintoAudio?.playSfx('ui_back');
    showMainBattleMenu();
  };
  container.appendChild(backBtn);

  document.getElementById('battle-main-menu').classList.add('hidden');
  container.classList.remove('hidden');
}

function queuePlayerBattleAction(action) {
  if (isTurnBusy) return;
  currentBattle.queuedActions.push(action);

  if (currentBattle.commandingSlot + 1 < currentBattle.activeSlotIndices.length) {
    currentBattle.commandingSlot++;
    updateBattleUI();
    promptCommandForCurrentSlot();
    return;
  }

  resolveBattleRound();
}

function resolveBattleRound() {
  isTurnBusy = true;
  showMainBattleMenu();
  updateBattleUI();

  const enemy = currentBattle.enemy;
  const enemyMove = enemy.moves[Math.floor(Math.random() * enemy.moves.length)];
  const allActions = [
    ...currentBattle.queuedActions,
    { type: 'enemy_move', move: enemyMove }
  ];

  allActions.forEach(act => {
    if (act.type === 'enemy_move') {
      act.speed = enemy.spd + enemy.mods.spdMod + (act.move.priority ? 100 : 0);
    } else {
      const member = player.party[currentBattle.activeSlotIndices[act.actorSlot]];
      const mods = currentBattle.slotMods[act.actorSlot];
      act.speed = (member ? member.spd + mods.spdMod : 0) + (act.move?.priority ? 100 : 0);
    }
  });
  allActions.sort((a, b) => b.speed - a.speed);

  let stepIdx = 0;

  function runNextStep() {
    if (enemy.hp <= 0) {
      handleBattleVictory();
      return;
    }
    if (!player.party.some(m => m.hp > 0)) {
      handlePartyDefeat();
      return;
    }

    if (stepIdx >= allActions.length) {
      applyEndOfTurnEffects(() => {
        if (enemy.hp <= 0) {
          handleBattleVictory();
          return;
        }
        syncActiveSlots();
        if (!player.party.some(m => m.hp > 0)) {
          handlePartyDefeat();
          return;
        }
        window.ShintoAudio?.checkLowHpWarning(player.party);
        isTurnBusy = false;
        currentBattle.commandingSlot = 0;
        currentBattle.queuedActions = [];
        updateBattleUI();
        promptCommandForCurrentSlot();
      });
      return;
    }

    const act = allActions[stepIdx++];
    executeSingleAction(act, () => {
      updateBattleUI();
      window.ShintoAudio?.checkLowHpWarning(player.party);
      setTimeout(runNextStep, 1150);
    });
  }

  runNextStep();
}

function executeSingleAction(act, done) {
  const logEl = document.getElementById('battle-log');
  const enemy = currentBattle.enemy;
  const passiveId = enemy.passive?.id || null;

  if (act.type === 'switch') {
    const member = player.party[currentBattle.activeSlotIndices[act.actorSlot]];
    logEl.textContent = `🔄 ${member.name} bước vào vị trí chiến đấu!`;
    done();
    return;
  }

  if (act.type === 'item_heal') {
    logEl.textContent = `🍡 Dùng ${act.itemName}! ${act.targetName} hồi ${act.healAmt} HP!`;
    done();
    return;
  }

  if (act.type === 'move') {
    const partyIdx = currentBattle.activeSlotIndices[act.actorSlot];
    const ally = player.party[partyIdx];
    const mods = currentBattle.slotMods[act.actorSlot];

    if (!ally || ally.hp <= 0) { done(); return; }
    if (mods.stunned) {
      mods.stunned = false;
      logEl.textContent = `💫 ${ally.name} đang bị choáng nên không thể hành động!`;
      done();
      return;
    }

    const move = act.move;
    const eff = move.effect || 'damage';

    if (eff === 'cleanse_party') {
      let healVal = Math.floor(ally.maxHp * (move.pct || 0.35));
      if (passiveId === 'silent_moon') healVal = Math.floor(healVal * 0.7);
      ally.hp = Math.min(ally.maxHp, ally.hp + healVal);
      currentBattle.slotMods.forEach(m => {
        if (m.atkMod < 0) m.atkMod = 0;
        if (m.defMod < 0) m.defMod = 0;
        if (m.spdMod < 0) m.spdMod = 0;
        if (m.evaMod < 0) m.evaMod = 0;
        m.stunned = false;
        m.burn = 0;
      });
      logEl.textContent = `🍬 ${ally.name} dùng [${move.name}]! Hồi ${healVal} HP & xóa sạch hiệu ứng xấu toàn đội!`;
      window.ShintoAudio?.playMoveSfx(move);
      done();
      return;
    }

    if (eff === 'evade_turn') {
      mods.evadeTurn = true;
      logEl.textContent = `👻 ${ally.name} dùng [${move.name}] và ẩn mình khỏi tầm nhìn!`;
      window.ShintoAudio?.playMoveSfx(move);
      done();
      return;
    }

    if (eff === 'heal' || eff === 'heal_pct') {
      let healVal = eff === 'heal_pct' ? Math.floor(ally.maxHp * move.pct) : move.value;
      if (passiveId === 'silent_moon') healVal = Math.floor(healVal * 0.7);
      ally.hp = Math.min(ally.maxHp, ally.hp + healVal);
      logEl.textContent = `✨ ${ally.name} dùng [${move.name}], hồi phục ${healVal} HP!`;
      window.ShintoAudio?.playMoveSfx(move);
      done();
      return;
    }

    if (eff === 'buff_self' || eff === 'buff_debuff') {
      if (move.atkBoost) mods.atkMod += move.atkBoost;
      if (move.defBoost) mods.defMod += move.defBoost;
      if (move.spdBoost) mods.spdMod += move.spdBoost;
      if (move.evaBoost) mods.evaMod += move.evaBoost;
      if (move.enemyDefDrop && passiveId !== 'harvest_field') enemy.mods.defMod -= move.enemyDefDrop;
      logEl.textContent = `🔥 ${ally.name} kích hoạt [${move.name}]! Chỉ số tăng mạnh!`;
      window.ShintoAudio?.playMoveSfx(move);
      done();
      return;
    }

    if (move.power === 0) {
      if (passiveId === 'harvest_field') {
        logEl.textContent = `🌾 ${ally.name} dùng [${move.name}], nhưng [Mùa Màng Trù Phú] giúp Inari kháng suy yếu!`;
      } else {
        if (move.value && eff === 'debuff_def') enemy.mods.defMod -= move.value;
        if (move.value && eff === 'debuff_atk') enemy.mods.atkMod -= move.value;
        if (move.spdDrop) enemy.mods.spdMod -= move.spdDrop;
        if (move.defDrop) enemy.mods.defMod -= move.defDrop;
        if (move.stunChance && Math.random() < move.stunChance) enemy.mods.stunned = true;
        logEl.textContent = `🌀 ${ally.name} dùng [${move.name}] làm suy yếu ${enemy.name}!`;
      }
      window.ShintoAudio?.playMoveSfx(move);
      done();
      return;
    }

    const baseEnemyEva = (passiveId === 'kagura_rhythm' && move.type === 'Vật Lý' ? 15 : 0) + enemy.mods.evaMod;
    if (!move.alwaysHit && baseEnemyEva > 0 && Math.random() * 100 < baseEnemyEva) {
      logEl.textContent = `💨 ${enemy.name} nhanh nhẹn né tránh [${move.name}] của ${ally.name}!`;
      window.ShintoAudio?.playSfx('miss_evade');
      done();
      return;
    }

    let power = move.power;
    const isEnemyDebuffed = enemy.mods.atkMod < 0 || enemy.mods.defMod < 0 || enemy.mods.spdMod < 0 || enemy.mods.evaMod < 0;
    if (move.bonusIfDebuffed && isEnemyDebuffed) power = move.bonusIfDebuffed;

    const rawAtk = (ally.isAme ? ally.getAtk() : ally.atk) + mods.atkMod;
    const rawDef = (ally.isAme ? ally.getDef() : ally.def) + mods.defMod;
    const defBonus = move.scaleDef ? Math.floor(rawDef * move.scaleDef) : 0;
    const enemyEffectiveDef = Math.max(0, (enemy.def + enemy.mods.defMod) * (1 - (move.pierceDef || 0)));

    let dmg = Math.max(12, Math.floor((power + rawAtk + defBonus) - enemyEffectiveDef * 0.55 + (Math.random() * 8 - 4)));

    if (passiveId === 'raging_storm' && move.type.includes('Thủy')) dmg = Math.floor(dmg * 1.2);
    if (passiveId === 'eternal_sun' && move.type.includes('Thủy')) dmg = Math.floor(dmg * 0.5);
    if (passiveId === 'harvest_field' && move.type.includes('Vật Lý')) dmg = Math.floor(dmg * 0.85);
    if (passiveId === 'silent_moon' && ['Vật Lý', 'Tâm Linh', 'Ảo Ảnh'].some(t => move.type.includes(t))) dmg = Math.floor(dmg * 0.8);
    if (passiveId === 'eternal_sun' && enemy.hp > enemy.maxHp * 0.5) dmg = Math.floor(dmg * 0.8);

    let isCrit = false;
    if (move.critBonus && Math.random() < move.critBonus) {
      dmg = Math.floor(dmg * 1.5);
      isCrit = true;
    }

    enemy.hp = Math.max(0, enemy.hp - dmg);
    let extraMsg = '';

    if (eff === 'heal_self_flat') {
      let h = move.value;
      if (passiveId === 'silent_moon') h = Math.floor(h * 0.7);
      ally.hp = Math.min(ally.maxHp, ally.hp + h);
      extraMsg += ` Hồi ${h} HP!`;
    } else if (eff === 'heal_self_pct_eva') {
      let h = Math.floor(ally.maxHp * move.pct);
      if (passiveId === 'silent_moon') h = Math.floor(h * 0.7);
      ally.hp = Math.min(ally.maxHp, ally.hp + h);
      mods.evaMod += move.evaBoost;
      extraMsg += ` Hồi ${h} HP & +${move.evaBoost}% Né Tránh!`;
    } else if (eff === 'heal_party_pct') {
      currentBattle.activeSlotIndices.forEach(pIdx => {
        const m = player.party[pIdx];
        if (m && m.hp > 0) {
          let h = Math.floor(m.maxHp * move.pct);
          if (passiveId === 'silent_moon') h = Math.floor(h * 0.7);
          m.hp = Math.min(m.maxHp, m.hp + h);
        }
      });
      extraMsg += ` Hồi ${Math.round(move.pct * 100)}% HP toàn đội!`;
    } else if (eff === 'damage_buff') {
      if (move.atkBoost) mods.atkMod += move.atkBoost;
      if (move.defBoost) mods.defMod += move.defBoost;
      if (move.spdBoost) mods.spdMod += move.spdBoost;
      if (move.evaBoost) mods.evaMod += move.evaBoost;
      extraMsg += ' Cường hóa chỉ số!';
    } else if (eff === 'damage_clear_buffs') {
      if (enemy.mods.atkMod > 0) enemy.mods.atkMod = 0;
      if (enemy.mods.defMod > 0) enemy.mods.defMod = 0;
      if (enemy.mods.spdMod > 0) enemy.mods.spdMod = 0;
      if (enemy.mods.evaMod > 0) enemy.mods.evaMod = 0;
      extraMsg += ' Xóa sạch buff đối thủ!';
    } else if (eff === 'harmony_clear') {
      if (enemy.mods.atkMod > 0) enemy.mods.atkMod = 0;
      if (enemy.mods.defMod > 0) enemy.mods.defMod = 0;
      if (enemy.mods.spdMod > 0) enemy.mods.spdMod = 0;
      currentBattle.slotMods.forEach(m => {
        if (m.atkMod < 0) m.atkMod = 0;
        if (m.defMod < 0) m.defMod = 0;
        if (m.spdMod < 0) m.spdMod = 0;
        if (m.evaMod < 0) m.evaMod = 0;
        m.stunned = false;
        m.burn = 0;
      });
      extraMsg += ' Thanh tẩy toàn chiến trường!';
    } else if (eff === 'drain_pct' || eff === 'drain_and_debuff_atk') {
      let healVal = Math.floor(dmg * move.pct);
      if (passiveId === 'silent_moon') healVal = Math.floor(healVal * 0.7);
      ally.hp = Math.min(ally.maxHp, ally.hp + healVal);
      if (eff === 'drain_and_debuff_atk' && passiveId !== 'harvest_field') enemy.mods.atkMod -= move.value;
      extraMsg += ` Hút ${healVal} HP!`;
    }

    if (eff === 'recoil_def') mods.defMod -= move.defDrop;
    if (move.burn) enemy.mods.burn = move.burn;
    if (move.stunChance && Math.random() < move.stunChance) {
      enemy.mods.stunned = true;
      extraMsg += ' Đối thủ bị choáng!';
    }
    if (passiveId !== 'harvest_field') {
      if (eff === 'debuff_ice') {
        enemy.mods.spdMod -= move.spdDrop;
        enemy.mods.evaMod -= move.evaDrop;
        extraMsg += ' Giảm tốc & né tránh!';
      } else if (eff === 'debuff_spd') {
        enemy.mods.spdMod -= move.value;
      } else if (eff === 'debuff_atk') {
        enemy.mods.atkMod -= move.value;
      } else if (eff === 'debuff_def') {
        enemy.mods.defMod -= move.value;
      }
    }

    if (enemy.mods.reflectTurn) {
      const refDmg = Math.floor(dmg * 0.3);
      ally.hp = Math.max(0, ally.hp - refDmg);
      extraMsg += ` Bị phản ${refDmg} sát thương!`;
    }

    if (passiveId === 'eternal_sun' && !currentBattle.amaterasuShieldBroken && enemy.hp <= enemy.maxHp * 0.5 && enemy.hp > 0) {
      currentBattle.amaterasuShieldBroken = true;
      extraMsg += ' ☀️ Khiên Gương Yata vỡ tan! Amaterasu: "Ánh sáng của hai ngươi thật đáng gờm!"';
    }

    logEl.textContent = `⚔️ ${ally.name} dùng [${move.name}] gây ${dmg} sát thương!${extraMsg}`;
    window.ShintoAudio?.playMoveSfx(move, { isCrit });
    done();
    return;
  }

  if (act.type === 'enemy_move') {
    enemy.mods.reflectTurn = false;
    if (enemy.mods.stunned) {
      enemy.mods.stunned = false;
      logEl.textContent = `💫 ${enemy.name} bị khống chế nên bỏ lỡ lượt đánh!`;
      done();
      return;
    }

    const move = act.move;
    const eff = move.effect || 'damage';

    if (eff === 'heal') {
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + move.value);
      logEl.textContent = `🌾 ${enemy.name} dùng [${move.name}], hồi phục ${move.value} HP!`;
      window.ShintoAudio?.playMoveSfx(move);
      done();
      return;
    }

    if (eff === 'heal_buff') {
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + move.value);
      if (move.defBoost) enemy.mods.defMod += move.defBoost;
      if (move.evaBoost) enemy.mods.evaMod += move.evaBoost;
      logEl.textContent = `✨ ${enemy.name} dùng [${move.name}], hồi ${move.value} HP & cường hóa!`;
      window.ShintoAudio?.playMoveSfx(move);
      done();
      return;
    }

    if (eff === 'buff_self') {
      if (move.atkBoost) enemy.mods.atkMod += move.atkBoost;
      if (move.defBoost) enemy.mods.defMod += move.defBoost;
      if (move.spdBoost) enemy.mods.spdMod += move.spdBoost;
      logEl.textContent = `🔥 ${enemy.name} kích hoạt [${move.name}]! Sức mạnh tăng vọt!`;
      window.ShintoAudio?.playMoveSfx(move);
      done();
      return;
    }

    if (eff === 'reflect') {
      enemy.mods.reflectTurn = true;
      logEl.textContent = `🌙 ${enemy.name} dựng [Gương Trăng Phản Chiếu]!`;
      window.ShintoAudio?.playMoveSfx(move);
      done();
      return;
    }

    if (eff === 'clear_enemy_buffs') {
      currentBattle.slotMods.forEach(m => {
        if (m.atkMod > 0) m.atkMod = 0;
        if (m.defMod > 0) m.defMod = 0;
        if (m.spdMod > 0) m.spdMod = 0;
        if (m.evaMod > 0) m.evaMod = 0;
      });
      logEl.textContent = `👁️ ${enemy.name} dùng [${move.name}], xóa sạch mọi cường hóa của phe ta!`;
      window.ShintoAudio?.playMoveSfx(move);
      done();
      return;
    }

    const aliveSlots = currentBattle.activeSlotIndices
      .map((pIdx, sIdx) => ({ pIdx, sIdx, member: player.party[pIdx] }))
      .filter(item => item.member && item.member.hp > 0);

    if (aliveSlots.length === 0) { done(); return; }

    const targets = move.aoe ? aliveSlots : [aliveSlots[Math.floor(Math.random() * aliveSlots.length)]];
    const hitLogs = [];

    targets.forEach(t => {
      const tMods = currentBattle.slotMods[t.sIdx];
      if (tMods.evadeTurn) {
        tMods.evadeTurn = false;
        hitLogs.push(`${t.member.name} ẩn mình né đòn!`);
        return;
      }
      if (!move.alwaysHit && tMods.evaMod > 0 && Math.random() * 100 < tMods.evaMod) {
        hitLogs.push(`${t.member.name} né tránh!`);
        return;
      }

      const rawEnemyAtk = enemy.atk + enemy.mods.atkMod;
      const targetDef = Math.max(0, ((t.member.isAme ? t.member.getDef() : t.member.def) + tMods.defMod) * (1 - (move.pierceDef || 0)));

      let dmg = Math.max(8, Math.floor((move.power + rawEnemyAtk) - targetDef * 0.55 + (Math.random() * 6 - 3)));
      if (move.aoe && targets.length > 1) dmg = Math.floor(dmg * 0.72);

      if (passiveId === 'raging_storm' && ['Lôi', 'Phong'].includes(move.type)) dmg = Math.floor(dmg * 1.3);
      if (passiveId === 'eternal_sun' && ['Quang', 'Hỏa'].includes(move.type)) dmg = Math.floor(dmg * 1.25);

      t.member.hp = Math.max(0, t.member.hp - dmg);

      if (eff === 'drain') {
        enemy.hp = Math.min(enemy.maxHp, enemy.hp + move.value);
      } else if (eff === 'debuff_def') {
        tMods.defMod -= move.value;
      } else if (eff === 'debuff_atk') {
        tMods.atkMod -= move.value;
      } else if (eff === 'debuff_spd') {
        tMods.spdMod -= move.value;
      }

      hitLogs.push(`${t.member.name} nhận ${dmg} sát thương`);
    });

    logEl.textContent = `⚡ ${enemy.name} dùng [${move.name}]! ${hitLogs.join(' • ')}!`;
    window.ShintoAudio?.playMoveSfx(move);
    done();
  }
}

function applyEndOfTurnEffects(done) {
  const enemy = currentBattle.enemy;
  const logEl = document.getElementById('battle-log');
  const passiveId = enemy.passive?.id || null;
  const notes = [];

  if (enemy.mods.burn > 0) {
    enemy.hp = Math.max(0, enemy.hp - enemy.mods.burn);
    notes.push(`🔥 ${enemy.name} chịu ${enemy.mods.burn} sát thương thiêu đốt`);
  }

  if (passiveId === 'harvest_field' && enemy.hp > 0) {
    enemy.hp = Math.min(enemy.maxHp, enemy.hp + 55);
    notes.push('🌾 [Mùa Màng Trù Phú] hồi 55 HP cho Inari');
  } else if (passiveId === 'kagura_rhythm' && enemy.hp > 0 && enemy.mods.danceStacks < 5) {
    enemy.mods.danceStacks++;
    enemy.mods.atkMod += 4;
    enemy.mods.spdMod += 3;
    notes.push(`🪭 [Nhịp Điệu Thần Lạc] tăng +4 ATK, +3 SPD (Tầng ${enemy.mods.danceStacks}/5)`);
  } else if (passiveId === 'raging_storm' && enemy.hp > 0) {
    const alive = currentBattle.activeSlotIndices
      .map(idx => player.party[idx])
      .filter(m => m && m.hp > 0);
    if (alive.length > 0) {
      const struck = alive[Math.floor(Math.random() * alive.length)];
      struck.hp = Math.max(0, struck.hp - 12);
      notes.push(`⚡ Sét từ [Cuồng Phong Bão Tố] đánh trúng ${struck.name} (-12 HP)`);
    }
  }

  if (notes.length > 0) {
    logEl.textContent = notes.join(' | ');
    updateBattleUI();
    window.ShintoAudio?.playSfx('hit_normal', { volume: 0.55 });
    setTimeout(done, 1150);
  } else {
    done();
  }
}

function attemptCatchWildSpirit(ofudaItem) {
  if (currentBattle.type === 'GYM') {
    window.ShintoAudio?.playSfx('ui_error');
    document.getElementById('battle-log').textContent = '❌ Không thể dùng Lá Bùa Ofuda với Thần cai quản đền!';
    return;
  }
  isTurnBusy = true;
  ofudaItem.count--;
  const enemy = currentBattle.enemy;
  const catchRate = ((enemy.maxHp - enemy.hp) / enemy.maxHp) + 0.35;

  if (Math.random() < catchRate) {
    window.ShintoAudio?.playSfx('capture_ok');
    document.getElementById('battle-log').textContent = `✨ Thành công! ${enemy.name} đã gia nhập đội hình & mở khóa dữ liệu Yōkaidex!`;
    registerDexCaught(enemy.id);

    if (player.party.length < 4) {
      const caughtMedia = getEntityMedia(enemy.id, enemy.image);
      player.party.push({
        id: enemy.id,
        name: enemy.name,
        image: caughtMedia.image,
        battleSprite: caughtMedia.battleSprite,
        isAme: false,
        level: enemy.level,
        exp: 0,
        maxExp: 55,
        hp: enemy.maxHp,
        maxHp: enemy.maxHp,
        atk: enemy.atk,
        def: enemy.def,
        spd: enemy.spd,
        moves: enemy.moves
      });
      updateHUD();
    }
    setTimeout(endBattle, 1500);
  } else {
    window.ShintoAudio?.playSfx('capture_fail');
    document.getElementById('battle-log').textContent = `💨 ${enemy.name} thoát khỏi lá bùa! Hãy đánh cho nó mệt thêm!`;
    currentBattle.queuedActions = [];
    setTimeout(resolveBattleRound, 1100);
  }
}

function handlePartyDefeat() {
  window.ShintoAudio?.playSfx('defeat');
  document.getElementById('battle-log').textContent = '💫 Cả đội đã gục ngã! Ame đang đưa cậu về Thánh Vực Trung Tâm hồi sức...';
  setTimeout(() => {
    player.party.forEach(m => m.hp = m.maxHp);
    currentRealm = 'SPIRIT';
    player.x = 11; player.y = 15; player.prevX = 11; player.prevY = 16;
    endBattle();
  }, 1500);
}

function grantExpToMember(member, amount, levelUps, maxLevel = 99) {
  if (!member || amount <= 0) return;
  if (member.level >= maxLevel) {
    member.exp = 0;
    return;
  }

  member.exp += amount;
  while (member.exp >= member.maxExp && member.level < maxLevel) {
    member.level++;
    member.exp -= member.maxExp;
    member.maxExp = Math.floor(member.maxExp * 1.15);
    member.maxHp += 22;
    member.hp = member.maxHp;
    if (member.isAme) { member.baseAtk += 5; member.baseDef += 4; }
    else { member.atk += 5; member.def += 4; }
    member.spd += 2;
    levelUps.push(`${member.name} Lv.${member.level}${member.isAme && member.level >= maxLevel ? ' [Trần]' : ''}`);
  }

  if (member.level >= maxLevel) {
    member.exp = 0;
  }
}

function handleBattleVictory() {
  const expGain = currentBattle.type === 'GYM' ? 100 : (35 + currentBattle.enemy.level * 5);
  const levelUps = [];
  const ameCap = getAmeLevelCap();
  let extraNote = '';

  const activeMembers = currentBattle.activeSlotIndices
    .map(pIdx => player.party[pIdx])
    .filter(Boolean);

  const yokaiAllies = player.party.filter(m => !m.isAme);
  let divertedExpForYokai = 0;

  activeMembers.forEach(member => {
    if (member.isAme) {
      if (member.level >= ameCap) {
        member.exp = 0;
        divertedExpForYokai += expGain;
      } else {
        grantExpToMember(member, expGain, levelUps, ameCap);
      }
    } else {
      grantExpToMember(member, expGain, levelUps, 99);
    }
  });

  if (divertedExpForYokai > 0) {
    if (yokaiAllies.length > 0) {
      const bonusEach = Math.max(1, Math.floor(divertedExpForYokai / yokaiAllies.length));
      yokaiAllies.forEach(yokai => grantExpToMember(yokai, bonusEach, levelUps, 99));
      extraNote = ` 🔒 Ame chạm trần Lv.${ameCap}, dồn +${divertedExpForYokai} EXP sang Yokai!`;
    } else {
      extraNote = ` 🔒 Ame đã chạm trần Lv.${ameCap} — hãy bắt Yokai để nhận EXP!`;
    }
  }

  window.ShintoAudio?.playSfx('victory');
  if (levelUps.length > 0) {
    setTimeout(() => window.ShintoAudio?.playSfx('level_up'), 320);
  }

  updateBattleUI();
  let msg = `🎉 Chiến thắng! Nhận +${expGain} EXP!${extraNote}`;
  if (levelUps.length > 0) msg += ` ⬆️ LÊN CẤP: ${levelUps.join(', ')}!`;
  document.getElementById('battle-log').textContent = msg;

  if (currentBattle.type === 'GYM') {
    const gym = currentBattle.gymRef;
    const firstTimeWin = !gym.defeated;
    gym.defeated = true;
    registerDexCaught(gym.dexId);

    let seal = null;
    if (firstTimeWin && gym.rewardItem && SACRED_SEALS[gym.rewardItem]) {
      seal = SACRED_SEALS[gym.rewardItem];
      const alreadyHas = player.bag.some(i => i.id === seal.id);
      if (!alreadyHas) player.bag.push({ ...seal, count: 1 });
    }
    updateHUD();

    setTimeout(() => {
      endBattle();
      const count = getDefeatedGymsCount();
      const newCap = getAmeLevelCap();
      if (count >= 5) {
        document.getElementById('quest-hint').textContent = '✨ Đã đủ Ngũ Thần Ấn! Hãy quay lại Thánh Vực Trung Tâm và mở Cổng Phong Ấn cực Bắc!';
      } else if (count === 4) {
        document.getElementById('quest-hint').textContent = `☀️ Đã đủ 4 Thần Ấn (Ame mở trần Lv.${newCap})! Cổng lên Đỉnh Thiên Sơn (Amaterasu) tại Thánh Vực đã mở!`;
      } else {
        document.getElementById('quest-hint').textContent = `🎯 Nhiệm vụ: Đã thu thập ${count}/5 Thần Ấn (Trần cấp Ame mở lên Lv.${newCap}). Mở [Túi Đồ] để trang bị!`;
      }
      if (firstTimeWin && seal) {
        queueDialogues([
          { speaker: gym.name, text: gym.winText },
          { speaker: 'Nhận Thần Ấn!', text: `Bạn nhận được [${seal.name}]! Giới hạn cấp độ của Ame đã mở khóa lên Lv.${newCap}.` }
        ]);
      } else {
        queueDialogues([{ speaker: gym.name, text: 'Ngươi lại vượt qua thử thách thêm một lần nữa!' }]);
      }
    }, 1600);
  } else {
    setTimeout(endBattle, 1400);
  }
}

function playerRun() {
  if (currentBattle?.type === 'PVP') { pvpSurrender(); return; }
  if (isTurnBusy) return;
  if (currentBattle.type === 'GYM') {
    window.ShintoAudio?.playSfx('ui_error');
    document.getElementById('battle-log').textContent = '❌ Không thể bỏ chạy giữa trận Đánh Đôi thử thách với Thần!';
    return;
  }
  window.ShintoAudio?.playSfx('run_away');
  document.getElementById('battle-log').textContent = '🏃 Ame kéo tay bạn rút lui an toàn!';
  setTimeout(endBattle, 800);
}

function endBattle() {
  resetIdleTimer();
  closeBattleAuraModal();
  window.ShintoAudio?.playBgm('exploration');
  document.getElementById('pvp-battle-topbar')?.classList.add('hidden');
  document.getElementById('enemy-slot-1')?.classList.add('hidden');
  document.getElementById('enemy-ame-canvas-0')?.classList.add('hidden');
  document.getElementById('enemy-sprite')?.classList.remove('hidden');
  document.getElementById('enemy-slots-wrapper').className = 'grid grid-cols-1 gap-2';
  const bagBtn = document.getElementById('battle-btn-bag');
  if (bagBtn) { bagBtn.disabled = false; bagBtn.textContent = '🎒 Túi Đồ'; bagBtn.classList.remove('opacity-40', 'cursor-not-allowed'); }
  const partyBtn = document.getElementById('battle-btn-party');
  if (partyBtn) { partyBtn.disabled = false; partyBtn.classList.remove('opacity-40', 'cursor-not-allowed'); }
  const runBtn = document.getElementById('battle-btn-run');
  if (runBtn) runBtn.textContent = '🏃 Rút Lui';

  document.getElementById('battle-screen').classList.add('hidden');
  currentBattle = null;
  gameState = 'EXPLORE';
  isTurnBusy = false;
  updateHUD();
  drawGame();
}

// ==========================================
// 12. CỬA SỔ XEM HÀO QUANG & MÔI TRƯỜNG TRONG TRẬN VS THẦN
// ==========================================
const GOD_BATTLE_TACTICS = {
  harvest_field: 'Inari tự hồi máu mỗi lượt và kháng giảm chỉ số — hãy dồn sát thương mạnh liên tục bằng chiêu hệ Hỏa hoặc chiêu xuyên giáp.',
  kagura_rhythm: 'Uzume càng đánh lâu càng nhanh và khó trúng đòn — hãy dùng chiêu giảm SPD hoặc ưu tiên đánh trước để dứt điểm sớm.',
  silent_moon: 'Hiệu quả hồi máu bị giảm 30% dưới ánh trăng — tận dụng chiêu nguyên tố và chiêu xuyên giáp thay vì kéo dài trận đấu.',
  raging_storm: 'Bão tố cường hóa chiêu hệ Thủy của Ame (+20% sát thương) — tận dụng Bong Bóng Mưa hoặc chiêu Cộng Hưởng để phản công.',
  eternal_sun: 'Khi Amaterasu trên 50% HP sẽ giảm 20% sát thương nhận vào — hạn chế dùng hệ Thủy và dùng chiêu xóa buff khi thần bật Gương Phản Chiếu.'
};

function openBattleAuraModal(focusType = 'aura') {
  if (!currentBattle || currentBattle.type !== 'GYM' || !currentBattle.gymRef) return;
  window.ShintoAudio?.playSfx('ui_open');

  const gym = currentBattle.gymRef;
  const realmCfg = WORLD_MAPS[gym.realmId];
  const modal = document.getElementById('battle-aura-modal');
  if (!modal) return;

  const tagEl = document.getElementById('aura-modal-tag');
  const titleEl = document.getElementById('aura-modal-title');
  const effectEl = document.getElementById('aura-modal-effect');
  const envNameEl = document.getElementById('aura-modal-env-name');
  const envDescEl = document.getElementById('aura-modal-env-desc');
  const tipEl = document.getElementById('aura-modal-tip');

  if (focusType === 'env') {
    tagEl.textContent = '⛩️ MÔI TRƯỜNG LÃNH ĐỊA';
    tagEl.className = 'bg-sky-300 text-stone-900 px-2 py-0.5 text-xs md:text-sm font-bold uppercase shrink-0';
    titleEl.textContent = realmCfg ? realmCfg.name : gym.title;
  } else {
    tagEl.textContent = '✨ HÀO QUANG THẦN LINH';
    tagEl.className = 'bg-amber-400 text-stone-900 px-2 py-0.5 text-xs md:text-sm font-bold uppercase shrink-0';
    titleEl.textContent = `${gym.passive.name} (${gym.passive.badge})`;
  }

  effectEl.textContent = gym.passive.startMsg;
  envNameEl.textContent = `⛩️ Lãnh Địa: ${realmCfg ? realmCfg.name : gym.title}`;
  envDescEl.textContent = realmCfg
    ? realmCfg.envDesc
    : `Không gian linh khí của ${gym.name} bao phủ toàn bộ chiến trường.`;
  tipEl.textContent = GOD_BATTLE_TACTICS[gym.passive.id] || 'Quan sát kỹ hiệu ứng hào quang để chọn chiêu thức khắc chế phù hợp!';

  modal.classList.remove('hidden');
}

function closeBattleAuraModal() {
  const modal = document.getElementById('battle-aura-modal');
  if (modal && !modal.classList.contains('hidden')) {
    window.ShintoAudio?.playSfx('ui_close', { volume: 0.5 });
    modal.classList.add('hidden');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const battleScreen = document.getElementById('battle-screen');
  if (battleScreen) {
    battleScreen.addEventListener('click', (e) => {
      if (!currentBattle || currentBattle.type !== 'GYM') return;
      if (e.target.closest('button, #battle-aura-modal, #battle-tutorial-overlay, #battle-main-menu, #battle-moves-menu')) return;
      openBattleAuraModal('env');
    });
  }
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeBattleAuraModal();
    if (gameState === 'TRIVIA') cancelGodTrivia();
  }
});

// Khởi chạy game
renderTitleAme();
updateShintoDexLockUI();
checkSaveAvailability();
updateHUD();
drawGame();