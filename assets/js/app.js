/* ==========================================================
   app.js｜狀態、頁面與互動
   每個 HTML 檔都載入這個檔案：放入共用的頁首頁尾，再依 <main data-page="名稱"> 畫出該頁。
   換頁就是開啟另一個 HTML 檔；要帶到下一頁的訊息先存在 sessionStorage。
   1. 狀態         2. 頁面與畫面更新   3. 會員與購物車
   4. 互動事件     5. 表單送出         6. 錯誤處理與提示
   7. 欄位格式與變更  8. 我要賣的照片   9. 頁首選單與啟動

   互動都用「事件委派」：整個頁面只監聽一次，依元素上的標記找處理函式
   - data-action="名稱" 的按鈕 → actions.名稱({ button, event })
   - 表單送出 → forms[表單 id](form)
   - 欄位變更 → changes[欄位 id](field)
   頁面重畫後不用重新綁定事件，新增功能只要在對應的物件裡加一個函式。
   ========================================================== */

/* ---------- 1. 狀態：只存「這次瀏覽」需要的資料，正式資料都透過 api 讀寫 ---------- */
const state = {
  cart: new Map(),       /* 商品 id → 商品資料（含 qty 數量，不超過庫存 stock） */
  favorites: new Set(),  /* 已收藏的商品 id，用來顯示愛心按鈕狀態 */
  loggedIn: false,
  user: null,            /* 登入後由 api 取得的會員資料（不含密碼） */
  notice: '',            /* 畫面更新後要顯示的成功訊息（例如送出評論後回到我的訂單） */
  warning: ''            /* 畫面更新後要顯示的警告（例如購物車商品已售出） */
};

/* 依 id 取得元素 */
const byId = id => document.getElementById(id);

/* 使用者是否開啟「減少動態效果」 */
const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 2. 頁面與畫面更新 ---------- */

/* 放入共用的頁首、頁尾（內容在 pages/common/layout.js，每個 HTML 檔只放空的 <header>、<footer>） */
document.querySelector('.site-header').innerHTML = siteHeader();
document.querySelector('.site-footer').innerHTML = siteFooter();

/* 目前的頁面名稱：寫在 HTML 的 <main id="app" data-page="名稱"> */
const page = byId('app').dataset.page;

/* 目前頁面從網站根目錄算起的網址（含網址參數），例如 pages/shop/category.html?type=women，
   和 urls 的格式相同，用來比對選單連結與登入後返回；根目錄由 HTML 的 <base> 決定 */
const currentUrl = (location.href.split('#')[0].slice(document.baseURI.length) || urls.home);

/* 需要登入才能看的頁面：未登入時轉到登入頁，登入後回到原本的頁面 */
const MEMBER_PAGES = ['cart', 'done', 'profile', 'orders', 'favorites', 'review'];

/* 頁首會員圖示要標示為「目前所在」的頁面 */
const USER_PAGES = ['login', 'register', 'profile', 'orders', 'favorites', 'review'];

let renderId = 0;          /* 每次重畫加 1，用來丟掉過時的結果 */
let carouselTimer = null;  /* 輪播自動播放的計時器 */

/* 把 state 裡還沒顯示的訊息存起來，到下一頁再顯示 */
const MESSAGE_KEY = 'rewear-message';
function saveMessage() {
  try {
    sessionStorage.setItem(
      MESSAGE_KEY,
      JSON.stringify({ notice: state.notice, warning: state.warning })
    );
  } catch {
    /* 無法儲存時略過訊息 */
  }
}

/* 前往另一頁（訊息帶到下一頁） */
function go(url) {
  saveMessage();
  location.href = url;
}

/* 取回上一頁留下的訊息（開啟頁面時呼叫一次） */
function takeMessage() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(MESSAGE_KEY)) ?? {};
    sessionStorage.removeItem(MESSAGE_KEY);
    state.notice = saved.notice ?? '';
    state.warning = saved.warning ?? '';
  } catch {
    /* 資料損壞時當作沒有訊息 */
  }
}

