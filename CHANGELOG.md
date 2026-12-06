# Arc Education — build history

This file records every change made to Arc Education since Buffy and I took over the project, up to the first commit of that work. It is grouped by area rather than strictly by date, because the areas were built and revised in parallel, but every shipped change is listed.

## Starting point

The project we inherited was a Next.js App Router app for school management: role dashboards, lesson plans, attendance, institutions and settings. Sign-in was a demo: a name/email heuristic decided your role in the browser, there was a public `/signup` page, and data lived either in `localStorage` or in a JSON file at `/.data/db.json`. There was no real authentication, no database, and no import or approval workflows.

Everything below replaces that foundation or builds on top of it.

## 1. Accounts and sessions

Sign-in is now passwordless and server-verified.

- Deleted `src/app/signup/page.jsx` entirely — accounts are created by onboarding or by an administrator adding a teacher, never self-service.
- Rewrote `src/app/login/page.jsx` for the two-step flow: request a link/code, then sign in with the code (or follow the emailed link).
- Added `POST /api/auth/request` (`src/app/api/auth/request/route.js`): creates a single-use challenge and emails both a link and a 6-character code. It deliberately answers the same way for unknown addresses, and limits an address to 5 challenges per 15 minutes, so it never reveals whether an account exists.
- Added `POST /api/auth/verify` and `GET /api/auth/verify?token=` (`src/app/api/auth/verify/route.js`): a code allows 5 attempts before the challenge is burned; a link is single-use. Both set the httpOnly `arc_session` cookie.
- Added `GET /api/auth/session` and `POST /api/auth/logout`.
- Added `src/lib/server/auth.js` (322 lines): hashes challenges and sessions with SHA-256 (only hashes are stored), 15-minute challenges, 30-day sessions, session records keyed by token hash, `dashboardPath(role)` for `/platform`, `/admin`, `/teacher` and `/student`, and an `endSession()` that deletes the session row and cookie.
- Sessions and sign-in challenges are deleted by MongoDB TTL indexes instead of growing forever.
- An account signs in with either its school/work email or its personal email, and the link/code go to the address that was typed.
- `PLATFORM_ADMIN_EMAIL` creates the `platform-admin` account the first time that address signs in; that account has no school and lands on `/platform`.
- Rewrote `src/contexts/AuthContext.jsx` to read the signed-in user from `GET /api/auth/session` (no more role in `localStorage`) and to expose the teacher's class and subjects for visibility rules.
- `src/lib/server/mail.js` sends through Resend (`RESEND_API_KEY`, `MAIL_FROM`); without a key it logs the link and code in development only, never in production.
- Added `src/lib/server/mail-dev.js`, the dev email setup: the same sign-in email sent through a personal Gmail account over SMTP (`DEV_MAIL_USER`, `DEV_MAIL_APP_PASSWORD`) so codes reach real inboxes before a domain is verified in Resend. It adds no dependency (Node's TLS module), `MAIL_TRANSPORT` chooses the transport, and Resend stays the default in production.

## 2. Persistence

The JSON file store was replaced with MongoDB Atlas.

- Added `src/lib/server/store.js`: one shared `MongoClient` per process cached on `globalThis` (so Next.js hot reload does not open a pool per reload), a failed connection is not cached, and `ensureIndexes()` creates the indexes once per process.
- Indexes: `institutions.emailDomain` unique, `users.email` unique, students by institution/surname, syllabi and lesson notes lookup indexes, `timetables` unique on `{ institutionId, class, day, slot }` (one lesson per slot), and TTL indexes on `signInTokens` and `sessions`.
- Deleted the `/.data` JSON store and added `/.data/` to `.gitignore`; MongoDB is now the only persistence, configured by `MONGODB_URI` and `MONGODB_DB` (default `arc`).

## 3. Onboarding, demo bookings and the platform view

- Added `src/lib/validation/onboarding.js`: school name, administrator names and phone, a personal email, and a school email that must not be a consumer provider (Gmail, Outlook, Yahoo, iCloud and the rest) and must differ from the personal address.
- Added `src/lib/server/onboarding.js`: creates the school and its first administrator in one go, refuses a second school on the same email domain (409, plus a unique-index catch for races) and a duplicate administrator, and deletes a half-created school if the administrator insert fails.
- Added `/api/onboarding` (public, validated server-side) which records the platform admin who onboarded the school when one is signed in.
- Rewrote `src/app/institution-setup/page.jsx`: the onboarding form and the "school is onboarded" confirmation, showing the school, administrator and access details.
- Added `src/lib/validation/demo.js` and `POST /api/demo-requests` (`src/app/api/demo-requests/route.js`): validates and stores booking requests in `demoRequests`.
- Rewrote the landing page (`src/app/page.jsx`) as a public marketing page — product sections and a working "Book a demo" form that posts to `/api/demo-requests`; the header now links to `/#book-demo`.
- `sendDemoRequestEmail()` in `src/lib/server/mail.js` emails each booking to `DEMO_REQUEST_EMAIL` (default `PLATFORM_ADMIN_EMAIL`) through the same transport as sign-in mail, with every field from the form, the received time and the request id. The route sends it after the record is stored, so a mail failure never loses the booking or shows the visitor an error.
- Added `src/lib/server/throttle.js` (in-memory fixed-window counters on `globalThis`) and applied it to `POST /api/demo-requests`: five submissions per client per ten minutes and thirty overall per hour, rejected with `429` and `Retry-After` before the body is parsed, so the public form cannot be used to flood the owner's inbox. The counters are per process; a multi-instance deployment would need to count in MongoDB.
- Added `src/lib/server/platform.js` and `src/app/platform/page.jsx`: a platform admin sees the schools they onboarded, with each school's administrators. Non-platform accounts are redirected to their own dashboard, and the header menu shows "Onboarded schools" for platform admins.
- Added `src/app/platform/analytics/[school]/page.jsx` and `schoolAnalytics()` in `src/lib/server/platform.js`: one of the platform admin's schools by URL slug (a school they did not onboard is a 404), showing students by canonical class with active/former counts and average class size, staff totals, timetable coverage (lessons, classes, subjects, slots without a teacher), this month's teacher and student attendance rate with the number of marked days, and syllabi, lesson notes and approved notes on file. Each collection is read in one aggregation, and a read failure shows a retry message instead of a broken page.
- Added `scripts/seed-platform-admin.mjs` (creates or updates the `PLATFORM_ADMIN_EMAIL` owner as a `platform-admin` with no school, never touching a school account, with a `--verify` mode) and `scripts/backfill-onboarded-by.mjs` (credits schools recorded with no on-boarder to the platform owner, with `--dry-run`, and never reassigns a school that already names one).

## 4. Teachers and classroom appointments

- Added `src/lib/validation/teacher.js`: names, optional age 18–100, phone, required work email and optional personal email (both valid, and different), qualifications, hire/end dates, employment status (`active`, `retired`, `resigned`), assigned class, and up to 20 deduplicated subjects.
- Added `src/lib/server/teachers.js`: list/get/create/update/delete for a school's staff; a sign-in address may belong to only one account; ending employment clears the class they were in charge of; deleting a teacher also deletes their sessions and pending sign-in challenges.
- Classroom teacher logic: an active teacher with subjects can be appointed to one class, a class has one classroom teacher (409 if taken), either role can be relieved without removing them from staff, and class spellings are matched through `classAliases` so "JHS 2" and "Junior high school (JHS) 2" are the same class.
- Teacher invitations: creating a teacher emails a sign-in link and code to both their work and personal addresses from one challenge, and the API reports which recipients were actually delivered to.
- Added `/api/teachers`, `/api/teachers/[id]` and `/api/teachers/[id]/classroom` — all administrator-only.
- Rewrote `src/app/teachers/page.jsx`: staff table, add-teacher modal, edit link, appoint/relieve classroom teacher, CSV/Excel import and delete, all behind the administrator role.
- Added `src/components/AddTeacherModal.jsx` and `src/components/AppointClassroomModal.jsx` (accessible dialogs with labelled fields, inline errors, pending labels and Escape handling).
- Rebuilt `src/app/teachers/[id]/edit/page.jsx` into sections for employment status, personal details, contact details and professional details.
- Refreshed the teacher dashboard (`src/app/teacher/page.jsx`) for the new account and school data.

## 5. Students

- Added `src/lib/validation/dates.js` — the single date reader for forms, CSV and Excel — and fixed the spreadsheet bug behind students born in "the year 42114" with an age of "-40886": Excel day counts are now converted from the spreadsheet epoch, years outside 1900–2100 are rejected, day-first dates are read as the app prints them, and `formatDateLabel` prints without shifting the day.
- Added `src/lib/validation/student.js`: required names, date of birth, date joined and class for active students; statuses `active`, `graduated`, `transferred`, `withdrawn`; exit-date rules for non-active students; guardian blocks; and derived age so it cannot go stale.
- Added `src/lib/server/students.js`: list/get/create/update/delete, and `canSeeStudent` — an administrator sees everyone, a teacher sees students enrolled in the subjects they teach, and a classroom teacher also sees their own class.
- Added `/api/students`, `/api/students/[id]` and the batch import branch: only an administrator or a classroom teacher can add students, only an administrator can delete, and teachers read the filtered list.
- Rewrote `src/app/students/page.jsx`: search and status/class filtering, an import button only for administrators and classroom teachers, edit links, and empty/denied/error states.
- Rebuilt `src/app/students/[id]/edit/page.jsx` with status, student information, primary guardian and optional secondary guardian sections.
- Refreshed the student dashboard (`src/app/student/page.jsx`) for the new account and school data.

## 6. Syllabus management

- Added `src/lib/classes.js`: the school's class list (Creche through SHS 3), `canonicalClass` so "JHS 2" and "Junior high school 2" become "Junior high school (JHS) 2", `classAliases` for finding the teacher in charge, and `classOptionsFor` to merge in classes staff are assigned to.
- Added `src/lib/validation/syllabus.js`: title, subject, class, term (`Term 1`–`Term 3`), 1–20 weeks with one topic per week, description, learning outcomes and resources. Older syllabi that only stored a flat topic list are still read, one topic per week.
- Added `src/lib/server/syllabi.js`: list/get/create/update/delete, with the syllabus shape returned to the page.
- Added `/api/syllabi` and `/api/syllabi/[id]`: anyone signed in may read, only an administrator may create, update or delete.
- Added `src/components/SyllabusForm.jsx` (shared create/edit form) and the pages `src/app/syllabus/{add,edit,view}/page.jsx`.
- Rewrote `src/app/syllabus/page.jsx`: administrators see and manage all syllabi, teachers see the syllabi for the subjects and classes they teach, with class/subject/term filters and a week-by-week plan on the view page.

## 7. Lesson notes (lesson plans)

- Added `src/lib/validation/lessonPlan.js`: title, subject, class, week 1–20, topic, duration, objectives, materials, optional syllabus, status and rejection reason.
- Added `src/lib/server/lessonPlans.js` with the review workflow:
  - A teacher's note starts as a `draft` and can be submitted as `pending`; only the teacher it belongs to can submit it.
  - Only an administrator can `approve` or `reject` (with a reason), and only the owner can edit a draft or rejected note.
  - An administrator's own note is `approved` on creation and assigned to the teacher in charge of that class; the class must have an active classroom teacher.
  - A note can be tied to a syllabus, which checks the class and subject and fills in the week's topic when left blank.
  - Changing a note's class (as an administrator) reassigns it to that class's classroom teacher.
  - Deletion is allowed for an administrator, or a teacher deleting their own draft.
- Added `/api/lesson-plans` and `/api/lesson-plans/[id]` (administrators and teachers only) and `src/components/LessonPlanForm.jsx`.
- Rewrote `src/app/lesson-plans/page.jsx`: counts for lesson notes, waiting for review or drafts, status filtering, and per-row actions that depend on role and status; teachers see their own notes.
- Rebuilt `src/app/lesson-plans/{add,edit,view}/page.jsx`, including the review panel (approve/reject with reason), the sent-back banner and the learning objectives/materials sections.

## 8. Timetable

- Added `src/lib/timetable.js`: the school day (07:30–16:00) as 11 forty-minute lessons with a 30-minute break and a 40-minute lunch; slot ids, labels and displayed times; `subjectKey` for case/space-insensitive subject matching; and `slotForTimeText` for imports.
- `slotForTimeText` accepts `7:30 am`, `07:30`, `7:30am`, a whole slot time such as `7:30 am – 8:10 am` (the start decides), `Period 1` / `period-1` / `3`, and Excel time fractions (0.3125). It rejects break/lunch times, times outside the lesson grid, blank cells and text that is not a time, each with a message shown to the administrator.
- Added `src/lib/validation/timetable.js`: slot validation (class, day, lesson slot, subject, optional teacher, room) plus the import-row reader used by the page and the API.
- Added `src/lib/server/timetables.js`: visibility (`canSeeTimetableSlot` — an administrator sees the whole school, a teacher sees their subjects and, if they are a classroom teacher, their own class), administrator-only slot saving and clearing, a duplicate-key retry when two administrators save the same slot at once, and the whole-school import.
- Timetable import rules: one row per lesson with `class`, `day`, `time`, `subject`, optional `teacher` and optional `room`; up to 3000 rows; duplicate class/day/slot rows in one file are skipped with a message; teachers are matched by work email, personal email or full name, and unknown, ambiguous or off-subject teachers skip that row with a reason so the lesson can be uploaded without a teacher; rows upsert by class + day + slot and never delete or replace lessons the file does not mention.
- Added `GET/PUT /api/timetables`: GET returns the slots the viewer may see; PUT saves one slot, clears a slot when no subject is sent, or imports an `entries` array. Enforced server-side: admin only (403), 422 for invalid rows, 409 for conflicts.
- Added `src/app/timetable/page.jsx` (630 lines): class selector, Monday–Friday grid with break and lunch rows, a slot editor dialog, an administrator-only "Import timetable" button and the shared import modal, plus an empty state for teachers with no slots.
- The lesson editor's teacher list now only offers staff who teach the selected subject; changing the subject clears a teacher who does not teach it, and an empty-subject hint explains that the lesson can be saved and the teacher set later.
- Picking the teacher now narrows the subject suggestions to the subjects that teacher offers, and clears a subject they do not teach, so the two fields agree whichever is chosen first.
- Added `src/components/AppointClassroomModal.jsx` and the classroom appointment route so the class a teacher owns on the timetable (and for students and lesson notes) comes from one appointment.

## 9. Attendance

- Reworked `src/app/attendance/page.jsx`: the people being marked are now fetched from `/api/teachers` (administrators marking staff) or `/api/students` (teachers marking students, already filtered by what they may see), instead of reading `localStorage` lists.
- Added `src/lib/validation/attendance.js` and `src/lib/server/attendance.js`: one record per school, date, person type and person, holding the status (`present`, `absent`, `late`), who marked it and when. Saving upserts, so marking a date again replaces that day's statuses instead of adding rows.
- Added `GET /api/attendance?date=YYYY-MM-DD` (the statuses already recorded for one date), `POST /api/attendance` (saves one date's marking) and `GET /api/attendance/history` (every recorded date, in the `{ teachers, students }` shape the pages and analytics already use).
- Attendance moved from `localStorage` to MongoDB: administrators mark teachers and read the whole school's history, teachers mark only the students they may see and read only their own record, and a student reads only their own record. Staff on different devices now share one set of records, so analytics counts every device's marks.
- Updated `src/app/attendance/page.jsx` to load and save through the API; the marking screen itself is unchanged, and Save now reports a failed request instead of only confirming success.
- The page is wrapped in the sidebar shell and shows explicit "Mark Teachers' Attendance" / "Mark Students' Attendance" copy.
- The marking screen now waits for a date's saved records and the people list before it allows marking or saving, and offers Try again on either failure: an empty list or an unloaded date no longer looks like a day where nobody is enrolled and cannot overwrite saved records. Statuses are disabled while a save is in flight.
- Attendance rates are now the average of every marked day in the current month (each day's present and late against the active headcount, capped at 100%), on the admin dashboard and on the platform analytics page. The dashboard shows how many days the average covers instead of only saying "This month average".

## 10. Analytics

- Added `src/lib/analytics.js`: a pure module that computes student and teacher totals by status, average ages, students per class, subject distribution, 7-day teacher and student attendance histories, the best and worst attendance day across both, staff turnover and student retention.
- Rewrote `src/app/analytics/page.jsx`: administrator-only, loads teachers, students and attendance from the API, and has denied, error and empty states.

## 11. Shared shell, navigation and design system

- Added `src/contexts/SidebarContext.jsx`: the mobile drawer state shared by the header and sidebar, closing on navigation, on Escape (with a scroll lock) and when the viewport grows past `md`; the sidebar registers itself so the header's menu button only appears where a sidebar exists.
- Updated `src/components/Header.jsx`: a mobile menu button wired to the drawer context (`aria-controls`, `aria-expanded`), the platform-admin menu entry "Onboarded schools", and a logged-out header that now offers "Book a demo" instead of the removed Login/Sign-up pair.
- Updated `src/components/ClientLayout.jsx` to wrap the app in both `AuthProvider` and `SidebarProvider`.
- Rebuilt `src/components/Sidebar.jsx` around the role-based navigation (student, teacher, admin, platform admin) and added the Timetable link; pages that predate the shared shell (`attendance`, `settings`) now include the sidebar and `md:ml-64` spacing.
- Extended `src/app/globals.css` with semantic colour tokens (`--background`, `--foreground`, `--primary`, `--primary-hover`, `--primary-foreground`, `--muted`, `--muted-foreground`, `--border`, `--accent`, `--destructive`, `--ring`) exposed through `@theme` as Tailwind utilities, and documented that Arc has one light palette.
- Added `AGENTS.md` and `docs/skills/*` (visual design, component architecture, Tailwind, data and state, motion, accessibility and testing, plus the shared `frontend-core.md` and `a11y-and-testing/testing-examples.md`) as the project's frontend guidelines, including the list of known deviations in the existing code.

## 12. Imports (CSV / Excel)

- Extended `src/components/ImportModal.jsx` from the original teacher import to the student, teacher and timetable formats: one required left-to-right column order per format, required-column checks, `(optional)` labels, preview of the first five rows, a format-specific notes block (dates, times and teachers) and a `type` prop.
- Reworked `src/app/students/page.jsx` and `src/app/teachers/page.jsx` to use the shared modal with the right `type`, and `src/app/timetable/page.jsx` to use the timetable format with the batch `entries` import.
- Batch import API responses are `{ message, entries, skipped }`; pages list the skipped rows with their reasons and reload the list after a successful import.

## 13. Bugs fixed along the way

- Excel day counts were parsed as years, producing students born in 42114 and aged -40886; `src/lib/validation/dates.js` now converts them and rejects dates outside 1900–2100.
- One account could be created for an email already used by another; teacher and student emails are now checked across the work and personal addresses as well as by unique indexes, with 409 responses.
- Class names written three ways ("JHS 2", "Junior high school 2", "Junior high school (JHS) 2") did not find the same classroom teacher; `canonicalClass` and `classAliases` fixed that for lesson notes, timetables and appointments.
- Two administrators saving the same timetable slot at once hit the unique index; the server now retries the insert as an update.
- A lesson could be saved with a teacher who does not teach its subject; the timetable editor filters the picker and clears an incompatible teacher, and the import skips those rows with a message.
- A saved teacher disappeared from a hidden `<select>` option after changing the subject; starting an edit now starts at "No teacher" when the saved teacher does not teach the subject.
- Legacy syllabi with a flat topic list were unreadable as weekly plans; they are now read as week 1, week 2, and so on.

## 14. Verification performed

- `npx next lint` completed with no warnings or errors after the timetable work.
- `/timetable` returned 200, and `GET /api/timetables` returned 401 when signed out.
- The timetable time parser was exercised directly with `node` (accepted periods 1 and 3, whole-slot starts and Excel fractions; rejected break, lunch, an out-of-hours time and blank text).
- Earlier pages and routes were probed over HTTP while they were built.
- Not done: a signed-in end-to-end import run (no test accounts were used), a browser visual review of the new screens, and any automated test suite (none is installed).
- After attendance moved to MongoDB: `npx next lint` and `npm run build` both pass, and the three attendance endpoints answer 401 when signed out. Not done: marking a date and reading it back with a real signed-in account.

## 15. Repository notes for this commit

- Development logs and a PID (`.freebuff-logs/`) and the import fixtures used while testing (`students.csv`, `students.xlsx`, `timetable.csv`, `demo_teacher_import_20.xlsx`) are left out of the first commit; `.env.local` remains gitignored.
- `src/app/signup/page.jsx` is deleted as part of the passwordless account work.

## Every new file

| File | Purpose |
| --- | --- |
| `src/lib/server/store.js` | MongoDB client, database and index setup |
| `src/lib/server/auth.js` | Passwordless challenges, sessions, dashboard paths |
| `src/lib/server/mail.js` | Resend sign-in emails |
| `src/lib/server/onboarding.js` | Create a school and its first administrator |
| `src/lib/server/platform.js` | Schools a platform admin onboarded |
| `src/lib/server/teachers.js` | Teacher CRUD, classroom appointments, invitations |
| `src/lib/server/students.js` | Student CRUD and teacher visibility |
| `src/lib/server/syllabi.js` | Syllabus CRUD and week topics |
| `src/lib/server/lessonPlans.js` | Lesson note workflow and review |
| `src/lib/server/timetables.js` | Timetable visibility, slot saving and whole-school import |
| `src/lib/server/attendance.js` | Attendance marking, date reads and scoped history |
| `src/lib/validation/onboarding.js` | Onboarding form/API rules |
| `src/lib/validation/demo.js` | Demo request rules |
| `src/lib/validation/teacher.js` | Teacher rules and CSV row reader |
| `src/lib/validation/student.js` | Student rules and CSV row reader |
| `src/lib/validation/syllabus.js` | Syllabus rules and list cleaning |
| `src/lib/validation/lessonPlan.js` | Lesson note rules |
| `src/lib/validation/timetable.js` | Timetable slot and import-row rules |
| `src/lib/validation/attendance.js` | Attendance date and status rules |
| `src/lib/validation/dates.js` | Date parsing/formatting, Excel day counts |
| `src/lib/classes.js` | Class list, canonical names and aliases |
| `src/lib/timetable.js` | School day, slots and time-cell parsing |
| `src/lib/analytics.js` | Pure analytics aggregation |
| `src/app/api/auth/request/route.js` | Start a passwordless sign-in |
| `src/app/api/auth/verify/route.js` | Verify a code or link |
| `src/app/api/auth/session/route.js` | Read the signed-in user |
| `src/app/api/auth/logout/route.js` | End the session |
| `src/app/api/onboarding/route.js` | Onboard a school |
| `src/app/api/demo-requests/route.js` | Store a demo booking |
| `src/app/api/teachers/route.js` | List/create/import teachers |
| `src/app/api/teachers/[id]/route.js` | Read/update/delete a teacher |
| `src/app/api/teachers/[id]/classroom/route.js` | Appoint/relieve a classroom teacher |
| `src/app/api/students/route.js` | List/create/import students |
| `src/app/api/students/[id]/route.js` | Read/update/delete a student |
| `src/app/api/syllabi/route.js` | List/create syllabi |
| `src/app/api/syllabi/[id]/route.js` | Read/update/delete a syllabus |
| `src/app/api/lesson-plans/route.js` | List/create lesson notes |
| `src/app/api/lesson-plans/[id]/route.js` | Read/update/delete/review a lesson note |
| `src/app/api/timetables/route.js` | Read slots, save a slot, import the timetable |
| `src/app/timetable/page.jsx` | Entire timetable grid, editor and import |
| `src/app/platform/page.jsx` | Onboarded schools for a platform admin |
| `src/app/syllabus/add/page.jsx` | Create a syllabus |
| `src/app/syllabus/edit/page.jsx` | Edit a syllabus |
| `src/app/syllabus/view/page.jsx` | Read a syllabus and its week plan |
| `src/components/AddTeacherModal.jsx` | Add a teacher |
| `src/components/AppointClassroomModal.jsx` | Appoint a classroom teacher |
| `src/components/LessonPlanForm.jsx` | Shared lesson-note form |
| `src/components/SyllabusForm.jsx` | Shared syllabus form |
| `src/contexts/SidebarContext.jsx` | Mobile drawer state |
| `AGENTS.md`, `docs/skills/*` | Frontend guidelines |
| `CHANGELOG.md` | This file |

## Every edited file

| File | Change |
| --- | --- |
| `src/app/page.jsx` | Public marketing page and working demo form |
| `src/app/login/page.jsx` | Passwordless sign-in flow |
| `src/app/admin/page.jsx` | Admin dashboard with the shared shell and current data |
| `src/app/teacher/page.jsx` | Teacher dashboard for the signed-in account |
| `src/app/student/page.jsx` | Student dashboard for the signed-in account |
| `src/app/teachers/page.jsx` | Staff management and import behind the admin role |
| `src/app/teachers/[id]/edit/page.jsx` | Teacher profile sections |
| `src/app/students/page.jsx` | Student list, filters and import gating |
| `src/app/students/[id]/edit/page.jsx` | Student profile and guardian sections |
| `src/app/syllabus/page.jsx` | Role-filtered syllabus list |
| `src/app/syllabus/view/page.jsx` | Read-only syllabus and week plan |
| `src/app/lesson-plans/page.jsx` | Lesson notes list, counts, statuses and permissions |
| `src/app/lesson-plans/add/page.jsx` | Create a lesson note |
| `src/app/lesson-plans/edit/page.jsx` | Edit, submit and review a lesson note |
| `src/app/lesson-plans/view/page.jsx` | Read a lesson note and its review panel |
| `src/app/attendance/page.jsx` | Attendance marking from the API, sidebar and role copy |
| `src/app/analytics/page.jsx` | Admin analytics from the pure aggregation |
| `src/app/institution-setup/page.jsx` | Onboarding form and confirmation |
| `src/app/settings/page.jsx` | Sidebar shell and spacing |
| `src/components/ImportModal.jsx` | Shared student/teacher/timetable import |
| `src/components/Sidebar.jsx` | Role-based navigation and timetable link |
| `src/components/Header.jsx` | Drawer button, platform-admin menu and demo link |
| `src/components/ClientLayout.jsx` | Auth and sidebar providers |
| `src/contexts/AuthContext.jsx` | Session-based auth, no local role storage |
| `src/app/globals.css` | Semantic colour tokens |
| `src/lib/server/auth.js` | Session payload, logout and dashboard paths |
| `src/lib/server/store.js` | Indexes for the new collections |
| `src/lib/server/teachers.js` | Classroom appointments and invitations |
| `src/lib/server/syllabi.js` | Week topics and legacy topic lists |
| `src/lib/validation/teacher.js` | Import-row reader and limits |
| `src/lib/validation/syllabus.js` | Week validation and legacy fallback |
| `.gitignore` | Ignore the old local `.data` store |
| `src/app/signup/page.jsx` | Deleted with the demo sign-in |
