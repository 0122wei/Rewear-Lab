-- B｜商品＋我要賣 migration（可重複執行）
-- 前提：已先用組員共用 backend/database/schema.sql 建立 rewear_lab。
-- 本檔不修改 schema.sql 本體；執行前請先取得組員同意。
-- 用途：users 原本沒有管理者欄位，B 的 admin.jsp 需要 is_admin 判斷審核權限。

USE rewear_lab;

SET @has_is_admin = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND COLUMN_NAME = 'is_admin'
);
SET @sql = IF(
  @has_is_admin = 0,
  'ALTER TABLE users ADD COLUMN is_admin BOOLEAN NOT NULL DEFAULT FALSE',
  'SELECT ''users.is_admin already exists'' AS message'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 設定管理者時，把下面 email 換成自己的帳號後，移除註解再執行：
-- UPDATE users SET is_admin = TRUE WHERE email = 'your-email@example.com';
