const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../auth');
const { sendTestEmail } = require('../mailer');

// GET: shows how email is configured (never the key itself).
router.get('/', requireAdmin, (req, res) => {
  const key = process.env.RESEND_API_KEY || '';
  res.json({
    resend_key_present: key.length > 0,
    resend_key_starts_with_re_: key.startsWith('re_'),
    resend_key_has_spaces_or_quotes: /[\s"']/.test(key),
    email_from: process.env.EMAIL_FROM || null,
    email_reply_to: process.env.EMAIL_REPLY_TO || null,
    admin_email_set: Boolean(process.env.ADMIN_EMAIL),
    smtp_host_set: Boolean(process.env.SMTP_HOST),
    route_in_use: key ? 'resend' : 'smtp (will not work on Render free)',
  });
});

// POST {"to": "you@example.com"}: sends one email and returns the real result.
router.post('/', requireAdmin, async (req, res) => {
  const to = (req.body && req.body.to) || process.env.ADMIN_EMAIL;
  if (!to) return res.status(400).json({ ok: false, error: 'No "to" address and ADMIN_EMAIL is not set.' });
  try {
    const via = await sendTestEmail(to);
    res.json({ ok: true, via, to });
  } catch (err) {
    console.error('Test email failed:', err.message);
    res.status(502).json({ ok: false, error: err.message });
  }
});

module.exports = router;
