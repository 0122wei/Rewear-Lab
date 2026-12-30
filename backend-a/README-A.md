# 續衣所 ReWear Lab｜JSP 版 A 部分（會員＋購物車）

符合老師規定：後端純 JSP（不用 Servlet / Java EE），專案內沒有 .class/.war/.jar/.ear/.java，跑在 Tomcat 10.1。密碼驗證/雜湊用純 JSPF bcrypt（WEB-INF/bcrypt.jspf）。

## 檔案

- `RewearLab/`：整個放進 Tomcat 的 `webapps` 資料夾
  - `products.jsp` 產品列表（B 的起點，先做基本版給 A 測試用）
  - `login.jsp` / `doLogin.jsp` 登入（登入控制用 session）
  - `register.jsp` / `doRegister.jsp` 註冊（密碼 bcrypt 雜湊）
  - `logout.jsp` 登出
  - `addCart.jsp` 加入購物車（寫入 cart_items，檢查庫存，跳轉購物車頁）
  - `cart.jsp` 購物車頁面（讀 cart_items，顯示圖片/數量/金額，Form 三選項）
  - `clearCart.jsp` 清除購物車後回產品列表
  - `removeCart.jsp` 移除單件
  - `checkout.jsp` 確認購買先檢查庫存，不足回購物車；足夠顯示收貨人/金流表單（送出後 C 做 doCheckout.jsp：扣庫存、清購物車、建訂單）
  - `db.jspf` 資料庫連線設定（共用）
  - `WEB-INF/bcrypt.jspf` 純 JSPF bcrypt（驗證＋註冊雜湊）
- `database/alter-jsp.sql`：幫 products 加 stock、cart_items 加 quantity

## 部署步驟

1. MySQL Workbench 執行 `database/alter-jsp.sql`（schema.sql / seed.sql 之前已執行過就不用重跑）
2. 打開 `RewearLab/db.jspf`，把 `YOUR_MYSQL_PASSWORD` 改成你的 MySQL root 密碼（port 已設 3307）
3. MySQL Connector/J 的 jar 不能放在專案裡，改放到 Tomcat 自己的 `lib` 資料夾（伺服器檔案），然後把 `RewearLab` 資料夾複製到 Tomcat 的 `webapps` 裡；若舊版 `WEB-INF/lib` 還在，整包刪除
4. 啟動 Tomcat（bin/startup.bat），瀏覽器開 http://localhost:8080/RewearLab/
5. 用示範帳號登入：ming@example.com / 123456，測試加入購物車

## 老師流程對照

- 產品列表由後端資料庫迴圈印出，含描述、照片、庫存、Form 數量下拉（不超過庫存）＋加入購物車按鈕 ✔
- addCart.jsp 寫入購物車資料表後跳轉 cart.jsp ✔
- cart.jsp 讀購物車資料表，顯示產品/圖片/數量/金額，Form 有確認購買、回產品列表、清除購物車 ✔
- 確認購買先查庫存，不足回購物車頁；足夠進收貨人/金流輸入 ✔（扣庫存與建訂單在 C 的 doCheckout.jsp）
- 會員才能購物：未登入加入購物車會被導向登入頁 ✔
