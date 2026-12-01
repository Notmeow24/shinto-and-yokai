// ==========================================
// HỆ THỐNG PVP ONLINE 2V2 QUA FIREBASE REALTIME DATABASE
// + ĐỒNG BỘ AVATAR PIXEL TRONG TRẬN CHIẾN
// ==========================================
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCVpvP6NCVAA5xgvyjHux8mkMLG0TkVxmo",
  authDomain: "shinto-and-yokai.firebaseapp.com",
  databaseURL: "https://shinto-and-yokai-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "shinto-and-yokai",
  storageBucket: "shinto-and-yokai.firebasestorage.app",
  messagingSenderId: "895897599254",
  appId: "1:895897599254:web:5183c172e1f0510669e437",
  measurementId: "G-S45PQZPQ3W"
};

let pvpDb = null;
function initPvpFirebase() {
  if (pvpDb) return pvpDb;
  if (typeof firebase === 'undefined') return null;
  if (!FIREBASE_CONFIG.apiKey || FIREBASE_CONFIG.apiKey.includes('DAN_API_KEY')) {
    return null;
  }
  if (!firebase.apps.length) {
    firebase.initializeApp(FIREBASE_CONFIG);
  }
  pvpDb = firebase.database();
  return pvpDb;
}

const pvpState = {
  roomCode: null,
  role: null, // 'host' | 'guest'
  playerName: 'Người Chơi',
  opponentName: 'Đối Thủ',
  selectedSeals: ['inari_seal', 'susanoo_seal'],
  selectedYokaiId: 'kitsune',
  isReady: false,
  roomRef: null,
  turnTimer: null,
  secondsLeft: 25,
  pendingMove: null,
  lastProcessedTurn: 0
};

// ==========================================
// BỘ TRA CỨU & HIỂN THỊ SPRITE PIXEL TRONG TRẬN
// ==========================================
function findShintoEntityRecord(idOrObj, fallbackImg = '') {
  const pool = typeof validShintoEntities !== 'undefined'
    ? validShintoEntities
    : (typeof shintoEntities !== 'undefined' ? shintoEntities : []);
  if (!pool.length) return null;

  const id = typeof idOrObj === 'string' ? idOrObj : idOrObj?.id;
  const name = typeof idOrObj === 'object' ? idOrObj?.name : '';
  const img = (typeof idOrObj === 'object' ? idOrObj?.image : '') || fallbackImg;

  if (id) {
    const byId = pool.find(e => e.id === id);
    if (byId) return byId;
  }
  if (name) {
    const cleanName = name.toLowerCase().trim();
    const byName = pool.find(e => e.name && (e.name.toLowerCase() === cleanName || cleanName.startsWith(e.name.toLowerCase())));
    if (byName) return byName;
  }
  if (img) {
    const stem = img.split('/').pop().toLowerCase();
    const byImg = pool.find(e => e.image && e.image.split('/').pop().toLowerCase() === stem);
    if (byImg) return byImg;
  }
  return null;
}

function buildPixelCandidateQueue(entityOrId, primarySrc = '', fallbackSrc = '') {
  const found = findShintoEntityRecord(entityOrId, fallbackSrc || primarySrc);
  const entityId = typeof entityOrId === 'string' ? entityOrId : (entityOrId?.id || found?.id || '');
  const artPath = found?.image || fallbackSrc || (primarySrc && !primarySrc.includes('assets/pixel/') ? primarySrc : '');

  const list = [];
  if (found?.battleSprite) list.push(found.battleSprite);
  if (typeof entityOrId === 'object' && entityOrId?.battleSprite && entityOrId.battleSprite.includes('assets/pixel/')) {
    list.push(entityOrId.battleSprite);
  }
  if (primarySrc && primarySrc.includes('assets/pixel/')) {
    list.push(primarySrc);
  }

  const stems = new Set();
  if (entityId) {
    const cap = entityId.charAt(0).toUpperCase() + entityId.slice(1);
    const space = entityId.replace(/_/g, ' ');
    const spaceCap = space.replace(/\b\w/g, c => c.toUpperCase());
    const hyphen = entityId.replace(/_/g, '-');
    [entityId, cap, space, spaceCap, hyphen].forEach(s => stems.add(s));
  }
  if (found?.name) {
    const firstWord = found.name.split(/[\s-]/)[0];
    if (firstWord) {
      stems.add(firstWord);
      stems.add(firstWord.toLowerCase());
    }
    stems.add(found.name);
  }
  if (artPath) {
    const rawStem = artPath.split('/').pop().replace(/\.[^.]+$/, '');
    if (rawStem) {
      stems.add(rawStem);
      stems.add(rawStem.toLowerCase());
      stems.add(rawStem.replace(/-/g, ' '));
      stems.add(rawStem.replace(/-/g, '_').toLowerCase());
    }
  }

  const suffixes = [' pixel', '-pixel', '_pixel', ''];
  const exts = ['.png', '.PNG', '.webp', '.jpg', '.jpeg'];
  exts.forEach(ext => {
    stems.forEach(stem => {
      suffixes.forEach(suf => {
        list.push(`assets/pixel/${stem}${suf}${ext}`);
      });
    });
  });

  if (artPath) list.push(artPath);
  return [...new Set(list.filter(Boolean))];
}

window.getEntityMedia = function (dexId, fallbackImg) {
  const found = findShintoEntityRecord(dexId, fallbackImg);
  const regularImg = found?.image || fallbackImg || '';
  const candidates = buildPixelCandidateQueue(found || dexId, found?.battleSprite, regularImg);
  return {
    image: regularImg,
    battleSprite: candidates[0] || regularImg,
    pixelCandidates: candidates
  };
};

window.applySpriteWithFallback = function (imgEl, primarySrc, fallbackSrc, entityOrId = null) {
  if (!imgEl) return;
  imgEl.classList.remove('img-illustration');
  imgEl.classList.add('img-pixel');

  const queue = buildPixelCandidateQueue(entityOrId, primarySrc, fallbackSrc);
  const encodedQueue = queue.map(p => encodeURI(p));
  const currentAttr = imgEl.getAttribute('src') || '';

  // Nếu ảnh hiện tại đã tải thành công từ thư mục pixel thì giữ nguyên, tránh nhấp nháy
  if (
    imgEl.complete &&
    imgEl.naturalWidth > 0 &&
    currentAttr.includes('assets/pixel/') &&
    encodedQueue.includes(currentAttr)
  ) {
    return;
  }

  const fallbackPath = fallbackSrc || (primarySrc && !primarySrc.includes('assets/pixel/') ? primarySrc : '');
  let idx = 0;

  const tryNext = () => {
    if (idx >= queue.length) return;
    const rawPath = queue[idx++];
    if (fallbackPath && rawPath === fallbackPath) {
      console.warn(`[Pixel Sprite] Không tìm thấy ảnh pixel trong assets/pixel/ cho:`, entityOrId || primarySrc);
    }
    imgEl.onerror = tryNext;
    imgEl.src = encodeURI(rawPath);
  };

  tryNext();
};

