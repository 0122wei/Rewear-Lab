# 續衣所 ReWear Lab｜A：會員＋購物車

技術：Node.js + Express + MySQL（mysql2）+ express-session + bcryptjs

## 你負責的 API

| 方法 | 路徑 | 說明 |
|---|---|---|
| POST | `/api/register` | 註冊，成功後直接登入 |
| POST | `/api/login` | 登入，account 可用信箱或電話（電話忽略 `-`） |
| POST | `/api/logout` | 登出 |
| GET | `/api/me` | 取得目前登入會員，未登入回 401 |
| PATCH | `/api/me` | 修改姓名／信箱／電話／密碼 |
| GET | `/api/cart` | 查詢購物車（需登入） |
| POST | `/api/cart` | 加入購物車 `{ productId }` |
| POST | `/api/cart/merge` | 登入／註冊後合併訪客購物車 `{ items: [id...] }` |
| DELETE | `/api/cart/:productId` | 移除一件 |
| DELETE | `/api/cart` | 清空購物車 |

錯誤格式和 `BACKEND.md` 一致：`{ message, code, field? }`，message 用中文，前端直接顯示。

## 訪客購物車怎麼保留

1. 未登入時，前端維持現在的做法：購物車 id 存在 localStorage，瀏覽和加購物車都不用登入。
2. 使用者登入或註冊成功後，前端呼叫 `POST /api/cart/merge`，把 localStorage 的 id 陣列送過來。
3. 後端把還沒售出的商品寫進 `cart_items`（重複的自動忽略），回傳合併後的購物車。
4. 前端收到後清掉 localStorage，之後購物車改讀 `GET /api/cart`。
5. 結帳時才要求登入：未登入按結帳，先導去登入頁，登入後 merge，購物車內容不會消失。

## 本機 Demo 啟動

1. 安裝 MySQL，執行 `database/schema.sql` 建資料庫和表。
2. 複製 `.env.example` 成 `.env`，填 MySQL 帳號密碼。
3. `npm install`
4. `npm start`，開 http://localhost:3000

## 開工前要和 B、C 確認的

- `products` 表的欄位（schema.sql 裡是最小版，B 可能要加圖片表、賣家欄位）
- 購物車回傳的商品格式要不要包含 images（目前回傳空陣列，等 B 的商品圖片表定案後在 `src/routes/cart.js` 的 listCart 補 JOIN）
- 結帳成功後由誰清空購物車（建議 C 的訂單模組在交易裡一起刪，或前端呼叫 DELETE /api/cart）

## 報告可以講的重點

- 密碼用 bcrypt 雜湊儲存，不存明碼
- 登入狀態用 Cookie session，前端 fetch 帶 `credentials: 'include'`
- 二手衣每件只有一件：購物車主鍵是 (user_id, product_id)，同一件不會重複加入；加入時檢查 sold，已售出回 409 SOLD_OUT
- 訪客購物車合併：兼顧免登入體驗和會員資料保存
