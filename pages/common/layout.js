/* ==========================================================
   layout.js｜每個頁面都有的區塊：頁首（Logo、購物車、會員、主選單）與頁尾（社群、條款連結）
   每個 HTML 檔只放空的 <header class="site-header">、<footer class="site-footer">，
   由 assets/js/app.js 呼叫這裡的 siteHeader()、siteFooter() 放入內容，改選單時只要改這個檔案。
   需要 components.js 的 urls、CATEGORIES、icon()，所以在 components.js 之後載入。
   寫法約定：一行最多 100 字元，放得下時寫在同一行，超過時每個參數或屬性各佔一行
   ========================================================== */

/* 頁首：選單按鈕（手機版）、Logo、購物車、會員、主選單
   主選單順序和 CATEGORIES 一致；目前所在頁面由 app.js 加上 aria-current */
function siteHeader() {
  const categoryLinks = Object.entries(CATEGORIES)
    .map(([code, label]) => `<a href="${urls.category(code)}">${label}</a>`)
    .join('');
  return `<div class="header-bar">
      <!-- 手機版選單按鈕：三條線，打開時變成 ✕ -->
      <button
        type="button"
        class="menu-button"
        id="menuButton"
        aria-expanded="false"
        aria-controls="mainNav"
        aria-label="選單">
        <span></span>
        <span></span>
        <span></span>
      </button>
      <!-- Logo：圖示＋文字，平常縮小、滑鼠移上去放大 -->
      <a class="logo" href="${urls.home}" aria-label="續衣所 ReWear Lab 首頁">
        <img src="assets/images/logo/logo.png" alt="" width="40" height="31">
        <img src="assets/images/logo/logo-text.png" alt="" width="102" height="42">
      </a>
      <!-- 購物車（含紅點數量）與會員圖示 -->
      <div class="header-icons">
        <a href="${urls.cart}" id="cartLink" aria-label="購物車">
          ${icon({ name: 'shopping_cart', size: 26 })}
          <span class="cart-badge" id="cartBadge" hidden>0</span>
        </a>
        <a href="${urls.login}" id="userLink" aria-label="會員">
          ${icon({ name: 'account_circle', size: 26 })}
        </a>
      </div>
    </div>
    <nav class="main-nav" id="mainNav" aria-label="主選單">
      ${categoryLinks}
      <a href="${urls.sell}">我要賣</a>
      <a href="${urls.about}">認識我們</a>
    </nav>`;
}

/* 社群連結：網址、名稱、圖示檔名 */
const SOCIAL_LINKS = [
  { href: 'https://www.instagram.com/rewearlab.tw/', label: 'Instagram', image: 'instagram' },
  { href: 'https://www.threads.com/@rewearlab.tw', label: 'Threads', image: 'threads' },
  {
    href: 'https://www.facebook.com/profile.php?id=61597645740218',
    label: 'Facebook',
    image: 'facebook'
  }
];

/* 頁尾：左邊社群連結，右邊文件頁連結 */
function siteFooter() {
  const socialLinks = SOCIAL_LINKS
    .map(link => `<a class="social-${link.image}" href="${link.href}" aria-label="${link.label}">
        <img src="assets/images/icon/${link.image}.png" alt="" width="24" height="24">
      </a>`)
    .join('');
  return `<div>
      <nav class="social" aria-label="社群">${socialLinks}</nav>
      <nav class="footer-links" aria-label="條款">
        <a href="${urls.terms}">使用條款</a>
        <a href="${urls.privacy}">隱私權政策</a>
        <a href="${urls.disclaimer}">免責聲明</a>
      </nav>
    </div>`;
}
