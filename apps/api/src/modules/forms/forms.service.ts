import type {
  ContactMessageInput,
  DonationRequestInput,
  PartnerInquiryInput,
  VolunteerRequestInput,
} from "@phoenix/shared";

import { db } from "../../db";
import { contactMessages, donationRequests, partners, volunteerRequests } from "../../db/schema";

export async function submitDonation(input: DonationRequestInput) {
  const [row] = await db
    .insert(donationRequests)
    .values({
      donorName: input.donorName,
      email: input.email,
      phone: input.phone ?? "",
      donationType: input.donationType ?? "books",
      bookTitles: input.bookTitles ?? "",
      quantity: Number(input.quantity ?? 1),
      notes: input.notes ?? "",
      status: "pending",
    })
    .returning({ id: donationRequests.id, status: donationRequests.status, createdAt: donationRequests.createdAt });

  return { ...row!, createdAt: row!.createdAt.toISOString() };
}

export async function submitVolunteer(input: VolunteerRequestInput) {
  const [row] = await db
    .insert(volunteerRequests)
    .values({
      fullName: input.fullName,
      email: input.email,
      phone: input.phone ?? "",
      skills: input.skills ?? "",
      availability: input.availability ?? "",
      motivation: input.motivation ?? "",
      status: "pending",
    })
    .returning({ id: volunteerRequests.id, status: volunteerRequests.status, createdAt: volunteerRequests.createdAt });

  return { ...row!, createdAt: row!.createdAt.toISOString() };
}

export async function submitPartnerInquiry(input: PartnerInquiryInput) {
  const description = input.description ?? "";
  const [row] = await db
    .insert(partners)
    .values({
      organizationName: input.organizationName,
      contactName: input.contactName ?? "",
      email: input.email,
      websiteUrl: input.websiteUrl ?? "",
      partnershipType: input.partnershipType ?? "cultural",
      descriptionAr: description,
      descriptionEn: description,
      isPublic: false,
      status: "inquiry",
    })
    .returning({ id: partners.id, status: partners.status, createdAt: partners.createdAt });

  return { ...row!, createdAt: row!.createdAt.toISOString() };
}

export async function submitContactMessage(input: ContactMessageInput) {
  const [row] = await db
    .insert(contactMessages)
    .values({
      fullName: input.fullName,
      email: input.email,
      subject: input.subject,
      message: input.message,
      status: "unread",
    })
    .returning({ id: contactMessages.id, status: contactMessages.status, createdAt: contactMessages.createdAt });

  return { ...row!, createdAt: row!.createdAt.toISOString() };
}
