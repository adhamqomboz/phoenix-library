"use client";

import { messagePlaceholders, overrideProblem, type UpdateSiteContentInput } from "@phoenix/shared";
import { ExternalLink, Laptop, Loader2, RefreshCw, Smartphone, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";

import { api } from "@/lib/api-client";
import { PHOTO_URLS, type PhotoKey } from "@/lib/phoenix-media";
import { PREVIEW_PARAM } from "@/lib/preview";
import { useLocalized } from "@/lib/use-localized";

// The site-content editor's live preview: the real page, in a frame beside the fields.
//
// Two things keep it in step with the draft:
//  1. On every keystroke the visible frame's text is patched in place (same origin, so the editor
//     can reach into its document). That is what makes typing feel live.
//  2. Shortly after the admin stops typing, the draft is sent to the API under a random token and the
//     page is rendered again by the server with it, in a hidden second frame that is swapped in once
//     loaded. That catches everything a text patch can't: placeholders, photos, layout.
// Focusing a field scrolls the frame to where that text appears and outlines it.

export type Lang = "ar" | "en";
type Draft = UpdateSiteContentInput;
export type PreviewFocus = { kind: "text"; key: string; lang: Lang } | { kind: "image"; key: PhotoKey };

/** Lets any field tell the preview what the admin is editing, without threading props through. */
export const PreviewFocusContext = createContext<((focus: PreviewFocus) => void) | null>(null);
export const usePreviewFocus = () => useContext(PreviewFocusContext);

const DESKTOP_WIDTH = 1280;
const MOBILE_WIDTH = 390;
const REFRESH_DELAY_MS = 900;
const HIGHLIGHT_CLASS = "phx-preview-focus";
const HIGHLIGHT_CSS = `.${HIGHLIGHT_CLASS}{outline:3px solid #d4a017!important;outline-offset:4px!important;border-radius:4px;transition:outline-color .2s}`;

interface LivePreviewProps {
  token: string;
  draft: Draft;
  defaults: Record<Lang, Record<string, string>>;
  lang: Lang;
  onLang: (lang: Lang) => void;
  path: string;
  onPath: (path: string) => void;
  focus: PreviewFocus | null;
  onClose: () => void;
}

/** What the site shows for a key: the override if the site would accept it, else the default. */
function effective(draft: Draft, defaults: Record<Lang, Record<string, string>>, lang: Lang, key: string) {
  const fallback = defaults[lang][key] ?? "";
  const value = draft.text[lang][key];
  return value && value.trim() && !overrideProblem(value, fallback) ? value : fallback;
}

/** Text nodes and text-like attributes of a document, for patching and finding copy. */
const TEXT_ATTRS = ["alt", "title", "placeholder", "aria-label"] as const;

function textNodes(doc: Document): Text[] {
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const out: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const parent = n.parentElement;
    if (parent && parent.closest("script,style,noscript,template")) continue;
    out.push(n as Text);
  }
  return out;
}

/** Replaces one rendered string with another everywhere it appears. Only for plain strings. */
function patchText(doc: Document, from: string, to: string) {
  if (!from.trim()) return;
  for (const node of textNodes(doc)) {
    if (node.nodeValue?.includes(from)) node.nodeValue = node.nodeValue.split(from).join(to);
  }
  for (const attr of TEXT_ATTRS) {
    for (const el of doc.querySelectorAll(`[${attr}]`)) {
      if (el.getAttribute(attr) === from) el.setAttribute(attr, to);
    }
  }
  if (doc.title.includes(from)) doc.title = doc.title.split(from).join(to);
}

/** The longest literal piece of a message, to look for when the whole thing has placeholders. */
function searchablePart(message: string) {
  if (messagePlaceholders(message).length === 0) return message.trim();
  return (
    message
      .split(/\{[^{}]*\}/)
      .map((s) => s.trim())
      .sort((a, b) => b.length - a.length)[0] ?? ""
  );
}

const isVisible = (el: Element) => el.getClientRects().length > 0;
/** Text with all whitespace removed: lines rendered as separate elements lose their spaces. */
const norm = (text: string) => text.replace(/\s+/g, "");

