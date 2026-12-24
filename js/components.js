/* ==========================================================
   components.js｜可重複使用的畫面元件
   每個元件都是「傳入資料 → 回傳 HTML 字串」的函式，
   任何頁面都能直接呼叫，資料來源換成後端也不受影響。
   ========================================================== */

/* 分類代碼對照 */
const CATEGORIES = { men: '男裝', women: '女裝', kids: '童裝' };

/* 跳脫特殊字元，避免後端資料被當成 HTML 執行 */
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* 圖示：images/icon/ 資料夾裡的 SVG（Material Symbols 線條風格），例如 icon('favorite', 24) */
function icon(name, size = 24) {
  return `<img class="icon" src="images/icon/${name}.svg" width="${size}" height="${size}" alt="" draggable="false">`;
}

/* 手繪插圖：images/art/ 資料夾裡的圖片；衣架另外加上 hanger，用不同的晃動方式 */
function illust(name, alt = '') {
  const type = name.startsWith('hanger') ? ' hanger' : '';
  return `<img class="illust${type}" src="images/art/${name}.png" alt="${alt}" loading="lazy" draggable="false">`;
}

/* 購物車插圖：籃子裡的色塊數量跟著商品數量增加（最多 4 個） */
function basket(count) {
  const blobs = ['pink', 'green', 'blue', 'red'].slice(0, Math.min(count, 4));
  return `<figure class="basket" aria-hidden="true">
      ${blobs.map((c, i) => `<img class="blob b${i}" src="images/art/blob-${c}.png" alt="" draggable="false">`).join('')}
      <img class="frame" src="images/art/basket.png" alt="" draggable="false">
    </figure>`;
}

/* 結帳完成插圖：色塊依序掉進禮物袋，之後持續抖動 */
function giftBag() {
  const blobs = ['pink', 'green', 'blue', 'red'];
  return `<figure class="giftbag" aria-hidden="true">
      ${blobs.map((c, i) => `<img class="blob g${i}" src="images/art/blob-${c}.png" alt="" draggable="false">`).join('')}
      <img class="frame" src="images/art/gift-bag.png" alt="" draggable="false">
    </figure>`;
}

/* 衣服示意圖（沒有商品照片時使用）：shape 為 coat 或 tee */
function garment(shape, color) {
  const body = shape === 'coat'
    ? `<path d="M44 14h32l26 14 8 72H88l-2-44v62H34V56l-2 44H10l8-72Z" fill="${color}"/>
       <path d="M44 14l16 34 16-34M60 48v70" class="seam"/>`
    : `<path d="M42 18c4 8 32 8 36 0l30 14-10 24-14-6v58H36V50l-14 6-10-24Z" fill="${color}"/>
       <path d="M42 18c4 10 32 10 36 0" class="seam"/>`;
  return `<svg class="garment" viewBox="0 0 120 120" aria-hidden="true">${body}</svg>`;
}

