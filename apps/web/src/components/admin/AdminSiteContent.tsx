"use client";

import { messagePlaceholders, overrideProblem, type SiteContent, type UpdateSiteContentInput } from "@phoenix/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, ExternalLink, ImageIcon, RotateCcw, Save, Search, Undo2 } from "lucide-react";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { AdminListState } from "@/components/admin/AdminListState";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { LivePreview, type PreviewFocus, PreviewFocusContext, usePreviewFocus } from "@/components/admin/LivePreview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api-client";
import { PHOTO_KEYS, PHOTO_URLS, type PhotoKey } from "@/lib/phoenix-media";
import { flattenMessages, type Messages } from "@/lib/site-content";
import { useLocalized } from "@/lib/use-localized";
import arMessages from "@/messages/ar.json";
import enMessages from "@/messages/en.json";

type Lang = "ar" | "en";
type Draft = UpdateSiteContentInput;

const DEFAULTS: Record<Lang, Record<string, string>> = {
  ar: flattenMessages(arMessages as Messages),
  en: flattenMessages(enMessages as Messages),
};
const ALL_KEYS = Object.keys(DEFAULTS.ar);

/** The editor's sections, in the order a visitor meets them. `ns` is the messages namespace; `href` the page it shapes. */
const SECTIONS: { id: string; ns: string[]; labelAr: string; labelEn: string; href?: string }[] = [
  { id: "home", ns: ["home"], labelAr: "الصفحة الرئيسية", labelEn: "Home page", href: "/" },
  { id: "about", ns: ["about"], labelAr: "من نحن", labelEn: "About", href: "/about" },
  { id: "catalog", ns: ["catalog", "bookCard"], labelAr: "فهرس الكتب", labelEn: "Catalog", href: "/catalog" },
  { id: "archive", ns: ["archive"], labelAr: "الكتب المُنقذة", labelEn: "Rescued archive", href: "/archive" },
  { id: "events", ns: ["events", "eventCard"], labelAr: "الفعاليات", labelEn: "Events", href: "/events" },
  { id: "journal", ns: ["journal"], labelAr: "المدونة", labelEn: "Journal", href: "/journal" },
  { id: "podcast", ns: ["podcast"], labelAr: "البودكاست", labelEn: "Podcast", href: "/podcast" },
  { id: "support", ns: ["support"], labelAr: "ادعم المكتبة", labelEn: "Support", href: "/support" },
  { id: "contact", ns: ["contact"], labelAr: "تواصل معنا", labelEn: "Contact", href: "/contact" },
  { id: "memories", ns: ["memories"], labelAr: "شريط الذكريات", labelEn: "Memories ribbon", href: "/about" },
  { id: "images", ns: ["media"], labelAr: "الصور", labelEn: "Photos" },
  { id: "layout", ns: ["nav", "header", "footer"], labelAr: "القائمة والترويسة والتذييل", labelEn: "Menu, header & footer" },
  { id: "meta", ns: ["meta"], labelAr: "عناوين الصفحات (SEO)", labelEn: "Page titles (SEO)" },
  { id: "system", ns: ["common", "notFound", "error"], labelAr: "رسائل عامة", labelEn: "General messages" },
];

const nsOf = (key: string) => key.split(".")[0]!;
const sectionOf = (key: string) => SECTIONS.find((s) => s.ns.includes(nsOf(key)))?.id ?? "system";

/** Every key that has no section of its own still shows up under "General messages". */
const KEYS_BY_SECTION = ALL_KEYS.reduce<Record<string, string[]>>((acc, key) => {
  (acc[sectionOf(key)] ??= []).push(key);
  return acc;
}, {});

