import type { SiteSettings } from "@phoenix/shared";

import { db, type Tx } from "../db";
import { siteSettings } from "../db/schema";

const DEFAULTS: SiteSettings = {
  borrowing_duration_days: { days: 14 },
  max_renewals: { count: 2 },
  max_active_loans: { count: 3 },
  reservation_pickup_days: { days: 3 },
  official_donation_url: { url: "" },
  instagram_url: { url: "https://www.instagram.com/phoenix_library1/" },
  contact_info: {
    email: "",
    working_hours_ar: "",
    working_hours_en: "",
    location_ar: "",
    location_en: "",
  },
};

export async function getAllSettings(executor: typeof db | Tx = db): Promise<SiteSettings> {
  const rows = await executor.select({ key: siteSettings.key, value: siteSettings.value }).from(siteSettings);
  // Only the known settings: other rows (such as site_content) have their own endpoints.
  const map = Object.fromEntries(rows.filter((r) => r.key in DEFAULTS).map((r) => [r.key, r.value])) as Partial<SiteSettings>;
  return {
    ...DEFAULTS,
    ...map,
  };
}
