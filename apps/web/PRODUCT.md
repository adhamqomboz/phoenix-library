# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, weighted equally:

- **Local readers in Gaza**: adults, students and children who borrow books for free, reserve copies, join reading circles, cinema nights and workshops. Mostly on phones, often on weak or intermittent connections, reading Arabic first.
- **International supporters**: donors, journalists, partners and volunteers abroad who need to grasp the library's story fast and act on it (donate via the official Chuffed appeal, donate books, volunteer, partner). Often read English.

Staff (librarians, admins) use the reader/admin dashboards; those are operational tools, not the attention surfaces.

## Product Purpose

Phoenix Library (مكتبة العنقاء) is a free Palestinian community cultural library in Gaza. It lends books at no cost, runs cultural programming, and preserves literature rescued from Gaza's bombed libraries. The site serves the lending catalog and reader accounts, documents the rescued-books archive, publishes events, journal and podcast, and keeps the doors open through support.

Success: local readers find and borrow books and come to events; international visitors understand the story within seconds and support it.

## Positioning

A library founded by rescuing books from rubble: Omar Hamad and Ibrahim Al-Masri pulled hundreds of volumes from the Red Crescent, Edward Said (Beit Lahia) and Islamic University libraries, carried them through thirteen displacements in tents, and opened a free sanctuary. Every rescued book carries a documented survival story. No other library can truthfully claim this.

## Operating Context

- Bilingual Arabic/English via next-intl; Arabic is the default and RTL.
- Next.js App Router front end, Express API, PostgreSQL; images via local `/public/images` and Cloudinary.
- Lending rules: 14-day loans, up to 2 renewals, max 3 active loans (site settings).
- Catalog currently includes clearly marked demo entries until full inventory upload.

## Capabilities and Constraints

- Public: home, catalog + book detail, rescued archive, events + registration, journal, podcast, about, support, contact, auth.
- Private: reader dashboard, admin dashboard.
- Must stay light on bandwidth: weak connections in Gaza are the norm.
- Light and dark modes must both keep working.
- Styling stack: Bootstrap 5.3 + legacy custom CSS + Tailwind-style utilities + Radix components.

## Brand Commitments

- Name: Phoenix Library / مكتبة العنقاء. Official emblem: a phoenix rising from books (`public/images/phoenix-official-logo.jpg`).
- Tagline in use: "From the Rubble, Knowledge Rises" / "From Ashes to Knowledge".
- User decision (2026-12-09): keep the incumbent identity (warm espresso/gold/olive palette, editorial serif display type, full-bleed real photography) and push it bolder; do not replace it.
- Arabic-first, right-to-left.

## Evidence on Hand

- 21 authentic photographs in `public/images/` (rescue hall, rubble books, candlelight cataloging, tents, displacement cart, founders with flag, children's hall, cinema night, reading spaces), described in `src/lib/phoenix-media.ts`.
- Live stats from the API (books, copies, rescued, events).
- Official Chuffed donation URL and Instagram URL in site settings.
- Media coverage section exists; no testimonials, donor counts, or press quotes are on hand. Do not fabricate them.

## Product Principles

1. The story is the proof: the rescued books and real photographs carry the argument; nothing invented.
2. Free and open first: every reader service is free, and the path to borrowing must stay effortless.
3. Arabic first, English equal: layouts are conceived RTL and mirror cleanly.
4. Light enough for Gaza: attention comes from composition and type, not heavy media or scripts.
5. Dignity over pity: the tone is resilient and cultural, never a disaster spectacle.

## Accessibility & Inclusion

- Real photos only: no stock or AI-generated imagery.
- Full RTL/LTR parity; readable Arabic type sizes.
- Respect reduced motion; keep contrast in both themes.
