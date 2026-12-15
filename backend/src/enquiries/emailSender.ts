/**
 * Port for outbound email. SMTP today; SES API, SendGrid, etc. tomorrow.
 */
export interface EmailMessage {
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

export class EmailDeliveryError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'EmailDeliveryError';
  }
}
