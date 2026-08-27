# Data As A Service Ltd — Site Backend

Node.js + Express backend for the site's three forms (Book an Appointment,
Partner With Us, Newsletter), plus it serves the site itself.

## Setup

```bash
cd server
npm install
cp .env.example .env
```

Fill in `.env` with your real Neon `DATABASE_URL`, SMTP credentials, admin
email, and a random `ADMIN_KEY`.

```bash
npm start
```

Open http://localhost:3000 — the whole site is served from here, with all
three forms hitting the real backend. Tables are created automatically on
first run.

## Endpoints

- `POST /api/appointments`, `GET /api/appointments/availability?date=...`, `GET /api/appointments` (admin, `x-admin-key` header)
- `POST /api/partners`, `GET /api/partners` (admin)
- `POST /api/newsletter`, `GET /api/newsletter` (admin)

## Deploying

Deployed on Render as `daas-site` (Web Service, Root Directory: `server`,
Build Command: `npm install`, Start Command: `npm start`), with the custom
domain `daas.ink` pointed at it via Cloudflare DNS.

Note: this is a **rebuilt** copy of the project reconstructed from chat
history after a local environment reset — compare against your live GitHub
repo (`oluj/daas-site-`) for any manual edits made directly in VS Code that
aren't reflected here (e.g. real contact info, logo file, other tweaks).
