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
    image: 'https://images.unsplash.com/photo-1478436127897-769e1b3f0f36?auto=format&fit=crop&w=600&q=80',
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
    image: 'https://images.unsplash.com/photo-1528360983277-13d401cdc186?auto=format&fit=crop&w=600&q=80',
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
    image: 'https://images.unsplash.com/photo-1516934024742-b461fba47600?auto=format&fit=crop&w=600&q=80',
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
    image: 'https://images.unsplash.com/photo-1542931287-023b922fa89b?auto=format&fit=crop&w=600&q=80',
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
    image: 'https://images.unsplash.com/photo-1528360983277-13d401cdc186?auto=format&fit=crop&w=600&q=80',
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
// 4. 5 NPC KỂ CHUYỆN THẦN THOẠI TẠI 5 LÃNH ĐỊA
// ==========================================
const STORY_NPCS = [
  {
    id: 'npc_inari_fox',
    realmId: 'REALM_INARI',
    relatedGodId: 'inari',
    name: 'Tiểu Hồ Ly Mê Đậu Hũ 🦊',
    x: 9, y: 14,
    furColor: '#F59E0B',
    accentColor: '#DC2626',
    talked: false,
    secretLore: '📜 Giai thoại: Lúa gạo nảy mầm từ thân xác nữ thần lương thực Ukemochi và được thần Inari nhân giống cứu đói nhân gian; loài cáo Kitsune làm sứ giả nhưng cực mê đậu hũ chiên Aburaage.',
    storyLines: [
      { speaker: 'Tiểu Hồ Ly 🦊', text: 'Khịt khịt... Cậu có mang theo đậu hũ chiên Aburaage không? Ngày xưa thần Inari đã nâng niu từng hạt lúa nảy mầm từ nữ thần lương thực Ukemochi để cứu đói nhân gian đấy!' },
      { speaker: 'Tiểu Hồ Ly 🦊', text: 'Còn đám cáo tụi tôi làm sứ giả đưa thư cho ngài, nhưng cứ hễ ai đặt đĩa đậu hũ chiên trước miếu là tụi tôi lại... quên mất giờ về!' },
      { speaker: 'Ame 🎀', text: 'Đậu hũ chiên ngọt thì Ame ăn được chứ bảo hóa phép thức ăn từ miệng như bà Ukemochi thì thôi xin kiếu! À, thần Inari hồi máu rất khỏe, cậu nhớ dồn sát thương mạnh nhé!' }
    ],
    giftItem: { id: 'dango', name: 'Bánh Dango Mật Ong', type: 'heal', amount: 180, count: 1, desc: 'Hồi phục 180 HP cho linh thể được chọn.' },
    giftText: '🎁 Tiểu Hồ Ly tặng bạn 1 [Bánh Dango Mật Ong] và mở khóa Giai Thoại Bí Mật trong Yōkaidex!'
  },
  {
    id: 'npc_uzume_tanuki',
    realmId: 'REALM_UZUME',
    relatedGodId: 'uzume',
    name: 'Chú Chồn Tanuki Ôm Trống 🦝',
    x: 9, y: 14,
    furColor: '#92400E',
    accentColor: '#EC4899',
    talked: false,
    secretLore: '📜 Giai thoại: Uzume từng úp ngược thùng gỗ nhảy điệu Kagura khiến 8 triệu vị thần cười vang lừa Nữ Thần Mặt Trời mở cửa hang, và dùng nụ cười thu phục thần khổng lồ Sarutahiko.',
    storyLines: [
      { speaker: 'Chú Chồn Tanuki 🦝', text: 'Bùm bùm! Cậu có biết thần Uzume từng úp ngược một chiếc thùng gỗ làm sàn nhảy, cầm cành trúc múa hài hước khiến 8 triệu vị thần cười vang rung chuyển thiên đình không?' },
      { speaker: 'Chú Chồn Tanuki 🦝', text: 'Chưa hết đâu! Khi gặp vị thần khổng lồ mũi dài đáng sợ Sarutahiko chặn đường, bà chỉ bước ra nở một nụ cười rạng rỡ mà khiến ngài ấy mềm lòng rồi... cưới luôn làm chồng!' },
      { speaker: 'Ame 🎀', text: 'Dùng tiếng cười đánh bại bóng tối đúng chuẩn phong cách của Ame luôn! Cơ mà ở vũ đài phía trước, thần Uzume nhảy càng hăng thì chạy càng nhanh, cậu nhớ dùng chiêu làm chậm SPD nhé!' }
    ],
    giftItem: { id: 'ofuda', name: 'Lá Bùa Ofuda', type: 'catch', count: 2, desc: 'Ném ra để thu phục Yokai/Kami hoang dã vào đội hình.' },
    giftText: '🎁 Chú Chồn Tanuki tặng bạn 2 [Lá Bùa Ofuda] và mở khóa Giai Thoại Bí Mật trong Yōkaidex!'
  },
  {
    id: 'npc_tsukuyomi_rabbit',
    realmId: 'REALM_TSUKUYOMI',
    relatedGodId: 'tsukuyomi',
    name: 'Thỏ Ngọc Giã Bánh Mochi 🐇',
    x: 9, y: 14,
    furColor: '#F8FAFC',
    accentColor: '#7C3AED',
    talked: false,
    secretLore: '📜 Giai thoại: Sau sự cố Tsukuyomi rút kiếm chém nữ thần Ukemochi trong bữa tiệc, Amaterasu giận dữ thề không bao giờ gặp mặt em trai nữa — từ đó Mặt Trời và Mặt Trăng mãi chia đôi ngày đêm.',
    storyLines: [
      { speaker: 'Thỏ Ngọc 🐇', text: 'Cậu có từng thắc mắc vì sao Mặt Trời và Mặt Trăng không bao giờ cùng xuất hiện trên bầu trời không? Tsukuyomi vốn là em trai của Nữ Thần Amaterasu đấy.' },
      { speaker: 'Thỏ Ngọc 🐇', text: 'Vì một hiểu lầm trong bữa tiệc của nữ thần lương thực Ukemochi, Amaterasu đã giận dữ quay lưng và thề không bao giờ nhìn mặt ngài nữa. Từ đó ngày và đêm vĩnh viễn đuổi theo nhau...' },
      { speaker: 'Ame 🎀', text: 'Hóa ra đằng sau vẻ lạnh lùng của ngài Tsukuyomi lại là một hiểu lầm buồn như vậy... Dưới ánh trăng ở Nguyệt Điện, phép hồi máu của tụi mình sẽ bị giảm 30%, cậu nhớ để ý thanh HP đấy!' }
    ],
    giftItem: { id: 'dango', name: 'Bánh Dango Mật Ong', type: 'heal', amount: 180, count: 1, desc: 'Hồi phục 180 HP cho linh thể được chọn.' },
    giftText: '🎁 Thỏ Ngọc tặng bạn 1 [Bánh Dango Mật Ong] và mở khóa Giai Thoại Bí Mật trong Yōkaidex!'
  },
  {
    id: 'npc_susanoo_tengu',
    realmId: 'REALM_SUSANOO',
    relatedGodId: 'susanoo',
    name: 'Quạ Đen Tengu Tập Sự 👺',
    x: 9, y: 14,
    furColor: '#1E293B',
    accentColor: '#DC2626',
    talked: false,
    secretLore: '📜 Giai thoại: Susanoo hồi nhỏ từng mít ướt khóc khô cạn cả sông vì nhớ mẹ Izanami, nhưng khi trưởng thành đã chuốc 8 chum rượu sake hạ gục mãng xà Yamata-no-Orochi và đoạt kiếm Kusanagi.',
    storyLines: [
      { speaker: 'Quạ Đen Tengu 👺', text: 'Suỵt, nói nhỏ thôi! Ngài Susanoo oai phong lẫm liệt thế chứ hồi mới sinh ra, dù mọc râu dài rồi ngài vẫn mít ướt khóc đòi mẹ Izanami đến mức làm khô cạn cả sông ngòi đấy!' },
      { speaker: 'Quạ Đen Tengu 👺', text: 'Nhưng khi xuống trần gian, ngài đã dùng mưu chuốc 8 chum rượu sake cho mãng xà 8 đầu Yamata-no-Orochi say mèm rồi chém gục nó, rút ra thanh thần kiếm Kusanagi từ đuôi con quái vật!' },
      { speaker: 'Ame 🎀', text: 'Phụt—! Ông chú Susanoo hồi bé mít ướt à?! Vào đền đừng nhắc chuyện đó kẻo chú ấy nổi bão đấy! Mà bão tố của chú ấy lại vô tình giúp chiêu Bong Bóng Mưa của Ame mạnh hơn, hihi!' }
    ],
    giftItem: { id: 'ofuda', name: 'Lá Bùa Ofuda', type: 'catch', count: 2, desc: 'Ném ra để thu phục Yokai/Kami hoang dã vào đội hình.' },
    giftText: '🎁 Quạ Đen Tengu tặng bạn 2 [Lá Bùa Ofuda] và mở khóa Giai Thoại Bí Mật trong Yōkaidex!'
  },
  {
    id: 'npc_amaterasu_crow',
    realmId: 'REALM_AMATERASU',
    relatedGodId: 'amaterasu',
    name: 'Quạ Ba Chân Yatagarasu 🐦‍⬛',
    x: 9, y: 14,
    furColor: '#0F172A',
    accentColor: '#FACC15',
    talked: false,
    secretLore: '📜 Giai thoại: Khi Amaterasu tự nhốt mình trong hang đá Ama-no-Iwato khiến thế giới chìm vào bóng tối, chiếc gương đồng Yata no Kagami đã phản chiếu ánh sáng rực rỡ dẫn lối Nữ Thần bước ra.',
    storyLines: [
      { speaker: 'Quạ Ba Chân Yatagarasu 🐦‍⬛', text: 'Ngày xưa, vì quá đau lòng trước những trò quậy phá của em trai Susanoo, Nữ Thần Amaterasu đã tự nhốt mình vào hang đá Ama-no-Iwato, khiến cả thế giới chìm trong đêm tối vĩnh cửu.' },
      { speaker: 'Quạ Ba Chân Yatagarasu 🐦‍⬛', text: 'Các vị thần phải rèn chiếc gương đồng Yata no Kagami treo trước cửa hang. Khi Nữ Thần hé nhìn, ánh sáng phản chiếu từ gương khiến bà bước ra và mang bình minh trở lại nhân gian.' },
      { speaker: 'Ame 🎀', text: 'Tự nhốt mình trong bóng tối một mình cô đơn lắm... Ame hiểu cảm giác đó mà. Gương Yata của Nữ Thần phản chiếu rất mạnh khi thần còn trên 50% HP, cậu đừng dùng chiêu hệ Thủy lên thần ấy nhé!' }
    ],
    giftItem: { id: 'dango', name: 'Bánh Dango Mật Ong', type: 'heal', amount: 180, count: 2, desc: 'Hồi phục 180 HP cho linh thể được chọn.' },
    giftText: '🎁 Quạ Ba Chân Yatagarasu tặng bạn 2 [Bánh Dango Mật Ong] và mở khóa Giai Thoại Bí Mật trong Yōkaidex!'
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
// Mã ô (Tile IDs):
// 0: Sàn/Đất      1: Tường/Rừng/Tre/Vách đá   2: Cỏ/Lúa gặp Yokai
// 3: Trụ Torii    4: Đèn lồng đá Tōrō         5: Cổng Dịch Chuyển Ngũ Sắc
// 6: Vòng Về      7: Bệ Thỉnh Bùa Ofuda       8: Bể tẩy uế Chōzuya
// 9: Hòm công đức Saisen-bako & Chuông Suzu   10: Tượng Komainu / Kitsune
// 11: Lối đi Senbon Torii (Inari)             12: Trống Taiko (Uzume)
// 13: Hồ trăng / Sóng biển / Mây trôi         14: Lối đi dưới Cổng Torii lớn
// 15: Bia đá cổ & Thẻ Ema                     16: Cây Thiêng Goshinboku
// 17: Con đường tham bái lát đá trắng (Sandō)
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

  // Cổng Phong Ấn cực Bắc trở về Nhân Giới (cột 10..12, hàng 1)
  map[1][10] = 3; map[1][11] = 3; map[1][12] = 3;
  map[2][9] = 4; map[2][13] = 4;

  // Tiện ích quảng trường trung tâm
  map[10][11] = 9; // Hòm công đức Saisen-bako & Chuông Suzu (Hồi 100% HP)
  map[11][9] = 8;  // Bể tẩy uế Chōzuya
  map[11][13] = 7; // Bệ Thỉnh Bùa Ofuda miễn phí
  map[14][9] = 4; map[14][13] = 4;

  // 5 Cổng Torii Ngũ Sắc dẫn sang 5 Lãnh Địa Thần Thoại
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

  // Khung Chính Điện Haiden ở phía Bắc (hàng 1..2, cột 9..13)
  for (let r = 1; r <= 2; r++) {
    for (let c = 9; c <= 13; c++) map[r][c] = 1;
  }

  // Hàng bậc thềm phía trước Chính Điện (hàng 3)
  map[3][8] = 4;   // Đèn lồng đá Tōrō trái
  map[3][9] = 10;  // Tượng hộ vệ trái
  map[3][13] = 10; // Tượng hộ vệ phải
  map[3][14] = 4;  // Đèn lồng đá Tōrō phải

  // Hòm công đức Saisen-bako hồi máu trước trận đấu Thần
  map[5][9] = 9;

  // Vòng dịch chuyển về Thánh Vực & tiện ích lối vào
  map[18][11] = 6;
  map[16][9] = 8;  // Bể tẩy uế Chōzuya
  map[16][13] = 7; // Bệ Thỉnh Bùa Ofuda

  if (realmId === 'REALM_INARI') {
    for (let r = 7; r <= 12; r++) map[r][11] = 11; // Senbon Torii
    for (let r = 7; r <= 13; r++) {
      for (let c = 3; c <= 8; c++) map[r][c] = 2;
      for (let c = 14; c <= 19; c++) map[r][c] = 2;
    }
    map[7][10] = 10; map[7][12] = 10;
  } else if (realmId === 'REALM_UZUME') {
    map[6][9] = 12; map[6][13] = 12; // Trống Taiko
    map[8][7] = 4; map[8][15] = 4;
    map[12][7] = 4; map[12][15] = 4;
    for (let r = 8; r <= 13; r++) {
      for (let c = 3; c <= 6; c++) map[r][c] = 2;
      for (let c = 16; c <= 19; c++) map[r][c] = 2;
    }
  } else if (realmId === 'REALM_TSUKUYOMI') {
    for (let r = 8; r <= 11; r++) {
      for (let c = 4; c <= 7; c++) map[r][c] = 13; // Hồ trăng
      for (let c = 15; c <= 18; c++) map[r][c] = 13;
    }
    for (let r = 12; r <= 14; r++) {
      for (let c = 3; c <= 8; c++) map[r][c] = 2;
      for (let c = 14; c <= 19; c++) map[r][c] = 2;
    }
    map[7][5] = 4; map[7][17] = 4;
  } else if (realmId === 'REALM_SUSANOO') {
    for (let r = 1; r <= 18; r++) {
      for (let c = 1; c <= 3; c++) map[r][c] = 13; // Bọt sóng biển
      for (let c = 19; c <= 21; c++) map[r][c] = 13;
    }
    for (let r = 7; r <= 13; r++) {
      for (let c = 5; c <= 8; c++) map[r][c] = 2;
      for (let c = 14; c <= 17; c++) map[r][c] = 2;
    }
  } else if (realmId === 'REALM_AMATERASU') {
    for (let r = 1; r <= 18; r++) {
      for (let c = 1; c <= 3; c++) map[r][c] = 13; // Biển mây trôi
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
    floorColor: '#E7DEC8',
    pathColor: '#D6CCB2',
    wallColor: '#1E3A2F',
    wallAccent: '#14532D',
    grassColor: '#15803D',
    grassBlade: '#4ADE80',
    haidenRoof: '#3F3F46',
    haidenWood: '#78350F',
    haidenTrim: '#D6D3D1',
    lanternGlow: '#FDE047',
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
    floorColor: '#2E1065',
    pathColor: '#3B0764',
    wallColor: '#1E1B4B',
    wallAccent: '#4C1D95',
    grassColor: '#0D9488',
    grassBlade: '#2DD4BF',
    haidenRoof: '#311042',
    haidenWood: '#581C87',
    haidenTrim: '#FACC15',
    lanternGlow: '#FDE047',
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
    floorColor: '#FEF3C7',
    pathColor: '#FDE68A',
    wallColor: '#15803D',
    wallAccent: '#166534',
    grassColor: '#D97706',
    grassBlade: '#FACC15',
    haidenRoof: '#78350F',
    haidenWood: '#DC2626',
    haidenTrim: '#FACC15',
    lanternGlow: '#FDE047',
    statueType: 'kitsune',
    envDesc: 'Lối đi Senbon Torii đỏ rực xuyên qua cánh đồng lúa vàng của thần Inari Ōkami.',
    specialtyText: 'Kitsune, Bake-danuki, Kodama',
    levelRange: [6, 9],
    yokaiWeights: { kitsune: 5, tanuki: 4, kodama: 2 },
    map: generateGodRealmMap('REALM_INARI')
  },
  REALM_UZUME: {
    name: 'Phố Đèn Lồng Đêm Hội',
    theme: 'UZUME',
    floorColor: '#FCE7F3',
    pathColor: '#FBCFE8',
    wallColor: '#831843',
    wallAccent: '#BE185D',
    grassColor: '#DB2777',
    grassBlade: '#F9A8D4',
    haidenRoof: '#500724',
    haidenWood: '#EC4899',
    haidenTrim: '#FDE047',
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
    pathColor: '#312E81',
    wallColor: '#064E3B',
    wallAccent: '#10B981',
    grassColor: '#1D4ED8',
    grassBlade: '#93C5FD',
    haidenRoof: '#0F172A',
    haidenWood: '#3730A3',
    haidenTrim: '#E2E8F0',
    lanternGlow: '#38BDF8',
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
    floorColor: '#334155',
    pathColor: '#475569',
    wallColor: '#1E293B',
    wallAccent: '#0F172A',
    grassColor: '#0369A1',
    grassBlade: '#38BDF8',
    haidenRoof: '#1E293B',
    haidenWood: '#451A03',
    haidenTrim: '#D97706',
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
    floorColor: '#FFFBEB',
    pathColor: '#FEF3C7',
    wallColor: '#B45309',
    wallAccent: '#F59E0B',
    grassColor: '#D97706',
    grassBlade: '#FEF08A',
    haidenRoof: '#7F1D1D',
    haidenWood: '#DC2626',
    haidenTrim: '#FACC15',
    lanternGlow: '#FEF08A',
    statueType: 'komainu',
    envDesc: 'Thánh điện trên đỉnh núi cao vút giữa tầng mây trắng trôi chậm, tỏa sáng hào quang Gương Đồng Yata.',
    specialtyText: 'Kitsune, Karasu-tengu, Kodama (Cấp cao)',
    levelRange: [18, 22],
    yokaiWeights: { kitsune: 4, tengu: 4, kodama: 3 },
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

// Vẽ Chính Điện Haiden (5 ô ngang x 2 ô dọc) kèm Dây Shimenawa & Dải Giấy Shide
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

  // Mái đền Haiden cong nhẹ ở hai đầu
  ctx.fillStyle = worldCfg.haidenRoof;
  ctx.fillRect(x + 8, y + 10, w - 16, 18);
  ctx.fillRect(x + 2, y + 6, 12, 8);
  ctx.fillRect(x + w - 14, y + 6, 12, 8);
  ctx.fillStyle = worldCfg.haidenTrim;
  ctx.fillRect(x + 16, y + 8, w - 32, 4);

  // Sợi dây thừng bện Shimenawa to bản treo ngang mái hiên
  ctx.fillStyle = '#D97706';
  ctx.fillRect(x + 34, y + 27, w - 68, 6);
  ctx.fillStyle = '#FACC15';
  for (let sx = x + 38; sx < x + w - 42; sx += 10) {
    ctx.fillRect(sx, y + 28, 5, 4);
  }

  // 5 dải giấy trắng hình ziczac (Shide) treo rủ xuống
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 5; i++) {
    const shideX = x + 44 + i * 17;
    ctx.fillRect(shideX, y + 33, 4, 4);
    ctx.fillRect(shideX + 2, y + 37, 4, 4);
    ctx.fillRect(shideX, y + 41, 4, 4);
  }
}

// Vẽ Cổng Torii lớn (3 ô ngang x 2 ô dọc)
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

// Người chơi bắt đầu ở lối vào phía Nam (cột 8, hàng 13), nhìn thẳng qua Cổng Torii tới Chính Điện ở giữa map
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
  queueDialogues([{ speaker: 'Hệ Thống Lưu Trữ', text: `💾 Đã lưu tiến trình phiêu lưu thành công lúc ${timeStr}!` }]);
}

function migrateSaveData(data) {
  const freshAme = createAmeData();
  data.player.party = (data.player.party || []).map(member => {
    if (member.isAme) {
      member.baseMoves = freshAme.baseMoves;
      member.equippedIds = Array.isArray(member.equippedIds) ? member.equippedIds : [];
      return attachAmeMethods(member);
    }
    if (typeof shintoEntities !== 'undefined') {
      const template = shintoEntities.find(e => e.id === member.id);
      if (template && Array.isArray(template.moves)) {
        member.moves = template.moves;
      }
    }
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
    updateHUD();
    drawGame();
    queueDialogues([{ speaker: 'Hệ Thống Lưu Trữ', text: `📂 Đã tải lại bản lưu (${data.savedAt}). Chào mừng bạn và Ame quay trở lại!` }]);
  } catch (err) {
    console.error('Lỗi tải save:', err);
    alert('Dữ liệu bản lưu bị hỏng, vui lòng bắt đầu chơi mới!');
  }
}

function updateHUD() {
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

function drawGame() {
  syncViewportCanvasSize();
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const cfg = getCurrentWorldConfig();
  const map = cfg.map;
  const mapRows = map.length;
  const mapCols = map[0].length;
  const { camX, camY } = getCameraCoords(mapCols, mapRows);

  // 1. Vẽ lớp nền & các vật thể trên từng ô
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

      // Lối đi trung tâm ở Thánh Vực & 5 Lãnh Địa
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
          // Cây tuyết tùng tầng lá xanh đậm
          ctx.fillRect(px + 8, py + 4, 16, 10);
          ctx.fillRect(px + 5, py + 12, 22, 12);
          ctx.fillStyle = '#451A03';
          ctx.fillRect(px + 13, py + 24, 6, 6);
        } else {
          ctx.fillRect(px + 7, py + 7, TILE_SIZE - 14, TILE_SIZE - 14);
        }
      } else if (tile === 2) {
        ctx.fillStyle = cfg.grassColor;
        ctx.fillRect(px + 2, py + 4, TILE_SIZE - 4, TILE_SIZE - 6);
        ctx.fillStyle = cfg.grassBlade;
        ctx.fillRect(px + 6, py + 8, 4, 12);
        ctx.fillRect(px + 14, py + 6, 4, 14);
        ctx.fillRect(px + 22, py + 10, 4, 10);
      } else if (tile === 4) {
        // Đèn lồng đá Tōrō
        ctx.fillStyle = '#78716C';
        ctx.fillRect(px + 8, py + 22, 16, 6);
        ctx.fillRect(px + 11, py + 14, 10, 8);
        ctx.fillRect(px + 6, py + 5, 20, 4);
        ctx.fillStyle = cfg.lanternGlow;
        ctx.fillRect(px + 12, py + 9, 8, 5);
        drawTileAuraRing(px, py, cfg.lanternGlow);
      } else if (tile === 6) {
        // Vòng dịch chuyển quay về Thánh Vực
        ctx.fillStyle = '#18181B';
        ctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(px + 8, py + 10, 16, 12);
        drawTileAuraRing(px, py, '#38BDF8');
      } else if (tile === 7) {
        // Bệ Thỉnh Bùa Ofuda
        ctx.fillStyle = '#78350F';
        ctx.fillRect(px + 5, py + 16, TILE_SIZE - 10, 12);
        ctx.fillStyle = '#FDE047';
        ctx.fillRect(px + 10, py + 4, 12, 16);
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(px + 13, py + 7, 6, 9);
        drawTileAuraRing(px, py, '#FACC15');
      } else if (tile === 8) {
        // Bể tẩy uế Chōzuya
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
        // Hòm công đức Saisen-bako & Chuông Suzu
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
        // Tượng hộ vệ Komainu hoặc Cáo Kitsune quàng yếm đỏ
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
        // Lối đi Senbon Torii
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(px + 3, py + 6, 4, 24);
        ctx.fillRect(px + 25, py + 6, 4, 24);
        ctx.fillRect(px + 1, py + 4, 30, 5);
        ctx.fillStyle = '#18181B';
        ctx.fillRect(px + 3, py + 26, 4, 4);
        ctx.fillRect(px + 25, py + 26, 4, 4);
      } else if (tile === 12) {
        // Trống Taiko lễ hội
        ctx.fillStyle = '#78350F';
        ctx.fillRect(px + 6, py + 22, 20, 6);
        ctx.fillStyle = '#B91C1C';
        ctx.fillRect(px + 7, py + 8, 18, 14);
        ctx.fillStyle = '#FEF3C7';
        ctx.fillRect(px + 9, py + 10, 14, 10);
        drawTileAuraRing(px, py, '#F472B6');
      } else if (tile === 13) {
        // Hồ trăng / Sóng biển / Mây trôi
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
        // Bia đá cổ & Giá treo thẻ gỗ Ema
        ctx.fillStyle = '#78716C';
        ctx.fillRect(px + 8, py + 6, 16, 22);
        ctx.fillStyle = '#57534E';
        ctx.fillRect(px + 6, py + 24, 20, 5);
        ctx.fillStyle = '#FDE68A';
        ctx.fillRect(px + 11, py + 10, 4, 5);
        ctx.fillRect(px + 17, py + 12, 4, 5);
        drawTileAuraRing(px, py, '#FDE68A');
      } else if (tile === 16) {
        // Cây Thiêng Goshinboku quấn dây Shimenawa sau Chính Điện
        ctx.fillStyle = '#78350F';
        ctx.fillRect(px + 10, py + 12, 12, 18);
        ctx.fillStyle = '#15803D';
        ctx.fillRect(px + 3, py + 2, 26, 14);
        ctx.fillStyle = '#22C55E';
        ctx.fillRect(px + 6, py + 4, 20, 8);
        // Dây thừng Shimenawa & giấy Shide quấn quanh thân cây
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(px + 9, py + 18, 14, 4);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(px + 11, py + 22, 3, 4);
        ctx.fillRect(px + 18, py + 22, 3, 4);
        drawTileAuraRing(px, py, '#4ADE80');
      } else if (tile === 17) {
        // Lối đi tham bái lát phiến đá trắng (Sandō)
        ctx.fillStyle = '#D6CCB2';
        ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        ctx.fillStyle = '#F5F5F4';
        ctx.fillRect(px + 6, py + 4, TILE_SIZE - 12, 10);
        ctx.fillRect(px + 6, py + 18, TILE_SIZE - 12, 10);
      }
    }
  }

  // 2. Vẽ các công trình đa ô (Grand Torii & Haiden Facades)
  if (currentRealm === 'REAL') {
    // Chính Điện Haiden nằm gọn ở chính giữa map (cột 6..10, hàng 3..4)
    drawHaidenFacade(camX, camY, 6, 3, cfg);
    // Cổng Torii đá cổ phủ rêu ở lối vào phía Nam (tâm cột 8, hàng 10)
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

  // 3. Vẽ Vị Thần cai quản ở cuối mỗi Lãnh Địa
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

  // 4. Vẽ NPC kể chuyện thần thoại của lãnh địa
  const realmNpc = STORY_NPCS.find(n => n.realmId === currentRealm);
  if (realmNpc) {
    const nx = (realmNpc.x - camX) * TILE_SIZE;
    const ny = (realmNpc.y - camY) * TILE_SIZE;
    if (nx >= -TILE_SIZE && nx < canvas.width && ny >= -TILE_SIZE && ny < canvas.height) {
      drawStoryNpcSprite(ctx, nx, ny, realmNpc, animTick);
    }
  }

  // 5. Vẽ Ame đồng hành
  if (currentRealm !== 'REAL') {
    const ameWorldX = ameNPC.joined ? player.prevX : ameNPC.x;
    const ameWorldY = ameNPC.joined ? player.prevY : ameNPC.y;
    const ax = (ameWorldX - camX) * TILE_SIZE;
    const ay = (ameWorldY - camY) * TILE_SIZE;
    if (ax >= 0 && ax < canvas.width && ay >= 0 && ay < canvas.height) {
      drawAmeSprite(ctx, ax, ay, 2);
    }
  }

  // 6. Vẽ Nhân vật chính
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

  // 7. Hiệu ứng cánh hoa anh đào rơi ở Phố Đèn Lồng Uzume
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

function getWorldTileFromPointerEvent(event) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;

  const canvasX = (event.clientX - rect.left) * (canvas.width / rect.width);
  const canvasY = (event.clientY - rect.top) * (canvas.height / rect.height);

  const viewCol = Math.floor(canvasX / TILE_SIZE);
  const viewRow = Math.floor(canvasY / TILE_SIZE);
  if (viewCol < 0 || viewCol >= VIEW_COLS || viewRow < 0 || viewRow >= VIEW_ROWS) return null;

  const map = getActiveMapData();
  const { camX, camY } = getCameraCoords(map[0].length, map.length);
  const worldCol = camX + viewCol;
  const worldRow = camY + viewRow;

  if (worldRow < 0 || worldRow >= map.length || worldCol < 0 || worldCol >= map[0].length) return null;
  return { viewCol, viewRow, worldCol, worldRow, tile: map[worldRow][worldCol] };
}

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
  if (dialogueQueue.length === 0) {
    document.getElementById('dialogue-box').classList.add('hidden');
    gameState = 'EXPLORE';
    if (dialogueQueue.onComplete) {
      const cb = dialogueQueue.onComplete;
      dialogueQueue.onComplete = null;
      cb();
    }
    return;
  }
  gameState = 'DIALOGUE';
  const current = dialogueQueue.shift();
  document.getElementById('dialogue-speaker').textContent = current.speaker;
  document.getElementById('dialogue-text').textContent = current.text;
  document.getElementById('dialogue-box').classList.remove('hidden');
}

