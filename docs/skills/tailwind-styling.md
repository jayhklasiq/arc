---
name: tailwind-styling
description: Conventions for styling with Tailwind CSS, including semantic design tokens as CSS variables, theming and dark mode, the cn() helper, class discipline, responsive and state variants, and focus styles. Covers both Tailwind v3 and v4. Use whenever writing or editing Tailwind classes, setting up or changing a theme or color palette, adding dark mode, making something responsive, or styling a component, even if the user does not mention Tailwind by name.
---

# Tailwind styling

## Check the version first

Look at `package.json` and the global CSS file before writing anything.

- **Tailwind v4:** configuration lives in CSS (`@import "tailwindcss"` and `@theme`). There is usually no `tailwind.config.js`.
- **Tailwind v3:** configuration lives in `tailwind.config.ts`, with CSS variables mapped under `theme.extend.colors`.

Use whichever the project uses. Never introduce a second configuration style.

## Semantic tokens

Components refer to roles (`bg-background`, `text-muted-foreground`, `border-border`, `bg-primary`), not raw palette values (`bg-slate-100`). This keeps the palette in one place, makes retheming a single-file change, and gives dark mode for free.

Starter tokens for v4. These values are placeholders for a muted palette with one primary and two supporting colors. Replace them with the project's real palette and verify contrast.

```css
@import "tailwindcss";

:root {
  --background: oklch(0.985 0.002 250);
  --foreground: oklch(0.21 0.01 250);
  --muted: oklch(0.96 0.003 250);
  --muted-foreground: oklch(0.5 0.01 250);
  --border: oklch(0.92 0.004 250);

  --primary: oklch(0.45 0.07 250);        /* slate blue: main action, focus */
  --primary-foreground: oklch(0.985 0 0);
  --accent: oklch(0.62 0.06 150);         /* sage: selected, positive */
  --highlight: oklch(0.8 0.05 85);        /* sand: marks, tags */
  --destructive: oklch(0.55 0.14 25);     /* muted red: errors, deletion */
  --ring: var(--primary);
}

.dark {
  --background: oklch(0.18 0.005 250);
  --foreground: oklch(0.96 0.003 250);
  --muted: oklch(0.23 0.005 250);
  --muted-foreground: oklch(0.7 0.01 250);
  --border: oklch(0.3 0.006 250);
  --primary: oklch(0.7 0.08 250);
  --primary-foreground: oklch(0.18 0.005 250);
  --accent: oklch(0.7 0.07 150);
  --highlight: oklch(0.75 0.06 85);
  --destructive: oklch(0.68 0.14 25);
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-border: var(--border);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-accent: var(--accent);
  --color-highlight: var(--highlight);
  --color-destructive: var(--destructive);
  --color-ring: var(--ring);
}
```

For v3, keep the same CSS variables in the global stylesheet and map them in `tailwind.config.ts`, for example `background: "oklch(var(--background) / <alpha-value>)"` with the variables stored as channel values, or follow whatever mapping the project already uses.

Rules:

- No hex codes or raw palette colors for brand-level color in components.
- Destructive color is a functional color on top of the supporting palette. Keep it muted and always pair it with text.
- Add a new token when a role is genuinely new, not to fix one-off styling.
- Use the opacity modifier (`bg-primary/90`) for hover and subtle variants rather than inventing near-duplicate tokens.

## Dark mode

Because components use semantic tokens, they rarely need `dark:` variants. Redefine tokens under `.dark` (or the project's selector) and let components follow. Reach for an explicit `dark:` class only for the rare case a token cannot express, such as an image treatment.

If the project uses `next-themes`, keep its attribute setting and the Tailwind dark variant in agreement.

## Class discipline

- **Ordering:** let `prettier-plugin-tailwindcss` sort classes. Do not hand-sort. If the plugin is missing, suggest it.
- **`cn()` helper** in `lib/utils.ts`, built from `clsx` and `tailwind-merge`:

```ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

  Use it for any conditional or merged class string. Accept `className` on reusable components and pass it to `cn()` last.
- **Avoid arbitrary values** like `w-[327px]` or `text-[13px]`. Use the scale. If the same arbitrary value appears twice, promote it to a token. Arbitrary values are fine for genuinely one-off things such as `grid-rows-[0fr]`.
- **Avoid `@apply`** in component styles. Extract a React component instead. It is acceptable in the global stylesheet for base element styles and rich-text content.
- **No inline `style`** except for dynamic values. For those, set a CSS variable inline and consume it in a class: `style={{ "--progress": `${n}%` } as React.CSSProperties}` with `w-(--progress)` in v4.
- **Do not build class names dynamically** with string interpolation (`` `text-${color}-500` ``). Tailwind cannot detect them. Map to complete class strings.

## Spacing and sizing

- Stay on the 4/8 scale. Prefer `gap-*` and `space-y-*` for rhythm between siblings over margins on individual children.
- Use `size-*` when width and height match.
- Use `max-w-*` for line length and container width, and `min-h-*` rather than fixed heights for content areas.
- Use `rem`-based scale utilities so text respects user font size settings. Avoid `px` font sizes.

## Responsive design

- Mobile first: write the base for small screens, then add `sm:`, `md:`, `lg:` to enhance.
- Prefer `grid` and `flex` with wrapping over per-breakpoint rewrites when possible, for example `grid grid-cols-[repeat(auto-fit,minmax(16rem,1fr))] gap-6`.
- Use container queries (`@container` and `@md:` in v4) for components that appear in layouts of different widths.
- Scale hero type with breakpoints (`text-4xl md:text-6xl`) rather than ad hoc sizes.
- Test at 375px and at 1280px.

## State variants

- Always provide `hover:`, `focus-visible:`, and `disabled:` states on interactive elements. Use `focus-visible:` rather than `focus:` so mouse users do not get rings on click.
- Standard focus ring: `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background`.
- Style by state attribute instead of conditional classes where possible: `aria-expanded:`, `aria-selected:`, `data-[state=open]:`, `data-[disabled]:`. This works well with Radix.
- Use `group` and `peer` for parent-driven and sibling-driven styling.

## Quick review before finishing

- No hardcoded colors or stray arbitrary values.
- Every interactive element has a visible `focus-visible` style.
- Nothing overflows horizontally at 375px.
- Dark mode, if enabled, still reads correctly because tokens are used throughout.