/* 轉到另一頁並取代目前的瀏覽紀錄（按上一頁不會回到這裡）；回傳空字串讓頁面先不顯示內容 */
function redirect(url) {
  location.replace(url);
  return '';
}

/* 前往登入頁，網址帶著目前頁面，登入後回來
   用 replace 取代瀏覽紀錄：在登入頁按上一頁時，不會回到需要登入的頁面又被轉回來 */
function goLogin() {
  saveMessage();
  location.replace(`${urls.login}?next=${encodeURIComponent(currentUrl)}`);
}

/* 登入後要回去的頁面：只接受本站的頁面（index.html 或 pages/資料夾/檔名.html，避免被帶到其他網站），
   沒有時到我的資料 */
function nextUrl() {
  const next = new URLSearchParams(location.search).get('next') ?? '';
  return /^(index|pages\/[a-z]+\/[a-z-]+)\.html(\?[^#]*)?$/.test(next) ? next : urls.profile;
}

/* 畫出目前頁面，並更新選單、會員連結與購物車紅點
   文件頁（認識我們、使用條款…）的內容已經寫在 HTML 裡，沒有對應的 views，不需要畫 */
async function render() {
  if (views[page]) {
    if (MEMBER_PAGES.includes(page) && !state.loggedIn) return goLogin();
    const id = ++renderId;
    let html;
    try {
      html = await views[page]();
    } catch (error) {
      if (id !== renderId) return;
      if (handleAuthError(error)) return;  /* 登入已過期：已轉到登入頁 */
      html = loadErrorPage(error);         /* 其他錯誤：顯示載入失敗與重新整理按鈕 */
    }
    if (id !== renderId) return;  /* 重畫太快時，只顯示最後一次 */

    clearInterval(carouselTimer);
    byId('app').innerHTML = html;
    const carouselElement = document.querySelector('.carousel');
    if (carouselElement) carouselTimer = initCarousel(carouselElement);
    /* 結帳完成：從白色卡片的四周邊緣往外噴彩帶慶祝（confetti.js，沒載入時略過） */
    const doneCard = page === 'done' && document.querySelector('#app .box');
    if (doneCard) window.confetti?.burst({ element: doneCard, from: 'edges', count: 28 });
  }

  /* 上一頁或這次操作留下的訊息 */
  if (state.notice) {
    flash(state.notice);
    state.notice = '';
  }
  if (state.warning) {
    toast(state.warning);
    state.warning = '';
  }

  markCurrentPage();
  byId('userLink').href = state.loggedIn ? urls.profile : urls.login;
  updateBadge();
  scrollToAnchor();
}

/* 網址有 #區塊（例如 index.html#new 新品）時，捲動到該區塊 */
function scrollToAnchor() {
  const anchor = location.hash && byId(location.hash.slice(1));
  if (anchor) anchor.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

/* 標示目前所在頁面（aria-current="page"），CSS 會讓它維持 hover 的底色：
   主選單、頁尾條款連結比對網址；購物車圖示在購物車頁；會員圖示在登入、註冊、會員中心與評論頁 */
function markCurrentPage() {
  for (const link of document.querySelectorAll('.main-nav a, .footer-links a')) {
    toggleCurrent({
      element: link,
      current: link.getAttribute('href') === currentUrl,
      value: 'page'
    });
  }
  toggleCurrent({ element: byId('cartLink'), current: page === 'cart', value: 'page' });
  toggleCurrent({ element: byId('userLink'), current: USER_PAGES.includes(page), value: 'page' });
}

/* 右上角購物車紅點 */
function updateBadge() {
  const count = [...state.cart.values()].reduce((sum, product) => sum + (product.qty || 1), 0);
  byId('cartBadge').hidden = count === 0;
  byId('cartBadge').textContent = count;
}

/* 在頁面的訊息欄（#message）顯示成功訊息 */
function flash(text) {
  const message = byId('message');
  if (message) message.textContent = text;
}

/* ---------- 3. 會員與購物車 ---------- */

/* 載入會員的資料：收藏、購物車（登入成功或開啟網站恢復登入時呼叫） */
async function loadMember(user) {
  state.user = user;
  state.loggedIn = true;
  const favorites = await api.getFavorites();
  state.favorites = new Set(favorites.map(product => product.id));
  await loadCart();
}

/* 登入或註冊成功：載入會員資料，回到原本要去的頁面（網址的 next） */
async function signIn(user) {
  await loadMember(user);
  go(nextUrl());
}

/* 登出或登入過期：清除會員、購物車與收藏 */
function signOut() {
  state.loggedIn = false;
  state.user = null;
  state.cart.clear();
  state.favorites.clear();
  saveCart();
  updateBadge();
}

/* 數量上限：庫存 stock（缺失時 1）；把數量夾在 1..上限 */
function clampQty(product, qty) {
  const limit = Math.max(1, Number(product?.stock) || 1);
  return Math.min(limit, Math.max(1, Number(qty) || 1));
}

/* 購物車存在瀏覽器 localStorage，存 [{ id, qty }]，重新整理後仍保留 */
const CART_KEY = 'rewear-cart';

function saveCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify([...state.cart.values()].map(product => ({ id: product.id, qty: product.qty || 1 }))));
  } catch {
    /* 無法儲存（例如瀏覽器停用儲存空間）時只保留在記憶體 */
  }
}

