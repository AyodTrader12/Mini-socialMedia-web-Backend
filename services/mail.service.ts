import { sendEmail as sendMail } from "../utils/mailer";

export async function sendEmail(
  to: string,
  subject: string,
  text: string
): Promise<void> {
  await sendMail(to, subject, text);
}
