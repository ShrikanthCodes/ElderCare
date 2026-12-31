function requireAuth(req, res, next) {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ error: 'Please login to continue' });
  }
  next();
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.session || !req.session.userId) {
      return res.status(401).json({ error: 'Please login to continue' });
    }
    if (req.session.role !== role) {
      return res.status(403).json({ error: 'Access denied for this role' });
    }
    next();
  };
}

module.exports = { requireAuth, requireRole };
