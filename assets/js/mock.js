/* ==========================================================
   mock.js｜假伺服器（GitHub 靜態版與沒有後端時使用）
   所有假資料都集中在這個檔案：商品（照片在 images/mock/）、輪播廣告、會員、
   收藏、訂單、評論。

   什麼時候啟用：config.js 的 window.REWEAR_API_BASE 是空的時候（GitHub 靜態版）。
   填入後端網址時，這個檔案不做任何事，網站直接連後端；兩個版本只差 config.js 一行。

   運作方式：api.js 的 request() 呼叫後端前，會先看假伺服器有沒有啟用；
   有的話改由這裡的 mockServer.fetch() 回應。它依「方法＋網址」找到下方路由表
   對應的處理函式，回傳和真正後端一樣的 HTTP 回應（狀態碼＋JSON），
   所以 api.js 的錯誤處理、404／401 轉換都會被實際執行到。
   路由的網址與傳送格式和後端 api.jsp 相同（例如 POST /auth/login、POST /me/update），
   api.js 的轉接層不論連到假伺服器或真正的後端，送出的請求都一樣。

   只想讓部分網址走後端時，把那幾條路由刪除，並把 PASS_THROUGH 設為 true
   （找不到路由時改為呼叫真正的後端）。

   模擬資料庫存在 sessionStorage：重新整理後仍保留（模擬伺服器與登入 Cookie），
   關閉分頁後重置，課堂展示時每次都從乾淨的資料開始。
   示範帳號：ming@example.com 或 0912-345-678，密碼 123456
   ========================================================== */

