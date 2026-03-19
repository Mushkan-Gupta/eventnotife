const authenticate = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authorization header required (Bearer {user})' });
    }
    const token = authHeader.substring(7);
    const user = JSON.parse(Buffer.from(token, 'base64').toString('utf8'));
    if (!user.userId || !user.role) {
      return res.status(401).json({ error: 'Invalid auth token' });
    }
    req.user = user;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Auth parse error' });
  }
};

const requireRole = (roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ error: `Role ${req.user?.role || 'none'} not authorized` });
  }
  next();
};

module.exports = { authenticate, requireRole };

