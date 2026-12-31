/* ==========================================================
   components.js｜可重複使用的畫面元件
   每個元件都是「傳入資料 → 回傳 HTML 字串」的函式，不讀寫任何狀態，
   任何頁面都能直接呼叫，資料來源換成後端也不受影響。
   每個 HTML 檔共用的頁首、頁尾在 pages/common/layout.js。

   寫法約定（整個專案共用）
   - 參數超過一個時用具名參數（物件），呼叫時看得出每個值的意思
   - 一行最多 100 字元（中文算 2 格）：放得下又清楚時寫在同一行；
     超過時才換行，參數、物件屬性、HTML 屬性、CSS 宣告各佔一行
   - 名稱不縮寫：變數、函式、id 用小駝峰（loginAccount），class 與 CSS 變數用連字號（cart-button）
   - 後端來的文字一律經過 escapeHtml() 再放進 HTML
   ========================================================== */

/* ---------- 代碼對照：前後端共用的代碼，順序即畫面上的排列順序 ---------- */

/* 商品分類（選單、分類入口、我要賣的下拉選單） */
const CATEGORIES = { women: '女裝', men: '男裝', kids: '童裝' };

/* 商品狀況：label 為簡稱（商品頁顯示），hint 為說明（我要賣的下拉選單一起顯示） */
const CONDITIONS = {
  new: { label: '全新', hint: '從未使用過' },
  good: { label: '狀況良好', hint: '瑕疵幾乎看不出來' },
  fair: { label: '狀況尚可', hint: '有明顯使用痕跡' }
};

/* 評論快速標籤：只點標籤不打字也能表達意見 */
const REVIEW_TAGS = { match: '狀況與描述相符', fit: '尺寸合適', pack: '包裝完整' };

/* ---------- 頁面網址：所有連結與換頁都從這裡取得，改檔名或資料夾時只要改這裡 ----------
   網址都從網站根目錄（index.html 所在的資料夾）算起；每個 HTML 檔的 <base> 指向根目錄，
   所以不論頁面放在哪一層資料夾，這些網址都能直接使用 */
const urls = {
  home: 'index.html',
  cart: 'pages/shop/cart.html',
  login: 'pages/member/login.html',
  register: 'pages/member/register.html',
  profile: 'pages/member/profile.html',
  orders: 'pages/member/orders.html',
  favorites: 'pages/member/favorites.html',
  sell: 'pages/sell/sell.html',
  about: 'pages/info/about.html',
  terms: 'pages/info/terms.html',
  privacy: 'pages/info/privacy.html',
  disclaimer: 'pages/info/disclaimer.html',
  /* 需要參數的頁面：傳入參數，回傳含網址參數的網址 */
  category: type => `pages/shop/category.html?type=${type}`,
  product: id => `pages/shop/product.html?id=${id}`,
  review: orderId => `pages/member/review.html?order=${encodeURIComponent(orderId)}`,
  done: orderId => `pages/shop/done.html?order=${encodeURIComponent(orderId)}`
};

/* ---------- 基本工具 ---------- */

/* 跳脫特殊字元，避免後端資料被當成 HTML 執行 */
const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => HTML_ESCAPES[character]);
}

/* 屬性物件轉成 HTML 屬性字串：
   值為 true 時只寫屬性名稱（例如 required），false、null、undefined 時省略，其他值會跳脫 */
function htmlAttributes(attributes = {}) {
  return Object.entries(attributes)
    .filter(([, value]) => value !== false && value != null)
    .map(([name, value]) => (value === true ? ` ${name}` : ` ${name}="${escapeHtml(value)}"`))
    .join('');
}

/* 標示或取消「目前所在／目前選取」：aria-current 必須有值（空字串會被輔助工具當成 false）
   value 預設 true；頁面連結用 page。CSS 以 [aria-current] 套用選取樣式 */
function toggleCurrent({
  element,
  current,
  value = 'true'
}) {
  if (current) {
    element.setAttribute('aria-current', value);
  } else {
    element.removeAttribute('aria-current');
  }
}

/* ---------- 圖示與插圖 ---------- */

/* 圖示：images/icon/ 資料夾裡的 SVG（Material Symbols 線條風格） */
function icon({ name, size = 24 }) {
  return `<img
      class="icon"
      src="assets/images/icon/${name}.svg"
      width="${size}"
      height="${size}"
      alt=""
      draggable="false">`;
}

/* 手繪插圖：images/art/ 資料夾裡的圖片；衣架另外加上 hanger，用以掛鉤為支點的擺動動畫 */
function illustration({ name, alt = '' }) {
  const hangerClass = name.startsWith('hanger') ? ' hanger' : '';
  return `<img
      class="illustration${hangerClass}"
      src="assets/images/art/${name}.png"
      alt="${escapeHtml(alt)}"
      loading="lazy"
      draggable="false">`;
}

