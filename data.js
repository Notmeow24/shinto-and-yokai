const shintoEntities = [
  // ==========================================
  // NHÓM KAMI (NGŨ THẦN & MỘC LINH)
  // ==========================================
  {
    id: 'inari',
    name: 'Inari Okami',
    kanji: '稲荷大神',
    category: 'kami',
    element: 'Thảo / Quang',
    image: 'https://images.unsplash.com/photo-1478436127897-769e1b3f0f36?auto=format&fit=crop&w=600&q=80',
    summary: 'Vị thần lúa gạo, sự trù phú và loài cáo trắng Kitsune.',
    details: 'Inari Okami cai quản mùa màng bội thu và sự thịnh vượng. Ngài mang tính cách hiền hòa, bao dung, lấy sinh lực dồi dào để hóa giải mọi đòn tấn công.',
    stats: { hp: 1050, atk: 20, def: 22, spd: 20 },
    moves: [
      { name: 'Phước Lành Mùa Màng', type: 'Quang', power: 36, effect: 'drain', value: 90, desc: 'Gây sát thương ánh sáng và hồi phục 90 HP.' },
      { name: 'Hồ Hỏa Vũ', type: 'Hỏa', power: 42, effect: 'damage', desc: 'Triệu hồi ngọn lửa hồ ly ấm áp thiêu đốt mục tiêu.' },
      { name: 'Bông Lúa Trù Phú', type: 'Thảo', power: 0, effect: 'heal', value: 180, desc: 'Hồi phục ngay 180 HP cho bản thân.' },
      { name: 'Lời Chúc Được Mùa', type: 'Thảo', power: 0, effect: 'buff_cleanse', defBoost: 6, desc: 'Tăng +6 DEF và xóa bỏ hiệu ứng bất lợi.' }
    ]
  },
  {
    id: 'uzume',
    name: 'Ame-no-Uzume',
    kanji: '天宇受売命',
    category: 'kami',
    element: 'Lễ Hội / Âm',
    image: 'https://images.unsplash.com/photo-1528360983277-13d401cdc186?auto=format&fit=crop&w=600&q=80',
    summary: 'Nữ thần bình minh, lễ hội và nghệ thuật múa Kagura.',
    details: 'Náo nhiệt và lạc quan, Ame-no-Uzume từng nhảy múa trước hang đá để dụ Amaterasu bước ra, mang ánh sáng trở lại thế gian.',
    stats: { hp: 1200, atk: 26, def: 18, spd: 34 },
    moves: [
      { name: 'Khúc Ca Mê Hoặc', type: 'Tâm Linh', power: 40, effect: 'debuff_def', value: 4, desc: 'Đánh vào tâm trí và giảm -4 DEF đối phương.' },
      { name: 'Tiếng Trống Khai Hội', type: 'Âm', power: 48, aoe: true, effect: 'damage', desc: 'Sóng âm lễ hội dồn dập đánh trúng toàn bộ đối thủ.' },
      { name: 'Vũ Điệu Kagura', type: 'Lễ Hội', power: 0, effect: 'buff_self', atkBoost: 8, defBoost: 5, spdBoost: 4, desc: 'Nhảy múa tăng +8 ATK, +5 DEF và +4 SPD.' },
      { name: 'Nụ Cười Xua Bóng Tối', type: 'Quang', power: 0, effect: 'heal_buff', value: 120, evaBoost: 15, desc: 'Hồi 120 HP và tăng +15% Né Tránh.' }
    ]
  },
  {
    id: 'tsukuyomi',
    name: 'Tsukuyomi-no-Mikoto',
    kanji: '月読命',
    category: 'kami',
    element: 'Nguyệt / Thủy',
    image: 'https://images.unsplash.com/photo-1516934024742-b461fba47600?auto=format&fit=crop&w=600&q=80',
    summary: 'Vị thần Mặt Trăng cai quản màn đêm và thủy triều.',
    details: 'Lạnh lùng, nghiêm khắc và ưa trật tự tuyệt đối. Ánh trăng của Tsukuyomi làm suy yếu ý chí và kìm hãm khả năng hồi phục của kẻ địch.',
    stats: { hp: 1400, atk: 30, def: 28, spd: 26 },
    moves: [
      { name: 'Nguyệt Thực Tĩnh Mịch', type: 'Nguyệt', power: 36, effect: 'debuff_atk', value: 6, desc: 'Gây sát thương và giảm -6 ATK đối phương.' },
      { name: 'Thủy Triều Đêm Đen', type: 'Thủy', power: 48, effect: 'debuff_spd', value: 5, desc: 'Sức ép trọng lực gây sát thương và giảm -5 SPD.' },
      { name: 'Lưỡi Hái Trăng Khuyết', type: 'Nguyệt', power: 54, pierceDef: 0.25, effect: 'damage', desc: 'Đòn chém trăng bạc xuyên qua 25% giáp đối thủ.' },
      { name: 'Gương Trăng Phản Chiếu', type: 'Nguyệt', power: 0, effect: 'reflect', desc: 'Tạo khiên trăng phản lại 30% sát thương trong 1 lượt.' }
    ]
  },
  {
    id: 'susanoo',
    name: 'Susanoo-no-Mikoto',
    kanji: '須佐之男命',
    category: 'kami',
    element: 'Lôi / Phong',
    image: 'https://images.unsplash.com/photo-1542931287-023b922fa89b?auto=format&fit=crop&w=600&q=80',
    summary: 'Vị thần Bão Tố và Biển Cả sở hữu thần kiếm Kusanagi.',
    details: 'Tính cách nóng nảy, bộc trực nhưng dũng mãnh vô song. Susanoo từng chém gục mãng xà tám đầu Yamata-no-Orochi.',
    stats: { hp: 1650, atk: 52, def: 16, spd: 30 },
    moves: [
      { name: 'Chém Ngang Không Trung', type: 'Vật Lý', power: 48, alwaysHit: true, effect: 'damage', desc: 'Đòn chém dứt khoát không thể bị né tránh.' },
      { name: 'Cuồng Phong Nộ Hải', type: 'Phong', power: 55, aoe: true, effect: 'damage', desc: 'Lốc xoáy biển cả quét qua toàn bộ phe địch.' },
      { name: 'Thiên Lôi Kusanagi', type: 'Lôi', power: 65, effect: 'damage', desc: 'Giáng kiếm sét có uy lực đơn mục tiêu cực đại.' },
      { name: 'Gầm Thét Bão Tố', type: 'Lôi', power: 0, effect: 'buff_self', atkBoost: 12, defBoost: -2, desc: 'Nổi giận tăng +12 ATK (tự giảm 2 DEF).' }
    ]
  },
  {
    id: 'amaterasu',
    name: 'Amaterasu Omikami',
    kanji: '天照大御神',
    category: 'kami',
    element: 'Quang / Hỏa',
    image: 'https://images.unsplash.com/photo-1528360983277-13d401cdc186?auto=format&fit=crop&w=600&q=80',
    summary: 'Nữ thần Mặt Trời tối cao trị vì Thiên Giới Takamagahara.',
    details: 'Uy nghiêm, rực rỡ và công thủ toàn diện. Ánh sáng của ngài xua tan mọi bóng tối và bảo hộ trật tự của cả Nhân Giới lẫn Linh Giới.',
    stats: { hp: 2200, atk: 58, def: 32, spd: 35 },
    moves: [
      { name: 'Thái Dương Thần Quang', type: 'Quang', power: 68, aoe: true, effect: 'damage', desc: 'Tia nắng thiêu đốt toàn bộ kẻ địch trên sân.' },
      { name: 'Bình Minh Vĩnh Cửu', type: 'Hỏa', power: 75, effect: 'damage', desc: 'Tuyệt kỹ mặt trời bùng nổ sát thương tối thượng.' },
      { name: 'Gương Thần Phản Chiếu', type: 'Quang', power: 0, effect: 'heal_buff', value: 220, defBoost: 6, desc: 'Hồi phục 220 HP và tăng +6 DEF.' },
      { name: 'Thiên Nhãn Soi Chiếu', type: 'Tâm Linh', power: 0, effect: 'clear_enemy_buffs', desc: 'Xóa bỏ toàn bộ chỉ số cường hóa của phe đối phương.' }
    ]
  },
  {
    id: 'kodama',
    name: 'Kodama',
    kanji: '木霊',
    category: 'kami',
    element: 'Thảo',
    image: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=600&q=80',
    summary: 'Tinh linh trú ngụ trong những cổ thụ ngàn năm tuổi.',
    details: 'Nhút nhát và yêu thiên nhiên, Kodama tạo ra những tiếng vang kỳ lạ trong rừng sâu để cảnh báo kẻ xâm phạm.',
    stats: { hp: 140, atk: 18, def: 16, spd: 16 },
    moves: [
      { name: 'Cành Cây Quất Nhẹ', type: 'Thảo', power: 34, effect: 'damage', desc: 'Đòn đánh cơ bản mang linh khí rừng sâu.' },
      { name: 'Tiếng Vọng Rừng Sâu', type: 'Âm', power: 26, effect: 'debuff_atk', value: 5, desc: 'Tạo tiếng vang hoang mang làm giảm -5 ATK địch.' },
      { name: 'Hạt Giống Nảy Mầm', type: 'Thảo', power: 0, effect: 'heal', value: 55, desc: 'Gieo mầm linh khí hồi phục 55 HP.' },
      { name: 'Lá Chắn Rêu Phong', type: 'Thảo', power: 0, effect: 'buff_self', defBoost: 7, desc: 'Phủ rêu dày tăng +7 DEF cho bản thân.' }
    ]
  },

  // ==========================================
  // NHÓM YOKAI (LINH THỂ THU PHỤC TRONG BỤI CỎ)
  // ==========================================
  {
    id: 'oni',
    name: 'Oni',
    kanji: '鬼',
    category: 'yokai',
    element: 'Vật Lý / Lôi',
    image: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&w=600&q=80',
    summary: 'Loài quỷ khổng lồ sừng nhọn sử dụng chùy sắt Kanabō.',
    details: 'Thường có ngoại hình hung tợn, dữ dằn với cặp sừng trên đầu, móng vuốt sắc nhọn, màu da không cố định (thường là màu đỏ), nửa dưới quấn da động vật và tay cầm một loại chùy tên Kim Bổng. Dù có những loài Oni làm hại con người, phổ biến nhất vẫn là các con quỷ cai quản và trừng phạt tội lỗi dưới địa ngục — từng con được chia thành các nhánh tượng trưng cho dục vọng của con người.',
    stats: { hp: 175, atk: 28, def: 16, spd: 14 },
    moves: [
      { name: 'Chùy Sắt Kanabō', type: 'Vật Lý', power: 45, effect: 'damage', desc: 'Vung chùy gai đập mạnh gây sát thương vật lý lớn.' },
      { name: 'Lôi Hỏa Quỷ Trảm', type: 'Lôi', power: 50, stunChance: 0.25, effect: 'damage', desc: 'Giáng đòn kèm tia chớp đen, 25% làm choáng 1 lượt.' },
      { name: 'Cuồng Nộ Thiết Bảng', type: 'Vật Lý', power: 65, effect: 'recoil_def', defDrop: 3, desc: 'Dồn toàn lực đập xuống đất (tự giảm 3 DEF).' },
      { name: 'Quỷ Khí Gầm Vang', type: 'Âm', power: 0, effect: 'buff_debuff', atkBoost: 8, enemyDefDrop: 4, desc: 'Hét vang tăng +8 ATK bản thân và giảm -4 DEF địch.' }
    ]
  },
  {
    id: 'kappa',
    name: 'Kappa',
    kanji: '河童',
    category: 'yokai',
    element: 'Thủy / Vật Lý',
    image: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=600&q=80',
    summary: 'Hà Đồng sống ở sông suối, mê đấu Sumo và giữ đĩa nước trên đầu.',
    details: 'Một loài thủy quái mang hình dáng đứa trẻ 5–6 tuổi với nước da màu xanh lá bất thường, tay chân có màng và móng vuốt, sau lưng mang mai rùa, toàn thân có mùi tanh tưởi như cá và trên đầu có chiếc đĩa luôn chứa nước (tương truyền nếu nước khô hoặc đĩa bị nứt thì Kappa sẽ chết). Chúng rất gian manh, thích quậy phá trêu chọc và hay tấn công bằng cách dìm người xuống nước — nạn nhân chủ yếu là trẻ em chơi ở kênh, suối, ao, hồ — dù vẫn có những truyền thuyết mô tả Kappa là loài lành tính.',
    stats: { hp: 170, atk: 20, def: 24, spd: 16 },
    moves: [
      { name: 'Vật Sumo Bờ Sông', type: 'Vật Lý', power: 40, scaleDef: 0.5, effect: 'damage', desc: 'Quật ngã mục tiêu, cộng thêm 50% chỉ số DEF vào sát thương.' },
      { name: 'Xoáy Nước Hút Chân', type: 'Thủy', power: 44, effect: 'damage', desc: 'Kéo đối thủ xuống dòng nước xoáy gây sát thương hệ Thủy.' },
      { name: 'Nghi Lễ Cúi Chào', type: 'Thủy', power: 0, effect: 'debuff_multi', spdDrop: 5, defDrop: 5, desc: 'Khiến đối thủ cúi chào đáp lễ, giảm -5 SPD và -5 DEF.' },
      { name: 'Nước Đỉnh Đầu Tràn Đầy', type: 'Thủy', power: 0, effect: 'heal_pct', pct: 0.35, desc: 'Giữ đầy đĩa nước trên đầu để hồi 35% HP tối đa.' }
    ]
  },
  {
    id: 'tengu',
    name: 'Tengu',
    kanji: '天狗',
    category: 'yokai',
    element: 'Phong / Vật Lý',
    image: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=600&q=80',
    summary: 'Thiên Cẩu núi cao bậc thầy kiếm đạo và điều khiển gió bão.',
    details: 'Thường mang hình dáng một người đàn ông trưởng thành mặt đỏ, mũi dài, lưng có cánh, mặc đồ tu sĩ và tay cầm quạt lông vũ; sống sâu trong các khu rừng núi hẻo lánh. Trước đây Tengu từng bị coi là sinh vật mang điềm dữ, chiến tranh, dụ dỗ người theo đạo Phật, chuyên bắt cóc ăn thịt hoặc tra tấn hành hạ con người (dù đôi khi lại truyền dạy phép thuật), nhưng ngày nay còn được xem như vị thần bảo hộ rừng núi và sự bình an. Chúng thường bay trên trời, điều khiển gió và rất giỏi kiếm thuật.',
    stats: { hp: 155, atk: 26, def: 15, spd: 28 },
    moves: [
      { name: 'Kiếm Khí Đường Mòn', type: 'Vật Lý', power: 42, priority: true, effect: 'damage', desc: 'Đòn rút kiếm tốc độ cao, luôn ưu tiên ra đòn trước.' },
      { name: 'Quạt Lông Bão Tố', type: 'Phong', power: 46, effect: 'damage', desc: 'Phất quạt tạo luồng gió chém sắc bén.' },
      { name: 'Khí Phách Võ Đạo', type: 'Phong', power: 0, effect: 'buff_self', atkBoost: 7, spdBoost: 5, desc: 'Tập trung tinh thần, tăng +7 ATK và +5 SPD.' },
      { name: 'Cuồng Phong Hộ Thể', type: 'Phong', power: 0, effect: 'buff_self', defBoost: 6, evaBoost: 15, desc: 'Tạo tường gió tăng +6 DEF và +15% Né Tránh.' }
    ]
  },
  {
    id: 'rokurokubi',
    name: 'Rokurokubi',
    kanji: 'ろくろ首',
    category: 'yokai',
    element: 'Ảo Ảnh / Tâm Linh',
    image: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=600&q=80',
    summary: 'Ma nữ cổ dài lén lút rình rập và hút sinh khí trong đêm.',
    details: 'Buổi sáng mang cơ thể của một người phụ nữ bình thường, nhưng khi đêm đến chiếc cổ của cô ta sẽ dài ra bất thường. Rokurokubi là một trong số những loài yêu quái hiền lành, không tấn công con người mà chỉ dừng lại ở các trò hù dọa cho vui hoặc răn đe đạo đức của kẻ bị hù. Chúng thường trú ngụ tại ranh giới giữa ánh sáng và bóng tối như ngã ba đường lúc chập choạng tối (Omisoka), các cây cầu cổ kính, giếng nước bỏ hoang hoặc những ngôi nhà hoang.',
    stats: { hp: 150, atk: 23, def: 16, spd: 23 },
    moves: [
      { name: 'Vươn Cổ Đánh Lén', type: 'Ảo Ảnh', power: 42, pierceDef: 0.3, effect: 'damage', desc: 'Bất ngờ tập kích từ góc khuất, xuyên qua 30% DEF.' },
      { name: 'Hút Sinh Khí Đêm Khuya', type: 'Tâm Linh', power: 35, effect: 'drain_pct', pct: 0.5, desc: 'Gây sát thương và hút 50% lượng máu gây ra.' },
      { name: 'Tóc Đen Trói Buộc', type: 'Ảo Ảnh', power: 38, effect: 'debuff_spd', value: 4, desc: 'Dùng mái tóc dài siết chặt, gây sát thương và giảm -4 SPD.' },
      { name: 'Ánh Nhìn Rình Rập', type: 'Tâm Linh', power: 0, effect: 'debuff_atk', value: 6, desc: 'Đôi mắt phát sáng trong đêm làm giảm -6 ATK địch.' }
    ]
  },
  {
    id: 'kuchisake_onna',
    name: 'Kuchisake Onna',
    kanji: '口裂け女',
    category: 'yokai',
    element: 'Tâm Linh / Vật Lý',
    image: 'https://images.unsplash.com/photo-1509248961158-e54f6934749c?auto=format&fit=crop&w=600&q=80',
    summary: 'Khẩu Liệt Nữ đeo khẩu trang cầm kéo lớn trong sương đêm.',
    details: 'Được mô tả là một người phụ nữ tuổi đôi mươi có vẻ ngoài xinh đẹp, cao khoảng 155cm (hoặc 2m tùy nơi), mặc áo khoác, đôi mắt hơi xếch lên, miệng bị khoét rộng đến tận mang tai che dưới lớp khẩu trang, có cách nói chuyện như mèo và tay cầm liềm (hoặc kéo, rìu tùy nơi). Kuchisake Onna rất nguy hiểm và tàn nhẫn, có thể chạy 100m trong 3 giây cùng nhiều chiêu trò sát hại nạn nhân; cách tiếp cận nổi tiếng của ả là xuất hiện ở nơi vắng người qua lại, hỏi nạn nhân xem bản thân có đẹp không — dù trả lời ra sao, kết cục cuối cùng vẫn sẽ là cái chết đau đớn.',
    stats: { hp: 155, atk: 27, def: 14, spd: 26 },
    moves: [
      { name: 'Kéo Lớn Xé Gió', type: 'Vật Lý', power: 48, bonusIfDebuffed: 68, effect: 'damage', desc: 'Tăng lên PWR 68 nếu đối phương đang bị giảm chỉ số.' },
      { name: 'Nụ Cười Rạch Ngang', type: 'Tâm Linh', power: 55, effect: 'debuff_atk', value: 4, desc: 'Đòn tấn công tâm lý tàn khốc và giảm -4 ATK địch.' },
      { name: 'Câu Hỏi Định Mệnh', type: 'Tâm Linh', power: 0, stunChance: 0.35, effect: 'debuff_def', value: 7, desc: 'Tháo khẩu trang giảm -7 DEF địch (35% làm đứng hình).' },
      { name: 'Ảo Ảnh Khẩu Trang', type: 'Ảo Ảnh', power: 0, effect: 'buff_self', spdBoost: 6, evaBoost: 15, desc: 'Thoắt ẩn thoắt hiện, tăng +6 SPD và +15% Né Tránh.' }
    ]
  },
  {
    id: 'yuki_onna',
    name: 'Yuki-onna',
    kanji: '雪女',
    category: 'yokai',
    element: 'Băng / Tâm Linh',
    image: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=600&q=80',
    summary: 'Tuyết Nữ trầm lặng mang hơi thở đóng băng cả gió bão.',
    details: 'Trầm lặng và u buồn giữa những trận bão tuyết, hơi lạnh của Yuki-onna đóng băng mặt đất khiến mọi kẻ địch mất đi sự linh hoạt.',
    stats: { hp: 155, atk: 24, def: 18, spd: 22 },
    moves: [
      { name: 'Hơi Thở Băng Giá', type: 'Băng', power: 38, effect: 'debuff_ice', spdDrop: 5, evaDrop: 15, desc: 'Gây sát thương lạnh, giảm -5 SPD và -15% Né Tránh địch.' },
      { name: 'Bão Tuyết Lệ Rơi', type: 'Băng', power: 48, critBonus: 0.25, effect: 'damage', desc: 'Mưa tuyết sắc nhọn với +25% tỷ lệ chí mạng.' },
      { name: 'Trái Tim Đóng Băng', type: 'Băng', power: 0, effect: 'buff_self', defBoost: 8, desc: 'Phủ lớp giáp băng tăng +8 DEF cho bản thân.' },
      { name: 'Khúc Hát Ru Mùa Đông', type: 'Tâm Linh', power: 0, stunChance: 0.65, effect: 'sleep', desc: 'Cất tiếng hát ru ngủ khiến đối phương mất lượt kế tiếp.' }
    ]
  },
  {
    id: 'zashiki_warashi',
    name: 'Zashiki-warashi',
    kanji: '座敷童子',
    category: 'yokai',
    element: 'Quang / Ảo Ảnh',
    image: 'https://images.unsplash.com/photo-1528360983277-13d401cdc186?auto=format&fit=crop&w=600&q=80',
    summary: 'Thần đồng tinh nghịch mang lại may mắn và xua tan uế khí.',
    details: 'Đáng yêu và tốt bụng, Zashiki-warashi chia sẻ những viên kẹo ngọt linh thiêng giúp đồng đội hồi phục và gột rửa mọi trạng thái xấu.',
    stats: { hp: 165, atk: 19, def: 19, spd: 24 },
    moves: [
      { name: 'Ném Đồ Chơi Gỗ', type: 'Vật Lý', power: 38, stunChance: 0.2, effect: 'damage', desc: 'Đòn ném bất ngờ gây sát thương và 20% làm choáng.' },
      { name: 'Chúc Phúc Tài Lộc', type: 'Quang', power: 0, effect: 'buff_self', atkBoost: 4, defBoost: 4, spdBoost: 4, desc: 'Tăng +4 ATK, +4 DEF và +4 SPD cho bản thân.' },
      { name: 'Trò Chơi Trốn Tìm', type: 'Ảo Ảnh', power: 0, effect: 'evade_turn', desc: 'Biến mất khỏi tầm nhìn, né tránh 100% đòn đánh trong lượt.' },
      { name: 'Kẹo Ngọt Chia Sẻ', type: 'Quang', power: 0, effect: 'cleanse_party', pct: 0.35, desc: 'Hồi 35% HP tối đa và xóa sạch mọi hiệu ứng xấu bên phe ta.' }
    ]
  },
  {
    id: 'tanuki',
    name: 'Bake-danuki',
    kanji: '化け狸',
    category: 'yokai',
    element: 'Ảo Ảnh / Âm',
    image: 'https://images.unsplash.com/photo-1589656966895-2f33e7653819?auto=format&fit=crop&w=600&q=80',
    summary: 'Chồn tinh nghịch thích biến hóa lá cây và đánh trống bụng.',
    details: 'Hài hước và lầy lội, Bake-danuki dùng phép biến hình để đánh lừa thị giác đối phương.',
    stats: { hp: 160, atk: 21, def: 17, spd: 20 },
    moves: [
      { name: 'Cú Húc Bụng Mỡ', type: 'Vật Lý', power: 36, effect: 'damage', desc: 'Lao tới húc bằng chiếc bụng tròn vo.' },
      { name: 'Trống Bụng Bùm Bùm', type: 'Âm', power: 32, stunChance: 0.25, effect: 'damage', desc: 'Vỗ bụng tạo sóng âm, 25% làm địch giật mình mất lượt.' },
      { name: 'Tiền Lá Khô Giả Mạo', type: 'Thảo', power: 0, effect: 'debuff_def', value: 5, desc: 'Tung lá đánh lạc hướng, giảm -5 DEF đối phương.' },
      { name: 'Biến Hình Lá Cây', type: 'Ảo Ảnh', power: 0, effect: 'buff_self', evaBoost: 20, desc: 'Hóa thành khúc gỗ, tăng +20% Né Tránh.' }
    ]
  },
  {
    id: 'kitsune',
    name: 'Kitsune',
    kanji: '狐',
    category: 'yokai',
    element: 'Hỏa / Ảo Ảnh',
    image: 'https://images.unsplash.com/photo-1516934024742-b461fba47600?auto=format&fit=crop&w=600&q=80',
    summary: 'Hồ ly tinh ranh điều khiển ngọn lửa ma mị Kitsunebi.',
    details: 'Kiêu kỳ và thông minh, Kitsune dùng ma hỏa xanh cùng ảo giác để làm suy giảm ý chí chiến đấu của đối thủ.',
    stats: { hp: 150, atk: 25, def: 15, spd: 25 },
    moves: [
      { name: 'Hồ Hỏa Ma Mị', type: 'Hỏa', power: 42, burn: 18, effect: 'damage', desc: 'Bắn lửa xanh gây sát thương và thiêu đốt 18 HP/lượt.' },
      { name: 'Mê Hồn Nhãn', type: 'Tâm Linh', power: 28, effect: 'debuff_atk', value: 5, desc: 'Tấn công tinh thần và làm giảm -5 ATK đối thủ.' },
      { name: 'Ảo Ảnh Cáo Đuôi', type: 'Ảo Ảnh', power: 0, effect: 'buff_self', evaBoost: 15, desc: 'Tạo phân thân tăng +15% Né Tránh.' },
      { name: 'Tích Tụ Linh Hỏa', type: 'Hỏa', power: 0, effect: 'buff_self', atkBoost: 8, desc: 'Vẫy đuôi gom lửa, tăng +8 ATK cho bản thân.' }
    ]
  },
  {
    id: 'nekomata',
    name: 'Nekomata',
    kanji: '猫又',
    category: 'yokai',
    element: 'Hỏa / Ảo Ảnh',
    image: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=600&q=80',
    summary: 'Yêu miêu hai đuôi nhanh nhẹn và quái chiêu về đêm.',
    details: 'Đỏng đảnh ban ngày nhưng cực kỳ sắc bén trong bóng tối, Nekomata chuyên tung đòn kết liễu vào kẻ địch đang suy yếu.',
    stats: { hp: 148, atk: 25, def: 14, spd: 29 },
    moves: [
      { name: 'Cào Nhanh Như Chớp', type: 'Vật Lý', power: 40, priority: true, effect: 'damage', desc: 'Đòn cào tốc độ cao, luôn ưu tiên ra đòn trước.' },
      { name: 'Ma Hỏa Hai Đuôi', type: 'Hỏa', power: 44, effect: 'damage', desc: 'Bắn hai quả cầu lửa ma cùng lúc.' },
      { name: 'Móng Vuốt Đánh Lén', type: 'Ảo Ảnh', power: 38, bonusIfDebuffed: 58, effect: 'damage', desc: 'Tăng lên PWR 58 nếu mục tiêu đang bị giảm chỉ số.' },
      { name: 'Ngủ Nướng Hồi Sức', type: 'Tâm Linh', power: 0, effect: 'heal_pct', pct: 0.45, desc: 'Cuộn tròn ngủ để hồi lại 45% HP tối đa.' }
    ]
  }
];
