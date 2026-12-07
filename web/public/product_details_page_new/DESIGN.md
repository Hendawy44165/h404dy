---
name: Gallery Atelier
colors:
  surface: '#fbf9f6'
  surface-dim: '#dbdad7'
  surface-bright: '#fbf9f6'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f5f3f0'
  surface-container: '#efeeeb'
  surface-container-high: '#eae8e5'
  surface-container-highest: '#e4e2df'
  on-surface: '#1b1c1a'
  on-surface-variant: '#444748'
  inverse-surface: '#30312f'
  inverse-on-surface: '#f2f0ed'
  outline: '#747878'
  outline-variant: '#c4c7c7'
  surface-tint: '#5f5e5e'
  primary: '#000000'
  on-primary: '#ffffff'
  primary-container: '#1c1b1b'
  on-primary-container: '#858383'
  inverse-primary: '#c8c6c5'
  secondary: '#994624'
  on-secondary: '#ffffff'
  secondary-container: '#fe956d'
  on-secondary-container: '#762c0c'
  tertiary: '#000000'
  on-tertiary: '#ffffff'
  tertiary-container: '#1d1b18'
  on-tertiary-container: '#87837e'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e5e2e1'
  primary-fixed-dim: '#c8c6c5'
  on-primary-fixed: '#1c1b1b'
  on-primary-fixed-variant: '#474646'
  secondary-fixed: '#ffdbcf'
  secondary-fixed-dim: '#ffb59a'
  on-secondary-fixed: '#380d00'
  on-secondary-fixed-variant: '#7a2f0f'
  tertiary-fixed: '#e8e1db'
  tertiary-fixed-dim: '#cbc6c0'
  on-tertiary-fixed: '#1d1b18'
  on-tertiary-fixed-variant: '#494642'
  background: '#fbf9f6'
  on-background: '#1b1c1a'
  surface-variant: '#e4e2df'
typography:
  display-hero:
    fontFamily: Space Grotesk
    fontSize: 64px
    fontWeight: '500'
    lineHeight: 72px
    letterSpacing: -0.03em
  display-hero-mobile:
    fontFamily: Space Grotesk
    fontSize: 38px
    fontWeight: '500'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: 40px
    fontWeight: '500'
    lineHeight: 48px
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Space Grotesk
    fontSize: 28px
    fontWeight: '500'
    lineHeight: 34px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Space Grotesk
    fontSize: 28px
    fontWeight: '500'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Space Grotesk
    fontSize: 20px
    fontWeight: '500'
    lineHeight: 28px
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Inter
    fontSize: 17px
    fontWeight: '400'
    lineHeight: 28px
    letterSpacing: -0.005em
  body-md:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 20px
  label-lg:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 18px
    letterSpacing: 0.01em
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.03em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-desktop: 2.5rem
  margin: 1.25rem
  margin-tablet: 2.5rem
  margin-desktop: 5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
  space-2xl: 4rem
  space-3xl: 6rem
---

## Brand & Style

This design system translates the quiet confidence of contemporary luxury streetwear into a digital flagship. Merging gallery-grade minimalism with editorial curation, the aesthetic rejects the frantic promotional mechanics of mainstream fast-fashion in favor of architectural restraint, deliberate pacing, and elevated material presence.

The target audience consists of discerning collectors and design-literate consumers who evaluate garments as structural design objects. The interface evokes composure, tactile discernment, and permanence. Visual hierarchy is achieved entirely through compositional scale, generous negative space, and disciplined typography rather than heavy graphic embellishment or decorative novelties.

## Colors

The palette operates on the atmospheric logic of a modern art foundation:

- **Canvas (Neutral - `#FAF8F5`):** A warm gallery bone that provides soft warmth without yellowing or cast shadows. Surfaces, cards, and modal containers sit natively on this tint without stark white clashes.
- **Ink (Primary - `#111111`):** Deep carbon black reserved for sharp typographic definition, primary calls to action, and structural framing. Delivers decisive contrast without the harshness of pure `#000000`.
- **Terracotta (Secondary - `#9E4A28`):** A burnished earth tone applied strictly as a functional accent—status flags, key interaction states, active inventory signals, and curated editorial tags. Never used for full-bleed promotional banners.
- **Slate Ash (Tertiary - `#76726D`):** A warm muted gray calibrated for scannable metadata, garment specifications, sizing guides, and subdued interface labels.
- **Architectural Line (Border - `#E6E2DC`):** A whisper-weight neutral rule used sparingly for structural bounding, divider rules, and input outlines.

## Typography

The type system balances industrial geometry with understated legibility. Headings set in Space Grotesk offer architectural, sculptural rhythm through distinct glyph character, while Inter governs body and utilitarian metadata with clarity.

