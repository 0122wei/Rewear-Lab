function requireLogin(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ message: '請先登入', code: 'UNAUTHORIZED' });
  }
  next();
}

module.exports = { requireLogin };