function warpToMap(targetRealm, targetX, targetY, prevX, prevY, afterWarpCallback = null) {
  const flash = document.getElementById('warp-flash');
  flash.classList.remove('hidden');
  setTimeout(() => {
    currentRealm = targetRealm;
    player.x = targetX;
    player.y = targetY;
    player.prevX = prevX;
    player.prevY = prevY;
    resetIdleTimer();
    updateHUD();
    drawGame();
    flash.classList.add('hidden');
    if (afterWarpCallback) afterWarpCallback();
  }, 320);
}

function isTileWalkable(tile) {
  // Các ô đi được: 0 (sàn), 2 (cỏ/lúa), 6 (vòng về), 11 (lối đi Senbon Torii), 14 (dưới vòm Torii lớn), 17 (đường lát đá Sandō)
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

  const realmNpc = STORY_NPCS.find(n => n.realmId === currentRealm);
  if (realmNpc && nextX === realmNpc.x && nextY === realmNpc.y) return;

  if (nextY >= 0 && nextY < map.length && nextX >= 0 && nextX < map[0].length) {
    const tile = map[nextY][nextX];
    if (isTileWalkable(tile)) {
      player.prevX = player.x; player.prevY = player.y;
      player.x = nextX; player.y = nextY;
      updateHUD();
      drawGame();

      // Bước lên vòng dịch chuyển về Thánh Vực Trung Tâm
      if (tile === 6 && realmGod) {
        warpToMap('SPIRIT', realmGod.portalX, realmGod.portalY + 1, realmGod.portalX, realmGod.portalY);
        return;
      }

      // Gặp Yokai đặc trưng trong cỏ/lúa của từng Lãnh Địa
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
    queueDialogues([{ speaker: 'Bệ Thỉnh Bùa Cổ', text: 'Bệ đá khắc ấn chú thu phục Yokai. Hãy nói chuyện với cô gái tóc xanh phía trước để nhận túi đựng bùa trước đã!' }]);
    return;
  }

  const targetOfuda = 10;
  let ofuda = player.bag.find(i => i.id === 'ofuda' || i.type === 'catch');
  if (!ofuda) {
    ofuda = { id: 'ofuda', name: 'Lá Bùa Ofuda', type: 'catch', count: 0, desc: 'Ném ra để thu phục Yokai/Kami hoang dã vào đội hình.' };
    player.bag.push(ofuda);
  }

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
  const lines = [...npc.storyLines];
  if (!npc.talked) {
    npc.talked = true;
    unlockGodSecretLore(npc.relatedGodId);

    const existing = player.bag.find(i => i.id === npc.giftItem.id);
    if (existing) existing.count += npc.giftItem.count;
    else player.bag.push({ ...npc.giftItem });

    lines.push({ speaker: 'Quà Kể Chuyện ✨', text: npc.giftText });
  }
  queueDialogues(lines);
}

function handleInteract() {
  resetIdleTimer();
  if (gameState === 'TITLE') { startGame(); return; }
  if (gameState === 'DIALOGUE') { showNextDialogue(); return; }
  if (gameState !== 'EXPLORE') return;

  const checkX = player.x + player.dirX;
  const checkY = player.y + player.dirY;
  const cfg = getCurrentWorldConfig();
  const map = cfg.map;

  // 1. Gặp Ame tại Thánh Vực Trung Tâm
  if (currentRealm === 'SPIRIT' && !ameNPC.joined && checkX === ameNPC.x && checkY === ameNPC.y) {
    meetAme();
    return;
  }

  // 2. Nói chuyện với NPC kể chuyện thần thoại
  const realmNpc = STORY_NPCS.find(n => n.realmId === currentRealm);
  if (realmNpc && checkX === realmNpc.x && checkY === realmNpc.y) {
    interactWithStoryNpc(realmNpc);
    return;
  }

  // 3. Thách đấu Vị Thần ở Chính Điện từng Lãnh Địa
  const realmGod = GYM_LEADERS.find(g => g.realmId === currentRealm);
  if (realmGod && checkX === realmGod.altarX && checkY === realmGod.altarY) {
    registerDexSeen(realmGod.dexId);
    if (realmGod.defeated) {
      queueDialogues([{ speaker: realmGod.name, text: 'Ngươi đã nhận được Thần Ấn của ta rồi. Hãy tới các lãnh địa khác!' }]);
    } else {
      const lines = [{ speaker: `${realmGod.name} [${realmGod.title}]`, text: realmGod.introText }];
      if (player.party.length < 2) {
        lines.push({ speaker: 'Ame 🎀', text: 'Đấu với các vị Thần là trận Đánh Đôi (2 linh thể), hiện chỉ có mình tớ nhưng tớ sẽ cố hết sức bảo vệ cậu!' });
      }
      queueDialogues(lines, () => startGymBattle(realmGod));
    }
    return;
  }

  // 4. Tương tác với các vật thể kiến trúc đền thờ
  if (map[checkY]) {
    const tile = map[checkY][checkX];

    if (tile === 7) {
      supplyCaptureTalismans();
      return;
    }

    if (tile === 8) {
      // Bể tẩy uế Chōzuya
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
      // Hòm công đức Saisen-bako & Chuông Suzu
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

      if (player.party.length > 0) {
        player.party.forEach(m => m.hp = m.maxHp);
        queueDialogues([{ speaker: 'Hòm Công Đức & Chuông Suzu 🔔', text: 'Keng~ Keng~! Bạn thành tâm cầu nguyện trước Chính Điện Haiden. Toàn bộ đội hình đã hồi phục 100% HP!' }]);
      }
      return;
    }

    if (tile === 10) {
      if (cfg.statueType === 'kitsune') {
        queueDialogues([{ speaker: 'Tượng Cáo Kitsune Quàng Yếm Đỏ 🦊', text: 'Bức tượng cáo đá uy nghiêm quàng yếm đỏ tươi: tượng bên trái ngậm chìa khóa kho thóc, tượng bên phải ngậm cuộn kinh thư của thần Inari.' }]);
      } else {
        queueDialogues([{ speaker: 'Tượng Sư Tử Đá Komainu 🦁', text: 'Cặp linh thú Komainu trấn giữ bậc thang dẫn lên Chính Điện Haiden, xua đuổi tà khí xâm nhập.' }]);
      }
      return;
    }

    if (tile === 12) {
      queueDialogues([
        { speaker: 'Trống Lễ Hội Taiko 🥁', text: 'ĐÙNG! ĐÙNG! ĐÙNG! Tiếng trống Taiko vang dội khắp sân khấu Kagura!' },
        { speaker: 'Ame 🎀', text: 'Ya-hooo! Nghe tiếng trống này là chân Ame tự động muốn nhún nhảy theo luôn ấy!' }
      ]);
      return;
    }

    if (tile === 15) {
      queueDialogues([{ speaker: 'Bia Đá Cổ & Thẻ Gỗ Ema 📜', text: 'Dòng chữ khắc mờ trên đá: "Khi tiếng chuông đồng dưới dây Shimenawa ngân vang lúc hoàng hôn, cánh cửa nối liền Nhân Giới và Ngũ Đại Thần Điện sẽ mở ra."' }]);
      return;
    }

    if (tile === 16) {
      queueDialogues([{ speaker: 'Cây Thiêng Goshinboku 🌳', text: 'Cây tuyết tùng cổ thụ hàng trăm năm tuổi đứng sừng sững sau lưng Chính Điện, thân cây quấn sợi dây thừng bện Shimenawa tỏa linh khí ấm áp.' }]);
      return;
    }

    // 5 Cổng Torii Ngũ Sắc tại Thánh Vực Trung Tâm
    if (currentRealm === 'SPIRIT' && tile === 5) {
      if (!ameNPC.joined) {
        queueDialogues([{ speaker: 'Cổng Torii Ngũ Sắc', text: 'Hãy gặp cô gái tóc xanh ở phía Nam trước khi bước vào các lãnh địa!' }]);
        return;
      }
      const gym = GYM_LEADERS.find(g => g.portalX === checkX && g.portalY === checkY);
      if (gym) {
        if (gym.id === 'gym_amaterasu' && getDefeatedGymsCount() < 4) {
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
      return;
    }

    // Cổng Phong Ấn cực Bắc tại Thánh Vực Trung Tâm
    if (currentRealm === 'SPIRIT' && tile === 3) {
      if (getDefeatedGymsCount() >= 5) {
        localStorage.setItem(GAME_COMPLETED_KEY, 'true');
        updateShintoDexLockUI();
        gameState = 'ENDING';
        document.getElementById('ending-screen').classList.remove('hidden');
      } else {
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
    alert('🚫 Trận đấu 2v2 PvP không có linh thể dự bị!');
    return;
  }
  resetIdleTimer();
  if (!ameNPC.joined || player.party.length === 0) return;
  if (gameState !== 'EXPLORE' && !fromBattle) return;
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
    alert('🚫 Chế độ PvP khóa hoàn toàn Túi Đồ & Bánh Dango!');
    return;
  }
  resetIdleTimer();
  if (gameState !== 'EXPLORE' && !fromBattle) return;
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
    if (item.hasYokaidex) showAmeYokaidexTip = false;
    document.getElementById('bag-modal').classList.add('hidden');
    openPhoneModal('quest');
    return;
  }

  if (item.type === 'equip') {
    const eqIdx = ame.equippedIds.indexOf(item.id);
    if (eqIdx !== -1) ame.equippedIds.splice(eqIdx, 1);
    else {
      if (ame.equippedIds.length >= 2) ame.equippedIds.shift();
      ame.equippedIds.push(item.id);
    }
    openBagModal(inBattleModalMode);
    if (inBattleModalMode) updateBattleUI();
    return;
  }

  if (item.type === 'heal') {
    const targetIdx = inBattleModalMode ? currentBattle.activeSlotIndices[currentBattle.commandingSlot] : 0;
    const targetMember = player.party[targetIdx] || player.party[0];
    if (targetMember.hp >= targetMember.maxHp) {
      alert(`${targetMember.name} đã đầy máu rồi!`);
      return;
    }
    item.count--;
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
      alert('Chỉ có thể ném Lá Bùa Ofuda khi đang chạm trán Yokai/Kami hoang dã!');
      return;
    }
    closeModals();
    attemptCatchWildSpirit(item);
  }
}

// ==========================================
// ỨNG DỤNG YŌKAIDEX
// ==========================================
let ydexFiltered = [];

function openYokaidexModal() {
  resetIdleTimer();
  const totalPool = typeof shintoEntities !== 'undefined' ? shintoEntities : [];
  document.getElementById('ydex-progress').textContent = `Đã gặp: ${player.seenIds.length}/${totalPool.length} • Thu phục: ${player.caughtIds.length}/${totalPool.length}`;
  document.getElementById('ydex-ame-quote').textContent = `"${AME_DIALOGUES.yokaidex}"`;
  filterYokaidex('all');
  document.getElementById('yokaidex-modal').classList.remove('hidden');
}

function filterYokaidex(category) {
  const pool = typeof shintoEntities !== 'undefined' ? shintoEntities : [];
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

  const secretNpc = STORY_NPCS.find(n => n.relatedGodId === item.id);
  const secretLoreSuffix = (secretNpc && unlockedLoreIds.includes(item.id))
    ? `\n\n${secretNpc.secretLore}`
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

  imgEl.src = item.image;
  imgEl.classList.remove('hidden');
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
  document.getElementById('party-modal')?.classList.add('hidden');
  document.getElementById('bag-modal')?.classList.add('hidden');
  document.getElementById('phone-modal')?.classList.add('hidden');
  document.getElementById('yokaidex-modal')?.classList.add('hidden');
  inBattleModalMode = false;
}

// ==========================================
// 11. HỆ THỐNG CHIẾN ĐẤU (1V1 WILD & 2V1 DOUBLE BATTLE GYM)
// ==========================================
let currentBattle = null;
let isTurnBusy = false;

function createCombatModifiers() {
  return { atkMod: 0, defMod: 0, spdMod: 0, evaMod: 0, stunned: false, burn: 0, evadeTurn: false, reflectTurn: false, danceStacks: 0 };
}

function startWildBattle() {
  resetIdleTimer();
  try {
    const cfg = getCurrentWorldConfig();
    const pool = typeof shintoEntities !== 'undefined'
      ? shintoEntities.filter(e => e.category === 'yokai' || e.id === 'kodama')
      : [];

    const tpl = pickRegionalYokai(pool, cfg.yokaiWeights) || {
      id: 'tanuki',
      name: 'Bake-danuki',
      image: 'https://images.unsplash.com/photo-1589656966895-2f33e7653819?auto=format&fit=crop&w=600&q=80',
      stats: { hp: 160, atk: 21, def: 17, spd: 20 },
      moves: [
        { name: 'Cú Húc Bụng Mỡ', type: 'Vật Lý', power: 36, effect: 'damage' },
        { name: 'Trống Bụng Bùm Bùm', type: 'Âm', power: 32, effect: 'damage' }
      ]
    };

    registerDexSeen(tpl.id);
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
        image: tpl.image,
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
  document.getElementById('battle-tutorial-overlay').classList.add('hidden');
}

function startGymBattle(gym) {
  resetIdleTimer();
  try {
    registerDexSeen(gym.dexId);
    gameState = 'BATTLE';
    isTurnBusy = false;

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
        image: gym.image,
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
  document.getElementById('enemy-sprite').src = enemy.image;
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
      allyImg.classList.remove('hidden');
      allyImg.src = ally.image;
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
    btn.onclick = () => queuePlayerBattleAction({
      type: 'move',
      actorSlot: currentBattle.commandingSlot,
      move
    });
    container.appendChild(btn);
  });

  const backBtn = document.createElement('button');
  backBtn.className = 'min-h-[44px] bg-stone-600 hover:bg-stone-500 text-white py-1.5 px-2 border-2 border-white uppercase';
  backBtn.textContent = '↩ Quay Lại';
  backBtn.onclick = showMainBattleMenu;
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
      done();
      return;
    }

    if (eff === 'evade_turn') {
      mods.evadeTurn = true;
      logEl.textContent = `👻 ${ally.name} dùng [${move.name}] và ẩn mình khỏi tầm nhìn!`;
      done();
      return;
    }

    if (eff === 'heal' || eff === 'heal_pct') {
      let healVal = eff === 'heal_pct' ? Math.floor(ally.maxHp * move.pct) : move.value;
      if (passiveId === 'silent_moon') healVal = Math.floor(healVal * 0.7);
      ally.hp = Math.min(ally.maxHp, ally.hp + healVal);
      logEl.textContent = `✨ ${ally.name} dùng [${move.name}], hồi phục ${healVal} HP!`;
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
      done();
      return;
    }

    const baseEnemyEva = (passiveId === 'kagura_rhythm' && move.type === 'Vật Lý' ? 15 : 0) + enemy.mods.evaMod;
    if (!move.alwaysHit && baseEnemyEva > 0 && Math.random() * 100 < baseEnemyEva) {
      logEl.textContent = `💨 ${enemy.name} nhanh nhẹn né tránh [${move.name}] của ${ally.name}!`;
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

    if (move.critBonus && Math.random() < move.critBonus) dmg = Math.floor(dmg * 1.5);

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
      done();
      return;
    }

    if (eff === 'heal_buff') {
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + move.value);
      if (move.defBoost) enemy.mods.defMod += move.defBoost;
      if (move.evaBoost) enemy.mods.evaMod += move.evaBoost;
      logEl.textContent = `✨ ${enemy.name} dùng [${move.name}], hồi ${move.value} HP & cường hóa!`;
      done();
      return;
    }

    if (eff === 'buff_self') {
      if (move.atkBoost) enemy.mods.atkMod += move.atkBoost;
      if (move.defBoost) enemy.mods.defMod += move.defBoost;
      if (move.spdBoost) enemy.mods.spdMod += move.spdBoost;
      logEl.textContent = `🔥 ${enemy.name} kích hoạt [${move.name}]! Sức mạnh tăng vọt!`;
      done();
      return;
    }

    if (eff === 'reflect') {
      enemy.mods.reflectTurn = true;
      logEl.textContent = `🌙 ${enemy.name} dựng [Gương Trăng Phản Chiếu]!`;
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
    setTimeout(done, 1150);
  } else {
    done();
  }
}

