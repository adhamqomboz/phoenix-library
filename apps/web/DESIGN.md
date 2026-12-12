---
name: Phoenix Library
description: A free community library in Gaza, rebuilt from books rescued out of bombed libraries.
colors:
  burgundy: "#63252d"
  burgundy-deep: "#4f1d24"
  charcoal: "#25211f"
  night: "#1b1716"
  parchment: "#f3ede2"
  gold: "#e8d4b8"
  emerald: "#176b46"
  rose-ink: "#e7b8be"
  emerald-bright: "#3fb47f"
  reserved-amber: "#9a5b13"
  reserved-amber-bright: "#eab364"
  rare-red: "#d12c3b"
  rare-red-bright: "#f26673"
  paper-sunk: "#eae1d2"
  linen-border: "#ddd0be"
  ink-muted: "#5c514b"
  ember-card: "#2e2726"
  ember-border: "#4a3639"
  ash-muted: "#cfc2b4"
typography:
  display:
    fontFamily: "Amiri, Fraunces, Georgia, serif"
    fontSize: "clamp(3rem, 8.2vw, 6rem)"
    fontWeight: 700
    lineHeight: 1.22
    letterSpacing: "0em"
  headline:
    fontFamily: "Amiri, Fraunces, Georgia, serif"
    fontSize: "clamp(2.25rem, 5vw, 4.25rem)"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0em"
  title:
    fontFamily: "Amiri, Fraunces, Georgia, serif"
    fontSize: "clamp(1.5rem, 2.4vw, 2rem)"
    fontWeight: 700
    lineHeight: 1.25
  lead:
    fontFamily: "IBM Plex Sans Arabic, DM Sans, system-ui, sans-serif"
    fontSize: "clamp(1.0625rem, 1.5vw, 1.3125rem)"
    fontWeight: 400
    lineHeight: 1.75
  body:
    fontFamily: "IBM Plex Sans Arabic, DM Sans, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.8
  label:
    fontFamily: "IBM Plex Sans Arabic, DM Sans, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.5
  numeral:
    fontFamily: "Amiri, Fraunces, Georgia, serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1
    fontFeature: "tnum"
rounded:
  none: "0"
  md: "8px"
  pill: "9999px"
spacing:
  gutter: "clamp(1rem, 4vw, 2.5rem)"
  section: "clamp(4.5rem, 9vw, 8rem)"
  head-gap: "clamp(2rem, 4vw, 3.25rem)"
  grid-gap: "clamp(1.5rem, 2.5vw, 2.5rem)"
  photo-inset: "0.625rem"
components:
  button-primary:
    backgroundColor: "{colors.burgundy}"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
    height: "2.5rem"
    padding: "0 1.75rem"
    typography: "{typography.body}"
  button-ivory:
    backgroundColor: "{colors.parchment}"
    textColor: "{colors.charcoal}"
    rounded: "{rounded.md}"
    height: "2.5rem"
    padding: "0 1.75rem"
  button-ivory-hover:
    backgroundColor: "#ffffff"
  button-on-dark:
    backgroundColor: "transparent"
    textColor: "{colors.parchment}"
    rounded: "{rounded.md}"
    height: "2.5rem"
    padding: "0 1.75rem"
  status-badge:
    backgroundColor: "{colors.paper-sunk}"
    textColor: "{colors.charcoal}"
    rounded: "{rounded.pill}"
    padding: "0.15rem 0.625rem"
    typography: "{typography.label}"
  photo-frame:
    backgroundColor: "{colors.night}"
    rounded: "{rounded.none}"
  book-spine:
    backgroundColor: "{colors.burgundy}"
    textColor: "{colors.parchment}"
    rounded: "{rounded.none}"
    width: "clamp(4.75rem, 6.5vw, 6.5rem)"
    height: "19rem"
    padding: "2.25rem 0.5rem 1.6rem"
---

# Design System: Phoenix Library

## Overview

**Creative North Star: "The Rescued Shelf"**

The site tells a rescue in the order it happened: rubble, displacement, candlelight, shelves. It does that with drenched fields of colour and type at poster scale, not with a grid of soft cards. Each section takes one field (night, charcoal, burgundy or parchment) and one step of the type scale, and the page reads as a run of rooms rather than a stack of tiles. The palette is the library's own, pushed to full strength: burgundy bookcloth, charcoal and night grounds, parchment type, one gold hairline.

