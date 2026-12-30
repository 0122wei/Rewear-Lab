-- 老師 JSP 流程需要「庫存數量」與「購物車數量」
-- 二手衣每件只有一件，stock 預設 1，下拉選單數量就只有 1
USE rewear_lab;

ALTER TABLE products
  ADD COLUMN stock INT UNSIGNED NOT NULL DEFAULT 1 AFTER sold;

ALTER TABLE cart_items
  ADD COLUMN quantity INT UNSIGNED NOT NULL DEFAULT 1 AFTER product_id;

-- 已售出的商品庫存歸零
UPDATE products SET stock = 0 WHERE sold = TRUE;
