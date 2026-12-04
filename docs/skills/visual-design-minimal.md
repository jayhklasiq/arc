---
name: visual-design-minimal
description: Visual design principles for a minimal, clean, whitespace-forward style with a muted palette of two or three supporting colors. Covers spacing, typography, color roles, surfaces, layout, copy tone, and a self-critique pass. Use whenever building, restyling, or reviewing the look of any web page, landing page, dashboard, form, or component, and whenever the user asks for something to "look good", "feel clean", or be "designed", even if they never mention design principles.
---

# Visual design: minimal and clean

The aesthetic is quiet and confident. Whitespace is the main design material, type carries the hierarchy, and color appears in small, purposeful doses. The goal is an interface that feels calm and obvious to use.

## Design plan first

Before writing UI code for a new page or feature, write a plan in a few lines:

- **Color:** the neutrals plus the 2 or 3 supporting colors, referenced as tokens (see `tailwind-styling`).
- **Type:** the family, and the sizes used for the heading, body, and small text.
- **Layout:** a sentence or a small ASCII sketch. Decide the alignment (left-aligned by default).
- **The one quiet distinctive thing:** a well-set headline, a considered grid, a single accent moment. Spend the personality in one place and keep everything around it disciplined.

Then check the plan against the brief. If it is the layout you would produce for any similar page, adjust something so it fits this subject. Derive the palette from the project or brand rather than reaching for the same stock combination every time.

## Spacing and rhythm

Space communicates grouping. Be generous, and be consistent.

- Use Tailwind's scale in multiples of 4 and 8 (`gap-2`, `gap-4`, `gap-6`, `gap-8`, `gap-12`, `gap-16`, `gap-24`).
- Section padding: `py-16 md:py-24 lg:py-32`. Err toward more.
- Page container: `mx-auto w-full max-w-6xl px-6 md:px-8`. Use a narrower `max-w-3xl` for focused flows like forms and articles.
- Reading text: cap line length at `max-w-prose` or about 65 to 75 characters.
- Tight spacing for things that belong together, large spacing between things that do not. If two gaps look the same but mean different things, the layout is ambiguous.

**Grouping ladder.** Group things by proximity first. If that is not enough, add whitespace, then a hairline divider, then a border or surface. Move down the ladder only when the step above fails. This is why a minimal layout rarely needs cards.

## Typography

- One typeface family. A second is only justified when it has a clear distinct role (for example a serif for long-form reading). Load with `next/font`.
- Keep a small scale and reuse it:
  - Body: `text-base leading-7`
  - Secondary: `text-sm text-muted-foreground`
  - H1: `text-4xl md:text-6xl font-semibold tracking-tight`
  - H2: `text-2xl md:text-3xl font-semibold tracking-tight`
  - H3: `text-lg font-medium`
- At most three weights: 400, 500, 600. Tighten tracking on large headings, leave body tracking alone.
- Sentence case everywhere. Avoid tracked-out ALL-CAPS labels above every heading, and avoid decorating one word of a headline with a different color or italics.

## Color

Use color as a small signal against a calm neutral field.

- **Neutral roles:** `background`, `muted` (subtle surface), `border`, `foreground`, `muted-foreground`.
- **Supporting colors:** one `primary` for the main action and focus, plus one or two more (for example `accent` and `highlight`) with distinct jobs such as selected states, tags, links, charts, or status.
- Keep supporting colors desaturated. In OKLCH, chroma around 0.04 to 0.09 stays muted.
- Roughly 90% of any screen should be neutral. If color is everywhere, nothing is emphasized.
- Muted palettes tend to fail contrast on secondary text. Check that `muted-foreground` on `background` reaches 4.5:1, and that UI borders and icons that carry meaning reach 3:1.
- Color never carries meaning alone. Pair status colors with text or an icon.
- Reference tokens, not raw values. Never write a hex code or a raw palette class like `bg-slate-200` for brand-level color inside a component.

## Surfaces and shape

- Prefer a 1px low-contrast border (`border border-border`) over shadows.
- Shadows are for layers that float above the page: popovers, menus, dialogs. Use `shadow-sm` at most for resting elements.
- Two radii at most: `rounded-md` for controls, `rounded-xl` for containers. Do not mix more.
- Avoid chopping a page into identical rounded cards. Use the grouping ladder.

## Layout

- Left-align text by default. Center only short hero copy and empty states.
- Build mobile first and verify at 375px wide.
- Align to a clear grid. Asymmetric two-column layouts (a narrow label column, a wide content column) often feel more considered than centered stacks.
- Let a page breathe at the top: generous space above the first heading.

## Component feel

- **Buttons:** one primary per view. `h-10 px-4 text-sm font-medium rounded-md`. Secondary is outline or ghost.
- **Inputs:** `h-10`, 1px border, clear `focus-visible` ring, label above the field.
- **Tables:** no zebra striping. Hairline row dividers, generous row height, right-align numbers.
- **Icons:** `lucide-react`, `size-4` or `size-5`, inheriting `currentColor`. Never emoji as icons.
- **Empty states:** one plain sentence and one action.

## Copy

Words are part of the design. Write in plain, specific, sentence-case language.

- Buttons say what will happen: "Save changes", not "Submit".
- Keep names consistent through a flow. The "Publish" button leads to a "Published" confirmation.
- Errors say what went wrong and how to fix it, without apologizing.
- Skip filler like "Welcome to" and exclamation marks.

## Patterns to avoid

These read as templated and fight the minimal direction: gradient washes, glows, glassmorphism, shadows on everything, every section wrapped in a card, centered everything, a big number plus gradient as the default hero, more than three colors, and fade-slide-up entrance on every section.

## Self-critique pass

Before finishing, do each of these:

1. **Remove one thing.** Find one element or decoration that could go and take it out.
2. **Squint test.** Blur your eyes at the layout. The hierarchy should still be clear.
3. **Check the narrow case.** Review at 375px and at 200% zoom.
4. **Check the muted text contrast.** Secondary text is where minimal designs most often fail.
