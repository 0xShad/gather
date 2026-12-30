# Shadrack Design System (`Shadrack_Design.md`)

A reusable, palette-agnostic UI & interaction design specification for building calm, tactile, editorial web applications. Drop this file into any new repository so both you and AI coding agents build with the exact same typography, spacing, radii, iconography, card architecture, status anatomy, motion physics, tactile press feedback, and UI sound system — while plugging in a fresh color palette per project.

> **Color Policy:** Every color hex in this document is intentionally left blank (`[TBD]`). Fill in the **Color Token Architecture** in Section 3 whenever you start a new project. All sizing, spacing, typography, radii, shadows, motion, press physics, and sound specs are production-ready out of the box.

---

## 1. Design Philosophy & Core Principles

1. **Calm Editorial Hierarchy:** Generous whitespace, tight display tracking (`-0.03em` to `-0.04em`), medium body weight (`500`), and subtle nested surface contrast instead of heavy borders or noisy drop shadows.
2. **Nested Surface Layering (No Heavy Borders):** Primary canvas → subtle container cards (`rounded-[20px]`–`rounded-[22px]`) → inner elevated callout cards (`rounded-[18px]`–`rounded-[20px]`). Reserve hairlines (`1px`) for modals, popovers, inputs, and dividers.
3. **Physical, Critically Damped Motion:** Every transition uses `motion` with `type: "spring", bounce: 0` (smooth deceleration, zero cartoonish wobble) and shared-element `layoutId` pills for navigation and segmented tabs.
4. **Zero-Scale Tactile Press + Subtle Audio:** Interactive controls respond with a crisp `1.5px` vertical press and pointer-origin specular wave (never rubbery button shrinking), paired with subtle Web Audio cues via `cuelume`.
5. **Dedicated Pages Over Giant Modals:** Prefer dedicated views with segmented `layoutId` tab bars (e.g., `/settings`) for complex editing; keep modals compact (`max-w-md`) for quick-create and destructive confirmations.
6. **Accessibility by Default:** Strict `.dark` class toggling (never conflicting with OS preference unexpectedly), `MotionConfig reducedMotion="user"`, `prefers-reduced-motion` press fallbacks, `prefers-reduced-transparency` glass fallbacks, and `Escape`-key dismissal on all overlays.

---

## 2. Opinionated Tech Stack

| Layer | Package / Tool | Role |
|---|---|---|
| Framework | **Next.js** (App Router) | Routing, `next/font/google` optimization |
| Styling | **Tailwind CSS v4** | Utility classes + `@theme inline` + `@custom-variant dark` |
| Fonts | **`Inter`** + **`Geist_Mono`** | Primary editorial sans + tabular mono for counts/IDs/metrics |
| Icons | **`iconoir-react`** | Exclusive UI icon library (uniform stroke weights) |
| Motion | **`motion`** (`motion/react`) | `bounce: 0` springs, `layoutId` pills, `AnimatePresence`, scroll progress |
| UI Audio | **`cuelume`** | Subtle synthesized Web Audio interaction cues |
| Headless Primitives | **`@base-ui/react`** | Accessible sliders, menus, and interactive controls |
| Class Merging | **`clsx`** + **`tailwind-merge`** | `cn()` utility |

---

## 3. Color Token Architecture (Blank — Fill Per Project)

All components reference **hue-agnostic semantic CSS variables** so swapping palettes never requires touching component code.

### Surface & Contrast Layering Rules
- **Layer 0 (`--surface-canvas`):** Page background. Cleanest, quietest surface.
- **Layer 1 (`--surface-subtle`):** Primary card containers, sidebar active pills, search pills, metric bars, Kanban columns. Must have subtle contrast against `--surface-canvas` (typically 3–6% luminance shift in light mode; +6–8% in dark mode).
- **Layer 2 (`--surface-elevated`):** Inner callout cards nested inside Layer 1 containers, modals, dropdowns, drawers, Kanban cards, active segmented tab pills. Typically brighter than Layer 1 in light mode and lighter than Layer 1 in dark mode.
- **Layer 3 (`--surface-muted`):** Hover state for Layer 1 containers, inactive heatmap cells, secondary button hover.
- **Primary CTA (`--accent-primary`):** High-contrast ink or brand fill paired with `--ink-inverse` text. Avoid flooding every section header or icon with bright accent color — keep accents focused on primary actions and active states.

### Starter `globals.css` Token Skeleton

