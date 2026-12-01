import nodemailer from 'nodemailer';
import env from '../config/environment.js';

let cachedTransporter = null;

const escapeHtml = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

export const isMailerConfigured = () => Boolean(env.smtp.host);

const getTransporter = () => {
  if (!isMailerConfigured()) return null;
  if (cachedTransporter) return cachedTransporter;

  const transportConfig = {
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
  };

  if (env.smtp.user && env.smtp.pass) {
    transportConfig.auth = {
      user: env.smtp.user,
      pass: env.smtp.pass,
    };
  }

  cachedTransporter = nodemailer.createTransport(transportConfig);
  return cachedTransporter;
};

const renderEmailLayout = ({ heading, bodyHtml, ctaLabel, ctaUrl, footerNote }) => `
<!doctype html>
<html>
  <body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="padding:20px 24px;background:#4f46e5;color:#ffffff;">
        <div style="font-size:16px;font-weight:700;letter-spacing:-0.01em;">PeopleHub HRMS</div>
      </div>
      <div style="padding:24px;">
        <h2 style="margin:0 0 12px;font-size:18px;font-weight:700;color:#0f172a;">${escapeHtml(heading)}</h2>
        ${bodyHtml}
        ${
          ctaUrl && ctaLabel
            ? `<div style="margin-top:24px;">
                <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:10px 18px;background:#4f46e5;color:#ffffff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">
                  ${escapeHtml(ctaLabel)}
                </a>
              </div>`
            : ''
        }
      </div>
      <div style="padding:14px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
        ${escapeHtml(footerNote || 'This is an automated notification from PeopleHub HRMS.')}
      </div>
    </div>
  </body>
</html>
`;

export const sendEmail = async ({ to, bcc, subject, text, html }) => {
  const transporter = getTransporter();
  if (!transporter) {
    return { skipped: true, reason: 'SMTP_HOST not configured' };
  }

  try {
    const info = await transporter.sendMail({
      from: env.smtp.from,
      ...(to ? { to } : {}),
      ...(bcc ? { bcc } : {}),
      subject,
      text,
      html,
    });
    return { skipped: false, messageId: info.messageId };
  } catch (error) {
    console.error('[Mailer] Failed to send email:', error.message);
    return { skipped: false, error: error.message };
  }
};

export const sendNotificationEmails = async ({ recipients, title, message, type }) => {
  if (!isMailerConfigured()) {
    return { skipped: true, reason: 'SMTP_HOST not configured' };
  }

  const emails = [
    ...new Set(
      (recipients || [])
        .map((email) => String(email || '').trim().toLowerCase())
        .filter(Boolean)
    ),
  ];

  if (emails.length === 0) {
    return { skipped: true, reason: 'No recipient emails' };
  }

  const notificationsUrl = `${env.clientUrl}/notifications`;
  const text = `${title}\n\n${message}\n\nView notifications: ${notificationsUrl}`;
  const html = renderEmailLayout({
    heading: title,
    bodyHtml: `<p style="margin:0;font-size:14px;line-height:1.6;color:#334155;">${escapeHtml(
      message
    )}</p>`,
    ctaLabel: 'Open PeopleHub',
    ctaUrl: notificationsUrl,
    footerNote: `Notification type: ${type || 'system'}`,
  });

  if (emails.length === 1) {
    return sendEmail({
      to: emails[0],
      subject: `[PeopleHub] ${title}`,
      text,
      html,
    });
  }

  return sendEmail({
    bcc: emails,
    subject: `[PeopleHub] ${title}`,
    text,
    html,
  });
};

export const sendPasswordResetEmail = async ({ to, rawToken }) => {
  if (!isMailerConfigured() || !to) {
    return { skipped: true, reason: 'SMTP_HOST not configured' };
  }

  const resetUrl = `${env.clientUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
  const subject = '[PeopleHub] Password Reset Request';
  const text =
    `We received a request to reset your PeopleHub password.\n\n` +
    `Reset Link (valid for 15 minutes): ${resetUrl}\n\n` +
    `Reset Token: ${rawToken}\n\n` +
    `If you did not request this, you can safely ignore this email.`;

  const html = renderEmailLayout({
    heading: 'Reset Your Password',
    bodyHtml: `
      <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#334155;">
        We received a request to reset your PeopleHub password. This token is valid for 15 minutes.
      </p>
      <div style="margin:16px 0;padding:12px 14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-family:monospace;font-size:12px;word-break:break-all;color:#0f172a;">
        ${escapeHtml(rawToken)}
      </div>
      <p style="margin:0;font-size:13px;line-height:1.5;color:#64748b;">
        If you did not request a password reset, you can safely ignore this email.
      </p>
    `,
    ctaLabel: 'Reset Password',
    ctaUrl: resetUrl,
    footerNote: 'For security, never share your reset token with anyone.',
  });

  return sendEmail({ to, subject, text, html });
};
