// ==========================================
// CHỨC NĂNG 1: TRANG SHINTO-DEX (dex.html)
// ==========================================
const cardsGrid = document.getElementById('cards-grid');
const filterBtns = document.querySelectorAll('.filter-btn');
const modal = document.getElementById('entity-modal');
const closeModalBtn = document.getElementById('close-modal');

if (cardsGrid) {
  function renderCards(filter = 'all') {
    cardsGrid.innerHTML = '';
    const filteredData = filter === 'all' 
      ? shintoEntities 
      : shintoEntities.filter(item => item.category === filter);

    filteredData.forEach((item, index) => {
      const card = document.createElement('div');
      card.className = 'bg-white pixel-box overflow-hidden hover:-translate-y-1.5 transition-transform cursor-pointer flex flex-col';
      card.innerHTML = `
        <div class="bg-[#18181B] text-white px-3 py-1 flex justify-between items-center text-sm border-b-4 border-stone-900">
          <span class="text-amber-300 font-bold">NO.0${index + 1}</span>
          <span>${item.categoryLabel}</span>
        </div>
        <div class="relative h-48 overflow-hidden bg-stone-200 border-b-4 border-stone-900">
          <img src="${item.image}" alt="${item.name}" class="w-full h-full object-cover">
        </div>
        <div class="p-4 flex-1 flex flex-col justify-between space-y-3">
          <div>
            <p class="font-jp text-base text-red-600 font-bold">${item.kanji}</p>
            <h3 class="font-jp font-bold text-2xl text-stone-900">${item.name}</h3>
            <p class="text-lg text-stone-700 mt-1 line-clamp-3 leading-snug">${item.shortDesc}</p>
          </div>
          <div class="pt-2 border-t-2 border-dashed border-stone-300">
            <span class="text-base font-bold text-red-600 uppercase">▶ Xem hồ sơ</span>
          </div>
        </div>
      `;
      card.addEventListener('click', () => openModal(item));
      cardsGrid.appendChild(card);
    });
  }

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => {
        b.classList.remove('bg-red-600', 'text-white');
        b.classList.add('bg-white', 'text-stone-900');
      });
      btn.classList.remove('bg-white', 'text-stone-900');
      btn.classList.add('bg-red-600', 'text-white');
      renderCards(btn.dataset.filter);
    });
  });

  function openModal(item) {
    document.getElementById('modal-img').src = item.image;
    document.getElementById('modal-badge').textContent = item.categoryLabel;
    document.getElementById('modal-kanji').textContent = item.kanji;
    document.getElementById('modal-name').textContent = item.name;
    document.getElementById('modal-details').textContent = item.details;
    document.getElementById('modal-pop').textContent = item.popCulture;
    modal.classList.remove('hidden');
  }

  closeModalBtn.addEventListener('click', () => modal.classList.add('hidden'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.add('hidden');
  });

  // Khởi chạy render lần đầu
  renderCards();
}

// ==========================================
// CHỨC NĂNG 2: TRANG RÚT QUẺ (omikuji.html)
// ==========================================
const drawBtn = document.getElementById('draw-btn');
const omikujiBox = document.getElementById('omikuji-box');
const resultBox = document.getElementById('omikuji-result');

if (drawBtn) {
  drawBtn.addEventListener('click', () => {
    drawBtn.disabled = true;
    drawBtn.textContent = 'ĐANG LẮC XĂM...';
    resultBox.classList.add('hidden');
    omikujiBox.classList.add('animate-shake');

    setTimeout(() => {
      omikujiBox.classList.remove('animate-shake');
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