/* 依商品 id 向後端取得最新資料，已售出或已下架的移除並提示；數量夾在庫存內
   entries 可為 id 陣列（舊格式）或 [{ id, qty }] */
async function syncCart(entries) {
  const items = entries.map(entry => entry && typeof entry === 'object' ? entry : { id: entry, qty: 1 });
  const latest = await Promise.all(items.map(item => api.getProduct(item.id)));
  const available = [];
  const goneNames = [];
  for (const [index, product] of latest.entries()) {
    if (product && !product.sold && product.stock !== 0) {
      product.qty = clampQty(product, items[index].qty);
      available.push(product);
    } else goneNames.push(product?.name ?? state.cart.get(items[index].id)?.name);
  }
  state.cart = new Map(available.map(product => [product.id, product]));
  saveCart();
  updateBadge();
  warnSoldOut(goneNames);
}

/* 讀回購物車：從 localStorage 取得 [{ id, qty }]（相容舊格式 [id, ...]）再同步 */
async function loadCart() {
  let entries = [];
  try {
    entries = JSON.parse(localStorage.getItem(CART_KEY)) ?? [];
  } catch {
    /* 資料損壞時當作空的 */
  }
  await syncCart(Array.isArray(entries) ? entries : []);
}

/* 重新確認購物車（打開購物車頁時呼叫） */
async function refreshCart() {
  await syncCart([...state.cart.values()].map(product => ({ id: product.id, qty: product.qty || 1 })));
}

/* 從購物車移除指定商品（結帳時後端回傳已售出），並留下提示 */
function removeFromCart(ids) {
  const names = ids.map(id => state.cart.get(id)?.name);
  for (const id of ids) state.cart.delete(id);
  saveCart();
  updateBadge();
  warnSoldOut(names);
}

/* 留下「…已售出，已從購物車移除」的提示（畫面更新後以通知顯示） */
function warnSoldOut(names) {
  const known = names.filter(Boolean);
  if (known.length) state.warning = `「${known.join('」「')}」已售出，已從購物車移除`;
}

