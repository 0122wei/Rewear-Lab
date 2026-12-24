/* ==========================================================
   app.js｜頁面邏輯
   1. 狀態  2. 頁面  3. 路由  4. 互動事件
   ========================================================== */

/* ---------- 1. 狀態：只存「這次瀏覽」需要的資料，正式資料都透過 api 讀寫 ---------- */
const state = {
  cart: new Map(),       /* 商品 id → product：購物車只在前端，結帳時才送給後端（二手衣每件只有一個） */
  favorites: new Set(),  /* 已收藏的商品 id，用來顯示愛心按鈕狀態 */
  loggedIn: false,
  user: null,            /* 登入後由 api 取得的會員資料（不含密碼） */
  lastOrder: null        /* 最近一次結帳的訂單，給結帳完成頁使用 */
};

/* 依 id 取得元素的簡寫 */
const $ = id => document.getElementById(id);

/* 手機號碼欄位：格式 0912-345-678，輸入時自動加上連字號 */
const PHONE_ATTRS = 'inputmode="numeric" maxlength="12" placeholder="0912-345-678" pattern="09[0-9]{2}-[0-9]{3}-[0-9]{3}" data-format="phone" data-error="請輸入正確的手機號碼，例如 0912-345-678"';
const formatPhone = value => {
  const d = value.replace(/\D/g, '').slice(0, 10);
  return [d.slice(0, 4), d.slice(4, 7), d.slice(7)].filter(Boolean).join('-');
};

/* 電子信箱欄位：格式 name@example.com，輸入時自動去掉空白並轉成小寫 */
const EMAIL_ATTRS = 'inputmode="email" maxlength="100" placeholder="name@example.com" pattern="[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}" data-format="email" data-error="請輸入正確的電子信箱，例如 name@example.com"';
const formatEmail = value => value.replace(/\s/g, '').toLowerCase();

/* 運送方式：選項與對應的地址提示 */
const SHIPPING = [['home', '宅配'], ['store', '超商']];
const SHIPPING_TEXT = Object.fromEntries(SHIPPING);
const SHIPPING_HINT = { home: '請輸入收件地址', store: '請輸入超商門市名稱或地址' };
/* 計算商品總金額、購物車件數 */
const totalOf = items => items.reduce((sum, p) => sum + p.price, 0);
const cartCount = () => state.cart.size;

