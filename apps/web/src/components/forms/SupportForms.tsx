"use client";

import { useMutation } from "@tanstack/react-query";
import { BookPlus, Building2, Users } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api-client";
import { useLocalized } from "@/lib/use-localized";

export function SupportForms() {
  const { l } = useLocalized();

  // Donation Form
  const [donorName, setDonorName] = useState("");
  const [donorEmail, setDonorEmail] = useState("");
  const [donorPhone, setDonorPhone] = useState("");
  const [donationType, setDonationType] = useState<"books" | "financial_inquiry" | "equipment">("books");
  const [bookTitles, setBookTitles] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [donorNotes, setDonorNotes] = useState("");

  // Volunteer Form
  const [volName, setVolName] = useState("");
  const [volEmail, setVolEmail] = useState("");
  const [volPhone, setVolPhone] = useState("");
  const [volSkills, setVolSkills] = useState("");
  const [volAvailability, setVolAvailability] = useState("");
  const [volMotivation, setVolMotivation] = useState("");

  // Partner Form
  const [orgName, setOrgName] = useState("");
  const [contactName, setContactName] = useState("");
  const [partnerEmail, setPartnerEmail] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [partnerType, setPartnerType] = useState("cultural");
  const [partnerDesc, setPartnerDesc] = useState("");

  // Honeypot
  const [fax, setFax] = useState("");
  const [donationError, setDonationError] = useState<string | null>(null);
  const [volunteerError, setVolunteerError] = useState<string | null>(null);
  const [partnerError, setPartnerError] = useState<string | null>(null);

  const donationMutation = useMutation({
    mutationFn: () =>
      api("/donations", {
        method: "POST",
        body: {
          donorName: donorName.trim(),
          email: donorEmail.trim(),
          phone: donorPhone.trim(),
          donationType,
          bookTitles: bookTitles.trim(),
          quantity: Math.max(1, Number.parseInt(quantity, 10) || 1),
          notes: donorNotes.trim(),
          fax,
        },
      }),
    onSuccess: () => {
      setDonationError(null);
      setDonorName("");
      setDonorEmail("");
      setDonorPhone("");
      setBookTitles("");
      setQuantity("1");
      setDonorNotes("");
      toast.success(
        l("تم إرسال طلب التبرع بالكتب بنجاح! سيتواصل معك فريق المكتبة.", "Book donation request submitted! Our team will be in touch."),
      );
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? e.message : l("تعذّر الإرسال", "Submission failed");
      setDonationError(msg);
      toast.error(msg);
    },
  });

  const volunteerMutation = useMutation({
    mutationFn: () =>
      api("/volunteers", {
        method: "POST",
        body: {
          fullName: volName.trim(),
          email: volEmail.trim(),
          phone: volPhone.trim(),
          skills: volSkills.trim(),
          availability: volAvailability.trim(),
          motivation: volMotivation.trim(),
          fax,
        },
      }),
    onSuccess: () => {
      setVolunteerError(null);
      setVolName("");
      setVolEmail("");
      setVolPhone("");
      setVolSkills("");
      setVolAvailability("");
      setVolMotivation("");
      toast.success(l("تم استلام طلب التطوع بنجاح! شكراً لاهتمامك.", "Volunteer application received! Thank you."));
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? e.message : l("تعذّر الإرسال", "Submission failed");
      setVolunteerError(msg);
      toast.error(msg);
    },
  });

  const partnerMutation = useMutation({
    mutationFn: () =>
      api("/partners/inquiries", {
        method: "POST",
        body: {
          organizationName: orgName.trim(),
          contactName: contactName.trim(),
          email: partnerEmail.trim(),
          websiteUrl: websiteUrl.trim(),
          partnershipType: partnerType,
          description: partnerDesc.trim(),
          fax,
        },
      }),
    onSuccess: () => {
      setPartnerError(null);
      setOrgName("");
      setContactName("");
      setPartnerEmail("");
      setWebsiteUrl("");
      setPartnerDesc("");
      toast.success(l("تم إرسال طلب الشراكة بنجاح!", "Partnership inquiry submitted!"));
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? e.message : l("تعذّر الإرسال", "Submission failed");
      setPartnerError(msg);
      toast.error(msg);
    },
  });

  const submitDonation = (e: FormEvent) => {
    e.preventDefault();
    setDonationError(null);
    if (!donorName.trim() || !donorEmail.trim()) return;
    donationMutation.mutate();
  };
  const submitVolunteer = (e: FormEvent) => {
    e.preventDefault();
    setVolunteerError(null);
    if (!volName.trim() || !volEmail.trim()) return;
    volunteerMutation.mutate();
  };
  const submitPartner = (e: FormEvent) => {
    e.preventDefault();
    setPartnerError(null);
    if (!orgName.trim() || !partnerEmail.trim()) return;
    partnerMutation.mutate();
  };

  return (
    <Tabs defaultValue="books" className="mt-10">
      <TabsList className="d-grid w-100 grid-cols-3">
        <TabsTrigger value="books" className="gap-1.5">
          <BookPlus className="h-4 w-4" aria-hidden="true" />
          <span>{l("تبرع بكتاب", "Donate Books")}</span>
        </TabsTrigger>
        <TabsTrigger value="volunteer" className="gap-1.5">
          <Users className="h-4 w-4" aria-hidden="true" />
          <span>{l("تطوّع معنا", "Volunteer")}</span>
        </TabsTrigger>
        <TabsTrigger value="partner" className="gap-1.5">
          <Building2 className="h-4 w-4" aria-hidden="true" />
          <span>{l("كن شريكاً", "Partner")}</span>
        </TabsTrigger>
      </TabsList>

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

      <TabsContent value="books" className="mt-6 rounded-xl border border-border bg-card p-6">
        <h2 className="font-editorial text-2xl fw-bold">{l("نموذج التبرع بالكتب", "Book Donation Request")}</h2>
        <form onSubmit={submitDonation} className="mt-5 d-grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="d-name">{l("الاسم الكامل *", "Full Name *")}</Label>
            <Input id="d-name" value={donorName} onChange={(e) => setDonorName(e.target.value)} required autoComplete="name" />
          </div>
          <div>
            <Label htmlFor="d-email">{l("البريد الإلكتروني *", "Email *")}</Label>
            <Input id="d-email" type="email" value={donorEmail} onChange={(e) => setDonorEmail(e.target.value)} required autoComplete="email" />
          </div>
          <div>
            <Label htmlFor="d-phone">{l("رقم الهاتف", "Phone")}</Label>
            <Input id="d-phone" value={donorPhone} onChange={(e) => setDonorPhone(e.target.value)} type="tel" autoComplete="tel" />
          </div>
          <div>
            <Label htmlFor="d-type">{l("نوع التبرع", "Donation Type")}</Label>
            <select
              id="d-type"
              value={donationType}
              onChange={(e) => setDonationType(e.target.value as typeof donationType)}
              className="h-9 w-100 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="books">{l("كتب ومراجع", "Books")}</option>
              <option value="equipment">{l("تجهيزات ومعدات", "Equipment")}</option>
              <option value="financial_inquiry">{l("استفسار دعم مالي", "Financial Inquiry")}</option>
            </select>
          </div>
          <div>
            <Label htmlFor="d-qty">{l("العدد التقريبي للكتب", "Estimated Quantity")}</Label>
            <Input id="d-qty" type="number" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="d-titles">{l("عناوين أو مجالات الكتب", "Book Titles or Subjects")}</Label>
            <Textarea id="d-titles" value={bookTitles} onChange={(e) => setBookTitles(e.target.value)} rows={3} />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="d-notes">{l("ملاحظات التنسيق والتسليم", "Coordination Notes")}</Label>
            <Textarea id="d-notes" value={donorNotes} onChange={(e) => setDonorNotes(e.target.value)} rows={2} />
          </div>
          <div className="sm:col-span-2">
            {donationError && (
              <p role="alert" className="mb-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {donationError}
              </p>
            )}
            <Button type="submit" disabled={donationMutation.isPending}>
              {donationMutation.isPending ? l("جاري الإرسال...", "Submitting...") : l("إرسال طلب التبرع", "Submit Donation")}
            </Button>
          </div>
        </form>
      </TabsContent>

      <TabsContent value="volunteer" className="mt-6 rounded-xl border border-border bg-card p-6">
        <h2 className="font-editorial text-2xl fw-bold">{l("نموذج التطوع", "Volunteer Application")}</h2>
        <form onSubmit={submitVolunteer} className="mt-5 d-grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="v-name">{l("الاسم الكامل *", "Full Name *")}</Label>
            <Input id="v-name" value={volName} onChange={(e) => setVolName(e.target.value)} required autoComplete="name" />
          </div>
          <div>
            <Label htmlFor="v-email">{l("البريد الإلكتروني *", "Email *")}</Label>
            <Input id="v-email" type="email" value={volEmail} onChange={(e) => setVolEmail(e.target.value)} required autoComplete="email" />
          </div>
          <div>
            <Label htmlFor="v-phone">{l("رقم الهاتف", "Phone")}</Label>
            <Input id="v-phone" value={volPhone} onChange={(e) => setVolPhone(e.target.value)} type="tel" autoComplete="tel" />
          </div>
          <div>
            <Label htmlFor="v-avail">{l("الأوقات المتاحة", "Availability")}</Label>
            <Input id="v-avail" value={volAvailability} onChange={(e) => setVolAvailability(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="v-skills">{l("المهارات والخبرات", "Skills & Experience")}</Label>
            <Textarea id="v-skills" value={volSkills} onChange={(e) => setVolSkills(e.target.value)} rows={2} />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="v-mot">{l("لماذا ترغب في التطوع مع مكتبة العنقاء؟", "Motivation")}</Label>
            <Textarea id="v-mot" value={volMotivation} onChange={(e) => setVolMotivation(e.target.value)} rows={3} />
          </div>
          <div className="sm:col-span-2">
            {volunteerError && (
              <p role="alert" className="mb-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {volunteerError}
              </p>
            )}
            <Button type="submit" disabled={volunteerMutation.isPending}>
              {volunteerMutation.isPending ? l("جاري الإرسال...", "Submitting...") : l("إرسال طلب التطوع", "Submit Application")}
            </Button>
          </div>
        </form>
      </TabsContent>

      <TabsContent value="partner" className="mt-6 rounded-xl border border-border bg-card p-6">
        <h2 className="font-editorial text-2xl fw-bold">{l("طلب شراكة مؤسسية", "Partnership Inquiry")}</h2>
        <form onSubmit={submitPartner} className="mt-5 d-grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="p-org">{l("اسم المؤسسة / المبادرة *", "Organization Name *")}</Label>
            <Input id="p-org" value={orgName} onChange={(e) => setOrgName(e.target.value)} required autoComplete="organization" />
          </div>
          <div>
            <Label htmlFor="p-contact">{l("اسم مسؤول التواصل", "Contact Person")}</Label>
            <Input id="p-contact" value={contactName} onChange={(e) => setContactName(e.target.value)} autoComplete="name" />
          </div>
          <div>
            <Label htmlFor="p-email">{l("البريد الإلكتروني *", "Email *")}</Label>
            <Input id="p-email" type="email" value={partnerEmail} onChange={(e) => setPartnerEmail(e.target.value)} required autoComplete="email" />
          </div>
          <div>
            <Label htmlFor="p-url">{l("الموقع الإلكتروني", "Website URL")}</Label>
            <Input id="p-url" type="url" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://" autoComplete="url" />
          </div>
          <div>
            <Label htmlFor="p-type">{l("مجال الشراكة", "Partnership Type")}</Label>
            <select
              id="p-type"
              value={partnerType}
              onChange={(e) => setPartnerType(e.target.value)}
              className="h-9 w-100 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="cultural">{l("ثقافية وأدبية", "Cultural")}</option>
              <option value="academic">{l("أكاديمية وتعليمية", "Academic")}</option>
              <option value="publishing">{l("نشر وتزويد كتب", "Publishing & Book Supply")}</option>
              <option value="community">{l("مجتمعية وإعلامية", "Community & Media")}</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="p-desc">{l("تفاصيل مقترح الشراكة", "Proposal Details")}</Label>
            <Textarea id="p-desc" value={partnerDesc} onChange={(e) => setPartnerDesc(e.target.value)} rows={3} />
          </div>
          <div className="sm:col-span-2">
            {partnerError && (
              <p role="alert" className="mb-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {partnerError}
              </p>
            )}
            <Button type="submit" disabled={partnerMutation.isPending}>
              {partnerMutation.isPending ? l("جاري الإرسال...", "Submitting...") : l("إرسال طلب الشراكة", "Submit Inquiry")}
            </Button>
          </div>
        </form>
      </TabsContent>
    </Tabs>
  );
}
