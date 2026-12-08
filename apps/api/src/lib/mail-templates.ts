import type { Locale } from "@phoenix/shared";

import { env } from "../config/env";
import type { Mail } from "./mailer";

// Bilingual mail templates (phases 2.2 and 2.9).

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(locale: Locale, title: string, paragraphs: string[], action?: { label: string; url: string }) {
  const dir = locale === "ar" ? "rtl" : "ltr";
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px">${escapeHtml(p)}</p>`).join("");
  const button = action
    ? `<p style="margin:24px 0"><a href="${escapeHtml(action.url)}" style="background:#b4532a;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;display:inline-block">${escapeHtml(action.label)}</a></p>
       <p style="margin:0 0 16px;font-size:13px;color:#666;word-break:break-all">${escapeHtml(action.url)}</p>`
    : "";
  const html = `<!DOCTYPE html><html lang="${locale}" dir="${dir}"><body style="font-family:Tahoma,Arial,sans-serif;line-height:1.6;color:#222;background:#f6f1ea;padding:24px">
<div style="max-width:560px;margin:auto;background:#fff;border-radius:8px;padding:32px">
<h1 style="font-size:20px;margin:0 0 24px">${escapeHtml(title)}</h1>${body}${button}
<p style="margin:32px 0 0;font-size:13px;color:#888">${locale === "ar" ? "مكتبة العنقاء — غزة" : "Phoenix Library — Gaza"}</p>
</div></body></html>`;
  const text = [title, "", ...paragraphs, ...(action ? ["", `${action.label}: ${action.url}`] : [])].join("\n");
  return { html, text };
}

const link = (locale: Locale, path: string, token?: string) =>
  token ? `${env.APP_URL}/${locale}${path}?token=${encodeURIComponent(token)}` : `${env.APP_URL}/${locale}${path}`;

const formatMailDate = (locale: Locale, date: Date) =>
  new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", {
    timeZone: "Asia/Gaza",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);

export function verifyEmailMail(to: string, locale: Locale, token: string): Mail {
  const url = link(locale, "/auth/verify-email", token);
  const t =
    locale === "ar"
      ? {
          subject: "تأكيد بريدك الإلكتروني — مكتبة العنقاء",
          lines: ["أهلاً بك في مكتبة العنقاء.", "اضغط الزر التالي لتأكيد بريدك الإلكتروني. الرابط صالح لمدة 24 ساعة."],
          label: "تأكيد البريد",
        }
      : {
          subject: "Confirm your email — Phoenix Library",
          lines: [
            "Welcome to Phoenix Library.",
            "Press the button below to confirm your email. The link is valid for 24 hours.",
          ],
          label: "Confirm email",
        };
  return { to, subject: t.subject, ...layout(locale, t.subject, t.lines, { label: t.label, url }) };
}

export function resetPasswordMail(to: string, locale: Locale, token: string): Mail {
  const url = link(locale, "/auth/reset-password", token);
  const t =
    locale === "ar"
      ? {
          subject: "استعادة كلمة المرور — مكتبة العنقاء",
          lines: [
            "وصلنا طلب لتعيين كلمة مرور جديدة لحسابك.",
            "الرابط صالح لمدة ساعة واحدة ويُستخدم مرة واحدة. إذا لم تطلب ذلك فتجاهل هذه الرسالة.",
          ],
          label: "تعيين كلمة مرور جديدة",
        }
      : {
          subject: "Reset your password — Phoenix Library",
          lines: [
            "We received a request to set a new password for your account.",
            "The link is valid for one hour and works once. If you did not ask for this, ignore this email.",
          ],
          label: "Set a new password",
        };
  return { to, subject: t.subject, ...layout(locale, t.subject, t.lines, { label: t.label, url }) };
}

