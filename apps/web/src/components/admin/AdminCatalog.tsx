"use client";

import {
  BOOK_LANGUAGES,
  COPY_CONDITIONS,
  COPY_STATUSES,
  type AdminAuthorItem,
  type BookCopy,
  type Category,
  type Paginated,
} from "@phoenix/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { CsvExportButton } from "@/components/admin/CsvExportButton";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { AdminDeleteButton } from "@/components/admin/AdminDeleteButton";
import { AdminListState } from "@/components/admin/AdminListState";
import { SlugField } from "@/components/admin/SlugField";
import { enumLabel } from "@/components/admin/labels";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api-client";
import { useLocalized } from "@/lib/use-localized";

interface AdminBookRow {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  authorId: string | null;
  authorNameAr: string;
  authorNameEn: string;
  categoryId: string | null;
  language: "ar" | "en" | "bilingual";
  isbn: string;
  publicationYear: number | null;
  descriptionAr: string;
  descriptionEn: string;
  coverUrl: string | null;
  coverPublicId: string | null;
  isRare: boolean;
  isFeatured: boolean;
  isRescued: boolean;
  rescueStoryAr: string;
  rescueStoryEn: string;
  isDemo: boolean;
  archived: boolean;
  copies: BookCopy[];
}

interface AdminRescuedRow {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  authorAr: string;
  authorEn: string;
  originLocationAr: string;
  originLocationEn: string;
  rescuedDate: string | null;
  conditionAr: string;
  conditionEn: string;
  culturalSignificanceAr: string;
  culturalSignificanceEn: string;
  rescueStoryAr: string;
  rescueStoryEn: string;
  imageUrl: string | null;
  imagePublicId: string | null;
  approvedForPublication: boolean;
  isDemo: boolean;
}