```css
@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *));

:root {
  color-scheme: light;

  /* Surfaces (fill per project) */
  --surface-canvas: /* [TBD] Page background */;
  --surface-elevated: /* [TBD] Inner callouts, modals, popovers, active tab pills */;
  --surface-subtle: /* [TBD] Primary cards, nav active pills, input fills */;
  --surface-muted: /* [TBD] Hover fill for subtle containers, empty heatmap cells */;
  --surface-glass: /* [TBD] Semi-transparent canvas e.g. rgba(..., 0.76) */;
  --surface-scrim: rgba(10, 10, 10, 0.36);

  /* Ink / Text (fill per project) */
  --ink-primary: /* [TBD] Headings, primary labels (>= 12:1 on canvas) */;
  --ink-secondary: /* [TBD] Secondary copy, descriptions (>= 7:1) */;
  --ink-muted: /* [TBD] Metadata, timestamps, inactive nav (>= 4.5:1) */;
  --ink-tertiary: /* [TBD] Placeholders, subtle hints */;
  --ink-inverse: /* [TBD] Text on primary CTA / dark toast */;

  /* Borders (neutral alpha recommended) */
  --border-hairline: rgba(0, 0, 0, 0.08);
  --border-strong: /* [TBD] Stronger structural divider / dashed dropzone */;

  /* Brand / Primary Accent (fill per project) */
  --accent-primary: /* [TBD] Primary CTA & focus ring */;
  --accent-primary-hover: /* [TBD] Primary CTA hover */;
  --accent-soft: /* [TBD] Soft accent tint (avatars, focus halo, selection) */;
  --accent-ink: /* [TBD] Text/icon color on --accent-soft */;
  --accent-border: /* [TBD] Subtle accent border */;

  /* Spotlight Hero Card (optional high-emphasis banner) */
  --spotlight-bg: /* [TBD] Rich brand hero card background */;
  --spotlight-ink: /* [TBD] Primary text on spotlight */;
  --spotlight-ink-muted: /* [TBD] Subtext/eyebrow on spotlight */;
  --spotlight-pill-bg: /* [TBD] Filter pill fill on spotlight */;
  --spotlight-pill-hover: /* [TBD] Filter pill hover on spotlight */;

  /* Semantic Statuses (5-state system — fill per project) */
  --status-neutral: /* [TBD] */;
  --status-neutral-soft: /* [TBD] */;
  --status-neutral-border: /* [TBD] */;

  --status-info: /* [TBD] */;
  --status-info-soft: /* [TBD] */;
  --status-info-border: /* [TBD] */;

  --status-positive: /* [TBD] */;
  --status-positive-soft: /* [TBD] */;
  --status-positive-border: /* [TBD] */;

  --status-warning: /* [TBD] */;
  --status-warning-soft: /* [TBD] */;
  --status-warning-border: /* [TBD] */;

  --status-danger: /* [TBD] */;
  --status-danger-soft: /* [TBD] */;
  --status-danger-border: /* [TBD] */;

  /* Categorical 6-Slot Tag / Icon Scale (fill per project) */
  --category-1: /* [TBD] */; --category-1-soft: /* [TBD] */;
  --category-2: /* [TBD] */; --category-2-soft: /* [TBD] */;
  --category-3: /* [TBD] */; --category-3-soft: /* [TBD] */;
  --category-4: /* [TBD] */; --category-4-soft: /* [TBD] */;
  --category-5: /* [TBD] */; --category-5-soft: /* [TBD] */;
  --category-6: /* [TBD] */; --category-6-soft: /* [TBD] */;

  /* 4-Step Activity Heatmap Scale (0 = empty, 3 = peak) */
  --heatmap-0: var(--surface-muted);
  --heatmap-1: /* [TBD] Low activity cell */;
  --heatmap-1-ink: /* [TBD] */;
  --heatmap-2: /* [TBD] Medium activity cell */;
  --heatmap-2-ink: /* [TBD] */;
  --heatmap-3: /* [TBD] High activity cell */;
  --heatmap-3-ink: /* [TBD] */;

  /* Neutral Elevation Shadows (ready to use as-is) */
  --shadow-card:
    0 1px 2px rgba(0, 0, 0, 0.04),
    0 10px 28px -10px rgba(0, 0, 0, 0.07);
  --shadow-island:
    0 1px 2px rgba(0, 0, 0, 0.05),
    0 8px 24px -6px rgba(0, 0, 0, 0.08);
  --shadow-island-scrolled:
    0 2px 6px rgba(0, 0, 0, 0.08),
    0 14px 36px -8px rgba(0, 0, 0, 0.14);
  --shadow-modal:
    0 2px 8px rgba(0, 0, 0, 0.08),
    0 24px 48px -12px rgba(0, 0, 0, 0.18);
}

.dark {
  color-scheme: dark;

  /* Mirror every token above for dark mode */
  --surface-canvas: /* [TBD] */;
  --surface-elevated: /* [TBD] */;
  --surface-subtle: /* [TBD] */;
  --surface-muted: /* [TBD] */;
  --surface-glass: /* [TBD] e.g. rgba(..., 0.78) */;
  --surface-scrim: rgba(0, 0, 0, 0.64);

  --ink-primary: /* [TBD] */;
  --ink-secondary: /* [TBD] */;
  --ink-muted: /* [TBD] */;
  --ink-tertiary: /* [TBD] */;
  --ink-inverse: /* [TBD] */;

  --border-hairline: rgba(255, 255, 255, 0.09);
  --border-strong: /* [TBD] */;

  --accent-primary: /* [TBD] */;
  --accent-primary-hover: /* [TBD] */;
  --accent-soft: /* [TBD] */;
  --accent-ink: /* [TBD] */;
  --accent-border: /* [TBD] */;

  /* Dark Elevation Shadows (ready to use as-is) */
  --shadow-card:
    0 1px 2px rgba(0, 0, 0, 0.35),
    0 12px 28px -10px rgba(0, 0, 0, 0.5);
  --shadow-island:
    0 1px 3px rgba(0, 0, 0, 0.4),
    0 10px 28px -8px rgba(0, 0, 0, 0.55);
  --shadow-island-scrolled:
    0 2px 8px rgba(0, 0, 0, 0.5),
    0 16px 40px -8px rgba(0, 0, 0, 0.7);
  --shadow-modal:
    0 2px 8px rgba(0, 0, 0, 0.45),
    0 24px 48px -12px rgba(0, 0, 0, 0.7);
}

@theme inline {
  --color-background: var(--surface-canvas);
  --color-foreground: var(--ink-primary);
  --color-card: var(--surface-elevated);
  --color-card-foreground: var(--ink-primary);
  --color-muted: var(--surface-subtle);
  --color-muted-foreground: var(--ink-muted);
  --color-primary: var(--accent-primary);
  --color-primary-foreground: var(--ink-inverse);
  --color-border: var(--border-hairline);
  --font-sans: var(--font-inter);
  --font-mono: var(--font-geist-mono);
}
```

---

## 4. Typography System

### Font Families & Base Document Defaults
- **Primary Sans:** `Inter` (`--font-inter`), fallback `-apple-system, BlinkMacSystemFont, system-ui, sans-serif`.
- **Monospace:** `Geist_Mono` (`--font-geist-mono`) — reserved for counts, KPIs, percentages, member IDs, prices, and keyboard/route badges. Always pair with `tabular-nums`.
- **Root `html`:** `font-optical-sizing: auto; scroll-behavior: smooth;`
- **Root `body`:**
  - `font-weight: 500` (medium default gives crisp editorial legibility)
  - `letter-spacing: -0.02em`
  - `line-height: 1.55`
  - `-webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale;`

### Complete Type Scale

