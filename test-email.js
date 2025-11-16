import dotenv from "dotenv";
dotenv.config();

import EmailService from "./src/utility/email-service.js";

async function run() {
  console.log("Testing transporter.verify() ...");
  const res = await EmailService.testConnection();
  console.log("verify result:", res);

  if (res && res.success) {
    const to = process.env.TEST_TO_EMAIL || process.env.EMAIL_USER;
    console.log(`Sending test email to ${to} ...`);
    try {
      const sendRes = await EmailService.sendTestEmail(to);
      console.log("sendMail result:", sendRes);
    } catch (err) {
      console.error("Error sending test email:", err);
    }
  } else {
    console.log("Skipping send due to failed verification.");
  }
}

run().catch((err) => {
  console.error("Test script error:", err);
  process.exit(1);
});
