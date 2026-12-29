# 續衣所 ReWear Lab｜模組 C：訂單＋收藏＋評論＋訂單確認信

技術：**純 JSP／JSPF + Tomcat 10.1 + MySQL**（共用全組 `rewear_lab` 資料庫），與 `backend-b/` 架構一致。
嚴格不含 `.class`、`.war`、`.jar`、`.ear`、`.java` 或任何 Java EE / Servlet 類別；寄信使用 JDK 內建 `SSLSocket`。

## 資料夾結構

```text
backend-c/
  README-C.md
  .gitignore
  checkout.jsp               # 結帳頁（支援 cart_items 購物車與 ?product_id= 單件直購）
  order_create.jsp           # 建立訂單（交易鎖定商品、扣 stock 庫存、sold 同步、價格快照、清購物車、寄確認信）
  orders.jsp                 # 我的訂單、出貨進度條、取消／收貨與評論表單
  order_status_update.jsp    # 狀態更新（placed→shipped→delivered / placed→cancelled 並補回 stock 與 sold=FALSE）
  favorites.jsp              # 我的收藏列表
  favorite_toggle.jsp        # 新增／移除／切換收藏
  product_reviews.jsp        # 商品公開評論頁（支援 ?product_id= 或 ?id=）
  review_add.jsp             # 送出評論（整單多商品表單或單商品呼叫，每張訂單限一次）
  WEB-INF/
    common-c.jspf            # 共用函式、防 XSS/JSON 跳脫、訂單編號產生器與頁面樣式
    db-config.jspf.example   # 資料庫連線範本（對齊 backend-b 的 getConn() 與環境變數）
    mail-config.jspf.example # Gmail SMTP SSLSocket 寄信範本（無真密碼）
```

## 本機設定步驟

1. **建立共用資料庫**：直接執行專案既有的 `backend/database/schema.sql`（本模組不另建重複 SQL）。
2. **設定資料庫連線**：將 `WEB-INF/db-config.jspf.example` 複製為 `WEB-INF/db-config.jspf`（已在 `.gitignore` 中，**切勿上傳 GitHub**），填入本機 MySQL 密碼（範本預設 port 為 `3307` 配合整合環境，若本機為 `3306` 請自行調整，或改設環境變數 `REWEAR_DB_URL`、`REWEAR_DB_USER`、`REWEAR_DB_PASSWORD`）。
3. **設定 Gmail 訂單確認信（選填）**：將 `WEB-INF/mail-config.jspf.example` 複製為 `WEB-INF/mail-config.jspf`（**切勿上傳 GitHub**），填入寄件 Gmail 與 16 碼應用程式密碼（或設環境變數 `REWEAR_SMTP_USER`、`REWEAR_SMTP_PASS`）。未設定時系統不會失敗，會自動改顯示確認信內容預覽。
4. **確認 JDBC 驅動**：確保 Tomcat 10.1 的 `lib/` 已有 `mysql-connector-j-*.jar`（與 `backend-b` 共用）。

## 對齊 `backend/database/schema.sql` 說明

- **`products`**：下單交易中以 `SELECT ... FOR UPDATE` 鎖定商品並檢查 `stock > 0`，執行 `UPDATE products SET stock = stock - 1, sold = ? WHERE id = ? AND sold = FALSE AND status = 'on_sale' AND stock >= 1`（扣到 0 時才標記 `sold = TRUE`），防止超賣；取消未出貨訂單時自動補回 `stock = stock + 1` 與 `sold = FALSE`。
- **`cart_items`**：主鍵 `(user_id, product_id)`，無 `quantity` 欄位；下單完成後自動刪除已購商品。
- **`orders`**：編號格式為 `RW` + `yyyyMMdd` + 4 位流水號（例如 `RW202612280001`，長度 14 <= `VARCHAR(20)`）；`shipping` 限定 `home`／`store`；`status` 依 `placed`→`shipped`→`delivered`（取消 `placed`→`cancelled` 時自動補回 `products.stock + 1` 並恢復 `products.sold = FALSE`）。
- **`order_items`**：寫入下單當下的商品 `price` 快照。
- **`reviews`**：`stars` 允許 `NULL` 或 `1~5`；`tags` 以 JSON 陣列存入（例如 `["match","fit"]`）；送出後將 `orders.reviewed` 設為 `TRUE`，落實「一張訂單只能評論一次」。

## 與前端／`backend-b` 串接備註

- **Session 鍵值**：目前自動相容讀取 `userId`、`user_id`、`uid`、`rewear_user_id`、`memberId`、`member_id`；若 `backend-b/login.jsp` 使用其他鍵名，只要調整各支 JSP 的鍵名清單即可。
- **部署同一個 Context**：Tomcat 預設不會跨不同 WebApp 共用 Session，整合時建議將 `backend-b/` 與 `backend-c/` 放在同一個 WebApp 底下（例如 `/rewear/backend-b/` 與 `/rewear/backend-c/`），登入狀態即可無縫共用。
- **頁面路徑常數**：統一寫在 `WEB-INF/common-c.jspf` 頂端（`C_LOGIN_URL`、`C_PRODUCTS_URL`、`C_PRODUCT_URL`、`C_HOME_URL`）。
- **JSON 模式**：`favorites.jsp`、`favorite_toggle.jsp`、`orders.jsp`、`order_create.jsp`、`order_status_update.jsp`、`product_reviews.jsp`、`review_add.jsp` 皆支援加上 `?format=json`（或 `Accept: application/json`）回傳 JSON，方便前端 JS 串接。
