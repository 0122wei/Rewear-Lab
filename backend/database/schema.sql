-- ============================================================
-- 續衣所 ReWear Lab｜MySQL 資料庫結構（全組共用）
-- 執行方式：mysql -u root -p < schema.sql
-- 或在 MySQL Workbench 開啟本檔後執行
-- ============================================================

CREATE DATABASE IF NOT EXISTS rewear_lab
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE rewear_lab;

-- ------------------------------------------------------------
-- 會員（A 負責）
-- 密碼只存 bcrypt 雜湊（password_hash），絕不存明碼
-- email、phone 都不可重複；電話存去除 - 的格式（0912345678）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(50)  NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  phone         VARCHAR(20)  NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- 商品（B 負責）
-- 二手衣每件只有一個，所以沒有庫存數量欄位，用 sold 標記是否售出
-- seller_id：寄售的會員（平台自有商品可為 NULL）
-- status：上架狀態，賣家申請審核通過後才變成 on_sale
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  seller_id      BIGINT UNSIGNED NULL,
  name           VARCHAR(120) NOT NULL,
  price          INT UNSIGNED NOT NULL,
  category       ENUM('women','men','kids') NOT NULL,
  condition_code ENUM('new','good','fair') NOT NULL,
  size           VARCHAR(20) NOT NULL,
  description    TEXT,
  sold           BOOLEAN NOT NULL DEFAULT FALSE,
  status         ENUM('pending','on_sale','rejected','removed') NOT NULL DEFAULT 'on_sale',
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_product_seller FOREIGN KEY (seller_id)
    REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_products_category (category, status, sold),
  INDEX idx_products_created (created_at)
) ENGINE=InnoDB;

-- 商品圖片：一件商品多張圖，sort_order 最小的是封面
-- image_url 存相對路徑，不要把圖片本身塞進資料庫
CREATE TABLE IF NOT EXISTS product_images (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  product_id BIGINT UNSIGNED NOT NULL,
  image_url  VARCHAR(500) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_image_product FOREIGN KEY (product_id)
    REFERENCES products(id) ON DELETE CASCADE,
  INDEX idx_images_product (product_id, sort_order)
) ENGINE=InnoDB;

-- 首頁輪播廣告
CREATE TABLE IF NOT EXISTS banners (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title            VARCHAR(120) NOT NULL,
  link             VARCHAR(255) NOT NULL,
  background_color VARCHAR(20) NOT NULL,
  image            VARCHAR(500) NOT NULL,
  image_alt        VARCHAR(255) NOT NULL DEFAULT '',
  sort_order       INT NOT NULL DEFAULT 0,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- 購物車（A 負責）
-- 主鍵 (user_id, product_id)：同一件商品不會重複加入
-- 訪客購物車先存在前端 localStorage，登入／註冊後合併進這張表
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cart_items (
  user_id    BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, product_id),
  CONSTRAINT fk_cart_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_cart_product FOREIGN KEY (product_id)
    REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- 收藏（C 負責）
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS favorites (
  user_id    BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, product_id),
  CONSTRAINT fk_fav_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_fav_product FOREIGN KEY (product_id)
    REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- 訂單與訂單明細（C 負責）
-- 訂單編號 id 用字串 RW+日期+序號，由後端產生
-- status：出貨進度 placed／shipped／delivered／cancelled
-- reviewed：一張訂單只能評論一次
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id         VARCHAR(20) PRIMARY KEY,
  user_id    BIGINT UNSIGNED NOT NULL,
  shipping   ENUM('home','store') NOT NULL,
  address    VARCHAR(500) NOT NULL,
  payment    VARCHAR(50) NOT NULL DEFAULT '貨到付款',
  total      INT UNSIGNED NOT NULL,
  status     ENUM('placed','shipped','delivered','cancelled') NOT NULL DEFAULT 'placed',
  reviewed   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_order_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE RESTRICT,
  INDEX idx_orders_user (user_id, created_at)
) ENGINE=InnoDB;

-- 訂單明細：price 是下單當下的價格快照，商品改價不影響舊訂單
CREATE TABLE IF NOT EXISTS order_items (
  order_id   VARCHAR(20) NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  price      INT UNSIGNED NOT NULL,
  PRIMARY KEY (order_id, product_id),
  CONSTRAINT fk_oi_order FOREIGN KEY (order_id)
    REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_oi_product FOREIGN KEY (product_id)
    REFERENCES products(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- 評論（C 負責）
-- stars 1~5 可為 NULL；tags 存 JSON 陣列，例如 ["match","fit"]
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reviews (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id   VARCHAR(20) NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  user_id    BIGINT UNSIGNED NOT NULL,
  stars      TINYINT UNSIGNED NULL,
  tags       JSON NULL,
  comment    TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_review_order_product (order_id, product_id),
  CONSTRAINT fk_review_order FOREIGN KEY (order_id)
    REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_review_product FOREIGN KEY (product_id)
    REFERENCES products(id) ON DELETE CASCADE,
  CONSTRAINT fk_review_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_reviews_product (product_id, created_at),
  CHECK (stars IS NULL OR stars BETWEEN 1 AND 5)
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- 賣家商品申請（B 負責）
-- status 審核狀態：pending 待審核／approved 已通過／rejected 已退回
-- 審核通過後在 products 建一筆，並回填 product_id
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS seller_applications (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id        BIGINT UNSIGNED NOT NULL,
  product_id     BIGINT UNSIGNED NULL,
  name           VARCHAR(120) NOT NULL,
  price          INT UNSIGNED NOT NULL,
  category       ENUM('women','men','kids') NOT NULL,
  condition_code ENUM('new','good','fair') NOT NULL,
  size           VARCHAR(20) NOT NULL DEFAULT '',
  description    TEXT,
  status         ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  review_note    VARCHAR(500) NULL,
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  reviewed_at    TIMESTAMP NULL,
  CONSTRAINT fk_app_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_app_product FOREIGN KEY (product_id)
    REFERENCES products(id) ON DELETE SET NULL,
  INDEX idx_apps_user (user_id, created_at),
  INDEX idx_apps_status (status)
) ENGINE=InnoDB;

-- 賣家申請照片（上傳後存檔案，資料庫只存路徑）
CREATE TABLE IF NOT EXISTS seller_application_images (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  application_id BIGINT UNSIGNED NOT NULL,
  image_url      VARCHAR(500) NOT NULL,
  sort_order     INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_appimg_app FOREIGN KEY (application_id)
    REFERENCES seller_applications(id) ON DELETE CASCADE
) ENGINE=InnoDB;