/* ---------- 4. 互動事件：data-action 的名稱 → 處理函式 ---------- */
const actions = {
  /* 加進購物車／從購物車移除（未登入時跳出提示） */
  async toggleCart({ button }) {
    if (!state.loggedIn) {
      return showTip({ element: button, text: '請先登入會員才能加進購物車' });
    }
    const id = Number(button.dataset.id);
    if (state.cart.has(id)) {
      state.cart.delete(id);
    } else {
      const product = await api.getProduct(id);  /* 加入前再確認一次，避免已被別人買走 */
      if (!product || product.sold || product.stock === 0) {
        state.warning = '這件商品已售出';
        return render();
      }
      /* 商品頁步進器的數量（其他頁面沒有時預設 1），不超過庫存 */
      product.qty = clampQty(product, byId('quantityValue')?.textContent);
      state.cart.set(id, product);
      /* 加入成功：噴彩帶（confetti.js，沒載入時略過） */
      window.confetti?.burst({ element: button });
    }
    saveCart();
    /* 只更新按鈕與紅點（不重畫頁面），按鈕顏色才有過渡動畫 */
    button.setAttribute('aria-pressed', state.cart.has(id));
    updateBadge();
  },

  /* 收藏／取消收藏（商品頁的愛心與商品卡片右下角共用；未登入時跳出提示） */
  async toggleFavorite({ button }) {
    if (!state.loggedIn) {
      return showTip({ element: button, text: '請先登入會員才能收藏' });
    }
    const id = Number(button.dataset.id);
    const on = !state.favorites.has(id);
    await api.setFavorite({ id, on });
    if (on) state.favorites.add(id);
    else state.favorites.delete(id);
    /* 商品頁的收藏按鈕收藏成功：噴彩帶（商品卡片右下角的愛心不噴） */
    if (on && button.classList.contains('favorite-button')) {
      window.confetti?.burst({ element: button });
    }
    /* 同一件商品可能同時出現在商品頁與下方卡片，所有收藏按鈕一起更新 */
    for (const favoriteButton of document.querySelectorAll(`[data-action="toggleFavorite"][data-id="${id}"]`)) {
      favoriteButton.setAttribute('aria-pressed', on);
    }
    if (page === 'favorites') render();  /* 在我的收藏取消收藏時，卡片從列表移除 */
  },

  /* 商品頁步進器增減數量（下限 1、上限庫存），只改顯示，加入購物車時才讀取 */
  detailQty({ button }) {
    const value = byId('quantityValue');
    if (!value) return;
    const stock = Math.max(1, Number(value.dataset.stock) || 1);
    const qty = Math.min(stock, Math.max(1, (Number(value.textContent) || 1) + Number(button.dataset.delta)));
    value.textContent = qty;
    byId('quantityMinus').disabled = qty <= 1;
    byId('quantityPlus').disabled = qty >= stock;
  },

  /* 購物車增減數量（下限 1、上限庫存），重畫更新總計 */
  changeQty({ button }) {
    const product = state.cart.get(Number(button.dataset.id));
    if (!product) return;
    product.qty = clampQty(product, (product.qty || 1) + Number(button.dataset.delta));
    saveCart();
    render();
  },

  /* 從購物車移除商品 */
  removeItem({ button }) {
    state.cart.delete(Number(button.dataset.id));
    saveCart();
    render();
  },

  /* 我的資料：開啟編輯，顯示保存按鈕 */
  editProfile({ button }) {
    for (const input of document.querySelectorAll('#profileForm input')) input.disabled = false;
    byId('profilePassword').placeholder = '輸入新密碼，不修改請留空';
    button.disabled = true;
    byId('profileSave').hidden = false;
    byId('profileName').focus();
  },

  /* 登出：清除會員、購物車與收藏，回到登入頁 */
  async logout() {
    await api.logout();
    signOut();
    go(urls.login);
  },

  /* 我要賣：刪除方框裡目前顯示的那張照片 */
  deletePhoto() {
    URL.revokeObjectURL(sellPhotos[photoIndex].url);
    sellPhotos.splice(photoIndex, 1);
    photoIndex = Math.max(0, Math.min(photoIndex, sellPhotos.length - 1));
    renderPhotos();
    byId('photoInput').focus();
  },

  /* 我要賣：點縮圖，方框改顯示這張 */
  selectPhoto({ button }) {
    photoIndex = Number(button.dataset.index);
    renderPhotos();
  },

  /* 商品頁：點縮圖換大圖 */
  showPhoto({ button }) {
    const galleryElement = button.closest('.gallery');
    galleryElement.querySelector('.product-image img').src = button.dataset.src;
    for (const thumbnail of galleryElement.querySelectorAll('.thumbnail')) {
      toggleCurrent({ element: thumbnail, current: thumbnail === button });
    }
  },

  /* 載入失敗時的「重新整理」 */
  reload() {
    render();
  },

  /* 輪播：data-slide-index 跳到第幾張，data-offset 往前或往後 */
  slide({ button }) {
    const carouselElement = button.closest('.carousel');
    if (button.dataset.slideIndex) carouselElement.goTo(Number(button.dataset.slideIndex));
    else carouselElement.step(Number(button.dataset.offset));
  }
};

