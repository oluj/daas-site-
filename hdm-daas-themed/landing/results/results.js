/**
 * THE HESITATION DIAGNOSTIC MODEL — Instant Results Page
 * --------------------------------------------------------
 * Reads the 12 answers Tally passes through the redirect URL,
 * scores them into the 4 domains entirely in the browser (no
 * network round-trip), and renders the result immediately.
 *
 * A copy of the same result is also emailed via the Apps Script
 * webhook, which fires independently and in parallel — this page
 * doesn't wait on it or depend on it.
 *
 * Keep this file's DOMAIN_CONTENT in sync with apps-script/Code.gs
 * if you edit the wording in one place — they're intentionally
 * duplicated (one runs server-side for email, one runs here in
 * the browser) rather than shared, so this page stays instant.
 */

const DOMAINS = ['Cognitive', 'Emotional', 'Behavioural', 'Environmental'];

const DOMAIN_COLORS = {
  Cognitive: '#3ad6c9',
  Emotional: '#ef8672',
  Behavioural: '#f0a93e',
  Environmental: '#7fd88f',
};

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

// TODO: replace with your real Paystack payment page link (same one used in Code.gs)
const PAYSTACK_TEAM_LINK = '#';

/** Normalizes one raw URL param value down to a 1–5 number, or null. */
function normalizeScore(raw) {
  if (raw === null || raw === undefined) return null;
  const asInt = parseInt(raw, 10);
  if (!isNaN(asInt) && asInt >= 1 && asInt <= 5) return asInt;
  const label = String(raw).trim().toLowerCase();
  return label in LABEL_TO_SCORE ? LABEL_TO_SCORE[label] : null;
}

function scoreDomains(scores) {
  const result = {};
  DOMAINS.forEach((domain, i) => {
    const chunk = scores.slice(i * 3, i * 3 + 3);
    result[domain] = chunk.reduce((sum, n) => sum + n, 0);
  });
  return result;
}

function getDominantDomain(domainScores) {
  let best = DOMAINS[0];
  for (const domain of DOMAINS) {
    if (domainScores[domain] > domainScores[best]) best = domain;
  }
  return best;
}

/** Builds the four radar-chart vertex coordinates from domain fractions (0–1). */
function radarPoint(axisIndex, fraction) {
  const cx = 150, cy = 150, maxR = 110;
  const r = fraction * maxR;
  switch (axisIndex) {
    case 0: return { x: cx, y: cy - r };       // Cognitive — top
    case 1: return { x: cx + r, y: cy };       // Emotional — right
    case 2: return { x: cx, y: cy + r };        // Behavioural — bottom
    case 3: return { x: cx - r, y: cy };        // Environmental — left
  }
}

function renderRadar(domainScores, dominant) {
  const points = DOMAINS.map((domain, i) => radarPoint(i, domainScores[domain] / 15));
  const polygonStr = points.map(p => `${p.x},${p.y}`).join(' ');
  const dominantColor = DOMAIN_COLORS[dominant];

  document.getElementById('radar-shape').setAttribute('points', polygonStr);
  document.getElementById('radar-shape').style.fill = dominantColor + '22';
  document.getElementById('radar-shape').style.stroke = dominantColor;

  DOMAINS.forEach((domain, i) => {
    const circle = document.getElementById('radar-point-' + i);
    circle.setAttribute('cx', points[i].x);
    circle.setAttribute('cy', points[i].y);
    circle.setAttribute('fill', DOMAIN_COLORS[domain]);
    circle.parentElement.classList.toggle('dominant', domain === dominant);
  });
}

function renderResult(name, domainScores, dominant) {
  document.getElementById('greeting').textContent =
    (name ? `Hi ${name.split(' ')[0]}, h` : 'H') + 'ere\u2019s where your hesitation comes from.';

  const barsContainer = document.getElementById('score-bars');
  barsContainer.innerHTML = DOMAINS.map(domain => {
    const score = domainScores[domain];
    const pct = Math.round((score / 15) * 100);
    return `
      <div class="rm-bar-row">
        <span class="rm-label">${domain}</span>
        <div class="rm-bar-track"><div class="rm-bar-fill" style="width:${pct}%; background:${DOMAIN_COLORS[domain]}"></div></div>
        <span class="rm-score">${score}/15</span>
      </div>`;
  }).join('');

  const content = DOMAIN_CONTENT[dominant];
  document.getElementById('dominant-name').textContent = dominant;
  document.getElementById('dominant-name').style.color = DOMAIN_COLORS[dominant];
  document.getElementById('dominant-description').textContent = content.description;
  document.getElementById('dominant-steps').innerHTML = content.steps.map(s => `<li>${s}</li>`).join('');
  document.getElementById('paystack-link').setAttribute('href', PAYSTACK_TEAM_LINK);

  renderRadar(domainScores, dominant);

  document.getElementById('result-view').style.display = '';
  document.getElementById('fallback-view').style.display = 'none';
}

function showFallback() {
  document.getElementById('result-view').style.display = 'none';
  document.getElementById('fallback-view').style.display = '';
}

document.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(window.location.search);
  const name = params.get('name') || '';

  const scores = [];
  for (let i = 1; i <= 12; i++) {
    const score = normalizeScore(params.get('q' + i));
    if (score === null) break;
    scores.push(score);
  }

  if (scores.length !== 12) {
    showFallback();
    return;
  }

  const domainScores = scoreDomains(scores);
  const dominant = getDominantDomain(domainScores);
  renderResult(name, domainScores, dominant);

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();
});