/* ---------- 2. 頁面：每個函式回傳該頁的 HTML ---------- */
const views = {
  /* 首頁：輪播廣告、分類入口、新品 */
  async home() {
    const [banners, list] = await Promise.all([api.getBanners(), api.getProducts({ limit: 4 })]);
    return `${carousel(banners)}
      <nav class="cats" aria-label="商品分類">
        ${Object.entries(CATEGORIES).map(([k, v]) => `<a class="glass" href="#${k}">${v}</a>`).join('')}
      </nav>
      <h2 class="h" id="new">新品</h2>${productList(list)}`;
  },

  /* 分類頁：男裝、女裝、童裝共用，cat 為分類代碼 */
  async category(cat) {
    const list = await api.getProducts({ category: cat });
    return `<h1 class="title">${CATEGORIES[cat]}</h1>${productList(list)}`;
  },

  /* 商品頁：圖片與價格、加進購物車與收藏、摺疊的商品資訊與評論、值得一看 */
  async product(id) {
    const p = await api.getProduct(id);
    if (!p) return `<p class="empty">找不到這件商品</p>`;
    const [related, stars] = await Promise.all([api.getProducts({ exclude: p.id, limit: 4 }), api.getRating(p.id)]);
    const inCart = state.cart.has(p.id);
    const isFav = state.favorites.has(p.id);
    return `<article class="box glass">
        <div class="prod">
          ${productImage(p)}
          <div>
            <h1>${esc(p.name)}</h1>
            <span class="size">${esc(p.size)}</span>
            <p class="price">$${p.price}</p>
            <div class="acts">
              <button type="button" class="add-cart" data-action="cart" data-id="${p.id}" aria-pressed="${inCart}">
                ${icon('add_shopping_cart', 32)}<span>加進購物車</span>
              </button>
              <button type="button" class="heart" data-action="fav" data-id="${p.id}" aria-pressed="${isFav}" aria-label="收藏">
                ${icon('favorite', 34)}
              </button>
            </div>
          </div>
        </div>
        <details open><summary>商品資訊${icon('arrow_down')}</summary><p>${esc(p.desc)}<br>分類：${CATEGORIES[p.category]}　尺寸：${esc(p.size)}</p></details>
        <details open>
          <summary>評論
            <span class="stars" role="group" aria-label="評分">
              ${[1, 2, 3, 4, 5].map(n => `<button type="button" data-action="rate" data-id="${p.id}" data-star="${n}" class="${n <= stars ? 'on' : ''}" aria-label="${n} 顆星">★</button>`).join('')}
            </span>${icon('arrow_down')}
          </summary>
          <p>${stars ? `你給了 ${stars} 顆星，謝謝你的評價！` : '點選星星為這件商品評分。'}</p>
        </details>
      </article>
      <h2 class="h">值得一看</h2>${productList(related)}`;
  },

  /* 購物車：左邊商品列，右邊結帳表單；購物車是空的時整組欄位停用 */
  cart() {
    const items = [...state.cart.values()];
    return `<div class="cart">
        <div>${items.length
          ? items.map(i => itemRow(i, true)).join('')
          : `<div class="box glass">${emptyState('購物車是空的', '<a class="btn" href="#home">去逛逛</a>')}</div>`}</div>
        <form class="box glass" id="checkout">
          <h1 class="title">購物車</h1>
          ${basket(cartCount())}
          ${summary(totalOf(items))}<hr>
          <fieldset ${items.length ? '' : 'disabled'}>
            ${fieldBox('ship', '運送方式', selectBox('ship', SHIPPING))}
            ${field(['addr', '運送地址<span id="shipText"></span>', 'text', 'required placeholder="請先選擇運送方式"'])}
            <button class="btn wide">結帳</button>
          </fieldset>
          <p class="msg" id="msg"></p>
        </form>
      </div>`;
  },

  /* 會員登入 */
  login() {
    return authCard('會員登入', 'loginForm', [
      ['acc', '電子信箱/電話', 'text', 'required autocomplete="username"'],
      ['pw', '密碼', 'password', 'required autocomplete="current-password"']
    ], '登入', ['jacket-green', 'tee-blue', 'pants-red', 'cardigan-pink'],
    '<p class="center small">還不是會員？<a href="#register">立即註冊</a></p>');
  },

  /* 會員註冊：電話、電子信箱使用共用格式設定 */
  register() {
    return authCard('會員註冊', 'regForm', [
      ['rn', '名稱', 'text', 'required autocomplete="name"'],
      ['re', '電子信箱', 'email', `required autocomplete="email" ${EMAIL_ATTRS}`],
      ['rp', '電話', 'tel', `required autocomplete="tel" ${PHONE_ATTRS}`],
      ['rw', '密碼', 'password', 'required autocomplete="new-password"']
    ], '完成註冊並登入', ['hanger-red', 'bag', 'tee-blue', 'hanger-green']);
  },

  /* 會員中心：我的資料（平常唯讀，按「編輯」後才能修改） */
  profile() {
    /* 密碼不從後端取回，也不顯示；留空代表不修改 */
    const fields = [
      ['name', '名稱', 'text', 'required'],
      ['email', '電子信箱', 'email', `required ${EMAIL_ATTRS}`],
      ['phone', '電話', 'tel', `required ${PHONE_ATTRS}`],
      ['password', '密碼', 'password', 'placeholder="••••••••" autocomplete="new-password"']
    ];
    return account('profile', `
      <form class="me" id="meForm">
        <div>${fields.map(([k, l, t, a]) => field([`me-${k}`, l, t, `${a} value="${esc(state.user[k] ?? '')}" readonly`])).join('')}</div>
        <div class="me-btns">
          <button type="button" class="btn square" data-action="edit">${icon('edit', 20)}編輯</button>
          <button class="btn square" id="save" hidden>${icon('done', 20)}保存</button>
        </div>
      </form>
      <p class="msg" id="msg"></p>`);
  },

  /* 會員中心：我的訂單 */
  async orders() {
    const orders = await api.getOrders();
    return account('orders', orders.length
      ? orders.map(o => `<div class="order">
          <div>${o.items.map(i => itemRow(i)).join('')}</div>
          <div><p class="meta">訂單編號：${esc(o.id)}</p>${summary(totalOf(o.items))}<hr><p>運送地址：${SHIPPING_TEXT[o.ship] ?? ''}</p><p>${esc(o.addr)}</p></div>
        </div>`).join('')
      : emptyState('目前沒有訂單', '', 'hanger-blue'));
  },

  /* 會員中心：我的收藏 */
  async favorites() {
    return account('favorites', productList(await api.getFavorites(), '還沒有收藏的商品，到商品頁按下愛心就會出現在這裡。', 'hanger-red'));
  },

  /* 我要賣：上傳圖片、商品名稱、價格、分類與說明 */
  sell() {
    return `<form class="box glass narrow" id="sellForm">
        <h1 class="title">我要賣</h1>
        <div class="sell">
          <label class="drop" for="photo" id="drop">
            ${icon('add_photo', 64)}
            <span>上傳圖片</span>
            <input id="photo" type="file" accept="image/*">
          </label>
          <div>
            ${field(['sname', '商品名稱', 'text', 'required'])}
            ${field(['sprice', '價格', 'text', 'required inputmode="numeric" pattern="[0-9]+" placeholder="例如 290" data-error="請輸入數字"', 'attach_money'])}
            ${fieldBox('scat', '分類', selectBox('scat', Object.entries(CATEGORIES)), 'label')}
          </div>
        </div>
        <div class="field"><label for="sdesc">商品說明</label><textarea id="sdesc" rows="4"></textarea></div>
        <p class="warn">商品需寄送到以下地址（桃園市中壢區中北路 200 號），經我們清洗整理後才會上架</p>
        <p class="center"><button class="btn">上傳</button></p>
        <p class="msg" id="msg"></p>
      </form>`;
  },

  /* 結帳完成：顯示最近一次的訂單編號；直接開啟網址且沒有訂單時顯示首頁 */
  done() {
    const order = state.lastOrder;
    if (!order) return views.home();
    return `<div class="box glass narrow">
        <h1 class="title">結帳完成</h1>
        <div class="done">
          ${giftBag()}
          <div>
            <dl class="done-info">
              <div><dt>訂單編號：</dt><dd>${esc(order.id)}</dd></div>
              <div><dt>付款方式：</dt><dd>${esc(order.payment)}</dd></div>
            </dl>
            <a class="btn wide" href="#home">繼續逛逛</a>
          </div>
        </div>
      </div>`;
  },

  /* 使用條款、隱私權政策 */
  terms() {
    return docPage('tpl-terms');
  },

  privacy() {
    return docPage('tpl-privacy');
  },

  /* 認識我們 */
  about() {
    return `<article class="doc">
        <h1 class="title">認識我們</h1>
        <p>續衣所 ReWear Lab 是一個二手衣循環平台。你可以把不再穿的衣服寄給我們，經過清洗整理後重新上架，讓好衣服找到下一位主人。</p>
      </article>`;
  }
};

