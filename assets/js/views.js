/* ==========================================================
   views.js｜各頁面的畫面
   views 裡每個函式回傳該頁的 HTML（可以是 Promise）。每個 HTML 檔的 <main data-page="名稱">
   指定要用哪一個，由 app.js 呼叫；需要的參數（商品編號、分類、訂單編號）從網址參數讀取。
   文件頁（認識我們、使用條款…）的內容直接寫在各自的 HTML 檔，不在這裡。
   頁面只負責「怎麼顯示」：資料透過 api 取得，互動由 app.js 處理，
   畫面零件來自 components.js。

   相依：state、refreshCart()、clearPhotos() 定義在 app.js，
   這些只在畫面產生時才會用到（app.js 載入完成之後），所以載入順序在 app.js 之前。
   ========================================================== */

/* ---------- 表單共用設定 ---------- */

/* 手機號碼欄位：格式 0912-345-678，輸入時由 app.js 自動加上連字號 */
const PHONE_ATTRIBUTES = {
  inputmode: 'numeric',
  maxlength: 12,
  placeholder: '0912-345-678',
  pattern: '09[0-9]{2}-[0-9]{3}-[0-9]{3}',
  'data-format': 'phone',
  'data-error': '請輸入正確的手機號碼，例如 0912-345-678'
};

/* 電子信箱欄位：格式 name@example.com，離開欄位時由 app.js 自動去掉空白並轉成小寫 */
const EMAIL_ATTRIBUTES = {
  inputmode: 'email',
  maxlength: 100,
  placeholder: 'name@example.com',
  pattern: '[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}',
  'data-format': 'email',
  'data-error': '請輸入正確的電子信箱，例如 name@example.com'
};

/* 運送方式：value 為代碼、text 為顯示文字、hint 為地址欄位的提示 */
const SHIPPING_OPTIONS = [
  { value: 'home', text: '宅配', hint: '請輸入收件地址' },
  { value: 'store', text: '超商', hint: '請輸入超商門市名稱或地址' }
];

/* 運送方式代碼 → 選項（找不到時回傳 undefined） */
function shippingOption(code) {
  return SHIPPING_OPTIONS.find(option => option.value === code);
}

/* 我要賣最多上傳幾張照片 */
const SELL_MAX_PHOTOS = 5;

/* 代碼對照轉成下拉選單選項 */
const CATEGORY_OPTIONS = Object.entries(CATEGORIES).map(([value, text]) => ({ value, text }));
const CONDITION_OPTIONS = Object.entries(CONDITIONS).map(([value, condition]) => ({
  value,
  text: `${condition.label}（${condition.hint}）`
}));

/* 讀取網址參數，例如 product.html?id=2 的 id */
const queryParameter = name => new URLSearchParams(location.search).get(name);

