import crypto from 'node:crypto';

export function safeCompare(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') {
    return false;
  }
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function requireAdminAuth(req, res, next) {
  const expectedKey = process.env.ADMIN_API_KEY;
  if (!expectedKey) {
    if (process.env.NODE_ENV === 'production') {
      return res.status(500).json({ ok: false, error: 'ADMIN_API_KEY is not configured' });
    }
    return next();
  }

  const authHeader = req.get('Authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || !safeCompare(token, expectedKey)) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }
  next();
}
