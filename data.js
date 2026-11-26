// DỮ LIỆU THẦN LINH (KAMI) VÀ YÊU QUÁI (YOKAI)
const shintoEntities = [
  {
    id: "amaterasu",
    name: "Amaterasu Omikami",
    kanji: "天照大御神",
    category: "kami", // Chỉ dùng 2 giá trị: "kami" hoặc "yokai"
    categoryLabel: "Thần Linh (Kami)",
    image: "https://images.unsplash.com/photo-1528360983277-13d401cdc186?auto=format&fit=crop&w=600&q=80", // Thay bằng "assets/images/ten-anh.webp"
    shortDesc: "Nữ thần Mặt Trời tối cao, người mang lại ánh sáng và sự sống cho vạn vật, thủy tổ của Hoàng gia Nhật Bản.",
    details: "Bà cai quản Cao Thiên Nguyên (Takamagahara). Truyền thuyết nổi tiếng nhất kể về việc bà giận dữ trốn vào hang động Ama-no-Iwato khiến cả thế gian chìm trong bóng tối, buộc các vị thần khác phải tổ chức lễ hội nhảy múa để lôi kéo bà ra ngoài.",
    popCulture: "Xuất hiện trong tựa game kinh điển Okami, nhân vật trong series Shin Megami Tensei, và tên nhẫn thuật hỏa độn tối thượng trong Naruto."
  },
  {
    id: "inari",
    name: "Inari Okami",
    kanji: "稲荷大神",
    category: "kami",
    categoryLabel: "Thần Linh (Kami)",
    image: "https://images.unsplash.com/photo-1478436127897-769e1b3f0f36?auto=format&fit=crop&w=600&q=80",
    shortDesc: "Vị thần của lúa gạo, sự thịnh vượng, kinh doanh phát đạt và nghệ thuật rèn kiếm.",
    details: "Inari là một trong những vị thần được thờ phụng phổ biến nhất Nhật Bản với hàng chục ngàn ngôi đền (nổi tiếng nhất là Fushimi Inari Taisha với hàng ngàn cổng Torii đỏ rực). Thần có thể hiện thân dưới dạng nam, nữ hoặc trung tính.",
    popCulture: "Nguồn cảm hứng cho các đền thờ cáo trong game Ghost of Tsushima và bộ anime Inari, Konkon, Koi Iroha."
  },
  {
    id: "kitsune",
    name: "Kitsune",
    kanji: "狐",
    category: "yokai",
    categoryLabel: "Yokai / Sứ giả",
    image: "https://images.unsplash.com/photo-1516934024742-b461fba47600?auto=format&fit=crop&w=600&q=80",
    shortDesc: "Loài cáo mang phép thuật biến hình, trí tuệ siêu phàm và là sứ giả trung thành của thần Inari.",
    details: "Kitsune càng sống lâu và tu luyện càng cao thì số đuôi càng tăng (tối đa 9 đuôi - Kyubi). Chúng chia làm hai phe: Zenko (cáo thiện, sứ giả thần linh) và Yako (cáo hoang dã thích trêu chọc con người).",
    popCulture: "Yae Miko (Genshin Impact), Cửu Vĩ Kurama (Naruto), Pokémon Ninetales."
  },
  {
    id: "tengu",
    name: "Tengu",
    kanji: "天狗",
    category: "yokai",
    categoryLabel: "Yokai / Thần núi",
    image: "https://images.unsplash.com/photo-1542931287-023b922fa89b?auto=format&fit=crop&w=600&q=80",
    shortDesc: "Yêu quái núi rừng có cánh, nổi tiếng với chiếc mũi dài đỏ rực và kiếm thuật bậc thầy.",
    details: "Ban đầu Tengu bị xem là quái vật mang lại tai họa và sự kiêu ngạo, nhưng dần dần chúng được tôn thờ như những vị thần bảo hộ núi rừng (Yama-no-Kami) và là bậc thầy truyền dạy võ thuật cho các anh hùng.",
    popCulture: "Sư phụ Urokodaki Sakonji (đeo mặt nạ Tengu) trong Kimetsu no Yaiba, Kujou Sara (Genshin Impact)."
  }
];

// DỮ LIỆU QUẺ BÓI OMIKUJI
const omikujiList = [
  {
    level: "大吉 (DAIKICHI - ĐẠI CÁT)",
    color: "text-red-600",
    message: "Vận khí đang lên như diều gặp gió! Mọi dự án, deadline hay kỳ thi sắp tới đều sẽ trôi chảy bất ngờ.",
    advice: "Học tập/Công việc: Cứ mạnh dạn triển khai ý tưởng mới. May mắn: Hướng Đông Nam."
  },
  {
    level: "中吉 (CHUKICHI - TRUNG CÁT)",
    color: "text-amber-600",
    message: "Mọi thứ đang đi đúng quỹ đạo. Không có đột phá quá lớn nhưng sự kiên trì của bạn sẽ được đền đáp xứng đáng.",
    advice: "Học tập/Công việc: Giữ vững nhịp độ hiện tại, tránh thức khuya quá sức. May mắn: Đồ uống ấm."
  },
  {
    level: "小吉 (SHOKICHI - TIỂU CÁT)",
    color: "text-emerald-600",
    message: "Niềm vui nhỏ sẽ đến từ những điều bình dị nhất. Một cuộc trò chuyện tình cờ có thể mở ra gợi ý hay ho.",
    advice: "Học tập/Công việc: Cẩn thận kiểm tra lại các chi tiết nhỏ trước khi nộp bài. May mắn: Một bản nhạc không lời."
  },
  {
    level: "吉 (KICHI - CÁT)",
    color: "text-blue-600",
    message: "Bình an và thuận lợi. Đây là thời điểm tốt để củng cố kiến thức nền tảng và dọn dẹp lại không gian làm việc.",
    advice: "Học tập/Công việc: Hoàn thành nốt những việc còn dang dở. May mắn: Sổ tay hoặc ghi chú mới."
  },
  {
    level: "末吉 (SUEKICHI - MẠT CÁT)",
    color: "text-purple-600",
    message: "Khởi đầu có thể hơi chậm chạp và gặp chút trở ngại nhỏ, nhưng càng về cuối vận may sẽ càng mỉm cười với bạn.",
    advice: "Học tập/Công việc: Đừng vội nản lòng nếu code lỗi hay bài khó, kiên nhẫn sẽ tìm ra lối thoát. May mắn: Đi dạo hít thở khí trời."
  }
];