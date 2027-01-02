/* ==========================================================
   confetti.js｜彩帶特效（搭配 css/confetti.css）
   提供 confetti.burst({ element, from, count })：從 element 噴出手繪小插圖。
   - from: 'center'（預設）：從中心往四周噴，用在按鈕、雪人這類小元素
   - from: 'edges'：從四周邊緣往外噴，用在卡片這類大元素，彩帶不會蓋住卡片內容
   - count：噴出幾片，預設 SETTINGS.count
   目前在三個地方使用：
   - app.js：商品頁「加進購物車」「收藏」成功時（中心）、結帳完成頁開啟時（白色卡片的邊緣）
   - christmas.js：點擊頁尾的雪人／聖誕老人時（中心）
   這個檔案只負責建立插圖、給每片不同的亂數，飛行動畫寫在 confetti.css。
   - 使用者開啟「減少動態效果」時不噴彩帶
   - 同時最多 MAX_PIECES 片，連續狂點也不會卡頓；動畫結束後插圖會自動移除
   - 不需要時刪除每個 HTML 檔裡載入 confetti.css 與 confetti.js 的兩行即可；
     呼叫的地方都用 window.confetti?.burst，這個檔案不存在也不會出錯
   ========================================================== */

(() => {
  /* 彩帶插圖：放在 images/art/confetti/ */
  const IMAGES = [
    'pink-star',
    'orange-star',
    'red-sparkle',
    'blue-flower',
    'cyan-flower',
    'blue-burst',
    'green-burst',
    'green-heart'
  ].map(name => `assets/images/art/confetti/${name}.webp`);

  /* 特效設定：想改效果只要改這裡的數字 */
  const SETTINGS = {
    count: 14,               /* 每次噴出幾片 */
    size: [18, 30],          /* 每片的大小範圍（px） */
    distance: [55, 120],     /* 噴出的距離範圍（px） */
    lift: 45,                /* 整體往上偏移（px），讓彩帶偏向往上噴 */
    fall: [70, 130],         /* 到最高點後往下掉的距離範圍（px） */
    spin: 540,               /* 最多旋轉幾度（正負都有） */
    duration: [900, 1400]    /* 每片動畫時間範圍（毫秒） */
  };
  const MAX_PIECES = 60;     /* 畫面上同時最多幾片 */

  /* 開啟「減少動態效果」時，提供一個什麼都不做的 burst，呼叫的地方不用另外判斷 */
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.confetti = { burst() {} };
    return;
  }

  /* 開頁時先載入插圖，第一次噴的時候才不會出現空白 */
  for (const src of IMAGES) new Image().src = src;

  /* 在 [最小, 最大] 之間取亂數 */
  const random = ([min, max]) => min + Math.random() * (max - min);

  let alive = 0;  /* 目前畫面上的彩帶數量 */

  /* 中心模式：每片都從中心出發，方向平均分散在一圈，再加一點亂數，避免排列得太整齊 */
  function fromCenter({ box, index, count }) {
    return {
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
      angle: (index / count) * Math.PI * 2 + random([-.3, .3])
    };
  }

  /* 邊緣模式：每片從四條邊上隨機一點出發，往外飛（方向朝外，左右偏一點）
     邊越長分到越多片；卡片幾乎滿版時（手機），左右兩邊噴出去會看不到，所以只用上下兩邊 */
  function fromEdges({ box }) {
    const sideLength = box.width > innerWidth * .85 ? 0 : box.height;
    /* 每條邊：長度、依 t（0～1）取邊上一點、往外的方向（弧度） */
    const edges = [
      { length: box.width, point: t => [box.left + t * box.width, box.top], angle: -Math.PI / 2 },
      { length: box.width, point: t => [box.left + t * box.width, box.bottom], angle: Math.PI / 2 },
      { length: sideLength, point: t => [box.left, box.top + t * box.height], angle: Math.PI },
      { length: sideLength, point: t => [box.right, box.top + t * box.height], angle: 0 }
    ];
    let pick = Math.random() * edges.reduce((sum, edge) => sum + edge.length, 0);
    const edge = edges.find(item => (pick -= item.length) < 0) ?? edges[0];
    const [x, y] = edge.point(Math.random());
    return { x, y, angle: edge.angle + random([-.6, .6]) };
  }

  /* 噴出彩帶：from 決定從中心或邊緣出發，count 決定片數 */
  function burst({ element, from = 'center', count = SETTINGS.count }) {
    const box = element.getBoundingClientRect();
    const startAt = from === 'edges' ? fromEdges : fromCenter;
    const total = Math.min(count, MAX_PIECES - alive);

    for (let index = 0; index < total; index++) {
      const { x: startX, y: startY, angle } = startAt({ box, index, count: total });
      const distance = random(SETTINGS.distance);

      const piece = document.createElement('img');
      piece.className = 'confetti-piece';
      piece.src = IMAGES[Math.floor(Math.random() * IMAGES.length)];
      piece.alt = '';
      piece.setAttribute('aria-hidden', 'true');

      /* 每片的亂數交給 CSS 變數，confetti.css 的動畫依這些值飛行 */
      const variables = {
        '--start-x': `${startX}px`,
        '--start-y': `${startY}px`,
        '--size': `${random(SETTINGS.size)}px`,
        '--x': `${Math.cos(angle) * distance}px`,
        '--y': `${Math.sin(angle) * distance - SETTINGS.lift}px`,
        '--fall': `${random(SETTINGS.fall)}px`,
        '--spin': `${random([-SETTINGS.spin, SETTINGS.spin])}deg`,
        '--duration': `${random(SETTINGS.duration)}ms`
      };
      for (const [name, value] of Object.entries(variables)) piece.style.setProperty(name, value);

      /* 動畫結束後移除 */
      piece.addEventListener('animationend', () => {
        piece.remove();
        alive--;
      }, { once: true });

      document.body.append(piece);
      alive++;
    }
  }

  window.confetti = { burst };
})();