| Role | Tailwind Classes | Size (`px`/`rem`) | Weight | Line Height | Tracking | Usage |
|---|---|---|---|---|---|---|
| **Marketing Hero H1** | `text-[2.35rem] sm:text-6xl lg:text-[4.25rem]` | `37.6px` → `60px` → `68px` | `600` (`font-semibold`) | `1.05` | `-0.04em` | Landing page hero headline |
| **Dashboard Greeting H1** | `text-3xl sm:text-[44px] lg:text-[48px]` | `30px` → `44px` → `48px` | `400` + `700` split | `1.15` | `-0.03em` | `"Good morning, "` (`font-normal`) + `"Name!"` (`font-bold`) |
| **Workspace Page H1** | `text-3xl sm:text-[38px]` | `30px` → `38px` | `700` (`font-bold`) | `1.12` | `-0.03em` | Settings, Applications, Jobs, Profile headers |
| **Spotlight Hero H2** | `text-2xl sm:text-[29px]` | `24px` → `29px` | `700` (`font-bold`) | `1.2` | `-0.025em` | Spotlight banner headline |
| **Brand Wordmark** | `text-[25px]` (sidebar) / `text-[15px]` (navbar) | `25px` / `15px` | `700` / `600` | `1.2` | `-0.03em` | Sidebar & floating navbar brand |
| **Auth Card H1** | `text-2xl` | `24px` (`1.5rem`) | `600` (`font-semibold`) | `1.2` | `-0.03em` | Login / signup card title |
| **Section Heading H2** | `text-[21px] sm:text-[23px]` | `21px` → `23px` | `600` (`font-semibold`) | `1.25` | `-0.025em` | Dashboard & workspace section headers |
| **KPI Metric Value** | `text-[23px]` | `23px` | `600` (`font-semibold`) | `1.2` | `-0.02em` | Metric bar primary numbers (`tabular-nums`) |
| **Card / Drawer H2** | `text-lg` | `18px` (`1.125rem`) | `600` (`font-semibold`) | `1.3` | `-0.02em` | Settings cards, slide-over drawer titles |
| **Modal H2** | `text-base` | `16px` (`1rem`) | `600` (`font-semibold`) | `1.35` | `-0.02em` | Confirmation & quick-create modal headers |
| **Nav Item** | `text-[15px]` | `15px` | `500` active / `400` idle | `1.4` | `-0.015em` | Desktop & mobile sidebar links |
| **Body Default** | `text-sm` | `14px` (`0.875rem`) | `500` (`font-medium`) | `1.55` | `-0.02em` | Paragraphs, inputs, dropdown items, CTAs |
| **Body Compact / UI** | `text-[13px]` or `text-xs` | `13px` / `12px` | `600` labels / `500` copy | `1.45` | `-0.01em` | Secondary buttons, helper text, checklist items, table rows |
| **Meta / Badge / Pill** | `text-[11px]` | `11px` | `500`–`600` | `1.3` | `0`–`0.04em` | Status pills, skill chips, counts, timestamps, subtitles |
| **Micro Eyebrow** | `text-[9px]` or `text-[10px]` | `9px`–`10px` | `500`–`600` (`uppercase`) | `1.2` | `0.06em`–`0.08em` (`1.08px`) | Metric bar labels (`APPLICATIONS`), card eyebrows (`PREFERENCES`) |

---

## 5. Spacing, Grid & Border Radii

### Base Spacing Rhythm (4px Grid)
- **Page vertical stack:** `space-y-5` (`20px`) on dashboards, `space-y-6` (`24px`) on settings/forms, `space-y-8` (`32px`) on profile/editorial pages. Always include `pb-10` or `pb-12` (`40px`–`48px`) bottom breathing room.
- **Section header → content gap:** `space-y-3` (`12px`) or `gap-2.5` (`10px`).
- **Grid gutters:** `gap-2.5` (`10px`) for dense tile grids, `gap-3` (`12px`) for bento/dashboard rows, `gap-3.5` (`14px`) for Kanban columns, `gap-4` (`16px`) for 2-column form/settings cards.
- **Card padding:**
  - Compact / nested callout: `px-3.5 py-3` (`14px × 12px`) or `px-4 py-3.5` (`16px × 14px`)
  - Standard dashboard card: `px-5 py-[18px]` (`20px × 18px`)
  - Generous settings / modal card: `p-6` (`24px`)
  - Auth card: `p-6 sm:p-8` (`24px` → `32px`)
  - Marketing feature stage: `p-5 sm:p-10` (`20px` → `40px`)

### Border Radius Scale

| Token / Class | Value | Where Used |
|---|---|---|
| `rounded-[3px]` | `3px` | Heatmap legend swatches (`10px × 10px`) |
| `rounded-[4px]` | `4px` | Progress bar tracks & fills (`h-[5px]`) |
| `rounded-[6px]` | `6px` | Custom checkboxes (`18px × 18px`), small `24px` app logo mark |
| `rounded-[8px]` | `8px` | Inline nav count badges |
| `rounded-[10px]` | `10px` | Activity heatmap cells (`h-11 sm:h-14`) |
| `rounded-[12px]` / `rounded-xl` | `12px` | Primary rectangular CTAs, text inputs, dropdown menu items, modal action buttons |
| `rounded-[14px]` | `14px` | Inline warning/alert boxes inside modals |
| `rounded-[16px]` / `rounded-2xl` | `16px` | Skill/tag chips, modal icon badges (`h-10 w-10`), row toggles, alert banners |
| `rounded-[18px]` | `18px` | Inner elevated callout cards, feedback banners, empty dropzones |
| `rounded-[20px]` | `20px` | Category tiles, dropdown popovers, checklist/profile cards, readiness pills |
| `rounded-[22px]` | `22px` | Primary bento cards, spotlight hero, metric bar, Kanban columns, settings cards |
| `rounded-[24px]` | `24px` | Modals, auth card, sidebar CTA/profile card, notification button |
| `rounded-[28px]` | `28px` | Desktop marketing hero preview stage & feature showcase container |
| `rounded-[30px]` | `30px` | Desktop sidebar nav pills (`h-[46px]`), account dropdown trigger (`h-[42px]`) |
| `rounded-full` | `9999px` | Segmented tab bars, search inputs, status pills, icon buttons, avatars, toasts, marketing pill CTAs |

---