function clearStoryDialogueForPvp() {
  if (typeof dialogueQueue !== 'undefined' && Array.isArray(dialogueQueue)) {
    dialogueQueue.length = 0;
    dialogueQueue.onComplete = null;
  }
  document.getElementById('dialogue-box')?.classList.add('hidden');
}

function resolvePvpArtwork(entity) {
  const found = findShintoEntityRecord(entity, entity?.image);
  return found?.image || entity?.image || entity?.battleSprite || '';
}

function resolvePvpSprite(entity) {
  const found = findShintoEntityRecord(entity, entity?.image);
  return found?.battleSprite || entity?.battleSprite || resolvePvpArtwork(entity);
}

function applyPvpSprite(imgEl, entity) {
  if (!imgEl || !entity) return;
  window.applySpriteWithFallback(imgEl, resolvePvpSprite(entity), resolvePvpArtwork(entity), entity);
}

function getPvpYokaiPool() {
  const pool = typeof shintoEntities !== 'undefined'
    ? shintoEntities.filter(e => (e.category || '').toLowerCase() === 'yokai' || e.id === 'kodama')
    : [];
  if (pool.length > 0) return pool;
  return [
    {
      id: 'kitsune',
      name: 'Kitsune (Cáo Chín Đuôi)',
      element: 'Hỏa / Tâm Linh',
      image: 'assets/images/kitsune.jpg',
      battleSprite: 'assets/pixel/kitsune pixel.png',
      stats: { hp: 155, atk: 27, def: 18, spd: 28 },
      moves: [
        { name: 'Hồ Hỏa Cầu', type: 'Hỏa', power: 46, burn: 18, effect: 'damage', desc: 'Bắn cầu lửa thiêu đốt đối thủ mỗi lượt.' },
        { name: 'Mê Hoặc Cửu Vĩ', type: 'Tâm Linh', power: 38, stunChance: 0.4, effect: 'debuff_atk', value: 5, desc: 'Giảm ATK và có 40% gây choáng.' }
      ]
    }
  ];
}

// Tạo dữ liệu nhân vật chuẩn hóa Lv.15 + 1.5x HP cho PvP
function buildStandardizedPvpParty(playerName, sealIds, yokaiId) {
  const ame = createAmeData();
  ame.name = `Ame (${playerName})`;
  ame.level = 15;
  ame.maxHp = Math.round((220 + 7 * 22) * 1.5);
  ame.hp = ame.maxHp;
  ame.baseAtk = 28 + 7 * 5;
  ame.baseDef = 18 + 7 * 4;
  ame.spd = 24 + 7 * 2;
  ame.equippedIds = [...sealIds].slice(0, 2);

  const pool = getPvpYokaiPool();
  const tpl = pool.find(e => e.id === yokaiId) || pool[0];
  const st = tpl.stats || { hp: 150, atk: 22, def: 16, spd: 20 };
  const yokaiMaxHp = Math.round((st.hp + 140) * 1.5);

  const yokai = {
    id: tpl.id,
    name: tpl.name,
    image: resolvePvpArtwork(tpl),
    battleSprite: resolvePvpSprite(tpl),
    isAme: false,
    level: 15,
    hp: yokaiMaxHp,
    maxHp: yokaiMaxHp,
    atk: st.atk + 14,
    def: st.def + 12,
    spd: st.spd + 10,
    moves: tpl.moves || [{ name: 'Tập Kích', type: 'Vật Lý', power: 42, effect: 'damage' }]
  };

  return [ame, yokai];
}

// ==========================================
// SẢNH CHỜ & TẠO / VÀO PHÒNG
// ==========================================
function openPvpLobby() {
  clearStoryDialogueForPvp();
  window.ShintoAudio?.playSfx('ui_open');
  const modal = document.getElementById('pvp-lobby-modal');
  if (!modal) return;

  document.getElementById('pvp-step-connect').classList.remove('hidden');
  document.getElementById('pvp-step-setup').classList.add('hidden');
  document.getElementById('pvp-connect-status').textContent = '';

  const db = initPvpFirebase();
  if (!db) {
    document.getElementById('pvp-connect-status').textContent =
      '⚠️ Không thể kết nối Firebase SDK! Hãy kiểm tra kết nối mạng hoặc thẻ script Firebase trong game.html.';
  }

  modal.classList.remove('hidden');
}

function closePvpLobby() {
  window.ShintoAudio?.playSfx('ui_close');
  cleanupPvpRoom();
  document.getElementById('pvp-lobby-modal')?.classList.add('hidden');
  if (typeof gameState !== 'undefined' && gameState !== 'BATTLE') {
    const titleVisible = !document.getElementById('title-screen')?.classList.contains('hidden');
    gameState = titleVisible ? 'TITLE' : 'EXPLORE';
  }
}

function cleanupPvpRoom() {
  if (pvpState.turnTimer) {
    clearInterval(pvpState.turnTimer);
    pvpState.turnTimer = null;
  }
  if (pvpState.roomRef) {
    pvpState.roomRef.off();
    if (pvpState.role === 'host') {
      pvpState.roomRef.remove().catch(() => {});
    }
    pvpState.roomRef = null;
  }
  pvpState.roomCode = null;
  pvpState.role = null;
  pvpState.isReady = false;
  pvpState.lastProcessedTurn = 0;
}

