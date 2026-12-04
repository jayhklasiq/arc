---
name: frontend-core
description: Baseline profile and working rules for all frontend and web app work. Covers the stack (Next.js App Router, React, TypeScript, Tailwind), the taste (minimal, clean, generous whitespace, muted palette), the working process, and which specialized frontend skill to load. Use this at the start of ANY task that involves building, editing, reviewing, or planning web UI, pages, components, layouts, or frontend code, even when the user does not mention a framework or a style.
---

# Frontend core

This is the home base for frontend work. It describes how this developer builds things so the result feels like their work, not like generic generated output. The other skills go deep on one area each; this one sets the shared defaults and tells you which to load.

## The profile

| Area | Default |
|---|---|
| Framework | Next.js (App Router) with React |
| Language | TypeScript, pragmatic: strict where it protects, loose where strictness only costs time |
| Styling | Tailwind CSS, driven by semantic design tokens |
| Server data | Server Components first, server actions for mutations |
| Client state | `useState`, then `useReducer`, then Context. No state libraries unless asked |
| Interactive widgets | Mixed: hand-roll simple ones, use Radix primitives for complex ones |
| Motion | Subtle CSS transitions and fades, applied consistently |
| Quality | Accessibility built in from the start. Tests on critical paths only |
| Look | Minimal and clean, lots of whitespace, muted palette with two or three supporting colors |

## Principles

These are the reasons behind the defaults. When a situation is not covered by a skill, reason from these.

1. **Restraint over decoration.** Whitespace, type, and alignment do the work. Every extra element has to earn its place, because a quiet interface makes the one important thing obvious.
2. **Server first, client last.** Ship less JavaScript. Push `"use client"` to the smallest leaf that needs interactivity.
3. **Simple before clever.** Native HTML, then Tailwind, then Radix, then a new dependency, in that order. Each step up adds weight and surface area.
4. **Accessibility is part of done.** It is cheaper to build in than to retrofit, and most of it is just correct HTML.
5. **The project wins.** If the existing codebase has conventions that differ from these defaults, follow the codebase and mention the difference only if it matters.

## Which skill to load

| If the task involves... | Load |
|---|---|
| Layout, spacing, type, color, how something should look | `visual-design-minimal` |
| Creating components, file structure, naming, TypeScript style, server/client boundaries | `next-component-architecture` |
| Writing Tailwind classes, tokens, theming, dark mode, responsive behavior | `tailwind-styling` |
| Fetching data, mutations, forms, URL state, Context and reducers | `next-data-and-state` |
| Hover, transitions, fades, loading states, anything that moves | `subtle-motion` |
| Keyboard use, screen readers, contrast, forms, writing tests | `a11y-and-testing` |

Most real tasks need two or three. A new page typically needs design, components, and tailwind, plus data if it loads anything.

## Working process

1. **Read the project before writing.** Check `package.json` for the Next.js, React, and Tailwind versions and any test tooling. Open the global CSS or Tailwind config to find the existing tokens. Skim one or two existing components to learn local patterns. Versions matter: Tailwind v3 and v4 configure themes differently, and React 18 and 19 differ on refs and context.
2. **Plan briefly for anything new.** State the layout idea, which tokens you will use, and where the server/client boundary sits. A few lines is enough.
3. **Build using the relevant skills.**
4. **Review before finishing** with this checklist:
   - Does the spacing feel generous and consistent? Is anything decorative that could be removed?
   - Is the client boundary as small as it can be?
   - Are there any hardcoded colors or arbitrary pixel values that should be tokens?
   - Can it be used with a keyboard alone? Do all inputs have labels?
   - Does motion respect `prefers-reduced-motion`?
   - If it touches a critical path (auth, payments, creating or deleting data, primary forms), is there a test?
5. **Report briefly.** Say what you built, list any assumptions you made, and flag anything that deviates from these defaults and why.

## When a request falls outside the profile

Do what the user asks. These are defaults, not rules. If they ask for a bold, colorful landing page, build that well. The only time to push back is when a request would break accessibility in a way that locks people out, and even then, explain the issue and offer an alternative rather than refusing.
