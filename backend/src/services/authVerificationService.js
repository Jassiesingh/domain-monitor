const crypto = require("crypto");
const nodemailer = require("nodemailer");

const VERIFICATION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

const getVerificationTokenExpiry = () =>
  new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS);

const generateVerificationToken = () =>
  crypto.randomBytes(32).toString("hex");

const hashVerificationToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const getEmailTransporter = () => {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;

  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    return null;
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });
};

const getVerificationUrl = (token) => {
  const baseUrl = (process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/$/, "");
  const searchParams = new URLSearchParams({ token });

  return `${baseUrl}/verify-email?${searchParams.toString()}`;
};

const sendVerificationEmail = async ({ email, name, token }) => {
  const transporter = getEmailTransporter();

  if (!transporter) {
    console.warn(`Verification email skipped for ${email}: SMTP is not configured.`);
    return;
  }

  const fromAddress =
    process.env.ALERT_FROM_EMAIL ||
    process.env.AUTH_FROM_EMAIL ||
    process.env.SMTP_USER;
  const recipientName = typeof name === "string" && name.trim() ? name.trim() : "there";
  const verificationUrl = getVerificationUrl(token);

  await transporter.sendMail({
    from: fromAddress,
    to: email,
    subject: "Verify your email for PulsePanel",
    text: [
      `Hi ${recipientName},`,
      "",
      "Verify your email to enable downtime alerts and secure your account.",
      "",
      `Verify now: ${verificationUrl}`,
      "",
      "This link expires in 24 hours.",
    ].join("\n"),
  });
};

module.exports = {
  generateVerificationToken,
  getVerificationTokenExpiry,
  hashVerificationToken,
  sendVerificationEmail,
};