/* 籃子、禮物袋裡的四個色塊（依序：粉、綠、藍、紅） */
const BLOB_COLORS = ['pink', 'green', 'blue', 'red'];

/* 色塊圖片：classPrefix 決定位置與動畫（basket-blob- 為購物車籃子、gift-blob- 為結帳完成禮物袋） */
function blobImages({ count, classPrefix }) {
  const colors = BLOB_COLORS.slice(0, count);
  return [...colors.entries()]
    .map(([index, color]) => `<img
        class="blob ${classPrefix}${index}"
        src="assets/images/art/blob-${color}.png"
        alt=""
        draggable="false">`)
    .join('');
}

/* 購物車插圖：籃子裡的色塊數量跟著商品數量增加（最多 4 個） */
function basket(count) {
  return `<figure
      class="basket"
      aria-hidden="true">
      ${blobImages({ count: Math.min(count, BLOB_COLORS.length), classPrefix: 'basket-blob-' })}
      <img class="frame" src="assets/images/art/basket.png" alt="" draggable="false">
    </figure>`;
}

/* 結帳完成插圖：四個色塊依序掉進禮物袋，之後持續抖動 */
function giftBag() {
  return `<figure
      class="gift-bag"
      aria-hidden="true">
      ${blobImages({ count: BLOB_COLORS.length, classPrefix: 'gift-blob-' })}
      <img class="frame" src="assets/images/art/gift-bag.png" alt="" draggable="false">
    </figure>`;
}

/* ---------- 商品 ---------- */

/* 商品圖片：顯示第一張照片（封面），沒有照片時只顯示灰色底；已售出的商品在圖片下緣疊上「已售出」橫條 */
function productImage(product) {
  const cover = product.images?.[0];
  const picture = cover
    ? `<img
        src="${escapeHtml(cover)}"
        alt="${escapeHtml(product.name)}"
        loading="lazy">`
    : '';
  const soldBanner = product.sold ? '<figcaption class="sold-banner">已售出</figcaption>' : '';
  return `<figure class="product-image">${picture}${soldBanner}</figure>`;
}

/* 商品頁的照片：大圖＋下方縮圖列；只有一張或沒有照片時只顯示大圖
   點縮圖（data-action="showPhoto"）時由 app.js 換掉大圖 */
function gallery(product) {
  const images = product.images ?? [];
  if (images.length < 2) return productImage(product);
  const thumbnails = [...images.entries()]
    .map(([index, source]) => `<button
        type="button"
        class="thumbnail"
        data-action="showPhoto"
        data-src="${escapeHtml(source)}"
        aria-label="第 ${index + 1} 張照片"
        ${index === 0 ? 'aria-current="true"' : ''}>
        <img src="${escapeHtml(source)}" alt="" loading="lazy">
      </button>`)
    .join('');
  return `<div class="gallery">
      ${productImage(product)}
      <div class="thumbnails" role="group" aria-label="商品照片">
        ${thumbnails}
      </div>
    </div>`;
}

/* 商品卡片：點擊卡片進入商品頁 product.html?id=編號；右下角（價格對側）是收藏按鈕
   卡片連結用 ::after 撐滿整張卡片，收藏按鈕疊在上層，兩者才不會巢狀（<a> 裡不能放 <button>）
   isFavorite 為 true 時表示已收藏 */
function productCard({ product, isFavorite = false }) {
  return `<div class="product-card glass">
      <a class="product-card-link" href="${urls.product(product.id)}">
        ${productImage(product)}
        <p>${escapeHtml(product.name)}</p>
      </a>
      <div class="product-card-footer">
        <b>$${product.price}</b>
        <button
          type="button"
          class="card-favorite"
          data-action="toggleFavorite"
          data-id="${product.id}"
          aria-pressed="${isFavorite}"
          aria-label="收藏 ${escapeHtml(product.name)}">
          ${icon({ name: 'favorite', size: 18 })}
        </button>
      </div>
    </div>`;
}

/* 商品列表：首頁、分類、值得一看、我的收藏共用
   emptyText 沒有商品時的文字、emptyArt 空狀態插圖、favorites 已收藏的商品 id（Set） */
function productList({
  products,
  emptyText = '目前沒有商品',
  emptyArt,
  favorites = new Set()
}) {
  if (!products.length) {
    return emptyState({ text: emptyText, art: emptyArt });
  }
  const cards = products
    .map(product => productCard({ product, isFavorite: favorites.has(product.id) }))
    .join('');
  return `<div class="product-grid">${cards}</div>`;
}

/* 購物車、訂單、評論頁的一列商品
   removable 為 true 時（購物車）顯示數量增減與「移除」按鈕 */