/* 文件頁（使用條款、隱私權政策）：內容寫在 index.html 的 <template>，版面和「認識我們」一致，最下方有「確定」回到首頁 */
function docPage(templateId) {
  return `<article class="doc">
      ${$(templateId).innerHTML}
      <p class="doc-end"><a class="btn" href="#home">確定</a></p>
    </article>`;
}

/* 登入、註冊共用的卡片版型：表單＋右側四張插圖 */
function authCard(title, id, fields, submit, art, extra = '') {
  return `<div class="box glass narrow">
      <h1 class="title">${title}</h1>
      <div class="split">
        <form class="form" id="${id}">${fields.map(field).join('')}<button class="btn wide">${submit}</button>${extra}</form>
        <div class="art" aria-hidden="true">${art.map(name => illust(name)).join('')}</div>
      </div>
    </div>`;
}

/* 會員中心共用的外框與分頁 */
function account(tab, body) {
  const tabs = [['profile', '我的資料'], ['orders', '我的訂單'], ['favorites', '我的收藏']];
  const fill = tab !== 'profile'; /* 「我的資料」固定高度；其他分頁最小高度與它相同 */
  return `<div class="box glass ${fill ? 'account' : 'account-profile'}">
      <div class="hello"><h1>Hello　${esc(state.user.name)}</h1><button type="button" class="out" data-action="logout">${icon('logout', 18)}登出</button></div>
      <nav class="tabs" aria-label="會員中心">
        ${tabs.map(([k, v]) => `<a href="#${k}" ${k === tab ? 'aria-current="page"' : ''}>${v}</a>`).join('')}
      </nav>
      ${fill ? `<div class="account-body">${body}</div>` : body}
    </div>`;
}

