import type { BookListItem, EventItem } from "@phoenix/shared";

// Display rules. The API enforces the real ones; these only decide what to show.

export const canReserveBook = (book: Pick<BookListItem, "isRare" | "availableCopies">) =>
  !book.isRare && book.availableCopies > 0;

export const isEventRegistrationOpen = (event: Pick<EventItem, "status" | "spotsLeft" | "eventDate">) =>
  event.status === "upcoming" && event.spotsLeft > 0 && new Date(event.eventDate).getTime() > Date.now();
