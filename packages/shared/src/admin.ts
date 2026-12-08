import type {
  AppRole,
  ContactMessageStatus,
  DonationStatus,
  DonationType,
  EventRegistrationStatus,
  LoanStatus,
  PartnerStatus,
  ReservationStatus,
  SiteSettings,
  VolunteerStatus,
} from "./constants";

export interface AdminStats {
  pendingReservations: number;
  activeLoans: number;
  overdueLoans: number;
  loansThisMonth: number;
  pendingDonations: number;
  pendingVolunteers: number;
  unreadMessages: number;
  partnerInquiries: number;
}

export interface AdminReservationItem {
  id: string;
  bookId: string;
  copyId: string;
  userId: string;
  status: ReservationStatus;
  notes: string;
  requestedAt: string;
  expiresAt: string | null;
  approvedAt: string | null;
  book: { slug: string; titleAr: string; titleEn: string };
  copy: { inventoryCode: string; shelfCode: string };
  reader: { email: string; fullName: string };
}

export interface AdminLoanItem {
  id: string;
  reservationId: string | null;
  bookId: string;
  copyId: string;
  userId: string;
  checkedOutAt: string;
  dueDate: string;
  returnedAt: string | null;
  renewalCount: number;
  status: LoanStatus;
  notes: string;
  book: { slug: string; titleAr: string; titleEn: string };
  copy: { inventoryCode: string };
  reader: { email: string; fullName: string };
}

export interface AdminDonationItem {
  id: string;
  donorName: string;
  email: string;
  phone: string;
  donationType: DonationType;
  bookTitles: string;
  quantity: number;
  notes: string;
  status: DonationStatus;
  staffNotes: string;
  createdAt: string;
}

export interface AdminVolunteerItem {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  skills: string;
  availability: string;
  motivation: string;
  status: VolunteerStatus;
  staffNotes: string;
  createdAt: string;
}

export interface AdminContactMessageItem {
  id: string;
  fullName: string;
  email: string;
  subject: string;
  message: string;
  status: ContactMessageStatus;
  staffNotes: string;
  createdAt: string;
}

export interface AdminPartnerItem {
  id: string;
  organizationName: string;
  contactName: string;
  email: string;
  websiteUrl: string;
  partnershipType: string;
  descriptionAr: string;
  descriptionEn: string;
  isPublic: boolean;
  status: PartnerStatus;
  staffNotes: string;
  isDemo: boolean;
  createdAt: string;
}

export interface AdminUserItem {
  id: string;
  email: string;
  emailVerified: boolean;
  isActive: boolean;
  fullName: string;
  phone: string;
  roles: AppRole[];
  createdAt: string;
}

export interface AdminAuthorItem {
  id: string;
  nameAr: string;
  nameEn: string;
  bioAr: string;
  bioEn: string;
  createdAt: string;
}

export interface AdminAuditLogItem {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string;
  details: unknown;
  ip: string;
  createdAt: string;
}

export interface AdminEventRegistrationItem {
  id: string;
  eventId: string;
  userId: string | null;
  fullName: string;
  email: string;
  phone: string;
  notes: string;
  attended: boolean;
  status: EventRegistrationStatus;
  createdAt: string;
}

export interface UploadResult {
  url: string;
  publicId: string;
}

export type AdminSiteSettings = SiteSettings;