/* ---------- 3. 路由：依網址 # 顯示對應頁面 ---------- */
/* 需要登入才能看的頁面；未登入時顯示登入畫面，登入後回到原本要去的頁面 */
const memberOnly = ['cart', 'done', 'profile', 'orders', 'favorites'];
let afterLogin = '#profile';  /* 登入後要前往的頁面 */
let renderId = 0;             /* 每次換頁加 1，用來丟掉過時的結果 */
let timer = null;             /* 輪播自動播放的計時器 */

/* 依頁面名稱取得對應的 HTML（可能是 Promise） */
function resolve(page) {
  if (CATEGORIES[page]) return views.category(page);
  if (page.startsWith('product-')) return views.product(page.slice(8));
  if (memberOnly.includes(page) && !state.loggedIn) {
    afterLogin = '#' + page;
    return views.login();
  }
  if (page !== 'login' && page !== 'register') afterLogin = '#profile'; /* 離開登入流程就不再記住原本的頁面 */
  return (views[page] || views.home)();
}

/* 畫出目前網址對應的頁面，並更新選單、會員連結與購物車紅點 */
async function render() {
  const page = location.hash.slice(1) || 'home';
  const id = ++renderId;
  const html = await resolve(page);
  if (id !== renderId) return; /* 快速切換頁面時，只顯示最後一次 */

  clearInterval(timer);
  $('app').innerHTML = html;
  const slider = document.querySelector('.carousel');
  if (slider) timer = initCarousel(slider);

  document.querySelectorAll('.nav a').forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + page));
  $('userLink').href = state.loggedIn ? '#profile' : '#login';
  updateBadge();

  /* 網址是首頁裡的區塊（例如 #new 新品）時，捲動到該區塊 */
  const anchor = !views[page] && document.getElementById(page);
  if (anchor) anchor.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

/* 右上角購物車紅點 */
function updateBadge() {
  const n = cartCount();
  $('badge').hidden = !n;
  $('badge').textContent = n;
}

/* 前往指定頁面；已經在該頁時直接重畫 */
const go = hash => (location.hash === hash ? render() : (location.hash = hash));
/* 在頁面的訊息欄顯示成功訊息 */
const flash = text => { const m = $('msg'); if (m) m.textContent = text; };

/* ---------- 4. 互動事件：用 data-action 對應處理函式 ---------- */
const actions = {
  /* 加進購物車／從購物車移除（未登入時跳出提示） */
  async cart(btn) {
    if (!state.loggedIn) return showTip(btn, '請先登入會員才能加進購物車');
    const id = Number(btn.dataset.id);
    if (state.cart.has(id)) state.cart.delete(id);
    else state.cart.set(id, await api.getProduct(id));
    btn.setAttribute('aria-pressed', state.cart.has(id)); /* 只更新按鈕與紅點，按鈕顏色才有過渡動畫 */
    updateBadge();
  },
  /* 收藏／取消收藏（未登入時跳出提示） */
  async fav(btn) {
    if (!state.loggedIn) return showTip(btn, '請先登入會員才能收藏');
    const id = Number(btn.dataset.id);
    const on = !state.favorites.has(id);
    await api.setFavorite(id, on);
    on ? state.favorites.add(id) : state.favorites.delete(id);
    btn.setAttribute('aria-pressed', on);
  },
  /* 評分：點第幾顆星就是幾分 */
  async rate(btn, e) {
    e.preventDefault(); /* 星星在 summary 裡，避免點擊時收合 */
    await api.rate(Number(btn.dataset.id), Number(btn.dataset.star));
    render();
  },
  /* 從購物車移除商品 */
  remove(btn) {
    state.cart.delete(Number(btn.dataset.id));
    render();
  },
  /* 我的資料：開啟編輯，顯示保存按鈕 */
  edit(btn) {
    document.querySelectorAll('#meForm input').forEach(i => (i.readOnly = false));
    $('me-password').placeholder = '輸入新密碼，不修改請留空';
    btn.disabled = true;
    $('save').hidden = false;
    $('me-name').focus();
  },
  /* 登出：清除會員、購物車與收藏，回到登入頁 */
  async logout() {
    await api.logout();
    Object.assign(state, { loggedIn: false, user: null, lastOrder: null });
    state.cart.clear();
    state.favorites.clear();
    go('#login');
  },
  /* 輪播：data-to 跳到第幾張，data-step 往前或往後 */
  slide(btn) {
    const root = btn.closest('.carousel');
    btn.dataset.to ? root.goTo(Number(btn.dataset.to)) : root.step(Number(btn.dataset.step));
  }
};