export function reservationApprovedMail(
  to: string,
  locale: Locale,
  bookTitle: string,
  inventoryCode: string,
  pickupDays: number,
): Mail {
  const url = link(locale, "/reader");
  const t =
    locale === "ar"
      ? {
          subject: `تمت الموافقة على حجز كتاب «${bookTitle}» — مكتبة العنقاء`,
          lines: [
            `تمت الموافقة على طلب حجزك للكتاب «${bookTitle}» (رمز النسخة: ${inventoryCode}).`,
            `يرجى استلام النسخة من المكتبة خلال ${pickupDays} أيام قبل إلغاء الحجز تلقائياً.`,
          ],
          label: "عرض حجوزاتي",
        }
      : {
          subject: `Reservation approved: "${bookTitle}" — Phoenix Library`,
          lines: [
            `Your reservation for "${bookTitle}" (copy ${inventoryCode}) has been approved.`,
            `Please pick up the copy from the library within ${pickupDays} days before the reservation expires.`,
          ],
          label: "View my reservations",
        };
  return { to, subject: t.subject, ...layout(locale, t.subject, t.lines, { label: t.label, url }) };
}

export function loanDueReminderMail(to: string, locale: Locale, bookTitle: string, dueDate: Date): Mail {
  const url = link(locale, "/reader");
  const due = formatMailDate(locale, dueDate);
  const t =
    locale === "ar"
      ? {
          subject: `تذكير بموعد إرجاع كتاب «${bookTitle}» — مكتبة العنقاء`,
          lines: [
            `نود تذكيرك بأن موعد إرجاع الكتاب «${bookTitle}» هو ${due}.`,
            "يمكنك إرجاع الكتاب في المكتبة أو تجديد الإعارة من لوحة القارئ إذا لم يكن هناك حجز آخر.",
          ],
          label: "لوحة القارئ",
        }
      : {
          subject: `Return reminder: "${bookTitle}" due ${due} — Phoenix Library`,
          lines: [
            `This is a reminder that "${bookTitle}" is due for return on ${due}.`,
            "You may return the book to the library or renew it from your Reader Dashboard if no other reader is waiting.",
          ],
          label: "Reader Dashboard",
        };
  return { to, subject: t.subject, ...layout(locale, t.subject, t.lines, { label: t.label, url }) };
}

export function loanOverdueMail(to: string, locale: Locale, bookTitle: string, dueDate: Date): Mail {
  const url = link(locale, "/reader");
  const due = formatMailDate(locale, dueDate);
  const t =
    locale === "ar"
      ? {
          subject: `تنبيه تأخر إرجاع كتاب «${bookTitle}» — مكتبة العنقاء`,
          lines: [
            `تجاوزت إعارة الكتاب «${bookTitle}» موعد الإرجاع المحدد (${due}).`,
            "يرجى إعادة النسخة إلى مكتبة العنقاء في أقرب وقت لإتاحتها للقرّاء الآخرين.",
          ],
          label: "تفاصيل الإعارة",
        }
      : {
          subject: `Overdue book notice: "${bookTitle}" — Phoenix Library`,
          lines: [
            `Your loan for "${bookTitle}" passed its due date (${due}).`,
            "Please return the copy to Phoenix Library as soon as possible so other readers can access it.",
          ],
          label: "View my loans",
        };
  return { to, subject: t.subject, ...layout(locale, t.subject, t.lines, { label: t.label, url }) };
}

export function eventRegistrationMail(
  to: string,
  locale: Locale,
  eventTitle: string,
  eventDate: Date,
  location: string,
  slug: string,
): Mail {
  const url = link(locale, `/events/${slug}`);
  const when = formatMailDate(locale, eventDate);
  const t =
    locale === "ar"
      ? {
          subject: `تأكيد التسجيل في فعالية «${eventTitle}» — مكتبة العنقاء`,
          lines: [
            `تم تأكيد مقعدك في فعالية «${eventTitle}».`,
            `الموعد: ${when}${location ? ` · المكان: ${location}` : ""}`,
          ],
          label: "تفاصيل الفعالية",
        }
      : {
          subject: `Registration confirmed: "${eventTitle}" — Phoenix Library`,
          lines: [
            `Your seat is confirmed for "${eventTitle}".`,
            `Date: ${when}${location ? ` · Location: ${location}` : ""}`,
          ],
          label: "Event Details",
        };
  return { to, subject: t.subject, ...layout(locale, t.subject, t.lines, { label: t.label, url }) };
}
