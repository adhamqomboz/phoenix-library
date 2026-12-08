"use client";

import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api-client";
import { useLocalized } from "@/lib/use-localized";

export function ContactForm() {
  const { l } = useLocalized();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [fax, setFax] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const sendMutation = useMutation({
    mutationFn: () =>
      api("/contact", {
        method: "POST",
        body: {
          fullName: fullName.trim(),
          email: email.trim(),
          subject: subject.trim(),
          message: message.trim(),
          fax,
        },
      }),
    onSuccess: () => {
      setFormError(null);
      setFullName("");
      setEmail("");
      setSubject("");
      setMessage("");
      toast.success(l("تم إرسال رسالتك بنجاح! سنرد عليك في أقرب وقت.", "Your message has been sent! We will respond soon."));
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? e.message : l("تعذّر الإرسال", "Failed to send message");
      setFormError(msg);
      toast.error(msg);
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!fullName.trim() || !email.trim() || !subject.trim() || !message.trim()) return;
    sendMutation.mutate();
  };

  return (
    <form onSubmit={handleSubmit} className="mt-5 space-y-4">
      {formError && (
        <div role="alert" className="phx-badge-danger rounded-lg border border-destructive/40 p-3 text-sm">
          {formError}
        </div>
      )}
      <input
        type="text"
        name="fax"
        value={fax}
        onChange={(e) => setFax(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="d-none"
      />
      <div className="d-grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="c-name">{l("الاسم الكامل *", "Full Name *")}</Label>
          <Input id="c-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required autoComplete="name" />
        </div>
        <div>
          <Label htmlFor="c-email">{l("البريد الإلكتروني *", "Email *")}</Label>
          <Input id="c-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </div>
      </div>
      <div>
        <Label htmlFor="c-subject">{l("الموضوع *", "Subject *")}</Label>
        <Input id="c-subject" value={subject} onChange={(e) => setSubject(e.target.value)} required />
      </div>
      <div>
        <Label htmlFor="c-msg">{l("الرسالة *", "Message *")}</Label>
        <Textarea id="c-msg" value={message} onChange={(e) => setMessage(e.target.value)} rows={5} required />
      </div>
      <Button type="submit" disabled={sendMutation.isPending}>
        {sendMutation.isPending ? l("جاري الإرسال...", "Sending...") : l("إرسال الرسالة", "Send Message")}
      </Button>
    </form>
  );
}
