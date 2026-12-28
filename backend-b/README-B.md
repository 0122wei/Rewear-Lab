# 續衣所 ReWear Lab｜B：商品＋我要賣

技術：JSP／JSPF + Tomcat 10.1 + MySQL，資料庫使用全組共用的 `rewear_lab`。

後端程式只使用 JSP／JSPF，沒有 Servlet 類別、Java EE 框架或 Part API；圖片上傳的 `multipart/form-data` 在 JSP 內自行解析。

## 功能範圍

- 商品列表：搜尋名稱／描述，依分類、衣況、尺寸、價格、售出狀態篩選，並支援排序
- 商品詳情：顯示 `product_images` 的全部圖片、價格、分類、尺寸、衣況、售出狀態與描述
- 首頁輪播 API：讀取 `banners`
- 我要賣：登入後提交商品資料與 1～5 張圖片，寫入 `seller_applications` 與 `seller_application_images`
- 審核狀態查詢：賣家只能查自己的申請
- 管理者審核：通過後建立 `products(status='on_sale', sold=FALSE)`、複製圖片到 `product_images`，並回填申請的 `product_id`；退回時寫入備註與審核時間
- 圖片上傳：每張上限 5MB，以 magic bytes 檢查 JPG／PNG／WebP／GIF，存到 `images/upload/` 並使用 UUID 檔名；資料庫只存相對路徑

本套件不實作 A 的註冊／修改資料／購物車，也不實作 C 的訂單／收藏／評論。

## 檔案

```text
backend-b/
  README-B.md
  .gitignore
  api.jsp
  products.jsp
  product.jsp
  sell.jsp
  admin.jsp
  login.jsp
  logout.jsp
  WEB-INF/
    product-sell.jspf
    bcrypt.jspf
    db-config.jspf.example
    rewrite.config
  META-INF/context.xml
  database/update-b.sql
  images/upload/.gitkeep
```

## API

| 方法 | 路徑 | 說明 |
|---|---|---|
| GET | `/api/products` | 商品列表，只回 `status='on_sale'`，含已售出商品 |
| GET | `/api/products/{id}` | 商品詳情；非上架中或不存在回 404 |
| GET | `/api/banners` | 首頁輪播 |
| GET | `/api/items` | 目前會員的賣家申請與審核狀態，需登入 |
| GET | `/api/items/{id}` | 單筆賣家申請，需登入且只能查自己的 |
| POST | `/api/items` | 提交賣家申請，需登入，`multipart/form-data` |

`GET /api/products` 支援：

- `q`／`keyword`／`search`：搜尋名稱與描述
- `category`：`women`／`men`／`kids`
- `condition`：`new`／`good`／`fair`
- `size`
- `minPrice`／`maxPrice`
- `sold`：`true`／`false`
- `sort`：`oldest`／`newest`／`priceAsc`／`priceDesc`
- `limit`（上限 500）／`offset`／`exclude`

商品 JSON 符合 `BACKEND.md`：

```json
{
  "id": 2,
  "name": "原色丹寧燈芯絨領外套",
  "price": 1280,
  "category": "men",
  "condition": "good",
  "size": "M",
  "description": "商品描述",
  "images": ["https://example.com/rewear/images/mock/men-denim-jacket.jpg"],
  "sold": false
}
```

`POST /api/items` 欄位：`name`、`price`、`category`、`condition`、`description`、`photos`；`size` 可選。`photos` 必須是 1～5 張圖片，使用同一個欄位名稱。成功回傳 `201` 與 `{ id, status: "pending", message }`。

錯誤格式為 `{ message, code, field? }`。CORS 只允許 `https://0122wei.github.io` 並支援 credentials 與 `OPTIONS`。商品與申請圖片會依 `X-Forwarded-Proto`／`X-Forwarded-Host` 回傳絕對 URL，方便 GitHub Pages 經 tunnel 使用。

## Session 整合介面

B 的 JSP session 正式屬性是：

```text
userId : Long，users.id
```

讀取時相容 `uid` 與 `memberId`，但新整合請統一寫入 `userId`。

A 目前是 Node／Express，Node 的登入 session 不會自動出現在 Tomcat JSP session。正式整合時，登入模組必須在 JSP session 寫入 `userId`，或另外設計共用 session／token 驗證；不要假設只登入 A，B 的 `sell.jsp` 與 `/api/items` 就會自動知道使用者。

為了讓 B 可獨立測試，本套件提供最小 `login.jsp`／`logout.jsp`：

- 只做登入／登出，不做註冊、修改資料或購物車
- 帳號可用 email 或電話，電話會忽略 `-`
- 查 `users.password_hash`，用 `WEB-INF/bcrypt.jspf` 的純 JSPF bcrypt 驗證支援 `$2a$`／`$2b$`／`$2y$`
- 成功後寫入 JSP session `userId`（同時寫入相容屬性 `uid`、`memberId`）

正式整合時可用 A 的登入流程取代這個測試入口，但仍要滿足上面的 `userId` session 介面。

