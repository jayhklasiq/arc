---
name: a11y-and-testing
description: Accessibility built in from the start and testing focused on critical paths. Covers semantic HTML, keyboard use, focus, forms, labels, contrast, touch targets, screen reader behavior, and a framework for deciding what to test and how. Use whenever building or reviewing any interactive UI, form, navigation, dialog, or page, and whenever writing, adding, or deciding about tests, even if the user never mentions accessibility or testing.
---

# Accessibility and testing

Accessibility is built into the first draft, not audited at the end. Most of it is correct HTML and a few habits. Testing is deliberate and narrow: cover what would hurt if it broke.

## Accessibility: built in

### Semantic structure

- Use landmarks: `<header>`, `<nav>`, `<main>`, `<footer>`. One `<main>` per page.
- One `<h1>` per page, and headings in order without skipping levels. Choose heading level by structure, then style it with classes.
- Choose the element by behavior. If it goes somewhere, it is a link (`<a>` or `next/link`). If it does something, it is a `<button>`. Never use a `<div onClick>`.
- Add a skip link as the first focusable element on pages with substantial navigation.
- Set `<html lang="...">`.

### Keyboard and focus

- Every interactive element must be reachable and operable by keyboard, in a logical order. Do not use `tabindex` above 0.
- Show a visible `focus-visible` indicator on everything focusable. Never remove an outline without replacing it.
- Dialogs trap focus, close on Escape, and return focus to the trigger. Radix does this correctly, which is a main reason to use it for complex widgets. Do not hand-roll it.
- After a route change or a significant content update, make sure focus or an announcement tells the user something changed.

### Forms

- Every input has a real `<label>` linked with `htmlFor` and `id`. A placeholder is not a label.
- Mark required fields in text, not only with color or an asterisk.
- On error: set `aria-invalid="true"`, link the message with `aria-describedby`, and make errors announced. A summary or message with `role="alert"` works for submit-time errors.
- Use the right `type`, `autocomplete`, and `inputMode` so browsers and assistive tech can help.
- Group related controls in `<fieldset>` with a `<legend>`.

### Images, icons, and media

- Meaningful images have descriptive `alt` text. Decorative images use `alt=""`.
- Icon-only buttons need an accessible name: `aria-label="Close"`. Decorative icons next to text get `aria-hidden="true"`.
- Do not autoplay media with sound. Provide captions for video.

### Color and contrast

- Text needs 4.5:1 contrast against its background (3:1 for large text). Interactive boundaries and meaningful icons need 3:1.
- The muted palette is the risk. Verify `muted-foreground`, placeholder text, disabled states, and borders on inputs, not just primary text.
- Never convey meaning with color alone. Add text, an icon, or a pattern.

### Size and reflow

- Touch targets at least 44px on mobile for primary controls. Use `min-h-11 min-w-11` or enough padding.
- Layout must work at 320px width and at 200% zoom without horizontal scrolling or lost content.
- Use `rem`-based sizing so user font settings are respected.

### Dynamic content

- Announce transient updates (toasts, "Saved", inline validation after submit) with `aria-live="polite"`. Use `role="alert"` only for urgent errors.
- Mark busy regions with `aria-busy="true"` while loading.
- For custom widgets that Radix does not cover, follow the WAI-ARIA Authoring Practices pattern exactly. Wrong ARIA is worse than none.
- Do not override roles and attributes Radix sets.

### Motion

Respect `prefers-reduced-motion`. See `subtle-motion`.

## Testing: critical paths

### What to test

Write tests for things that would hurt if they silently broke:

- Authentication: sign in, sign out, protected routes.
- Money and irreversible actions: checkout, payment, delete.
- The primary create, edit, and submit flows of the product.
- Form validation and submission, including the error states.
- Logic with branching: reducers, pricing, permission checks, formatters with edge cases. Pure functions are cheap and valuable to test.

### What not to test

- Purely presentational components and markup structure.
- Tailwind classes or visual styling.
- Behavior owned by a library (Radix, Next.js).
- Snapshot tests of rendered output. They break constantly and prove little.
- Implementation details such as internal state or which hooks were called.

### How

- **Pure logic** (reducers, validators, utilities): unit test with Vitest. Table-driven cases are fine.
- **Interactive components and forms**: test with Testing Library, querying by role and label (`getByRole`, `getByLabelText`). If a query by role fails, the markup probably has an accessibility problem. That is a useful signal.
- **Whole critical flows**: end-to-end with Playwright, with an axe scan on the key pages.
- **Async Server Components** cannot be rendered by Testing Library in a meaningful way. Extract logic into plain functions to unit test and cover the page through an end-to-end test.
- **Server actions**: extract the core logic into a plain function and unit test it. Verify the wiring through the end-to-end flow.

Check the project's existing test setup first and follow it. If there is none, propose a minimal setup (Vitest plus Testing Library, and Playwright for end-to-end) and ask before installing anything.

See `references/testing.md` for example tests.

## Quick review before finishing

- Can I do every task with the keyboard alone?
- Does every input have a visible label, and do errors link to their fields?
- Does muted text pass contrast?
- Does any control rely on color alone?
- Is there a test for the critical path this change touched?