/* ---------- 頁面 ---------- */
const views = {
  /* 首頁：輪播廣告、分類入口、新品 */
  async home() {
    const [banners, products] = await Promise.all([
      api.getBanners(),
      api.getProducts({ limit: 4 })
    ]);
    const categoryLinks = Object.entries(CATEGORIES)
      .map(([code, label]) => `<a
          class="glass"
          href="${urls.category(code)}">${label}</a>`)
      .join('');
    return `${carousel(banners)}
      <nav class="category-links" aria-label="商品分類">
        ${categoryLinks}
      </nav>
      <h2 class="section-title" id="new">新品</h2>
      ${productList({ products, favorites: state.favorites })}`;
  },

  /* 分類頁：女裝、男裝、童裝共用，category.html?type=分類代碼；代碼不正確時回到首頁 */
  async category() {
    const category = queryParameter('type');
    if (!CATEGORIES[category]) return redirect(urls.home);
    document.title = `${CATEGORIES[category]}｜續衣所 ReWear Lab`;
    const products = await api.getProducts({ category });
    return `<h1 class="title">${CATEGORIES[category]}</h1>
      ${productList({ products, favorites: state.favorites })}`;
  },

  /* 商品頁：照片、價格、加進購物車與收藏、摺疊的商品資訊與評論、值得一看
     已售出的商品不能加進購物車，按鈕停用並顯示「已售出」
     商品編號從網址 product.html?id=編號 讀取
     評論只能看：星等顯示在「評論」標題旁，展開的內容不重複顯示星等，也不顯示評論者名稱 */
  async product() {
    const product = await api.getProduct(queryParameter('id'));
    if (!product) return '<p class="empty-state">找不到這件商品</p>';
    document.title = `${product.name}｜續衣所 ReWear Lab`;
    const [related, reviews] = await Promise.all([
      api.getProducts({ exclude: product.id, limit: 4 }),
      api.getReviews({ productId: product.id })
    ]);
    const inCart = state.cart.has(product.id);
    const stock = Math.max(1, Number(product.stock) || 1);
    const currentQty = Math.min(stock, state.cart.get(product.id)?.qty || 1);
    const isFavorite = state.favorites.has(product.id);
    const condition = CONDITIONS[product.condition];
    const reviewList = reviews.length
      ? reviews
        .map(review => reviewCard({ review, showStars: false, showName: false }))
        .join('')
      : '<p class="empty-text">暫無評論</p>';

    return `<article class="box glass">
        <div class="product-detail">
          ${gallery(product)}
          <div>
            <h1>${escapeHtml(product.name)}</h1>
            <span class="size-tag">${escapeHtml(product.size)}</span>
            <p class="price">$${product.price}</p>
            <p>庫存數量：${product.sold ? 0 : stock}</p>
            <div class="product-actions">
              <span>數量
                <button type="button" class="remove-button" id="quantityMinus" data-action="detailQty" data-delta="-1" aria-label="減少數量" ${product.sold || currentQty <= 1 ? 'disabled' : ''}>−</button>
                <span id="quantityValue" data-stock="${stock}" aria-label="數量">${currentQty}</span>
                <button type="button" class="remove-button" id="quantityPlus" data-action="detailQty" data-delta="1" aria-label="增加數量" ${product.sold || currentQty >= stock ? 'disabled' : ''}>＋</button>
              </span>
              <button
                type="button"
                class="cart-button"
                data-action="toggleCart"
                data-id="${product.id}"
                aria-pressed="${inCart}"
                ${product.sold ? 'disabled' : ''}>
                ${icon({ name: 'add_shopping_cart', size: 32 })}
                <span>${product.sold ? '已售出' : '加進購物車'}</span>
              </button>
              <button
                type="button"
                class="favorite-button"
                data-action="toggleFavorite"
                data-id="${product.id}"
                aria-pressed="${isFavorite}"
                aria-label="收藏">
                ${icon({ name: 'favorite', size: 34 })}
              </button>
            </div>
          </div>
        </div>
        <details open>
          <summary>商品資訊${icon({ name: 'arrow_down' })}</summary>
          <p>
            ${escapeHtml(product.description)}<br>
            分類：${CATEGORIES[product.category]}　尺寸：${escapeHtml(product.size)}${condition ? `　狀況：${condition.label}` : ''}
          </p>
        </details>
        <details open>
          <summary>評論${reviews[0]?.stars ? starsStatic(reviews[0].stars) : ''}${icon({ name: 'arrow_down' })}</summary>
          <div class="reviews">${reviewList}</div>
        </details>
      </article>
      <h2 class="section-title">值得一看</h2>
      ${productList({ products: related, favorites: state.favorites })}`;
  },

  /* 購物車：左邊商品列，右邊結帳表單；購物車是空的時整組欄位停用
     打開時重新向後端確認每件商品，已被別人買走的自動移除並提示 */
  async cart() {
    await refreshCart();
    const products = [...state.cart.values()];
    const rows = products.length
      ? products
        .map(product => itemRow({ product, removable: true }))
        .join('')
      : `<div class="box glass">
          ${emptyState({
            text: '購物車是空的',
            extra: `<a
              class="button"
              href="${urls.home}">去逛逛</a>`
          })}
        </div>`;

    return `<div class="cart-layout">
        <div>${rows}</div>
        <form class="box glass" id="checkoutForm">
          <h1 class="title">購物車</h1>
          ${basket(products.reduce((sum, product) => sum + (product.qty || 1), 0))}
          ${summary(totalPrice(products))}
          <hr>
          <fieldset ${products.length ? '' : 'disabled'}>
            ${fieldBox({
              id: 'shippingMethod',
              label: '運送方式',
              control: selectBox({ id: 'shippingMethod', options: SHIPPING_OPTIONS })
            })}
            ${field({
              id: 'shippingAddress',
              label: '運送地址<span id="shippingMethodText"></span>',
              attributes: { required: true, placeholder: '請先選擇運送方式' }
            })}
            <button type="submit" class="button wide">結帳</button>
          </fieldset>
          <p class="message" id="message"></p>
        </form>
      </div>`;
  },

  /* 會員登入；使用 mock.js 示範資料時，下方顯示示範帳號
     網址有 next（登入後要回去的頁面）時，「立即註冊」連結也帶著它 */
  login() {
    const next = queryParameter('next');
    const registerUrl = next ? `${urls.register}?next=${encodeURIComponent(next)}` : urls.register;
    const demoHint = api.usingDemoData()
      ? `<p class="center small demo-hint">${escapeHtml(mockServer.demoHint)}</p>`
      : '';
    return authCard({
      title: '會員登入',
      formId: 'loginForm',
      submitText: '登入',
      art: ['jacket-green', 'tee-blue', 'pants-red', 'cardigan-pink'],
      fields: [
        {
          id: 'loginAccount',
          label: '電子信箱/電話',
          attributes: { required: true, autocomplete: 'username', 'data-field': 'account' }
        },
        {
          id: 'loginPassword',
          label: '密碼',
          type: 'password',
          attributes: { required: true, autocomplete: 'current-password' }
        }
      ],
      extra: `<p class="center small">還不是會員？<a href="${registerUrl}">立即註冊</a></p>
        ${demoHint}`
    });
  },

  /* 會員註冊：電話、電子信箱使用共用格式設定 */
  register() {
    return authCard({
      title: '會員註冊',
      formId: 'registerForm',
      submitText: '完成註冊並登入',
      art: ['hanger-red', 'bag', 'tee-blue', 'hanger-green'],
      fields: [
        { id: 'registerName', label: '名稱', attributes: { required: true, autocomplete: 'name' } },
        {
          id: 'registerEmail',
          label: '電子信箱',
          type: 'email',
          attributes: {
            required: true,
            autocomplete: 'email',
            'data-field': 'email',
            ...EMAIL_ATTRIBUTES
          }
        },
        {
          id: 'registerPhone',
          label: '電話',
          type: 'tel',
          attributes: {
            required: true,
            autocomplete: 'tel',
            'data-field': 'phone',
            ...PHONE_ATTRIBUTES
          }
        },
        {
          id: 'registerPassword',
          label: '密碼',
          type: 'password',
          attributes: { required: true, autocomplete: 'new-password' }
        }
      ]
    });
  },

  /* 會員中心：我的資料
     欄位一開始是停用狀態，按下「編輯」才能修改；密碼不從後端取回，也不顯示，留空代表不修改 */
  profile() {
    const fields = [
      { key: 'name', label: '名稱', attributes: { required: true } },
      {
        key: 'email',
        label: '電子信箱',
        type: 'email',
        attributes: { required: true, 'data-field': 'email', ...EMAIL_ATTRIBUTES }
      },
      {
        key: 'phone',
        label: '電話',
        type: 'tel',
        attributes: { required: true, 'data-field': 'phone', ...PHONE_ATTRIBUTES }
      },
      {
        key: 'password',
        label: '密碼',
        type: 'password',
        attributes: { placeholder: '••••••••', autocomplete: 'new-password' }
      }
    ];
    const inputs = fields
      .map(item => field({
        id: `profile${item.key.charAt(0).toUpperCase()}${item.key.slice(1)}`,
        label: item.label,
        type: item.type,
        attributes: {
          ...item.attributes,
          value: item.key === 'password' ? null : state.user[item.key] ?? '',
          disabled: true
        }
      }))
      .join('');

    return account({
      tab: 'profile',
      body: `<form
          class="profile-form"
          id="profileForm">
          <div>${inputs}</div>
          <div class="profile-buttons">
            <button type="button" class="button square" data-action="editProfile">
              ${icon({ name: 'stylus', size: 20 })}編輯
            </button>
            <button type="submit" class="button square" id="profileSave" hidden>
              ${icon({ name: 'done', size: 20 })}保存
            </button>
          </div>
        </form>
        <p class="message" id="message"></p>`
    });
  },

  /* 會員中心：我的訂單；每張訂單下方有評論按鈕，評論過的顯示「查看評論」 */
  async orders() {
    const orders = await api.getOrders();
    if (!orders.length) {
      return account({
        tab: 'orders',
        body: emptyState({ text: '目前沒有訂單', art: 'hanger-blue' })
      });
    }
    const cards = orders
      .map(order => {
        const rows = order.items
          .map(product => itemRow({ product }))
          .join('');
        const reviewButton = order.reviewed
          ? `<a
              class="button ghost"
              href="${escapeHtml(urls.review(order.id))}">
              ${icon({ name: 'done', size: 18 })}查看評論
            </a>`
          : `<a
              class="button"
              href="${escapeHtml(urls.review(order.id))}">
              ${icon({ name: 'stylus', size: 18 })}評論
            </a>`;
        return `<div class="order">
            <div>${rows}</div>
            <div>
              <p class="order-number">訂單編號：${escapeHtml(order.id)}</p>
              ${summary(totalPrice(order.items))}
              <hr>
              <p>運送地址：${shippingOption(order.shipping)?.text ?? ''}</p>
              <p>${escapeHtml(order.address)}</p>
            </div>
            <div class="order-footer">${reviewButton}</div>
          </div>`;
      })
      .join('');
    return account({
      tab: 'orders',
      body: `<p
          class="message"
          id="message"></p>
        ${cards}`
    });
  },

  /* 會員中心：我的收藏 */
  async favorites() {
    return account({
      tab: 'favorites',
      body: productList({
        products: await api.getFavorites(),
        emptyText: '還沒有收藏的商品，按下愛心就會出現在這裡。',
        emptyArt: 'hanger-red',
        favorites: state.favorites
      })
    });
  },

  /* 我要賣：所有欄位（照片、名稱、期望回收估價、分類、商品狀況、說明）都必填，
     未填完時上傳按鈕為灰色；照片清單由 app.js 管理，每次進入都從沒有照片開始 */
  sell() {
    clearPhotos();
    return `<form
        class="box glass narrow"
        id="sellForm">
        <h1 class="title">我要賣</h1>
        <div class="sell-layout">
          <!-- 照片：方框顯示目前選取的照片（自動裁成正方形），右上角按鈕刪除這張；
               下方縮圖列可切換照片或再加入 -->
          <div>
            <div class="photo-drop-wrapper">
              <label class="photo-drop" for="photoInput" id="photoDrop">
                ${icon({ name: 'add_photo', size: 64 })}
                <span>上傳圖片（最多 ${SELL_MAX_PHOTOS} 張）</span>
                <input
                  id="photoInput"
                  type="file"
                  accept="image/*"
                  multiple
                  required>
              </label>
              <button
                type="button"
                class="photo-delete glass"
                id="photoDelete"
                data-action="deletePhoto"
                aria-label="刪除這張圖片"
                hidden>
                ${icon({ name: 'cancel', size: 30 })}
              </button>
            </div>
            <div class="thumbnails photo-strip" id="photoStrip" hidden></div>
            <p class="small" id="photoCount" hidden></p>
          </div>
          <div>
            ${field({ id: 'sellName', label: '商品名稱', attributes: { required: true } })}
            ${field({
              id: 'sellPrice',
              label: '期望回收估價',
              iconName: 'attach_money',
              attributes: {
                required: true,
                inputmode: 'numeric',
                pattern: '[0-9]+',
                placeholder: '例如 290',
                'data-error': '請輸入數字'
              }
            })}
            ${fieldBox({
              id: 'sellCategory',
              label: '分類',
              iconName: 'label',
              control: selectBox({ id: 'sellCategory', options: CATEGORY_OPTIONS })
            })}
            ${fieldBox({
              id: 'sellCondition',
              label: '商品狀況',
              iconName: 'fiber_new',
              control: selectBox({ id: 'sellCondition', options: CONDITION_OPTIONS })
            })}
          </div>
        </div>
        ${fieldBox({
          id: 'sellDescription',
          label: '商品說明',
          control: `<textarea
              id="sellDescription"
              rows="4"
              required></textarea>`
        })}
        <p class="warning-text">商品需寄送到以下地址（桃園市中壢區中北路 200 號），經我們清洗整理後才會上架</p>
        <p class="center">
          <button type="submit" class="button">上傳</button>
        </p>
        <p class="message" id="message"></p>
      </form>`;
  },

  /* 結帳完成：done.html?order=訂單編號，顯示訂單編號、付款方式與運送地址；找不到訂單時回到首頁 */
  async done() {
    const order = await api.getOrder(queryParameter('order'));
    if (!order) return redirect(urls.home);
    const details = [
      { term: '訂單編號', value: escapeHtml(order.id) },
      { term: '付款方式', value: escapeHtml(order.payment) },
      {
        term: '運送地址',
        value: `${shippingOption(order.shipping)?.text ?? ''}　${escapeHtml(order.address)}`
      }
    ];
    const rows = details
      .map(item => `<div>
          <dt>${item.term}：</dt>
          <dd>${item.value}</dd>
        </div>`)
      .join('');
    return `<div class="box glass narrow">
        <h1 class="title">結帳完成</h1>
        <div class="done-layout">
          ${giftBag()}
          <div>
            <dl class="done-info">${rows}</dl>
            <a class="button wide" href="${urls.home}">繼續逛逛</a>
          </div>
        </div>
      </div>`;
  },

  /* 評論頁：review.html?order=訂單編號
     未評論時填寫表單（每件商品的星等、標籤、文字都是選填）；已評論時只能查看（不顯示自己的名稱） */
  async review() {
    const orderId = queryParameter('order');
    const order = await api.getOrder(orderId);
    /* 找不到訂單（不是自己的或網址錯誤）時回到我的訂單 */
    if (!order) return redirect(urls.orders);

    /* 每件商品上方的小圖與名稱 */
    const productHead = product => `<div class="review-head">
        ${productImage(product)}
        <div>
          <p>${escapeHtml(product.name)}</p>
          <b>$${product.price}</b>
        </div>
      </div>`;

    if (order.reviewed) {
      const reviews = await api.getReviews({ orderId });
      const items = order.items
        .map(product => {
          const mine = reviews.filter(review => review.productId === product.id);
          const content = mine.length
            ? mine
              .map(review => reviewCard({ review, showName: false }))
              .join('')
            : '<p class="empty-text">未填寫評論</p>';
          return `<div class="review-item">${productHead(product)}${content}</div>`;
        })
        .join('');
      return `<div class="box glass narrow review-page">
          <h1 class="title">我的評論</h1>
          <p class="center small">訂單編號：${escapeHtml(order.id)}</p>
          ${items}
          <p class="center back-link">
            <a class="button" href="${urls.orders}">
              ${icon({ name: 'chevron_left', size: 22 })}返回我的訂單
            </a>
          </p>
        </div>`;
    }

    /* data-product-id 讓 app.js 送出時知道每一區是哪件商品 */
    const items = order.items
      .map(product => `<div
          class="review-item"
          data-product-id="${product.id}">
          ${productHead(product)}
          ${starInput(product.id)}
          ${tagChips(product.id)}
          <label for="reviewComment-${product.id}" class="visually-hidden">評論內容</label>
          <textarea
            id="reviewComment-${product.id}"
            rows="3"
            maxlength="200"
            placeholder="分享你收到商品的感受（選填，最多 200 字）"></textarea>
        </div>`)
      .join('');
    return `<form
        class="box glass narrow review-page"
        id="reviewForm"
        data-order-id="${escapeHtml(order.id)}">
        <h1 class="title">評論</h1>
        <p class="center small">訂單編號：${escapeHtml(order.id)}</p>
        ${items}
        <p class="note center">評論送出後無法修改</p>
        <p class="center">
          <button type="submit" class="button">送出評論</button>
        </p>
      </form>`;
  }
};

