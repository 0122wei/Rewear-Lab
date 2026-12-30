/* ==========================================================
   christmas.js｜聖誕節裝飾的互動（搭配 css/christmas.css）
   頁尾上方的雪人：點一下換成聖誕老人，再點一下換回雪人；每次點擊都噴彩帶（js/confetti.js）
   按鈕由這個檔案建立並放進頁尾，HTML 不需要另外放元素
   不想要時，刪除每個 HTML 檔裡載入 christmas.css 與 christmas.js 的兩行即可
   ========================================================== */

(() => {
  const footer = document.querySelector('.site-footer');
  if (!footer) return;

  /* 螢幕閱讀器會唸出的說明，跟著目前顯示的角色改變 */
  const LABELS = {
    snowman: '雪人，按一下換成聖誕老人',
    santa: '聖誕老人，按一下換回雪人'
  };

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'footer-mascot';
  button.setAttribute('aria-label', LABELS.snowman);

  /* 點擊：切換 is-santa，CSS 依這個 class 換圖片，並噴彩帶（confetti.js 沒載入時略過） */
  button.addEventListener('click', () => {
    const isSanta = button.classList.toggle('is-santa');
    button.setAttribute('aria-label', isSanta ? LABELS.santa : LABELS.snowman);
    window.confetti?.burst({ element: button });
  });

  footer.append(button);
})();
