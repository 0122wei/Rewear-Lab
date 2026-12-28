# Rewear-Lab 模組 C（訂單＋出貨進度＋收藏＋評論＋訂單確認信）

## 檔案清單（純 JSP，不含任何 .java / .class / .jar / .war / .ear）
- `jsp/db_conn.jsp`：資料庫連線、XSS 防護、純 JDK SSLSocket 寄信工具
- `jsp/checkout.jsp`：結帳與收件資料表單
- `jsp/order_create.jsp`：建立訂單、寫入明細、清空購物車、寄送訂單確認信
- `jsp/orders.jsp`：會員訂單紀錄與視覺化出貨進度條
- `jsp/order_status_update.jsp`：後台更新訂單出貨進度與物流單號
- `jsp/favorite_toggle.jsp`：AJAX 切換商品收藏（回傳 JSON）
- `jsp/favorites.jsp`：會員收藏清單頁
- `jsp/review_add.jsp`：新增商品評分與文字評論
- `jsp/product_reviews.jsp`：商品評論與收藏互動頁
- `database/module_c_schema.sql`：模組 C 所需四張資料表 SQL

## 上傳至 GitHub 步驟
1. 解壓縮本檔案，取得 `jsp/` 與 `database/` 兩個資料夾。
2. 開啟 `https://github.com/0122wei/Rewear-Lab`：
   - 在專案根目錄點選 **Add file → Upload files**，直接拖曳整個 `jsp/` 資料夾上傳。
   - 點進 `database/` 資料夾，視需要將 `module_c_schema.sql` 上傳或合併進 `Rewear_Lab_db.sql`。
3. 勾選 **Create a new branch for this commit and start a pull request** 送出即可。