The density is editorial. Display type is large and sparse, body copy has room around it, and real photographs carry the argument. Every effect is plain CSS (gradients, hairlines, transforms), because most readers are on weak connections in Gaza. The site is Arabic-first and right-to-left, and every composition is conceived RTL and mirrored for English through logical properties. Dark is the default theme. Light must hold the same hierarchy.

The tone is dignity over spectacle. Rubble and tents appear as the history of the books, never as a plea built on disaster imagery.

**Key Characteristics:**
- Full-bleed drenched fields (burgundy, night, charcoal) alternate section by section. Colour divides the page, not boxes.
- Amiri 700 display at poster scale (up to 6rem) for Arabic and Fraunces for English. IBM Plex Sans Arabic and DM Sans set the text.
- Square photographs with one gold hairline frame inset 0.625rem.
- Book volumes standing side by side on a shelf are the category device: bookcloth colours with head and tail bands, titles set horizontally so they read naturally.
- One authored motion: the headline rises line by line. Everything else is a small state transition, and all motion stops under reduced motion.
- Effects are CSS-only, with no new scripts or decorative images.

## Colors

The library's bookcloth palette at full saturation: one burgundy that owns the fields, two near-black grounds, parchment for type, gold reserved for hairlines and emphasis, and emerald for availability.

### Primary
- **Bookcloth Burgundy** (burgundy): the brand field. It drenches the rescued-exhibition band, the inner-page mastheads, the footer band and the hero scrim's warm side, and it fills the primary button. In dark mode, burgundy text would fail contrast, so the accent ink switches to Rose Ink (rose-ink) through the `--copper` token: links on hover, the agenda day numerals in light mode, the "13" peak in light mode.
- **Burgundy Deep** (burgundy-deep): the middle stop of the hero scrim and the lower end of burgundy gradients. It is never a flat fill.

### Secondary
- **Hairline Gold** (gold): frames and emphasis, never a fill. Uses: the 1px photo hairline (55% mix), ledger and footer rules (25–30% alpha), the second line of the hero headline, the footer close's second phrase, spine head and tail bands, and the dark-mode "13" peak and agenda numerals.

### Tertiary
- **Ledger Emerald** (emerald): availability only. It marks available copies and open seats, and it is one of the four spine colours. On night fields and in dark mode it brightens to emerald-bright.

### Neutral
- **Night** (night): the deepest ground. It sits behind the hero, the night fields, photo placeholders and the bottom of the hero scrim, and it is the dark theme's `--espresso`.
- **Charcoal** (charcoal): the dark theme's page background and the light theme's ink. It is also the spine shelf's base rail and the fourth spine colour.
- **Parchment** (parchment): the light theme's page background, all type on dark fields, and the ivory button.
- **Paper Sunk** (paper-sunk), **Linen Border** (linen-border), **Ink Muted** (ink-muted): the light theme's secondary surface, rules and muted text.
- **Ember Card** (ember-card), **Ember Border** (ember-border), **Ash Muted** (ash-muted): the dark theme's raised surface, rules and muted text.
- **Status inks**: reserved-amber and rare-red in light, reserved-amber-bright and rare-red-bright on dark. They are used for book status text and badges and nowhere else.

### Named Rules
**The Field Rule.** A section owns one field colour edge to edge. Sections are separated by changes of field, not by bordered or shadowed containers.

**The Gold Is Thread Rule.** Gold appears as 1px hairlines, bands and type emphasis. It never fills a surface or a button.

**The Two-Theme Rule.** Theme-dependent colour goes through the semantic tokens (`--foreground`, `--muted-foreground`, `--copper`, `--border`, `--status-*`), never through a literal hex. Dark is the default theme, and light must keep the same hierarchy and contrast.

## Typography

**Display Font:** Amiri 700 for Arabic and Fraunces 600/700 for English, through `--font-active-display` (fallback Georgia, serif)
**Body Font:** IBM Plex Sans Arabic 400/500/600 for Arabic and DM Sans for English, through `--font-active-body` (fallback system-ui)

**Character:** a calligraphic naskh at poster scale over a quiet humanist sans. The display face sets the voice of each section. The text face stays out of its way. Both are self-hosted through next/font with only the weights the pages render. No italics.