(() => {
  /* ---------- 示範資料 ---------- */

  /* 商品照片網址：name 為檔名（不含副檔名），detailCount 為細節特寫的張數（檔名加 -2、-3…） */
  const IMAGE_FOLDER = 'assets/images/mock/';
  function photos({ name, detailCount = 0 }) {
    const details = [...Array(detailCount).keys()].map(index => `${IMAGE_FOLDER}${name}-${index + 2}.jpg`);
    return [`${IMAGE_FOLDER}${name}.jpg`, ...details];
  }

  /* 示範商品：依序為女裝、男裝、童裝交錯排列，首頁「新品」會出現不同分類
     部分商品有多張照片（整體＋細節特寫），用來展示商品頁的縮圖切換 */
  const products = [
    {
      id: 1,
      category: 'women',
      name: '磚紅飛行夾克',
      price: 690,
      condition: 'fair',
      size: 'S',
      images: photos({ name: 'women-rust-bomber', detailCount: 1 }),
      description: '輕薄尼龍材質的經典飛行夾克，羅紋立領與袖口，左袖附拉鍊口袋。磚紅色好搭配，春秋外出剛剛好；袖口有輕微使用痕跡，已完成清洗整理。'
    },
    {
      id: 2,
      category: 'men',
      name: '原色丹寧燈芯絨領外套',
      price: 1280,
      condition: 'good',
      size: 'M',
      images: photos({ name: 'men-denim-jacket', detailCount: 2 }),
      description: '深藍原色丹寧搭配焦糖色燈芯絨翻領，內裡為條紋毛毯布，保暖又耐穿。雙胸口袋與金屬釦細節完整，越穿越有個人風格；已完成清洗整理。'
    },
    {
      id: 3,
      category: 'kids',
      name: '粉藍珠飾紗裙洋裝',
      price: 680,
      condition: 'good',
      size: '110',
      images: photos({ name: 'kids-blue-tulle-dress', detailCount: 1 }),
      description: '粉藍色雙層紗裙洋裝，胸前以粉色刺繡花朵與珍珠點綴，搭配泡泡短袖，適合婚禮、生日派對等正式場合。珠飾完整無脫落，已完成清洗整理。'
    },
    {
      id: 4,
      category: 'women',
      name: '白色刷毛大學T',
      price: 420,
      condition: 'new',
      size: 'M',
      images: photos({ name: 'women-white-sweatshirt' }),
      description: '內刷毛的圓領大學T，領口、袖口與下襬皆為羅紋收邊。素面百搭，單穿或疊穿都好看；幾乎沒有穿過，已完成清洗整理。'
    },
    {
      id: 5,
      category: 'men',
      name: '駝色羊毛混紡大衣',
      price: 1680,
      condition: 'good',
      size: 'L',
      images: photos({ name: 'men-camel-coat' }),
      description: '羊毛混紡長版大衣，寬鬆落肩版型與三釦設計，兩側附口袋。經典駝色適合搭配高領毛衣，秋冬通勤必備；已完成清洗整理。'
    },
    {
      id: 6,
      category: 'kids',
      name: '米白刺繡蝴蝶結禮服',
      price: 890,
      condition: 'good',
      size: '100',
      images: photos({ name: 'kids-ivory-bow-dress', detailCount: 1 }),
      description: '米白色歐根紗刺繡花朵禮服，背後大蝴蝶結與珍珠滾邊荷葉袖，裙襬蓬鬆有層次。適合花童、周歲或拍照穿著；已完成清洗整理。'
    },
    {
      id: 7,
      category: 'women',
      name: '黑色亞麻無袖背心',
      price: 520,
      condition: 'good',
      size: 'F',
      images: photos({ name: 'women-black-linen-vest' }),
      description: '亞麻材質的排釦無袖背心，前短後長的圓弧下襬，透氣涼爽。可當上衣單穿，也能疊搭襯衫；已完成清洗整理。'
    },
    {
      id: 8,
      category: 'men',
      name: '灰藍亞麻V領短袖衫',
      price: 450,
      condition: 'good',
      size: 'M',
      images: photos({ name: 'men-linen-vneck' }),
      description: '混色亞麻短袖衫，小V領開口與側邊開衩，自然的布料紋理很有質感。夏天穿著透氣不悶熱；已完成清洗整理。'
    },
    {
      id: 9,
      category: 'kids',
      name: '焦糖亞麻吊帶短褲',
      price: 350,
      condition: 'good',
      size: '90',
      images: photos({ name: 'kids-linen-suspender-shorts' }),
      description: '亞麻材質吊帶短褲，背後交叉吊帶搭配木頭釦，鬆緊腰頭好穿脫。焦糖色溫暖可愛，適合日常與拍照；已完成清洗整理。'
    },
    {
      id: 10,
      category: 'women',
      name: '麻花藍素面T恤',
      price: 280,
      condition: 'fair',
      size: 'M',
      images: photos({ name: 'women-heather-tee' }),
      description: '麻花紗質感的圓領短袖T恤，柔軟好穿，袖口可反摺穿出隨性感。布面有輕微起毛，不影響穿著；已完成清洗整理。'
    },
    {
      id: 11,
      category: 'men',
      name: '白色素面圓領T恤',
      price: 250,
      condition: 'new',
      size: 'L',
      images: photos({ name: 'men-white-tee' }),
      description: '純棉素面圓領短袖T恤，厚度適中不透膚，版型簡單俐落。幾乎全新，是衣櫃裡不可少的基本款；已完成清洗整理。'
    },
    {
      id: 12,
      category: 'kids',
      name: '天藍點點燈籠褲',
      price: 220,
      condition: 'new',
      size: '80',
      images: photos({ name: 'kids-dot-bloomers' }),
      description: '棉質提花小點點的燈籠短褲，腰部與褲口都是鬆緊設計，寶寶穿著舒適好活動。幾乎全新，已完成清洗整理。'
    }
  ];

  /* 首頁輪播廣告：每張廣告介紹一件商品，點擊進入該商品頁
     標題（\n 換行）、連結（商品頁）、背景色、圖片（商品封面照片，前端會加上相框）與替代文字 */
  const banners = [
    {
      title: '童裝特區\n長大也不浪費',
      link: 'pages/shop/product.html?id=3',
      backgroundColor: '#c98a7c',
      image: 'assets/images/mock/kids-blue-tulle-dress.jpg',
      imageAlt: '粉藍珠飾紗裙洋裝'
    },
    {
      title: '精選好物\n舊衣也有新故事',
      link: 'pages/shop/product.html?id=2',
      backgroundColor: '#6f8f7a',
      image: 'assets/images/mock/men-denim-jacket.jpg',
      imageAlt: '原色丹寧燈芯絨領外套'
    },
    {
      title: '每週新品\n發現新寶物',
      link: 'pages/shop/product.html?id=1',
      backgroundColor: '#9c8f80',
      image: 'assets/images/mock/women-rust-bomber.jpg',
      imageAlt: '磚紅飛行夾克'
    }
  ];

  /* ---------- 模擬資料庫（說明見檔案開頭） ---------- */
  const STORE_KEY = 'rewear-demo-db-v2';  /* 資料格式改變時更換名稱，避免讀到舊格式 */

  /* 初始資料 */
  function seed() {
    return {
      users: [
        { name: '王小明', email: 'ming@example.com', phone: '0912-345-678', password: '123456' }
      ],
      session: null,   /* 目前登入的會員 email（模擬登入 Cookie） */
      favorites: {},   /* 會員 email → 收藏的商品 id 陣列 */
      orders: [],      /* 每張訂單有 owner（會員 email） */
      reviews: [],
      soldIds: []
    };
  }

  /* 讀取已保存的資料；沒有或損壞時使用初始資料 */
  const db = (() => {
    try {
      return { ...seed(), ...JSON.parse(sessionStorage.getItem(STORE_KEY)) };
    } catch {
      return seed();
    }
  })();

  /* 保存資料（每次處理完請求後呼叫） */
  function save() {
    try {
      sessionStorage.setItem(STORE_KEY, JSON.stringify(db));
    } catch {
      /* 無法儲存時只保留在記憶體 */
    }
  }

  /* ---------- 處理函式用的工具 ---------- */

  /* 找不到路由時：false 回傳 404；true 改為呼叫真正的後端（部分網址已完成時使用） */
  const PASS_THROUGH = false;

  /* 回傳錯誤：丟出這個物件，mockFetch 會轉成「狀態碼＋JSON { message, code, ... }」的回應 */
  function fail({
    status,
    message,
    code,
    extra = {}
  }) {
    throw {
      status,
      body: { message, code, ...extra }
    };
  }

  /* 依網址參數 limit 限制筆數（沒有 limit 時回傳全部） */
  function limitList({ list, limit }) {
    return limit ? list.slice(0, Number(limit)) : list;
  }

  /* 商品加上目前的售出狀態 */
  const withSold = product => ({ ...product, sold: db.soldIds.includes(product.id) });

  /* 依 id 陣列找出商品（含售出狀態） */
  const findProducts = ids => products
    .filter(product => ids.includes(product.id))
    .map(withSold);

  /* 目前登入的會員；未登入時回傳 null */
  const currentUser = () => db.users.find(user => user.email === db.session) ?? null;

  /* 需要登入的路由：未登入時回傳 401 */
  function requireUser() {
    return currentUser() ?? fail({ status: 401, message: '請先登入會員', code: 'UNAUTHORIZED' });
  }

  /* 回傳給前端的會員資料不含密碼 */
  function publicUser(user) {
    const { password, ...profile } = user;
    return profile;
  }

  /* 自己的訂單；不是自己的或找不到時回傳 undefined */
  const findMyOrder = id => db.orders.find(order => order.id === id && order.owner === db.session);

  /* 回傳給前端的訂單不含 owner */
  function publicOrder(order) {
    const { owner, ...rest } = order;
    return rest;
  }

  /* 訂單編號：RW＋日期＋4 位亂數（正式版由後端產生） */
  function createOrderNumber() {
    const now = new Date();
    const pad = ({ number, length = 2 }) => String(number).padStart(length, '0');
    const date = pad({ number: now.getFullYear() })
      + pad({ number: now.getMonth() + 1 })
      + pad({ number: now.getDate() });
    const random = pad({ number: Math.floor(Math.random() * 10000), length: 4 });
    return `RW${date}${random}`;
  }

  /* 信箱或電話已被其他會員使用時回傳 409 */
  function checkTaken({ email, phone, except }) {
    const others = db.users.filter(user => user !== except);
    if (email && others.some(user => user.email === email)) {
      fail({
        status: 409,
        message: except ? '此電子信箱已被使用' : '此電子信箱已註冊',
        code: 'EMAIL_TAKEN',
        extra: { field: 'email' }
      });
    }
    if (phone && others.some(user => user.phone === phone)) {
      fail({
        status: 409,
        message: except ? '此電話號碼已被使用' : '此電話號碼已註冊',
        code: 'PHONE_TAKEN',
        extra: { field: 'phone' }
      });
    }
  }

  /* ==========================================================
     路由表（API 規格）：{ method, path, handle }
     網址裡的 :id 會放進 params；query 為網址參數（字串）；body 為 JSON 物件或 FormData
     handle 回傳的資料以 200 + JSON 回應；回傳 undefined 時以 204 回應
     ========================================================== */
  const routes = [
    /* ---------- 商品 ---------- */
    {
      /* 商品列表：?category=men&limit=4&exclude=2 */
      method: 'GET',
      path: '/products',
      handle({ query }) {
        const list = products
          .filter(product => !query.category || product.category === query.category)
          .filter(product => product.id !== Number(query.exclude))
          .map(withSold);
        return limitList({ list, limit: query.limit });
      }
    },
    {
      /* 單一商品：找不到時 404 */
      method: 'GET',
      path: '/products/:id',
      handle({ params }) {
        const product = products.find(item => item.id === Number(params.id));
        return product ? withSold(product) : fail({
          status: 404,
          message: '找不到這件商品',
          code: 'NOT_FOUND'
        });
      }
    },
    {
      /* 首頁輪播廣告 */
      method: 'GET',
      path: '/banners',
      handle: () => banners
    },

    /* ---------- 會員 ---------- */
    {
      /* 目前登入的會員：未登入時 401 */
      method: 'GET',
      path: '/me',
      handle: () => publicUser(requireUser())
    },
    {
      /* 登入：{ email, password }（api.js 把帳號放在 email）；示範資料也接受電話；帳密錯誤時 401 */
      method: 'POST',
      path: '/auth/login',
      handle({ body }) {
        const account = String(body.email ?? body.account).trim().toLowerCase();
        const digitsOnly = text => text.replace(/-/g, '');
        const user = db.users.find(item => {
          const matchAccount = item.email === account || digitsOnly(item.phone) === digitsOnly(account);
          return matchAccount && item.password === body.password;
        });
        if (!user) {
          fail({
            status: 401,
            message: '帳號或密碼錯誤',
            code: 'AUTH_FAILED',
            extra: { field: 'account' }
          });
        }
        db.session = user.email;
        return publicUser(user);
      }
    },
    {
      /* 註冊：{ name, email, phone, password }，成功後直接登入；已被使用時 409 */
      method: 'POST',
      path: '/auth/register',
      handle({ body }) {
        checkTaken({ email: body.email, phone: body.phone });
        db.users.push({ ...body });
        db.session = body.email;
        return publicUser(body);
      }
    },
    {
      /* 修改會員資料：只傳要修改的欄位；password 有值時才修改密碼（api.jsp 用 POST /me/update） */
      method: 'POST',
      path: '/me/update',
      handle({ body }) {
        const user = requireUser();
        checkTaken({ email: body.email, phone: body.phone, except: user });
        /* email 是模擬資料庫的會員識別，修改時一併更新相關資料 */
        if (body.email && body.email !== user.email) {
          db.favorites[body.email] = db.favorites[user.email] ?? [];
          delete db.favorites[user.email];
          for (const order of db.orders) {
            if (order.owner === user.email) order.owner = body.email;
          }
          db.session = body.email;
        }
        Object.assign(user, body);
        return publicUser(user);
      }
    },
    {
      /* 登出 */
      method: 'POST',
      path: '/auth/logout',
      handle() {
        db.session = null;
      }
    },

    /* ---------- 收藏（需要登入） ---------- */
    {
      method: 'GET',
      path: '/favorites',
      handle() {
        requireUser();
        return findProducts(db.favorites[db.session] ?? []);
      }
    },
    {
      /* 收藏：{ productId } */
      method: 'POST',
      path: '/favorites',
      handle({ body }) {
        requireUser();
        const list = new Set(db.favorites[db.session] ?? []);
        list.add(Number(body.productId));
        db.favorites[db.session] = [...list];
      }
    },
    {
      /* 取消收藏（api.jsp 用 POST /favorites/:id/delete） */
      method: 'POST',
      path: '/favorites/:id/delete',
      handle({ params }) {
        requireUser();
        db.favorites[db.session] = (db.favorites[db.session] ?? []).filter(id => id !== Number(params.id));
      }
    },

    /* ---------- 訂單（需要登入） ---------- */
    {
      /* 自己的訂單，新的在前 */
      method: 'GET',
      path: '/orders',
      handle() {
        requireUser();
        return db.orders
          .filter(order => order.owner === db.session)
          .map(publicOrder);
      }
    },
    {
      /* 自己的單一訂單：找不到或不是自己的時 404 */
      method: 'GET',
      path: '/orders/:id',
      handle({ params }) {
        requireUser();
        const order = findMyOrder(params.id);
        return order ? publicOrder(order) : fail({
          status: 404,
          message: '找不到這張訂單',
          code: 'NOT_FOUND'
        });
      }
    },
    {
      /* 建立訂單：{ items: [{ productId, quantity }], shipping: { method, address }, address }
         有商品已被買走時 409 SOLD_OUT + soldIds */
      method: 'POST',
      path: '/orders',
      handle({ body }) {
        requireUser();
        const ids = body.items.map(item => Number(item.productId ?? item));
        const soldIds = ids.filter(id => db.soldIds.includes(id));
        if (soldIds.length) {
          fail({ status: 409, message: '部分商品已售出', code: 'SOLD_OUT', extra: { soldIds } });
        }
        db.soldIds.push(...ids);  /* 示範商品每件只有一個，結帳後標記為已售出 */
        const order = {
          id: createOrderNumber(),
          owner: db.session,
          items: findProducts(ids),
          shipping: body.shipping?.method ?? body.shipping,
          address: body.shipping?.address ?? body.address,
          payment: '貨到付款',
          reviewed: false
        };
        db.orders.unshift(order);
        return publicOrder(order);
      }
    },

    /* ---------- 評論 ---------- */
    {
      /* 送出一件商品的評論：{ rating（1～5）, comment, tags, orderId }
         api.js 會把一張訂單的每件商品各送一次；同一張訂單的同一件商品已評論過時 409 */
      method: 'POST',
      path: '/products/:id/reviews',
      handle({ params, body }) {
        const user = requireUser();
        const productId = Number(params.id);
        const order = findMyOrder(body.orderId) ?? fail({
          status: 404,
          message: '找不到這張訂單',
          code: 'NOT_FOUND'
        });
        const reviewed = db.reviews.some(review => {
          return review.orderId === order.id && review.productId === productId;
        });
        if (reviewed) {
          fail({ status: 409, message: '這件商品已評論過了', code: 'ALREADY_REVIEWED' });
        }
        const product = order.items.find(item => item.id === productId);
        db.reviews.unshift({
          orderId: order.id,
          productId,
          productName: product?.name ?? '',
          stars: body.rating ?? body.stars,
          tags: body.tags ?? [],
          comment: body.comment ?? '',
          name: `${user.name.charAt(0)}○○`,  /* 評論者名稱只保留第一個字 */
          date: new Date().toLocaleDateString('zh-TW')
        });
        order.reviewed = true;
        return { ok: true };
      }
    },
    {
      /* 一件商品的評論，新的在前 */
      method: 'GET',
      path: '/products/:id/reviews',
      handle({ params }) {
        return db.reviews.filter(review => review.productId === Number(params.id));
      }
    },

    /* ---------- 我要賣 ---------- */
    {
      /* 上架申請：FormData { name, price, category, condition, description, photos（多個檔案） } */
      method: 'POST',
      path: '/items',
      handle({ body }) {
        const photoFiles = body.getAll('photos');
        if (!photoFiles.length) {
          fail({
            status: 400,
            message: '請上傳商品圖片',
            code: 'VALIDATION',
            extra: { field: 'photos' }
          });
        }
        return { ok: true, photos: photoFiles.length };
      }
    },
    {
      /* 自己的上架申請列表（示範資料不保存申請，回傳空陣列） */
      method: 'GET',
      path: '/items/mine',
      handle: () => []
    }
  ];

  /* ---------- 假的 fetch ---------- */

  /* 依方法與網址找路由，把 :id 這類參數取出來；找不到時回傳 null */
  function matchRoute({ method, path }) {
    for (const route of routes) {
      if (route.method !== method) continue;
      const keys = [...route.path.matchAll(/:(\w+)/g)].map(match => match[1]);
      const pattern = route.path.replace(/:\w+/g, '([^/]+)');
      const found = path.match(new RegExp(`^${pattern}$`));
      if (!found) continue;
      const params = Object.fromEntries([...keys.entries()].map(([index, key]) => [key, decodeURIComponent(found[index + 1])]));
      return { handle: route.handle, params };
    }
    return null;
  }

  /* 建立 JSON 回應 */
  function jsonResponse({ status, data }) {
    return new Response(
      JSON.stringify(data),
      { status, headers: { 'Content-Type': 'application/json' } }
    );
  }

  /* 假的 fetch：參數和瀏覽器的 fetch(url, options) 相同，api.js 才能直接替換；回傳 Response */
  async function mockFetch(url, options = {}) {
    const method = options.method ?? 'GET';
    const parsed = new URL(url, location.href);
    const path = parsed.pathname.replace(/^.*?\/api(?=\/)/, '');  /* 去掉網址前綴 /api */
    const route = matchRoute({ method, path });

    if (!route) {
      if (PASS_THROUGH) {
        return fetch(url, options);
      }
      return jsonResponse({ status: 404, data: { message: '找不到這個 API', code: 'NOT_FOUND' } });
    }

    try {
      const data = route.handle({
        params: route.params,
        query: Object.fromEntries(parsed.searchParams),
        body: typeof options.body === 'string' ? JSON.parse(options.body) : options.body
      });
      save();
      if (data === undefined) {
        return new Response(null, { status: 204 });
      }
      return jsonResponse({ status: 200, data });
    } catch (error) {
      /* 處理函式丟出的錯誤回應 */
      if (error?.status) {
        return jsonResponse({ status: error.status, data: error.body });
      }
      console.error(error);
      return jsonResponse({
        status: 500,
        data: { message: '伺服器發生錯誤，請稍後再試', code: 'SERVER_ERROR' }
      });
    }
  }

  /* config.js 有設定後端網址（window.REWEAR_API_BASE）時不啟用假伺服器，改連真正的後端 */
  if (window.REWEAR_API_BASE) return;

  /* 提供給 api.js 與 views.js 使用 */
  window.mockServer = {
    fetch: mockFetch,

    /* 登入頁顯示的示範帳號（刪除 mock.js 後就不會出現） */
    demoHint: '示範帳號：ming@example.com／密碼：123456',

    /* 清空示範資料：在主控台輸入 mockServer.reset() */
    reset() {
      sessionStorage.removeItem(STORE_KEY);
      location.reload();
    }
  };
})();
