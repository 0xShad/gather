import { getEnv } from "@/server/env";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailProvider {
  send(message: EmailMessage): Promise<void>;
}

const DEFAULT_FROM_ADDRESS = "Gather <no-reply@gather.local>";

/**
 * Resend HTTP API email adapter using standard `fetch` (zero extra dependencies).
 */
export class ResendEmailProvider implements EmailProvider {
  private readonly apiKey: string;
  private readonly from: string;

  constructor(apiKey: string, from?: string) {
    this.apiKey = apiKey;
    this.from = from ?? DEFAULT_FROM_ADDRESS;
  }

  async send(message: EmailMessage): Promise<void> {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: this.from,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
    });

    if (!response.ok) {
      throw new Error(`Resend email delivery failed with status ${response.status}.`);
    }
  }
}

/**
 * Local development email fallback that logs non-secret email summaries.
 * Silenced in `NODE_ENV=test` unless `DEBUG_EMAIL=true`.
 */
export class DevConsoleEmailProvider implements EmailProvider {
  async send(message: EmailMessage): Promise<void> {
    if (process.env.NODE_ENV === "test" && process.env.DEBUG_EMAIL !== "true") {
      return;
    }

    console.info(
      `[DevConsoleEmailProvider] to=${message.to} subject=${JSON.stringify(message.subject)}\n${message.text}`
    );
  }
}

export function getEmailProvider(): EmailProvider {
  const env = getEnv();
  if (env.RESEND_API_KEY) {
    return new ResendEmailProvider(env.RESEND_API_KEY, env.EMAIL_FROM);
  }
  return new DevConsoleEmailProvider();
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface SendEmailVerificationOtpInput {
  to: string;
  otp: string;
  type?: "sign-in" | "email-verification" | "forget-password" | (string & {});
}

export async function sendEmailVerificationOtp({
  to,
  otp,
  type = "email-verification",
}: SendEmailVerificationOtpInput): Promise<void> {
  const safeOtp = escapeHtml(otp);
  const safeEmail = escapeHtml(to);

  const subject =
    type === "forget-password"
      ? "Your Gather password reset code"
      : type === "sign-in"
        ? "Your Gather sign-in code"
        : "Verify your Gather email address";

  const heading =
    type === "forget-password"
      ? "Reset your password"
      : type === "sign-in"
        ? "Sign in to Gather"
        : "Verify your email";

  const intro =
    type === "forget-password"
      ? "Use the 6-digit code below to reset your Gather password."
      : type === "sign-in"
        ? "Use the 6-digit code below to sign in to your Gather account."
        : "Enter the 6-digit verification code below to finish setting up your Gather account.";

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:32px 16px;background-color:#fafafa;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#111214;">
    <div style="max-width:460px;margin:0 auto;background-color:#ffffff;border:1px solid rgba(17,18,20,0.08);border-radius:20px;padding:32px;">
      <p style="margin:0 0 12px;font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#646973;">Gather</p>
      <h1 style="margin:0 0 8px;font-size:22px;font-weight:600;letter-spacing:-0.03em;color:#111214;">${heading}</h1>
      <p style="margin:0 0 24px;font-size:14px;line-height:1.5;color:#3f434a;">${intro}</p>
      <div style="margin:0 0 24px;padding:18px 20px;background-color:#f1f2f5;border-radius:14px;text-align:center;">
        <span style="font-family:'Geist Mono',ui-monospace,SFMono-Regular,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:0.28em;color:#111214;">${safeOtp}</span>
      </div>
      <p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:#646973;">
        This code expires in <strong>10 minutes</strong> and was requested for ${safeEmail}.
      </p>
      <p style="margin:0;font-size:12px;line-height:1.5;color:#8f95a1;">
        If you did not request this code, you can safely ignore this email.
      </p>
    </div>
  </body>
</html>`;

  const text = [
    `Gather — ${heading}`,
    "",
    intro,
    "",
    `Verification code: ${otp}`,
    "",
    "This code expires in 10 minutes.",
    `Requested for: ${to}`,
    "If you did not request this code, you can safely ignore this email.",
  ].join("\n");

  await getEmailProvider().send({
    to,
    subject,
    html,
    text,
  });
}
