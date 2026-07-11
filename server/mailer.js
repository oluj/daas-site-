// Sends the two emails a booking triggers: a confirmation to the client,
// and a notification to the admin inbox. Both go through the same SMTP
// account, configured entirely via environment variables (see .env.example)
// so you never hardcode credentials into the codebase.
//
// Works with Gmail (using an App Password), a transactional provider like
// Resend/SendGrid/Mailgun's SMTP endpoint, or your own mail server —
// anything that speaks SMTP.

const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: Number(process.env.SMTP_PORT) === 465, // true for port 465, false for 587/25
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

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
      `Thanks for your interest in partnering with Data As A Service Ltd as a ${inquiry.partnership_type.toLowerCase()}.`,
      '',
      `Here's what you sent us:`,
      `"${inquiry.message}"`,
      '',
      `Our partnerships team will review this and get back to you shortly.`,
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
      'New partnership inquiry:',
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
    subject: "You're subscribed — Data As A Service Ltd",
    text: [
      `Thanks for subscribing to infrastructure insights from Data As A Service Ltd.`,
      '',
      `We'll send occasional updates — no spam. You can unsubscribe any time by replying to one of our emails.`,
      '',
      '— Data As A Service Ltd',
    ].join('\n'),
  });
}

module.exports = {
  sendClientConfirmation,
  sendAdminNotification,
  sendPartnerConfirmation,
  sendPartnerAdminNotification,
  sendNewsletterWelcome,
};