function itemRow({ product, removable = false }) {
  const removeButton = removable
    ? `<button
        type="button"
        class="remove-button"
        data-action="removeItem"
        data-id="${product.id}"
        aria-label="從購物車移除 ${escapeHtml(product.name)}">移除</button>`
    : '';
  const qty = product.qty || product.quantity || 1;
  const quantityControls = removable
    ? `<span>
        <button type="button" class="remove-button" data-action="changeQty" data-id="${product.id}" data-delta="-1" aria-label="減少數量" ${qty <= 1 ? 'disabled' : ''}>−</button>
        <span aria-label="數量">${qty}</span>
        <button type="button" class="remove-button" data-action="changeQty" data-id="${product.id}" data-delta="1" aria-label="增加數量" ${qty >= Math.max(1, Number(product.stock) || 1) ? 'disabled' : ''}>＋</button>
      </span>`
    : (qty > 1 ? `<span>× ${qty}</span>` : '');
  return `<div class="item-row glass">
      <a class="item-row-link" href="${urls.product(product.id)}">
        ${productImage(product)}
        <div>
          <p>${escapeHtml(product.name)}</p>
          <b>$${product.price}</b>
        </div>
      </a>
      ${quantityControls}
      ${removeButton}
    </div>`;
}

/* 金額小計列：目前只提供貨到付款 */
function summary(total) {
  return `<div class="summary-row">
      <span>項目總計</span>
      <b>$${total}</b>
    </div>
    <div class="summary-row">
      <span>付款方式</span>
      <span>貨到付款</span>
    </div>`;
}

/* 計算商品總金額（單價 × 數量） */
function totalPrice(products) {
  let total = 0;
  for (const product of products) total += product.price * (product.qty || product.quantity || 1);
  return total;
}

/* ---------- 空狀態 ---------- */

/* 沒有內容時的提示：插圖＋文字＋額外內容（例如按鈕）；art 預設粉色衣架 */
function emptyState({
  text,
  extra = '',
  art = 'hanger-pink'
}) {
  return `<div class="empty-state">
      ${illustration({ name: art })}
      <p>${text}</p>
      ${extra}
    </div>`;
}

/* ---------- 評論 ---------- */

/* 星等（唯讀）：stars 為 1～5，四捨五入顯示；黃色為實際星數，灰色補滿 5 顆 */
function starsStatic(stars) {
  const full = Math.round(stars);
  /* 每顆星是一個空的 <span>，圖片由 CSS 指定：.star 為黃色星星、.star-off 為白色星星 */
  const icons = '<span class="star"></span>'.repeat(full)
    + '<span class="star star-off"></span>'.repeat(5 - full);
  return `<span
      class="static-stars"
      role="img"
      aria-label="${full} 顆星">${icons}</span>`;
}

/* 一則評論：星等、評論者、日期、標籤、內容（星等、標籤、內容都是選填，沒填的不顯示）
   showStars、showName 為 false 時不顯示星等、評論者名稱 */
function reviewCard({
  review,
  showStars = true,
  showName = true
}) {
  const stars = showStars && review.stars ? starsStatic(review.stars) : '';
  const name = showName ? `<span>${escapeHtml(review.name)}</span>` : '';
  const tags = review.tags
    .map(tag => `<span class="tag">${REVIEW_TAGS[tag] ?? escapeHtml(tag)}</span>`)
    .join('');
  return `<div class="review">
      <div class="review-meta">${stars}${name}<span>${escapeHtml(review.date)}</span></div>
      ${tags ? `<div class="tags">${tags}</div>` : ''}
      ${review.comment ? `<p class="review-text">${escapeHtml(review.comment)}</p>` : ''}
    </div>`;
}

/* 評分輸入：五個單選按鈕（選填）；HTML 由 5 排到 1，CSS 用 row-reverse 顯示成 1～5，
   選取或滑過某顆星時，它和左邊的星星一起變黃（利用 ~ 選擇後面的兄弟元素） */
function starInput(productId) {
  const stars = [5, 4, 3, 2, 1]
    .map(value => `<input
        type="radio"
        id="rating-${productId}-${value}"
        name="rating-${productId}"
        value="${value}">
      <label for="rating-${productId}-${value}" aria-label="${value} 顆星"></label>`)
    .join('');
  return `<div
      class="rating-input"
      role="radiogroup"
      aria-label="評分">
      ${stars}
    </div>`;
}

/* 快速標籤（可複選） */
function tagChips(productId) {
  const chips = Object.entries(REVIEW_TAGS)
    .map(([code, text]) => `<label class="chip">
        <input type="checkbox" name="reviewTag-${productId}" value="${code}">${text}
      </label>`)
    .join('');
  return `<div class="chips">${chips}</div>`;
}

/* ---------- 表單 ---------- */

