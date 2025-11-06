import nodemailer from "nodemailer";

class EmailService {
  constructor() {
    // Configure transporter: prefer explicit SMTP_* settings, fall back to EMAIL_* variables
    const emailConfig = this.getEmailConfig();
    this.transporter = nodemailer.createTransport(emailConfig);
    // Keep a consistent default From address used across send methods
    this.defaultFrom =
      process.env.EMAIL_FROM || process.env.SMTP_USER || process.env.EMAIL_USER;
  }

  getEmailConfig() {
    // 1) Prefer explicit SMTP settings (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS)
    const smtpHost = process.env.SMTP_HOST;
    const smtpPort = process.env.SMTP_PORT
      ? parseInt(process.env.SMTP_PORT)
      : undefined;
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;

    if (smtpHost && smtpPort && smtpUser && smtpPass) {
      const secure = process.env.SMTP_SECURE === "true" || smtpPort === 465;
      console.log("EmailService: using SMTP transport (SMTP_*)");
      return {
        host: smtpHost,
        port: smtpPort,
        secure,
        auth: { user: smtpUser, pass: smtpPass },
      };
    }

    // 2) Fall back to EMAIL_SERVICE mode (convenience service like 'gmail')
    const service = process.env.EMAIL_SERVICE;
    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASSWORD;

    if (service && service !== "custom" && emailUser && emailPass) {
      console.log("EmailService: using service transport (EMAIL_SERVICE)");
      return {
        service,
        auth: { user: emailUser, pass: emailPass },
      };
    }

    // 3) Last fallback: custom SMTP using EMAIL_HOST / EMAIL_PORT with EMAIL_USER/PASSWORD
    const emailHost = process.env.EMAIL_HOST;
    const emailPort = process.env.EMAIL_PORT
      ? parseInt(process.env.EMAIL_PORT)
      : 587;
    if (emailHost && emailUser && emailPass) {
      const secure = process.env.EMAIL_SECURE === "true" || emailPort === 465;
      console.log("EmailService: using EMAIL_HOST/EMAIL_PORT SMTP transport");
      return {
        host: emailHost,
        port: emailPort,
        secure,
        auth: { user: emailUser, pass: emailPass },
      };
    }

    throw new Error(
      "Mail configuration missing. Set SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS or EMAIL_SERVICE/EMAIL_USER/EMAIL_PASSWORD or EMAIL_HOST/EMAIL_PORT in environment."
    );
  }

  // Test email configuration
  async testConnection() {
    try {
      await this.transporter.verify();
      console.log("✅ Email service is configured correctly");
      return { success: true, message: "Email service connected successfully" };
    } catch (error) {
      console.error("❌ Email service configuration error:", error);
      return { success: false, error: error.message };
    }
  }

  // Send test email
  async sendTestEmail(toEmail) {
    try {
      const result = await this.transporter.sendMail({
        from: this.defaultFrom,
        to: toEmail,
        subject: "Test Email - Dalil Arehan",
        html: `
          <h2>🎉 Email Configuration Test</h2>
          <p>If you receive this email, your Nodemailer configuration is working correctly!</p>
          <p><strong>Timestamp:</strong> ${new Date().toISOString()}</p>
          <hr>
          <p><small>This is a test email from Dalil Arehan backend service.</small></p>
        `,
      });

      console.log("✅ Test email sent successfully:", result.messageId);
      return { success: true, messageId: result.messageId };
    } catch (error) {
      console.error("❌ Failed to send test email:", error);
      return { success: false, error: error.message };
    }
  }

  // send mail template
  // ==== Flexitech Email Service (Full French First, Then English) ====

