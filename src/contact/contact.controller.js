import nodemailer from "nodemailer";

// Escape HTML to avoid accidental injection
function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Beautiful bilingual (French then English) email template
function formatEmailTemplate({ name, email, subject, message }) {
  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeSubject = escapeHtml(subject);
  const safeMessage = escapeHtml(message).replace(/\r?\n/g, "<br>");

  return `
  <!doctype html>
  <html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Contact Form</title>
  </head>
  <body style="margin:0;padding:0;font-family:Helvetica,Arial,sans-serif;background:#f4f6f8;color:#0b2545;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f8;padding:32px 0;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:10px;overflow:hidden;box-shadow:0 6px 18px rgba(11,37,69,0.06)">
            <tr>
              <td style="padding:20px 24px;background:linear-gradient(90deg,#4b6cb7,#182848);color:#fff;">
                <h1 style="margin:0;font-size:20px;font-weight:600;">Nouveau message de contact</h1>
                <p style="margin:6px 0 0;opacity:0.9;font-size:13px">Vous avez reçu un message via le formulaire de contact.</p>
              </td>
            </tr>

            <tr>
              <td style="padding:24px;">
                <!-- French section -->
                <h2 style="font-size:16px;margin:0 0 8px;color:#0b2545">Détails</h2>
                <p style="margin:6px 0"><strong>Sujet:</strong> ${safeSubject}</p>
                <p style="margin:6px 0"><strong>De:</strong> ${safeName} &lt;${safeEmail}&gt;</p>
                <div style="margin:14px 0;padding:16px;background:#f7fafc;border-radius:6px;border:1px solid #eef2f7">
                  <strong style="display:block;margin-bottom:8px">Message (Français):</strong>
                  <div style="color:#111;line-height:1.6">${safeMessage}</div>
                </div>

                <hr style="border:none;border-top:1px solid #eef2f7;margin:18px 0" />

                <!-- English section -->
                <h2 style="font-size:16px;margin:0 0 8px;color:#0b2545">Details (English)</h2>
                <p style="margin:6px 0"><strong>Subject:</strong> ${safeSubject}</p>
                <p style="margin:6px 0"><strong>From:</strong> ${safeName} &lt;${safeEmail}&gt;</p>
                <div style="margin:14px 0;padding:16px;background:#f7fafc;border-radius:6px;border:1px solid #eef2f7">
                  <strong style="display:block;margin-bottom:8px">Message (English):</strong>
                  <div style="color:#111;line-height:1.6">${safeMessage}</div>
                </div>

                <p style="color:#6b7280;font-size:12px;margin-top:18px">Vous recevez cet e‑mail car un visiteur a rempli le formulaire de contact de votre site. — You are receiving this email because a visitor submitted the contact form on your site.</p>
              </td>
            </tr>

            <tr>
              <td style="padding:16px 24px;background:#fbfdff;border-top:1px solid #eef2f7;text-align:center;font-size:12px;color:#6b7280;">
                <div>Dalilia Rehan — <a href="mailto:${escapeHtml(process.env.CONTACT_EMAIL || "")}" style="color:#4b6cb7;text-decoration:none">${escapeHtml(process.env.CONTACT_EMAIL || "")}</a></div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
  </html>
  `;
}

function createTransporter() {
  // Prefer SMTP_* variables if present, otherwise fall back to legacy EMAIL_* (service-based)
  const smtpHost = process.env.SMTP_HOST;
  const smtpPort = process.env.SMTP_PORT
    ? Number(process.env.SMTP_PORT)
    : undefined;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;

  const emailService = process.env.EMAIL_SERVICE; // e.g., 'gmail'
  const emailUser = process.env.EMAIL_USER;
  const emailPass = process.env.EMAIL_PASSWORD;
  const emailHost = process.env.EMAIL_HOST;
  const emailPort = process.env.EMAIL_PORT
    ? Number(process.env.EMAIL_PORT)
    : undefined;
  const emailSecure = process.env.EMAIL_SECURE === "true";

  if (smtpHost && smtpPort && smtpUser && smtpPass) {
    const secure = process.env.SMTP_SECURE === "true" || smtpPort === 465;
    console.log("ContactEmail: using SMTP transport (SMTP_*)");
    return nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure,
      auth: { user: smtpUser, pass: smtpPass },
    });
  }

  // Fallback to EMAIL_HOST/EMAIL_PORT (legacy/alternate env names)
  if (emailHost && emailPort && emailUser && emailPass) {
    const secure = emailSecure || emailPort === 465;
    console.log("ContactEmail: using SMTP transport (EMAIL_HOST/EMAIL_PORT)");
    return nodemailer.createTransport({
      host: emailHost,
      port: emailPort,
      secure,
      auth: { user: emailUser, pass: emailPass },
    });
  }

  if (emailService && emailUser && emailPass) {
    // nodemailer supports the 'service' option for well-known providers
    console.log("ContactEmail: using service transport (EMAIL_SERVICE)");
    return nodemailer.createTransport({
      service: emailService,
      auth: { user: emailUser, pass: emailPass },
    });
  }

  throw new Error(
    "Mail configuration missing. Set SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS or EMAIL_SERVICE/EMAIL_USER/EMAIL_PASSWORD in environment."
  );
}

export async function sendContactEmail({ name, email, subject, message }) {
  const to = process.env.CONTACT_EMAIL;
  if (!to) {
    throw new Error("CONTACT_EMAIL is not configured in environment");
  }

  const transporter = createTransporter();

  // Prefer a configured FROM address, but keep sender name provided by user
  const fromAddress =
    process.env.EMAIL_FROM || process.env.SMTP_USER || process.env.EMAIL_USER;
  const from = fromAddress ? `${name} <${fromAddress}>` : `${name} <${email}>`;

  const mailOptions = {
    from,
    to,
    replyTo: email,
    subject: `Contact Form: ${subject}`,
    html: formatEmailTemplate({ name, email, subject, message }),
  };

  const info = await transporter.sendMail(mailOptions);
  return info;
}

// Express handler
export async function handleContact(req, res, next) {
  try {
    const { name, email, subject, message } = req.body || {};

    if (!name || !email || !subject || !message) {
      return res.status(400).json({ error: "All fields are required" });
    }

    // send and capture nodemailer info for better debugging
    const info = await sendContactEmail({ name, email, subject, message });

    // If EMAIL_DEBUG is set, return the transporter info (messageId, envelope)
    if (process.env.EMAIL_DEBUG === "true") {
      return res.json({
        success: true,
        message: "Email sent successfully",
        info,
      });
    }

    return res.json({ success: true, message: "Email sent successfully" });
  } catch (error) {
    console.error("Contact form error:", error);
    // Let global error handler format the response
    return next(error);
  }
}