### Hierarchy
- **Display** (700, clamp 3–6rem, 1.22 Arabic / 1.08 English, -0.02em English only): the hero headline and every inner-page masthead title. The hero version sets in two lines, with the second line in gold.
- **Headline** (700, clamp 2.25–4.25rem, 1.3 Arabic / 1.1 English): section titles.
- **Title** (700, clamp 1.5–2rem, 1.25): subsection and card-level titles. The book title is 1.375rem at line-height 1.35, and the agenda title is clamp 1.25–1.75rem.
- **Lead** (400, clamp 1.0625–1.3125rem, 1.75, max 40rem): the line under a display or headline.
- **Body** (400, 1rem, 1.8, max 34rem): running text. Uses `text-wrap: pretty`.
- **Label** (600, 0.75–0.8125rem): book category, status, agenda month and ledger notes. Labels set in sentence case at normal tracking.
- **Numeral** (display face 700, tabular): ledger counts (1.75rem), agenda day (3.25rem), and the "13" displacements peak (clamp 3.5–6rem).

### Named Rules
**The Arabic Leading Rule.** Arabic display and headline sizes take the taller line-height (1.22 / 1.3) and zero letter-spacing. Negative tracking is for Latin only.

**The One Step Rule.** Each section uses one display-scale step for its heading. Two poster-scale headings never share a field.

## Layout

The page is a sequence of full-bleed bands. Content inside them sits in a wrapper capped at 96rem with a fluid gutter (`spacing.gutter`). Bands pad vertically by `spacing.section`. A section head puts the heading block (max 46rem) and its quiet text link on a shared baseline, with `spacing.head-gap` below it.

Compositions are asymmetric and set from the inline start:
- **Hero:** a full-bleed photograph fills at least the viewport minus the header, under a two-direction scrim (night from below, night to burgundy across the inline axis). Under 768px the scrim collapses to a vertical gradient. The headline (max 16ch), lead and actions anchor to the lower part of the frame, and a ledger of live counts runs along the bottom edge.
- **Journey:** four columns from 900px. Each station sits higher than the last (padding-top 9/6/3/0rem), climbing from rubble to shelves. Below 900px each station becomes a 7.5rem photo beside its text.
- **Exhibit / appeal / masthead:** two-column splits (5fr 6fr, 7fr 4fr, 7fr 5fr) from 1024px, with offset photo pairs.
- **Book rows:** a horizontal scroll-snap rail on small screens (72% then 40% column width) that becomes a 4-column grid from 1024px.
- **Agenda:** full-width rows with a date column (5.5rem, 6.5rem from 768px) and no cards.

Breakpoints in use: 640, 768, 900 and 1024px. Logical properties (`inset-inline`, `padding-inline-end`, `margin-inline`) keep RTL and LTR mirrored. Any physical direction (scrim gradient direction, arrow nudge) needs an explicit `[dir]` override.

## Elevation & Depth

The system is flat. Depth comes from field contrast, photographic scrims and overlap, not from lifted surfaces. Shadows appear in only three places, and each represents something physical.

### Shadow Vocabulary
- **Spine cloth** (`box-shadow: inset -6px 0 10px rgba(0,0,0,0.18), inset 2px 0 0 rgba(255,255,255,0.06)`): the rounded back of a book spine at rest.
- **Spine pulled** (`box-shadow: inset -6px 0 10px rgba(0,0,0,0.18), 0 18px 28px -14px rgba(27,23,22,0.55)`): a spine on hover or focus, lifted 0.875rem off the shelf.
- **Overlap print** (`box-shadow: 0 24px 48px -18px rgba(0,0,0,0.6)` plus a 0.5rem burgundy outline): the smaller photograph laid over the larger one in the exhibit.

### Named Rules
**The Flat Field Rule.** Content does not float. Separate it with a field change, a 1px rule or a 2px foreground top rule (the agenda), never with a card shadow.

## Shapes

Edges are square. Photographs, fields, spines, mastheads and agenda rows have no radius. The photograph's signature is a 1px gold hairline inset 0.625rem (0.375rem on the small journey thumbnails), drawn as a pseudo-element so it never shifts layout. Captions sit on a night gradient at the bottom edge of the photo. Rules carry structure: 1px at alpha on dark fields, `--border` on the page, a 2px copper or gold underline under the book category, and a 0.75rem charcoal shelf rail under the volumes.

Radius belongs only to controls: buttons at 8px (`rounded.md`) and status badges as pills (`rounded.pill`).

### Named Rules
**The Square Photograph Rule.** Every photograph has square corners and carries the single gold hairline. Do not round a photo, and do not stack a second frame on it.

## Components

