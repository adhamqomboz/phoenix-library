// Response shapes of the public catalog and content endpoints (phase 2.4).
// Dates are ISO strings.

import type {
  ArticleKind,
  BookLanguage,
  CopyCondition,
  CopyStatus,
  EventStatus,
  SiteSettings,
  PUBLIC_SITE_SETTING_KEYS,
} from "./constants";

export interface Category {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  sortOrder: number;
  bookCount: number;
}

export interface BookListItem {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  authorNameAr: string;
  authorNameEn: string;
  category: { slug: string; nameAr: string; nameEn: string } | null;
  language: BookLanguage;
  publicationYear: number | null;
  coverUrl: string | null;
  isRare: boolean;
  isFeatured: boolean;
  isRescued: boolean;
  isDemo: boolean;
  availableCopies: number;
  totalCopies: number;
}

export interface BookCopy {
  id: string;
  inventoryCode: string;
  condition: CopyCondition;
  shelfCode: string;
  status: CopyStatus;
}

export interface BookDetail extends BookListItem {
  isbn: string;
  descriptionAr: string;
  descriptionEn: string;
  rescueStoryAr: string;
  rescueStoryEn: string;
  copies: BookCopy[];
}

export interface RescuedBook {
  id: string;
  slug: string;
  bookSlug: string | null;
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
  isDemo: boolean;
}

export interface EventItem {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  category: string;
  descriptionAr: string;
  descriptionEn: string;
  eventDate: string;
  endDate: string | null;
  locationAr: string;
  locationEn: string;
  targetAudienceAr: string;
  targetAudienceEn: string;
  capacity: number;
  registeredCount: number;
  spotsLeft: number;
  imageUrl: string | null;
  status: EventStatus;
  isDemo: boolean;
}

export interface ArticleListItem {
  id: string;
  slug: string;
  kind: ArticleKind;
  titleAr: string;
  titleEn: string;
  excerptAr: string;
  excerptEn: string;
  authorNameAr: string;
  authorNameEn: string;
  imageUrl: string | null;
  audioUrl: string | null;
  durationMinutes: number | null;
  publishedAt: string;
  isDemo: boolean;
}

export interface Article extends ArticleListItem {
  contentAr: string;
  contentEn: string;
}

export interface PublicPartner {
  id: string;
  organizationName: string;
  websiteUrl: string;
  partnershipType: string;
  descriptionAr: string;
  descriptionEn: string;
  isDemo: boolean;
}

export interface PublicStats {
  booksCount: number;
  copiesCount: number;
  rescuedCount: number;
  eventsCount: number;
  readersCount: number;
}

export type PublicSettings = Partial<Pick<SiteSettings, (typeof PUBLIC_SITE_SETTING_KEYS)[number]>>;
