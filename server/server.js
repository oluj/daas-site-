require('dotenv').config();
const express = require('express');
const path = require('path');
const cors = require('cors');
const { initDb } = require('./db');
const appointmentsRouter = require('./routes/appointments');
const partnersRouter = require('./routes/partners');
const newsletterRouter = require('./routes/newsletter');
const emailTestRouter = require('./routes/emailtest');

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.use('/api/appointments', appointmentsRouter);
app.use('/api/partners', partnersRouter);
app.use('/api/newsletter', newsletterRouter);
app.use('/api/admin/email-test', emailTestRouter);

// Serve the site itself (index.html, style.css, script.js, and the
// other pages live one directory up from /server).
app.use(express.static(path.join(__dirname, '..')));

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Data As A Service Ltd server running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Could not connect to the database. Check DATABASE_URL in your .env file.');
    console.error(err.message);
    process.exit(1);
  });
