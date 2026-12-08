import type { EventRegistrationStatus, LoanStatus, ReservationStatus } from "./constants";

export interface ReservationItem {
  id: string;
  bookId: string;
  copyId: string;
  status: ReservationStatus;
  notes: string;
  requestedAt: string;
  expiresAt: string | null;
  approvedAt: string | null;
  book: {
    slug: string;
    titleAr: string;
    titleEn: string;
  };
  copy: {
    inventoryCode: string;
    shelfCode: string;
  };
}

export interface LoanItem {
  id: string;
  reservationId: string | null;
  bookId: string;
  copyId: string;
  checkedOutAt: string;
  dueDate: string;
  returnedAt: string | null;
  renewalCount: number;
  status: LoanStatus;
  notes: string;
  book: {
    slug: string;
    titleAr: string;
    titleEn: string;
  };
  copy: {
    inventoryCode: string;
  };
}

export interface FavoriteItem {
  bookId: string;
  createdAt: string;
  book: {
    slug: string;
    titleAr: string;
    titleEn: string;
    authorNameAr: string;
    authorNameEn: string;
    coverUrl: string | null;
  };
}

export interface NotificationItem {
  id: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  isRead: boolean;
  createdAt: string;
}

export interface EventRegistrationItem {
  id: string;
  eventId: string;
  fullName: string;
  email: string;
  phone: string;
  notes: string;
  attended: boolean;
  status: EventRegistrationStatus;
  createdAt: string;
  event: {
    slug: string;
    titleAr: string;
    titleEn: string;
    eventDate: string;
    locationAr: string;
    locationEn: string;
    status: string;
  };
}