export function AdminBooksPanel() {
  const { l } = useLocalized();
  const queryClient = useQueryClient();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Partial<AdminBookRow> | null>(null);
  const [copiesBook, setCopiesBook] = useState<AdminBookRow | null>(null);
  const [newCopyCode, setNewCopyCode] = useState("");
  const [newCopyShelf, setNewCopyShelf] = useState("");
  const [newCopyCondition, setNewCopyCondition] = useState<(typeof COPY_CONDITIONS)[number]>("good");
  const [newCopyStatus, setNewCopyStatus] = useState<(typeof COPY_STATUSES)[number]>("available");

  const { data: categories = [] } = useQuery({
    queryKey: ["admin_categories"],
    queryFn: () => api<Category[]>("/admin/categories"),
  });

  const booksQuery = useQuery({
    queryKey: ["admin_books", q],
    queryFn: () => api<Paginated<AdminBookRow>>(`/admin/books?limit=50${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ""}`),
  });
  const { data: booksRes } = booksQuery;

  const saveBook = useMutation({
    mutationFn: (payload: Partial<AdminBookRow>) =>
      payload.id
        ? api(`/admin/books/${payload.id}`, { method: "PATCH", body: payload })
        : api("/admin/books", { method: "POST", body: payload }),
    onSuccess: () => {
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ["admin_books"] });
      toast.success(l("تم حفظ الكتاب", "Book saved"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("تعذّر الحفظ", "Save failed")),
  });

  const deleteBook = useMutation({
    mutationFn: (id: string) => api(`/admin/books/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin_books"] });
      toast.success(l("تم حذف الكتاب", "Book deleted"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("تعذّر الحذف", "Delete failed")),
  });

  const addCopy = useMutation({
    mutationFn: (bookId: string) =>
      api<BookCopy>(`/admin/books/${bookId}/copies`, {
        method: "POST",
        body: {
          inventoryCode: newCopyCode.trim(),
          shelfCode: newCopyShelf.trim(),
          condition: newCopyCondition,
          status: newCopyStatus,
        },
      }),
    onSuccess: (created) => {
      setNewCopyCode("");
      setNewCopyShelf("");
      setCopiesBook((prev) => (prev ? { ...prev, copies: [...prev.copies, created] } : prev));
      void queryClient.invalidateQueries({ queryKey: ["admin_books"] });
      toast.success(l("تمت إضافة النسخة", "Copy added"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("تعذّر الإضافة", "Failed")),
  });

  const deleteCopy = useMutation({
    mutationFn: (copyId: string) => api(`/admin/copies/${copyId}`, { method: "DELETE" }),
    onSuccess: (_data, copyId) => {
      setCopiesBook((prev) => (prev ? { ...prev, copies: prev.copies.filter((c) => c.id !== copyId) } : prev));
      void queryClient.invalidateQueries({ queryKey: ["admin_books"] });
      toast.success(l("تم حذف النسخة", "Copy deleted"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("تعذّر الحذف", "Failed")),
  });

  const submitBook = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    saveBook.mutate({
      ...editing,
      publicationYear: editing.publicationYear ? Number(editing.publicationYear) : null,
      categoryId: editing.categoryId || null,
    });
  };

  return (
    <div className="space-y-4">
      <div className="d-flex flex-wrap items-center justify-content-between gap-3">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={l("بحث في الكتب...", "Search books...")}
          aria-label={l("بحث في الكتب...", "Search books...")}
          className="w-64"
        />
        <div className="d-flex gap-2">
          <CsvExportButton resource="books" />
          <Button
            size="sm"
            onClick={() =>
              setEditing({
                slug: "",
                titleAr: "",
                titleEn: "",
                authorNameAr: "",
                authorNameEn: "",
                language: "ar",
                isbn: "",
                descriptionAr: "",
                descriptionEn: "",
                coverUrl: null,
                coverPublicId: null,
                isRare: false,
                isFeatured: false,
                isRescued: false,
                archived: false,
                isDemo: false,
              })
            }
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{l("إضافة كتاب", "Add Book")}</span>
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-100 text-sm">
          <thead>
            <tr className="border-b border-border text-start text-xs text-muted-foreground">
              <th className="p-3 text-start">{l("الكتاب", "Book")}</th>
              <th className="p-3 text-start">{l("المؤلف", "Author")}</th>
              <th className="p-3 text-start">{l("النسخ", "Copies")}</th>
              <th className="p-3 text-end">{l("الإجراءات", "Actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            <AdminListState query={booksQuery} count={booksRes?.data.length ?? 0} empty={l("لا توجد كتب مطابقة.", "No matching books.")} colSpan={4} />
            {(booksRes?.data ?? []).map((b) => (
              <tr key={b.id}>
                <td className="p-3">
                  <p className="fw-medium">{l(b.titleAr, b.titleEn)}</p>
                  <p className="text-xs text-muted-foreground">
                    <span dir="ltr">/catalog/{b.slug}</span> {b.isRare ? `· ${l("نادر", "Rare")}` : ""} {b.archived ? `· ${enumLabel("archived", l)}` : ""}
                  </p>
                </td>
                <td className="p-3 text-xs">{l(b.authorNameAr, b.authorNameEn)}</td>
                <td className="p-3 text-xs">
                  <Button size="sm" variant="outline" onClick={() => setCopiesBook(b)}>
                    {l(`${b.copies.length} نسخة`, `${b.copies.length} copies`)}
                  </Button>
                </td>
                <td className="p-3 text-end">
                  <div className="d-inline-flex gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => setEditing(b)}>
                      {l("تعديل", "Edit")}
                    </Button>
                    <AdminDeleteButton onConfirm={() => deleteBook.mutate(b.id)} disabled={deleteBook.isPending} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Book Create/Edit Dialog */}
      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-editorial">{editing?.id ? l("تعديل كتاب", "Edit Book") : l("إضافة كتاب", "Add Book")}</DialogTitle>
          </DialogHeader>
          {editing && (
            <form onSubmit={submitBook} className="space-y-4">
              <div className="d-grid gap-3 sm:grid-cols-2">
                <SlugField
                  id="cat-f1"
                  value={editing.slug ?? ""}
                  onChange={(slug) => setEditing({ ...editing, slug })}
                  basePath="/catalog"
                  suggestFrom={editing.titleEn ?? ""}
                />
                <div>
                  <Label htmlFor="cat-f2">{l("التصنيف", "Category")}</Label>
                  <select id="cat-f2"
                    value={editing.categoryId ?? ""}
                    onChange={(e) => setEditing({ ...editing, categoryId: e.target.value || null })}
                    className="h-9 w-100 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="">—</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {l(c.nameAr, c.nameEn)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label htmlFor="cat-f3">{l("العنوان (عربي) *", "Title (Arabic) *")}</Label>
                  <Input dir="rtl" id="cat-f3" value={editing.titleAr ?? ""} onChange={(e) => setEditing({ ...editing, titleAr: e.target.value })} required />
                </div>
                <div>
                  <Label htmlFor="cat-f4">{l("العنوان (إنجليزي) *", "Title (English) *")}</Label>
                  <Input dir="ltr" id="cat-f4" value={editing.titleEn ?? ""} onChange={(e) => setEditing({ ...editing, titleEn: e.target.value })} required />
                </div>
                <div>
                  <Label htmlFor="cat-f5">{l("المؤلف (عربي) *", "Author (Arabic) *")}</Label>
                  <Input dir="rtl" id="cat-f5" value={editing.authorNameAr ?? ""} onChange={(e) => setEditing({ ...editing, authorNameAr: e.target.value })} required />
                </div>
                <div>
                  <Label htmlFor="cat-f6">{l("المؤلف (إنجليزي) *", "Author (English) *")}</Label>
                  <Input dir="ltr" id="cat-f6" value={editing.authorNameEn ?? ""} onChange={(e) => setEditing({ ...editing, authorNameEn: e.target.value })} required />
                </div>
                <div>
                  <Label htmlFor="cat-f7">{l("اللغة", "Language")}</Label>
                  <select id="cat-f7"
                    value={editing.language ?? "ar"}
                    onChange={(e) => setEditing({ ...editing, language: e.target.value as "ar" | "en" | "bilingual" })}
                    className="h-9 w-100 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {BOOK_LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {enumLabel(lang, l)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label>ISBN / {l("سنة النشر", "Year")}</Label>
                  <div className="d-flex gap-2">
                    <Input placeholder="ISBN" aria-label="ISBN" value={editing.isbn ?? ""} onChange={(e) => setEditing({ ...editing, isbn: e.target.value })} />
                    <Input
                      type="number"
                      placeholder={l("السنة", "Year")}
                      aria-label={l("سنة النشر", "Publication year")}
                      value={editing.publicationYear ?? ""}
                      onChange={(e) => setEditing({ ...editing, publicationYear: e.target.value ? Number(e.target.value) : null })}
                    />
                  </div>
                </div>
              </div>

              <div className="d-grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="cat-f8">{l("الوصف (عربي)", "Description (Arabic)")}</Label>
                  <Textarea dir="rtl" id="cat-f8" value={editing.descriptionAr ?? ""} onChange={(e) => setEditing({ ...editing, descriptionAr: e.target.value })} rows={3} />
                </div>
                <div>
                  <Label htmlFor="cat-f9">{l("الوصف (إنجليزي)", "Description (English)")}</Label>
                  <Textarea dir="ltr" id="cat-f9" value={editing.descriptionEn ?? ""} onChange={(e) => setEditing({ ...editing, descriptionEn: e.target.value })} rows={3} />
                </div>
              </div>

              <ImageUploadField
                label={l("صورة الغلاف", "Cover Image")}
                folder="books"
                url={editing.coverUrl ?? null}
                publicId={editing.coverPublicId ?? null}
                onChange={({ url, publicId }) => setEditing({ ...editing, coverUrl: url, coverPublicId: publicId })}
              />

              <div className="d-flex flex-wrap gap-4 text-sm">
                <label className="d-inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={Boolean(editing.isFeatured)} onChange={(e) => setEditing({ ...editing, isFeatured: e.target.checked })} />
                  <span>{l("مميز", "Featured")}</span>
                </label>
                <label className="d-inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={Boolean(editing.isRare)} onChange={(e) => setEditing({ ...editing, isRare: e.target.checked })} />
                  <span>{l("نادر (مطالعة داخلية)", "Rare (Reference Only)")}</span>
                </label>
                <label className="d-inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={Boolean(editing.isRescued)} onChange={(e) => setEditing({ ...editing, isRescued: e.target.checked })} />
                  <span>{l("مُنقذ", "Rescued")}</span>
                </label>
                <label className="d-inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={Boolean(editing.archived)} onChange={(e) => setEditing({ ...editing, archived: e.target.checked })} />
                  <span>{l("مؤرشف", "Archived")}</span>
                </label>
              </div>

              <div className="d-flex justify-content-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  {l("إلغاء", "Cancel")}
                </Button>
                <Button type="submit" disabled={saveBook.isPending}>
                  {l("حفظ", "Save")}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Physical Copies Dialog */}
      <Dialog open={Boolean(copiesBook)} onOpenChange={(o) => !o && setCopiesBook(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-editorial">
              {copiesBook ? l(copiesBook.titleAr, copiesBook.titleEn) : ""} — {l("النسخ", "Copies")}
            </DialogTitle>
          </DialogHeader>
          {copiesBook && (
            <div className="space-y-4">
              <div className="divide-y divide-border rounded-lg border border-border">
                {copiesBook.copies.map((c) => (
                  <div key={c.id} className="d-flex items-center justify-content-between p-3 text-sm">
                    <span>
                      <strong>{c.inventoryCode}</strong> · {c.shelfCode || "—"} · {enumLabel(c.condition, l)} ·{" "}
                      <span className="text-primary">{enumLabel(c.status, l)}</span>
                    </span>
                    <AdminDeleteButton onConfirm={() => deleteCopy.mutate(c.id)} disabled={deleteCopy.isPending} />
                  </div>
                ))}
                {copiesBook.copies.length === 0 && (
                  <p className="p-4 text-center text-xs text-muted-foreground">{l("لا توجد نسخ.", "No copies yet.")}</p>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addCopy.mutate(copiesBook.id);
                }}
                className="d-grid gap-2 sm:grid-cols-4"
              >
                <Input placeholder={l("رمز الجرد *", "Code *")} aria-label={l("رمز الجرد", "Code")} value={newCopyCode} onChange={(e) => setNewCopyCode(e.target.value)} required />
                <Input placeholder={l("الرف", "Shelf")} aria-label={l("الرف", "Shelf")} value={newCopyShelf} onChange={(e) => setNewCopyShelf(e.target.value)} />
                <select
                  aria-label={l("الحالة الفيزيائية", "Condition")}
                  value={newCopyCondition}
                  onChange={(e) => setNewCopyCondition(e.target.value as (typeof COPY_CONDITIONS)[number])}
                  className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                >
                  {COPY_CONDITIONS.map((cond) => (
                    <option key={cond} value={cond}>
                      {enumLabel(cond, l)}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={l("حالة التوفر", "Availability")}
                  value={newCopyStatus}
                  onChange={(e) => setNewCopyStatus(e.target.value as (typeof COPY_STATUSES)[number])}
                  className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                >
                  {COPY_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {enumLabel(st, l)}
                    </option>
                  ))}
                </select>
                <Button type="submit" size="sm" className="sm:col-span-4" disabled={addCopy.isPending}>
                  {l("إضافة نسخة", "Add Copy")}
                </Button>
              </form>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AdminCategoriesAndAuthorsPanel() {
  const { l } = useLocalized();
  const queryClient = useQueryClient();
  const [catForm, setCatForm] = useState({ slug: "", nameAr: "", nameEn: "" });
  const [authorForm, setAuthorForm] = useState({ nameAr: "", nameEn: "" });

  const categoriesQuery = useQuery({
    queryKey: ["admin_categories"],
    queryFn: () => api<Category[]>("/admin/categories"),
  });
  const { data: categories = [] } = categoriesQuery;
  const authorsQuery = useQuery({
    queryKey: ["admin_authors"],
    queryFn: () => api<AdminAuthorItem[]>("/admin/authors"),
  });
  const { data: authors = [] } = authorsQuery;

  const createCat = useMutation({
    mutationFn: () => api("/admin/categories", { method: "POST", body: catForm }),
    onSuccess: () => {
      setCatForm({ slug: "", nameAr: "", nameEn: "" });
      void queryClient.invalidateQueries({ queryKey: ["admin_categories"] });
      toast.success(l("تمت إضافة التصنيف", "Category created"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("خطأ", "Error")),
  });

  const deleteCat = useMutation({
    mutationFn: (id: string) => api(`/admin/categories/${id}`, { method: "DELETE" }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["admin_categories"] }),
  });

  const createAuthor = useMutation({
    mutationFn: () => api("/admin/authors", { method: "POST", body: authorForm }),
    onSuccess: () => {
      setAuthorForm({ nameAr: "", nameEn: "" });
      void queryClient.invalidateQueries({ queryKey: ["admin_authors"] });
      toast.success(l("تمت إضافة المؤلف", "Author created"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("خطأ", "Error")),
  });

  const deleteAuthor = useMutation({
    mutationFn: (id: string) => api(`/admin/authors/${id}`, { method: "DELETE" }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["admin_authors"] }),
  });

  return (
    <div className="d-grid gap-6 lg:grid-cols-2">
      <section className="rounded-xl border border-border bg-card p-5 space-y-4">
        <h2 className="font-editorial text-xl fw-bold">{l("التصنيفات", "Categories")}</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createCat.mutate();
          }}
          className="d-grid gap-2 sm:grid-cols-3"
        >
          <Input dir="ltr" placeholder={l("الاسم في الرابط (إنجليزي)", "Link name (English)")} aria-label={l("الاسم في الرابط (إنجليزي)", "Link name (English)")} title={l("أحرف إنجليزية صغيرة وأرقام وشرطات فقط", "Lowercase English letters, numbers and hyphens only")} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={catForm.slug} onChange={(e) => setCatForm({ ...catForm, slug: e.target.value })} required />
          <Input dir="rtl" placeholder={l("الاسم بالعربية", "Arabic")} aria-label={l("الاسم بالعربية", "Arabic")} value={catForm.nameAr} onChange={(e) => setCatForm({ ...catForm, nameAr: e.target.value })} required />
          <Input dir="ltr" placeholder={l("الاسم بالإنجليزية", "English")} aria-label={l("الاسم بالإنجليزية", "English")} value={catForm.nameEn} onChange={(e) => setCatForm({ ...catForm, nameEn: e.target.value })} required />
          <Button type="submit" size="sm" className="sm:col-span-3" disabled={createCat.isPending}>
            {l("إضافة تصنيف", "Add Category")}
          </Button>
        </form>
        <div className="divide-y divide-border">
          <AdminListState query={categoriesQuery} count={categories.length} empty={l("لا توجد تصنيفات بعد.", "No categories yet.")} />
          {categories.map((c) => (
            <div key={c.id} className="d-flex items-center justify-content-between py-2.5 text-sm">
              <span>
                {l(c.nameAr, c.nameEn)} <span className="text-xs text-muted-foreground">({c.slug})</span>
              </span>
              <AdminDeleteButton onConfirm={() => deleteCat.mutate(c.id)} disabled={deleteCat.isPending} />
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-5 space-y-4">
        <h2 className="font-editorial text-xl fw-bold">{l("المؤلفون", "Authors")}</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createAuthor.mutate();
          }}
          className="d-grid gap-2 sm:grid-cols-2"
        >
          <Input dir="rtl" placeholder={l("الاسم بالعربية", "Arabic")} aria-label={l("الاسم بالعربية", "Arabic")} value={authorForm.nameAr} onChange={(e) => setAuthorForm({ ...authorForm, nameAr: e.target.value })} required />
          <Input dir="ltr" placeholder={l("الاسم بالإنجليزية", "English")} aria-label={l("الاسم بالإنجليزية", "English")} value={authorForm.nameEn} onChange={(e) => setAuthorForm({ ...authorForm, nameEn: e.target.value })} required />
          <Button type="submit" size="sm" className="sm:col-span-2" disabled={createAuthor.isPending}>
            {l("إضافة مؤلف", "Add Author")}
          </Button>
        </form>
        <div className="divide-y divide-border">
          <AdminListState query={authorsQuery} count={authors.length} empty={l("لا يوجد مؤلفون بعد.", "No authors yet.")} />
          {authors.map((a) => (
            <div key={a.id} className="d-flex items-center justify-content-between py-2.5 text-sm">
              <span>{l(a.nameAr, a.nameEn)}</span>
              <AdminDeleteButton onConfirm={() => deleteAuthor.mutate(a.id)} disabled={deleteAuthor.isPending} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function AdminRescuedPanel() {
  const { l } = useLocalized();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Partial<AdminRescuedRow> | null>(null);

  const rescuedQuery = useQuery({
    queryKey: ["admin_rescued"],
    queryFn: () => api<Paginated<AdminRescuedRow>>("/admin/rescued-books?limit=50"),
  });
  const { data } = rescuedQuery;

  const save = useMutation({
    mutationFn: (payload: Partial<AdminRescuedRow>) =>
      payload.id
        ? api(`/admin/rescued-books/${payload.id}`, { method: "PATCH", body: payload })
        : api("/admin/rescued-books", { method: "POST", body: payload }),
    onSuccess: () => {
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ["admin_rescued"] });
      toast.success(l("تم الحفظ", "Saved"));
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : l("خطأ", "Error")),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/admin/rescued-books/${id}`, { method: "DELETE" }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["admin_rescued"] }),
  });

  return (
    <div className="space-y-4">
      <div className="d-flex justify-content-between">
        <CsvExportButton resource="rescued-books" />
        <Button
          size="sm"
          onClick={() =>
            setEditing({
              slug: "",
              titleAr: "",
              titleEn: "",
              authorAr: "",
              authorEn: "",
              originLocationAr: "",
              originLocationEn: "",
              rescueStoryAr: "",
              rescueStoryEn: "",
              imageUrl: null,
              imagePublicId: null,
              approvedForPublication: true,
              isDemo: false,
            })
          }
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{l("إضافة كتاب مُنقذ", "Add Rescued Book")}</span>
        </Button>
      </div>

      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        <AdminListState query={rescuedQuery} count={data?.data.length ?? 0} empty={l("لا توجد كتب مُنقذة بعد.", "No rescued books yet.")} />
        {(data?.data ?? []).map((item) => (
          <div key={item.id} className="d-flex items-center justify-content-between gap-3 p-4 text-sm">
            <div>
              <p className="fw-medium">{l(item.titleAr, item.titleEn)}</p>
              <p className="text-xs text-muted-foreground">{l(item.originLocationAr, item.originLocationEn)}</p>
            </div>
            <div className="d-flex gap-1.5">
              <Button size="sm" variant="outline" onClick={() => setEditing(item)}>
                {l("تعديل", "Edit")}
              </Button>
              <AdminDeleteButton onConfirm={() => remove.mutate(item.id)} disabled={remove.isPending} />
            </div>
          </div>
        ))}
      </div>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-editorial">{l("توثيق كتاب مُنقذ", "Rescued Book Record")}</DialogTitle>
          </DialogHeader>
          {editing && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate(editing);
              }}
              className="space-y-3"
            >
              <div className="d-grid gap-3 sm:grid-cols-2">
                <SlugField
                  id="cat-f10"
                  value={editing.slug ?? ""}
                  onChange={(slug) => setEditing({ ...editing, slug })}
                  suggestFrom={editing.titleEn ?? ""}
                />
                <div>
                  <Label htmlFor="cat-f11">{l("تاريخ الإنقاذ", "Rescued Date")}</Label>
                  <Input id="cat-f11" type="date" value={editing.rescuedDate ?? ""} onChange={(e) => setEditing({ ...editing, rescuedDate: e.target.value || null })} />
                </div>
                <div>
                  <Label htmlFor="cat-f12">{l("العنوان (عربي) *", "Title (Ar) *")}</Label>
                  <Input dir="rtl" id="cat-f12" value={editing.titleAr ?? ""} onChange={(e) => setEditing({ ...editing, titleAr: e.target.value })} required />
                </div>
                <div>
                  <Label htmlFor="cat-f13">{l("العنوان (إنجليزي) *", "Title (En) *")}</Label>
                  <Input dir="ltr" id="cat-f13" value={editing.titleEn ?? ""} onChange={(e) => setEditing({ ...editing, titleEn: e.target.value })} required />
                </div>
                <div>
                  <Label htmlFor="cat-f14">{l("المؤلف (عربي) *", "Author (Ar) *")}</Label>
                  <Input dir="rtl" id="cat-f14" value={editing.authorAr ?? ""} onChange={(e) => setEditing({ ...editing, authorAr: e.target.value })} required />
                </div>
                <div>
                  <Label htmlFor="cat-f15">{l("المؤلف (إنجليزي) *", "Author (En) *")}</Label>
                  <Input dir="ltr" id="cat-f15" value={editing.authorEn ?? ""} onChange={(e) => setEditing({ ...editing, authorEn: e.target.value })} required />
                </div>
                <div>
                  <Label htmlFor="cat-f16">{l("موقع الإنقاذ (عربي)", "Origin (Ar)")}</Label>
                  <Input dir="rtl" id="cat-f16" value={editing.originLocationAr ?? ""} onChange={(e) => setEditing({ ...editing, originLocationAr: e.target.value })} />
                </div>
                <div>
                  <Label htmlFor="cat-f17">{l("موقع الإنقاذ (إنجليزي)", "Origin (En)")}</Label>
                  <Input dir="ltr" id="cat-f17" value={editing.originLocationEn ?? ""} onChange={(e) => setEditing({ ...editing, originLocationEn: e.target.value })} />
                </div>
              </div>
              <div className="d-grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="cat-f18">{l("قصة الإنقاذ (عربي)", "Story (Ar)")}</Label>
                  <Textarea dir="rtl" id="cat-f18" value={editing.rescueStoryAr ?? ""} onChange={(e) => setEditing({ ...editing, rescueStoryAr: e.target.value })} rows={3} />
                </div>
                <div>
                  <Label htmlFor="cat-f19">{l("قصة الإنقاذ (إنجليزي)", "Story (En)")}</Label>
                  <Textarea dir="ltr" id="cat-f19" value={editing.rescueStoryEn ?? ""} onChange={(e) => setEditing({ ...editing, rescueStoryEn: e.target.value })} rows={3} />
                </div>
              </div>
              <ImageUploadField
                label={l("صورة التوثيق", "Archival Photo")}
                folder="rescued"
                url={editing.imageUrl ?? null}
                publicId={editing.imagePublicId ?? null}
                onChange={({ url, publicId }) => setEditing({ ...editing, imageUrl: url, imagePublicId: publicId })}
              />
              <label className="d-inline-flex items-center gap-1.5 text-sm">
                <input
                  type="checkbox"
                  checked={Boolean(editing.approvedForPublication)}
                  onChange={(e) => setEditing({ ...editing, approvedForPublication: e.target.checked })}
                />
                <span>{l("معتمد للنشر العام", "Approved for publication")}</span>
              </label>
              <div className="d-flex justify-content-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  {l("إلغاء", "Cancel")}
                </Button>
                <Button type="submit" disabled={save.isPending}>
                  {l("حفظ", "Save")}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