## 6. Iconography (`iconoir-react`)

Use **`iconoir-react`** exclusively across all UI chrome so stroke caps, geometry, and optical weight stay unified.

### Icon Sizing & Stroke Matrix

| Context | Size Class | Pixels | `strokeWidth` | Gap to Label |
|---|---|---|---|---|
| **Inline micro / badge / pill / small CTA** | `h-3.5 w-3.5` | `14px` | `2` – `2.5` (checks: `2.5`) | `gap-1.5` (`6px`) |
| **Standard button / input / tab / menu item / toggle** | `h-4 w-4` | `16px` | `1.8` – `2` (spinners: `2.2`) | `gap-2` (`8px`) or `gap-2.5` (`10px`) |
| **Primary sidebar nav / topbar bell / modal badge** | `h-5 w-5` | `20px` | `1.8` (nav) / `2` (modal) | `gap-3` (`12px`) |
| **Category grid tile** | `h-[22px] w-[22px]` | `22px` | `1.8` | `gap-1.5` (`6px`, vertical) |
| **Card header feature icon** | `h-6 w-6` | `24px` | `1.8` | `gap-3` (`12px`) |

### Icon Rules
- Always add `shrink-0` to icons inside flex rows so long labels truncate cleanly without squishing the icon.
- Decorative icons inside labeled buttons/links should use `aria-hidden="true"`.
- Icon-only buttons must be square circles (`h-9 w-9` desktop / `h-10 w-10` mobile touch target, `rounded-full`) with an explicit `aria-label`.

---

## 7. Page Archetypes & Layout Shells

### 7.1 Authenticated App Workspace Shell
- **Canvas:** `min-h-screen bg-[var(--surface-canvas)] text-[var(--ink-primary)]`
- **Centered Desktop Container:** `mx-auto flex w-full max-w-[1320px] items-start gap-8 px-4 py-4 sm:px-6 lg:gap-14 lg:px-8 lg:py-5`
- **Desktop Left Sidebar (`>= lg` / `1024px`):**
  - Sticky `top-5`, height `h-[calc(100vh-2.5rem)]`, fixed width `w-[216px] shrink-0`, `flex-col justify-between`.
  - **Top group (`gap-5`):** Brand wordmark (`pl-3`, `26px` logo + `25px` bold wordmark + `10px` tagline) → Primary nav (`flex-col gap-1.5`, 4–5 items max).
  - **Nav item pill:** `h-[46px] rounded-[30px] px-4 gap-3 text-[15px]`. Active state uses a shared-element `<motion.span layoutId="app-nav-active" className="absolute inset-0 rounded-[30px] bg-[var(--surface-subtle)]" />`.
  - **Bottom group (`gap-3`):** Full-width primary quick-action pill (`rounded-[24px] px-4 py-2.5 text-xs font-semibold`) → 1–2 subtle utility links (`pl-4 gap-2.5 text-[13px]`) → Profile card (`rounded-[24px] bg-[var(--surface-subtle)] px-3.5 py-3.5`, `36px` avatar + name/plan).
- **Desktop Top-Right Utility Bar (`>= lg`):**
  - `mb-4 h-[42px] flex items-center justify-end gap-3`.
  - Notification icon button: `h-[42px] w-[42px] rounded-[24px] bg-[var(--surface-subtle)]`.
  - Account trigger pill: `h-[42px] rounded-[30px] bg-[var(--surface-subtle)] py-[5px] pl-[5px] pr-3 gap-2.5 text-[13px] font-semibold` with `32px` (`h-8 w-8`) avatar.
  - Popover menus: `w-56` (account) or `w-72` (notifications), `rounded-[20px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-2` (or `p-4`), `shadow-modal`.
- **Mobile Topbar & Drawer (`< lg`):**
  - Sticky `top-0 z-30 h-14 px-4 glass-surface border-b border-[var(--border-hairline)]`.
  - Slide-out left drawer: `w-[min(86vw,300px)] p-5 bg-[var(--surface-canvas)]`, animates from `x: "-100%"` with `MODAL_SPRING` (`duration: 0.32`), backdrop `bg-[var(--surface-scrim)] backdrop-blur-xs`.

### 7.2 Auth Shell (Login / Signup / Reset)
- **Viewport:** `flex min-h-screen flex-col items-center justify-center bg-[var(--surface-subtle)] px-4 py-10 sm:px-6`.
- **Top Brand Pill:** Centered `mb-6`, `rounded-full border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3.5 py-1.5 text-[15px] font-semibold shadow-card`.
- **Auth Card:** `w-full max-w-[440px] rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 sm:p-8 shadow-card`.
- **Header stack (`mb-6 space-y-1.5`):** `12px` uppercase eyebrow → `24px` semibold H1 → `14px` subtitle.
- **Footer divider:** `mt-6 border-t border-[var(--border-hairline)] pt-5 text-center text-sm`.
- **Entrance motion:** `y: 12, scale: 0.985 → y: 0, scale: 1`, `spring(bounce: 0, duration: 0.36)`.

### 7.3 Marketing Landing Shell
- **Scroll Progress Bar:** `fixed top-0 inset-x-0 z-50 h-[3px] origin-left bg-[var(--accent-primary)]` driven by `useScroll` + `useSpring({ stiffness: 240, damping: 32 })`.
- **Floating Dynamic-Island Navbar:**
  - `sticky top-4 z-40 flex h-20 items-start justify-center px-4 pt-3`.
  - Pill container: `glass-surface rounded-full border border-[var(--border-hairline)]` (`rounded-[24px]` when mobile drawer expands).
  - Compacting on scroll (`scrollY > 36`): padding tightens from `px-3.5 py-2 md:gap-6 md:px-4.5` to `px-3 py-1.5 md:gap-4 md:px-3.5`, shadow transitions `--shadow-island` → `--shadow-island-scrolled`.
- **Content Container:** `mx-auto w-full max-w-5xl px-4 sm:px-6`.
- **Hero Stage:** `min-h-[80svh] sm:min-h-[82svh] pt-28 pb-12 sm:pt-36 sm:pb-24`, 2-column desktop split `lg:grid-cols-[1.15fr_0.85fr] lg:gap-12`.
- **Section Rhythm:** `scroll-mt-24 py-5 sm:py-6`, showcase cards `rounded-[24px] sm:rounded-[28px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5 sm:p-10 shadow-card`.

