/* ==========================================================
   api.js｜資料層（GitHub Pages 前端 → 本機 Tomcat JSP 後端適配層）

   畫面程式（app.js / views.js）只透過 api.xxx() 讀寫資料，
   每個函式都回傳 Promise；對外方法與回傳形狀維持前端原契約不變。

   本檔負責把前端契約翻譯成本機整合包 api.jsp 的契約：
   - 網址前綴：window.REWEAR_API_BASE（config.js 設定，指向 tunnel 的 /rewear/api）
   - 資料來源：後端優先。開啟網站時先試連後端（最多 3 秒），連不上或沒設定網址時
     改用 mock.js 示範資料；結果記在 sessionStorage，同一次瀏覽固定同一個來源
   - 登入方式：Cookie session（fetch 帶 credentials: 'include'）
   - ngrok 免費版：fetch 一律帶 ngrok-skip-browser-warning 標頭避開提示頁攔截；
     自訂標頭會觸發 CORS preflight，本機 Tomcat 需另放 WEB-INF/web.xml 啟用
     CorsFilter 處理 OPTIONS（該檔只放本機、不進 repo）
   - api.jsp 成功：{ ok: true, data: ... } → 本檔只回傳 data
   - api.jsp 失敗：HTTP 狀態碼 + { ok: false, error: "訊息" }
       → 本檔轉成 ApiError { message, status, code, field, data }
         code 對應前端原約定：UNAUTHORIZED（401）、AUTH_FAILED（帳密錯誤）、
         EMAIL_TAKEN／PHONE_TAKEN、SOLD_OUT（附 soldIds）、
         NOT_FOUND（404）、ALREADY_REVIEWED
   - endpoint 映射：
       POST /login            → POST /auth/login（account 當 email 送）
       POST /register         → POST /auth/register
       POST /logout           → POST /auth/logout
       GET/PATCH /me          → GET /me、POST /me/update（PATCH 會觸發 CORS preflight，
                                  JSP 的 OPTIONS 被 Tomcat 預設處理，改用 POST 別名）
       PUT /favorites/{id}    → POST /favorites { productId }
       DELETE /favorites/{id} → POST /favorites/{id}/delete（同上，避開 preflight）
       POST /orders/{id}/review { items } → 逐件 POST /products/{itemId}/reviews
       GET /reviews?productId → GET /products/{productId}/reviews 後再映射欄位
       POST /orders { items:[id], shipping:"home|store", address }
                              → POST /orders { items:[{productId,quantity}],
                                  shipping:{method,address}, address, payment }
       POST /items（FormData）→ POST /items（multipart，欄位相同）

   已知後端缺口（適配層無法完全補齊，見 README）：
   - 電話登入：api.jsp 只用 email 查會員，account 填電話會登入失敗，請用 Email 登入。
   - 修改 email：PATCH /me 只改 name/phone/password，email 不會被更新。
   - 無星等評論：api.jsp 要求 rating 1～5，只填標籤/留言沒評星的商品無法送出。
   ========================================================== */

/* API 錯誤：status 為 HTTP 狀態碼（0 表示網路連線失敗），其餘欄位同上方約定 */
class ApiError extends Error {
  constructor({
    message,
    status = 400,
    code = '',
    field = '',
    data = {}
  }) {
    super(message);
    this.status = status;
    this.code = code;
    this.field = field;
    this.data = data;
    this.soldIds = data?.soldIds;
  }
}

