/**
 * THE DOMAIN DIAGNOSTIC — Scoring & Report Engine
 * ------------------------------------------------
 * Receives a Tally webhook the instant someone submits the form,
 * scores their 12 answers across 4 domains (3 questions each),
 * finds their dominant domain, emails them a report within
 * seconds, and logs the result to a Google Sheet.
 *
 * SETUP — see SETUP.md for the full walkthrough. Short version:
 * 1. Paste this whole file into a new Apps Script project (script.google.com).
 * 2. Set the four Script Properties listed below (Project Settings > Script Properties).
 * 3. Deploy as a Web App (Execute as: Me, Who has access: Anyone).
 * 4. Paste the deployment URL into Tally's Webhooks integration.
 *
 * REQUIRED SCRIPT PROPERTIES:
 *   SPREADSHEET_ID    — the ID of the Google Sheet to log scored results to
 *   ADMIN_EMAIL       — where you (the admin) get notified/errors
 *   PAYSTACK_TEAM_LINK — the Paystack payment page URL for the team diagnostic upsell
 *   SHEET_NAME        — (optional) tab name to log to, defaults to "Scored Responses"
 */

const DOMAINS = ['Cognitive', 'Emotional', 'Behavioural', 'Environmental'];

const DOMAIN_COLORS = {
  Cognitive: '#3ad6c9',
  Emotional: '#ef8672',
  Behavioural: '#f0a93e',
  Environmental: '#7fd88f',
};

// Well-written static content per domain — no AI API needed for this version.
// Easy to swap for a real AI-generated version later (see generateAnalysis()).
const DOMAIN_CONTENT = {
  Cognitive: {
    description: 'You hesitate because you think first. Before acting, you\u2019re running the scenario, weighing angles, calculating risk — useful right up until the analysis itself becomes the delay.',
    steps: [
      'Set a 10-minute cap on any non-critical decision, and act the moment the timer ends — even mid-thought.',
      'Write the decision down instead of turning it over silently in your head; putting it on paper interrupts the loop.',
      'Ask "what\'s the cost of one more day of thinking about this?" before you allow another round of analysis.',
    ],
  },
  Emotional: {
    description: 'You hesitate because of how the decision feels. Fear, doubt, or discomfort shows up before the action does, and you wait for that feeling to pass before moving.',
    steps: [
      'Name the specific fear behind the hesitation, out loud or in writing — vague dread loses power once it\'s specific.',
      'Use a 24-hour rule: if the fear is still there tomorrow, revisit it then, but don\'t let today\'s feeling be the final answer.',
      'Ask what you\'d do right now if you already knew the feeling would pass.',
    ],
  },
  Behavioural: {
    description: 'You hesitate through motion, not stillness. Busywork, minor tasks, and rituals fill the space where the real action should be, so the delay doesn\'t feel like hesitation at all.',
    steps: [
      'Before your next "productive" detour, ask directly: is this the task, or is this avoiding the task?',
      'Do the actual next step first thing, before any of the smaller warm-up tasks you usually reach for.',
      'Track how many times this week busyness replaced the one thing that mattered.',
    ],
  },
  Environmental: {
    description: 'You hesitate while waiting. For the right time, the right permission, the right conditions from people or circumstances around you, before you\'ll move.',
    steps: [
      'Name the "if only" condition you\'re waiting on, and test whether it\'s actually required or just comfortable.',
      'Set a decision deadline that\'s independent of outside circumstances changing.',
      'Ask who or what you\'re quietly waiting for permission from — and whether you actually need it.',
    ],
  },
};

const LABEL_TO_SCORE = {
  'strongly disagree': 1,
  'disagree': 2,
  'neutral': 3,
  'agree': 4,
  'strongly agree': 5,
};

/**
 * Entry point Tally calls on every form submission.
 */