/* ---------- 頁面共用版型 ---------- */

/* 登入、註冊共用的卡片版型：左邊表單、右邊四張插圖
   fields 為 field() 的設定陣列；extra 為送出按鈕下方的內容 */
function authCard({
  title,
  formId,
  fields,
  submitText,
  art,
  extra = ''
}) {
  const inputs = fields
    .map(item => field(item))
    .join('');
  const pictures = art
    .map(name => illustration({ name }))
    .join('');
  return `<div class="box glass narrow">
      <h1 class="title">${title}</h1>
      <div class="auth-layout">
        <form class="auth-form" id="${formId}">
          ${inputs}
          <button type="submit" class="button wide">${submitText}</button>
          ${extra}
        </form>
        <div class="auth-art" aria-hidden="true">${pictures}</div>
      </div>
    </div>`;
}

/* 會員中心的分頁 */
const ACCOUNT_TABS = [
  { key: 'profile', label: '我的資料' },
  { key: 'orders', label: '我的訂單' },
  { key: 'favorites', label: '我的收藏' }
];

/* 會員中心共用的外框：問候語、登出按鈕、分頁
   「我的資料」固定高度；其他分頁最小高度與它相同，內容放在 .account-body 裡置中 */
function account({ tab, body }) {
  const isProfile = tab === 'profile';
  const tabs = ACCOUNT_TABS
    .map(item => `<a
        href="${urls[item.key]}"
        ${item.key === tab ? 'aria-current="page"' : ''}>${item.label}</a>`)
    .join('');
  return `<div class="box glass ${isProfile ? 'account-profile' : 'account'}">
      <div class="hello">
        <h1>Hello　${escapeHtml(state.user.name)}</h1>
        <button type="button" class="logout-button" data-action="logout">
          ${icon({ name: 'logout', size: 18 })}登出
        </button>
      </div>
      <nav class="tabs" aria-label="會員中心">
        ${tabs}
      </nav>
      ${isProfile ? body : `<div class="account-body">${body}</div>`}
    </div>`;
}