const api = (() => {
  const API_BASE = window.REWEAR_API_BASE || '/api';

  /* 把 api.jsp 的錯誤訊息對應回前端原契約的 code / field */
  function mapError({ status, message, path }) {
    const text = String(message || '');
    if (status === 401) {
      return path.includes('/auth/login')
        ? { code: 'AUTH_FAILED', field: 'account' }
        : { code: 'UNAUTHORIZED', field: '' };
    }
    if (status === 404) return { code: 'NOT_FOUND', field: '' };
    if (/Email.*(已註冊|已被)|這個 Email/.test(text)) return { code: 'EMAIL_TAKEN', field: 'email' };
    if (/電話.*(已被|已使用)/.test(text)) return { code: 'PHONE_TAKEN', field: 'phone' };
    if (/已評論過/.test(text)) return { code: 'ALREADY_REVIEWED', field: '' };
    if (/庫存不足|已售完|已售出/.test(text)) return { code: 'SOLD_OUT', field: '' };
    return { code: '', field: '' };
  }

  /* ---------- 資料來源：後端優先，連不上時改用 mock.js 示範資料 ---------- */

  const SOURCE_KEY = 'rewear-data-source';  /* sessionStorage：'backend' 或 'mock' */
  const PROBE_TIMEOUT = 3000;               /* 試連後端的等待上限（毫秒） */
  let sourcePromise;
  let currentSource = '';                   /* 決定後記下，供畫面同步查詢 */

  /* 試連後端：讀取輪播廣告（不需登入），在時限內成功回應就算連得上 */
  async function backendReachable() {
    try {
      const response = await fetch(API_BASE + '/banners', {
        headers: { 'ngrok-skip-browser-warning': 'true' },
        signal: AbortSignal.timeout(PROBE_TIMEOUT)
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  async function decideSource() {
    if (!window.mockServer) return 'backend';         /* 沒載入 mock.js：只能用後端 */
    if (!window.REWEAR_API_BASE) return 'mock';       /* 沒設定後端網址：GitHub 靜態展示 */
    const saved = sessionStorage.getItem(SOURCE_KEY);
    if (saved === 'backend' || saved === 'mock') return saved;
    const source = await backendReachable() ? 'backend' : 'mock';
    sessionStorage.setItem(SOURCE_KEY, source);
    return source;
  }

  /* 後端連不上而改用示範資料時，畫面下方中央顯示提示，避免誤以為已連到後端 */
  function showDemoNotice() {
    const notice = document.createElement('p');
    notice.className = 'data-source-notice';
    notice.setAttribute('role', 'status');
    notice.textContent = '後端未連線，目前為示範資料';
    document.body.append(notice);
  }

  /* 第一次呼叫時決定資料來源，之後沿用同一個結果 */
  function dataSource() {
    sourcePromise ??= decideSource().then(source => {
      currentSource = source;
      if (source === 'mock' && window.REWEAR_API_BASE) showDemoNotice();
      return source;
    });
    return sourcePromise;
  }

  /* 呼叫 api.jsp 的共用函式
     body 為一般物件時以 JSON 送出；為 FormData 時（上傳照片）由瀏覽器自動設定格式，
     不手動設 Content-Type。成功 unwrap { ok, data } 只回 data；
     失敗一律丟出 ApiError，畫面程式統一處理。 */
  async function request({
    path,
    method = 'GET',
    query,
    body
  }) {
    /* 網址參數：略過沒有值的項目 */
    const params = new URLSearchParams(Object.entries(query ?? {}).filter(([, value]) => value != null));
    const url = API_BASE + path + (String(params) ? `?${params}` : '');
    const isForm = body instanceof FormData;

    /* 示範資料模式改由 mock.js 假伺服器回應（用法和 fetch 相同） */
    const send = await dataSource() === 'mock' ? window.mockServer.fetch : fetch;

    let response;
    try {
      response = await send(
        url,
        {
          method,
          credentials: 'include',
          /* ngrok 免費版提示頁會攔截未帶此標頭的 fetch（ERR_NGROK_6024）；
             FormData 仍不手動設 Content-Type，由瀏覽器自動帶 multipart 邊界 */
          headers: {
            'ngrok-skip-browser-warning': 'true',
            ...(body && !isForm ? { 'Content-Type': 'text/plain;charset=UTF-8' } : {})
          },
          body: body && !isForm ? JSON.stringify(body) : body
        }
      );
    } catch {
      throw new ApiError({ message: '連線失敗，請檢查網路後再試一次', status: 0, code: 'NETWORK' });
    }

    const payload = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok || payload?.ok === false) {
      const message = payload?.error || payload?.message || '伺服器發生錯誤，請稍後再試';
      const { code, field } = mapError({ status: response.status, message, path });
      throw new ApiError({
        message,
        status: response.status,
        code: payload?.code || code,
        field: payload?.field || field,
        data: payload
      });
    }
    /* api.jsp 包裝 { ok:true, data }；若後端直接回資料也相容 */
    return payload && typeof payload === 'object' && 'ok' in payload ? payload.data : payload;
  }

  /* 指定的狀態碼（例如 404 找不到、401 未登入）視為「沒有資料」回傳 null，其他錯誤照常丟出 */
  function orNull({ promise, status }) {
    return promise.catch(error => {
      if (error.status === status) return null;
      throw error;
    });
  }

  /* 物件轉成 FormData：陣列（多張照片）用同一個欄位名稱逐一加入 */
  function toFormData(object) {
    const formData = new FormData();
    for (const [name, value] of Object.entries(object)) {
      const values = Array.isArray(value) ? value : [value];
      for (const item of values) {
        if (item == null) continue;
        formData.append(name, item);
      }
    }
    return formData;
  }

  /* 種子圖片改走 GitHub Pages：ngrok 免費版提示頁也會擋 <img> 直接載入 tunnel 圖片，
     repo 的 assets/images/ 已有 banner/ 與 mock/，把 tunnel 的
     /rewear/images/(mock|banner)/... 改寫為相對路徑 assets/images/$1/...
     （配合各頁 base href）。images/upload/ 上傳圖不在 repo，維持 tunnel URL。 */
  function normalizeImageUrl(url) {
    if (typeof url !== 'string') return url;
    const match = url.match(/(?:^|\/)images\/(mock|banner)\/(.+)$/);
    return match ? `assets/images/${match[1]}/${match[2]}` : url;
  }

  function normalizeProduct(product) {
    if (!product || typeof product !== 'object') return product;
    return {
      ...product,
      ...(Array.isArray(product.images)
        ? { images: product.images.map(normalizeImageUrl) }
        : {}),
      ...(product.image ? { image: normalizeImageUrl(product.image) } : {})
    };
  }

  function normalizeBanner(banner) {
    if (!banner || typeof banner !== 'object') return banner;
    return {
      ...banner,
      ...(banner.image ? { image: normalizeImageUrl(banner.image) } : {}),
      ...(banner.imageUrl ? { imageUrl: normalizeImageUrl(banner.imageUrl) } : {})
    };
  }

  /* api.jsp 訂單形狀 → 前端原契約：
     { id, items:[商品], shipping:"home|store", address, payment, reviewed }
     （另外保留 total/status/createdAt，畫面不用也不受影響） */
  function normalizeOrder(order) {
    if (!order || typeof order !== 'object') return order;
    const shipping = order.shipping && typeof order.shipping === 'object' ? order.shipping : {};
    const payment = order.payment && typeof order.payment === 'object' ? order.payment : {};
    return {
      ...order,
      shipping: shipping.method || order.shipping || 'home',
      address: shipping.address || order.address || '',
      payment: payment.method || order.payment || '',
      items: (order.items || []).map(item => normalizeProduct({
        ...item,
        id: item.id ?? item.productId,
        images: item.images || (item.image ? [item.image] : [])
      }))
    };
  }

  /* api.jsp 評論形狀 → 前端原契約：
     { orderId, productId, productName, stars, tags, comment, name, date } */
  function normalizeReview(review, productId) {
    return {
      ...review,
      orderId: review.orderId ?? null,
      productId: review.productId ?? productId ?? null,
      productName: review.productName || '',
      stars: review.stars ?? review.rating ?? null,
      tags: Array.isArray(review.tags) ? review.tags : [],
      comment: review.comment ?? review.content ?? '',
      name: review.name || review.userName || '',
      date: review.date || review.createdAt || ''
    };
  }

  async function getOrderById(id) {
    const order = await orNull({
      promise: request({ path: `/orders/${id}` }),
      status: 404
    });
    return order ? normalizeOrder(order) : null;
  }

  async function getProductReviews(productId) {
    const reviews = await request({ path: `/products/${productId}/reviews` });
    return (reviews || []).map(review => normalizeReview(review, productId));
  }

  return {
    /** 目前是否使用 mock.js 示範資料（登入頁據此顯示示範帳號） */
    usingDemoData() {
      return currentSource === 'mock';
    },

    /* ---------- 商品 ---------- */

    /** 取得商品列表。query：{ category, limit, exclude }（exclude 在前端過濾） */
    async getProducts(query = {}) {
      const { exclude, limit, ...rest } = query;
      const excludeIds = (Array.isArray(exclude) ? exclude : exclude != null ? [exclude] : [])
        .map(id => String(id));
      /* api.jsp 預設只回 20 件；沒指定 limit 時抓 100 件，避免商品被截斷。
         有 exclude 時多抓 exclude 的數量，過濾後再切回 limit。 */
      const wanted = limit != null ? Number(limit) : 100;
      const fetchLimit = Math.min(100, wanted + excludeIds.length);
      const products = await request({
        path: '/products',
        query: { ...rest, limit: fetchLimit }
      });
      const filtered = (products || [])
        .map(normalizeProduct)
        .filter(product => !excludeIds.includes(String(product.id)));
      return limit != null ? filtered.slice(0, wanted) : filtered;
    },

    /** 取得單一商品，找不到時回傳 null */
    async getProduct(id) {
      const product = await orNull({
        promise: request({ path: `/products/${id}` }),
        status: 404
      });
      return product ? normalizeProduct(product) : product;
    },

    /** 取得首頁輪播廣告：[{ title（\n 換行）, link, backgroundColor, image, imageAlt }] */
    async getBanners() {
      const banners = (await request({ path: '/banners' }) || []).map(normalizeBanner);
      try {
        const products = await this.getProducts({ limit: 100 });
        const pick = list => list[Math.floor(Math.random() * list.length)];
        const kids = products.filter(p => p.category === 'kids' && p.images?.[0]);
        const fresh = products.filter(p => p.images?.[0]);
        if (banners[0] && kids.length) { const p = pick(kids); banners[0] = { ...banners[0], image: p.images[0], imageAlt: p.name, link: `pages/shop/product.html?id=${p.id}` }; }
        if (banners[2] && fresh.length) { const p = pick(fresh); banners[2] = { ...banners[2], image: p.images[0], imageAlt: p.name, link: `pages/shop/product.html?id=${p.id}` }; }
      } catch {}
      return banners;
    },

    /* ---------- 會員 ---------- */

    /** 取得目前登入的會員，未登入時回傳 null（開啟網站時呼叫，用來恢復登入狀態） */
    getMe() {
      return orNull({ promise: request({ path: '/me' }), status: 401 });
    },

    /** 登入：account 為電子信箱（api.jsp 只支援 email 登入，電話登入會失敗） */
    login({ account, password }) {
      return request({ path: '/auth/login', method: 'POST', body: { email: account, password } });
    },

    /** 註冊：{ name, email, phone, password }，成功後直接登入；已被使用時回傳 EMAIL_TAKEN／PHONE_TAKEN */
    register(profile) {
      return request({ path: '/auth/register', method: 'POST', body: profile });
    },

    /** 修改會員資料：只傳要修改的欄位（name/phone/password）；email 後端不支援修改，不送出 */
    updateUser(changes) {
      const { email, ...rest } = changes || {};
      return request({ path: '/me/update', method: 'POST', body: rest });
    },

    /** 登出 */
    logout() {
      return request({ path: '/auth/logout', method: 'POST' });
    },

    /* ---------- 收藏（需要登入） ---------- */

    /** 取得收藏的商品列表 */
    async getFavorites() {
      const favorites = await request({ path: '/favorites' });
      return (favorites || []).map(normalizeProduct);
    },

    /** 收藏或取消收藏：on 為 true 時收藏 */
    async setFavorite({ id, on }) {
      if (on) {
        await request({ path: '/favorites', method: 'POST', body: { productId: id } });
      } else {
        await request({ path: `/favorites/${id}/delete`, method: 'POST' });
      }
      return { id, on };
    },

    /* ---------- 訂單（需要登入） ---------- */

    /** 取得自己的訂單，新的在前 */
    async getOrders() {
      const orders = await request({ path: '/orders' });
      return (orders || []).map(normalizeOrder);
    },

    /** 取得自己的單一訂單，找不到或不是自己的時回傳 null */
    getOrder(id) {
      return getOrderById(id);
    },

    /** 建立訂單：{ items（商品 id 陣列，或 { id, quantity } 陣列）, shipping, address }；有商品已被買走時回傳 SOLD_OUT 與 soldIds */
    async createOrder(order) {
      /* 同一商品出現多次時合併成 quantity；物件項目帶的 quantity 一併加總 */
      const quantities = new Map();
      for (const item of order.items || []) {
        const id = item && typeof item === 'object' ? (item.id ?? item.productId) : item;
        const quantity = item && typeof item === 'object' ? Math.max(1, Number(item.quantity) || 1) : 1;
        quantities.set(String(id), (quantities.get(String(id)) || 0) + quantity);
      }

      /* 先檢查庫存，算出已售出的商品 id（api.jsp 本身不回 soldIds） */
      try {
        const products = await request({ path: '/products', query: { limit: 100 } });
        const byId = new Map((products || []).map(product => [String(product.id), product]));
        const soldIds = [...quantities.entries()]
          .filter(([id, quantity]) => {
            const product = byId.get(id);
            return !product || product.sold || (product.stock != null && product.stock < quantity);
          })
          .map(([id]) => Number(id));
        if (soldIds.length > 0) {
          throw new ApiError({
            message: '有商品已被買走，請回購物車確認',
            status: 400,
            code: 'SOLD_OUT',
            data: { soldIds }
          });
        }
      } catch (error) {
        if (error.code === 'SOLD_OUT') throw error;
        /* 庫存預查失敗不擋下單，交給後端最後把關 */
      }

      try {
        const created = await request({
          path: '/orders',
          method: 'POST',
          body: {
            items: [...quantities.entries()].map(([id, quantity]) => ({
              productId: Number(id),
              quantity
            })),
            shipping: {
              method: order.shipping || 'home',
              address: order.address || '',
              name: order.name || order.recipientName || '',
              phone: order.phone || order.recipientPhone || ''
            },
            address: order.address || '',
            payment: order.payment || 'cod'
          }
        });
        return normalizeOrder(created);
      } catch (error) {
        /* 預查後到下單之間被買走：後端只回訊息，soldIds 無法得知，給空陣列 */
        if (error.code === 'SOLD_OUT' && !error.data?.soldIds) {
          error.data = { ...(error.data || {}), soldIds: [] };
        }
        throw error;
      }
    },

    /* ---------- 評論 ---------- */

    /** 送出訂單評論：items 為 [{ id, stars, tags, comment }]，逐件送到 /products/{id}/reviews。
        api.jsp 要求 stars 1～5；沒評星的商品無法送出，會在全部沒評星時丟出錯誤提醒。 */
    async submitReview({ orderId, items }) {
      const list = items || [];
      const withStars = list.filter(item => item.stars != null);
      if (list.length > 0 && withStars.length === 0) {
        throw new ApiError({
          message: '請先為商品評星，再送出評論',
          status: 400,
          code: 'REVIEW_STARS_REQUIRED'
        });
      }
      const results = [];
      for (const item of withStars) {
        results.push(await request({
          path: `/products/${item.id}/reviews`,
          method: 'POST',
          body: {
            rating: item.stars,
            stars: item.stars,
            comment: item.comment || '',
            content: item.comment || '',
            tags: item.tags || [],
            orderId
          }
        }));
      }
      return results;
    },

    /** 取得評論，新的在前。query：{ productId, orderId, limit } */
    async getReviews(query = {}) {
      const { productId, orderId, limit } = query;
      let reviews;
      if (productId != null) {
        reviews = await getProductReviews(productId);
      } else if (orderId != null) {
        const order = await getOrderById(orderId);
        const productIds = [...new Set((order?.items || []).map(item => item.id))];
        const lists = await Promise.all(
          productIds.map(id => getProductReviews(id).catch(() => []))
        );
        reviews = lists.flat();
      } else {
        const products = await request({ path: '/products', query: { limit: 100 } });
        const lists = await Promise.all(
          (products || []).map(product => getProductReviews(product.id).catch(() => []))
        );
        reviews = lists.flat()
          .sort((a, b) => String(b.date).localeCompare(String(a.date)));
      }
      if (orderId != null) {
        reviews = reviews.filter(review => String(review.orderId) === String(orderId));
      }
      return limit != null ? reviews.slice(0, Number(limit)) : reviews;
    },

    /* ---------- 我要賣 ---------- */

    /** 送出上架申請：{ name, price, category, condition, description, photos（File 陣列，1～5 張） }
        照片是檔案，以 FormData（multipart/form-data）送出，多張照片使用同一個欄位名稱 photos */
    submitItem(item) {
      return request({ path: '/items', method: 'POST', body: toFormData(item) });
    },

    /** 取得自己的上架申請列表（前端原契約沒有此方法，附加提供，不影響既有畫面） */
    async getMyItems() {
      const items = await request({ path: '/items/mine' });
      return (items || []).map(normalizeProduct);
    }
  };
})();

/* 商品圖完整顯示（不裁切）：詳情主圖、縮圖、商品卡圖 contain 置中、白底。
   原規則 components.css .product-image img 與 pages.css .thumbnail img 為 object-fit: cover，
   以注入 style + !important 覆蓋，不動組員 CSS。 */
(() => {
  const style = document.createElement('style');
  style.textContent = `
    .product-image {
      background: #fff !important;
      display: flex !important;
      align-items: center !important;
      justify-content: center !important;
    }
    .product-image img,
    .thumbnail img {
      object-fit: contain !important;
      object-position: center center !important;
      background: #fff !important;
    }
    .thumbnail { background: #fff !important; }
    .product-detail .product-image {
      aspect-ratio: auto !important;
      height: auto !important;
    }
    .product-card .product-image img {
      object-fit: cover !important;
    }
    .product-detail .product-image img {
      width: 100% !important;
      height: auto !important;
      display: block !important;
    }
  `;
  document.head.appendChild(style);
})();

/* 上傳圖走 tunnel：<img> 無法帶 ngrok-skip-browser-warning，會被提示頁擋下。
   改用 fetch 帶標頭抓圖再換成 blob URL 顯示。 */
(() => {
  const cache = new Map();
  async function fix(img) {
    const src = img.getAttribute('src') || '';
    if (!src.includes('/images/upload/') || img.dataset.ngrokFixed) return;
    img.dataset.ngrokFixed = '1';
    try {
      if (!cache.has(src)) {
        cache.set(src, fetch(src, { headers: { 'ngrok-skip-browser-warning': 'true' } })
          .then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); })
          .then(b => URL.createObjectURL(b)));
      }
      img.src = await cache.get(src);
    } catch { delete img.dataset.ngrokFixed; }
  }
  const scan = () => document.querySelectorAll('img').forEach(fix);
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  scan();
})();
