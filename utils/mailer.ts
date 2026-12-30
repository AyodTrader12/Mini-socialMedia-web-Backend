import { env } from "../config/env";
import { AppError } from "../config/AppError";



export type Mail = { subject: string; text: string; html: string }; 
/** Turns `Mini Social <me@mail.com>` into { name, email } for Brevo. */
function parseFrom(from: string): { name?: string; email: string } {
  const match = from.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (!match) return { email: from.trim() };
  return { name: match[1].replace(/^"|"$/g, "") || undefined, email: match[2] };
}

const SEND_FAILED = new AppError(502, "We couldn't send the email. Please try again in a moment.");

async function sendViaBrevo(to: string, subject: string, text: string) {
  let res: Response;
  try {
    res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": env.BREVO_API_KEY!,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        sender: parseFrom(env.EMAIL_FROM),
        to: [{ email: to }],
        subject,
        textContent: text,
      }),
      signal: AbortSignal.timeout(10_000), // never hang a request on a slow provider
    });
  } catch (err) {
    console.error("Brevo request failed:", err);
    throw SEND_FAILED;
  }

  if (!res.ok) {
    // The details go to your logs only. The user gets the generic message.
    console.error(`Brevo API error ${res.status}:`, await res.text());
    throw SEND_FAILED;
  }
}

export async function sendEmail(to: string, subject: string, text: string) {
  if (env.BREVO_API_KEY) {
    await sendViaBrevo(to, subject, text);
    return;
  }

  // Development without a key: print the email so you can copy the code
  console.log(`\n📧 [DEV EMAIL] To: ${to}\nSubject: ${subject}\n${text}\n`);
}