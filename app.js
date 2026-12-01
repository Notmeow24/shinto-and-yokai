// ==========================================
// CHỨC NĂNG 1: TRANG SHINTO-DEX (POKÉDEX MODE)
// ==========================================
const dexListEl = document.getElementById('dex-list');
const filterBtns = document.querySelectorAll('.filter-btn');
const prevBtn = document.getElementById('prev-btn');
const nextBtn = document.getElementById('next-btn');

if (dexListEl) {
  let currentFilter = 'all';
  let filteredEntities = [...validShintoEntities];
  let selectedIndex = 0;

  const caughtList = JSON.parse(localStorage.getItem('shintoCaught')) || [];

  function applyFilter(filter) {
    currentFilter = filter;
    filteredEntities = filter === 'all'
      ? [...validShintoEntities]
      : validShintoEntities.filter(item => item.category === filter);
    selectedIndex = 0;
    renderDexList();
    if (filteredEntities.length > 0) {
      selectEntity(0);
    }
  }

  function renderDexList() {
    dexListEl.innerHTML = '';
    document.getElementById('dex-count').textContent = `${filteredEntities.length} MỤC`;

    filteredEntities.forEach((item, index) => {
      const isSelected = index === selectedIndex;
      const isCaught = caughtList.includes(item.id);
      const numStr = String(index + 1).padStart(3, '0');

      const row = document.createElement('button');
      row.className = `w-full text-left px-3 py-2.5 border-2 transition flex items-center justify-between gap-2 ${
        isSelected
          ? 'bg-amber-300 text-stone-900 border-white font-bold'
          : 'bg-stone-800 text-stone-200 border-stone-700 hover:bg-stone-700'
      }`;

      row.innerHTML = `
        <div class="flex items-center gap-2.5 truncate">
          <span class="text-sm ${isSelected ? 'text-red-700' : 'text-amber-300'}">#${numStr}</span>
          <span class="font-jp text-lg truncate">${item.name}</span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          ${isCaught ? '<span title="Đã thu phục" class="text-xs bg-emerald-500 text-stone-900 px-1.5 font-bold">★</span>' : ''}
          <span class="text-xs px-1.5 py-0.5 ${isSelected ? 'bg-stone-900 text-white' : 'bg-stone-900 text-stone-400'}">
            ${item.category === 'kami' ? 'KAMI' : 'YOKAI'}
          </span>
        </div>
      `;

      row.addEventListener('click', () => selectEntity(index));
      dexListEl.appendChild(row);
    });
  }

  function selectEntity(index) {
    const item = filteredEntities[index];
    if (!item) return;

    window.ShintoAudio?.playSfx('dex_scroll', { volume: 0.55 });
    window.ShintoAudio?.playYokaiCry(item.id);

    selectedIndex = index;
    renderDexList();

    const numStr = String(index + 1).padStart(3, '0');
    document.getElementById('dex-number').textContent = `#${numStr}`;

    // Luôn dùng Art thường (item.image) cho giao diện Dex
    const dexImg = document.getElementById('dex-img');
    dexImg.classList.remove('img-pixel');
    dexImg.classList.add('img-illustration');
    dexImg.src = item.image;

    document.getElementById('dex-category').textContent =
      item.categoryLabel || (item.category === 'kami' ? 'Thần Linh (Kami)' : 'Yêu Quái (Yokai)');
    document.getElementById('dex-kanji').textContent = item.kanji;
    document.getElementById('dex-name').textContent = item.name;
    document.getElementById('dex-element').textContent = item.element || 'Thần Bí';
    document.getElementById('dex-details').textContent = item.details;
    document.getElementById('dex-pop').textContent = item.popCulture || item.summary || '';

    const caughtBadge = document.getElementById('dex-caught-badge');
    if (caughtList.includes(item.id)) {
      caughtBadge.classList.remove('hidden');
    } else {
      caughtBadge.classList.add('hidden');
    }

    const movesContainer = document.getElementById('dex-moves');
    const moveDetailBox = document.getElementById('move-detail-box');
    movesContainer.innerHTML = '';

    const moves = item.moves || [
      { name: 'Chiêu 1', type: 'Hệ ???', desc: 'Chưa có mô tả.' },
      { name: 'Chiêu 2', type: 'Hệ ???', desc: 'Chưa có mô tả.' },
      { name: 'Chiêu 3', type: 'Hệ ???', desc: 'Chưa có mô tả.' },
      { name: 'Chiêu 4', type: 'Hệ ???', desc: 'Chưa có mô tả.' }
    ];

    moves.forEach((move, mIndex) => {
      const btn = document.createElement('button');
      btn.className = 'pixel-btn bg-stone-100 hover:bg-amber-200 text-left p-2.5 flex flex-col justify-between';
      btn.innerHTML = `
        <span class="font-bold text-lg text-stone-900">▸ ${move.name}</span>
        <span class="text-xs text-red-700 font-bold uppercase mt-1">[${move.type}]</span>
      `;
      btn.addEventListener('click', () => {
        window.ShintoAudio?.playSfx('ui_select', { volume: 0.5 });
        moveDetailBox.innerHTML = `<strong class="text-white">${move.name} (${move.type}):</strong> ${move.desc}`;
      });
      movesContainer.appendChild(btn);

      if (mIndex === 0) {
        moveDetailBox.innerHTML = `<strong class="text-white">${move.name} (${move.type}):</strong> ${move.desc}`;
      }
    });
  }

  prevBtn.addEventListener('click', () => {
    if (filteredEntities.length === 0) return;
    window.ShintoAudio?.playSfx('ui_select');
    const newIndex = (selectedIndex - 1 + filteredEntities.length) % filteredEntities.length;
    selectEntity(newIndex);
  });

  nextBtn.addEventListener('click', () => {
    if (filteredEntities.length === 0) return;
    window.ShintoAudio?.playSfx('ui_select');
    const newIndex = (selectedIndex + 1) % filteredEntities.length;
    selectEntity(newIndex);
  });

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      window.ShintoAudio?.playSfx('ui_select');
      filterBtns.forEach(b => {
        b.classList.remove('bg-amber-300');
        b.classList.add('bg-white');
      });
      btn.classList.remove('bg-white');
      btn.classList.add('bg-amber-300');
      applyFilter(btn.dataset.filter);
    });
  });

  applyFilter('all');
}

// ==========================================
// CHỨC NĂNG 2: TRANG RÚT QUẺ (omikuji.html)
// ==========================================
const drawBtn = document.getElementById('draw-btn');
const omikujiBox = document.getElementById('omikuji-box');
const resultBox = document.getElementById('omikuji-result');

if (drawBtn) {
  drawBtn.addEventListener('click', () => {
    window.ShintoAudio?.playSfx('ui_select');
    drawBtn.disabled = true;
    drawBtn.textContent = 'ĐANG LẮC XĂM...';
    resultBox.classList.add('hidden');
    omikujiBox.classList.add('animate-shake');

    setTimeout(() => {
      omikujiBox.classList.remove('animate-shake');
      window.ShintoAudio?.playSfx('resonance_chime', { volume: 0.7 });
      const randomFortune = omikujiList[Math.floor(Math.random() * omikujiList.length)];

      const levelEl = document.getElementById('result-level');
      levelEl.textContent = randomFortune.level;

      document.getElementById('result-message').textContent = randomFortune.message;
      document.getElementById('result-advice').textContent = "💡 Gợi ý: " + randomFortune.advice;

      resultBox.classList.remove('hidden');
      drawBtn.disabled = false;
      drawBtn.textContent = '▶ RÚT LẠI QUẺ KHÁC';
    }, 800);
  });
}