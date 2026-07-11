const express = require('express');
const router = express.Router();
const { pool } = require('../db');
const { sendPartnerConfirmation, sendPartnerAdminNotification } = require('../mailer');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/partners
// Creates a partner inquiry, saves it, then emails the submitter a
// short confirmation and emails the admin the full details.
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

    try {
      await sendPartnerConfirmation(inquiry);
      await sendPartnerAdminNotification(inquiry);
    } catch (err) {
      // The inquiry is still saved even if email delivery has a problem.
      console.error('Email send failed:', err.message);
    }

    res.status(201).json({ success: true, id: inquiry.id });
  } catch (err) {
    console.error('Partner inquiry failed:', err.message);
    res.status(500).json({ error: 'Something went wrong saving your inquiry. Please try again.' });
  }
});

// GET /api/partners  (admin only, header: x-admin-key)
router.get('/', async (req, res) => {
  if (!process.env.ADMIN_KEY || req.header('x-admin-key') !== process.env.ADMIN_KEY) {
    return res.status(401).json({ error: 'Unauthorized.' });
  }
  try {
    const result = await pool.query(`SELECT * FROM partner_inquiries ORDER BY created_at DESC`);
    res.json({ count: result.rows.length, inquiries: result.rows });
  } catch (err) {
    console.error('Listing partner inquiries failed:', err.message);
    res.status(500).json({ error: 'Could not list inquiries right now.' });
  }
});

module.exports = router;
