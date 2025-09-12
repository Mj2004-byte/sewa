console.log("GMAIL_USER:", process.env.GMAIL_USER);
console.log("GMAIL_PASS present?", process.env.GMAIL_PASS ? "Yes" : "No");
console.log("ADMIN_EMAIL:", process.env.ADMIN_EMAIL);


require("dotenv").config({ path: __dirname + "/.env" });
const nodemailer = require("nodemailer");

console.log("GMAIL_USER:", process.env.GMAIL_USER);
console.log("GMAIL_PASS:", process.env.GMAIL_PASS ? "✅ Loaded" : "❌ Missing");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_PASS,
  },
});


async function testImageEmail() {
  try {
    const info = await transporter.sendMail({
      from: process.env.GMAIL_USER,
      to: process.env.GMAIL_USER,
      subject: "SEWA ALERT: Unclassified Incident",
      text: "An unclassified incident was reported. See attached image.",
      attachments: [
        {
          filename: "incident.png",
          path: "D:\\sewa\\uploads\\1757073231206-879281243.png",
        },
      ],
    });

    console.log("✅ Email sent:", info.response);
  } catch (err) {
    console.error("❌ Error sending email:", err);
  }
}

testImageEmail();