function resetPvpBattleDOM() {
  document.getElementById('pvp-battle-topbar')?.classList.add('hidden');
  const wrapper = document.getElementById('enemy-slots-wrapper');
  if (wrapper) wrapper.className = 'grid grid-cols-1 gap-2 max-lg:landscape:gap-1';
  document.getElementById('enemy-slot-1')?.classList.add('hidden');
  document.getElementById('enemy-slot-0')?.classList.remove('ring-4', 'ring-rose-500');
  document.getElementById('enemy-slot-1')?.classList.remove('ring-4', 'ring-rose-500');

  document.getElementById('enemy-ame-canvas-0')?.classList.add('hidden');
  document.getElementById('enemy-sprite')?.classList.remove('hidden');

  const bagBtn = document.getElementById('battle-btn-bag');
  if (bagBtn) {
    bagBtn.disabled = false;
    bagBtn.textContent = '🎒 Túi Đồ';
    bagBtn.classList.remove('opacity-40', 'cursor-not-allowed');
  }
  const partyBtn = document.getElementById('battle-btn-party');
  if (partyBtn) {
    partyBtn.disabled = false;
    partyBtn.classList.remove('opacity-40', 'cursor-not-allowed');
  }
  const runBtn = document.getElementById('battle-btn-run');
  if (runBtn) {
    runBtn.textContent = '🏃 Rút Lui';
  }
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

async function createPvpRoom() {
  const db = initPvpFirebase();
  if (!db) return;

  const rawName = document.getElementById('pvp-player-name').value.trim();
  pvpState.playerName = rawName || 'Chủ Phòng';
  pvpState.role = 'host';
  pvpState.roomCode = generateRoomCode();
  pvpState.isReady = false;
  pvpState.lastProcessedTurn = 0;

  const statusEl = document.getElementById('pvp-connect-status');
  statusEl.textContent = '⏳ Đang khởi tạo phòng trên Firebase...';

  try {
    pvpState.roomRef = db.ref(`pvp_rooms/${pvpState.roomCode}`);
    await pvpState.roomRef.set({
      status: 'TEAM_SELECT',
      turn: 1,
      createdAt: Date.now(),
      host: {
        name: pvpState.playerName,
        connected: true,
        ready: false,
        sealIds: pvpState.selectedSeals,
        yokaiId: pvpState.selectedYokaiId
      }
    });
    pvpState.roomRef.onDisconnect().remove();
    window.ShintoAudio?.playSfx('ui_select');
    enterPvpSetupStep();
  } catch (err) {
    window.ShintoAudio?.playSfx('ui_error');
    statusEl.textContent = `❌ Lỗi kết nối Firebase: ${err.message}`;
  }
}

async function joinPvpRoom() {
  const db = initPvpFirebase();
  if (!db) return;

  const code = document.getElementById('pvp-join-code').value.trim().toUpperCase();
  const statusEl = document.getElementById('pvp-connect-status');
  if (!code || code.length < 4) {
    window.ShintoAudio?.playSfx('ui_error');
    statusEl.textContent = '⚠️ Vui lòng nhập đúng Mã Phòng từ bạn bè!';
    return;
  }

  const rawName = document.getElementById('pvp-player-name').value.trim();
  pvpState.playerName = rawName || 'Khách';
  pvpState.role = 'guest';
  pvpState.roomCode = code;
  pvpState.isReady = false;
  pvpState.lastProcessedTurn = 0;
  statusEl.textContent = '⏳ Đang tìm phòng...';

  try {
    const ref = db.ref(`pvp_rooms/${code}`);
    const snap = await ref.once('value');
    const room = snap.val();

    if (!room) {
      window.ShintoAudio?.playSfx('ui_error');
      statusEl.textContent = '❌ Không tìm thấy mã phòng này hoặc phòng đã đóng!';
      return;
    }
    if (room.guest && room.guest.connected) {
      window.ShintoAudio?.playSfx('ui_error');
      statusEl.textContent = '❌ Phòng này đã đủ 2 người chơi!';
      return;
    }

    pvpState.roomRef = ref;
    await ref.child('guest').set({
      name: pvpState.playerName,
      connected: true,
      ready: false,
      sealIds: pvpState.selectedSeals,
      yokaiId: pvpState.selectedYokaiId
    });
    ref.child('guest').onDisconnect().remove();
    window.ShintoAudio?.playSfx('ui_select');
    enterPvpSetupStep();
  } catch (err) {
    window.ShintoAudio?.playSfx('ui_error');
    statusEl.textContent = `❌ Lỗi vào phòng: ${err.message}`;
  }
}

function copyPvpRoomCode() {
  if (!pvpState.roomCode) return;
  navigator.clipboard?.writeText(pvpState.roomCode);
  window.ShintoAudio?.playSfx('ui_select');
  alert(`Đã sao chép mã phòng: ${pvpState.roomCode}`);
}

function enterPvpSetupStep() {
  document.getElementById('pvp-step-connect').classList.add('hidden');
  document.getElementById('pvp-step-setup').classList.remove('hidden');
  document.getElementById('pvp-room-code-display').textContent = pvpState.roomCode;

  renderPvpTeamBuilder();
  listenToPvpRoom();
}

function renderPvpTeamBuilder() {
  const sealsContainer = document.getElementById('pvp-seals-list');
  document.getElementById('pvp-seal-count').textContent = `${pvpState.selectedSeals.length}/2`;
  sealsContainer.innerHTML = Object.values(SACRED_SEALS).map(seal => {
    const active = pvpState.selectedSeals.includes(seal.id);
    return `
      <button type="button" onclick="togglePvpSeal('${seal.id}')" class="w-full text-left p-2 border-2 flex items-center justify-between gap-2 ${
        active ? 'bg-amber-400 text-stone-900 border-white font-bold' : 'bg-stone-950 text-stone-200 border-stone-700 hover:border-stone-500'
      }">
        <span class="truncate">${active ? '✅' : '⬜'} ${seal.name}</span>
        <span class="text-[11px] shrink-0">+${seal.bonusAtk} ATK</span>
      </button>
    `;
  }).join('');

  const resPreview = document.getElementById('pvp-resonance-preview');
  const resMove = getResonanceMove(pvpState.selectedSeals);
  if (resMove) {
    resPreview.innerHTML = `✨ <strong>Cộng Hưởng: ${resMove.name}</strong> [PWR ${resMove.power}] — ${resMove.desc}`;
  } else {
    resPreview.textContent = 'Hãy chọn đủ 2 Thần Ấn để mở Tuyệt Kỹ Cộng Hưởng!';
  }

  const pool = getPvpYokaiPool();
  if (!pool.some(e => e.id === pvpState.selectedYokaiId) && pool[0]) {
    pvpState.selectedYokaiId = pool[0].id;
  }

  const yokaiGrid = document.getElementById('pvp-yokai-grid');
  yokaiGrid.innerHTML = pool.map(y => {
    const active = y.id === pvpState.selectedYokaiId;
    const artSrc = resolvePvpArtwork(y);
    return `
      <button type="button" onclick="selectPvpYokai('${y.id}')" class="p-1.5 border-2 text-left flex items-center gap-1.5 ${
        active ? 'bg-rose-600 text-white border-amber-300 font-bold' : 'bg-stone-950 text-stone-300 border-stone-700'
      }">
        <img src="${encodeURI(artSrc)}" alt="" class="img-illustration w-8 h-8 object-contain border border-white shrink-0">
        <span class="truncate text-xs">${y.name}</span>
      </button>
    `;
  }).join('');

  const chosen = pool.find(e => e.id === pvpState.selectedYokaiId);
  if (chosen) {
    const st = chosen.stats || { hp: 150, atk: 22, def: 16, spd: 20 };
    document.getElementById('pvp-yokai-preview').innerHTML = `
      <strong class="text-amber-300">${chosen.name}</strong> [${chosen.element}]<br>
      <span class="text-[11px] text-sky-300">Chỉ số Lv.15: HP ${Math.round((st.hp + 140) * 1.5)} | ATK ${st.atk + 14} | DEF ${st.def + 12} | SPD ${st.spd + 10}</span>
    `;
  }
}

function togglePvpSeal(sealId) {
  if (pvpState.isReady) return;
  const idx = pvpState.selectedSeals.indexOf(sealId);
  if (idx !== -1) {
    pvpState.selectedSeals.splice(idx, 1);
    window.ShintoAudio?.playSfx('seal_toggle');
  } else {
    if (pvpState.selectedSeals.length >= 2) pvpState.selectedSeals.shift();
    pvpState.selectedSeals.push(sealId);
    window.ShintoAudio?.playSfx('seal_equip');
    if (getResonanceMove(pvpState.selectedSeals)) {
      setTimeout(() => window.ShintoAudio?.playSfx('resonance_chime'), 140);
    }
  }
  renderPvpTeamBuilder();
}

function selectPvpYokai(yokaiId) {
  if (pvpState.isReady) return;
  pvpState.selectedYokaiId = yokaiId;
  window.ShintoAudio?.playSfx('ui_select');
  window.ShintoAudio?.playYokaiCry(yokaiId);
  renderPvpTeamBuilder();
}

async function togglePvpReady() {
  if (!pvpState.roomRef) return;
  if (pvpState.selectedSeals.length < 2) {
    window.ShintoAudio?.playSfx('ui_error');
    alert('Hãy chọn đủ 2 Thần Ấn cho Ame trước khi sẵn sàng!');
    return;
  }

  pvpState.isReady = !pvpState.isReady;
  window.ShintoAudio?.playSfx(pvpState.isReady ? 'ui_select' : 'ui_back');
  const btn = document.getElementById('pvp-ready-btn');
  btn.textContent = pvpState.isReady
    ? '⏳ ĐÃ SẴN SÀNG (Bấm để hủy)'
    : '✅ XÁC NHẬN ĐỘI HÌNH & SẴN SÀNG';
  btn.className = pvpState.isReady
    ? 'w-full py-3 max-lg:landscape:py-2 bg-amber-400 text-stone-900 font-bold uppercase border-2 border-white text-base md:text-lg'
    : 'w-full py-3 max-lg:landscape:py-2 bg-emerald-500 hover:bg-emerald-400 text-stone-900 font-bold uppercase border-2 border-white text-base md:text-lg';

  await pvpState.roomRef.child(pvpState.role).update({
    ready: pvpState.isReady,
    sealIds: pvpState.selectedSeals,
    yokaiId: pvpState.selectedYokaiId
  });
}

// ==========================================
// LẮNG NGHE PHÒNG & BẮT ĐẦU TRẬN ĐẤU
// ==========================================
function listenToPvpRoom() {
  pvpState.roomRef.on('value', (snapshot) => {
    const room = snapshot.val();
    if (!room) {
      if (gameState === 'BATTLE' && currentBattle?.type === 'PVP') {
        alert('Chủ phòng đã ngắt kết nối!');
        finishPvpMatch('⚠️ Chủ phòng đã rời trận!');
      }
      return;
    }

    const host = room.host;
    const guest = room.guest;
    const statusLabel = document.getElementById('pvp-players-status');

    if (statusLabel) {
      if (!guest) {
        statusLabel.textContent = `Chủ phòng: ${host.name} • Đang chờ người chơi 2...`;
      } else {
        statusLabel.textContent = `${host.name} (${host.ready ? '✅ Sẵn sàng' : '⏳ Chọn đội'}) vs ${guest.name} (${guest.ready ? '✅ Sẵn sàng' : '⏳ Chọn đội'})`;
      }
    }

    if (pvpState.role === 'host' && room.status === 'TEAM_SELECT' && host?.ready && guest?.ready) {
      const hostParty = buildStandardizedPvpParty(host.name, host.sealIds, host.yokaiId);
      const guestParty = buildStandardizedPvpParty(guest.name, guest.sealIds, guest.yokaiId);

      pvpState.roomRef.update({
        status: 'IN_BATTLE',
        turn: 1,
        battleState: {
          hostParty: stripPartyMethods(hostParty),
          guestParty: stripPartyMethods(guestParty)
        }
      });
    }

    if (room.status === 'IN_BATTLE' && (!currentBattle || currentBattle.type !== 'PVP')) {
      startPvpBattleScreen(room);
    }

    if (room.status === 'IN_BATTLE' && currentBattle?.type === 'PVP') {
      if (pvpState.role === 'host' && (!guest || !guest.connected)) {
        finishPvpMatch('🎉 Đối thủ đã thoát trận! Bạn giành chiến thắng!');
        return;
      }

      if (room.surrenderedBy) {
        const iWon = room.surrenderedBy !== pvpState.role;
        finishPvpMatch(iWon ? '🎉 Đối thủ đã đầu hàng! Bạn giành chiến thắng!' : '🏳️ Bạn đã đầu hàng!');
        return;
      }

      const curTurn = room.turn || 1;
      const hostAct = room.actions?.[curTurn]?.host;
      const guestAct = room.actions?.[curTurn]?.guest;

      if (pvpState.role === 'host' && hostAct && guestAct && room.turnResult?.turn !== curTurn) {
        computeAndPublishPvpTurn(room, curTurn, hostAct, guestAct);
      }

      if (room.turnResult && room.turnResult.turn > pvpState.lastProcessedTurn) {
        pvpState.lastProcessedTurn = room.turnResult.turn;
        playPvpTurnResult(room.turnResult);
      }
    }
  });
}

function stripPartyMethods(party) {
  return party.map(m => ({
    id: m.id,
    name: m.name,
    image: m.image || '',
    battleSprite: m.battleSprite || m.image || '',
    isAme: Boolean(m.isAme),
    level: m.level,
    hp: m.hp,
    maxHp: m.maxHp,
    baseAtk: m.baseAtk || m.atk,
    baseDef: m.baseDef || m.def,
    atk: m.isAme ? m.getAtk() : m.atk,
    def: m.isAme ? m.getDef() : m.def,
    spd: m.spd,
    equippedIds: m.equippedIds || [],
    baseMoves: m.baseMoves || [],
    moves: m.moves || []
  }));
}

function hydratePvpParty(rawParty) {
  return (rawParty || []).map(m => {
    const hydrated = m.isAme ? attachAmeMethods({ ...m }) : { ...m };
    if (!hydrated.isAme) {
      hydrated.image = resolvePvpArtwork(hydrated);
      hydrated.battleSprite = resolvePvpSprite(hydrated);
    }
    return hydrated;
  });
}

function startPvpBattleScreen(room) {
  clearStoryDialogueForPvp();
  document.getElementById('pvp-lobby-modal')?.classList.add('hidden');
  document.getElementById('title-screen')?.classList.add('hidden');

  const isHost = pvpState.role === 'host';
  pvpState.opponentName = isHost ? room.guest.name : room.host.name;

  const myRaw = isHost ? room.battleState.hostParty : room.battleState.guestParty;
  const oppRaw = isHost ? room.battleState.guestParty : room.battleState.hostParty;

  player.party = hydratePvpParty(myRaw);

  gameState = 'BATTLE';
  isTurnBusy = false;
  window.ShintoAudio?.resetLowHpWarnings();
  window.ShintoAudio?.playBgm('god_battle');
  window.ShintoAudio?.playSfx('battle_start');

  currentBattle = {
    type: 'PVP',
    turn: room.turn || 1,
    maxSlots: 2,
    activeSlotIndices: [0, 1],
    slotMods: [createCombatModifiers(), createCombatModifiers()],
    commandingSlot: 0,
    queuedActions: [],
    selectedTarget: 0,
    enemyParty: hydratePvpParty(oppRaw),
    enemySlotMods: [createCombatModifiers(), createCombatModifiers()],
    enemy: hydratePvpParty(oppRaw)[0]
  };

  document.getElementById('pvp-battle-topbar').classList.remove('hidden');
  document.getElementById('pvp-opponent-name').textContent = `VS ${pvpState.opponentName}`;
  document.getElementById('enemy-slots-wrapper').className = 'grid grid-cols-1 sm:grid-cols-2 gap-2';
  document.getElementById('enemy-slot-1').classList.remove('hidden');

  const bagBtn = document.getElementById('battle-btn-bag');
  bagBtn.disabled = true;
  bagBtn.textContent = '🚫 Khóa Túi Đồ';
  bagBtn.classList.add('opacity-40', 'cursor-not-allowed');

  const partyBtn = document.getElementById('battle-btn-party');
  partyBtn.disabled = true;
  partyBtn.classList.add('opacity-40', 'cursor-not-allowed');

  const runBtn = document.getElementById('battle-btn-run');
  runBtn.textContent = '🏳️ Đầu Hàng';

  document.getElementById('battle-screen').classList.remove('hidden');
  beginPvpTurnInput(1);
}

function updatePvpBattleUI() {
  const e0 = currentBattle.enemyParty[0];
  const e1 = currentBattle.enemyParty[1];

  document.getElementById('enemy-name').textContent = e0.name;
  document.getElementById('enemy-lv').textContent = `Lv.${e0.level}`;
  document.getElementById('enemy-hp-text').textContent = `${Math.max(0, e0.hp)}/${e0.maxHp}`;
  document.getElementById('enemy-hp-bar').style.width = `${Math.max(0, (e0.hp / e0.maxHp) * 100)}%`;
  document.getElementById('enemy-passive-badge')?.classList.add('hidden');
  document.getElementById('battle-env-badge')?.classList.add('hidden');

  const eAmeCanvas = document.getElementById('enemy-ame-canvas-0');
  const eSprite0 = document.getElementById('enemy-sprite');
  eSprite0.classList.add('hidden');
  eAmeCanvas.classList.remove('hidden');
  const eCtx = eAmeCanvas.getContext('2d');
  eCtx.clearRect(0, 0, 64, 64);
  drawAmeSprite(eCtx, 0, 0, 4);

  document.getElementById('enemy-name-1').textContent = e1.name;
  document.getElementById('enemy-lv-1').textContent = `Lv.${e1.level}`;
  document.getElementById('enemy-hp-text-1').textContent = `${Math.max(0, e1.hp)}/${e1.maxHp}`;
  document.getElementById('enemy-hp-bar-1').style.width = `${Math.max(0, (e1.hp / e1.maxHp) * 100)}%`;
  applyPvpSprite(document.getElementById('enemy-sprite-1'), e1);

  document.getElementById('enemy-slot-0').classList.toggle('ring-4', currentBattle.selectedTarget === 0 && e0.hp > 0);
  document.getElementById('enemy-slot-0').classList.toggle('ring-rose-500', currentBattle.selectedTarget === 0 && e0.hp > 0);
  document.getElementById('enemy-slot-1').classList.toggle('ring-4', currentBattle.selectedTarget === 1 && e1.hp > 0);
  document.getElementById('enemy-slot-1').classList.toggle('ring-rose-500', currentBattle.selectedTarget === 1 && e1.hp > 0);

  for (let s = 0; s < 2; s++) {
    const ally = player.party[s];
    const slotContainer = document.getElementById(`ally-slot-${s}`);
    slotContainer.classList.remove('hidden');

    const isCmd = !isTurnBusy && currentBattle.commandingSlot === s && ally.hp > 0;
    slotContainer.classList.toggle('ring-4', isCmd);
    slotContainer.classList.toggle('ring-amber-300', isCmd);

    document.getElementById(`player-name-${s}`).textContent = ally.name;
    document.getElementById(`player-lv-${s}`).textContent = `Lv.${ally.level}`;
    document.getElementById(`player-hp-${s}`).textContent = `${Math.max(0, ally.hp)}/${ally.maxHp}`;
    document.getElementById(`player-hp-bar-${s}`).style.width = `${Math.max(0, (ally.hp / ally.maxHp) * 100)}%`;
    document.getElementById(`player-exp-${s}`).textContent = 'PVP';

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
      applyPvpSprite(allyImg, ally);
    }
  }
}

