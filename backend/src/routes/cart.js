const express = require('express');
const pool = require('../db');
const { requireLogin } = require('../middleware/auth');

const router = express.Router();
router.use(requireLogin);

function validProductId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function listCart(userId) {
  const [rows] = await pool.query(
    `SELECT p.id, p.name, p.price, p.category, p.condition_code AS condition,
            p.size, p.description, p.sold
     FROM cart_items c
     JOIN products p ON p.id = c.product_id
     WHERE c.user_id = ?
     ORDER BY c.created_at ASC`,
    [userId]
  );
  // images 由 B 的商品模組補上；先回傳空陣列，前端格式不會壞掉
  return rows.map(row => ({ ...row, sold: Boolean(row.sold), images: [] }));
}

// GET /api/cart：查詢自己的購物車
router.get('/', async (req, res, next) => {
  try {
    res.json(await listCart(req.session.userId));
  } catch (error) {
    next(error);
  }
});

// POST /api/cart：加入一件商品 { productId }
router.post('/', async (req, res, next) => {
  try {
    const productId = validProductId(req.body.productId);
    if (!productId) {
      return res.status(400).json({ message: '商品編號不正確', code: 'VALIDATION_ERROR', field: 'productId' });
    }

    const [[product]] = await pool.query('SELECT id, sold FROM products WHERE id = ?', [productId]);
    if (!product) {
      return res.status(404).json({ message: '找不到這件商品', code: 'NOT_FOUND' });
    }
    if (product.sold) {
      return res.status(409).json({ message: '這件商品已售出', code: 'SOLD_OUT', soldIds: [productId] });
    }

    await pool.query(
      'INSERT IGNORE INTO cart_items (user_id, product_id) VALUES (?, ?)',
      [req.session.userId, productId]
    );
    res.status(201).json(await listCart(req.session.userId));
  } catch (error) {
    next(error);
  }
});

// POST /api/cart/merge：登入或註冊後，把訪客 localStorage 的商品 id 合併進來
// body: { items: [1, 2, 3] }；已售出或不存在的商品自動略過
router.post('/merge', async (req, res, next) => {
  try {
    const ids = [...new Set((Array.isArray(req.body.items) ? req.body.items : [])
      .map(validProductId)
      .filter(Boolean))];

    if (ids.length > 0) {
      const [available] = await pool.query(
        'SELECT id FROM products WHERE sold = FALSE AND id IN (?)',
        [ids]
      );
      for (const { id } of available) {
        await pool.query(
          'INSERT IGNORE INTO cart_items (user_id, product_id) VALUES (?, ?)',
          [req.session.userId, id]
        );
      }
    }

    res.json(await listCart(req.session.userId));
  } catch (error) {
    next(error);
  }
});

// DELETE /api/cart/:productId：移除一件商品
router.delete('/:productId', async (req, res, next) => {
  try {
    const productId = validProductId(req.params.productId);
    if (!productId) {
      return res.status(400).json({ message: '商品編號不正確', code: 'VALIDATION_ERROR' });
    }
    await pool.query(
      'DELETE FROM cart_items WHERE user_id = ? AND product_id = ?',
      [req.session.userId, productId]
    );
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

// DELETE /api/cart：清空購物車（結帳成功後由 C 的訂單模組呼叫或前端呼叫）
router.delete('/', async (req, res, next) => {
  try {
    await pool.query('DELETE FROM cart_items WHERE user_id = ?', [req.session.userId]);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

module.exports = router;
