/* ==========================================================
   snow.js｜冬季主題：飄雪效果
   在整個畫面後方用 <canvas> 畫出持續飄落的雪花，不影響任何操作。樣式在 css/snow.css。
   - 畫布由這個檔案自動建立並放進 <body>，HTML 不需要另外放元素
   - 雪花在頁面內容的後面（z-index: -1），毛玻璃卡片會把後方的雪花模糊，看起來像隔著霧面玻璃
   - 雪花數量依畫面面積調整，手機上比較少，避免耗電
   - 使用者開啟「減少動態效果」時不顯示；切換到其他分頁時瀏覽器會自動暫停動畫
   - 不想要飄雪時，刪除 index.html 裡載入 snow.css 與 snow.js 的兩行即可，其他檔案都不受影響
   ========================================================== */

(() => {
  /* 使用者開啟「減少動態效果」時不顯示雪花 */
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  /* 建立畫布，放在 <body> 最前面；aria-hidden 讓螢幕閱讀器略過這個純裝飾元素 */
  const canvas = document.createElement('canvas');
  canvas.className = 'snow';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);

  /* 告訴瀏覽器這個 canvas 要用 2D 繪圖 */
  const context = canvas.getContext('2d');

  /* 雪花設定 */
  const SETTINGS = {
    areaPerFlake: 7000,  /* 每多少平方像素放一片雪花（數字越小雪越多） */
    maxFlakes: 200,      /* 最多幾片，避免大螢幕太耗效能 */
    maxRadius: 5,        /* 雪花最大半徑（px） */
    color: 'rgb(255 255 255 / .9)',
    shadow: 'rgb(40 55 70 / .5)',  /* 深灰藍陰影：淺色背景上也看得清楚白色雪花 */
    shadowBlur: 3,                 /* 陰影模糊程度（以雪花圖 32px 為準） */
    shadowOffsetY: 2,              /* 陰影往下偏移，讓雪花有立體感 */
    outline: 'rgb(40 55 70 / .25)', /* 外框顏色：讓雪花輪廓更清楚 */
    outlineWidth: 2.5               /* 外框粗細（以雪花圖 32px 為準） */
  };

  /* 雪花圖：只在一開始畫一次（白色圓點加深色外框與陰影），之後每格畫面直接複製貼上。
     每片雪花每格都重算陰影很耗效能，先畫好再貼上可以讓動畫順暢、不拖慢網站操作 */
  const SPRITE_SIZE = 32;   /* 雪花圖的邊長（px） */
  const SPRITE_SCALE = 2;   /* 雪花圖含陰影，邊長是雪花直徑的 2 倍 */
  const sprite = document.createElement('canvas');
  sprite.width = SPRITE_SIZE;
  sprite.height = SPRITE_SIZE;
  const spriteContext = sprite.getContext('2d');
  spriteContext.fillStyle = SETTINGS.color;
  spriteContext.shadowColor = SETTINGS.shadow;
  spriteContext.shadowBlur = SETTINGS.shadowBlur;
  spriteContext.shadowOffsetY = SETTINGS.shadowOffsetY;
  spriteContext.beginPath();
  const center = SPRITE_SIZE / 2;
  spriteContext.arc(center, center, center / SPRITE_SCALE, 0, Math.PI * 2);
  spriteContext.fill();

  /* 外框：關掉陰影再描邊，外框才不會多一層模糊 */
  spriteContext.shadowColor = 'transparent';
  spriteContext.strokeStyle = SETTINGS.outline;
  spriteContext.lineWidth = SETTINGS.outlineWidth;
  spriteContext.stroke();

  /* 畫面大小（CSS 像素） */
  let viewWidth = 0;
  let viewHeight = 0;

  /* 調整 canvas 大小：依螢幕像素密度放大，高解析度螢幕上雪花才不會模糊 */
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    viewWidth = document.documentElement.clientWidth;
    viewHeight = document.documentElement.clientHeight;
    canvas.width = viewWidth * ratio;
    canvas.height = viewHeight * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  /* 一片雪花：x、y 為位置，radius 為半徑，speedX、speedY 為每一格畫面移動的距離 */
  class Snowflake {
    constructor({ x, y, radius, speedX, speedY }) {
      this.x = x;
      this.y = y;
      this.radius = radius;
      this.speedX = speedX;
      this.speedY = speedY;
    }

    /* 畫出雪花：把事先畫好的雪花圖縮放到這片雪花的大小貼上 */
    draw() {
      const size = this.radius * 2 * SPRITE_SCALE;
      context.drawImage(sprite, this.x - size / 2, this.y - size / 2, size, size);
    }

    /* 移動雪花：左右超出畫面時從另一邊出現，掉到底部時回到最上方 */
    update() {
      this.x += this.speedX;
      this.y += this.speedY;
      if (this.x > viewWidth) this.x = 0;
      else if (this.x < 0) this.x = viewWidth;
      if (this.y - this.radius >= viewHeight) this.y = -this.radius;
    }
  }

  /* 建立一片位置、大小、速度都隨機的雪花 */
  function randomSnowflake() {
    return new Snowflake({
      x: Math.random() * viewWidth,
      y: Math.random() * viewHeight,
      radius: 1 + Math.random() * (SETTINGS.maxRadius - 1),
      speedX: Math.random() - 0.5,
      speedY: 0.5 + Math.random() * 1.5
    });
  }

  /* 依畫面面積決定雪花數量，不夠時補上、太多時移除 */
  let snowflakes = [];
  function fillSnowflakes() {
    const byArea = Math.round((viewWidth * viewHeight) / SETTINGS.areaPerFlake);
    const count = Math.min(SETTINGS.maxFlakes, byArea);
    while (snowflakes.length < count) snowflakes.push(randomSnowflake());
    snowflakes.length = count;
  }

  /* 每一格畫面：清空後重畫所有雪花 */
  function animate() {
    context.clearRect(0, 0, viewWidth, viewHeight);
    for (const snowflake of snowflakes) {
      snowflake.draw();
      snowflake.update();
    }
    requestAnimationFrame(animate);
  }

  /* 視窗大小改變時重新調整畫布與雪花數量 */
  addEventListener('resize', () => {
    resize();
    fillSnowflakes();
  });

  resize();
  fillSnowflakes();
  animate();
})();