  async sendOTPEmail(email, otp, userName = "User") {
    const mailOptions = {
      from: this.defaultFrom,
      to: email,
      subject:
        "Code OTP de réinitialisation du mot de passe - Flexitech / Password Reset OTP - Flexitech",
      html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Password Reset OTP</title>
        <style>
          body {font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;line-height:1.6;color:#333;background-color:#f4f4f4;margin:0;padding:0;}
          .container{max-width:600px;margin:20px auto;background:white;border-radius:10px;box-shadow:0 0 20px rgba(0,0,0,0.1);overflow:hidden;}
          .header{background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);color:white;padding:30px;text-align:center;}
          .header h1{margin:0;font-size:28px;font-weight:300;}
          .content{padding:40px 30px;}
          .otp-box{background:#f8f9fa;border:2px dashed #667eea;border-radius:8px;padding:20px;text-align:center;margin:20px 0;}
          .otp-code{font-size:32px;font-weight:bold;color:#667eea;letter-spacing:5px;font-family:'Courier New',monospace;}
          .warning{background:#fff3cd;border:1px solid #ffeaa7;border-radius:5px;padding:15px;margin:20px 0;color:#856404;}
          .footer{background:#f8f9fa;padding:20px 30px;text-align:center;color:#6c757d;font-size:14px;}
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header"><h1>🔐 Réinitialisation du mot de passe</h1></div>
          <div class="content">
            <h2>Bonjour ${userName}!</h2>
            <p>Nous avons reçu une demande de réinitialisation du mot de passe de votre compte Flexitech.</p>
            <div class="otp-box">
              <p><strong>Votre code OTP :</strong></p>
              <div class="otp-code">${otp}</div>
              <p style="margin:10px 0 0;font-size:14px;color:#666;">Ce code expire dans 10 minutes.</p>
            </div>
            <p>Veuillez entrer ce code dans le formulaire de réinitialisation pour continuer.</p>
            <div class="warning">
              <strong>⚠️ Avis de sécurité :</strong><br>
              • Ne partagez jamais ce code avec qui que ce soit.<br>
              • Ce code expire dans 10 minutes.<br>
              • Si vous n'avez pas demandé cette réinitialisation, ignorez cet e-mail.
            </div>
            <p>Si vous rencontrez des problèmes, contactez notre équipe d'assistance.</p>
          </div>

          <hr style="border:none;border-top:1px solid #ddd;margin:0;" />

          <div class="header"><h1>🔐 Password Reset Request</h1></div>
          <div class="content">
            <h2>Hello ${userName}!</h2>
            <p>We received a request to reset your password for your Flexitech account.</p>
            <div class="otp-box">
              <p><strong>Your OTP Code:</strong></p>
              <div class="otp-code">${otp}</div>
              <p style="margin:10px 0 0;font-size:14px;color:#666;">This code expires in 10 minutes</p>
            </div>
            <p>Please enter this OTP code in the password reset form to continue.</p>
            <div class="warning">
              <strong>⚠️ Security Notice:</strong><br>
              • Never share this OTP with anyone<br>
              • This code expires in 10 minutes<br>
              • If you didn't request this reset, please ignore this email
            </div>
            <p>If you're having trouble, contact our support team.</p>
          </div>
          <div class="footer">
            <p>Ceci est un e-mail automatique de Flexitech / This is an automated email from Flexitech</p>
            <p>© ${new Date().getFullYear()} Flexitech. Tous droits réservés / All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    };

    await this.transporter.sendMail(mailOptions);
  }

  async sendPasswordResetConfirmation(email, userName = "User") {
    const mailOptions = {
      from: this.defaultFrom,
      to: email,
      subject:
        "Réinitialisation du mot de passe réussie / Password Reset Successful - Flexitech",
      html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Password Reset Successful</title>
        <style>
          body{font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;line-height:1.6;color:#333;background-color:#f4f4f4;margin:0;padding:0;}
          .container{max-width:600px;margin:20px auto;background:white;border-radius:10px;box-shadow:0 0 20px rgba(0,0,0,0.1);overflow:hidden;}
          .header{background:linear-gradient(135deg,#00b894 0%,#00a085 100%);color:white;padding:30px;text-align:center;}
          .content{padding:40px 30px;}
          .success-box{background:#d4edda;border:1px solid #c3e6cb;border-radius:8px;padding:20px;text-align:center;margin:20px 0;color:#155724;}
          .footer{background:#f8f9fa;padding:20px 30px;text-align:center;color:#6c757d;font-size:14px;}
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header"><h1>✅ Réinitialisation réussie</h1></div>
          <div class="content">
            <h2>Bonjour ${userName}!</h2>
            <p>Votre mot de passe a été réinitialisé avec succès pour votre compte Flexitech.</p>
            <div class="success-box">
              <h3>🎉 Tout est prêt !</h3>
              <p>Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.</p>
            </div>
            <p>Si vous n'avez pas effectué cette modification, contactez immédiatement notre support.</p>
          </div>

          <hr style="border:none;border-top:1px solid #ddd;margin:0;" />

          <div class="header"><h1>✅ Password Reset Successful</h1></div>
          <div class="content">
            <h2>Hello ${userName}!</h2>
            <p>Your password has been successfully reset for your Flexitech account.</p>
            <div class="success-box">
              <h3>🎉 All Done!</h3>
              <p>You can now log in with your new password.</p>
            </div>
            <p>If you didn't make this change, please contact our support team immediately.</p>
          </div>
          <div class="footer">
            <p>Ceci est un e-mail automatique de Flexitech / This is an automated email from Flexitech</p>
            <p>© ${new Date().getFullYear()} Flexitech. Tous droits réservés / All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    };
    await this.transporter.sendMail(mailOptions);
  }

  async sendServiceOTPEmail(email, otp, userName, providerName, serviceName) {
    const mailOptions = {
      from: this.defaultFrom,
      to: email,
      subject:
        "Code OTP de service - Prestataire arrivé / Service OTP - Provider Arrived",
      html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Service OTP - Provider Arrived</title>
        <style>
          body{font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;line-height:1.6;color:#333;background-color:#f4f4f4;margin:0;padding:0;}
          .container{max-width:600px;margin:20px auto;background:white;border-radius:10px;box-shadow:0 0 20px rgba(0,0,0,0.1);overflow:hidden;}
          .header{background:linear-gradient(135deg,#28a745 0%,#20c997 100%);color:white;padding:30px;text-align:center;}
          .content{padding:40px 30px;}
          .otp-box{background:#f8f9fa;border:2px dashed #28a745;border-radius:8px;padding:20px;text-align:center;margin:20px 0;}
          .otp-code{font-size:32px;font-weight:bold;color:#28a745;letter-spacing:5px;font-family:'Courier New',monospace;}
          .footer{background:#f8f9fa;padding:20px 30px;text-align:center;color:#6c757d;font-size:14px;}
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header"><h1>🚀 Prestataire arrivé</h1></div>
          <div class="content">
            <h2>Bonjour ${userName}!</h2>
            <p>Le prestataire ${providerName} est arrivé pour votre service "${serviceName}".</p>
            <div class="otp-box">
              <p><strong>Votre code OTP de service :</strong></p>
              <div class="otp-code">${otp}</div>
              <p>Ce code expire dans 30 minutes.</p>
            </div>
          </div>

          <hr style="border:none;border-top:1px solid #ddd;margin:0;" />

          <div class="header"><h1>🚀 Provider Has Arrived!</h1></div>
          <div class="content">
            <h2>Hello ${userName}!</h2>
            <p>Provider ${providerName} has arrived at your location for the service "${serviceName}".</p>
            <div class="otp-box">
              <p><strong>Your Service OTP:</strong></p>
              <div class="otp-code">${otp}</div>
              <p>This code expires in 30 minutes.</p>
            </div>
          </div>
          <div class="footer">
            <p>Ceci est un e-mail automatique de Flexitech / This is an automated email from Flexitech</p>
            <p>© ${new Date().getFullYear()} Flexitech. Tous droits réservés / All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    };
    await this.transporter.sendMail(mailOptions);
  }

  async sendReportResolutionEmail(to, subject, resolutionDetails) {
    const mailOptions = {
      from: this.defaultFrom,
      to,
      subject: "Résolution de rapport / Report Resolution",
      html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Report Resolution</title>
        <style>
          body{font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;line-height:1.6;color:#333;background-color:#f4f4f4;margin:0;padding:0;}
          .container{max-width:600px;margin:20px auto;background:white;border-radius:10px;box-shadow:0 0 20px rgba(0,0,0,0.1);overflow:hidden;}
          .header{background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);color:white;padding:30px;text-align:center;}
          .content{padding:40px 30px;}
          .footer{background:#f8f9fa;padding:20px 30px;text-align:center;color:#6c757d;font-size:14px;}
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header"><h1>Résolution du rapport</h1></div>
          <div class="content">${resolutionDetails}</div>

          <hr style="border:none;border-top:1px solid #ddd;margin:0;" />

          <div class="header"><h1>Report Resolution</h1></div>
          <div class="content">${resolutionDetails}</div>

          <div class="footer">
            <p>Ceci est un e-mail automatique de Flexitech / This is an automated email from Flexitech</p>
            <p>© ${new Date().getFullYear()} Flexitech. Tous droits réservés / All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    };
    await this.transporter.sendMail(mailOptions);
  }
}

export default new EmailService();
