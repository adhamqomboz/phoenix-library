import nodemailer from "nodemailer";

import { env } from "../config/env";
import { logger } from "./logger";

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Mails "sent" while NODE_ENV=test. Tests read links from here. */
export const sentMails: Mail[] = [];

const transport =
  env.NODE_ENV === "test"
    ? null
    : nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE,
        auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
      });

/**
 * Sends in the background: a slow or broken mail server never fails the
 * request that triggered the mail. Failures are logged.
 */
export function sendMail(mail: Mail) {
  if (!transport) {
    sentMails.push(mail);
    return;
  }
  transport
    .sendMail({ from: env.MAIL_FROM, ...mail })
    .then(() => logger.info({ to: mail.to, subject: mail.subject }, "Mail sent"))
    .catch((err: unknown) => logger.error({ err, to: mail.to, subject: mail.subject }, "Mail failed"));
}
