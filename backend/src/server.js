require('dotenv').config();

const path = require('path');
const express = require('express');
const session = require('express-session');
const authRouter = require('./routes/auth');
const cartRouter = require('./routes/cart');

const app = express();
const port = Number(process.env.PORT || 3000);

app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-only-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    // 本機 Demo 用 http，所以 secure 必須是 false；正式上線 https 再改 true
    secure: false,
    maxAge: 1000 * 60 * 60 * 24 * 7
  }
}));

// A 負責：會員 + 購物車
app.use('/api', authRouter);
app.use('/api/cart', cartRouter);

// 之後 B、C 的路由加在這裡，例如：
// app.use('/api/products', require('./routes/products'));
// app.use('/api/orders', require('./routes/orders'));

// 前端靜態檔案：把這個 server.js 放進 repo 後，路徑依實際位置調整
// 目前假設後端資料夾和 index.html 在同一層的上一層
app.use(express.static(path.join(__dirname, '..', '..', 'repo')));

app.use((error, req, res, next) => {
  console.error(error);
  console.error(error);
  res.status(500).json({ message: '伺服器發生錯誤，請稍後再試', code: 'SERVER_ERROR' });
});

app.listen(port, () => {
  console.log(`ReWear Lab server: http://localhost:${port}`);
});