### Buttons
Short, firm and few: at most two per action group.
- **Shape:** gently rounded (8px), 2.5rem tall at the large size, 1.75rem inline padding, 1rem text. The ivory and on-dark buttons use semibold.
- **Primary (burgundy):** the main action on page fields ("Explore books"). Hover drops to 90% opacity.
- **Ivory:** the main action on burgundy and night fields ("Keep the doors open"). Parchment fill, charcoal text, white on hover.
- **On-dark:** the secondary action on dark fields. Transparent, with a gold 50% border and parchment text. Hover adds a gold 15% wash and gold text.
- **Focus:** a 2px outline in `--ring` with a 2px offset. Ring is burgundy in light and rose-ink in dark.

### Text link
The quiet secondary action, paired with section heads. It is semibold 0.9375rem with a 1px currentColor underline as a border and a trailing arrow. On hover the colour moves to `--copper` (gold on dark fields) and the arrow gap widens from 0.5 to 0.8rem.

### Status badges
Pills at 0.75rem semibold with a tinted background (14% of the status ink in light, 18–22% in dark). Used for the demo-entry marker on book covers and for status labels.

### Book cover (catalog card)
A link, not a boxed card. A square-edged 3:4 photo frame with the gold hairline sits above the display-face title, then the author in muted text, then the category label underlined by a 2px copper or gold rule (never above the title), and a tabular status line in the status ink. On hover the cover scales to 1.04 over 0.7s and the title takes the accent ink.

### Book spine shelf (signature)
The category device. Volumes stand side by side on a 0.75rem charcoal shelf rail, full width under the section heading, scrolling sideways with snap on narrow screens. Each volume grows from a 9.5rem base; the title sits near the head in the display face, set horizontally, with the title count at the foot. Colours cycle burgundy, parchment, emerald, charcoal, and each colour has its own height and width so the run looks like real books. Bookcloth bands sit near head and tail. On hover or focus a volume is pulled up 0.875rem. In light mode the parchment volume darkens to #e6dccb with a hairline outline so it separates from the page.

### Live ledger
A row of display-face tabular numerals with small labels along the hero's bottom edge, above a gold hairline. It replaces stat cards.

### Agenda row
The events list as a ledger. It has a large display-face day numeral, a month label, a display title, and meta with inline SVG icons. Open-seat counts are in emerald, and an arrow appears from 768px. On hover the row gets a 9% primary wash and widens its inline padding.

### Page masthead
The opening of every inner page. It comes in three tones (burgundy, night, plain) with a display title, a lead and an optional offset pair of photographs (4:5 and 3:4). The title settles in on load.

### Footer close
A closing line in the display face at clamp 2.25–5rem on the burgundy band, with the second phrase in gold, above a gold hairline.

## Do's and Don'ts

### Do:
- **Do** give each section its own full-bleed field (burgundy, night, charcoal or page) and one heading scale step.
- **Do** frame every photograph square, with the 1px gold hairline inset 0.625rem.
- **Do** set display type in `--font-active-display` at 700 so Arabic gets Amiri and English gets Fraunces. Use 1.22–1.3 line-height and zero tracking for Arabic.
- **Do** write layout with logical properties, and add `[dir]` overrides for anything physical (gradients, arrow nudges).
- **Do** route theme-dependent colour through the semantic tokens so dark (the default) and light both hold.
- **Do** style new work with the `phx-*` classes in phoenix-bold.css, or new rules there. Tailwind is not installed. Utility class names exist only if precompiled in legacy-design.css, so a new utility class name renders nothing.
- **Do** gate every keyframe animation behind `prefers-reduced-motion: no-preference`, and use `--phx-ease-out` (cubic-bezier(0.16, 1, 0.3, 1)) for transitions.
- **Do** use real photographs of the library only. Image files under public/images are placeholders until the library's own photographs arrive.
- **Do** keep effects CSS-only. Add no decorative images, scripts or web fonts beyond the four self-hosted families.

### Don't:
- **Don't** lay out sections as grids of equal rounded cards on a warm background. That is the category default this system refuses.
- **Don't** round or shadow photographs, or put them in bordered cards.
- **Don't** fill a surface or a button with gold. It is hairline and emphasis only.
- **Don't** use burgundy as text on dark grounds. Use `--copper`, which resolves to rose-ink in dark.
- **Don't** put uppercase, letter-spaced label lines (eyebrows or kickers) above headings. The heading carries the section.
- **Don't** add a second authored motion to the page. The headline rise is the one signature motion, and everything else is a state transition.
- **Don't** invent testimonials, donor counts or press quotes to fill a band.
