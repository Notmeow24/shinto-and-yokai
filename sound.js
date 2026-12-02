// sound.js - Hệ thống quản lý BGM & SFX cho Shinto Quest
(function () {
  const BGM_PATHS = {
    exploration: 'assets/musics/bgms/bgm all.mp3',
    god_battle: 'assets/musics/bgms/god batlle sound.mp3'
  };

  const SFX_PATHS = {
    step_1: 'assets/musics/sfx/step_1.wav.wav',
    step_2: 'assets/musics/sfx/step_2.wav.wav',
    torii_warp: 'assets/musics/sfx/torii_warp.wav.wav',
    shrine_bell: 'assets/musics/sfx/shrine_bell.wav.wav',
    shrine_door: 'assets/musics/sfx/shrine_door.wav.wav',
    saisen_coin: 'assets/musics/sfx/saisen_coin.wav.wav',
    ema_wood: 'assets/musics/sfx/ema_wood.wav.wav',
    ui_click: 'assets/musics/sfx/ui_click.ogg.ogg',
    ui_select: 'assets/musics/sfx/ui_select.ogg.ogg',
    ui_open: 'assets/musics/sfx/ui_open.ogg.ogg',
    ui_close: 'assets/musics/sfx/ui_close.ogg.ogg',
    ui_back: 'assets/musics/sfx/ui_back.ogg.ogg',
    ui_error: 'assets/musics/sfx/ui_error.ogg.ogg',
    dex_scroll: 'assets/musics/sfx/dex_scroll.ogg.ogg',
    seal_equip: 'assets/musics/sfx/seal_equip.wav.wav',
    seal_toggle: 'assets/musics/sfx/seal_toggle.ogg.ogg',
    resonance_chime: 'assets/musics/sfx/resonance_chime.ogg.ogg',
    battle_start: 'assets/musics/sfx/battle_start.wav.wav',
    atk_swing: 'assets/musics/sfx/atk_swing.wav.wav',
    skill_cast: 'assets/musics/sfx/skill_cast.wav.wav',
    skill_fire_thunder: 'assets/musics/sfx/skill_fire_thunder.wav.wav',
    skill_water_wind: 'assets/musics/sfx/skill_water_wind.wav.wav',
    skill_spirit: 'assets/musics/sfx/skill_spirit.wav.wav',
    hit_normal: 'assets/musics/sfx/hit_normal.wav.wav',
    hit_crit: 'assets/musics/sfx/hit_crit.wav.wav',
    buff_heal: 'assets/musics/sfx/buff_heal.wav.wav',
    debuff_status: 'assets/musics/sfx/debuff_status.wav.wav',
    low_hp: 'assets/musics/sfx/low_hp.wav.wav',
    capture_ok: 'assets/musics/sfx/capture_ok.ogg.ogg',
    level_up: 'assets/musics/sfx/level_up.wav.wav',
    victory: 'assets/musics/sfx/victory.wav.wav'
  };

  const YOKAI_CRY_PATHS = {
    rokurokubi: 'assets/musics/sfx/Rokurokubi.mp3',
    zashiki_warashi: 'assets/musics/sfx/Zashiki-warashi.wav',
    kappa: 'assets/musics/sfx/kappa.wav',
    kitsune: 'assets/musics/sfx/kitsune.mp3',
    kuchisake_onna: 'assets/musics/sfx/kuchisake onna.mp3',
    oni: 'assets/musics/sfx/oni.wav',
    tanuki: 'assets/musics/sfx/tanuki.mp3',
    yuki_onna: 'assets/musics/sfx/yuki onna.mp3'
  };

  const MUTE_KEY = 'shintoAudioMuted';
  const sfxCache = {};
  const bgmCache = {};
  let currentBgmKey = null;
  let pendingBgmKey = 'exploration';
  let isUnlocked = false;
  let isMuted = localStorage.getItem(MUTE_KEY) === 'true';
  let bgmVolume = 0.18;
  let sfxVolume = 0.36;
  let stepToggle = 0;
  let lastExplicitSfxAt = 0;
  const lowHpWarnedIds = new Set();

  function createAudio(rawPath, loop = false, vol = 1) {
    const audio = new Audio(encodeURI(rawPath));
    audio.preload = 'auto';
    audio.loop = loop;
    audio.volume = isMuted ? 0 : vol;
    return audio;
  }

  Object.entries(BGM_PATHS).forEach(([key, path]) => {
    bgmCache[key] = createAudio(path, true, key === 'god_battle' ? 0.44 : bgmVolume);
  });
  Object.entries(SFX_PATHS).forEach(([key, path]) => {
    sfxCache[key] = createAudio(path, false, sfxVolume);
  });
  Object.entries(YOKAI_CRY_PATHS).forEach(([id, path]) => {
    sfxCache['cry_' + id] = createAudio(path, false, 0.8);
  });

  function updateToggleButtonsUI() {
    document.querySelectorAll('[data-audio-toggle]').forEach(btn => {
      btn.textContent = isMuted ? '🔇 Tắt' : '🔊 Âm';
      btn.classList.toggle('bg-stone-700', isMuted);
      btn.classList.toggle('text-stone-300', isMuted);
      btn.classList.toggle('bg-sky-500', !isMuted);
      btn.classList.toggle('text-stone-900', !isMuted);
    });
  }

  function unlockAudio() {
    if (isUnlocked) return;
    isUnlocked = true;
    if (!isMuted && pendingBgmKey) playBgm(pendingBgmKey);
  }

  function playBgm(key) {
    if (!BGM_PATHS[key]) return;
    pendingBgmKey = key;
    if (currentBgmKey === key && bgmCache[key]) {
      if (!isMuted && isUnlocked && bgmCache[key].paused) bgmCache[key].play().catch(() => {});
      return;
    }
    Object.entries(bgmCache).forEach(([k, audio]) => {
      if (k !== key && !audio.paused) {
        audio.pause();
        audio.currentTime = 0;
      }
    });
    currentBgmKey = key;
    const target = bgmCache[key];
    target.volume = isMuted ? 0 : (key === 'god_battle' ? 0.44 : bgmVolume);
    if (!isMuted && isUnlocked) target.play().catch(() => {});
  }

  function playSfx(key, opts = {}) {
    if (!opts.isGenericClick) lastExplicitSfxAt = performance.now();
    if (isMuted || !sfxCache[key]) return;
    try {
      const node = sfxCache[key].cloneNode();
      node.volume = Math.max(0, Math.min(1, opts.volume ?? sfxVolume));
      node.play().catch(() => {});
    } catch (_) {
      sfxCache[key].currentTime = 0;
      sfxCache[key].play().catch(() => {});
    }
  }

  function playStep() {
    stepToggle = 1 - stepToggle;
    playSfx(stepToggle === 0 ? 'step_1' : 'step_2', { volume: sfxVolume * 0.55 });
  }

  function playYokaiCry(entityId) {
    if (!entityId) return;
    const key = 'cry_' + String(entityId).toLowerCase();
    if (sfxCache[key]) playSfx(key, { volume: 0.8 });
  }

  function playMoveSfx(move, opts = {}) {
    if (!move) return;
    const name = String(move.name || '');
    const type = String(move.type || '');
    const eff = String(move.effect || 'damage');
    const power = Number(move.power || 0);

    if (name.startsWith('✨') || opts.isResonance) {
      playSfx('resonance_chime', { volume: 0.85 });
      setTimeout(() => playSfx('skill_cast', { volume: 0.65 }), 120);
      if (power > 0) setTimeout(() => playSfx('hit_crit', { volume: 0.8 }), 320);
      return;
    }

    if (['heal', 'heal_pct', 'heal_buff', 'cleanse_party', 'buff_self', 'evade_turn', 'reflect'].includes(eff)) {
      if (['reflect', 'buff_self', 'cleanse_party'].includes(eff)) playSfx('skill_cast', { volume: 0.65 });
      playSfx('buff_heal', { volume: 0.78 });
      return;
    }

    if (power === 0) {
      playSfx('debuff_status', { volume: 0.75 });
      return;
    }

    if (type.includes('Hỏa') || type.includes('Lôi')) {
      playSfx('skill_fire_thunder', { volume: 0.78 });
    } else if (type.includes('Thủy') || type.includes('Phong') || type.includes('Băng')) {
      playSfx('skill_water_wind', { volume: 0.78 });
    } else if (type.includes('Vật Lý')) {
      playSfx('atk_swing', { volume: 0.78 });
    } else {
      playSfx('skill_spirit', { volume: 0.75 });
    }

    if (power >= 65 || move.aoe) playSfx('skill_cast', { volume: 0.45 });

    const isStrongHit = Boolean(move.critBonus || move.pierceDef || power >= 65 || opts.isCrit);
    setTimeout(() => playSfx(isStrongHit ? 'hit_crit' : 'hit_normal', { volume: 0.72 }), 240);

    if (eff.startsWith('heal') || eff.startsWith('drain') || eff.includes('buff')) {
      setTimeout(() => playSfx('buff_heal', { volume: 0.58 }), 420);
    } else if (eff.startsWith('debuff') || move.burn || move.stunChance) {
      setTimeout(() => playSfx('debuff_status', { volume: 0.58 }), 420);
    }
  }

  function resetLowHpWarnings() {
    lowHpWarnedIds.clear();
  }

  function checkLowHpWarning(partyMembers) {
    if (!Array.isArray(partyMembers)) return;
    let warn = false;
    partyMembers.forEach(m => {
      if (!m) return;
      const uid = m.id || m.name;
      if (m.hp > 0 && m.hp / m.maxHp <= 0.25) {
        if (!lowHpWarnedIds.has(uid)) {
          lowHpWarnedIds.add(uid);
          warn = true;
        }
      } else if (m.hp / m.maxHp > 0.3) {
        lowHpWarnedIds.delete(uid);
      }
    });
    if (warn) playSfx('low_hp', { volume: 0.75 });
  }

  function setMuted(muted) {
    isMuted = Boolean(muted);
    localStorage.setItem(MUTE_KEY, String(isMuted));
    Object.entries(bgmCache).forEach(([k, a]) => {
      a.volume = isMuted ? 0 : (k === 'god_battle' ? 0.44 : bgmVolume);
    });
    if (isMuted) Object.values(bgmCache).forEach(a => a.pause());
    else if (isUnlocked && (currentBgmKey || pendingBgmKey)) playBgm(currentBgmKey || pendingBgmKey);
    updateToggleButtonsUI();
  }

  function toggleMute() {
    unlockAudio();
    setMuted(!isMuted);
    if (!isMuted) playSfx('ui_select');
  }

  ['pointerdown', 'keydown'].forEach(evt => window.addEventListener(evt, unlockAudio, { once: true, passive: true }));

  document.addEventListener('click', (e) => {
    unlockAudio();
    const btn = e.target.closest('button, a.pixel-btn, [role="button"]');
    if (!btn || btn.hasAttribute('data-audio-toggle')) return;
    if (performance.now() - lastExplicitSfxAt < 80) return;
    playSfx('ui_click', { isGenericClick: true, volume: sfxVolume * 0.55 });
  }, true);

  document.addEventListener('visibilitychange', () => {
    const active = currentBgmKey ? bgmCache[currentBgmKey] : null;
    if (!active) return;
    if (document.hidden) active.pause();
    else if (!isMuted && isUnlocked) active.play().catch(() => {});
  });

  document.addEventListener('DOMContentLoaded', () => {
    updateToggleButtonsUI();
    playBgm('exploration');
  });

  window.ShintoAudio = {
    playBgm, playSfx, playStep, playYokaiCry, playMoveSfx,
    checkLowHpWarning, resetLowHpWarnings, toggleMute, setMuted,
    isMuted: () => isMuted
  };
})();
