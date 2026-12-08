"use client";

import type { BookDetail, FavoriteItem } from "@phoenix/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookMarked, Heart, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import { api, ApiError } from "@/lib/api-client";
import { useAuth } from "@/lib/auth";
import { useLocalized } from "@/lib/use-localized";

export function BookDetailClient({ book }: { book: BookDetail }) {
  const { l } = useLocalized();
  const { me } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState("");
  const [copies, setCopies] = useState(book.copies);

  const { data: favorites = [] } = useQuery({
    queryKey: ["my_favorites"],
    enabled: Boolean(me),
    queryFn: () => api<FavoriteItem[]>("/me/favorites"),
  });

  const isFavorite = favorites.some((f) => f.bookId === book.id);

  const favoriteMutation = useMutation({
    mutationFn: async () => {
      if (isFavorite) {
        await api(`/me/favorites/${book.id}`, { method: "DELETE" });
      } else {
        await api("/me/favorites", { method: "POST", body: { bookId: book.id } });
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["my_favorites"] });
      toast.success(isFavorite ? l("أُزيل من المفضلة", "Removed from favorites") : l("أُضيف إلى المفضلة", "Added to favorites"));
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : l("حدث خطأ", "Request failed")),
  });

  const reserveMutation = useMutation({
    mutationFn: (copyId: string) => api("/reservations", { method: "POST", body: { copyId, notes: notes.trim() } }),
    onSuccess: (_data, copyId) => {
      setNotes("");
      setCopies((prev) => prev.map((c) => (c.id === copyId ? { ...c, status: "reserved" } : c)));
      void queryClient.invalidateQueries({ queryKey: ["my_reservations"] });
      toast.success(
        l(
          "تم إرسال طلب حجز النسخة بنجاح! يمكنك متابعته في لوحة القارئ.",
          "Copy reserved! Track its status in your Reader Dashboard.",
        ),
      );
      router.refresh();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : l("تعذّر إتمام الحجز", "Reservation failed")),
  });

  const statusBadgeClass = (s: string) => {
    if (s === "available") return "phx-badge phx-badge-success";
    if (s === "loaned") return "phx-badge phx-badge-primary";
    if (s === "reference_only" || s === "lost") return "phx-badge phx-badge-danger";
    return "phx-badge phx-badge-neutral";
  };

  const statusLabel = (s: string) => {
    const map: Record<string, [string, string]> = {
      available: ["متاح للإعارة", "Available"],
      reserved: ["محجوز", "Reserved"],
      loaned: ["معار حالياً", "Checked Out"],
      reference_only: ["مطالعة داخلية فقط", "Reference Only"],
      maintenance: ["في الترميم", "In Conservation"],
      lost: ["مفقود", "Lost"],
    };
    const pair = map[s] ?? [s, s];
    return l(pair[0], pair[1]);
  };

  const conditionLabel = (c: string) => {
    const map: Record<string, [string, string]> = {
      excellent: ["ممتازة", "Excellent"],
      good: ["جيدة", "Good"],
      fair: ["متوسطة", "Fair"],
      fragile: ["هشّة / نادرة", "Fragile"],
      restored: ["مرمّمة", "Restored"],
    };
    const pair = map[c] ?? [c, c];
    return l(pair[0], pair[1]);
  };

  const requireLogin = () => {
    router.push(`/auth/login?next=/catalog/${book.slug}`);
  };

  return (
    <div className="mt-6">
      <div className="d-flex justify-content-end">
        <Button
          variant={isFavorite ? "default" : "outline"}
          size="sm"
          onClick={() => (me ? favoriteMutation.mutate() : requireLogin())}
          disabled={favoriteMutation.isPending}
        >
          <Heart className="h-4 w-4" aria-hidden="true" />
          <span>{isFavorite ? l("في المفضلة", "Saved") : l("أضف للمفضلة", "Favorite")}</span>
        </Button>
      </div>

      {book.isRare && (
        <div className="mt-6 d-flex align-items-start gap-3 rounded-lg border border-status-rare/40 bg-secondary p-4 text-sm">
          <ShieldAlert className="mt-0.5 h-5 w-5 flex-shrink-0 text-status-rare" aria-hidden="true" />
          <p>
            {l(
              "هذا الكتاب من المقتنيات النادرة والمحمية، وهو متاح للمطالعة داخل المكتبة فقط ومستثنى من الإعارة الخارجية وفق سياسة المكتبة.",
              "This volume belongs to the rare heritage collection and is restricted to in-library reference only.",
            )}
          </p>
        </div>
      )}

      <div className="mt-8">
        <h2 className="font-editorial text-xl fw-bold">{l("النسخ المادية وحجز الإعارة", "Physical Copies & Reservation")}</h2>
        {!book.isRare && (
          <div className="mt-3 max-w-md">
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={l(
                "ملاحظة اختيارية لإدارة المكتبة عند الحجز (مثل موعد الاستلام المقترح)...",
                "Optional note for librarians (e.g. preferred pickup time)...",
              )}
              rows={2}
            />
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-100 text-sm">
            <thead>
              <tr className="border-b border-border text-start text-xs text-muted-foreground">
                <th className="py-2.5 text-start fw-medium">{l("رمز النسخة", "Inventory Code")}</th>
                <th className="py-2.5 text-start fw-medium">{l("الرف", "Shelf")}</th>
                <th className="py-2.5 text-start fw-medium">{l("الحالة الفيزيائية", "Condition")}</th>
                <th className="py-2.5 text-start fw-medium">{l("حالة التوفر", "Status")}</th>
                <th className="py-2.5 text-end fw-medium">{l("إجراء", "Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {copies.map((copy) => {
                const canReserve = !book.isRare && copy.status === "available";
                return (
                  <tr key={copy.id}>
                    <td className="py-3 fw-medium tabular-nums">{copy.inventoryCode}</td>
                    <td className="py-3 text-muted-foreground">{copy.shelfCode || "—"}</td>
                    <td className="py-3">{conditionLabel(copy.condition)}</td>
                    <td className="py-3">
                      <span className={statusBadgeClass(copy.status)}>{statusLabel(copy.status)}</span>
                    </td>
                    <td className="py-3 text-end">
                      {canReserve ? (
                        <Button
                          size="sm"
                          onClick={() => (me ? reserveMutation.mutate(copy.id) : requireLogin())}
                          disabled={reserveMutation.isPending}
                        >
                          <BookMarked className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {me ? l("احجز هذه النسخة", "Reserve Copy") : l("سجّل الدخول للحجز", "Sign in to reserve")}
                          </span>
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {book.isRare ? l("للمطالعة الداخلية", "Reference Only") : "—"}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {copies.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-muted-foreground">
                    {l("لا توجد نسخ مسجلة لهذا الكتاب بعد.", "No physical copies registered yet.")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