## 資料庫建立

先使用 repo 既有共用檔案，不要修改它們的本體：

1. 在 MySQL Workbench 執行 `backend/database/schema.sql`，建立 `rewear_lab` 與全組資料表。
2. 需要示範商品時，再執行 `backend/database/seed.sql`。
3. B 的管理者審核需要 `users.is_admin`，但共用 schema 原本沒有此欄位。請先取得組員同意，再執行本套件的 `database/update-b.sql`。它可重複執行，只在缺少欄位時新增 `is_admin`。
4. 設定管理者時，在 MySQL 執行類似指令，把 email 換成自己的帳號：

```sql
USE rewear_lab;
UPDATE users SET is_admin = TRUE WHERE email = 'your-email@example.com';
```

設定後重新登入，再開 `admin.jsp`。

## 部署到 Tomcat

1. 先備份目前的 Tomcat `webapps/rewear/` 與 MySQL。
2. 把 `backend-b/` **裡面的內容**複製到 Tomcat `webapps/rewear/`，覆蓋同名 B 檔案。
3. 保留既有 `css/`、`js/`、`images/` 與 `WEB-INF/lib/` 內的 MySQL Connector/J jar。本套件頁面有內嵌基本 CSS，不依賴舊 header／footer。
4. 把 `WEB-INF/db-config.jspf.example` 複製成 `WEB-INF/db-config.jspf`。
5. 資料庫連線優先使用環境變數：

```text
REWEAR_DB_URL
REWEAR_DB_USER
REWEAR_DB_PASSWORD
```

也可以只在本機 `WEB-INF/db-config.jspf` 填入自己的 MySQL 帳號密碼。實際 `db-config.jspf` 已列入 `.gitignore`，不可上傳 GitHub，也不可把真實密碼寫進 README、SQL 或程式碼。

6. 確認 `images/upload/` 存在，且 Tomcat 對它有寫入權限。
7. 重新啟動 Tomcat，讓 `META-INF/context.xml` 與 `WEB-INF/rewrite.config` 生效。

部署後 B 頁面路徑以 context path `/rewear` 為例：

```text
http://localhost:8080/rewear/products.jsp
http://localhost:8080/rewear/product.jsp?id=2
http://localhost:8080/rewear/login.jsp
http://localhost:8080/rewear/sell.jsp
http://localhost:8080/rewear/admin.jsp
http://localhost:8080/rewear/api/products
http://localhost:8080/rewear/api/products/2
http://localhost:8080/rewear/api/banners
http://localhost:8080/rewear/api/items
```

如果 `/api/products` 回 404，先測 `api.jsp?path=products`；能開代表 JSP 與資料庫正常，只是 RewriteValve 尚未生效，請確認已重啟 Tomcat。

## 加入購物車整合點

二手商品每件只有一件，商品列表與詳情頁的 Form 固定送出：

```text
POST addCart.jsp
productId=<products.id>
qty=1
```

`addCart.jsp` 由 A／整合負責，本 B 套件不建立購物車資料表，也不處理購物車新增／刪除／查詢。若整合環境尚未提供 `addCart.jsp`，按下加入購物車會 404，這是預期的整合缺口。

## 測試步驟

1. 開 `products.jsp`，確認 seed 商品、圖片、搜尋與篩選正常。
2. 點商品進 `product.jsp`，確認多張圖片與相關商品正常。
3. 開 `/api/products`、`/api/products/2`、`/api/banners`，確認 JSON 與圖片絕對 URL。
4. 用 A 註冊的帳號或 seed 帳號開 `login.jsp` 登入。
5. 開 `sell.jsp`，提交含 1～5 張圖片的申請，確認狀態為待審核。
6. 開 `/api/items`，確認只看到自己的申請。
7. 執行 `database/update-b.sql` 並把測試帳號設為管理者，重新登入後開 `admin.jsp`。
8. 審核通過一筆申請，確認賣家狀態變已通過，且新商品出現在 `products.jsp` 與 `/api/products`。
9. 再提交一筆並退回，確認狀態與審核備註正確。

## 上傳 GitHub

把整個 `backend-b/` 資料夾上傳到 repo 根目錄，不要只拖裡面的檔案，也不要把 `backend-b` 內容直接覆蓋 repo 根目錄前端。

不要上傳：

- 實際 `WEB-INF/db-config.jspf`
- 任何真實或猜測的資料庫密碼
- `images/upload/` 內的使用者上傳圖片
- 整個本機 `webapps/rewear/` 備份

## 目前驗證狀態

本套件已做靜態檢查：JSP delimiter、禁止 Servlet／Part API、舊 schema 關鍵字、SQL 欄位對照共用 schema、無密碼與 ZIP 清單。bcrypt 演算法已用 seed 的已知雜湊向量在原型中驗證。

尚未在 Tomcat／MySQL 環境 live test；部署後請依上面步驟實測登入、圖片上傳、管理者審核與 API。
