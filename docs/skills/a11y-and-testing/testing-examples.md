# Testing examples

Starter patterns for the critical-path testing approach. Adapt names and imports to the project, and follow the project's existing test conventions if they differ.

## Contents

- Reducer unit test (Vitest)
- Form test (Testing Library)
- Critical flow and accessibility scan (Playwright)
- Setup notes

## Reducer unit test (Vitest)

Pure logic is the cheapest and most valuable thing to test. Table-driven cases keep the file short.

```ts
// components/cart/cart-reducer.test.ts
import { describe, expect, it } from "vitest";
import { cartReducer, type State } from "./cart-reducer";

const empty: State = { items: [] };
const apple = { id: "apple", name: "Apple", qty: 1 };

describe("cartReducer", () => {
  it("adds a new item", () => {
    expect(cartReducer(empty, { type: "added", item: apple }).items).toEqual([apple]);
  });

  it("increases quantity when the item already exists", () => {
    const state = cartReducer(empty, { type: "added", item: apple });
    const next = cartReducer(state, { type: "added", item: { ...apple, qty: 2 } });
    expect(next.items).toEqual([{ ...apple, qty: 3 }]);
  });

  it("removes an item by id", () => {
    const state = cartReducer(empty, { type: "added", item: apple });
    expect(cartReducer(state, { type: "removed", id: "apple" }).items).toEqual([]);
  });

  it("clears everything", () => {
    const state = cartReducer(empty, { type: "added", item: apple });
    expect(cartReducer(state, { type: "cleared" }).items).toEqual([]);
  });
});
```

## Form test (Testing Library)

Query by role and label. This tests behavior the way a person experiences it and doubles as a basic accessibility check.

```tsx
// app/(app)/projects/_components/create-project-form.test.tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CreateProjectForm } from "./create-project-form";

vi.mock("../actions", () => ({
  createProject: vi.fn(async () => ({
    ok: false,
    errors: { name: ["Enter a name"] },
  })),
}));

describe("CreateProjectForm", () => {
  it("shows a linked error message when the server rejects the input", async () => {
    const user = userEvent.setup();
    render(<CreateProjectForm />);

    await user.click(screen.getByRole("button", { name: "Create project" }));

    const input = screen.getByLabelText("Project name");
    expect(await screen.findByText("Enter a name")).toBeInTheDocument();
    expect(input).toHaveAttribute("aria-invalid", "true");
  });
});
```

Notes:

- The `required` attribute may block submission in a real browser before the action runs. In jsdom, native validation is not enforced the same way, so test the server-error path, or remove `required` in the test render if you need to exercise it.
- Mock the server action at the module boundary. Do not try to run real server code in a component test.

## Critical flow and accessibility scan (Playwright)

End-to-end tests prove the wiring that unit tests cannot: Server Components, server actions, redirects, and cookies working together.

```ts
// e2e/projects.spec.ts
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("a signed-in user can create a project", async ({ page }) => {
  await page.goto("/projects");

  await page.getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Project name").fill("Atlas");
  await page.getByRole("button", { name: "Create project" }).click();

  await expect(page.getByRole("link", { name: "Atlas" })).toBeVisible();
});

test("creating a project without a name shows an error", async ({ page }) => {
  await page.goto("/projects");

  await page.getByRole("button", { name: "New project" }).click();
  await page.getByRole("button", { name: "Create project" }).click();

  await expect(page.getByText("Enter a name")).toBeVisible();
});

test("projects page has no detectable accessibility violations", async ({ page }) => {
  await page.goto("/projects");

  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
```

Notes:

- Automated scans catch roughly a third of accessibility problems. They are a safety net, not a substitute for the keyboard and contrast checks in `SKILL.md`.
- Run the axe scan on the key pages (home, the main app view, the primary form), not every route.
- Authenticate through a setup step or stored session state rather than clicking through sign-in in every test.

## Setup notes

If the project has no test tooling, propose the following and ask before installing:

- **Unit and component:** `vitest`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, and `jsdom` as the environment.
- **End to end:** `@playwright/test` and `@axe-core/playwright`.
- Add `test` and `test:e2e` scripts to `package.json`.
- Keep unit tests next to the code (`thing.test.ts`) and end-to-end tests in an `e2e/` folder.