function attemptCatchWildSpirit(ofudaItem) {
  if (currentBattle.type === 'GYM') {
    document.getElementById('battle-log').textContent = '❌ Không thể dùng Lá Bùa Ofuda với Thần cai quản đền!';
    return;
  }
  isTurnBusy = true;
  ofudaItem.count--;
  const enemy = currentBattle.enemy;
  const catchRate = ((enemy.maxHp - enemy.hp) / enemy.maxHp) + 0.35;

  if (Math.random() < catchRate) {
    document.getElementById('battle-log').textContent = `✨ Thành công! ${enemy.name} đã gia nhập đội hình & mở khóa dữ liệu Yōkaidex!`;
    registerDexCaught(enemy.id);

    if (player.party.length < 4) {
      player.party.push({
        id: enemy.id,
        name: enemy.name,
        image: enemy.image,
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
    document.getElementById('battle-log').textContent = `💨 ${enemy.name} thoát khỏi lá bùa! Hãy đánh cho nó mệt thêm!`;
    currentBattle.queuedActions = [];
    setTimeout(resolveBattleRound, 1100);
  }
}

function handlePartyDefeat() {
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
  const expGain = currentBattle.type === 'GYM' ? 300 : (90 + currentBattle.enemy.level * 12);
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

  updateBattleUI();
  let msg = `🎉 Chiến thắng! Nhận +${expGain} EXP!${extraNote}`;
  if (levelUps.length > 0) msg += ` ⬆️ LÊN CẤP: ${levelUps.join(', ')}!`;
  document.getElementById('battle-log').textContent = msg;

  if (currentBattle.type === 'GYM') {
    const gym = currentBattle.gymRef;
    gym.defeated = true;
    registerDexCaught(gym.dexId);

    const seal = SACRED_SEALS[gym.rewardItem];
    player.bag.push({ ...seal, count: 1 });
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
      queueDialogues([
        { speaker: gym.name, text: gym.winText },
        { speaker: 'Nhận Thần Ấn!', text: `Bạn nhận được [${seal.name}]! Giới hạn cấp độ của Ame đã mở khóa lên Lv.${newCap}.` }
      ]);
    }, 1600);
  } else {
    setTimeout(endBattle, 1400);
  }
}

function playerRun() {
  if (currentBattle?.type === 'PVP') { pvpSurrender(); return; }
  if (isTurnBusy) return;
  if (currentBattle.type === 'GYM') {
    document.getElementById('battle-log').textContent = '❌ Không thể bỏ chạy giữa trận Đánh Đôi thử thách với Thần!';
    return;
  }
  document.getElementById('battle-log').textContent = '🏃 Ame kéo tay bạn rút lui an toàn!';
  setTimeout(endBattle, 800);
}

function endBattle() {
  resetIdleTimer();
  closeBattleAuraModal();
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
  if (modal) modal.classList.add('hidden');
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
  if (e.key === 'Escape') closeBattleAuraModal();
});

// Khởi chạy game
renderTitleAme();
updateShintoDexLockUI();
checkSaveAvailability();
updateHUD();
drawGame();