/* 登入或註冊成功：保存會員資料、載入收藏，回到原本要去的頁面 */
async function signIn(user) {
  state.user = user;
  state.loggedIn = true;
  state.favorites = new Set((await api.getFavorites()).map(p => p.id));
  go(afterLogin);
  afterLogin = '#profile';
}

/* 表單送出：用表單 id 對應處理函式；瀏覽器驗證通過後才會執行 */
const forms = {
  /* 登入 */
  async loginForm() {
    signIn(await api.login($('acc').value, $('pw').value));
  },
  /* 註冊後直接登入 */
  async regForm() {
    signIn(await api.register({ name: $('rn').value, email: $('re').value, phone: $('rp').value, password: $('rw').value }));
  },
  /* 保存我的資料：密碼有填才送出 */
  async meForm() {
    const changes = { name: $('me-name').value, email: $('me-email').value, phone: $('me-phone').value };
    if ($('me-password').value) changes.password = $('me-password').value;
    state.user = await api.updateUser(changes);
    await render();
    flash('資料已保存');
  },
  /* 結帳：建立訂單、清空購物車，前往結帳完成頁 */
  async checkout() {
    state.lastOrder = await api.createOrder({ items: [...state.cart.keys()], ship: $('ship').value, addr: $('addr').value });
    state.cart.clear();
    go('#done');
  },
  /* 送出上架申請，清空表單與圖片預覽 */
  async sellForm(form) {
    const item = { name: $('sname').value, price: Number($('sprice').value), category: $('scat').value, desc: $('sdesc').value, photo: $('photo').files[0] ?? null };
    await api.submitItem(item);
    form.reset();
    resetDrop();
    flash(`「${item.name}」已送出上架申請，請把商品寄到指定地址`);
  }
};

/* 事件委派：整個頁面只監聽一次，頁面重畫後按鈕也不用重新綁定 */
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-action]');
  if (btn) actions[btn.dataset.action](btn, e);
});

document.addEventListener('submit', e => {
  e.preventDefault();
  forms[e.target.id]?.(e.target);
});

/* 摺疊列表（details）：展開、收合時高度與透明度平滑過渡 */
function toggleDetails(details) {
  const body = details.querySelector(':scope > :not(summary)');
  if (!body || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    details.open = !details.open;
    return;
  }
  if (details.dataset.animating) return;
  details.dataset.animating = '1';

  const opening = !details.open;
  if (opening) details.open = true;
  const height = `${body.scrollHeight}px`;
  const pad = getComputedStyle(body).paddingBottom;
  const frames = opening
    ? { height: ['0px', height], paddingBottom: ['0px', pad], opacity: [0, 1] }
    : { height: [height, '0px'], paddingBottom: [pad, '0px'], opacity: [1, 0] };

  body.style.overflow = 'hidden';
  body.animate(frames, { duration: 300, easing: 'ease' }).onfinish = () => {
    body.style.overflow = '';
    if (!opening) details.open = false;
    delete details.dataset.animating;
  };
}

/* 點擊摺疊列表標題時改用上面的動畫開關 */
document.addEventListener('click', e => {
  const summary = e.target.closest('details > summary');
  if (!summary || e.defaultPrevented) return; /* 點星星評分時不收合 */
  e.preventDefault();
  toggleDetails(summary.parentElement);
});

/* 表單驗證提示：取代瀏覽器內建的泡泡，統一字體、圖示與毛玻璃外觀 */
const tip = document.createElement('div');
tip.className = 'tip';
tip.setAttribute('role', 'alert');
tip.hidden = true;
document.body.append(tip);