/** The element showing a piece of text (or the image showing a photo), visible ones first. */
function findTarget(doc: Document, focus: PreviewFocus, value: string): Element | null {
  if (focus.kind === "image") {
    const file = (value.split("/").pop() ?? "").replace(/\.[a-z0-9]+$/i, "");
    if (!file) return null;
    const imgs = [...doc.querySelectorAll("img")].filter((img) =>
      [img.getAttribute("src"), img.getAttribute("srcset"), img.currentSrc].some((s) => s && decodeURIComponent(s).includes(file)),
    );
    return imgs.find(isVisible) ?? imgs[0] ?? null;
  }
  const needle = norm(searchablePart(value));
  if (needle.length < 2) return null;
  // Whole elements, not text nodes: a heading split into lines (one span each) still matches.
  // Keep the deepest matching elements, then prefer the closest fit (the hero title over a footer
  // line that merely contains it), then page order.
  const candidates: { el: Element; fit: number }[] = [];
  for (const el of doc.body.querySelectorAll("*")) {
    if (el.closest("script,style,noscript,template")) continue;
    const text = norm(el.textContent ?? "");
    if (text.includes(needle) && ![...el.children].some((c) => norm(c.textContent ?? "").includes(needle))) {
      candidates.push({ el, fit: needle.length / text.length });
    }
  }
  for (const attr of TEXT_ATTRS) {
    for (const el of doc.querySelectorAll(`[${attr}]`)) {
      const text = norm(el.getAttribute(attr) ?? "");
      if (text.includes(needle)) candidates.push({ el, fit: needle.length / text.length });
    }
  }
  const visible = candidates.filter((c) => isVisible(c.el));
  visible.sort((a, b) => b.fit - a.fit); // Stable: equal fits keep page order.
  return visible[0]?.el ?? null;
}

/** Patches every plain-text difference between two drafts into a document; returns what it now shows. */
function patchDraft(doc: Document, shown: Draft, next: Draft, defaults: Record<Lang, Record<string, string>>, lang: Lang): Draft {
  const result: Draft = { ...shown, text: { ...shown.text, [lang]: { ...shown.text[lang] } } };
  for (const key of new Set([...Object.keys(shown.text[lang]), ...Object.keys(next.text[lang])])) {
    const from = effective(shown, defaults, lang, key);
    const to = effective(next, defaults, lang, key);
    if (from === to) continue;
    // Strings with placeholders are filled in by the server; leave those to the re-render.
    if (messagePlaceholders(from).length || messagePlaceholders(to).length) continue;
    patchText(doc, from, to);
    const value = next.text[lang][key];
    if (value === undefined) delete result.text[lang][key];
    else result.text[lang][key] = value;
  }
  return result;
}