/* 欄位外框：標籤在上；有 iconName 時，圖示放在輸入框左邊
   label 可包含 HTML（例如運送地址後面顯示運送方式的 <span>） */
function fieldBox({
  id,
  label,
  control,
  iconName
}) {
  const body = iconName
    ? `<div class="has-icon">${icon({
        name: iconName,
        size: 34
      })}${control}</div>`
    : control;
  return `<div class="field">
      <label for="${id}">${label}</label>
      ${body}
    </div>`;
}

/* 輸入欄位：attributes 為其他 HTML 屬性（例如 { required: true, placeholder: '…' }） */
function field({
  id,
  label,
  type = 'text',
  attributes = {},
  iconName
}) {
  return fieldBox({
    id,
    label,
    iconName,
    control: `<input
        id="${id}"
        type="${type}"${htmlAttributes(attributes)}>`
  });
}

/* 下拉選單：options 為 [{ value, text }]，placeholder 是未選取時顯示的預設文字（值為空字串） */
function selectBox({
  id,
  options,
  placeholder = '請選擇',
  attributes = { required: true }
}) {
  const optionTags = options
    .map(option => `<option value="${escapeHtml(option.value)}">${escapeHtml(option.text)}</option>`)
    .join('');
  return `<select
      id="${id}"${htmlAttributes(attributes)}>
      <option value="">${placeholder}</option>
      ${optionTags}
    </select>`;
}

/* ---------- 首頁輪播 ---------- */

/* 輪播廣告：banners 為 api.getBanners() 的資料；圓點與箭頭用 data-action="slide" 交給 app.js 處理 */
function carousel(banners) {
  const slides = banners
    .map(banner => `<a
        class="slide"
        href="${escapeHtml(banner.link)}"
        style="--slide-color:${escapeHtml(banner.backgroundColor)}">
        <h2>${escapeHtml(banner.title).replace(/\n/g, '<br>')}</h2>
        <img
          class="slide-image"
          src="${escapeHtml(banner.image)}"
          alt="${escapeHtml(banner.imageAlt)}"
          draggable="false">
      </a>`)
    .join('');
  const dots = [...banners.keys()]
    .map(index => `<button
        type="button"
        data-action="slide"
        data-slide-index="${index}"
        aria-label="第 ${index + 1} 張"></button>`)
    .join('');
  return `<section
      class="carousel"
      aria-roledescription="輪播"
      aria-label="精選活動">
      <div class="slides" tabindex="0">${slides}</div>
      <button
        type="button"
        class="arrow arrow-previous"
        data-action="slide"
        data-offset="-1"
        aria-label="上一張">‹</button>
      <button
        type="button"
        class="arrow arrow-next"
        data-action="slide"
        data-offset="1"
        aria-label="下一張">›</button>
      <div class="dots">${dots}</div>
    </section>`;
}

/* 啟動輪播：圓點同步、鍵盤左右鍵切換、每 5 秒自動播放（滑鼠移入或聚焦時暫停）
   回傳自動播放的計時器，換頁時由 app.js 清除；使用者開啟「減少動態效果」時不自動播放 */
function initCarousel(root) {
  const track = root.querySelector('.slides');
  const dots = [...root.querySelectorAll('.dots button')];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 目前是第幾張（從 0 開始） */
  const currentIndex = () => Math.round(track.scrollLeft / track.clientWidth);

  /* 跳到第 index 張，超出範圍時從頭或從尾繞回 */
  const goTo = index => {
    const target = (index + dots.length) % dots.length;
    track.scrollTo({
      left: target * track.clientWidth,
      behavior: reduceMotion ? 'auto' : 'smooth'
    });
  };

  /* 目前這張的圓點加上 aria-current */
  const syncDots = () => {
    const current = currentIndex();
    for (const [index, dot] of dots.entries()) {
      toggleCurrent({ element: dot, current: index === current });
    }
  };

  /* 掛在元素上，給 app.js 的箭頭與圓點按鈕使用 */
  root.goTo = goTo;
  root.step = offset => goTo(currentIndex() + offset);

  track.addEventListener('scroll', syncDots, { passive: true });
  track.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') root.step(1);
    if (event.key === 'ArrowLeft') root.step(-1);
  });
  syncDots();

  if (reduceMotion) return null;

  /* 滑鼠移入或鍵盤聚焦時暫停自動播放 */
  let paused = false;
  const pause = () => (paused = true);
  const resume = () => (paused = false);
  const pauseEvents = {
    pointerenter: pause,
    pointerleave: resume,
    focusin: pause,
    focusout: resume
  };
  for (const [type, handler] of Object.entries(pauseEvents)) {
    root.addEventListener(type, handler);
  }
  return setInterval(() => !paused && root.step(1), 5000);
}
