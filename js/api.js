/* ==========================================================
   api.js｜資料層（正式版：呼叫後端）
   畫面程式只透過 api.xxx() 讀寫資料，每個函式都回傳 Promise。
   這個檔案就是正式版，後端完成後不需要修改。
   示範用的假資料全部在 mock.js（假伺服器）：index.html 有載入 mock.js 時，
   request() 改由假伺服器回應；刪掉 index.html 裡 mock.js 那一行，就改為呼叫真正的後端。

   與後端的約定
   - 網址前綴：API_BASE（預設 /api）
   - 登入方式：Cookie session（fetch 帶 credentials: 'include'）
   - 成功：回傳 JSON 資料；沒有內容時回傳 204
   - 失敗：HTTP 狀態碼 + JSON { message, code, field?, soldIds? }
       message  給使用者看的錯誤訊息（前端直接顯示）
       code     錯誤代碼，前端依此判斷處理方式：
                UNAUTHORIZED 未登入（401）、AUTH_FAILED 帳密錯誤、
                EMAIL_TAKEN／PHONE_TAKEN 已被註冊、SOLD_OUT 商品已售出、
                NOT_FOUND 找不到、ALREADY_REVIEWED 已評論過
       field    出錯的欄位名稱（email、phone、account…），前端把提示指向該欄位
       soldIds  SOLD_OUT 時，已售出的商品 id 陣列

   資料格式
   - 商品：{ id, name, price, category, condition, size, description, images, sold, shape?, color? }
       category  分類代碼：women / men / kids
       condition 商品狀況代碼：new / good / fair
       images    照片網址陣列（可多張，第一張為封面）；空陣列時前端用 shape + color 畫示意圖
       sold      是否已售出（布林值）
   - 會員：{ name, email, phone }（不含密碼）
   - 訂單：{ id, items（商品陣列）, shipping（home／store）, address, payment, reviewed }
   - 評論：{ orderId, productId, productName, stars（1～5 或 null）, tags, comment, name, date }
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
  }
}

const api = (() => {
  const API_BASE = '/api';

  /* 呼叫後端的共用函式
     body 為一般物件時以 JSON 送出；為 FormData 時（上傳照片）由瀏覽器自動設定格式
     網路斷線或伺服器回傳錯誤時，一律丟出 ApiError，畫面程式統一處理 */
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

    /* 有載入 mock.js 時改由假伺服器回應（用法和 fetch 相同） */
    const send = window.mockServer?.fetch ?? fetch;
    let response;
    try {
      response = await send(
        url,
        {
          method,
          credentials: 'include',
          headers: body && !isForm ? { 'Content-Type': 'application/json' } : {},
          body: body && !isForm ? JSON.stringify(body) : body
        }
      );
    } catch {
      throw new ApiError({ message: '連線失敗，請檢查網路後再試一次', status: 0, code: 'NETWORK' });
    }

    const data = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) {
      throw new ApiError({
        message: data?.message || '伺服器發生錯誤，請稍後再試',
        status: response.status,
        code: data?.code,
        field: data?.field,
        data
      });
    }
    return data;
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

  return {
    /* ---------- 商品 ---------- */

    /** 取得商品列表。query：{ category, limit, exclude } */
    getProducts(query = {}) {
      return request({ path: '/products', query });
    },

    /** 取得單一商品，找不到時回傳 null */
    getProduct(id) {
      return orNull({
        promise: request({ path: `/products/${id}` }),
        status: 404
      });
    },

    /** 取得首頁輪播廣告：[{ title（\n 換行）, link, backgroundColor, image, imageAlt }] */
    getBanners() {
      return request({ path: '/banners' });
    },

    /* ---------- 會員 ---------- */

    /** 取得目前登入的會員，未登入時回傳 null（開啟網站時呼叫，用來恢復登入狀態） */
    getMe() {
      return orNull({ promise: request({ path: '/me' }), status: 401 });
    },

    /** 登入：account 為電子信箱或電話；帳密錯誤時後端回傳 AUTH_FAILED */
    login({ account, password }) {
      return request({ path: '/login', method: 'POST', body: { account, password } });
    },

    /** 註冊：{ name, email, phone, password }，成功後直接登入；已被使用時回傳 EMAIL_TAKEN／PHONE_TAKEN */
    register(profile) {
      return request({ path: '/register', method: 'POST', body: profile });
    },

    /** 修改會員資料：只傳要修改的欄位；password 有值時才修改密碼 */
    updateUser(changes) {
      return request({ path: '/me', method: 'PATCH', body: changes });
    },

    /** 登出 */
    logout() {
      return request({ path: '/logout', method: 'POST' });
    },

    /* ---------- 收藏（需要登入） ---------- */

    /** 取得收藏的商品列表 */
    getFavorites() {
      return request({ path: '/favorites' });
    },

    /** 收藏或取消收藏：on 為 true 時收藏 */
    setFavorite({ id, on }) {
      return request({
        path: `/favorites/${id}`,
        method: on ? 'PUT' : 'DELETE'
      });
    },

    /* ---------- 訂單（需要登入） ---------- */

    /** 取得自己的訂單，新的在前 */
    getOrders() {
      return request({ path: '/orders' });
    },

    /** 取得自己的單一訂單，找不到或不是自己的時回傳 null */
    getOrder(id) {
      return orNull({
        promise: request({ path: `/orders/${id}` }),
        status: 404
      });
    },

    /** 建立訂單：{ items（商品 id 陣列）, shipping, address }；有商品已被買走時回傳 SOLD_OUT 與 soldIds */
    createOrder(order) {
      return request({ path: '/orders', method: 'POST', body: order });
    },

    /* ---------- 評論 ---------- */

    /** 送出訂單評論：items 為 [{ id, stars, tags, comment }]，三者都是選填，完全沒填的商品不會送出 */
    submitReview({ orderId, items }) {
      return request({
        path: `/orders/${orderId}/review`,
        method: 'POST',
        body: { items }
      });
    },

    /** 取得評論，新的在前。query：{ productId, orderId, limit } */
    getReviews(query = {}) {
      return request({ path: '/reviews', query });
    },

    /* ---------- 我要賣 ---------- */

    /** 送出上架申請：{ name, price, category, condition, description, photos（File 陣列，1～5 張） }
        照片是檔案，以 FormData（multipart/form-data）送出，多張照片使用同一個欄位名稱 photos */
    submitItem(item) {
      return request({ path: '/items', method: 'POST', body: toFormData(item) });
    }
  };
})();