/* 依欄位的驗證狀態產生提示文字：必填 → data-error 自訂文字 → 格式錯誤 → 瀏覽器預設文字（去掉標點） */
function errorText(el) {
  const v = el.validity;
  if (v.valueMissing) return el.tagName === 'SELECT' ? '請選擇一個項目' : '請填寫這個欄位';
  if (el.dataset.error) return el.dataset.error;
  if (v.typeMismatch) return el.type === 'email' ? '請輸入正確的電子信箱' : '格式不正確';
  return el.validationMessage.replace(/[。，,.]/g, '');
}

/* 顯示提示框：el 是要指向的元素，text 省略時依欄位的驗證狀態產生文字 */
function showTip(el, text = errorText(el)) {
  tip.innerHTML = `${icon('warning', 24)}<span>${esc(text)}</span>`;
  const r = el.getBoundingClientRect();
  tip.style.left = `${r.left + scrollX}px`;
  tip.style.top = `${r.bottom + scrollY + 10}px`;
  tip.hidden = false;
  el.focus();
}
/* 隱藏提示框：開始輸入、點擊、換頁或改變視窗大小時 */
const hideTip = () => (tip.hidden = true);

/* 送出時只顯示第一個未填寫的欄位 */
let tipShown = false;  /* 同一次送出只顯示一次；下一個畫面更新時重設 */
document.addEventListener('invalid', e => {
  e.preventDefault();  /* 不顯示瀏覽器內建的泡泡 */
  if (tipShown) return;
  tipShown = true;
  requestAnimationFrame(() => (tipShown = false));
  showTip(e.target);
}, true);  /* invalid 事件不會冒泡，所以在捕獲階段監聽 */
['input', 'change', 'click'].forEach(type => document.addEventListener(type, hideTip, true));
addEventListener('hashchange', hideTip);
addEventListener('resize', hideTip);

/* 有 data-format 的欄位自動整理格式：
   手機號碼在輸入時整理；電子信箱的游標位置無法控制，改在離開欄位時整理（送出前一定會觸發） */
const formatters = { input: { phone: formatPhone }, change: { email: formatEmail } };
for (const type in formatters) {
  document.addEventListener(type, e => {
    const format = formatters[type][e.target.dataset.format];
    if (!format) return;
    const value = format(e.target.value);
    if (value !== e.target.value) e.target.value = value;
  });
}

/* 欄位變更：用欄位 id 對應處理函式（和 actions、forms 同樣的寫法） */
const changes = {
  /* 購物車：選擇運送方式後，地址標籤顯示選取的方式，並換成對應的提示文字 */
  ship(el) {
    $('shipText').textContent = el.value ? `：${SHIPPING_TEXT[el.value]}` : '';
    $('addr').placeholder = SHIPPING_HINT[el.value] || '請先選擇運送方式';
  },
  /* 我要賣：選擇圖片後預覽 */
  photo(el) {
    resetDrop();
    if (!el.files[0]) return;
    const img = new Image();
    img.className = 'preview';
    img.alt = '上傳的商品圖片';
    img.src = URL.createObjectURL(el.files[0]);
    $('drop').querySelectorAll('.icon, span').forEach(x => (x.hidden = true));
    $('drop').prepend(img);
  }
};
document.addEventListener('change', e => changes[e.target.id]?.(e.target));

/* 清除我要賣的圖片預覽，並釋放暫存的圖片網址 */
function resetDrop() {
  const drop = $('drop');
  const img = drop.querySelector('.preview');
  if (img) {
    URL.revokeObjectURL(img.src);
    img.remove();
  }
  drop.querySelectorAll('.icon, span').forEach(el => (el.hidden = false));
}

/* 手機版選單：按鈕開關，點選連結或按 Esc 後收起 */
const menuBtn = $('menuBtn');
const setMenu = open => {
  menuBtn.setAttribute('aria-expanded', open);
  document.body.classList.toggle('menu-open', open);
};
menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
addEventListener('keydown', e => e.key === 'Escape' && setMenu(false));

/* 頁首、頁尾的固定圖示 */
document.querySelectorAll('[data-icon]').forEach(el => (el.innerHTML = icon(el.dataset.icon, 26)));

/* 換頁：收起手機選單、畫出新頁面、回到頁面頂端 */
addEventListener('hashchange', () => { setMenu(false); render(); scrollTo(0, 0); });

/* 開啟網站時畫出第一個頁面 */
render();