/** Friendly names for the last part of a key; anything else is shown as written. */
const LEAF_LABELS: Record<string, [string, string]> = {
  title: ["العنوان", "Title"],
  lead: ["المقدمة", "Lead"],
  body: ["النص", "Text"],
  subtitle: ["العنوان الفرعي", "Subtitle"],
  cta: ["نص الزر", "Button text"],
  alt: ["وصف الصورة (للقارئات الصوتية)", "Alt text"],
  caption: ["تعليق الصورة", "Caption"],
  chapter: ["الفصل", "Chapter"],
  story: ["القصة", "Story"],
  name: ["الاسم", "Name"],
  role: ["الصفة", "Role"],
  period: ["المرحلة", "Period"],
  desc: ["الوصف", "Description"],
  demoNotice: ["تنبيه البيانات التجريبية", "Demo notice"],
  eyebrow: ["سطر تمهيدي", "Eyebrow"],
};

function useDraft(server: SiteContent) {
  const initial = useMemo<Draft>(() => ({ text: server.text, images: server.images }), [server]);
  const [draft, setDraft] = useState<Draft>(initial);
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);

  const setText = (lang: Lang, key: string, value: string) =>
    setDraft((d) => {
      const next = { ...d.text[lang] };
      if (value === DEFAULTS[lang][key]) delete next[key];
      else next[key] = value;
      return { ...d, text: { ...d.text, [lang]: next } };
    });

  const setImage = (key: PhotoKey, url: string | null) =>
    setDraft((d) => {
      const next = { ...d.images };
      if (!url || url === PHOTO_URLS[key]) delete next[key];
      else next[key] = url;
      return { ...d, images: next };
    });

  return { draft, setDraft, initial, dirty, setText, setImage };
}

