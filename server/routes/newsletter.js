const express = require('express');
const router = express.Router();
const { pool } = require('../db');
const { sendNewsletterWelcome } = require('../mailer');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/', async (req, res) => {
  const { email } = req.body || {};

  if (!email || !EMAIL_PATTERN.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }

  try {
    const existing = await pool.query(`SELECT id FROM newsletter_subscribers WHERE email = $1`, [email]);

    if (existing.rows.length === 0) {
      await pool.query(`INSERT INTO newsletter_subscribers (email) VALUES ($1)`, [email]);
      try {
        await sendNewsletterWelcome({ email });
      } catch (err) {
        console.error('Email send failed:', err.message);
      }
    }

    res.status(201).json({ success: true });
  } catch (err) {
    console.error('Newsletter signup failed:', err.message);
    res.status(500).json({ error: 'Something went wrong subscribing you. Please try again.' });
  }
});

router.get('/', async (req, res) => {
  if (!process.env.ADMIN_KEY || req.header('x-admin-key') !== process.env.ADMIN_KEY) {
    return res.status(401).json({ error: 'Unauthorized.' });
  }
  try {
    const result = await pool.query(`SELECT * FROM newsletter_subscribers ORDER BY subscribed_at DESC`);
    res.json({ count: result.rows.length, subscribers: result.rows });
  } catch (err) {
    console.error('Listing subscribers failed:', err.message);
    res.status(500).json({ error: 'Could not list subscribers right now.' });
  }
});

module.exports = router;
