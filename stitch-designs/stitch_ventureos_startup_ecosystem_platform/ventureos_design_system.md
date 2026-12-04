---
name: "VentureOS Design System"
description: "Editorial dark-mode design system for VentureOS, pairing Midnight Green surfaces, Emerald actions, Champagne Gold accents, and Space Grotesk / Inter typography."
---

## Overview

VentureOS is a venture-grade startup ecosystem platform connecting founders, investors, mentors, students, and skilled professionals. The design language balances institutional trust with modern product craft—drawing from the precision of Linear, the editorial clarity of Stripe, and the understated authority of premier venture capital firms.

The visual direction pairs deep **Midnight Green** and **Deep Forest** tonal layers with **Sophisticated Glassmorphism**, **thin translucent borders**, and **Champagne Gold** highlights reserved for verified status, featured opportunities, and key milestones. Typography pairs **Space Grotesk** for bold editorial headlines with **Inter** for crisp, legible product interfaces and tabular metrics.

**Do's and Don'ts:**
- **Do** use deep Midnight Green (`#0B1210`) and Card Surface (`#14231C`) tonal layers with subtle `1px` borders (`outline`) and generous spacing.
- **Do** use Champagne Gold (`#C9A96E`) sparingly for verified badges, featured tags, and high-value highlights.
- **Do** use `tabular-nums` on all metrics, funding figures, valuations, and timestamps.
- **Don't** use pure white (`#FFFFFF`) section backgrounds, excessive neon glows, or purple-to-blue gradients.
- **Don't** use generic Tailwind color classes or arbitrary hex values in HTML; use only tokens defined in `tailwind.config.js`.

## Colors

The palette is anchored in **Midnight Green** (`#0B1210`) as the primary canvas, **Card Surface** (`#14231C`) for elevated containers, and **Deep Forest** (`#12372A`) for secondary surfaces and radial accents. **Emerald** (`#1D7554`) drives primary interactive actions, while **Champagne Gold** (`#C9A96E`) marks distinction and verification. **Warm Ivory** (`#EDE9DF`) and **Muted Sage** (`#A8B9AD`) provide high-contrast, comfortable reading on dark surfaces.

- **Primary (`#1D7554`):** Emerald brand color for primary CTAs, active navigation states, and key interactive controls, paired with `#FFFFFF` (`on-primary`) for WCAG AA contrast.
- **Accent (`#C9A96E`):** Champagne Gold for verified badges, featured status, and premium highlights, paired with `#0B1210` (`on-accent`).
- **Surfaces:** Tonal hierarchy steps from `surface` (`#0B1210`) to `surface-container-low` (`#0F1A16`), `surface-container` (`#14231C`), `surface-container-high` (`#12372A`), and `surface-container-highest` (`#1A3026`).
- **Borders:** Subtle sage-tinted hairline borders (`outline`: `#2A3A32`, `outline-variant`: `#1D2C25`), approximating `rgba(168, 185, 173, 0.15)` on dark surfaces.

```yaml
colors:
  midnight-green: "#0B1210"
  deep-forest: "#12372A"
  emerald: "#1D7554"
  champagne-gold: "#C9A96E"
  warm-ivory: "#EDE9DF"
  muted-sage: "#A8B9AD"
  card-surface: "#14231C"
  primary: "#1D7554"
  on-primary: "#FFFFFF"
  primary-hover: "#248B65"
  primary-container: "#12372A"
  on-primary-container: "#A0F4CA"
  secondary: "#12372A"
  on-secondary: "#EDE9DF"
  accent: "#C9A96E"
  on-accent: "#0B1210"
  accent-container: "#2A2418"
  on-accent-container: "#E4C285"
  surface: "#0B1210"
  on-surface: "#EDE9DF"
  on-surface-variant: "#A8B9AD"
  surface-container-low: "#0F1A16"
  surface-container: "#14231C"
  surface-container-high: "#12372A"
  surface-container-highest: "#1A3026"
  outline: "#2A3A32"
  outline-variant: "#1D2C25"
  success: "#328563"
  on-success: "#060606"
  warning: "#C9A96E"
  on-warning: "#0B1210"
  error: "#FF897D"
  on-error: "#410002"
```

## Typography

VentureOS pairs **Space Grotesk** for display and section headings with **Inter** for UI controls, body copy, and data tables, plus **JetBrains Mono** for code snippets, API keys, and tabular identifiers. Every display or headline level above `32px` includes a `-mobile` counterpart for responsive viewports.

```yaml
typography:
  display-xl:
    fontFamily: "Space Grotesk"
    fontSize: 60px
    fontWeight: 700
    lineHeight: 66px
    letterSpacing: -1.5px
  display-xl-mobile:
    fontFamily: "Space Grotesk"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.75px
  display-lg:
    fontFamily: "Space Grotesk"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 50px
    letterSpacing: -1px
  display-lg-mobile:
    fontFamily: "Space Grotesk"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Space Grotesk"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-md:
    fontFamily: "Space Grotesk"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-sm:
    fontFamily: "Space Grotesk"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.5px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

VentureOS uses a **12-column responsive grid** on desktop (`1440px` max-width container with `32px` outer padding on desktop, `24px` on tablet `768px`, and `16px` on mobile `390px`). Authenticated dashboards use a persistent `256px` left sidebar on desktop that collapses into a top drawer on tablet and mobile. Spacing follows a strict `4px` / `8px` base unit.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section-sm: 48px
  section-lg: 80px
  page-margin: 24px
```

## Elevation & Depth

Visual hierarchy relies on **tonal surface layering**, **hairline borders** (`1px solid` using `outline` / `rgba(168,185,173,0.15)`), and **subtle glassmorphism** (`backdrop-blur-md` on sticky headers and floating hero cards). Heavy drop shadows are avoided; elevated cards use subtle ambient depth and crisp 1px borders to separate from the Midnight Green canvas.

## Shapes

Cards and containers use generous, modern rounded corners between `12px` (`md`) and `20px` (`xl`), while interactive controls (buttons, inputs, dropdowns) use `8px` (`DEFAULT`) or `12px` (`md`), and status badges or filter chips use `full` pill radii.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, purposeful, and understated. Interactive hover states (border brightening, subtle upward translation of `-2px` on cards, emerald button shifts) complete within `150ms`. Panels and modals decelerate smoothly on entry. Nothing loops purely for decoration.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 250ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Direct, ambitious, and grounded. Write like an experienced founder or partner—clear, specific, and free of buzzwords ("Reimagine", "Synergy", "Revolutionize").
- **Capitalisation:** Sentence case for headings, labels, navigation items, and buttons; Title Case only for proper nouns and brand names.
- **Button and action labels:** Use specific verb-object phrases ("Explore opportunities", "Request deck access", "Book session", "Connect with founder") rather than generic labels like "Submit" or "OK".
- **Numbers and metrics:** Use `tabular-nums` for all currency (`$2.4M`, `$180K–$220K`), percentages (`+24.8%`), dates (`Dec 2026`), and counts.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
