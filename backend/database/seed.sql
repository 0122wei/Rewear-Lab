-- 續衣所 ReWear Lab｜示範資料（由前端 mock.js 轉換）
USE rewear_lab;

-- 示範會員：ming@example.com / 0912345678，密碼 123456（bcrypt 雜湊）
INSERT INTO users (name, email, phone, password_hash) VALUES
('王小明','ming@example.com','0912345678','$2b$10$Jz4Z1l8UN4brR9VbU40/bes2SHfZuGB0CADftS6kLOs/3HliMr.aK')
ON DUPLICATE KEY UPDATE name=VALUES(name);

INSERT INTO products (id, name, price, category, condition_code, size, description, sold, status) VALUES
(1,'磚紅飛行夾克',690,'women','fair','S','輕薄尼龍材質的經典飛行夾克，羅紋立領與袖口，左袖附拉鍊口袋。磚紅色好搭配，春秋外出剛剛好；袖口有輕微使用痕跡，已完成清洗整理。',FALSE,'on_sale'),
(2,'原色丹寧燈芯絨領外套',1280,'men','good','M','深藍原色丹寧搭配焦糖色燈芯絨翻領，內裡為條紋毛毯布，保暖又耐穿。雙胸口袋與金屬釦細節完整，越穿越有個人風格；已完成清洗整理。',FALSE,'on_sale'),
(3,'粉藍珠飾紗裙洋裝',680,'kids','good','110','粉藍色雙層紗裙洋裝，胸前以粉色刺繡花朵與珍珠點綴，搭配泡泡短袖，適合婚禮、生日派對等正式場合。珠飾完整無脫落，已完成清洗整理。',FALSE,'on_sale'),
(4,'白色刷毛大學T',420,'women','new','M','內刷毛的圓領大學T，領口、袖口與下襬皆為羅紋收邊。素面百搭，單穿或疊穿都好看；幾乎沒有穿過，已完成清洗整理。',FALSE,'on_sale'),
(5,'駝色羊毛混紡大衣',1680,'men','good','L','羊毛混紡長版大衣，寬鬆落肩版型與三釦設計，兩側附口袋。經典駝色適合搭配高領毛衣，秋冬通勤必備；已完成清洗整理。',FALSE,'on_sale'),
(6,'米白刺繡蝴蝶結禮服',890,'kids','good','100','米白色歐根紗刺繡花朵禮服，背後大蝴蝶結與珍珠滾邊荷葉袖，裙襬蓬鬆有層次。適合花童、周歲或拍照穿著；已完成清洗整理。',FALSE,'on_sale'),
(7,'黑色亞麻無袖背心',520,'women','good','F','亞麻材質的排釦無袖背心，前短後長的圓弧下襬，透氣涼爽。可當上衣單穿，也能疊搭襯衫；已完成清洗整理。',FALSE,'on_sale'),
(8,'灰藍亞麻V領短袖衫',450,'men','good','M','混色亞麻短袖衫，小V領開口與側邊開衩，自然的布料紋理很有質感。夏天穿著透氣不悶熱；已完成清洗整理。',FALSE,'on_sale'),
(9,'焦糖亞麻吊帶短褲',350,'kids','good','90','亞麻材質吊帶短褲，背後交叉吊帶搭配木頭釦，鬆緊腰頭好穿脫。焦糖色溫暖可愛，適合日常與拍照；已完成清洗整理。',FALSE,'on_sale'),
(10,'麻花藍素面T恤',280,'women','fair','M','麻花紗質感的圓領短袖T恤，柔軟好穿，袖口可反摺穿出隨性感。布面有輕微起毛，不影響穿著；已完成清洗整理。',FALSE,'on_sale'),
(11,'白色素面圓領T恤',250,'men','new','L','純棉素面圓領短袖T恤，厚度適中不透膚，版型簡單俐落。幾乎全新，是衣櫃裡不可少的基本款；已完成清洗整理。',FALSE,'on_sale'),
(12,'天藍點點燈籠褲',220,'kids','new','80','棉質提花小點點的燈籠短褲，腰部與褲口都是鬆緊設計，寶寶穿著舒適好活動。幾乎全新，已完成清洗整理。',FALSE,'on_sale')
ON DUPLICATE KEY UPDATE name=VALUES(name), price=VALUES(price);

INSERT INTO product_images (product_id, image_url, sort_order) VALUES
(1,'images/mock/women-rust-bomber.jpg',0),
(1,'images/mock/women-rust-bomber-2.jpg',1),
(2,'images/mock/men-denim-jacket.jpg',0),
(2,'images/mock/men-denim-jacket-2.jpg',1),
(2,'images/mock/men-denim-jacket-3.jpg',2),
(3,'images/mock/kids-blue-tulle-dress.jpg',0),
(3,'images/mock/kids-blue-tulle-dress-2.jpg',1),
(4,'images/mock/women-white-sweatshirt.jpg',0),
(5,'images/mock/men-camel-coat.jpg',0),
(6,'images/mock/kids-ivory-bow-dress.jpg',0),
(6,'images/mock/kids-ivory-bow-dress-2.jpg',1),
(7,'images/mock/women-black-linen-vest.jpg',0),
(8,'images/mock/men-linen-vneck.jpg',0),
(9,'images/mock/kids-linen-suspender-shorts.jpg',0),
(10,'images/mock/women-heather-tee.jpg',0),
(11,'images/mock/men-white-tee.jpg',0),
(12,'images/mock/kids-dot-bloomers.jpg',0);

INSERT INTO banners (title, link, background_color, image, image_alt, sort_order) VALUES
('童裝特區\n長大也不浪費','#kids','#c98a7c','images/banner/banner-kids.webp','白色童裝短袖上衣與嬰兒襪、髮帶',0),
('舊衣新生\n一起來寄售','#sell','#6f8f7a','images/banner/banner-sell.webp','摺好的條紋上衣、牛仔褲與流蘇耳環',1),
('每週新品\n發現新寶物','#new','#9c8f80','images/banner/banner-new.webp','穿著碎花襯衫的橘貓',2);