/* 商品圖片：有照片顯示照片，沒有就顯示示意圖 */
function productImage(p) {
  return `<figure class="pic">${p.image
    ? `<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">`
    : garment(p.shape, p.color)}</figure>`;
}

/* 商品卡片：點擊進入商品頁 #product-編號 */
function productCard(p) {
  return `<a class="item glass" href="#product-${p.id}">
      ${productImage(p)}
      <p>${esc(p.name)}</p>
      <b>$${p.price}</b>
    </a>`;
}

/* 商品列表：首頁、分類、值得一看、我的收藏都共用 */
function productList(list, emptyText = '目前沒有商品', art) {
  return list.length
    ? `<div class="grid">${list.map(productCard).join('')}</div>`
    : emptyState(emptyText, '', art);
}

/* 沒有內容時的提示：衣架插圖＋文字；art 可指定插圖，預設粉色衣架 */
function emptyState(text, extra = '', art = 'hanger-pink') {
  return `<div class="empty">${illust(art)}<p>${text}</p>${extra}</div>`;
}

/* 購物車／訂單的一列商品；二手衣每件只有一個，所以不顯示數量
   removable 為 true 時（購物車）顯示「移除」按鈕 */
function itemRow(p, removable = false) {
  const remove = removable
    ? `<button type="button" class="remove" data-action="remove" data-id="${p.id}" aria-label="從購物車移除 ${esc(p.name)}">移除</button>`
    : '';
  return `<div class="row glass">
      <a class="row-link" href="#product-${p.id}">${productImage(p)}<div><p>${esc(p.name)}</p><b>$${p.price}</b></div></a>
      ${remove}
    </div>`;
}

/* 金額小計列：目前只提供貨到付款 */
function summary(total) {
  return `<div class="sum"><span>項目總計</span><b>$${total}</b></div>
          <div class="sum"><span>付款方式</span><span>貨到付款</span></div>`;
}

/* 表單欄位：[id, 標籤, type, 其他屬性, 圖示名稱] */
function field([id, label, type = 'text', attrs = '', iconName]) {
  return fieldBox(id, label, `<input id="${id}" type="${type}" ${attrs}>`, iconName);
}

/* 欄位外框：標籤在上；有圖示時，圖示放在輸入框左邊 */
function fieldBox(id, label, control, iconName) {
  const body = iconName ? `<div class="has-icon">${icon(iconName, 34)}${control}</div>` : control;
  return `<div class="field"><label for="${id}">${label}</label>${body}</div>`;
}

/* 下拉選單：options 為 [[值, 文字], ...]，placeholder 是未選取時顯示的預設文字 */
function selectBox(id, options, placeholder = '請選擇', attrs = 'required') {
  return `<select id="${id}" ${attrs}><option value="">${placeholder}</option>${options.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>`;
}

/* 輪播廣告：banners 為 api.getBanners() 的資料；圓點與箭頭用 data-action="slide" 交給 app.js 處理 */
function carousel(banners) {
  const slides = banners.map(b => `
    <a class="slide" href="${esc(b.link)}" style="--bg:${esc(b.bg)}">
      <h2>${esc(b.title).replace(/\n/g, '<br>')}</h2>
      ${garment(b.shape, b.color)}
    </a>`).join('');
  const dots = banners.map((_, i) => `<button type="button" data-action="slide" data-to="${i}" aria-label="第 ${i + 1} 張"></button>`).join('');
  return `<section class="carousel" aria-roledescription="輪播" aria-label="精選活動">
      <div class="slides" tabindex="0">${slides}</div>
      <button type="button" class="arrow prev" data-action="slide" data-step="-1" aria-label="上一張">‹</button>
      <button type="button" class="arrow next" data-action="slide" data-step="1" aria-label="下一張">›</button>
      <div class="dots">${dots}</div>
    </section>`;
}

/* 啟動輪播：圓點同步、鍵盤左右鍵切換、自動播放（滑鼠移入或聚焦時暫停）
   回傳自動播放的計時器，換頁時由 app.js 清除；使用者開啟減少動態效果時不自動播放 */
function initCarousel(root) {
  const track = root.querySelector('.slides');
  const dots = [...root.querySelectorAll('.dots button')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* 目前是第幾張 */
  const index = () => Math.round(track.scrollLeft / track.clientWidth);

  /* 跳到第 i 張，超出範圍時從頭或從尾繞回 */
  const goTo = i => {
    const n = (i + dots.length) % dots.length;
    track.scrollTo({ left: n * track.clientWidth, behavior: calm ? 'auto' : 'smooth' });
  };
  /* 目前這張的圓點加上 aria-current */
  const sync = () => dots.forEach((d, i) => d.toggleAttribute('aria-current', i === index()));

  /* 掛在元素上，給 app.js 的箭頭與圓點按鈕使用 */
  root.goTo = goTo;
  root.step = s => goTo(index() + s);
  track.addEventListener('scroll', sync, { passive: true });
  track.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') root.step(1);
    if (e.key === 'ArrowLeft') root.step(-1);
  });
  sync();

  if (calm) return null;
  let paused = false;
  root.addEventListener('pointerenter', () => paused = true);
  root.addEventListener('pointerleave', () => paused = false);
  root.addEventListener('focusin', () => paused = true);
  root.addEventListener('focusout', () => paused = false);
  return setInterval(() => !paused && root.step(1), 5000);
}