---

## 8. Core Component Specifications

### 8.1 Buttons & Stateful `ActionButton`

| Variant | Height / Padding | Radius | Typography | Surface & Border |
|---|---|---|---|---|
| **Primary CTA (Workspace)** | `px-[18px] py-[14px]` or `h-10 px-4` | `rounded-[12px]` | `text-sm` (`14px`) or `text-xs` (`12px`), `font-semibold` | `bg-[var(--accent-primary)] text-[var(--ink-inverse)] hover:opacity-90` |
| **Primary CTA (Marketing Pill)** | `h-12 sm:h-13 px-7` (hero) / `h-9 px-4` (nav) | `rounded-full` | `text-base` / `text-sm`, `font-semibold` | `bg-[var(--accent-primary)] text-[var(--ink-inverse)]` |
| **Secondary / Subtle Button** | `h-9 px-3.5` or `h-10 px-4` | `rounded-[12px]` or `rounded-full` | `text-xs font-semibold` | `bg-[var(--surface-subtle)] text-[var(--ink-primary)] hover:bg-[var(--surface-muted)]` |
| **Ghost / Icon Circle** | `h-9 w-9` (`36px`) / `h-7 w-7` (`28px` compact) | `rounded-full` | Icon `16px` (`h-4 w-4`) | `border border-[var(--border-hairline)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-subtle)]` |
| **Destructive CTA** | `h-10 px-4` | `rounded-[12px]` | `text-xs font-semibold` | `bg-[var(--status-danger)] text-[var(--ink-inverse)]` |

#### Stateful `ActionButton` Pattern (4 States: `idle` | `loading` | `success` | `error`)
- **Zero Layout Shift:** Uses `inline-grid place-items-center` with invisible sizer spans (`col-start-1 row-start-1 invisible`) for `idle`, `loadingLabel`, and `successLabel` so button width never jumps during state swaps.
- **State Transitions:** `AnimatePresence mode="wait"` swapping content with `y: 6, scale: 0.94 → y: 0, scale: 1 → y: -6, scale: 0.94` (`spring(bounce: 0, duration: 0.24)`).
- **Error Shake:** Horizontal keyframe `x: [0, -4, 4, -3, 2, 0]` (`duration: 0.36, ease: "easeOut"`).
- **Auto-Reset Timers (`useActionFeedback`):** `success` resets to `idle` after `1800ms`; `error` resets after `2000ms`.
- **Audio Integration:** Plays `success` / `error` (and optional `loading`) cues automatically on state transitions.

### 8.2 Inputs, Selects & Search Pills
- **Standard Form Input / Textarea / Select:**
  ```
  w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)]
  px-3.5 py-2.5 text-sm text-[var(--ink-primary)]
  placeholder:text-[var(--ink-tertiary)]
  focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/15
  transition-colors
  ```
- **Search Pill Input:**
  - `h-10 w-full rounded-full bg-[var(--surface-subtle)] pl-10 pr-8 text-sm`
  - Leading `Search` icon (`h-4 w-4`, `left-3.5 top-1/2 -translate-y-1/2`), trailing clear `Xmark` button (`h-3.5 w-3.5`, `right-2.5`) when non-empty.
- **Field Label:** `text-xs font-semibold text-[var(--ink-secondary)]`, `mb-1.5` spacing above input.

### 8.3 Segmented `layoutId` Tab Bar
- **Track:** `inline-flex rounded-full bg-[var(--surface-subtle)] p-1.5` (`role="tablist"`).
- **Tab Button:** `relative inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold` (`role="tab"`, `aria-selected={isActive}`).
- **Active Pill Indicator:** `<motion.span layoutId="unique-tab-id" transition={{ type: "spring", bounce: 0, duration: 0.32 }} className="absolute inset-0 rounded-full bg-[var(--surface-elevated)] shadow-xs" />`.
- **Panel Transition:** `AnimatePresence mode="wait"`, `initial={{ opacity: 0, y: 8 }}`, `animate={{ opacity: 1, y: 0 }}`, `exit={{ opacity: 0, y: -8 }}`.

### 8.4 Cards & Nested Callout Pattern
- **Primary Container Card:** `rounded-[22px] bg-[var(--surface-subtle)] px-5 py-[18px]` (dashboard) or `p-6` (settings). No border required when sitting on `--surface-canvas`.
- **Inner Callout Card (nested inside Primary Card):** `rounded-[18px]` or `rounded-[20px]` `bg-[var(--surface-elevated)] px-4 py-3.5` (or `px-3.5 py-3`).
- **Floating / Standalone Elevated Card:** `rounded-[22px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-5` + `box-shadow: var(--shadow-card)`.

### 8.5 Modals & Slide-Over Drawers
- **Confirmation / Quick Modal:**
  - Backdrop: `fixed inset-0 z-50 flex items-center justify-center p-4` + scrim `bg-[var(--surface-scrim)] backdrop-blur-xs`.
  - Panel: `w-full max-w-md rounded-[24px] border border-[var(--border-hairline)] bg-[var(--surface-elevated)] p-6 shadow-xl`.
  - Header icon badge: `h-10 w-10 rounded-2xl` (e.g., `bg-[var(--status-danger-soft)] text-[var(--status-danger)]`) with `h-5 w-5` icon.
  - Motion: `scale: 0.96, y: 8 → scale: 1, y: 0` (`spring(bounce: 0, duration: 0.28)`).
- **Slide-Over Detail Drawer:**
  - Panel: `h-full w-full max-w-xl flex flex-col border-l border-[var(--border-hairline)] bg-[var(--surface-elevated)] shadow-modal`.
  - Sticky header: `border-b border-[var(--border-hairline)] px-5 py-4 sm:px-6`.
  - Scrollable body: `flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6`.
  - Motion: `x: "100%" → x: 0` (`spring(bounce: 0, duration: 0.34)`).

