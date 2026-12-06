const express = require('express');
const router = express.Router();
const { pool } = require('../db');
const { requireAdmin } = require('../auth');
const { sendPartnerConfirmation, sendPartnerAdminNotification } = require('../mailer');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/', async (req, res) => {
  const { name, organization, email, partnership_type, message } = req.body || {};

  if (!name || !organization || !email || !partnership_type || !message) {
    return res.status(400).json({ error: 'All fields are required.' });
  }
  if (!EMAIL_PATTERN.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }

  try {
    const insert = await pool.query(
      `INSERT INTO partner_inquiries (name, organization, email, partnership_type, message)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [name, organization, email, partnership_type, message]
    );
    const inquiry = { id: insert.rows[0].id, name, organization, email, partnership_type, message };

    // Reply to the visitor now; send the emails in the background.
    Promise.all([sendPartnerConfirmation(inquiry), sendPartnerAdminNotification(inquiry)])
      .catch(err => console.error('Email send failed:', err.message));

    res.status(201).json({ success: true, id: inquiry.id });
  } catch (err) {
    console.error('Partner inquiry failed:', err.message);
    res.status(500).json({ error: 'Something went wrong saving your inquiry. Please try again.' });
  }
});

router.get('/', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(`SELECT * FROM partner_inquiries ORDER BY created_at DESC`);
    res.json({ count: result.rows.length, inquiries: result.rows });
  } catch (err) {
    console.error('Listing partner inquiries failed:', err.message);
    res.status(500).json({ error: 'Could not list inquiries right now.' });
  }
});

const INQUIRY_STATUSES = ['new', 'read', 'replied', 'closed'];

router.patch('/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id.' });
  if (!INQUIRY_STATUSES.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${INQUIRY_STATUSES.join(', ')}.` });
  }
  try {
    const result = await pool.query(`UPDATE partner_inquiries SET status = $1 WHERE id = $2 RETURNING *`, [status, id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Inquiry not found.' });
    res.json({ success: true, inquiry: result.rows[0] });
  } catch (err) {
    console.error('Updating inquiry failed:', err.message);
    res.status(500).json({ error: 'Could not update the inquiry right now.' });
  }
});

module.exports = router;
