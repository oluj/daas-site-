// Admin authentication for the messages dashboard and the GET/PATCH admin
// endpoints. The key is the ADMIN_KEY environment variable, sent by the
// admin page in the "x-admin-key" header.

const crypto = require('crypto');

const MAX_FAILURES = 10;           // wrong keys allowed per window, per IP
const WINDOW_MS = 15 * 60 * 1000;  // 15 minutes
const failures = new Map();        // ip -> { count, resetAt }

function keysMatch(supplied, expected) {
  const a = crypto.createHash('sha256').update(String(supplied || '')).digest();
  const b = crypto.createHash('sha256').update(String(expected || '')).digest();
  return crypto.timingSafeEqual(a, b);
}

function requireAdmin(req, res, next) {
  const expected = process.env.ADMIN_KEY;
  if (!expected) {
    return res.status(503).json({ error: 'Admin access is not configured on the server (ADMIN_KEY is missing).' });
  }

  const ip = req.ip || 'unknown';
  const now = Date.now();
  let record = failures.get(ip);
  if (record && record.resetAt <= now) {
    failures.delete(ip);
    record = undefined;
  }
  if (record && record.count >= MAX_FAILURES) {
    return res.status(429).json({ error: 'Too many failed attempts. Try again in a few minutes.' });
  }

  if (!keysMatch(req.header('x-admin-key'), expected)) {
    const current = record || { count: 0, resetAt: now + WINDOW_MS };
    current.count += 1;
    failures.set(ip, current);
    return res.status(401).json({ error: 'Unauthorized.' });
  }

  failures.delete(ip);
  next();
}

module.exports = { requireAdmin };
