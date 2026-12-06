# Arc Education — frontend guidelines

The frontend skills in `docs/skills/` are the baseline for any UI work in this repo: pages, components, layouts, forms, styling, motion, accessibility and tests. Read the relevant file before starting a task; the summary below is orientation, not a replacement.

## Skill index

| If the task involves… | Read |
|---|---|
| Layout, spacing, type, colour, how something should look | `docs/skills/visual-design-minimal.md` |
| Component structure, file placement, naming, server/client boundaries | `docs/skills/next-component-architecture.md` |
| Tailwind classes, tokens, theming, responsive behaviour | `docs/skills/tailwind-styling.md` |
| Data loading, mutations, forms, URL state, Context and reducers | `docs/skills/next-data-and-state.md` |
| Hover, transitions, fades, loading states, anything that moves | `docs/skills/subtle-motion.md` |
| Keyboard use, screen readers, contrast, forms, testing | `docs/skills/a11y-and-testing.md` (+ `a11y-and-testing/testing-examples.md`) |
| The shared defaults and working process behind all of the above | `docs/skills/frontend-core.md` |

Most real tasks need two or three.

## Project facts

- Next.js 15.3.8 (App Router), React 19, JavaScript and JSX (no TypeScript), Tailwind CSS v4 configured in `src/app/globals.css` via `@theme` — there is no `tailwind.config.js`.
- Path aliases: `@/*` and `@src/*` → `src/*`.
- Scripts: `npm run dev`, `npm run build`, `npm run lint`. No test tooling is installed. One-off maintenance scripts live in `scripts/` (seed the platform owner, backfill `onboardedBy`) and run with `node --env-file=.env.local scripts/<name>.mjs`.
- Route handlers live in `src/app/api/*/route.js` (`runtime = "nodejs"`). Backend logic sits in `src/lib/server/`.
- Persistence is MongoDB Atlas through `mongodb` in `src/lib/server/store.js` (`getDb()`, `ensureIndexes()`). `MONGODB_URI` and `MONGODB_DB` (default `arc`) come from `.env.local`, which is gitignored — see `.env.example`. Locally the URI lists the shard hosts directly because this machine's Node resolver (127.0.0.1) refuses `mongodb+srv` SRV lookups; an `srv` URI works on hosts with normal DNS. Collections: `institutions` (unique `emailDomain`), `users` (unique `email`), `demoRequests`, `signInTokens` and `sessions` (hash-only, expired by TTL indexes). Sign-in email goes through Resend (`RESEND_API_KEY`, `MAIL_FROM`), or through the dev email setup in `src/lib/server/mail-dev.js` (`DEV_MAIL_USER`, `DEV_MAIL_APP_PASSWORD`, chosen with `MAIL_TRANSPORT`) while no domain is verified; links use `APP_ORIGIN`, and the platform owner is `PLATFORM_ADMIN_EMAIL`. Landing-page demo requests are stored in `demoRequests` and emailed to `DEMO_REQUEST_EMAIL` (default `PLATFORM_ADMIN_EMAIL`). The old JSON store (`/.data/db.json`) has been deleted; MongoDB is the only persistence.
- Validation rules that both the browser and the API use live in `src/lib/validation/` (`onboarding.js`, `demo.js`). Keep that split: one pure module, imported by the form and the route.
- Auth is passwordless. `POST /api/auth/request` emails a single-use 15-minute link and a 6-character code (`AB…`, no `I/O/0/1`); `POST /api/auth/verify` accepts the code, `GET /api/auth/verify?token=` the link, and both set the httpOnly `arc_session` cookie. `src/lib/server/auth.js` stores only SHA-256 hashes in `signInTokens` and `sessions`, and `src/contexts/AuthContext.jsx` reads the session from `GET /api/auth/session`. `src/lib/server/mail.js` sends through Resend (`RESEND_API_KEY`); without a key it logs the link and code in development only. A school account signs in with either its school `email` or its `personalEmail`, and the link and code go to the address that was typed; the landing dashboard comes from `dashboardPath(role)` (`/platform`, `/admin`, `/teacher`, `/student`).
- `/platform` lists the schools that owner onboarded; `/platform/analytics/[school]` reads one of them (looked up by its name slug among that owner's schools) and shows its students by class, staff, timetable coverage, this month's attendance rate and teaching content, from `schoolAnalytics()` in the same module.
- `PLATFORM_ADMIN_EMAIL` names the platform owner. Signing in with that address creates a `platform-admin` account with no school; `/platform` lists the schools it onboarded (`institution.onboardedBy`). Onboarding credits the signed-in platform admin and never starts a session.

## Non-negotiables for new UI

**Look.** Restraint over decoration. Whitespace, type and alignment carry the design; roughly 90% of a screen stays neutral with one accent. No gradient washes, glows, glassmorphism, shadows on everything, or a card around every section. Sentence case. Left-align text except short hero copy.

**Colour.** New UI uses the semantic tokens defined in `src/app/globals.css` (`bg-background`, `text-muted-foreground`, `border-border`, `bg-primary`, `text-destructive`), not raw hexes. Never add a new literal `#037764`. Existing pages still hardcode the brand green; migrate a file while you are already editing it rather than in a sweep.

**Client boundary.** New pages are Server Components; push `"use client"` to the smallest leaf that needs state, effects or event handlers. Do not import a Server Component into a client file — pass it as `children`.

**State.** Work down the ladder and stop at the first fit: derive → server → URL (`searchParams`) → `useState` → `useReducer` → Context. No new state libraries.

**Forms.** A real `<form>`; every input has a visible `<label>` tied by `htmlFor`/`id`; errors sit next to their field with `aria-invalid` and `aria-describedby`; submit errors are announced (`role="alert"`); input is preserved on failure; the submit button's label changes while pending and is disabled.

**Motion.** 150ms for colour/opacity, 200–300ms for overlays and panels. Never `transition-all`; animate `opacity`, `transform` and colours only; honour `prefers-reduced-motion`. No entrance animation on every section.

**Accessibility.** Correct semantics (one `<main>`, one `<h1>`, `<button>` for actions and links for navigation, never `<div onClick>`), keyboard reachable with a visible `focus-visible` ring, 44px touch targets, muted text at 4.5:1, and never colour as the only signal.

**Copy.** Plain and specific. Buttons say what happens ("Book a demo", "Onboard school"), errors say what to fix without apologising, no filler or exclamation marks.

**Dependencies.** Native HTML → Tailwind → Radix → a new package, in that order. Ask before installing anything.

**Tests.** Nothing is installed. If a change touches a critical path (onboarding, demo booking, auth, creating or deleting records), say what should be tested and ask before adding Vitest/Playwright.

## Working process

1. Read `package.json`, `src/app/globals.css` and one or two neighbouring components before writing.
2. For anything new, state the layout idea, the tokens used and where the server/client boundary sits — a few lines.
3. Build with the relevant skills.
4. Self-review: generous spacing, nothing decorative to remove, smallest client boundary, no new hardcoded colours, keyboard usable, labels present, motion reduced-motion safe, readable at 375px.
5. Report what was built, what was assumed, and any deviation from these defaults and why.

## Known deviations in the existing code

Documented so they are not mistaken for the standard: the app is JSX rather than TSX; brand colours are hardcoded (`#037764`, `#025a4a`) across older pages; several pages are entire client components; forms post to route handlers with `fetch` instead of using server actions; `globals.css` still applies `transition: all` to `button, a` and has no `prefers-reduced-motion` fallback; no tests exist.

## The project wins

These are defaults, not rules. Where existing code has a settled convention, follow it and mention the difference only if it matters. If a request asks for a style outside this profile, build what was asked and do it well.
