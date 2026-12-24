/* ==========================================================
   api.js｜資料層
   目前回傳前端的示範資料。後端完成後，只要把下方函式改成
   fetch() 並回傳相同格式的資料，畫面程式都不用修改。
   ========================================================== */

/* 用立即執行函式包起來，示範資料不會外洩成全域變數，外部只能透過 api.xxx() 存取 */
const api = (() => {
  /* 商品資料格式
     id       商品編號（數字）
     name     商品名稱
     price    價格（數字）
     category 分類代碼：men / women / kids
     size     尺寸
     desc     商品說明
     image    商品圖片網址；空字串時改用 shape + color 畫示意圖
     shape    示意圖形狀：coat 外套／tee 上衣（有照片後可刪除）
     color    示意圖顏色 */
  const products = [
    { id: 1, name: '紅色羊毛西裝外套', price: 690, category: 'women', size: 'M', desc: '羊毛混紡西裝外套，雙排扣設計，已完成清洗整理。', image: '', shape: 'coat', color: '#c8173f' },
    { id: 2, name: '淺灰棉麻上衣',     price: 290, category: 'men',   size: 'S', desc: '棉麻混紡短袖上衣，透氣輕薄，已完成清洗整理。',   image: '', shape: 'tee',  color: '#a9c1d8' },
    { id: 3, name: '淺灰棉麻上衣',     price: 290, category: 'women', size: 'S', desc: '棉麻混紡短袖上衣，透氣輕薄，已完成清洗整理。',   image: '', shape: 'tee',  color: '#b4c8da' },
    { id: 4, name: '淺灰棉麻上衣',     price: 290, category: 'kids',  size: 'S', desc: '兒童棉麻短袖上衣，透氣輕薄，已完成清洗整理。',   image: '', shape: 'tee',  color: '#a9c1d8' },
    { id: 5, name: '深藍丹寧外套',     price: 590, category: 'men',   size: 'L', desc: '經典丹寧外套，耐穿好搭，已完成清洗整理。',       image: '', shape: 'coat', color: '#3a5682' },
    { id: 6, name: '粉色針織外套',     price: 450, category: 'kids',  size: 'S', desc: '柔軟針織外套，適合換季穿著，已完成清洗整理。',   image: '', shape: 'coat', color: '#f2a7b9' },
    { id: 7, name: '米白亞麻上衣',     price: 320, category: 'women', size: 'M', desc: '亞麻短袖上衣，自然垂墜，已完成清洗整理。',       image: '', shape: 'tee',  color: '#e6dcc8' },
    { id: 8, name: '草綠棉質上衣',     price: 290, category: 'men',   size: 'M', desc: '純棉短袖上衣，舒適百搭，已完成清洗整理。',       image: '', shape: 'tee',  color: '#7fb069' }
  ];

  /* 首頁輪播廣告：標題（\n 換行）、連結、背景色、示意圖 */
  const banners = [
    { title: '每週新品\n發現新寶物', link: '#new', bg: '#9c8f80', shape: 'coat', color: '#f4f1ec' },
    { title: '舊衣新生\n一起來寄售', link: '#sell',  bg: '#6f8f7a', shape: 'tee',  color: '#fdf0c2' },
    { title: '童裝特區\n長大也不浪費', link: '#kids', bg: '#c98a7c', shape: 'coat', color: '#fbe2cc' }
  ];

  /* 模擬資料庫：會員、收藏、評分、訂單（後端接上後由伺服器保存，這段可刪除） */
  const db = {
    user: { name: '王小明', email: 'ming@example.com', phone: '0912-345-678' },
    favorites: new Set(),
    ratings: {},
    orders: []
  };

  /* 模擬網路請求：回傳 Promise 與資料副本，用法和 fetch 一樣 */
  const reply = data => Promise.resolve(structuredClone(data));
  /* 依 id 陣列找出商品 */
  const findProducts = ids => products.filter(p => ids.includes(p.id));

  /* 訂單編號：RW＋日期＋4 位亂數（正式版由後端產生） */
  const orderNo = () => {
    const d = new Date();
    const pad = (n, len = 2) => String(n).padStart(len, '0');
    return `RW${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(Math.floor(Math.random() * 10000), 4)}`;
  };

  return {
    /* ---------- 商品 ---------- */

    /** 取得商品列表。options：{ category, limit, exclude } */
    getProducts({ category, limit, exclude } = {}) {
      let list = products.filter(p => (!category || p.category === category) && p.id !== exclude);
      if (limit) list = list.slice(0, limit);
      return reply(list);
    },

    /** 取得單一商品，找不到時回傳 null */
    getProduct(id) {
      return reply(products.find(p => p.id === Number(id)) ?? null);
    },

    /** 取得首頁輪播廣告 */
    getBanners() {
      return reply(banners);
    },

    /* ---------- 會員：回傳的會員資料不含密碼 ---------- */

    /** 登入：account 為電子信箱或電話，成功回傳會員資料 */
    login(account, password) {
      return reply(db.user);
    },

    /** 註冊：data 為 { name, email, phone, password }，成功回傳會員資料 */
    register({ password, ...profile }) {
      db.user = profile;
      return reply(db.user);
    },

    /** 修改會員資料：只傳要修改的欄位；password 有值時才修改密碼 */
    updateUser({ password, ...changes }) {
      Object.assign(db.user, changes);
      return reply(db.user);
    },

    /** 登出 */
    logout() {
      return reply(true);
    },

    /* ---------- 收藏與評分 ---------- */

    /** 取得收藏的商品列表 */
    getFavorites() {
      return reply(findProducts([...db.favorites]));
    },

    /** 收藏或取消收藏：on 為 true 時收藏 */
    setFavorite(id, on) {
      on ? db.favorites.add(id) : db.favorites.delete(id);
      return reply(on);
    },

    /** 取得自己對商品的評分（0 表示尚未評分） */
    getRating(id) {
      return reply(db.ratings[id] || 0);
    },

    /** 為商品評分：stars 為 1～5 */
    rate(id, stars) {
      db.ratings[id] = stars;
      return reply(stars);
    },

    /* ---------- 訂單 ---------- */

    /** 取得自己的訂單，新的在前 */
    getOrders() {
      return reply(db.orders);
    },

    /** 建立訂單：items 為商品 id 陣列，ship 為 home／store，成功回傳訂單 */
    createOrder({ items, ship, addr }) {
      const order = { id: orderNo(), items: findProducts(items), ship, addr, payment: '貨到付款' };
      db.orders.unshift(order);
      return reply(order);
    },

    /* ---------- 我要賣 ---------- */

    /** 送出上架申請：item 為 { name, price, category, desc, photo（File） } */
    submitItem(item) {
      return Promise.resolve({ ok: true });
    }

    /* 後端接上後的寫法範例（其餘函式同理，回傳相同格式即可）：
       getProducts: q => fetch('/api/products?' + new URLSearchParams(q)).then(r => r.json()),
       login: (account, password) => fetch('/api/login', {
         method: 'POST', headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ account, password })
       }).then(r => r.json()) */
  };
})();