export function LivePreview({ token, draft, defaults, lang, onLang, path, onPath, focus, onClose }: LivePreviewProps) {
  const { l } = useLocalized();
  const framesRef = useRef<(HTMLIFrameElement | null)[]>([null, null]);
  const [front, setFront] = useState(0);
  const [srcs, setSrcs] = useState<[string | null, string | null]>([null, null]);
  const [loading, setLoading] = useState(true);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const [boxWidth, setBoxWidth] = useState(0);

  /** The draft the front frame currently displays (server render + patches applied since). */
  const shownRef = useRef<Draft | null>(null);
  /** The draft sent with the render that is loading in the back frame. */
  const pendingRef = useRef<{ draft: Draft; samePage: boolean; page: string } | null>(null);
  /** The page (language + path) the front frame shows, so a highlight never searches the wrong one. */
  const frontPageRef = useRef<string | null>(null);
  const draftRef = useRef(draft);
  /** Which frame is in front; the state mirror above is for rendering. */
  const frontRef = useRef(0);
  const version = useRef(0);
  const started = useRef(false);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const ro = new ResizeObserver(([entry]) => entry && setBoxWidth(entry.contentRect.width));
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  const frameWidth = device === "desktop" ? DESKTOP_WIDTH : MOBILE_WIDTH;
  const scale = boxWidth > 0 ? Math.min(1, boxWidth / frameWidth) : 1;

  const frontDoc = () => framesRef.current[frontRef.current]?.contentDocument ?? null;

  /** Sends the current draft and renders it on the server, in the back frame. */
  const render = useCallback(
    async (samePage: boolean) => {
      const snapshot = draftRef.current;
      let failed = false;
      try {
        await api(`/admin/site-content/preview/${token}`, { method: "PUT", body: snapshot });
      } catch {
        // The page still renders with the published copy; patches keep the text close to the draft.
        failed = true;
      }
      setError(failed);
      setLoading(true);
      pendingRef.current = { draft: snapshot, samePage, page: `${lang}${path}` };
      const back = 1 - frontRef.current;
      const url = `/${lang}${path === "/" ? "" : path}?${PREVIEW_PARAM}=${token}&v=${++version.current}`;
      setSrcs((s) => (back === 0 ? [url, s[1]] : [s[0], url]));
    },
    [token, lang, path],
  );

  // A new page or language: render it straight away.
  useEffect(() => {
    started.current = true;
    const id = setTimeout(() => void render(false), 0);
    return () => clearTimeout(id);
  }, [render]);

  // Draft changes: patch the visible text now, re-render once typing pauses.
  useEffect(() => {
    draftRef.current = draft;
    const doc = frontDoc();
    if (doc && shownRef.current) shownRef.current = patchDraft(doc, shownRef.current, draft, defaults, lang);
    if (!started.current) return;
    const timer = setTimeout(() => void render(true), REFRESH_DELAY_MS);
    return () => clearTimeout(timer);
    // Only the draft schedules a re-render; a new page or language renders on its own above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  /** Outlines the element for the focused field and scrolls it into view. Returns whether it found one. */
  const highlight = useCallback(
    (smooth: boolean): boolean => {
      const doc = framesRef.current[frontRef.current]?.contentDocument;
      // Not loaded yet, or still the previous page: the frame's load highlights once it arrives.
      if (!doc?.body || frontPageRef.current !== `${lang}${path}`) return true;
      doc.querySelectorAll(`.${HIGHLIGHT_CLASS}`).forEach((el) => el.classList.remove(HIGHLIGHT_CLASS));
      if (!focus || (focus.kind === "text" && focus.lang !== lang)) return true;
      const value =
        focus.kind === "image"
          ? (draftRef.current.images[focus.key] ?? PHOTO_URLS[focus.key])
          : effective(draftRef.current, defaults, lang, focus.key);
      const target = findTarget(doc, focus, value);
      if (!target) return false;
      target.classList.add(HIGHLIGHT_CLASS);
      // Scroll the preview's own window only: scrollIntoView would also scroll the admin page.
      const win = doc.defaultView;
      if (win) {
        const rect = target.getBoundingClientRect();
        const top = rect.top + win.scrollY - Math.max(0, (win.innerHeight - rect.height) / 2);
        win.scrollTo({ top: Math.max(0, top), behavior: smooth ? "smooth" : "instant" });
      }
      return true;
    },
    [focus, lang, path, defaults],
  );

  useEffect(() => {
    const id = requestAnimationFrame(() => setNotFound(!highlight(true)));
    return () => cancelAnimationFrame(id);
  }, [highlight]);

  /** Inside the frame: keep link clicks in the preview, and never submit real forms. */
  const wireFrame = (doc: Document) => {
    const style = doc.createElement("style");
    style.textContent = HIGHLIGHT_CSS;
    doc.head.appendChild(style);
    const win = doc.defaultView;
    if (!win) return;
    win.addEventListener(
      "click",
      (e) => {
        const a = (e.target as Element | null)?.closest?.("a[href]");
        if (!a) return;
        const url = new URL((a as HTMLAnchorElement).href, win.location.href);
        e.preventDefault();
        e.stopPropagation();
        const m = url.origin === win.location.origin ? url.pathname.match(/^\/(ar|en)(\/.*)?$/) : null;
        if (!m || /^\/(admin|reader|auth)(\/|$)/.test(m[2] ?? "")) return; // Outside links and app pages stay put.
        onLang(m[1] as Lang);
        onPath(m[2] || "/");
      },
      true,
    );
    win.addEventListener("submit", (e) => e.preventDefault(), true);
  };

  const onFrameLoad = (index: number) => {
    const frame = framesRef.current[index];
    const pending = pendingRef.current;
    // about:blank loads, and stale loads of the frame already in front, are ignored.
    if (!frame?.contentDocument || !frame.getAttribute("src") || !pending || index === frontRef.current) return;
    const doc = frame.contentDocument;
    wireFrame(doc);
    if (pending.samePage) {
      const prev = framesRef.current[frontRef.current]?.contentWindow;
      if (prev) frame.contentWindow?.scrollTo(0, prev.scrollY);
    }
    pendingRef.current = null;
    frontRef.current = index;
    frontPageRef.current = pending.page;
    setFront(index);
    setLoading(false);
    // Typing may have gone on while the page loaded: bring the new frame up to date.
    shownRef.current = patchDraft(doc, pending.draft, draftRef.current, defaults, lang);
    requestAnimationFrame(() => setNotFound(!highlight(false)));
  };

  // Drop the server-side draft when the preview closes.
  useEffect(
    () => () => {
      void api(`/admin/site-content/preview/${token}`, { method: "DELETE" }).catch(() => undefined);
    },
    [token],
  );

  const pageUrl = `/${lang}${path === "/" ? "" : path}`;
  const height = boxWidth > 0 ? `calc(100% / ${scale})` : "100%";

  return (
    <section
      aria-label={l("معاينة حية", "Live preview")}
      className="d-flex h-100 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm"
    >
      <div className="d-flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <span className="d-inline-flex items-center gap-1.5 text-sm fw-semibold">
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden="true" />
          ) : (
            <span className="h-2 w-2" style={{ display: "inline-block", borderRadius: "50%", background: "#2e9d5b" }} aria-hidden="true" />
          )}
          {l("معاينة حية", "Live preview")}
        </span>
        <code className="min-w-0 flex-1 truncate text-xs text-muted-foreground" dir="ltr" title={pageUrl}>
          {pageUrl}
        </code>
        <div className="d-inline-flex overflow-hidden rounded-md border border-border" role="group" aria-label={l("لغة المعاينة", "Preview language")}>
          {(["ar", "en"] as const).map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={lang === code}
              onClick={() => onLang(code)}
              className={`px-2 py-1 text-xs fw-medium ${lang === code ? "bg-primary text-primary-foreground" : "hover:bg-secondary"}`}
            >
              {code === "ar" ? "ع" : "EN"}
            </button>
          ))}
        </div>
        <div className="d-inline-flex overflow-hidden rounded-md border border-border" role="group" aria-label={l("حجم الشاشة", "Screen size")}>
          {(["desktop", "mobile"] as const).map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={device === d}
              title={d === "desktop" ? l("كمبيوتر", "Desktop") : l("جوال", "Mobile")}
              onClick={() => setDevice(d)}
              className={`px-2 py-1 ${device === d ? "bg-primary text-primary-foreground" : "hover:bg-secondary"}`}
            >
              {d === "desktop" ? <Laptop className="h-3.5 w-3.5" aria-hidden="true" /> : <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />}
              <span className="visually-hidden">{d === "desktop" ? l("كمبيوتر", "Desktop") : l("جوال", "Mobile")}</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={() => void render(true)} className="rounded-md p-1.5 hover:bg-secondary" title={l("تحديث", "Refresh")}>
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="visually-hidden">{l("تحديث", "Refresh")}</span>
        </button>
        <a href={pageUrl} target="_blank" rel="noopener noreferrer" className="rounded-md p-1.5 hover:bg-secondary" title={l("فتح الصفحة المنشورة", "Open the published page")}>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="visually-hidden">{l("فتح الصفحة المنشورة", "Open the published page")}</span>
        </a>
        <button type="button" onClick={onClose} className="rounded-md p-1.5 hover:bg-secondary" title={l("إغلاق المعاينة", "Close preview")}>
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="visually-hidden">{l("إغلاق المعاينة", "Close preview")}</span>
        </button>
      </div>

      {(notFound || error || (focus?.kind === "text" && focus.key.startsWith("meta."))) && (
        <p className="border-b border-border bg-secondary px-3 py-1.5 text-xs text-muted-foreground" role="status">
          {error
            ? l("تعذّر إرسال المسودة للمعاينة؛ تظهر النسخة المنشورة مع تعديلات النص فقط.", "Couldn't send the draft for preview; showing the published page with text edits only.")
            : focus?.kind === "text" && focus.key.startsWith("meta.")
              ? l("هذا النص يظهر في عنوان تبويب المتصفح ونتائج محركات البحث، لا داخل الصفحة.", "This text appears in the browser tab and search results, not on the page itself.")
              : l("هذا الحقل لا يظهر في هذه الصفحة حالياً (قد يظهر عند التفاعل أو في صفحة أخرى).", "This field isn't visible on this page right now (it may appear on interaction or on another page).")}
        </p>
      )}

      <div ref={boxRef} className="relative min-h-0 flex-1 overflow-hidden bg-secondary">
        {[0, 1].map((i) => (
          <iframe
            key={i}
            ref={(el) => {
              framesRef.current[i] = el;
            }}
            src={srcs[i] ?? undefined}
            title={l("معاينة الصفحة", "Page preview")}
            onLoad={() => onFrameLoad(i)}
            tabIndex={i === front ? 0 : -1}
            aria-hidden={i !== front}
            className="border-0 bg-background"
            style={{
              position: "absolute",
              top: 0,
              left: "50%",
              width: frameWidth,
              height,
              transform: `translateX(-50%) scale(${scale})`,
              transformOrigin: "top center",
              visibility: i === front ? "visible" : "hidden",
              boxShadow: device === "mobile" ? "0 0 0 1px var(--border, #ddd)" : undefined,
            }}
          />
        ))}
      </div>
    </section>
  );
}
