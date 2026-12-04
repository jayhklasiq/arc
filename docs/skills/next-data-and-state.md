---
name: next-data-and-state
description: How to handle data and state in Next.js App Router apps with a server-first approach. Covers fetching in Server Components, server actions for mutations, forms with useActionState and useOptimistic, URL state, and client state with useState, useReducer, and Context. Use whenever loading data, submitting or mutating anything, building a form, managing filters or tabs, sharing state between components, or deciding where state should live, even if the user just says "make this interactive" or "save this".
---

# Data and state (server first)

Keep state as close to the server and the URL as possible. Each layer of client state adds code, re-renders, and bugs, so only move down the ladder when the layer above cannot do the job.

## The state ladder

Work through these in order and stop at the first one that fits.

1. **Derive it.** If it can be computed from props or server data during render, compute it. Do not store it.
2. **Server.** Data that comes from a database or API is fetched in a Server Component. Mutations are server actions.
3. **URL.** Filters, sort order, pagination, search text, and the active tab belong in `searchParams`. They are shareable, bookmarkable, and survive refresh.
4. **`useState`** in the smallest client component that needs it. Open/closed, hover, a controlled input.
5. **`useReducer`** when several pieces of state change together or the transitions have names (added, removed, cleared).
6. **Context** when client state must be read by distant components in one subtree. Keep each context small and single-purpose.

No state libraries (Zustand, Redux, Jotai, TanStack Query, SWR) unless the user asks. If Context and reducers start to hurt, for example because of re-render performance or deeply tangled state, say so plainly and propose a specific alternative instead of switching silently.

## Fetching on the server

- Fetch directly in async Server Components. No API route is needed for data the page itself renders.
- Start independent requests together to avoid waterfalls:

```tsx
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [project, members] = await Promise.all([getProject(id), getMembers(id)]);
  return <ProjectView project={project} members={members} />;
}
```

- Wrap slow, non-critical sections in `<Suspense>` so the rest of the page streams in. Give the fallback the same dimensions as the content.
- Check the Next.js version before making caching decisions. Defaults changed between versions (fetch caching, `use cache`, dynamic APIs like `params` and `searchParams` becoming promises). Be explicit about caching intent rather than relying on defaults.
- Keep data access in `lib/` or `server/` functions marked `import "server-only"`, not inline in components that grow large.

## URL state

Read `searchParams` in the Server Component and pass the values down. Update the URL from a small client component with `useRouter` and `useSearchParams`, or with a plain `<Link>` or GET `<form>` when no client JavaScript is needed.

```tsx
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status = "all" } = await searchParams;
  const projects = await getProjects({ status });
  return <ProjectList projects={projects} status={status} />;
}
```

Debounce text search before it writes to the URL.

## Mutations: server actions

Co-locate actions in an `actions.ts` file next to the route. Treat every action as a public endpoint.

```ts
// app/(app)/projects/actions.ts
"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";

const schema = z.object({ name: z.string().min(1, "Enter a name").max(80) });

export type ActionState =
  | { ok: true }
  | { ok: false; errors: Partial<Record<string, string[]>> }
  | null;

export async function createProject(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser(); // check auth inside every action
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    // Zod 4: z.flattenError(parsed.error).fieldErrors
    return { ok: false, errors: parsed.error.flatten().fieldErrors };
  }
  await db.project.create({ data: { ...parsed.data, ownerId: user.id } });
  revalidatePath("/projects");
  return { ok: true };
}
```

Rules:

- Validate input on the server with a schema (Zod by default, or whatever the project already uses). The client cannot be trusted.
- Check authentication and authorization inside the action itself.
- Return a typed result object for expected failures such as validation. Throw only for unexpected errors so `error.tsx` can catch them.
- Call `revalidatePath` or `revalidateTag` after a successful mutation so the UI reflects it.
- Use `redirect()` after creating something that has its own page. Call it outside any `try/catch`, because it works by throwing.

