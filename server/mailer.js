const nodemailer = require('nodemailer');

const smtp = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: Number(process.env.SMTP_PORT) === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  // Fail fast instead of hanging: some hosts (including Render's free tier)
  // block outbound SMTP, and without these a send can stall for minutes.
  connectionTimeout: 8000,
  greetingTimeout: 8000,
  socketTimeout: 10000,
});

// If RESEND_API_KEY is set, mail goes out over Resend's HTTPS API (works on
// hosts that block SMTP). Otherwise it falls back to SMTP as before.
// EMAIL_FROM must be an address on a domain verified in Resend,
// e.g.  Data As A Service <hello@send.dataasaservice.xyz>
const transporter = {
  async sendMail(msg) {
    const key = process.env.RESEND_API_KEY;
    if (!key) return smtp.sendMail(msg);

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || msg.from,
        to: [msg.to],
        subject: msg.subject,
        text: msg.text,
        reply_to: process.env.EMAIL_REPLY_TO || process.env.ADMIN_EMAIL || undefined,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
    }
    console.log(`Email sent via Resend to ${msg.to}`);
  },
};

async function sendClientConfirmation(booking) {
  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: booking.email,
    subject: 'Your consultation request — Data As A Service Ltd',
    text: [
      `Hi ${booking.name},`,
      '',
      `Thanks for requesting a consultation with Data As A Service Ltd.`,
      '',
      `Date: ${booking.date}`,
      `Time: ${booking.time_slot} (WAT)`,
      `Platform of interest: ${booking.interest}`,
      '',
      `We'll confirm your appointment shortly. If any detail above is wrong, just reply to this email.`,
      '',
      '— Data As A Service Ltd',
    ].join('\n'),
  });
}

async function sendAdminNotification(booking) {
  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: process.env.ADMIN_EMAIL,
    subject: `New appointment request: ${booking.name} (${booking.organization})`,
    text: [
      'New booking request:',
      '',
      `Name: ${booking.name}`,
      `Organization: ${booking.organization}`,
      `Email: ${booking.email}`,
      `Phone: ${booking.phone}`,
      `Interest: ${booking.interest}`,
      `Date: ${booking.date}`,
      `Time: ${booking.time_slot}`,
      `Message: ${booking.message}`,
    ].join('\n'),
  });
}

async function sendPartnerConfirmation(inquiry) {
  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: inquiry.email,
    subject: 'Thanks for reaching out — Data As A Service Ltd',
    text: [
      `Hi ${inquiry.name},`,
      '',
      `Thanks for your interest in partnering with Data As A Service Ltd.`,
      '',
      `We've received your inquiry (${inquiry.partnership_type}) and our partnerships team will be in touch shortly.`,
      '',
      '— Data As A Service Ltd',
    ].join('\n'),
  });
}

async function sendPartnerAdminNotification(inquiry) {
  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: process.env.ADMIN_EMAIL,
    subject: `New partner inquiry: ${inquiry.name} (${inquiry.organization})`,
    text: [
      'New partner inquiry:',
      '',
      `Name: ${inquiry.name}`,
      `Organization: ${inquiry.organization}`,
      `Email: ${inquiry.email}`,
      `Partnership type: ${inquiry.partnership_type}`,
      `Message: ${inquiry.message}`,
    ].join('\n'),
  });
}

async function sendNewsletterWelcome(subscriber) {
  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: subscriber.email,
    subject: 'You\'re subscribed — Data As A Service Ltd',
    text: [
      `Hi,`,
      '',
      `You're now subscribed to occasional infrastructure insights from Data As A Service Ltd.`,
      '',
      '— Data As A Service Ltd',
    ].join('\n'),
  });
}

// Sends one test email and reports which route was used. Used by the
// admin-only /api/admin/email-test endpoint.
async function sendTestEmail(to) {
  const via = process.env.RESEND_API_KEY ? 'resend' : 'smtp';
  await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject: 'Test email from the Data As A Service site',
    text: 'If you can read this, email sending works.',
  });
  return via;
}

module.exports = {
  sendTestEmail,
  sendClientConfirmation,
  sendAdminNotification,
  sendPartnerConfirmation,
  sendPartnerAdminNotification,
  sendNewsletterWelcome,
};