/* 點擊：有 data-action 的按鈕交給 actions；摺疊列表的標題改用動畫開關 */
document.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (button) {
    /* Promise.resolve 讓同步與非同步的處理函式都能接住錯誤 */
    Promise.resolve()
      .then(() => actions[button.dataset.action]({ button, event }))
      .catch(error => handleError({ error, element: button }));
    return;
  }
  const summaryElement = event.target.closest('details > summary');
  if (summaryElement) {
    event.preventDefault();
    toggleDetails(summaryElement.parentElement);
  }
});

/* 摺疊列表（details）：展開、收合時高度與透明度平滑過渡 */
function toggleDetails(details) {
  const body = details.querySelector(':scope > :not(summary)');
  if (!body || prefersReducedMotion()) {
    details.open = !details.open;
    return;
  }
  if (details.dataset.animating) return;  /* 動畫進行中不重複觸發 */
  details.dataset.animating = '1';

  const opening = !details.open;
  if (opening) details.open = true;
  const height = `${body.scrollHeight}px`;
  const padding = getComputedStyle(body).paddingBottom;
  const keyframes = opening
    ? { height: ['0px', height], paddingBottom: ['0px', padding], opacity: [0, 1] }
    : { height: [height, '0px'], paddingBottom: [padding, '0px'], opacity: [1, 0] };

  body.style.overflow = 'hidden';
  const animation = body.animate(keyframes, { duration: 300, easing: 'ease' });
  animation.onfinish = () => {
    body.style.overflow = '';
    if (!opening) details.open = false;
    delete details.dataset.animating;
  };
}

/* ---------- 5. 表單送出：表單 id → 處理函式；瀏覽器驗證通過後才會執行 ---------- */
const forms = {
  /* 登入 */
  async loginForm() {
    const user = await api.login({
      account: byId('loginAccount').value,
      password: byId('loginPassword').value
    });
    await signIn(user);
  },

  /* 註冊後直接登入 */
  async registerForm() {
    const user = await api.register({
      name: byId('registerName').value,
      email: byId('registerEmail').value,
      phone: byId('registerPhone').value,
      password: byId('registerPassword').value
    });
    await signIn(user);
  },

  /* 保存我的資料：密碼有填才送出 */
  async profileForm() {
    const changes = {
      name: byId('profileName').value,
      email: byId('profileEmail').value,
      phone: byId('profilePhone').value
    };
    if (byId('profilePassword').value) changes.password = byId('profilePassword').value;
    state.user = await api.updateUser(changes);
    await render();
    flash('資料已保存');
  },

  /* 結帳：建立訂單、清空購物車，前往結帳完成頁（網址帶訂單編號）；
     有商品被別人先買走時，移除後留在購物車 */
  async checkoutForm() {
    let order;
    try {
      order = await api.createOrder({
        items: [...state.cart.values()].map(product => ({ id: product.id, quantity: product.qty || 1 })),
        shipping: byId('shippingMethod').value,
        address: byId('shippingAddress').value
      });
    } catch (error) {
      if (error.code !== 'SOLD_OUT') throw error;
      removeFromCart(error.data.soldIds ?? []);
      return render();
    }
    state.cart.clear();
    saveCart();
    go(urls.done(order.id));
  },

  /* 送出評論：收集每件商品的星等、標籤與文字（都是選填，完全沒填的商品不送出），
     完成後回到我的訂單並顯示感謝訊息 */
  async reviewForm(form) {
    const items = [...form.querySelectorAll('[data-product-id]')]
      .map(section => {
        const id = Number(section.dataset.productId);
        const star = section.querySelector(`[name="rating-${id}"]:checked`);
        return {
          id,
          stars: star ? Number(star.value) : null,
          tags: [...section.querySelectorAll(`[name="reviewTag-${id}"]:checked`)].map(checkbox => checkbox.value),
          comment: byId(`reviewComment-${id}`).value.trim()
        };
      })
      .filter(item => item.stars || item.tags.length || item.comment);
    await api.submitReview({ orderId: form.dataset.orderId, items });
    state.notice = '感謝你的評論！';
    go(urls.orders);
  },

  /* 送出上架申請，清空表單與照片 */
  async sellForm(form) {
    const item = {
      name: byId('sellName').value,
      price: Number(byId('sellPrice').value),
      category: byId('sellCategory').value,
      condition: byId('sellCondition').value,
      description: byId('sellDescription').value,
      photos: sellPhotos.map(photo => photo.file)
    };
    await api.submitItem(item);
    form.reset();
    clearPhotos();
    renderPhotos();
    flash(`「${item.name}」已送出上架申請，請把商品寄到指定地址`);
  }
};

