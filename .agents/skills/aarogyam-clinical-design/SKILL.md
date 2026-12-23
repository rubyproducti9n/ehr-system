---
name: aarogyam-clinical-design
description: My Aarogyam design system (ivory paper, cypress green, brass accent, Fraunces + Instrument Sans + IBM Plex Mono). Use ONLY when the user explicitly names it, for example "use the Aarogyam design skill" or "apply aarogyam-clinical-design". Never trigger automatically for general UI, healthcare, or frontend requests.
---

# Aarogyam Clinical Design

## Activation rule

Apply this skill ONLY when the user's prompt explicitly asks for it by name or by clear phrase ("use the Aarogyam design", "apply the aarogyam-clinical-design skill", "match the My Aarogyam style"). Do not apply it because the task mentions healthcare, EHR, hospitals, landing pages, forms, or redesigns. If the request is ambiguous, ask once whether to use this skill rather than assuming.

When active, follow every section below. Do not mix in other design skills or default styles.

## Intent

A calm, premium medical product. Think private hospital annual report meets modern software. It must never look like a generic dark-navy and neon AI SaaS template.

## Color tokens

Define as CSS variables (or the Tailwind theme).

| Token | Value | Use |
|---|---|---|
| --paper | #F7F4EE | Page background |
| --paper-2 | #EFEAE0 | Alternate section background |
| --surface | #FFFFFF | Cards, inputs |
| --ink | #10231F | Primary text |
| --ink-2 | #4A5A55 | Secondary text |
| --ink-3 | #7B8884 | Muted text, captions |
| --cypress | #0F3D3A | Brand, primary buttons, the one dark band |
| --cypress-hover | #0B2F2D | Primary hover |
| --sage | #DCE8E1 | Soft tint for badges and highlights |
| --brass | #B58A3E | Single accent: rules, markers, large numerals only |
| --brass-text | #8A6425 | Brass when used for small text |
| --line | #D9D3C5 | Hairline borders |
| --success | #2F7D5B | Success states |
| --danger | #B3402F | Error states |

Rules:
- No neon. No pure black or pure white on large areas.
- The only gradient allowed is one very faint radial tint (paper to paper-2) in the hero.
- Exactly one dark section per page (cypress background, paper text).
- Never use color as the only signal. Pair it with text.
- WCAG AA: 4.5:1 body text, 3:1 large text and UI graphics.

## Typography (exactly three families)

- **Fraunces**: display only (H1 to H3, large numerals). Weight 400 to 500, letter-spacing -0.02em. Italic Fraunces may emphasize one word in a heading.
- **Instrument Sans**: body, nav, buttons, labels, form text. Weights 400, 500, 600.
- **IBM Plex Mono**: data only (dosages, IDs, timestamps, prescription numbers, small data tags). Never for section eyebrows.

Scale: H1 clamp(2.75rem, 5.5vw, 5rem) / 1.02; H2 clamp(2rem, 3.6vw, 3.25rem) / 1.08; H3 1.5rem; body 1.0625rem / 1.65; small 0.875rem. Paragraph max width 66ch. Headings use `text-wrap: balance`, paragraphs `text-wrap: pretty`. Load only the weights used, `font-display: swap`.

## Layout and shape

- 8px spacing scale. Section padding clamp(4.5rem, 9vw, 8rem).
- Container max 1200px; side padding 24px mobile, 40px desktop.
- Prefer asymmetric 7/5 or 5/7 grids. Center only for the final CTA.
- Radius: 6px buttons and inputs, 12px cards. No pill buttons. Nothing above 12px.
- Borders: 1px solid var(--line).
- One shadow only: `0 1px 2px rgba(16,35,31,.06), 0 8px 24px rgba(16,35,31,.06)`. No glow.

## Components

- **Button primary**: cypress fill, paper text, 6px radius. **Secondary**: transparent, 1px ink border. **Text link**: animated 1px underline.
- **Eyebrow**: Instrument Sans 0.75rem, uppercase, letter-spacing .12em, ink-3, preceded by a 24px brass rule.
- **Badge**: sage background, ink text, 12px (for example "Beta").
- **Card**: surface background, 1px line border, 12px radius. Use sparingly; prefer hairline-divided lists.
- **Inputs**: 48px height, visible label above (never placeholder-only), 6px radius, 1px line border, surface background, inline validation messages below the field.
- **Focus**: 2px cypress outline with 3px offset on every interactive element.
- **Motion**: hover transitions 160ms ease-out; scroll-in fade plus 12px rise, 500ms, once. Respect `prefers-reduced-motion`. Nothing bouncing, floating or glowing.

## Icons

- Source: the SVG set in `src/assets/icons/` (Material Symbols, weight 300). Use one `<Icon name size />` component, `fill="currentColor"`, sizes 20 / 24 / 32 only.
- Decorative icons get `aria-hidden="true"`. Icon-only buttons get an `aria-label`.
- Icons sit bare next to text: no tinted circles or squares, no glow, no shadow, no gradient.
- Do not add icons that were not requested. Do not use emojis anywhere.
- The "What it does" features section has NO icons.
- If a requested icon file is missing, stop and ask. Never substitute another icon.

## Copy rules

- Plain, concrete clinical language. Avoid filler such as "seamless", "supercharge", "revolutionize", "effortless", "unlock".
- Never invent certifications, compliance badges, statistics or customer claims. Leave a marked TODO for anything the owner must confirm.
- Use clearly fictional sample data in mockups.

## Confidentiality (hard rule)

The "Developer" role is confidential and must never appear in any public-facing content: copy, tables, meta tags, alt text, aria-labels, comments, placeholder data. Public roles are Super Admin, Doctor and Receptionist only. Do not touch internal auth logic, role constants, database rules or route guards, and flag any public exposure of the developer role instead of silently fixing it.

## Accessibility baseline

Skip-to-content link, semantic landmarks, one H1 per page, no skipped heading levels, visible focus rings, tap targets of at least 44px, no horizontal scroll from 360px up, keyboard-operable everything.

## Hard no list

- Dark navy plus neon blue or green palettes
- Pill buttons, radius above 12px, glow effects, gradient backgrounds
- Monospace section eyebrows
- Identical icon-in-circle rows
- More than three font families
- Emojis, or badges and icons inside headlines
- Exposing the Developer role

## Pre-delivery checklist

1. Only the three fonts and used weights load.
2. No hard-coded colors outside tokens.
3. No radius above 12px, no pills, no stray gradients or shadows.
4. Contrast verified, including brass usage and text on the cypress band.
5. Checked at 360, 768, 1280 and 1920px.
6. Search for "developer" in public copy returns zero hits.
7. Copy scanned for filler and invented claims.
8. Report what changed and anything needing the owner's decision.
