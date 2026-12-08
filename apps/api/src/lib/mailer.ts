import { Resend } from "resend";

import { env, mailEnabled } from "../config/env";
import { logger } from "./logger";

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Mails "sent" while NODE_ENV=test. Tests read links from here. */
export const sentMails: Mail[] = [];

const resend = env.NODE_ENV !== "test" && mailEnabled ? new Resend(env.RESEND_API_KEY) : null;

if (env.NODE_ENV !== "test" && !resend) {
  logger.warn("RESEND_API_KEY is not set: outgoing emails will be skipped.");
}

/**
 * Sends in the background: a slow or broken mail provider never fails the
 * request that triggered the mail. Failures are logged.
 */
export function sendMail(mail: Mail) {
  if (env.NODE_ENV === "test") {
    sentMails.push(mail);
    return;
  }
  if (!resend) {
    logger.warn({ to: mail.to, subject: mail.subject }, "Mail skipped (RESEND_API_KEY is not set)");
    return;
  }
  resend.emails
    .send({
      from: env.MAIL_FROM,
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    })
    .then(({ data, error }) => {
      if (error) {
        logger.error({ err: error, to: mail.to, subject: mail.subject }, "Mail failed");
        return;
      }
      logger.info({ id: data?.id, to: mail.to, subject: mail.subject }, "Mail sent");
    })
    .catch((err: unknown) => logger.error({ err, to: mail.to, subject: mail.subject }, "Mail failed"));
}