/* 表單送出：送出中不重複送出；錯誤有 field 時，提示指向該欄位（例如信箱已註冊） */
document.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target;
  const handler = forms[form.id];
  if (!handler) return;
  const submitButton = form.querySelector('[type="submit"]');
  if (submitButton?.dataset.busy) return;
  if (submitButton) submitButton.dataset.busy = '1';
  Promise.resolve()
    .then(() => handler(form))
    .catch(error => handleError({
      error,
      element: (error.field && form.querySelector(`[data-field="${error.field}"]`)) || submitButton
    }))
    .finally(() => submitButton && delete submitButton.dataset.busy);
});

/* ---------- 6. 錯誤處理與提示：所有 api 錯誤都在這裡統一顯示 ---------- */

/* 登入過期（401）：清除會員資料，轉到登入頁（網址帶著目前頁面，登入後回來）；有處理時回傳 true
   帳密錯誤（AUTH_FAILED）也是 401，但那是登入失敗，不是過期，交給一般錯誤處理 */
function handleAuthError(error) {
  const expired = error instanceof ApiError && error.status === 401 && error.code !== 'AUTH_FAILED';
  if (!expired) return false;
  signOut();
  state.warning = '登入已過期，請重新登入';
  goLogin();
  return true;
}

/* 顯示錯誤：element 為要指向的元素（按鈕或欄位），有元素時用提示框，沒有時用畫面上方的通知 */
function handleError({ error, element }) {
  if (handleAuthError(error)) return;
  if (!(error instanceof ApiError)) console.error(error);  /* 程式錯誤：留在主控台方便除錯 */
  const text = error instanceof ApiError ? error.message : '發生錯誤，請稍後再試';
  if (element && document.contains(element)) {
    showTip({ element, text });
  } else {
    toast(text);
  }
}

/* 頁面資料載入失敗時顯示的內容 */
function loadErrorPage(error) {
  if (!(error instanceof ApiError)) console.error(error);
  const text = error instanceof ApiError ? error.message : '資料載入失敗，請稍後再試';
  return `<div class="box glass narrow">
      ${emptyState({
        text: escapeHtml(text),
        art: 'hanger-blue',
        extra: `<button
          type="button"
          class="button"
          data-action="reload">重新整理</button>`
      })}
    </div>`;
}

/* 建立固定在畫面上的提示元素（預設隱藏） */
function createAlertBox(className) {
  const box = document.createElement('div');
  box.className = className;
  box.setAttribute('role', 'alert');
  box.hidden = true;
  document.body.append(box);
  return box;
}

/* 提示內容：警告圖示＋文字 */
const alertContent = text => `${icon({ name: 'release_alert' })}<span>${escapeHtml(text)}</span>`;

/* 畫面上方的通知（沒有指向的元素時使用，例如商品已售出），4 秒後自動消失 */
const toastBox = createAlertBox('toast');
let toastTimer = null;
function toast(text) {
  toastBox.innerHTML = alertContent(text);
  toastBox.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastBox.hidden = true), 4000);
}