### 8.6 Toasts, Banners, Avatars & Sliders
- **Floating Toast:** `fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-[var(--ink-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--ink-inverse)] shadow-lg` (`role="status"`, `aria-live="polite"`, auto-dismiss `3200ms`).
- **Inline Alert Banner:** `rounded-[18px] border px-4 py-3 text-xs font-medium` using `--status-danger-*` or `--status-positive-*` tokens.
- **User Avatar (`UserAvatar`):** `rounded-full overflow-hidden bg-[var(--accent-soft)] text-[var(--accent-ink)]`. Standard sizes: `h-8 w-8` (`32px`, topbar), `h-9 w-9` (`36px`, sidebar/lists), `h-[76px] w-[76px]` (profile hero, `text-2xl font-bold` initials). Graceful fallback to initials on `img` error.
- **Motion Slider (`@base-ui/react/slider`):**
  - Track: `h-2 w-full rounded-full bg-[var(--surface-muted)]`.
  - Range indicator: `h-full rounded-full bg-[var(--accent-primary)]` with `motion.div layout` (`duration: 0.25`).
  - Thumb: `size-4 rounded-full border-2 border-[var(--accent-primary)] bg-[var(--surface-elevated)] shadow-sm hover:ring-4 focus-visible:ring-4 ring-[var(--accent-soft)]`, `whileHover={{ scale: 1.18 }}`, `whileTap={{ scale: 0.92 }}`.
  - Value readout: `font-mono text-xs tabular-nums text-[var(--ink-muted)]`.

### 8.7 Empty, Loading & Error States
- **Empty State Container:** `rounded-[22px] bg-[var(--surface-subtle)] p-6` (or dashed dropzone `rounded-[18px] border border-dashed border-[var(--border-strong)]/70 px-3 py-8 text-center`). Always provide a clear title (`text-sm font-semibold`), 1-line guidance (`text-xs text-[var(--ink-muted)]`), and a primary next-step CTA when actionable.
- **Loading Skeleton:** Matching geometry + `animate-pulse bg-[var(--surface-subtle)]` (never spinner-only blank pages).
- **Error State:** Inline `role="alert"` banner with `WarningTriangle` (`h-4 w-4`), concise human-readable message, and dismiss or retry action.

---

## 9. Universal Status & Categorical Tag System

### 9.1 Five-State Semantic Status Anatomy
Every status pill across tables, cards, Kanban headers, and detail views maps to one of five semantic states — all wired to blank CSS tokens:

| State | Token Prefix | Typical Domain Mapping |
|---|---|---|
| `neutral` | `--status-neutral` / `-soft` / `-border` | Draft, Saved, Queued, Archived, Inactive |
| `info` | `--status-info` / `-soft` / `-border` | Applied, In Review, Active, Syncing |
| `positive` | `--status-positive` / `-soft` / `-border` | Complete, Verified, Offer, High Match, Published |
| `warning` | `--status-warning` / `-soft` / `-border` | Due Soon, Needs Attention, Partial, Pending |
| `danger` | `--status-danger` / `-soft` / `-border` | Failed, Rejected, Overdue, Destructive |

#### Standard Status Pill Specs
- **Container:** `inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none` (or `px-3 py-1 text-xs` for prominent hero badges).
- **Surface:** `bg-[var(--status-*-soft)] text-[var(--status-*)]` + optional `border border-[var(--status-*-border)]` on elevated surfaces.
- **Status Dot:** `h-1.5 w-1.5` (`6px`) inside pills; `h-2.5 w-2.5` (`10px`) in Kanban column headers (`rounded-full shrink-0 bg-[var(--status-*)]`).
- **Leading Icon (optional):** `h-3.5 w-3.5` (`14px`), `strokeWidth={2.2}`.
- **Count Pill (adjacent to status):** `inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--surface-elevated)] px-1.5 font-mono text-[11px] font-semibold tabular-nums text-[var(--ink-secondary)]`.

### 9.2 Six-Slot Categorical Tag Scale
For non-semantic categories (skills, topics, departments, project types), cycle deterministically through `--category-1` through `--category-6`:
- **Icon-accented tile:** Icon uses `color: var(--category-N)`, container stays `bg-[var(--surface-subtle)]`.
- **Tinted tag / icon badge:** `bg-[var(--category-N-soft)] text-[var(--category-N)]`.
- **Neutral chip (inside cards):** `rounded-[16px] bg-[var(--surface-elevated)] px-2.5 py-[5px] text-[11px] font-medium text-[var(--ink-primary)]`.

---

## 10. Reusable Dashboard & Workspace Widgets

### 10.1 Spotlight Hero + Companion Card Row
- **Grid:** `grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_308px]`.
- **Left Spotlight Card:** `flex min-h-[280px] flex-col justify-between gap-4 rounded-[22px] bg-[var(--spotlight-bg)] px-5 py-[18px] text-[var(--spotlight-ink)]`.
  - Filter pills: `rounded-[20px] bg-[var(--spotlight-pill-bg)] px-[11px] py-[6px] text-[11px] font-semibold`.
  - Bottom CTA: `rounded-[12px] px-[18px] py-[14px] text-[14px] font-semibold gap-3`.
- **Right Companion Card (`308px`):** `rounded-[22px] bg-[var(--surface-subtle)] px-5 py-[18px]` containing a `5px` progress bar (`h-[5px] rounded-[4px] bg-[var(--surface-muted)]`, animated spring fill `duration: 0.65`), an inner `rounded-[20px] bg-[var(--surface-elevated)]` callout, and a full-width primary CTA.

### 10.2 Four-Column KPI / Metric Bar
- **Container:** `grid grid-cols-2 gap-y-4 rounded-[22px] bg-[var(--surface-subtle)] py-4 lg:grid-cols-4 lg:gap-y-0`.
- **Column:** `flex flex-col gap-1 pl-5 pr-4` separated by vertical `border-r border-[var(--border-hairline)]` (omitted on final column).
- **Anatomy:** `9px` uppercase eyebrow (`tracking-[1.08px]`) → `23px` semibold `tabular-nums` value → `11px` muted context line.

