import nodemailer from "nodemailer";

// Create reusable transporter
const getTransporter = () => {
  // Check for required environment variables
  if (!process.env.SMTP_EMAIL || !process.env.SMTP_PASSWORD) {
    throw new Error(
      "SMTP configuration is missing. Please set SMTP_USER, and SMTP_PASS environment variables."
    );
  }

  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.SMTP_EMAIL,
      pass: process.env.SMTP_PASSWORD,
    },
  });
};

export interface StockAlertParams {
  productName: string;
  daysLeft: number;
  avgDailySales: number;
  threshold: number;
  email: string;
}

/**
 * Sends a stock alert email
 */
export async function sendStockAlert(params: StockAlertParams): Promise<void> {
  const { productName, daysLeft, avgDailySales, threshold, email } = params;

  const daysLeftRounded = Math.ceil(daysLeft);
  const suggestedReorder = Math.ceil(avgDailySales * threshold);

  const text = `⚠️ ${productName} will run out in ${daysLeftRounded} days.\nSuggested reorder quantity: ${suggestedReorder} units.`;

  try {
    const transporter = getTransporter();
    const fromEmail = process.env.SMTP_FROM || process.env.SMTP_USER || "noreply@stockping.com";
    const fromName = process.env.SMTP_FROM_NAME || "StockPing";

    const result = await transporter.sendMail({
      from: `${fromName} <${fromEmail}>`,
      to: email,
      subject: `Stock Alert: ${productName}`,
      text: text,
    });

    console.log(`Email sent successfully to ${email} for product ${productName}. MessageId: ${result.messageId}`);
  } catch (error) {
    console.error(`Failed to send email to ${email} for product ${productName}:`, error);
    throw error;
  }
}