/** A random id for the preview draft; crypto.randomUUID needs a secure context, so fall back. */
function newPreviewToken(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export function AdminSiteContentPanel() {
  const query = useQuery({ queryKey: ["admin_site_content"], queryFn: () => api<SiteContent>("/admin/site-content") });
  // Kept here so the preview stays open across the remount that follows each save.
  const [previewOpen, setPreviewOpen] = useState(false);
  if (!query.data) return <AdminListState query={query} count={0} empty="" />;
  // Remount on each saved version so the draft starts from what the server holds.
  return (
    <SiteContentEditor
      key={query.data.updatedAt ?? "new"}
      server={query.data}
      previewOpen={previewOpen}
      setPreviewOpen={setPreviewOpen}
    />
  );
}

function SiteContentEditor({
  server,
  previewOpen,
  setPreviewOpen,
}: {
  server: SiteContent;
  previewOpen: boolean;
  setPreviewOpen: (open: boolean) => void;
}) {
  const { l, locale, date } = useLocalized();
  const queryClient = useQueryClient();
  const { draft, setDraft, initial, dirty, setText, setImage } = useDraft(server);
  const [section, setSection] = useState("home");
  const [q, setQ] = useState("");

  const wide = useMediaQuery("(min-width: 1100px)");
  const [previewToken] = useState(newPreviewToken);
  const [previewLang, setPreviewLang] = useState<Lang>(locale === "en" ? "en" : "ar");
  const [previewPath, setPreviewPath] = useState("/");
  const [focus, setFocus] = useState<PreviewFocus | null>(null);

  const openSection = (id: string) => {
    setSection(id);
    const href = SECTIONS.find((s) => s.id === id)?.href;
    if (href) setPreviewPath(href);
  };

  /** A field took focus: show its page and language, and point at it. */
  const onFieldFocus = useCallback((next: PreviewFocus) => {
    setFocus(next);
    if (next.kind !== "text") return;
    setPreviewLang(next.lang);
    const href = SECTIONS.find((s) => s.id === sectionOf(next.key))?.href;
    if (href) setPreviewPath(href);
  }, []);

  const problems = useMemo(() => {
    const list: { key: string; lang: Lang }[] = [];
    for (const lang of ["ar", "en"] as const)
      for (const [key, value] of Object.entries(draft.text[lang]))
        if (DEFAULTS[lang][key] !== undefined && overrideProblem(value, DEFAULTS[lang][key]!)) list.push({ key, lang });
    return list;
  }, [draft]);

  const modifiedCount = (keys: string[]) =>
    keys.filter((k) => draft.text.ar[k] !== undefined || draft.text.en[k] !== undefined).length;

  const save = useMutation({
    mutationFn: () => api<SiteContent>("/admin/site-content", { method: "PUT", body: draft }),
    onSuccess: (saved) => {
      queryClient.setQueryData(["admin_site_content"], saved);
      toast.success(l("تم الحفظ، والتعديلات ظاهرة الآن على الموقع", "Saved. The changes are live on the site."));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("تعذّر الحفظ", "Could not save")),
  });

  const needle = q.trim().toLowerCase();
  const searchHits = needle
    ? ALL_KEYS.filter((k) =>
        [k, draft.text.ar[k] ?? DEFAULTS.ar[k], draft.text.en[k] ?? DEFAULTS.en[k]].some((v) =>
          v?.toLowerCase().includes(needle),
        ),
      )
    : null;

  const active = SECTIONS.find((s) => s.id === section)!;
  const totalOverrides =
    new Set([...Object.keys(draft.text.ar), ...Object.keys(draft.text.en)]).size + Object.keys(draft.images).length;

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        {l(
          "عدّل نصوص الموقع وصوره كما تظهر للزوار بالعربية والإنجليزية. كل حقل يبدأ بالنص الأصلي؛ ما تغيّره يُحفظ فوقه ويمكن إرجاعه في أي وقت. الكتب والفعاليات والمقالات والشركاء تُدار من أقسامها الخاصة، وبيانات التواصل وروابط التبرع من «إعدادات الموقع».",
          "Edit the site's text and photos as visitors see them, in Arabic and English. Every field starts from the original copy; your changes are stored on top and can be reverted at any time. Books, events, articles and partners are managed in their own sections, and contact details and donation links in Site Settings.",
        )}
      </p>

      {/* Toolbar: search, status, save. Sticky so Save is always in reach on long sections. */}
      <div style={{ top: "5.5rem" }} className="sticky z-10 d-flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card/95 p-3 shadow-sm backdrop-blur-md">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground start-3" aria-hidden="true" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={l("ابحث في كل نصوص الموقع...", "Search all site text...")}
            aria-label={l("ابحث في كل نصوص الموقع", "Search all site text")}
            className="ps-9"
          />
        </div>
        <span className="text-xs text-muted-foreground">
          {dirty
            ? l("تعديلات غير محفوظة", "Unsaved changes")
            : server.updatedAt
              ? l(`آخر حفظ: ${date(server.updatedAt, { dateStyle: "medium", timeStyle: "short" })}`, `Last saved ${date(server.updatedAt, { dateStyle: "medium", timeStyle: "short" })}`)
              : l("لم تُحفظ أي تعديلات بعد", "Nothing customised yet")}
          {" · "}
          {l(`${totalOverrides} حقل معدّل`, `${totalOverrides} customised`)}
        </span>
        <Button
          type="button"
          variant={previewOpen ? "secondary" : "outline"}
          size="sm"
          aria-pressed={previewOpen}
          onClick={() => setPreviewOpen(!previewOpen)}
        >
          {previewOpen ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          {previewOpen ? l("إخفاء المعاينة", "Hide preview") : l("معاينة حية", "Live preview")}
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={!dirty || save.isPending} onClick={() => setDraft(initial)}>
          <Undo2 aria-hidden="true" />
          {l("تجاهل التعديلات", "Discard")}
        </Button>
        <Button type="button" size="sm" disabled={!dirty || problems.length > 0 || save.isPending} onClick={() => save.mutate()}>
          <Save aria-hidden="true" />
          {save.isPending ? l("جارٍ الحفظ...", "Saving...") : l("حفظ ونشر", "Save & publish")}
        </Button>
      </div>

      {problems.length > 0 && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {l(
            `يوجد ${problems.length} حقل يحتاج إلى تصحيح قبل الحفظ (موضّح باللون الأحمر).`,
            `${problems.length} field(s) need fixing before you can save (marked in red).`,
          )}
        </p>
      )}

      <PreviewFocusContext.Provider value={previewOpen ? onFieldFocus : null}>
      <div
        style={
          previewOpen && wide
            ? { display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.2fr)", gap: "1.25rem", alignItems: "start" }
            : previewOpen
              ? { paddingBottom: "52vh" }
              : undefined
        }
      >
      <div className={previewOpen ? "space-y-4" : "d-grid gap-5 lg:grid-cols-12"}>
        <nav className={previewOpen ? "min-w-0" : "min-w-0 lg:col-span-3"} aria-label={l("أقسام المحتوى", "Content sections")}>
          <div className={`d-flex gap-1.5 overflow-x-auto rounded-xl border border-border bg-card p-2 ${previewOpen ? "" : "lg:flex-col"}`}>
            {SECTIONS.map((s) => {
              const keys = KEYS_BY_SECTION[s.id] ?? [];
              const count = modifiedCount(keys) + (s.id === "images" ? Object.keys(draft.images).length : 0);
              const isActive = !searchHits && s.id === section;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    openSection(s.id);
                    setQ("");
                  }}
                  aria-current={isActive ? "page" : undefined}
                  className={`d-flex flex-shrink-0 items-center justify-content-between gap-2 rounded-lg px-3 py-2 text-start text-sm transition-colors ${
                    isActive ? "bg-secondary fw-semibold text-foreground" : "text-foreground/80 hover:bg-secondary"
                  }`}
                >
                  <span className="text-nowrap">{l(s.labelAr, s.labelEn)}</span>
                  {count > 0 && (
                    <span className="rounded-pill bg-primary px-2 text-[11px] fw-semibold text-primary-foreground">{count}</span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        <div className={previewOpen ? "min-w-0 space-y-4" : "min-w-0 space-y-4 lg:col-span-9"}>
          {searchHits ? (
            <>
              <h2 className="text-sm fw-semibold text-muted-foreground">
                {l(`${searchHits.length} نتيجة للبحث`, `${searchHits.length} matching fields`)}
              </h2>
              {searchHits.length === 0 ? (
                <p className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
                  {l("لا يوجد نص مطابق.", "No matching text.")}
                </p>
              ) : (
                searchHits.slice(0, 60).map((key) => (
                  <ContentField key={key} fieldKey={key} draft={draft} onChange={setText} showPath />
                ))
              )}
            </>
          ) : active.id === "images" ? (
            <ImagesSection draft={draft} onImage={setImage} onText={setText} />
          ) : (
            <>
              <div className="d-flex flex-wrap items-center justify-content-between gap-2">
                <h2 className="font-editorial text-xl fw-bold">{l(active.labelAr, active.labelEn)}</h2>
                {active.href && (
                  <a
                    href={`/${locale}${active.href === "/" ? "" : active.href}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="d-inline-flex items-center gap-1.5 text-sm fw-medium text-primary hover:underline"
                  >
                    {l("عرض الصفحة", "View page")}
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
              <SectionFields keys={KEYS_BY_SECTION[active.id] ?? []} draft={draft} onChange={setText} />
            </>
          )}
        </div>
      </div>

      {previewOpen && (
        <div
          style={
            wide
              ? { position: "sticky", top: "10rem", height: "calc(100vh - 11rem)" }
              : { position: "fixed", insetInline: 0, bottom: 0, height: "50vh", zIndex: 40, padding: "0.5rem" }
          }
        >
          <LivePreview
            token={previewToken}
            draft={draft}
            defaults={DEFAULTS}
            lang={previewLang}
            onLang={setPreviewLang}
            path={previewPath}
            onPath={setPreviewPath}
            focus={focus}
            onClose={() => setPreviewOpen(false)}
          />
        </div>
      )}
      </div>
      </PreviewFocusContext.Provider>
    </div>
  );
}

/** Fields grouped by everything but the last part of the key, e.g. "home.journey.rubble". */
function SectionFields({ keys, draft, onChange }: { keys: string[]; draft: Draft; onChange: SetText }) {
  const groups = keys.reduce<Map<string, string[]>>((acc, key) => {
    const group = key.split(".").slice(0, -1).join(".");
    acc.set(group, [...(acc.get(group) ?? []), key]);
    return acc;
  }, new Map());

  return (
    <>
      {[...groups].map(([group, groupKeys]) => (
        <fieldset key={group} className="rounded-xl border border-border bg-card p-4 sm:p-6">
          <legend className="float-none mb-3 w-auto px-0 text-xs fw-semibold text-primary" dir="ltr">
            {group.split(".").join(" › ")}
          </legend>
          <div className="space-y-4">
            {groupKeys.map((key) => (
              <ContentField key={key} fieldKey={key} draft={draft} onChange={onChange} />
            ))}
          </div>
        </fieldset>
      ))}
    </>
  );
}

type SetText = (lang: Lang, key: string, value: string) => void;

function ContentField({
  fieldKey,
  draft,
  onChange,
  showPath = false,
}: {
  fieldKey: string;
  draft: Draft;
  onChange: SetText;
  showPath?: boolean;
}) {
  const { l } = useLocalized();
  const leaf = fieldKey.split(".").at(-1)!;
  const label = LEAF_LABELS[leaf];
  const modified = draft.text.ar[fieldKey] !== undefined || draft.text.en[fieldKey] !== undefined;
  const placeholders = messagePlaceholders(DEFAULTS.ar[fieldKey] ?? "");

  return (
    <div className={`rounded-lg ${showPath ? "border border-border bg-card p-4" : ""}`}>
      <div className="mb-2 d-flex flex-wrap items-center gap-2 text-xs">
        <span className="fw-semibold">{label ? l(label[0], label[1]) : leaf}</span>
        {showPath && (
          <code className="text-muted-foreground" dir="ltr">
            {fieldKey}
          </code>
        )}
        {modified && (
          <span className="phx-badge phx-badge-primary">
            {l("معدّل", "Edited")}
          </span>
        )}
        {placeholders.length > 0 && (
          <span className="text-muted-foreground">
            {l("يُستبدل تلقائياً: ", "Filled in automatically: ")}
            <code dir="ltr">{placeholders.map((p) => `{${p}}`).join(" ")}</code>
          </span>
        )}
      </div>
      <div className="d-grid gap-3 md:grid-cols-2">
        {(["ar", "en"] as const).map((lang) => (
          <LangInput key={lang} lang={lang} fieldKey={fieldKey} value={draft.text[lang][fieldKey]} onChange={onChange} />
        ))}
      </div>
    </div>
  );
}

function LangInput({
  lang,
  fieldKey,
  value,
  onChange,
}: {
  lang: Lang;
  fieldKey: string;
  value: string | undefined;
  onChange: SetText;
}) {
  const { l } = useLocalized();
  const onFocus = usePreviewFocus();
  const fallback = DEFAULTS[lang][fieldKey] ?? "";
  const current = value ?? fallback;
  const problem = value !== undefined ? overrideProblem(value, fallback) : null;
  const id = `sc-${lang}-${fieldKey}`;
  const long = fallback.length > 70 || current.includes("\n");
  const common = {
    id,
    dir: lang === "ar" ? "rtl" : "ltr",
    lang,
    value: current,
    "aria-invalid": problem ? true : undefined,
    onFocus: onFocus ? () => onFocus({ kind: "text", key: fieldKey, lang }) : undefined,
    className: problem ? "border-destructive" : value !== undefined ? "border-gold" : undefined,
  } as const;

  return (
    <div>
      <div className="mb-1 d-flex items-center justify-content-between gap-2">
        <label htmlFor={id} className="text-[11px] fw-medium uppercase text-muted-foreground">
          {lang === "ar" ? l("العربية", "Arabic") : l("الإنجليزية", "English")}
        </label>
        {value !== undefined && (
          <button
            type="button"
            onClick={() => onChange(lang, fieldKey, fallback)}
            className="d-inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
            title={fallback}
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            {l("إرجاع الأصل", "Restore original")}
          </button>
        )}
      </div>
      {long ? (
        <Textarea {...common} rows={Math.min(8, Math.max(2, Math.ceil(current.length / 80)))} onChange={(e) => onChange(lang, fieldKey, e.target.value)} />
      ) : (
        <Input {...common} onChange={(e) => onChange(lang, fieldKey, e.target.value)} />
      )}
      {problem && (
        <p className="mt-1 text-xs text-destructive">
          {problem === "braces"
            ? l("الأقواس { } غير مكتملة.", "Unbalanced { } braces.")
            : l(
                `استخدم فقط المتغيرات الموجودة في النص الأصلي: ${messagePlaceholders(fallback).map((p) => `{${p}}`).join(" ") || "لا يوجد"}`,
                `Only use the placeholders from the original: ${messagePlaceholders(fallback).map((p) => `{${p}}`).join(" ") || "none"}`,
              )}
        </p>
      )}
      {value !== undefined && !current.trim() && (
        <p className="mt-1 text-xs text-muted-foreground">
          {l("الحقل الفارغ يعني عرض النص الأصلي.", "An empty field shows the original text.")}
        </p>
      )}
    </div>
  );
}

function ImagesSection({ draft, onImage, onText }: { draft: Draft; onImage: (k: PhotoKey, url: string | null) => void; onText: SetText }) {
  const { l } = useLocalized();
  const onFocus = usePreviewFocus();
  return (
    <>
      <div className="d-flex items-center gap-2">
        <ImageIcon className="h-5 w-5 text-primary" aria-hidden="true" />
        <h2 className="font-editorial text-xl fw-bold">{l("صور الموقع", "Site photos")}</h2>
      </div>
      <p className="text-sm text-muted-foreground">
        {l(
          "كل صورة هنا تظهر في أكثر من مكان (الصفحات، شريط الذكريات، والصور البديلة للكتب والفعاليات). استبدلها برفع صورة جديدة أو بلصق رابط، وعدّل وصفها وتعليقها.",
          "Each photo here appears in several places (pages, the memories ribbon, and fallback images for books and events). Replace it by uploading a new one or pasting a link, and edit its description and caption.",
        )}
      </p>
      <div className="d-grid gap-4">
        {PHOTO_KEYS.map((key) => {
          const override = draft.images[key];
          return (
            <div
              key={key}
              className="rounded-xl border border-border bg-card p-4 space-y-3"
              // Capture runs first, so a caption or alt field inside still wins with its own focus.
              onFocusCapture={onFocus ? () => onFocus({ kind: "image", key }) : undefined}
              onPointerDownCapture={onFocus ? () => onFocus({ kind: "image", key }) : undefined}
            >
              <div className="d-flex gap-3">
                <div className="h-24 w-36 flex-shrink-0 overflow-hidden rounded-lg border border-border bg-secondary">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={override ?? PHOTO_URLS[key]} alt="" className="h-100 w-100 object-cover" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-sm fw-semibold">{l(DEFAULTS.ar[`media.${key}.caption`]!, DEFAULTS.en[`media.${key}.caption`]!)}</p>
                  <code className="text-xs text-muted-foreground" dir="ltr">
                    {key}
                  </code>
                  {override && (
                    <div>
                      <Button type="button" size="sm" variant="ghost" onClick={() => onImage(key, null)}>
                        <RotateCcw aria-hidden="true" />
                        {l("إرجاع الصورة الأصلية", "Restore original photo")}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
              <ImageUploadField
                label={l("صورة بديلة", "Replacement photo")}
                folder="general"
                url={override ?? null}
                publicId={null}
                onChange={({ url }) => onImage(key, url)}
              />
              <ContentField fieldKey={`media.${key}.caption`} draft={draft} onChange={onText} />
              <ContentField fieldKey={`media.${key}.alt`} draft={draft} onChange={onText} />
            </div>
          );
        })}
      </div>
    </>
  );
}