// ==========================================
// CHỌN CHIÊU KÍN & ĐỒNG HỒ 25 GIÂY MỖI LƯỢT
// ==========================================
function beginPvpTurnInput(turnNum) {
  currentBattle.turn = turnNum;
  currentBattle.queuedActions = [];
  isTurnBusy = false;

  currentBattle.commandingSlot = player.party[0].hp > 0 ? 0 : 1;
  if (currentBattle.enemyParty[currentBattle.selectedTarget]?.hp <= 0) {
    currentBattle.selectedTarget = currentBattle.enemyParty[0].hp > 0 ? 0 : 1;
  }

  document.getElementById('pvp-turn-label').textContent = `⚔️ PVP 2V2 • LƯỢT ${turnNum}`;
  updatePvpBattleUI();
  showMainBattleMenu();

  const activeMember = player.party[currentBattle.commandingSlot];
  document.getElementById('battle-log').textContent = `▸ Lượt ${turnNum}: Chọn chiêu cho ${activeMember.name}!`;

  startPvpCountdown();
}

function startPvpCountdown() {
  if (pvpState.turnTimer) clearInterval(pvpState.turnTimer);
  pvpState.secondsLeft = 25;
  const timerEl = document.getElementById('pvp-timer-label');
  timerEl.textContent = `⏳ ${pvpState.secondsLeft}s`;

  pvpState.turnTimer = setInterval(() => {
    pvpState.secondsLeft--;
    timerEl.textContent = `⏳ ${Math.max(0, pvpState.secondsLeft)}s`;

    if (pvpState.secondsLeft <= 0) {
      clearInterval(pvpState.turnTimer);
      pvpState.turnTimer = null;
      if (!isTurnBusy) autoFillRemainingPvpActions();
    }
  }, 1000);
}

