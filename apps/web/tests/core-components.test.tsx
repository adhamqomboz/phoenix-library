import type { BookListItem } from "@phoenix/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BookCard } from "@/components/books/BookCard";
import { ContactForm } from "@/components/forms/ContactForm";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { AuthProvider } from "@/lib/auth";
import arMessages from "@/messages/ar.json";
import enMessages from "@/messages/en.json";

const replaceMock = vi.fn();

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode; [k: string]: unknown }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  usePathname: () => "/catalog",
  useRouter: () => ({ replace: replaceMock, push: vi.fn(), refresh: vi.fn() }),
}));

function renderWithProviders(ui: ReactNode, locale: "ar" | "en" = "ar") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const messages = locale === "ar" ? arMessages : enMessages;
  return render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      <QueryClientProvider client={qc}>
        <AuthProvider initialMe={null}>{ui}</AuthProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  replaceMock.mockReset();
  document.documentElement.classList.add("dark");
});

describe("core web components", () => {
  it("toggles dark/light theme and switches language in SiteHeader", () => {
    renderWithProviders(<SiteHeader initialTheme="dark" />, "ar");

    const themeBtn = screen.getByRole("button", { name: arMessages.header.toLight });
    fireEvent.click(themeBtn);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.cookie).toContain("phx_theme=light");

    const langBtn = screen.getByRole("button", { name: arMessages.header.switchLanguage });
    fireEvent.click(langBtn);
    expect(replaceMock).toHaveBeenCalledWith("/catalog", { locale: "en" });
  });

  it("renders BookCard in Arabic and English", () => {
    const book: BookListItem = {
      id: "1",
      slug: "men-in-the-sun",
      titleAr: "رجال في الشمس",
      titleEn: "Men in the Sun",
      authorNameAr: "غسان كنفاني",
      authorNameEn: "Ghassan Kanafani",
      category: { slug: "literature", nameAr: "الأدب", nameEn: "Literature" },
      language: "ar",
      publicationYear: 1963,
      coverUrl: null,
      isRare: false,
      isFeatured: true,
      isRescued: false,
      isDemo: true,
      availableCopies: 2,
      totalCopies: 3,
    };

    const { unmount } = renderWithProviders(<BookCard book={book} index={0} />, "ar");
    expect(screen.getByText("رجال في الشمس")).toBeInTheDocument();
    expect(screen.getByText("متاح (2 نسخة)")).toBeInTheDocument();
    unmount();

    renderWithProviders(<BookCard book={book} index={0} />, "en");
    expect(screen.getByText("Men in the Sun")).toBeInTheDocument();
    expect(screen.getByText("Available (2)")).toBeInTheDocument();
  });

  it("submits ContactForm with empty honeypot and resets fields", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "m1", status: "unread" }), {
        status: 201,
        headers: { "content-type": "application/json" },
      }),
    );

    renderWithProviders(<ContactForm />, "en");

    fireEvent.change(screen.getByLabelText("Full Name *"), { target: { value: "Omar" } });
    fireEvent.change(screen.getByLabelText("Email *"), { target: { value: "omar@example.org" } });
    fireEvent.change(screen.getByLabelText("Subject *"), { target: { value: "Question" } });
    fireEvent.change(screen.getByLabelText("Message *"), { target: { value: "Hello library" } });

    fireEvent.click(screen.getByRole("button", { name: "Send Message" }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/contact",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            fullName: "Omar",
            email: "omar@example.org",
            subject: "Question",
            message: "Hello library",
            fax: "",
          }),
        }),
      );
    });

    await waitFor(() => {
      expect(screen.getByLabelText("Full Name *")).toHaveValue("");
    });

    fetchSpy.mockRestore();
  });
});
