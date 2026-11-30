// ==========================================
// HỆ THỐNG PVP ONLINE 2V2 QUA FIREBASE REALTIME DATABASE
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

function clearStoryDialogueForPvp() {
  if (typeof dialogueQueue !== 'undefined' && Array.isArray(dialogueQueue)) {
    dialogueQueue.length = 0;
    dialogueQueue.onComplete = null;
  }
  document.getElementById('dialogue-box')?.classList.add('hidden');
}

function resolvePvpArtwork(entity) {
  if (typeof getEntityArtworkSrc === 'function') return getEntityArtworkSrc(entity);
  return entity?.image || entity?.battleSprite || '';
}

function resolvePvpSprite(entity) {
  if (typeof getEntitySpriteSrc === 'function') return getEntitySpriteSrc(entity);
  return entity?.battleSprite || entity?.image || '';
}

function applyPvpSprite(imgEl, entity) {
  if (!imgEl) return;
  if (typeof applySpriteImage === 'function') {
    applySpriteImage(imgEl, entity);
    return;
  }
  imgEl.src = resolvePvpSprite(entity);
  if (entity?.battleSprite) {
    imgEl.classList.add('img-pixel');
    imgEl.classList.remove('img-illustration');
  } else {
    imgEl.classList.remove('img-pixel');
    imgEl.classList.add('img-illustration');
  }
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
      image: 'https://images.unsplash.com/photo-1516934024742-b461fba47600?auto=format&fit=crop&w=600&q=80',
      battleSprite: 'assets/pixel/kitsune.png',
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
  ame.maxHp = Math.round((220 + 7 * 22) * 1.5); // 561 HP
  ame.hp = ame.maxHp;
  ame.baseAtk = 28 + 7 * 5; // 63
  ame.baseDef = 18 + 7 * 4; // 46
  ame.spd = 24 + 7 * 2;     // 38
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
  const modal = document.getElementById('pvp-lobby-modal');
  if (!modal) return;

  document.getElementById('pvp-step-connect').classList.remove('hidden');
  document.getElementById('pvp-step-setup').classList.add('hidden');
  document.getElementById('pvp-connect-status').textContent = '';

  const db = initPvpFirebase();
  if (!db) {
    document.getElementById('pvp-connect-status').textContent =
      '⚠️ Chưa cấu hình Firebase! Hãy dán firebaseConfig của bạn vào đầu file pvp.js.';
  }

  modal.classList.remove('hidden');
}

function closePvpLobby() {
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
    enterPvpSetupStep();
  } catch (err) {
    statusEl.textContent = `❌ Lỗi kết nối Firebase: ${err.message}`;
  }
}

async function joinPvpRoom() {
  const db = initPvpFirebase();
  if (!db) return;

  const code = document.getElementById('pvp-join-code').value.trim().toUpperCase();
  const statusEl = document.getElementById('pvp-connect-status');
  if (!code || code.length < 4) {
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
      statusEl.textContent = '❌ Không tìm thấy mã phòng này hoặc phòng đã đóng!';
      return;
    }
    if (room.guest && room.guest.connected) {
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
    enterPvpSetupStep();
  } catch (err) {
    statusEl.textContent = `❌ Lỗi vào phòng: ${err.message}`;
  }
}

function copyPvpRoomCode() {
  if (!pvpState.roomCode) return;
  navigator.clipboard?.writeText(pvpState.roomCode);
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
  // 1. Danh sách 5 Thần Ấn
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

  // 2. Danh sách Yokai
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
        <img src="${artSrc}" alt="" class="img-illustration w-8 h-8 object-cover border border-white shrink-0">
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
  } else {
    if (pvpState.selectedSeals.length >= 2) pvpState.selectedSeals.shift();
    pvpState.selectedSeals.push(sealId);
  }
  renderPvpTeamBuilder();
}

function selectPvpYokai(yokaiId) {
  if (pvpState.isReady) return;
  pvpState.selectedYokaiId = yokaiId;
  renderPvpTeamBuilder();
}

async function togglePvpReady() {
  if (!pvpState.roomRef) return;
  if (pvpState.selectedSeals.length < 2) {
    alert('Hãy chọn đủ 2 Thần Ấn cho Ame trước khi sẵn sàng!');
    return;
  }

  pvpState.isReady = !pvpState.isReady;
  const btn = document.getElementById('pvp-ready-btn');
  btn.textContent = pvpState.isReady
    ? '⏳ ĐÃ SẴN SÀNG (Bấm để hủy)'
    : '✅ XÁC NHẬN ĐỘI HÌNH & SẴN SÀNG';
  btn.className = pvpState.isReady
    ? 'w-full py-3 bg-amber-400 text-stone-900 font-bold uppercase border-2 border-white text-base md:text-lg'
    : 'w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-stone-900 font-bold uppercase border-2 border-white text-base md:text-lg';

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
        endBattle();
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
  return rawParty.map(m => m.isAme ? attachAmeMethods({ ...m }) : { ...m });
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
  const e1
