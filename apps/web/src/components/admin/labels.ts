type L = (ar: string, en: string) => string;

/**
 * Display names for the enum values the admin dashboard shows (roles, statuses, kinds,
 * conditions). Values that mean the same thing across tables share one entry.
 */
const LABELS: Record<string, [ar: string, en: string]> = {
  // roles
  admin: ["مدير", "Admin"],
  librarian: ["أمين مكتبة", "Librarian"],
  reader: ["قارئ", "Reader"],
  // book language
  ar: ["العربية", "Arabic"],
  en: ["الإنجليزية", "English"],
  bilingual: ["ثنائي اللغة", "Bilingual"],
  // copy condition
  excellent: ["ممتازة", "Excellent"],
  good: ["جيدة", "Good"],
  fair: ["مقبولة", "Fair"],
  fragile: ["هشّة", "Fragile"],
  restored: ["مرمّمة", "Restored"],
  // copy status
  available: ["متاحة", "Available"],
  reserved: ["محجوزة", "Reserved"],
  loaned: ["مُعارة", "On loan"],
  reference_only: ["مطالعة داخلية", "Reference only"],
  maintenance: ["قيد الصيانة", "Maintenance"],
  lost: ["مفقودة", "Lost"],
  // reservations, loans, requests
  pending: ["قيد الانتظار", "Pending"],
  approved: ["موافق عليه", "Approved"],
  checked_out: ["تم التسليم", "Checked out"],
  returned: ["مُرجع", "Returned"],
  overdue: ["متأخر", "Overdue"],
  cancelled: ["ملغى", "Cancelled"],
  active: ["نشط", "Active"],
  received: ["مُستلم", "Received"],
  declined: ["مرفوض", "Declined"],
  confirmed: ["مؤكد", "Confirmed"],
  // events
  upcoming: ["قادمة", "Upcoming"],
  completed: ["منتهية", "Completed"],
  // journal
  article: ["مقال", "Article"],
  news: ["خبر", "News"],
  review: ["مراجعة", "Review"],
  story: ["قصة", "Story"],
  podcast: ["بودكاست", "Podcast"],
  // donations
  books: ["كتب", "Books"],
  financial_inquiry: ["استفسار مالي", "Financial inquiry"],
  equipment: ["معدات", "Equipment"],
  // partners
  inquiry: ["استفسار", "Inquiry"],
  archived: ["مؤرشف", "Archived"],
  cultural: ["ثقافية", "Cultural"],
  // contact messages
  unread: ["غير مقروءة", "Unread"],
  read: ["مقروءة", "Read"],
  replied: ["تم الرد", "Replied"],
};

/** Localized label for an enum value; unknown values (e.g. free-text types) are shown as-is. */
export const enumLabel = (value: string, l: L) => {
  const label = LABELS[value];
  return label ? l(label[0], label[1]) : value;
};

export const roleLabel = enumLabel;
