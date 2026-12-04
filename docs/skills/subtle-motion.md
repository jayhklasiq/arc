---
name: subtle-motion
description: Rules for subtle, consistent UI motion built with CSS and Tailwind, including transitions on interactive elements, fades for overlays and content swaps, expand and collapse, loading states, durations and easing, and prefers-reduced-motion. Use whenever adding hover or focus effects, transitions, animations, fades, skeletons, or any movement to an interface, and whenever building dialogs, menus, accordions, toasts, or tabs, even if the user does not mention animation.
---

# Subtle motion

Motion in this style is quiet. It confirms that the interface heard you and explains what changed. It never performs. If someone notices the animation, it is probably too much.

## What gets motion

**Yes, by default:**
- Hover, focus, and press feedback on interactive elements (color, background, opacity).
- Fades for UI that appears and disappears: dialogs, popovers, menus, toasts, tooltips.
- Content swaps such as tab panels, and skeleton to content.
- Expand and collapse of disclosures and accordions.

**Not by default:**
- Entrance animations on every section as the page loads or scrolls into view. Blanket fade-slide-up reads as templated. Add scroll-triggered reveals only when asked.
- Parallax, scroll-linked effects, staggered choreography, bouncing, or springy easing.
- Continuous looping animation, other than a small loading indicator.

If one deliberate, orchestrated moment on a page would help (for example a gentle hero fade-in on load), do one and keep the rest still.

## Durations and easing

| Use | Duration | Tailwind |
|---|---|---|
| Color, background, opacity on hover and focus | 150ms | `duration-150` |
| Small state changes, press, toggles | 200ms | `duration-200` |
| Overlays, panels, fades, expand and collapse | 200 to 300ms | `duration-200` or `duration-300` |

- Stay under 400ms for anything a user triggers.
- Ease out for things entering, ease in for things leaving. A single soft ease-out for most transitions keeps the feel consistent.
- Define the ease once in the theme (v4):

```css
@theme {
  --ease-out-soft: cubic-bezier(0.22, 1, 0.36, 1);
}
```

  In v3, add it under `theme.extend.transitionTimingFunction`. Then use `ease-out-soft`.

## Transition only what changes

Name the properties. Never use `transition-all`. It animates properties you did not intend, and it costs performance.

```tsx
// color and background changes
className="transition-colors duration-150 hover:bg-muted"

// opacity fades
className="transition-opacity duration-200 opacity-0 data-[visible=true]:opacity-100"

// small movement
className="transition-transform duration-200 active:scale-[0.98]"
```

Animate `opacity`, `transform`, and colors. Avoid animating `width`, `height`, `top`, `left`, `margin`, or `padding`, which force layout on every frame.

## Patterns

**Overlays (dialog, popover, menu, tooltip) with Radix.** Radix exposes `data-state="open|closed"`. Pair it with a fade, and a very small scale for popovers:

```tsx
className="
  data-[state=open]:animate-in data-[state=open]:fade-in-0
  data-[state=closed]:animate-out data-[state=closed]:fade-out-0
  duration-200
"
```

These classes come from `tw-animate-css` (Tailwind v4) or `tailwindcss-animate` (v3), which shadcn-style projects usually include. Check `package.json`. If neither is installed, define a short keyframe in the global CSS instead of adding a dependency.

**Expand and collapse without animating height.** Transition grid rows:

```tsx
<div
  className={cn(
    "grid transition-[grid-template-rows] duration-300 ease-out-soft",
    open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
  )}
>
  <div className="overflow-hidden">{children}</div>
</div>
```

For Radix Accordion or Collapsible, use the `--radix-accordion-content-height` or `--radix-collapsible-content-height` variable in a keyframe instead.

**Buttons and links.** Color or background shifts at 150ms. A press state of `active:scale-[0.98]` is optional and should be consistent across all buttons or absent from all of them.

**Skeletons.** Use `animate-pulse` on muted blocks that match the final layout. Keep the pulse gentle. Do not combine a skeleton and a spinner.

**Spinners.** Only for small inline pending states, such as inside a submit button. Prefer changing the label ("Saving…") with a disabled state.

**Toasts.** Fade in and out with a short vertical offset of 4 to 8px at most.

## Reduced motion

Respecting `prefers-reduced-motion` is part of done.

- Add a global fallback in the base stylesheet:

```css
@media (prefers-reduced-motion: reduce) {
  *,
  ::before,
  ::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

- For specific elements, use `motion-reduce:transition-none` or `motion-safe:` to opt into movement.
- Keep the information, drop the movement. A color change that confirms hover is fine. A slide that carries information must have a non-animated equivalent.

## When CSS is not enough

CSS covers almost everything above. Reach for a JavaScript animation library (Motion, formerly Framer Motion) only when CSS cannot do the job: exit animations for elements removed from the tree, shared layout transitions between routes or lists, or gesture-driven interactions. When you do, tell the user why, add it once, and keep the same durations and easing so it matches the rest of the interface.

## Quick review

- Every interactive element has a transition on its hover and focus change.
- No `transition-all`.
- Nothing animates layout properties.
- Overlays fade rather than pop.
- Reduced motion is handled.
- Remove any animation you cannot justify in one sentence.
