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
