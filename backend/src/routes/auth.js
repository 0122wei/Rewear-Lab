const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { requireLogin } = require('../middleware/auth');

const router = express.Router();

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, phone: user.phone };
}

function normalizePhone(phone) {
  return String(phone || '').replaceAll('-', '').trim();
}

async function findUserById(id) {
  const [[user]] = await pool.query(
    'SELECT id, name, email, phone FROM users WHERE id = ?',
    [id]
  );
  return user || null;
}

// GET /api/me：開站時恢復登入狀態
router.get('/me', requireLogin, async (req, res, next) => {
  try {
    const user = await findUserById(req.session.userId);
    if (!user) {
      req.session.destroy(() => {});
      return res.status(401).json({ message: '請先登入', code: 'UNAUTHORIZED' });
    }
    res.json(publicUser(user));
  } catch (error) {
    next(error);
  }
});

// POST /api/register：註冊後直接登入
router.post('/register', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = normalizePhone(req.body.phone);
    const password = String(req.body.password || '');

    if (!name || !email || !phone || password.length < 6) {
      return res.status(400).json({
        message: '請完整填寫資料，密碼至少 6 個字元',
        code: 'VALIDATION_ERROR'
      });
    }

    const [[existing]] = await pool.query(
      'SELECT email, phone FROM users WHERE email = ? OR phone = ? LIMIT 1',
      [email, phone]
    );
    if (existing?.email === email) {
      return res.status(409).json({ message: '這個信箱已被註冊', code: 'EMAIL_TAKEN', field: 'email' });
    }
    if (existing?.phone === phone) {
      return res.status(409).json({ message: '這個電話已被註冊', code: 'PHONE_TAKEN', field: 'phone' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO users (name, email, phone, password_hash) VALUES (?, ?, ?, ?)',
      [name, email, phone, passwordHash]
    );

    req.session.userId = result.insertId;
    res.status(201).json(publicUser(await findUserById(result.insertId)));
  } catch (error) {
    next(error);
  }
});

// POST /api/login：account 可以是信箱或電話，電話忽略 -
router.post('/login', async (req, res, next) => {
  try {
    const account = String(req.body.account || '').trim();
    const password = String(req.body.password || '');
    const phone = normalizePhone(account);

    const [[user]] = await pool.query(
      `SELECT id, name, email, phone, password_hash
       FROM users
       WHERE LOWER(email) = LOWER(?) OR phone = ?
       LIMIT 1`,
      [account, phone]
    );

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({
        message: '帳號或密碼錯誤',
        code: 'AUTH_FAILED',
        field: 'account'
      });
    }

    req.session.userId = user.id;
    res.json(publicUser(user));
  } catch (error) {
    next(error);
  }
});

// PATCH /api/me：只修改有傳入的欄位
router.patch('/me', requireLogin, async (req, res, next) => {
  try {
    const fields = [];
    const values = [];

    if (req.body.name != null) {
      fields.push('name = ?');
      values.push(String(req.body.name).trim());
    }
    if (req.body.email != null) {
      fields.push('email = ?');
      values.push(String(req.body.email).trim().toLowerCase());
    }
    if (req.body.phone != null) {
      fields.push('phone = ?');
      values.push(normalizePhone(req.body.phone));
    }
    if (req.body.password) {
      if (String(req.body.password).length < 6) {
        return res.status(400).json({ message: '密碼至少 6 個字元', code: 'VALIDATION_ERROR', field: 'password' });
      }
      fields.push('password_hash = ?');
      values.push(await bcrypt.hash(String(req.body.password), 10));
    }

    if (fields.length > 0) {
      values.push(req.session.userId);
      await pool.query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
    }

    res.json(publicUser(await findUserById(req.session.userId)));
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      const field = error.message.includes('email') ? 'email' : 'phone';
      return res.status(409).json({
        message: field === 'email' ? '這個信箱已被註冊' : '這個電話已被註冊',
        code: field === 'email' ? 'EMAIL_TAKEN' : 'PHONE_TAKEN',
        field
      });
    }
    next(error);
  }
});

// POST /api/logout
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.status(204).end();
  });
});

module.exports = router;
