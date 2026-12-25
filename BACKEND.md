# 續衣所 ReWear Lab｜後端 API 規格

前端只透過 `js/api.js` 呼叫後端，不需修改前端程式。後端完成後，刪除 `index.html` 裡載入 `js/mock.js` 的那一行即可。

## 共通約定

- 網址前綴：`/api`
- 登入：Cookie session（前端送出時帶 `credentials: 'include'`）
- 成功：回傳 JSON；沒有內容時回傳 `204`
- 失敗：HTTP 狀態碼加上 JSON：

```json
{ "message": "給使用者看的訊息", "code": "錯誤代碼", "field": "出錯欄位（選填）" }
```

| code | 狀態碼 | 時機 |
|---|---|---|
| `UNAUTHORIZED` | 401 | 未登入 |
| `AUTH_FAILED` | 401 | 帳號或密碼錯誤（`field: "account"`） |
| `EMAIL_TAKEN`／`PHONE_TAKEN` | 409 | 信箱或電話已被註冊（`field: "email"`／`"phone"`） |
| `SOLD_OUT` | 409 | 結帳時有商品已售出，另附 `soldIds: [id, …]` |
| `ALREADY_REVIEWED` | 409 | 訂單已評論過 |
| `NOT_FOUND` | 404 | 找不到商品或訂單 |

前端直接顯示 `message`，所以訊息請用中文。

## 資料格式

**商品**

```json
{
  "id": 2,
  "name": "原色丹寧燈芯絨領外套",
  "price": 1280,
  "category": "men",
  "condition": "good",
  "size": "M",
  "description": "商品描述",
  "images": ["https://…/1.jpg", "https://…/2.jpg"],
  "sold": false
}
```

- `category`：`women`／`men`／`kids`
- `condition`：`new`（全新）／`good`（狀況良好）／`fair`（狀況尚可）
- `images`：可以有多張，第一張是封面

**會員**：`{ name, email, phone }`，不要回傳密碼。

**訂單**

```json
{
  "id": "RW202612250001",
  "items": ["商品物件", "…"],
  "shipping": "home",
  "address": "收件地址或超商門市",
  "payment": "貨到付款",
  "reviewed": false
}
```

- `shipping`：`home`（宅配）／`store`（超商）

**評論**

```json
{
  "orderId": "RW202612250001",
  "productId": 2,
  "productName": "原色丹寧燈芯絨領外套",
  "stars": 5,
  "tags": ["match", "fit"],
  "comment": "很喜歡",
  "date": "2026/12/25"
}
```

- `stars`：1～5，沒評分時為 `null`
- `tags`：`match`（狀況與描述相符）、`fit`（尺寸合適）、`pack`（包裝完整）

**輪播廣告**：`{ title, link, backgroundColor, image, imageAlt }`。`title` 用 `\n` 換行。

## API

🔒 表示需要登入，未登入時回傳 401 `UNAUTHORIZED`。

| 方法 | 路徑 | 傳送 | 回傳 |
|---|---|---|---|
| GET | `/products` | 網址參數 `category`、`limit`、`exclude`（排除某商品 id） | 商品陣列（含已售出） |
| GET | `/products/:id` | | 商品，找不到時 404 |
| GET | `/banners` | | 廣告陣列 |
| GET | `/me` 🔒 | | 會員（開站時用來恢復登入狀態） |
| POST | `/login` | `{ account, password }`，`account` 可以是信箱或電話 | 會員，並建立 session |
| POST | `/register` | `{ name, email, phone, password }` | 會員，並直接登入 |
| PATCH | `/me` 🔒 | 只傳要修改的欄位；有 `password` 時才改密碼 | 更新後的會員 |
| POST | `/logout` | | 204 |
| GET | `/favorites` 🔒 | | 商品陣列 |
| PUT | `/favorites/:id` 🔒 | | 204（收藏） |
| DELETE | `/favorites/:id` 🔒 | | 204（取消收藏） |
| GET | `/orders` 🔒 | | 自己的訂單陣列，新的在前 |
| GET | `/orders/:id` 🔒 | | 訂單；不是自己的也回傳 404 |
| POST | `/orders` 🔒 | `{ items: [商品 id], shipping, address }` | 訂單；有商品已售出時回傳 409 `SOLD_OUT` |
| POST | `/orders/:id/review` 🔒 | `{ items: [{ id, stars, tags, comment }] }` | 任意 JSON |
| GET | `/reviews` | 網址參數 `productId`、`orderId`、`limit` | 評論陣列，新的在前 |
| POST | `/items` 🔒 | `multipart/form-data`，見下方 | 任意 JSON |

## 規則

- **二手衣每件只有一個**：建立訂單後，訂單內的商品都要標記為 `sold: true`，同一件商品不能再被結帳。
- **評論**：
  - 每張訂單只能評論一次，評論後把訂單的 `reviewed` 設為 `true`。
  - `stars`、`tags`、`comment` 都是選填。
- **我要賣（`POST /items`）**：
  - 欄位：`name`、`price`、`category`、`condition`、`description`、`photos`。
  - `photos` 是 1～5 張圖片檔，使用同一個欄位名稱上傳。
  - 沒有照片時回傳 400，並帶 `field: "photos"`。
- **登入帳號**：用電話登入時，請忽略電話號碼裡的 `-`。
