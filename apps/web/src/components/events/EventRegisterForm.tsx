"use client";

import type { EventItem } from "@phoenix/shared";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import { api, ApiError } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { isEventRegistrationOpen } from "@/lib/library-rules";
import { useLocalized } from "@/lib/use-localized";

export function EventRegisterForm({ event }: { event: EventItem }) {
  const { l } = useLocalized();
  const { me } = useAuth();
  const router = useRouter();

  const [fullName, setFullName] = useState(me?.profile.fullName ?? "");
  const [email, setEmail] = useState(me?.user.email ?? "");
  const [phone, setPhone] = useState(me?.profile.phone ?? "");
  const [notes, setNotes] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  const open = isEventRegistrationOpen(event);

  const registerMutation = useMutation({
    mutationFn: () =>
      api(`/events/${event.id}/register`, {
        method: "POST",
        body: { fullName: fullName.trim(), email: email.trim(), phone: phone.trim(), notes: notes.trim() },
      }),
    onSuccess: () => {
      setConfirmed(true);
      toast.success(l("تم تأكيد تسجيلك في الفعالية بنجاح!", "Your event registration is confirmed!"));
      router.refresh();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : l("تعذّر إتمام التسجيل", "Registration failed")),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      toast.error(l("يرجى إدخال الاسم والبريد الإلكتروني.", "Please enter your name and email."));
      return;
    }
    registerMutation.mutate();
  };

  return (
    <div className="mt-8 border-t border-border pt-6">
      <h2 className="font-editorial text-xl fw-bold">{l("التسجيل في الفعالية", "Event Registration")}</h2>
      {confirmed ? (
        <div className="mt-4 d-flex align-items-center gap-3 rounded-lg border border-status-available/40 bg-secondary p-5 text-sm">
          <CheckCircle2 className="h-5 w-5 text-status-available" />
          <p>{l("تم تأكيد مقعدك بنجاح! نتطلع لاستقبالك في مكتبة العنقاء.", "Your seat is confirmed! We look forward to welcoming you at Phoenix Library.")}</p>
        </div>
      ) : !open ? (
        <p className="mt-3 rounded-lg bg-secondary p-4 text-sm text-destructive">
          {l(
            "التسجيل مغلق حالياً لاكتمال عدد المقاعد أو انتهاء موعد الفعالية.",
            "Registration is closed because capacity is full or the event is no longer open.",
          )}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 d-grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="ev-name">{l("الاسم الكامل *", "Full Name *")}</Label>
            <Input id="ev-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required autoComplete="name" />
          </div>
          <div>
            <Label htmlFor="ev-email">{l("البريد الإلكتروني *", "Email *")}</Label>
            <Input id="ev-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          </div>
          <div>
            <Label htmlFor="ev-phone">{l("رقم الهاتف (اختياري)", "Phone (Optional)")}</Label>
            <Input id="ev-phone" value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" autoComplete="tel" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="ev-notes">{l("ملاحظات إضافية", "Notes")}</Label>
            <Textarea id="ev-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>
          <div className="d-flex align-items-center justify-content-between sm:col-span-2">
            <span className="text-xs text-muted-foreground">
              {l(`المقاعد المتبقية الآن: ${event.spotsLeft}`, `Remaining seats: ${event.spotsLeft}`)}
            </span>
            <Button type="submit" disabled={registerMutation.isPending}>
              {registerMutation.isPending ? l("جاري التسجيل...", "Registering...") : l("تأكيد التسجيل", "Confirm Seat")}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