### 10.3 Category Tile Grid
- **Grid:** `grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7` (or `lg:grid-cols-6`).
- **Tile:** `flex flex-col items-start gap-1.5 rounded-[20px] bg-[var(--surface-subtle)] pb-3 pl-3.5 pr-2.5 pt-4 transition-all hover:-translate-y-0.5 hover:bg-[var(--surface-muted)]`.
- **Anatomy:** `22px` category-colored icon → `12px` semibold label → `11px` muted count.

### 10.4 Interactive Checklist / Daily Goals Card
- **Container:** `rounded-[20px] bg-[var(--surface-subtle)] px-[18px] py-[14px] flex flex-col gap-2.5`.
- **Checkbox:** `h-[18px] w-[18px] rounded-[6px]` (`bg-[var(--status-positive)]` when checked with `14px` `Check` `strokeWidth={2.5}`; `bg-[var(--surface-elevated)]` when unchecked).
- **Row link affordance:** Trailing `h-6 w-6 rounded-full` arrow icon button (`h-3.5 w-3.5`).

### 10.5 Four-Week Activity Heatmap
- **Header:** `text-xs`, left `font-semibold uppercase tracking-[0.08em]` label + right summary (`total · active days`).
- **Grid:** `grid grid-cols-7 gap-2` (28 cells = 4 weeks).
- **Cell:** `flex h-11 sm:h-14 items-center justify-center rounded-[10px] text-xs font-semibold tabular-nums` colored by `--heatmap-0..3`.
- **Legend:** Right-aligned `text-[11px] gap-1.5` `"Less"` + four `h-2.5 w-2.5 rounded-[3px]` swatches + `"More"`.

### 10.6 Kanban Board & Tracker Rows
- **Board Wrapper:** `-mx-2 overflow-x-auto px-2 pb-2`, inner `grid min-w-[1040px] grid-cols-5 gap-3.5`.
- **Column:** `flex min-h-[460px] flex-col rounded-[22px] bg-[var(--surface-subtle)] p-3`. Active drag-over state adds `ring-2 ring-[var(--ink-primary)] bg-[var(--surface-muted)]`.
- **Card (inside column):** `rounded-[18px] bg-[var(--surface-elevated)] p-3.5 border border-[var(--border-hairline)]` with `gap-2.5` vertical spacing between cards.
- **Toolbar:** Segmented `Board / List` `layoutId` toggle + quick counter pill (values separated by `h-3 w-px bg-[var(--border-hairline)]`) + `w-full lg:w-72` search pill.

---

## 11. Motion Choreography (`motion/react`)

All springs are **critically damped (`bounce: 0`)** — fast, responsive, zero overshoot. Wrap your app shell in `<MotionConfig reducedMotion="user">`.

| Preset Name | Config | Duration | Where Used |
|---|---|---|---|
| `THUMB_SPRING` | `{ type: "spring", bounce: 0, duration: 0.22 }` | `220ms` | Slider thumb hover/tap |
| `STATE_SPRING` | `{ type: "spring", bounce: 0, duration: 0.24 }` | `240ms` | `ActionButton` label/icon swaps |
| `ICON_SPRING` | `{ type: "spring", bounce: 0, duration: 0.28 }` | `280ms` | Theme & Sound icon swaps, Confirm modal |
| `NAV_SPRING` | `{ type: "spring", bounce: 0, duration: 0.30 }` | `300ms` | Sidebar `layoutId` active pill, toasts |
| `TAB_SPRING` / `MODAL_SPRING` | `{ type: "spring", bounce: 0, duration: 0.32 }` | `320ms` | Segmented tabs, popovers, mobile nav drawer |
| `SHEET_SPRING` / `ISLAND_SPRING` | `{ type: "spring", bounce: 0, duration: 0.34 }` | `340ms` | Slide-over detail drawers, Dynamic-Island navbar |
| `CARD_SPRING` | `{ type: "spring", bounce: 0, duration: 0.38 }` | `380ms` | Dashboard card staggered entrance (`delay: 0.04` steps) |
| `HERO_SPRING` | `{ type: "spring", bounce: 0, duration: 0.50 }` | `500ms` | Marketing hero & viewport reveals |
| `PROGRESS_SPRING` | `{ type: "spring", bounce: 0, duration: 0.65 }` | `650ms` | Progress bar fill animations |

### Reduced Motion Rule
Check `useReducedMotion()`. When enabled:
- Disable `x`/`y`/`scale`/`rotate` transforms; fall back to pure `opacity` fades (`duration: 0.1`–`0.18`).
- Set `layoutId` transition to `{ duration: 0 }` so pills snap cleanly without sliding.

---

## 12. Tactile Interaction Layers

### 12.1 UI Sound System (`cuelume`)
- **Engine Defaults:** `theme: "default"`, `defaultVolume: 45%` (`0.45`), enabled by default, synced to `localStorage` (`<app>-sound`, `<app>-sound-volume`) and cross-tab `storage` events.
- **Automatic Fallback Cue Map (zero boilerplate on standard elements):**
  - `button`, `[role="button"]`, `summary` → `"tap"`
  - `a[href]` → `"navigate"`
  - `[role="tab"]`, `<select>` → `"select"`
  - `<input type="checkbox">`, `<input type="radio">` → `"toggle"`
  - Text inputs & textareas → **intentionally silent**
- **Explicit Overrides via Data Attributes:** `data-cuelume-tap`, `data-cuelume-select`, `data-cuelume-toggle`, `data-cuelume-open`, `data-cuelume-close`, `data-cuelume-navigate`, `data-cuelume-silent` (opt-out).
- **Imperative Status Cues:** `playCue("success")`, `playCue("error")`, `playCue("loading")`, `playCue("toggle")`. Always wrap Web Audio calls in `try/catch` so restricted browsers never throw.
- **User Controls:** Provide a `SoundToggle` (icon circle or settings row) and `SoundVolumeControl` (`0–100%`, `step={5}`, plays `"tap"` on slider commit).

### 12.2 Two-Tier Precision Press (`PressFeedbackProvider`)
Replaces rubbery `active:scale-95` with crisp editorial tactility (zero element scaling):

