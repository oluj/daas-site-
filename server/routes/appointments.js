const express = require('express');
const router = express.Router();
const { pool } = require('../db');
const { requireAdmin } = require('../auth');
const { sendClientConfirmation, sendAdminNotification } = require('../mailer');

const ALL_SLOTS = [
  '9:00 AM', '10:00 AM', '11:00 AM', '12:00 PM',
  '1:00 PM', '2:00 PM', '3:00 PM', '4:00 PM',
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.get('/availability', async (req, res) => {
  const { date } = req.query;
  if (!date) return res.status(400).json({ error: 'date is required.' });

  try {
    const result = await pool.query(
      `SELECT time_slot FROM appointments WHERE date = $1 AND status != 'cancelled'`,
      [date]
    );
    const booked = result.rows.map(r => r.time_slot);
    const available = ALL_SLOTS.filter(s => !booked.includes(s));
    res.json({ date, available, booked });
  } catch (err) {
    console.error('Availability check failed:', err.message);
    res.status(500).json({ error: 'Could not check availability right now.' });
  }
});

router.post('/', async (req, res) => {
  const { name, organization, email, phone, interest, date, time_slot, message } = req.body || {};

  if (!name || !organization || !email || !phone || !interest || !date || !time_slot || !message) {
    return res.status(400).json({ error: 'All fields are required.' });
  }
  if (!EMAIL_PATTERN.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }
  if (!ALL_SLOTS.includes(time_slot)) {
    return res.status(400).json({ error: 'That time slot is not recognized.' });
  }

  try {
    const existing = await pool.query(
      `SELECT id FROM appointments WHERE date = $1 AND time_slot = $2 AND status != 'cancelled'`,
      [date, time_slot]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'That time slot was just booked. Please pick another.' });
    }

    const insert = await pool.query(
      `INSERT INTO appointments (name, organization, email, phone, interest, date, time_slot, message)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [name, organization, email, phone, interest, date, time_slot, message]
    );
    const booking = { id: insert.rows[0].id, name, organization, email, phone, interest, date, time_slot, message };

    // Reply to the visitor now; send the emails in the background.
    Promise.all([sendClientConfirmation(booking), sendAdminNotification(booking)])
      .catch(err => console.error('Email send failed:', err.message));

    res.status(201).json({ success: true, id: booking.id });
  } catch (err) {
    console.error('Booking failed:', err.message);
    res.status(500).json({ error: 'Something went wrong saving your booking. Please try again.' });
  }
});

router.get('/', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(`SELECT * FROM appointments ORDER BY date DESC, time_slot ASC`);
    res.json({ count: result.rows.length, appointments: result.rows });
  } catch (err) {
    console.error('Listing appointments failed:', err.message);
    res.status(500).json({ error: 'Could not list appointments right now.' });
  }
});

const APPOINTMENT_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'];

router.patch('/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id.' });
  if (!APPOINTMENT_STATUSES.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${APPOINTMENT_STATUSES.join(', ')}.` });
  }
  try {
    const result = await pool.query(`UPDATE appointments SET status = $1 WHERE id = $2 RETURNING *`, [status, id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Appointment not found.' });
    res.json({ success: true, appointment: result.rows[0] });
  } catch (err) {
    console.error('Updating appointment failed:', err.message);
    res.status(500).json({ error: 'Could not update the appointment right now.' });
  }
});

module.exports = router;
