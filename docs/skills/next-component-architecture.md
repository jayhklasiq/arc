---
name: next-component-architecture
description: How to structure Next.js App Router and React code, including Server vs Client Component boundaries, component anatomy and composition, folder structure, naming, import order, pragmatic TypeScript conventions, and when to hand-roll a component versus use Radix primitives. Use whenever creating or refactoring components, pages, layouts, routes, or hooks, deciding where code should live, or adding "use client", even if the user only says "build me a page" or "add a component".
---

# Component architecture (Next.js + React + TypeScript)

## Server and client boundaries

Components are Server Components by default. Each `"use client"` adds JavaScript to the bundle, so add it deliberately.

- Add `"use client"` only when the component needs state, effects, event handlers, browser APIs, or a client-only library.
- Put the boundary at the smallest leaf. A page that has one interactive button should be a Server Component that renders a small client `<Button>`, not a client page.
- A client component can render server-rendered content passed as `children` or other props. Use this to keep large trees on the server:

```tsx
// components/projects/filter-panel.tsx
"use client";

import { useState } from "react";

export function FilterPanel({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <button onClick={() => setOpen((o) => !o)}>Filters</button>
      {open && children}
    </section>
  );
}
```

- Do not import a Server Component into a client file. Pass it down as `children`.
- Mark server-only modules (database access, secrets) with `import "server-only"`.

## Component anatomy

- One component per file for anything non-trivial. Tiny private helpers can share a file.
- Use named exports. Default exports are only for files Next.js requires them in: `page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`.
- Declare props as a `type Props` just above the component. Extend native element props when wrapping an element: `React.ComponentProps<"button">`.
- Accept `className` on reusable components and merge it last with `cn()`, so callers can adjust without a new prop.
- Prefer composition over configuration. If a component is growing boolean props, switch to `children` and slots, or to a compound pattern (`<Card><Card.Header/>...</Card>`).
- Variants go in a small `cva` map rather than nested ternaries:

```tsx
// components/ui/button.tsx
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const button = cva(
  "inline-flex h-10 items-center justify-center rounded-md px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-primary/90",
        outline: "border border-border bg-transparent hover:bg-muted",
        ghost: "hover:bg-muted",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);

type Props = React.ComponentProps<"button"> & VariantProps<typeof button>;

export function Button({ variant, className, ...props }: Props) {
  return <button className={cn(button({ variant }), className)} {...props} />;
}
```

React 19 passes `ref` as a normal prop. On React 18, wrap in `forwardRef` when a ref needs to reach the element.

## Hand-roll or use Radix

Complexity decides. The cost of getting focus, keyboard, and screen reader behavior wrong is high, and it is hard to see until someone depends on it.

**Hand-roll when the behavior is native or trivial:**
Button, link, input, textarea, checkbox and radio (styled native inputs), badge, card, separator, avatar, skeleton, simple disclosure (`<details>` and `<summary>`), table, alert.

**Use Radix primitives when the behavior is complex:**
Dialog, AlertDialog, DropdownMenu, ContextMenu, Popover, Select, Combobox, Tabs, Tooltip, Toast, NavigationMenu, Slider, and anything involving focus trapping, positioning, typeahead, roving tabindex, or collision handling.

Rules for either path:

- Never hand-roll a focus trap, a positioned popover, or menu keyboard navigation.
- Wrap each Radix primitive once in `components/ui/` and style it there. Features import the wrapper, never Radix directly. Styling then lives in one place.
- Do not override the roles and ARIA attributes Radix supplies.
- If the project already uses shadcn/ui, add components through its conventions instead of writing parallel ones.
- Use native elements first when they do the job: `<dialog>` for simple modals, `<details>` for accordions, `<button>` for actions, `<a>` or `next/link` for navigation.

## Project structure

Follow the existing structure if there is one. For a new project, default to this:

```
app/
  (marketing)/             route groups for layout boundaries
  (app)/
    projects/
      page.tsx
      actions.ts           server actions for this route
      _components/         used only by this route
  layout.tsx
components/
  ui/                      design-system primitives (button, input, dialog)
  projects/                feature components shared across routes
lib/
  utils.ts                 cn() and small helpers
  db.ts, auth.ts           server-only infrastructure
hooks/
  use-media-query.ts
```

- Co-locate by default. A component used by one route lives in that route's `_components/`. Promote it to `components/<feature>/` when a second route needs it, and to `components/ui/` when it is a generic primitive.
- Do not create barrel `index.ts` files. Import from the file directly.

## Naming

- Files and folders: `kebab-case` (`filter-panel.tsx`).
- Components and types: `PascalCase`.
- Hooks: `useThing`, in `use-thing.ts`.
- Booleans: `isOpen`, `hasError`, `canEdit`.
- Event props: `onSelect`. Handlers inside the component: `handleSelect`.
- Constants that are truly fixed: `UPPER_SNAKE_CASE`.

## Effects and hooks

- Avoid `useEffect` for derived values and for data fetching. Compute during render, or fetch on the server.
- Reserve effects for synchronizing with something outside React: subscriptions, timers, imperative browser APIs.
- Extract a custom hook when logic repeats or grows past roughly 15 lines and has a clear name.

## Loading, errors, and metadata

- Add `loading.tsx` or a `<Suspense>` fallback around slow data. Make skeletons match the real layout dimensions so the page does not shift.
- Add `error.tsx` at meaningful route boundaries. Error copy says what happened and what to do next.
- Use `generateMetadata` or the `metadata` export for titles and descriptions on every route.
- Use `next/image`, `next/font`, and `next/link` instead of raw `<img>`, `@import` fonts, and `<a>` for internal links.

## TypeScript: pragmatic

Types exist to catch real mistakes and help autocomplete. They should not slow down shipping.

**Do:**
- Annotate component props and exported function signatures when the return type is not obvious.
- Let inference handle local variables.
- Use discriminated unions for reducer actions and for action results (`{ ok: true } | { ok: false; error: string }`).
- Use `import type` for type-only imports.
- Prefer `type` aliases. Use `interface` only when you need extension or declaration merging.
- Prefer `unknown` over `any` when the cost is one line.

**Loosen when strictness only costs time:**
- A type assertion (`as`) at an untyped boundary, such as parsed JSON or a third-party value, is fine. Add a short comment on why.
- Use `// @ts-expect-error` with a reason instead of `@ts-ignore`, and only for a specific line.
- Do not contort generics or write type-level gymnastics to avoid one cast.
- Do not block a task on perfect typing of a throwaway prototype.

**Do not:**
- Leave props implicitly `any`.
- Silence errors file-wide or turn off strict checks.

## Imports and style

- Use the `@/` path alias for anything outside the current folder tree. Use relative imports for siblings.
- Order: React and Next, third-party packages, `@/` imports, relative imports.
- Follow the project's Prettier and ESLint config for formatting. Do not impose your own preferences on semicolons, quotes, or line width.
- Comments explain why, not what. Remove commented-out code.

## Dependencies

Before adding a package, ask whether native HTML, Tailwind, Radix, or an existing dependency already covers it. A small footprint is part of the minimal philosophy. When a new dependency is justified, say so and why.