All text must adhere to natural sentence case or measured title case. Heavy, shouting all-caps layouts are prohibited to maintain a serene, high-end editorial demeanor. Generous line heights are strictly enforced to preserve breathing room between descriptive prose and product metrics.

## Layout & Spacing

The layout philosophy follows a responsive fluid grid governed by broad margins and intentional vertical pacing. Interfaces prioritize negative space as an active design component:

- **Desktop (1024px+):** 12-column grid with `5rem` (80px) outer margins, `2.5rem` (40px) gutters, and a vertical section rhythm ranging from `4rem` to `6rem` (64px to 96px). Maximum layout constraints cap at 1600px to avoid stretched visual narratives.
- **Tablet (768px - 1023px):** 8-column grid with `2.5rem` (40px) outer margins and `1.5rem` (24px) gutters.
- **Mobile (Below 768px):** 4-column grid with `1.25rem` (20px) margins and `1rem` (16px) gutters. Product grids collapse into intentional single-column spotlights or staggered asymmetrical pairings rather than compressed twin tiles.

Whitespace around product photography remains sacrosanct: image frames must never crowd typography, and copy modules are strictly limited to concise, high-value editorial phrasing without marketing fluff.

## Elevation & Depth

This design system avoids traditional drop shadows, skeuomorphic bevels, and heavy layered elevations. Dimensionality is achieved purely through **low-contrast outlines** and **monolithic planar overlaps**:

- **Surfaces & Layers:** Modals, side drawers, and checkout slides employ the base `#FAF8F5` surface or a tonal tint `#F2EFE9`, demarcated from underlying canvases by a crisp `1px` stroke in `#E6E2DC`.
- **Shadowless Focus:** Floating headers and sticky buy bars use a subtle optical line separator (`#E6E2DC`) rather than box shadows. When navigation overlays trigger, a muted backdrop opacity (`rgba(17, 17, 17, 0.25)`) is applied without blur effects.
- **Hover & State Shifts:** Micro-interactions emphasize razor-thin border state changes (from `#E6E2DC` to `#111111`) or subtle fill alterations rather than elevated shadow lift.

## Shapes

The shape system adopts a soft, architectural baseline (`roundedness: 1`). Corners maintain an understated 4px (`0.25rem`) radius across basic interactive elements, extending to 8px (`0.5rem`) on larger overlay panels and imagery containers.

This near-square geometry reinforces tailoring precision, sharp drape, and pattern drafting. Full pill radius is restricted exclusively to small status tags and utilitarian swatch selectors to preserve visual balance against straight typographic columns.

## Components

### Buttons
- **Primary:** Solid `#111111` fill, `#FAF8F5` text, 4px border radius. Padding: `14px 28px`. Hover shifts background to a deep warm tint `#2D2D2D` with quiet ease transitions.
- **Secondary / Outline:** Transparent fill, 1px stroke in `#111111`, text in `#111111`.
- **Tertiary / Text:** Borderless, 1px underline positioned with generous spacing (`offset 4px`), styling matches body label tokens.

### Product & Editorial Cards
- **Structure:** Clean canvas surfaces stripped of elevation shadows. Image modules adhere to deliberate aspect ratios (4:5 or 3:4) set inside 4px bounded corner containers.
- **Information Hierarchy:** Product titles rendered in `label-lg`, secondary material descriptions in `body-sm` (`#76726D`), and price markers aligned strictly below in `label-lg` (`#111111`).
- **Interactive State:** Hover invokes an effortless cross-dissolve to secondary lookbook imagery or reveals a discreet quick-size drawer docked to the card's lower boundary.

### Form Inputs & Selectors
- **Input Fields:** Background matches canvas `#FAF8F5`. 1px border in `#E6E2DC`. Focused state crisply transitions to `#111111` without outward glows. Text set in `body-md`.
- **Floating Labels / Metadata:** Always sentence case, styled with `label-sm` in `#76726D`.
- **Checkboxes & Radios:** Minimal 18px geometry, 1px perimeter outline. Selected state fills with `#111111` featuring a white geometric inner point.

### Chips & Badges
- **Editorial Badges:** Subtle pill or 4px geometry with `#F2EFE9` background and `#76726D` typography.
- **Accent Tags (Archive / Limited):** Text tinted in `#9E4A28` paired with an ultra-thin 1px `#9E4A28` stroke.
- **Size & Fit Selectors:** Square grid modules with 1px border (`#E6E2DC`). Active selection inverts to solid `#111111` with `#FAF8F5` text.

### Curated Lists & Specifications
- Horizontal dividers set at 1px `#E6E2DC`. Row padding sits at `1.25rem` vertical spacing. Key labels on the left (`label-md` in `#76726D`) align with right-anchored garment values (`body-md` in `#111111`).