/* 提示框：取代瀏覽器內建的驗證泡泡，箭頭指向目標元素 */
const tipBox = createAlertBox('tooltip');

/* 依欄位的驗證狀態產生提示文字：必填 → data-error 自訂文字 → 格式錯誤 → 瀏覽器預設文字（去掉標點） */
function validationText(input) {
  const validity = input.validity;
  if (validity.valueMissing) {
    if (input.type === 'file') return '請上傳商品圖片';
    if (input.tagName === 'SELECT' || input.type === 'radio') return '請選擇一個項目';
    return '請填寫這個欄位';
  }
  if (input.dataset.error) return input.dataset.error;
  if (validity.typeMismatch) return input.type === 'email' ? '請輸入正確的電子信箱' : '格式不正確';
  return input.validationMessage.replace(/[。，,.]/g, '');
}

/* 顯示提示框：element 為要指向的元素，text 省略時依欄位的驗證狀態產生文字 */
function showTip({
  element,
  text = validationText(element)
}) {
  tipBox.innerHTML = alertContent(text);
  /* 檔案欄位、星等單選按鈕是隱藏的，提示改為指向外層的方框 */
  const target = element.closest('.photo-drop, .rating-input') ?? element;
  const rect = target.getBoundingClientRect();
  tipBox.style.left = `${rect.left + scrollX}px`;
  tipBox.style.top = `${rect.bottom + scrollY + 10}px`;
  tipBox.hidden = false;
  element.focus();
}

/* 隱藏提示框：開始輸入、點擊或改變視窗大小時 */
const hideTip = () => (tipBox.hidden = true);
for (const type of ['input', 'change', 'click']) {
  document.addEventListener(type, hideTip, true);
}
addEventListener('resize', hideTip);

/* 瀏覽器驗證失敗：不顯示內建泡泡，同一次送出只提示第一個未填寫的欄位
   invalid 事件不會冒泡，所以在捕獲階段（第三個參數 true）監聽 */
let tipShown = false;
document.addEventListener(
  'invalid',
  event => {
    event.preventDefault();
    if (tipShown) return;
    tipShown = true;
    requestAnimationFrame(() => (tipShown = false));
    showTip({ element: event.target });
  },
  true
);

/* ---------- 7. 欄位格式與變更 ---------- */

/* 手機號碼：只留數字（最多 10 碼），依 4-3-3 位數加上連字號（0912-345-678） */
function formatPhone(value) {
  const digits = value.replace(/\D/g, '');
  const groups = digits.match(/^(\d{0,4})(\d{0,3})(\d{0,3})/).slice(1);
  return groups.filter(Boolean).join('-');
}

/* 電子信箱：去掉空白並轉成小寫 */
function formatEmail(value) {
  return value.replace(/\s/g, '').toLowerCase();
}

/* 有 data-format 的欄位自動整理格式：
   手機號碼在輸入時整理；電子信箱的游標位置無法控制，改在離開欄位時整理（送出前一定會觸發） */
const FORMATTERS = { input: { phone: formatPhone }, change: { email: formatEmail } };
for (const [type, formatters] of Object.entries(FORMATTERS)) {
  document.addEventListener(type, event => {
    const format = formatters[event.target.dataset.format];
    if (!format) return;
    const value = format(event.target.value);
    if (value !== event.target.value) event.target.value = value;
  });
}

/* 欄位變更：欄位 id → 處理函式 */
const changes = {
  /* 購物車：選擇運送方式後，地址標籤顯示選取的方式，並換成對應的提示文字 */
  shippingMethod(select) {
    const option = shippingOption(select.value);
    byId('shippingMethodText').textContent = option ? `：${option.text}` : '';
    byId('shippingAddress').placeholder = option?.hint ?? '請先選擇運送方式';
  },

  /* 我要賣：選擇照片後加入清單（可多選、可分次加入，最多 SELL_MAX_PHOTOS 張），方框顯示新加入的第一張 */
  photoInput(input) {
    const files = [...input.files];
    input.value = '';  /* 清空欄位，同一張照片刪除後還能再選一次 */
    if (!files.length) return;
    const room = SELL_MAX_PHOTOS - sellPhotos.length;
    if (files.length > room) toast(`最多只能上傳 ${SELL_MAX_PHOTOS} 張照片`);
    const added = files
      .slice(0, Math.max(room, 0))
      .map(file => ({ file, url: URL.createObjectURL(file) }));
    if (!added.length) return;
    photoIndex = sellPhotos.length;
    sellPhotos.push(...added);
    renderPhotos();
  }
};
document.addEventListener('change', event => changes[event.target.id]?.(event.target));

