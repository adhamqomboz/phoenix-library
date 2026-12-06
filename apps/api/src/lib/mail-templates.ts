import type { Locale } from "@phoenix/shared";

import { env } from "../config/env";
import type { Mail } from "./mailer";

// Bilingual mail templates. More are added in phase 2.9 (reservations, loans, events).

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

const link = (locale: Locale, path: string, token: string) =>
  `${env.APP_URL}/${locale}${path}?token=${encodeURIComponent(token)}`;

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