function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    const fields = (payload.data && payload.data.fields) || [];

    const email = findEmail(fields);
    const name = findName(fields);
    const scores = extractTwelveScores(fields);

    if (!email) {
      notifyAdminOfProblem('No email field found in submission', payload);
      return jsonResponse({ ok: false, error: 'No email field found.' });
    }
    if (scores.length !== 12) {
      notifyAdminOfProblem(
        `Expected 12 scale answers, found ${scores.length}. Field mapping may need adjusting.`,
        payload
      );
      return jsonResponse({ ok: false, error: 'Could not extract 12 scored answers.' });
    }

    const domainScores = scoreDomains(scores);
    const dominant = getDominantDomain(domainScores);

    sendReportEmail(email, name, domainScores, dominant);
    logResult(name, email, domainScores, dominant);

    return jsonResponse({ ok: true, dominant: dominant });
  } catch (err) {
    notifyAdminOfProblem('Unhandled error: ' + err.message, e && e.postData && e.postData.contents);
    return jsonResponse({ ok: false, error: err.message });
  }
}

/** Finds the respondent's email among the submitted fields. */
function findEmail(fields) {
  let f = fields.find(x => x.type === 'INPUT_EMAIL');
  if (!f) f = fields.find(x => (x.label || '').toLowerCase().includes('email'));
  return f ? String(f.value).trim() : null;
}

/** Finds the respondent's name among the submitted fields, if present. */
function findName(fields) {
  let f = fields.find(x => (x.label || '').toLowerCase().includes('name') && x.type !== 'INPUT_EMAIL');
  return f ? String(f.value).trim() : '';
}

/**
 * Pulls the 12 Likert-scale answers, in the order they appear in the form.
 * Skips the email/name fields automatically since those won't resolve to
 * a 1–5 score. Assumes the 12 questions run in the confirmed block order:
 * Cognitive (1–3), Emotional (4–6), Behavioural (7–9), Environmental (10–12).
 */
function extractTwelveScores(fields) {
  const scores = [];
  for (const field of fields) {
    const score = extractScore(field);
    if (score !== null) scores.push(score);
  }
  return scores;
}

/** Normalizes a single Tally field's value down to a 1–5 number, or null. */
function extractScore(field) {
  let raw = field.value;

  if (Array.isArray(raw)) {
    if (raw.length === 0) return null;
    if (field.options) {
      const opt = field.options.find(o => o.id === raw[0]);
      raw = opt ? opt.text : raw[0];
    } else {
      raw = raw[0];
    }
  }

  if (typeof raw === 'number' && raw >= 1 && raw <= 5) return raw;

  const asInt = parseInt(raw, 10);
  if (!isNaN(asInt) && asInt >= 1 && asInt <= 5) return asInt;

  const label = String(raw || '').trim().toLowerCase();
  return label in LABEL_TO_SCORE ? LABEL_TO_SCORE[label] : null;
}

/** Sums every 3 consecutive scores into its domain total (max 15 each). */
function scoreDomains(scores) {
  const result = {};
  DOMAINS.forEach((domain, i) => {
    const chunk = scores.slice(i * 3, i * 3 + 3);
    result[domain] = chunk.reduce((sum, n) => sum + n, 0);
  });
  return result;
}

/** Highest score wins; ties resolve in Cognitive > Emotional > Behavioural > Environmental order. */
function getDominantDomain(domainScores) {
  let best = DOMAINS[0];
  for (const domain of DOMAINS) {
    if (domainScores[domain] > domainScores[best]) best = domain;
  }
  return best;
}

