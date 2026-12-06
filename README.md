# Arc Education — school management system

Arc Education is a school management app built with Next.js. It onboards a school, then manages its staff, students, syllabi, lesson notes, timetable, attendance and analytics. Sign-in is passwordless and data lives in MongoDB Atlas.

The build history is in [CHANGELOG.md](CHANGELOG.md); project facts and frontend conventions are in [AGENTS.md](AGENTS.md).

## Run it locally

Requires Node.js 18.18+ and a MongoDB database.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Fill `.env.local` in before starting:

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `MONGODB_DB` | No | Database name (default `arc`) |
| `RESEND_API_KEY` | No | Sends sign-in emails; without it the link and code are logged in development only |
| `MAIL_FROM` | No | Sender address; defaults to Resend's onboarding address |
| `DEV_MAIL_USER` | No | Gmail address used by the dev email setup, which sends sign-in mail over SMTP until a domain is verified in Resend |
| `DEV_MAIL_APP_PASSWORD` | No | Gmail App Password for `DEV_MAIL_USER` (the account password is refused) |
| `MAIL_TRANSPORT` | No | `dev` or `resend`; unset prefers the Gmail setup when it is configured outside production |
| `APP_ORIGIN` | No | Base URL for sign-in links; defaults to the request's origin |
| `PLATFORM_ADMIN_EMAIL` | No | Signing in with this address creates the platform owner |
| `DEMO_REQUEST_EMAIL` | No | Inbox for landing-page demo requests; defaults to `PLATFORM_ADMIN_EMAIL` |

Open [http://localhost:3000](http://localhost:3000). Onboarding a school creates its first administrator. If your machine cannot resolve `mongodb+srv` records, list the shard hosts directly in `MONGODB_URI`.

## Notes

- Students, teachers and the timetable are imported from CSV or Excel; the import dialog lists the column order and the date and time formats it accepts.
- A timetable import adds or updates only the slots it names; it never clears a slot or removes a record.
- Attendance is saved in MongoDB, so every staff device marks the same records; administrators mark teachers and teachers mark the students they can see.
- The platform owner signs in with `PLATFORM_ADMIN_EMAIL` and lands on `/platform`, which lists the schools they onboarded; each one links to its full analytics.
- `scripts/seed-platform-admin.mjs` creates that owner account before the first sign-in, and `scripts/backfill-onboarded-by.mjs` credits schools onboarded while signed out. Both take `--dry-run`/`--verify` where noted in the file and run with `node --env-file=.env.local scripts/<name>.mjs`.

`.env.local` is gitignored.