- **Selector:** `button, a[class*="rounded"], [role="button"], [role="tab"], summary, [data-press]` (opt out or override with `data-press="solid" | "subtle" | "none"`).
- **Auto-Classification:**
  - **Tier 1 (`solid`):** Action buttons, solidly filled buttons (`bgAlpha >= 0.85`), or visibly filled/bordered pills (`bgAlpha > 0.04` or `borderAlpha > 0.08`).
  - **Tier 2 (`subtle`):** Tabs (`role="tab"`), compact transparent/tinted icon buttons (`<= 40px × 40px`), ghost links.
- **Press Hold CSS:**
  - `solid`: `translate: 0 1.5px; filter: brightness(0.94);` (`70ms cubic-bezier(0.2, 0, 0, 1)` down; `220ms cubic-bezier(0.22, 1, 0.36, 1)` release).
  - `subtle`: `filter: brightness(0.94);` (dark mode: `brightness(1.12)`).
  - `prefers-reduced-motion: reduce`: no `translate`, pure `opacity: 0.84` (`solid`) / `0.76` (`subtle`).
- **Hysteresis:** `10px` pointer-drift forgiveness (`PRESS_HYSTERESIS_PX = 10`) — dragging slightly outside cancels cleanly if released beyond `10px`.
- **Commit Specular Wave (Web Animations API on a `z-[9999]` fixed overlay):**
  - Originated at exact click coordinates (or element center for `Enter`/`Space` keyboard activation), clipped to target's `borderRadius` so overflow badges are never clipped.
  - `solid`: `190ms` `8%` `currentColor` commit flash + `400ms` radial specular ring (`overshoot: 1.12`, easing `cubic-bezier(0.16, 1, 0.3, 1)`).
  - `subtle`: `320ms` softer radial ring (`overshoot: 0.96`), no flash.

### 12.3 Optional Sharp Desktop SVG Cursor
Drop into `globals.css` if you want the signature sharp macOS-style arrow cursor on fine-pointer desktop devices (automatically yields to `cursor: text` on inputs and ignores touch devices):

```css
@media (pointer: fine) {
  body {
    cursor: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Cpath d='M3.5 2.5L3.5 19.2L7.9 15.1L11.2 21.8L13.7 20.6L10.4 13.9L16.2 13.4L3.5 2.5Z' fill='%230a0a0a' stroke='%23ffffff' stroke-width='1.5' stroke-linejoin='round'/%3E%3C/svg%3E") 3 2, auto;
  }
  a, button, [role="button"], [role="tab"], select, summary {
    cursor: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Cpath d='M3.5 2.5L3.5 19.2L7.9 15.1L11.2 21.8L13.7 20.6L10.4 13.9L16.2 13.4L3.5 2.5Z' fill='%230b0c0b' stroke='%23ffffff' stroke-width='1.8' stroke-linejoin='round'/%3E%3C/svg%3E") 3 2, pointer;
  }
  .dark body {
    cursor: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Cpath d='M3.5 2.5L3.5 19.2L7.9 15.1L11.2 21.8L13.7 20.6L10.4 13.9L16.2 13.4L3.5 2.5Z' fill='%23f5f5f5' stroke='%230b0c0b' stroke-width='1.5' stroke-linejoin='round'/%3E%3C/svg%3E") 3 2, auto;
  }
  .dark a, .dark button, .dark [role="button"], .dark [role="tab"], .dark select, .dark summary {
    cursor: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Cpath d='M3.5 2.5L3.5 19.2L7.9 15.1L11.2 21.8L13.7 20.6L10.4 13.9L16.2 13.4L3.5 2.5Z' fill='%23ffffff' stroke='%230b0c0b' stroke-width='1.8' stroke-linejoin='round'/%3E%3C/svg%3E") 3 2, pointer;
  }
  input[type="text"], input[type="email"], input[type="search"], textarea {
    cursor: text;
  }
}
```

---

## 13. Glassmorphism & Accessibility Utilities

```css
.glass-surface {
  background-color: var(--surface-glass);
  backdrop-filter: blur(22px) saturate(180%);
  -webkit-backdrop-filter: blur(22px) saturate(180%);
}

@media (prefers-reduced-transparency: reduce) {
  .glass-surface {
    background-color: var(--surface-canvas);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  html {
    scroll-behavior: auto;
  }
}
```

---

## 14. New Project Kickstart

Follow this checklist whenever bootstrapping a new project with `Shadrack_Design.md`:

### 1. Install Design System Dependencies
```bash
npm install iconoir-react motion cuelume @base-ui/react clsx tailwind-merge
```

### 2. Wire Fonts, No-Flash Theme Script & Provider Stack (`app/layout.tsx`)
```tsx
import { Inter, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { SoundProvider } from "@/components/sound/sound-provider";
import { PressFeedbackProvider } from "@/components/ui/press-feedback-provider";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("app-theme");document.documentElement.classList.toggle("dark",t==="dark");}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col selection:bg-[var(--accent-soft)] selection:text-[var(--ink-primary)]">
        <ThemeProvider>
          <SoundProvider>
            <PressFeedbackProvider />
            {children}
          </SoundProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
```

### 3. Fill In Your Project Palette Checklist
- [ ] **Surfaces (`:root` + `.dark`):** `--surface-canvas`, `--surface-subtle`, `--surface-elevated`, `--surface-muted`, `--surface-glass`
- [ ] **Ink (`:root` + `.dark`):** `--ink-primary`, `--ink-secondary`, `--ink-muted`, `--ink-tertiary`, `--ink-inverse`
- [ ] **Primary Accent:** `--accent-primary`, `--accent-primary-hover`, `--accent-soft`, `--accent-ink`, `--accent-border`
- [ ] **Spotlight Hero (if used):** `--spotlight-bg`, `--spotlight-ink`, `--spotlight-ink-muted`, `--spotlight-pill-bg`, `--spotlight-pill-hover`
- [ ] **5 Semantic Statuses:** `neutral`, `info`, `positive`, `warning`, `danger` (base + `-soft` + `-border`)
- [ ] **6 Categorical Accents:** `--category-1..6` (base + `-soft`)
- [ ] **4-Step Heatmap Scale:** `--heatmap-1..3` (+ `-ink`)
- [ ] **Optional:** Enable or omit the custom desktop SVG cursor (Section 12.3)