/** Builds and sends the HTML result email. */
function sendReportEmail(email, name, domainScores, dominant) {
  const props = PropertiesService.getScriptProperties();
  const paystackLink = props.getProperty('PAYSTACK_TEAM_LINK') || '#';
  const content = DOMAIN_CONTENT[dominant];
  const greetingName = name ? name.split(' ')[0] : 'there';

  const barsHtml = DOMAINS.map(domain => {
    const score = domainScores[domain];
    const pct = Math.round((score / 15) * 100);
    const color = DOMAIN_COLORS[domain];
    return `
      <tr>
        <td style="padding:6px 12px 6px 0; font-family:monospace; font-size:13px; color:#4B535C; width:110px;">${domain}</td>
        <td style="padding:6px 0;">
          <div style="background:#E7E8E5; border-radius:4px; height:8px; width:100%;">
            <div style="background:${color}; border-radius:4px; height:8px; width:${pct}%;"></div>
          </div>
        </td>
        <td style="padding:6px 0 6px 12px; font-family:monospace; font-size:13px; text-align:right; width:40px;">${score}/15</td>
      </tr>`;
  }).join('');

  const stepsHtml = content.steps.map(step => `<li style="margin-bottom:10px;">${step}</li>`).join('');

  const html = `
  <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color:#14181D;">
    <p style="font-size:12px; letter-spacing:.08em; text-transform:uppercase; color:#838C93;">HDM — The Hesitation Diagnostic Model</p>
    <h1 style="font-size:24px; margin: 0 0 20px;">Hi ${greetingName}, here's your result.</h1>

    <table style="width:100%; border-collapse: collapse; margin-bottom:24px;">
      ${barsHtml}
    </table>

    <div style="background:#F2F3F1; border-radius:12px; padding:20px 22px; margin-bottom:24px;">
      <p style="margin:0 0 6px; font-size:13px; text-transform:uppercase; letter-spacing:.06em; color:#838C93;">Your dominant domain</p>
      <p style="margin:0; font-size:22px; font-weight:600; color:${DOMAIN_COLORS[dominant]};">${dominant}</p>
    </div>

    <p style="font-size:15px; line-height:1.6;">${content.description}</p>

    <p style="font-size:14px; font-weight:600; margin-bottom:8px;">Three micro-steps to build more balance:</p>
    <ul style="font-size:14.5px; line-height:1.6; padding-left:20px;">
      ${stepsHtml}
    </ul>

    <div style="background:#14181D; border-radius:12px; padding:26px; margin-top:32px; text-align:center;">
      <p style="color:#fff; font-size:16px; font-weight:600; margin:0 0 6px;">Curious about your whole team?</p>
      <p style="color:rgba(255,255,255,0.65); font-size:13.5px; margin:0 0 18px;">Send this same diagnostic to your team and see your organization's dominant domain.</p>
      <a href="${paystackLink}" style="display:inline-block; background:#fff; color:#14181D; padding:12px 24px; border-radius:100px; text-decoration:none; font-size:14px; font-weight:600;">Unlock team diagnostic →</a>
    </div>
  </div>`;

  const plain = `Hi ${greetingName},

Your Domain Diagnostic result:
${DOMAINS.map(d => `${d}: ${domainScores[d]}/15`).join('\n')}

Dominant domain: ${dominant}

${content.description}

Three micro-steps:
${content.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}

Curious about your team's result? ${paystackLink}
`;

  MailApp.sendEmail({
    to: email,
    subject: `Your dominant domain: ${dominant}`,
    body: plain,
    htmlBody: html,
  });
}

/** Appends the scored result to the log sheet for the admin's records. */
function logResult(name, email, domainScores, dominant) {
  const props = PropertiesService.getScriptProperties();
  const sheetId = props.getProperty('SPREADSHEET_ID');
  if (!sheetId) return; // logging is optional if not configured

  const sheetName = props.getProperty('SHEET_NAME') || 'Scored Responses';
  const ss = SpreadsheetApp.openById(sheetId);
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    sheet.appendRow(['Timestamp', 'Name', 'Email', 'Cognitive', 'Emotional', 'Behavioural', 'Environmental', 'Dominant Domain']);
  }

  sheet.appendRow([
    new Date(),
    name,
    email,
    domainScores.Cognitive,
    domainScores.Emotional,
    domainScores.Behavioural,
    domainScores.Environmental,
    dominant,
  ]);
}

/** Emails the admin when something looks wrong, so failures aren't silent. */
function notifyAdminOfProblem(message, rawPayload) {
  const props = PropertiesService.getScriptProperties();
  const adminEmail = props.getProperty('ADMIN_EMAIL');
  if (!adminEmail) return;

  MailApp.sendEmail({
    to: adminEmail,
    subject: 'Domain Diagnostic — submission needs a look',
    body: `${message}\n\nRaw payload:\n${JSON.stringify(rawPayload, null, 2)}`,
  });
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