## Forms

Use a real `<form action={...}>`. It works before JavaScript loads and keeps the markup honest.

```tsx
"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { createProject, type ActionState } from "./actions";

export function CreateProjectForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(createProject, null);
  const nameError = state?.ok === false ? state.errors.name?.[0] : undefined;

  return (
    <form action={action} className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="name" className="text-sm font-medium">
          Project name
        </label>
        <input
          id="name"
          name="name"
          required
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? "name-error" : undefined}
          className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        {nameError && (
          <p id="name-error" className="text-sm text-destructive">
            {nameError}
          </p>
        )}
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Creating…" : "Create project"}
      </Button>
    </form>
  );
}
```

- Show field errors next to the field and link them with `aria-describedby`.
- Use `useFormStatus` inside a nested submit button component when the button lives apart from the form hook.
- Use `useOptimistic` when instant feedback matters and failure is unlikely, such as toggling a favorite or adding to a list. Roll back by letting the real server result replace the optimistic value.
- Keep the user's input on validation failure. Do not clear the form.

## Client state with Context and a reducer

Use this when state is shared across a client subtree and the transitions are meaningful. Keep the reducer pure and in its own file so it can be tested without React.

```ts
// components/cart/cart-reducer.ts
export type Item = { id: string; name: string; qty: number };
export type State = { items: Item[] };
export type Action =
  | { type: "added"; item: Item }
  | { type: "removed"; id: string }
  | { type: "cleared" };

export function cartReducer(state: State, action: Action): State {
  switch (action.type) {
    case "added": {
      const existing = state.items.find((i) => i.id === action.item.id);
      if (existing) {
        return {
          items: state.items.map((i) =>
            i.id === existing.id ? { ...i, qty: i.qty + action.item.qty } : i,
          ),
        };
      }
      return { items: [...state.items, action.item] };
    }
    case "removed":
      return { items: state.items.filter((i) => i.id !== action.id) };
    case "cleared":
      return { items: [] };
  }
}
```

```tsx
// components/cart/cart-context.tsx
"use client";

import { createContext, useContext, useReducer, type Dispatch } from "react";
import { cartReducer, type Action, type Item, type State } from "./cart-reducer";

const StateContext = createContext<State | null>(null);
const DispatchContext = createContext<Dispatch<Action> | null>(null);

export function CartProvider({
  children,
  initialItems = [],
}: {
  children: React.ReactNode;
  initialItems?: Item[];
}) {
  const [state, dispatch] = useReducer(cartReducer, { items: initialItems });
  return (
    <StateContext.Provider value={state}>
      <DispatchContext.Provider value={dispatch}>{children}</DispatchContext.Provider>
    </StateContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(StateContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}

export function useCartDispatch() {
  const ctx = useContext(DispatchContext);
  if (!ctx) throw new Error("useCartDispatch must be used within CartProvider");
  return ctx;
}
```

Why the pattern looks like this:

- **Separate state and dispatch contexts.** Components that only dispatch do not re-render when state changes.
- **Hooks that throw outside the provider** turn a confusing `null` into a clear error.
- **Action names are past-tense events** (`added`, `removed`), which describe what happened and read well in the reducer.
- **Discriminated union actions** give exhaustive checking in the `switch`.
- **The provider is a client component that accepts `children`**, so it can wrap server-rendered content. Mount it as low in the tree as the consumers allow, not automatically at the root.
- **One concern per context.** Do not build a single global "AppContext". Split by feature.

React 19 allows rendering `<StateContext value={...}>` directly. `.Provider` works on both 18 and 19.

## Loading and error states

- Route-level: `loading.tsx` and `error.tsx`.
- Inline: a pending label on the submit button, a skeleton for loading regions.
- Transient confirmations ("Saved") use a toast or a polite live region. Do not use `alert()`.
- Network or server failures show what happened and offer a retry.
