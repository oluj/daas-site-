# HDM — The Hesitation Diagnostic Model — Setup Guide (v2, independent site)

This version is fully separate from your Data As A Service repo and Render
service — nothing here touches that project. It's restyled to match the
DAAS dark navy/amber look, with a link back to daas.ink, but it deploys and
runs entirely on its own.

## What's in this folder

```
landing/
├── index.html          → the intro/landing page (links out to your Tally form)
├── style.css            → shared stylesheet (DAAS-toned dark theme)
├── script.js             → scroll reveal, footer year
└── results/
    └── index.html        → the instant results page
    └── results.js         → reads the URL, scores it, renders it — all client-side
apps-script/
└── Code.gs                → paste into script.google.com — sends the backup email + logs to your Sheet
```

## Setup steps

The steps are the same as the previous guide, just deployed independently
instead of into the DAAS repo:

1. **Create a Google Sheet** to log results to, and copy its Spreadsheet ID.
2. **Create an Apps Script project** at script.google.com, paste in `apps-script/Code.gs`.
3. **Set four Script Properties**: `SPREADSHEET_ID`, `ADMIN_EMAIL`, `PAYSTACK_TEAM_LINK`, and optionally `SHEET_NAME`.
4. **Deploy as a Web App** (Execute as: Me, Who has access: Anyone) — copy the resulting URL.
5. **Connect that URL to Tally's Webhooks integration.**
6. **Point Tally's Google Sheets integration** at the same spreadsheet from step 1, if you want raw answers logged there too.
7. **Set up the redirect** in Tally (Settings → On submission → Redirect to a URL) to send people to your deployed results page with their answers as URL parameters:
   ```
   https://YOUR-NETLIFY-SITE.netlify.app/results?name=@[Name]&email=@[Email]&q1=@[Q1]&q2=@[Q2]&...&q12=@[Q12]
   ```
   (Once you've deployed and know your real URL, swap it in here — same `@` mention technique as before, using your Tally field names.)
8. **Set up your Paystack payment page**, and paste its link into:
   - `PAYSTACK_TEAM_LINK` Script Property
   - `landing/index.html` (search `TODO`)
   - `landing/results/results.js` (search `TODO`)
9. **Put your real Tally form URL** into `landing/index.html` and `landing/results/index.html` (search `TODO` in both).
10. **Deploy to Netlify**: drag the `landing` folder onto Netlify the same way you did for the DAAS site originally. Netlify will automatically serve `results/index.html` at `/results` — no extra config needed, since that's standard behavior for a nested `index.html`.
11. **Test end to end**: submit a real response, confirm you land on `/results` with your actual scores showing, confirm the backup email arrives, and confirm the Apps Script execution log shows all 12 scores extracted correctly (same check as before).

## About the "back to Data As A Service" link

Both pages have a small "← Data As A Service" link in the header pointing to
`https://daas.ink`. It's a normal link, not an automatic redirect — nobody
gets bounced away from their result. If you'd rather it behave differently
(e.g., only show on the results page, or move to the footer instead), that's
a quick tweak — just let me know what you'd prefer.