function autoFillRemainingPvpActions() {
  for (let s = currentBattle.commandingSlot; s < 2; s++) {
    const member = player.party[s];
    if (!member || member.hp <= 0) continue;
    if (currentBattle.queuedActions.some(a => a.actorSlot === s)) continue;

    const moves = member.isAme ? member.getMoves() : member.moves;
    const targetIdx = currentBattle.enemyParty[0].hp > 0 ? 0 : 1;
    currentBattle.queuedActions.push({
      actorSlot: s,
      move: moves[0],
      targetSlot: targetIdx
    });
  }
  submitPvpTurnActions();
}

function pvpSelectTarget(enemySlotIdx) {
  if (!currentBattle || currentBattle.type !== 'PVP') return;
  if (currentBattle.enemyParty[enemySlotIdx]?.hp <= 0) return;
  window.ShintoAudio?.playSfx('ui_select');
  currentBattle.selectedTarget = enemySlotIdx;
  updatePvpBattleUI();
}

function pvpShowMovesMenu() {
  if (isTurnBusy) return;
  window.ShintoAudio?.playSfx('ui_open');
  const ally = player.party[currentBattle.commandingSlot];
  const moves = ally.isAme ? ally.getMoves() : ally.moves;
  const container = document.getElementById('battle-moves-menu');
  container.innerHTML = '';

  moves.forEach(move => {
    const isRes = move.name.startsWith('✨');
    const btn = document.createElement('button');
    btn.className = `${isRes ? 'bg-amber-500 hover:bg-amber-400 text-stone-900' : 'bg-sky-600 hover:bg-sky-500 text-white'} min-h-[44px] py-1.5 px-2 border-2 border-white text-left leading-tight`;
    btn.innerHTML = `<div class="truncate">${move.name}</div><div class="text-[10px] ${isRes ? 'text-stone-900' : 'text-amber-200'}">[${move.type} • PWR ${move.power}]</div>`;
    btn.onclick = () => onPvpMovePicked(move);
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

function onPvpMovePicked(move) {
  window.ShintoAudio?.playSfx('ui_select');
  const e0Alive = currentBattle.enemyParty[0].hp > 0;
  const e1Alive = currentBattle.enemyParty[1].hp > 0;
  const isSelfOrAoe = move.aoe || ['heal', 'heal_pct', 'cleanse_party', 'evade_turn', 'buff_self'].includes(move.effect);

  if (!isSelfOrAoe && e0Alive && e1Alive) {
    const container = document.getElementById('battle-moves-menu');
    container.innerHTML = `
      <button onclick="confirmPvpMoveTarget(0)" class="col-span-2 min-h-[44px] bg-rose-600 hover:bg-rose-500 text-white py-2 px-3 border-2 border-amber-300 font-bold text-left">
        🎯 Nhắm vào: ${currentBattle.enemyParty[0].name} (${currentBattle.enemyParty[0].hp} HP)
      </button>
      <button onclick="confirmPvpMoveTarget(1)" class="col-span-2 min-h-[44px] bg-purple-700 hover:bg-purple-600 text-white py-2 px-3 border-2 border-amber-300 font-bold text-left">
        🎯 Nhắm vào: ${currentBattle.enemyParty[1].name} (${currentBattle.enemyParty[1].hp} HP)
      </button>
      <button onclick="pvpShowMovesMenu()" class="col-span-2 min-h-[40px] bg-stone-600 text-white py-1 px-2 border-2 border-white uppercase">
        ↩ Đổi chiêu khác
      </button>
    `;
    pvpState.pendingMove = move;
    return;
  }

  pvpState.pendingMove = move;
  confirmPvpMoveTarget(e0Alive ? 0 : 1);
}

function confirmPvpMoveTarget(targetSlot) {
  const move = pvpState.pendingMove;
  if (!move) return;
  window.ShintoAudio?.playSfx('ui_select');

  currentBattle.queuedActions.push({
    actorSlot: currentBattle.commandingSlot,
    move,
    targetSlot
  });

  if (currentBattle.commandingSlot === 0 && player.party[1]?.hp > 0) {
    currentBattle.commandingSlot = 1;
    updatePvpBattleUI();
    showMainBattleMenu();
    document.getElementById('battle-log').textContent = `▸ Tiếp theo, chọn chiêu cho ${player.party[1].name}:`;
    return;
  }

  submitPvpTurnActions();
}

async function submitPvpTurnActions() {
  isTurnBusy = true;
  if (pvpState.turnTimer) {
    clearInterval(pvpState.turnTimer);
    pvpState.turnTimer = null;
  }
  showMainBattleMenu();
  updatePvpBattleUI();
  document.getElementById('battle-log').textContent = `⏳ Đã khóa chiêu! Đang chờ ${pvpState.opponentName} chọn hành động...`;

  await pvpState.roomRef.child(`actions/${currentBattle.turn}/${pvpState.role}`).set(currentBattle.queuedActions);
}

// ==========================================
// CHỦ PHÒNG TÍNH TOÁN LƯỢT ĐẤU & PHÁT LẠI ĐỒNG BỘ
// ==========================================
function computeAndPublishPvpTurn(room, turnNum, hostActions, guestActions) {
  const hParty = hydratePvpParty(room.battleState.hostParty);
  const gParty = hydratePvpParty(room.battleState.guestParty);
  const hMods = room.battleState.hostMods || [createCombatModifiers(), createCombatModifiers()];
  const gMods = room.battleState.guestMods || [createCombatModifiers(), createCombatModifiers()];

  const queue = [
    ...hostActions.map(a => ({ ...a, side: 'host' })),
    ...guestActions.map(a => ({ ...a, side: 'guest' }))
  ];

  queue.forEach(act => {
    const actor = act.side === 'host' ? hParty[act.actorSlot] : gParty[act.actorSlot];
    const mods = act.side === 'host' ? hMods[act.actorSlot] : gMods[act.actorSlot];
    act.speed = (actor ? actor.spd + mods.spdMod : 0) + (act.move?.priority ? 100 : 0);
  });
  queue.sort((a, b) => b.speed - a.speed);

  const steps = [];

  queue.forEach(act => {
    const isH = act.side === 'host';
    const myParty = isH ? hParty : gParty;
    const oppParty = isH ? gParty : hParty;
    const myMods = isH ? hMods : gMods;
    const oppMods = isH ? gMods : hMods;

    const ally = myParty[act.actorSlot];
    const mods = myMods[act.actorSlot];
    if (!ally || ally.hp <= 0) return;

    if (mods.stunned) {
      mods.stunned = false;
      steps.push({ log: `💫 ${ally.name} bị choáng nên không thể hành động!`, hostParty: stripPartyMethods(hParty), guestParty: stripPartyMethods(gParty) });
      return;
    }

    const move = act.move;
    const eff = move.effect || 'damage';

    if (eff === 'cleanse_party') {
      const healVal = Math.floor(ally.maxHp * (move.pct || 0.35));
      ally.hp = Math.min(ally.maxHp, ally.hp + healVal);
      myMods.forEach(m => { m.atkMod = Math.max(0, m.atkMod); m.defMod = Math.max(0, m.defMod); m.spdMod = Math.max(0, m.spdMod); m.evaMod = Math.max(0, m.evaMod); m.stunned = false; m.burn = 0; });
      steps.push({ log: `🍬 ${ally.name} dùng [${move.name}], hồi ${healVal} HP & thanh tẩy đội!`, move, hostParty: stripPartyMethods(hParty), guestParty: stripPartyMethods(gParty) });
      return;
    }

    if (eff === 'evade_turn') {
      mods.evadeTurn = true;
      steps.push({ log: `👻 ${ally.name} dùng [${move.name}] ẩn mình né đòn!`, move, hostParty: stripPartyMethods(hParty), guestParty: stripPartyMethods(gParty) });
      return;
    }

    if (eff === 'heal' || eff === 'heal_pct') {
      const healVal = eff === 'heal_pct' ? Math.floor(ally.maxHp * move.pct) : move.value;
      ally.hp = Math.min(ally.maxHp, ally.hp + healVal);
      steps.push({ log: `✨ ${ally.name} dùng [${move.name}], hồi ${healVal} HP!`, move, hostParty: stripPartyMethods(hParty), guestParty: stripPartyMethods(gParty) });
      return;
    }

    if (eff === 'buff_self' || eff === 'buff_debuff') {
      if (move.atkBoost) mods.atkMod += move.atkBoost;
      if (move.defBoost) mods.defMod += move.defBoost;
      if (move.spdBoost) mods.spdMod += move.spdBoost;
      if (move.evaBoost) mods.evaMod += move.evaBoost;
      steps.push({ log: `🔥 ${ally.name} kích hoạt [${move.name}] cường hóa chỉ số!`, move, hostParty: stripPartyMethods(hParty), guestParty: stripPartyMethods(gParty) });
      return;
    }

    let targetIdx = act.targetSlot ?? 0;
    if (!oppParty[targetIdx] || oppParty[targetIdx].hp <= 0) {
      targetIdx = oppParty.findIndex(m => m && m.hp > 0);
    }
    if (targetIdx === -1) return;

    const targets = move.aoe
      ? [0, 1].filter(i => oppParty[i] && oppParty[i].hp > 0)
      : [targetIdx];

    if (move.power === 0) {
      const tMod = oppMods[targetIdx];
      if (move.value && eff === 'debuff_def') tMod.defMod -= move.value;
      if (move.value && eff === 'debuff_atk') tMod.atkMod -= move.value;
      if (move.spdDrop) tMod.spdMod -= move.spdDrop;
      if (move.defDrop) tMod.defMod -= move.defDrop;
      if (move.stunChance && Math.random() < move.stunChance) tMod.stunned = true;
      steps.push({ log: `🌀 ${ally.name} dùng [${move.name}] làm suy yếu ${oppParty[targetIdx].name}!`, move, hostParty: stripPartyMethods(hParty), guestParty: stripPartyMethods(gParty) });
      return;
    }

    const hitNotes = [];
    let didCrit = false;
    targets.forEach(tIdx => {
      const target = oppParty[tIdx];
      const tMod = oppMods[tIdx];
      if (!target || target.hp <= 0) return;

      if (tMod.evadeTurn) {
        tMod.evadeTurn = false;
        hitNotes.push(`${target.name} ẩn mình né đòn!`);
        return;
      }
      if (!move.alwaysHit && tMod.evaMod > 0 && Math.random() * 100 < tMod.evaMod) {
        hitNotes.push(`${target.name} né tránh!`);
        return;
      }

      const rawAtk = (ally.isAme ? ally.getAtk() : ally.atk) + mods.atkMod;
      const rawDef = (ally.isAme ? ally.getDef() : ally.def) + mods.defMod;
      const defBonus = move.scaleDef ? Math.floor(rawDef * move.scaleDef) : 0;
      const targetDef = Math.max(0, ((target.isAme ? target.getDef() : target.def) + tMod.defMod) * (1 - (move.pierceDef || 0)));

      let dmg = Math.max(14, Math.floor((move.power + rawAtk + defBonus) - targetDef * 0.55 + (Math.random() * 8 - 4)));
      if (move.aoe && targets.length > 1) dmg = Math.floor(dmg * 0.75);
      if (move.critBonus && Math.random() < move.critBonus) {
        dmg = Math.floor(dmg * 1.5);
        didCrit = true;
      }

      target.hp = Math.max(0, target.hp - dmg);
      hitNotes.push(`${target.name} -${dmg} HP`);

      if (move.burn) tMod.burn = move.burn;
      if (move.stunChance && Math.random() < move.stunChance) tMod.stunned = true;
      if (eff === 'debuff_spd') tMod.spdMod -= move.value;
      if (eff === 'debuff_atk') tMod.atkMod -= move.value;
      if (eff === 'debuff_def') tMod.defMod -= move.value;
      if (eff === 'debuff_ice') { tMod.spdMod -= move.spdDrop; tMod.evaMod -= move.evaDrop; }

      if (eff === 'drain_pct' || eff === 'drain_and_debuff_atk') {
        const h = Math.floor(dmg * move.pct);
        ally.hp = Math.min(ally.maxHp, ally.hp + h);
        if (eff === 'drain_and_debuff_atk') tMod.atkMod -= move.value;
      }
    });

    if (eff === 'heal_self_flat') ally.hp = Math.min(ally.maxHp, ally.hp + move.value);
    if (eff === 'heal_self_pct_eva') { ally.hp = Math.min(ally.maxHp, ally.hp + Math.floor(ally.maxHp * move.pct)); mods.evaMod += move.evaBoost; }
    if (eff === 'heal_party_pct') myParty.forEach(m => { if (m.hp > 0) m.hp = Math.min(m.maxHp, m.hp + Math.floor(m.maxHp * move.pct)); });
    if (eff === 'damage_buff') {
      if (move.atkBoost) mods.atkMod += move.atkBoost;
      if (move.defBoost) mods.defMod += move.defBoost;
      if (move.spdBoost) mods.spdMod += move.spdBoost;
      if (move.evaBoost) mods.evaMod += move.evaBoost;
    }

    steps.push({
      log: `⚔️ ${ally.name} dùng [${move.name}] (${hitNotes.join(', ')})!`,
      move,
      isCrit: didCrit,
      hostParty: stripPartyMethods(hParty),
      guestParty: stripPartyMethods(gParty)
    });
  });

  [0, 1].forEach(i => {
    if (hParty[i].hp > 0 && hMods[i].burn > 0) {
      hParty[i].hp = Math.max(0, hParty[i].hp - hMods[i].burn);
      steps.push({ log: `🔥 ${hParty[i].name} chịu ${hMods[i].burn} sát thương thiêu đốt!`, isBurn: true, hostParty: stripPartyMethods(hParty), guestParty: stripPartyMethods(gParty) });
    }
    if (gParty[i].hp > 0 && gMods[i].burn > 0) {
      gParty[i].hp = Math.max(0, gParty[i].hp - gMods[i].burn);
      steps.push({ log: `🔥 ${gParty[i].name} chịu ${gMods[i].burn} sát thương thiêu đốt!`, isBurn: true, hostParty: stripPartyMethods(hParty), guestParty: stripPartyMethods(gParty) });
    }
  });

  const hostAlive = hParty.some(m => m.hp > 0);
  const guestAlive = gParty.some(m => m.hp > 0);
  let winner = null;
  if (!hostAlive && !guestAlive) winner = 'draw';
  else if (!guestAlive) winner = 'host';
  else if (!hostAlive) winner = 'guest';

  const finalHost = stripPartyMethods(hParty);
  const finalGuest = stripPartyMethods(gParty);

  pvpState.roomRef.update({
    turn: turnNum + 1,
    battleState: {
      hostParty: finalHost,
      guestParty: finalGuest,
      hostMods: hMods,
      guestMods: gMods
    },
    turnResult: {
      turn: turnNum,
      steps,
      hostParty: finalHost,
      guestParty: finalGuest,
      winner
    }
  });
}

function playPvpTurnResult(result) {
  isTurnBusy = true;
  if (pvpState.turnTimer) {
    clearInterval(pvpState.turnTimer);
    pvpState.turnTimer = null;
  }

  const isHost = pvpState.role === 'host';
  const steps = result.steps || [];
  let idx = 0;

  function nextStep() {
    if (idx >= steps.length) {
      player.party = hydratePvpParty(isHost ? result.hostParty : result.guestParty);
      currentBattle.enemyParty = hydratePvpParty(isHost ? result.guestParty : result.hostParty);
      updatePvpBattleUI();
      window.ShintoAudio?.checkLowHpWarning(player.party);

      if (result.winner) {
        if (result.winner === 'draw') finishPvpMatch('🤝 Trận đấu kết thúc với tỷ số HÒA!');
        else if (result.winner === pvpState.role) finishPvpMatch('🏆 CHIẾN THẮNG! Bạn đã đánh bại đối thủ trong Đấu Trường 2v2!');
        else finishPvpMatch('💫 THẤT BẠI! Toàn bộ đội hình của bạn đã gục ngã!');
      } else {
        beginPvpTurnInput(result.turn + 1);
      }
      return;
    }

    const step = steps[idx++];
    player.party = hydratePvpParty(isHost ? step.hostParty : step.guestParty);
    currentBattle.enemyParty = hydratePvpParty(isHost ? step.guestParty : step.hostParty);
    document.getElementById('battle-log').textContent = step.log;
    updatePvpBattleUI();
    window.ShintoAudio?.checkLowHpWarning(player.party);

    if (step.move) {
      window.ShintoAudio?.playMoveSfx(step.move, { isCrit: Boolean(step.isCrit) });
    } else if (step.isBurn) {
      window.ShintoAudio?.playSfx('hit_normal', { volume: 0.55 });
    }

    setTimeout(nextStep, 1200);
  }

  nextStep();
}

async function pvpSurrender() {
  if (!pvpState.roomRef) return;
  if (!confirm('Bạn có chắc muốn đầu hàng trận PvP này không?')) return;
  await pvpState.roomRef.update({ surrenderedBy: pvpState.role });
}

function finishPvpMatch(bannerText) {
  isTurnBusy = true;
  clearStoryDialogueForPvp();
  window.ShintoAudio?.playSfx('victory');
  window.ShintoAudio?.playBgm('exploration');
  document.getElementById('battle-log').textContent = bannerText;
  setTimeout(() => {
    cleanupPvpRoom();
    resetPvpBattleDOM();
    currentBattle = null;
    if (typeof endBattle === 'function') endBattle();
    clearStoryDialogueForPvp();
    const rawSave = typeof SAVE_STORAGE_KEY !== 'undefined' ? localStorage.getItem(SAVE_STORAGE_KEY) : null;
    if (!rawSave) {
      if (typeof player !== 'undefined') player.party = [];
      document.getElementById('title-screen')?.classList.remove('hidden');
      if (typeof gameState !== 'undefined') gameState = 'TITLE';
    } else {
      if (typeof loadGame === 'function') loadGame();
      clearStoryDialogueForPvp();
      if (typeof gameState !== 'undefined') gameState = 'EXPLORE';
    }
  }, 2400);
}

// ==========================================
// TỰ ĐỘNG NỐI CẦU VỚI GAME.JS (PVP & PIXEL SPRITES)
// ==========================================
(function installGameJsHooks() {
  if (typeof window.showMovesMenu === 'function') {
    const origShowMoves = window.showMovesMenu;
    window.showMovesMenu = function (...args) {
      if (typeof currentBattle !== 'undefined' && currentBattle?.type === 'PVP') {
        return pvpShowMovesMenu();
      }
      return origShowMoves.apply(this, args);
    };
  }

  if (typeof window.playerRun === 'function') {
    const origPlayerRun = window.playerRun;
    window.playerRun = function (...args) {
      if (typeof currentBattle !== 'undefined' && currentBattle?.type === 'PVP') {
        return pvpSurrender();
      }
      return origPlayerRun.apply(this, args);
    };
  }

  if (typeof window.endBattle === 'function') {
    const origEndBattle = window.endBattle;
    window.endBattle = function (...args) {
      resetPvpBattleDOM();
      return origEndBattle.apply(this, args);
    };
  }

  if (typeof window.updateBattleUI === 'function') {
    const origUpdateBattleUI = window.updateBattleUI;
    window.updateBattleUI = function (...args) {
      const res = origUpdateBattleUI.apply(this, args);
      if (typeof currentBattle === 'undefined' || !currentBattle || currentBattle.type === 'PVP') {
        return res;
      }

      // Ép đối thủ trong trận (Thần / Yokai) hiển thị sprite Pixel Art
      const enemy = currentBattle.enemy;
      const enemySpriteEl = document.getElementById('enemy-sprite');
      if (enemy && enemySpriteEl) {
        window.applySpriteWithFallback(enemySpriteEl, enemy.battleSprite, enemy.image, enemy);
      }

      // Ép đồng đội Yokai phe ta hiển thị sprite Pixel Art
      const activeIndices = currentBattle.activeSlotIndices || [0, 1];
      activeIndices.forEach((partyIdx, slot) => {
        const ally = typeof player !== 'undefined' ? player.party?.[partyIdx] : null;
        const allyImg = document.getElementById(`battle-ally-img-${slot}`);
        if (ally && !ally.isAme && allyImg) {
          window.applySpriteWithFallback(allyImg, ally.battleSprite, ally.image, ally);
        }
      });

      return res;
    };
  }
})();