/* ---------- 8. 我要賣的照片：清單存在這裡（檔案欄位每次選完就清空，才能分次加入） ---------- */
let sellPhotos = [];  /* [{ file, url }]，url 為預覽用的暫存網址 */
let photoIndex = 0;   /* 方框目前顯示第幾張 */

/* 清空照片清單並釋放暫存網址 */
function clearPhotos() {
  for (const photo of sellPhotos) URL.revokeObjectURL(photo.url);
  sellPhotos = [];
  photoIndex = 0;
}

/* 依照片清單更新方框、刪除按鈕、縮圖列與張數說明 */
function renderPhotos() {
  const drop = byId('photoDrop');
  const hasPhotos = sellPhotos.length > 0;

  /* 方框：顯示目前這張，沒有照片時顯示上傳提示 */
  drop.querySelector('.preview')?.remove();
  if (hasPhotos) {
    const preview = new Image();
    preview.className = 'preview';
    preview.alt = `上傳的商品圖片 ${photoIndex + 1}`;
    preview.src = sellPhotos[photoIndex].url;
    drop.prepend(preview);
  }
  for (const hint of drop.querySelectorAll('.icon, span')) hint.hidden = hasPhotos;
  byId('photoDelete').hidden = !hasPhotos;
  byId('photoInput').required = !hasPhotos;  /* 至少一張：沒有照片時欄位必填，送出按鈕維持灰色 */

  /* 縮圖列：每張照片一格，還沒滿時最後一格是「再加入照片」 */
  const thumbnails = [...sellPhotos.entries()]
    .map(([index, photo]) => `<button
        type="button"
        class="thumbnail"
        data-action="selectPhoto"
        data-index="${index}"
        aria-label="第 ${index + 1} 張照片"
        ${index === photoIndex ? 'aria-current="true"' : ''}>
        <img src="${photo.url}" alt="">
      </button>`)
    .join('');
  const addTile = sellPhotos.length < SELL_MAX_PHOTOS
    ? `<label
        class="thumbnail add"
        for="photoInput"
        aria-label="再加入照片">
        ${icon({ name: 'add_photo', size: 26 })}
      </label>`
    : '';
  const strip = byId('photoStrip');
  strip.hidden = !hasPhotos;
  strip.innerHTML = thumbnails + addTile;

  byId('photoCount').hidden = !hasPhotos;
  byId('photoCount').textContent = `已選 ${sellPhotos.length}／${SELL_MAX_PHOTOS} 張`;
}

/* ---------- 9. 頁首選單與啟動 ---------- */

/* 手機版選單：按鈕開關，按 Esc 後收起 */
const menuButton = byId('menuButton');
function setMenu(open) {
  menuButton.setAttribute('aria-expanded', open);
  document.body.classList.toggle('menu-open', open);
}
menuButton.addEventListener(
  'click',
  () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true')
);
addEventListener('keydown', event => event.key === 'Escape' && setMenu(false));

/* 同一頁內換到 #區塊（例如在首頁點「每週新品」廣告）：收起手機選單並捲動過去 */
addEventListener('hashchange', () => {
  setMenu(false);
  scrollToAnchor();
});

/* 開啟頁面：取回上一頁的訊息，向後端確認是否已登入（恢復登入、收藏與購物車），再畫出頁面 */
(async () => {
  takeMessage();
  try {
    const user = await api.getMe();
    if (user) await loadMember(user);
  } catch (error) {
    console.error(error);  /* 無法確認時當作未登入，網站仍可瀏覽 */
  }
  render();
})();
