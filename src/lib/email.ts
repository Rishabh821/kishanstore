import "server-only";

// Placeholder until an email provider is chosen. Logs instead of sending,
// and never throws, so a mail problem cannot break an order.
export async function sendEmail(input: { to: string; subject: string; text: string }) {
  try {
    console.log(`[email] to=${input.to} subject="${input.subject}"`);
  } catch {
    // ignore
  }
}
