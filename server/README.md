# Data As A Service Ltd — Site Backend

A small Node.js + Express backend for the site's three forms: **Book an
Appointment**, **Partner With Us**, and the **Newsletter** signup. It does
three things:

1. Serves the whole site (all the `.html`/`.css`/`.js` files one folder up).
2. Stores appointments, partner inquiries, and newsletter subscribers in a
   **Neon Postgres database** — a free, hosted database that isn't tied to
   wherever the app itself runs, so it survives redeploys and restarts.
3. Sends confirmation emails to whoever submitted a form, and a notification
   email to you (the admin), for each of the three.

## 1. Create your free database (Neon)

1. Go to **https://neon.tech** and sign up (GitHub sign-in is fastest, or use an email).
2. Create a new project — any name is fine, e.g. "daas-site".
3. On the project page, find the **connection string**. It looks like:
   ```
   postgresql://user:password@ep-xxxx-xxxx.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```
   Copy the whole thing.

Neon's free tier doesn't expire and doesn't require a credit card — unlike
Render's free Postgres, which auto-deletes after 30 days. That's why this
project uses Neon for the database even though it's deployed to Render.

## 2. Install dependencies

You'll need [Node.js](https://nodejs.org) 18 or newer installed.

```bash
cd server
npm install
```

## 3. Configure your environment

```bash
cp .env.example .env
```

Open `.env` and fill in:

```
DATABASE_URL=postgresql://user:password@ep-xxxx-xxxx.us-east-2.aws.neon.tech/neondb?sslmode=require
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=youraddress@gmail.com
SMTP_PASS=your-16-character-app-password
SMTP_FROM=hello@dataasaservice.africa
ADMIN_EMAIL=hello@dataasaservice.africa
ADMIN_KEY=pick-something-long-and-random
```

For the SMTP values, the easiest option to start with is a Gmail account:

1. Turn on 2-Step Verification: https://myaccount.google.com/security
2. Create an "App Password": https://myaccount.google.com/apppasswords
3. Use that 16-character code as `SMTP_PASS` (not your normal Gmail password).

For production, a transactional email provider (Resend, SendGrid, Mailgun,
Postmark) is more reliable than a personal Gmail account.

## 4. Run it

```bash
npm start
```

The first time you run this, the server automatically creates the three
tables it needs (`appointments`, `partner_inquiries`, `newsletter_subscribers`)
in your Neon database — you don't need to create them yourself.

Then open **http://localhost:3000** — that's the whole site, served by this
same server, with all three forms hitting a real backend.

If you see `Could not connect to the database` instead, double-check that
`DATABASE_URL` in `.env` was copied correctly (it's easy to miss a character).

## 5. How it works

**Appointments**
- `GET /api/appointments/availability?date=2026-07-10` → returns which of the
  8 daily time slots are already booked for that date.
- `POST /api/appointments` → creates a booking, rejects a slot that's already
  taken (`409`), saves it, then sends the two emails.
- `GET /api/appointments` (header `x-admin-key: <your ADMIN_KEY>`) → lists
  every booking, newest date first.

**Partner inquiries**
- `POST /api/partners` → saves the inquiry, emails the submitter a short
  confirmation, and emails you the full details.
- `GET /api/partners` (header `x-admin-key: <your ADMIN_KEY>`) → lists every
  inquiry, newest first.

**Newsletter**
- `POST /api/newsletter` → adds the email to the subscriber list and sends a
  welcome email (subscribing twice isn't an error).
- `GET /api/newsletter` (header `x-admin-key: <your ADMIN_KEY>`) → lists
  every subscriber.

Try the admin endpoints in Postman/Insomnia, or:
```bash
curl -H "x-admin-key: your-admin-key" http://localhost:3000/api/appointments
curl -H "x-admin-key: your-admin-key" http://localhost:3000/api/partners
curl -H "x-admin-key: your-admin-key" http://localhost:3000/api/newsletter
```

## 6. Where the data lives

Everything is stored in your Neon project — not on this computer, and not on
whatever host eventually runs the app. You can browse it two ways:
- **Neon's own dashboard** has a SQL editor / table viewer built in.
- Any Postgres-compatible GUI (e.g. [TablePlus](https://tableplus.com/),
  [DBeaver](https://dbeaver.io/)) using the same connection string from `.env`.

## 7. Deploying

- **Render** (recommended free option, no credit card required) works well
  for the app itself: create a Web Service from your repo, set the same
  environment variables from `.env` in Render's dashboard, and use
  `npm install` as the build command and `npm start` as the start command.
- Because the database is on Neon rather than on Render's disk, Render's
  free-tier limitation of wiping local files on redeploy doesn't affect your
  data at all — your bookings, inquiries, and subscribers stay put no matter
  what happens to the app instance.
- Render's free web services do "spin down" after 15 minutes of no traffic
  and take ~30-60 seconds to wake back up on the next visit — normal for a
  free tier, and something you can remove later with a small paid plan if it
  matters for your traffic.
- Whatever host you use, set the exact same environment variables that are
  in your local `.env` file (`DATABASE_URL`, `SMTP_*`, `ADMIN_EMAIL`,
  `ADMIN_KEY`) in that host's dashboard — never commit `.env` itself to Git.
