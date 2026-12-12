# StudyConnect
StudyConnect is a web application that helps college and university students organize their academic activities and collaborate by sharing study materials, managing assignments, and connecting through study groups.

## Team

- Audrey Romrell
- Guinter Chissengue
- Charles Isama
- Amando Filho

## Project files

The Next.js application is in [`studyconnect/`](./studyconnect/).

- [Project specification](./SPECIFICATION.md)
- [Contribution and branching guidelines](./CONTRIBUTING.md)
- [GitHub issue backlog](./docs/ISSUE_BACKLOG.md)

## Tech stack

- [Next.js](https://nextjs.org/) (App Router) with React and TypeScript
- Tailwind CSS for styling, self-hosted Geist fonts (`geist` package)
- [MongoDB](https://www.mongodb.com/) via the official `mongodb` driver
- [Zod](https://zod.dev/) for input validation
- [Vitest](https://vitest.dev/) for automated tests
- ESLint and Prettier for code quality
- Vercel for hosting

## Features

- **Welcome page** (`/welcome`): the entry point for visitors without a
  session, with *Continue with GitHub / Google*, sign in, create account and
  *Forgot your password?*.
- **Social sign-in** (GitHub and Google, OAuth 2.0 with `state` check and PKCE
  for Google). A provider's button is active only when its credentials are set;
  otherwise it is shown disabled. Accounts are matched by **verified** email.
- **Forgot / reset password**: single-use link valid for 1 hour, sends email
  through [Resend](https://resend.com); resetting signs the user out everywhere.
- **Accounts**: registration, login, logout. Passwords are hashed (scrypt),
  sessions are random tokens stored hashed in MongoDB and sent in an
  `HttpOnly`, `SameSite=Lax` cookie. Roles: `student` (default) and `admin`.
- **Assignments** (private to each user): create, edit, delete, change status,
  search, filter (pending / overdue / completed), filter by course, sort and
  paginate. "Overdue" is derived from the due date, never stored.
- **Study groups**: create, edit, delete (owner only), join and leave, owner can
  remove members. Member lists are visible to members only.
- **Study materials**: upload (PDF, TXT, MD, PNG, JPG, DOCX, PPTX, XLSX, max
  4 MB), search, filter by subject, download. Only the uploader (or an admin)
  can edit or delete.
- **Dashboard** with progress and upcoming/overdue work.
- Responsive layout, keyboard-accessible navigation, skip link, confirmation
  dialogs for destructive actions, loading/empty/error states, toasts.

## Local development

Requirements: Node.js 20 or newer and a MongoDB database (a free
[Atlas](https://www.mongodb.com/atlas) cluster or a local `mongod`).

Run these commands from the `studyconnect` directory:

```bash
npm install
cp .env.example .env.local   # then set MONGODB_URI
npm run dev
```

The development server is available at [http://localhost:3000](http://localhost:3000).
Indexes (unique email, sessions TTL, ownership/search indexes) are created
automatically on first connection.

### Environment variables

| Variable      | Required | Purpose                                              |
| ------------- | -------- | ---------------------------------------------------- |
| `MONGODB_URI` | yes      | MongoDB connection string                            |
| `MONGODB_DB`  | no       | Database name (default `studyconnect`)               |
| `APP_URL` | production | Public site URL, used in reset emails and OAuth redirects |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | no | Enables "Continue with GitHub" |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | no | Enables "Continue with Google" |
| `RESEND_API_KEY` / `MAIL_FROM` | production | Sends password-reset emails |

Put them in `studyconnect/.env.local` (git-ignored). Never commit secrets.
Without `MONGODB_URI`, API routes answer `503` with a generic message.

### Social sign-in and password reset setup

- **GitHub**: Settings → Developer settings → OAuth Apps → New. Callback URL:
  `http://localhost:3000/api/auth/oauth/github/callback` (add the production URL
  as well, or create a second app).
- **Google**: Google Cloud Console → APIs & Services → Credentials → OAuth
  client ID (Web). Authorized redirect URI:
  `http://localhost:3000/api/auth/oauth/google/callback`.
- **Reset emails**: create a Resend API key and verify a sender domain. In
  development, with no key, the reset link is printed in the terminal running
  `npm run dev`. In production without a key the page says reset isn't available.
- Accounts created with GitHub/Google have no password; they can set one with
  *Forgot your password?*.

### Creating an admin

There is deliberately no public way to become an admin. Promote a user in the
database, for example with `mongosh`:

```js
db.users.updateOne({ emailKey: "you@example.com" }, { $set: { role: "admin" } })
```

### Scripts

| Command                | Purpose                                         |
| ---------------------- | ----------------------------------------------- |
| `npm run dev`          | Start the development server                    |
| `npm run build`        | Create a production build                       |
| `npm run lint`         | Run ESLint                                      |
| `npm run typecheck`    | Run the TypeScript compiler without emitting    |
| `npm test`             | Run the Vitest test suite once                  |
| `npm run format:check` | Check formatting with Prettier                  |
| `npm run check`        | Lint, typecheck, test, and build in one command |

### Testing

`npm test` runs unit tests (validation, date helpers, error mapping, security
helpers) that need no database, plus API/integration tests that call the route
handlers directly and **need a database**. Without `MONGODB_URI` those tests
are skipped. Each test file creates and drops its own database named
`studyconnect_test_<random>` (see `tests/helpers/setup.ts`), so tests never touch
`MONGODB_DB`. Still, prefer a development cluster over production credentials:

```bash
MONGODB_URI=mongodb://127.0.0.1:27017 npm test
```

The integration tests cover authentication, authorization (ownership and
roles), assignments, groups, materials (type/content/size checks), pagination,
duplicate protection, social sign-in (provider calls are mocked) and password reset.

The same checks run on every pull request through GitHub Actions
(`.github/workflows/ci.yml`), with a real MongoDB service container.

## Project structure

```text
studyconnect/
├── app/            # Pages, layouts, and API route handlers
├── components/     # assignments, auth, dashboard, groups, materials, layout, ui
├── lib/
│   ├── server/     # db, sessions, passwords, CSRF, rate limit, services
│   ├── client/     # fetch wrapper and data hooks
│   ├── shared/     # types shared by client and server
│   └── validations/# Zod schemas
├── proxy.ts        # Redirects signed-out visitors away from private pages
└── tests/          # Vitest tests
```

<!-- Add screenshots here after capturing them, e.g.:
## Screenshots
![Home page](./docs/screenshots/home.png)
-->

## Repository

This is the team's public repository: [Arom8-3-11/wdd430team](https://github.com/Arom8-3-11/wdd430team).

The [StudyConnect Team Board](https://github.com/users/Arom8-3-11/projects/2/views/2) tracks the project issues.

## Deployment

The public site is [StudyConnect](https://studyconnect-wdd430.vercel.app).
Use this domain for reviews; preview deployment URLs may require Vercel
sign-in.

To deploy, import this repository into Vercel, set the project root directory
to `studyconnect`, and add `MONGODB_URI` (and optionally `MONGODB_DB`) under
Project Settings → Environment Variables. If you use MongoDB Atlas, allow
Vercel's outbound traffic in Atlas Network Access.

## API documentation

All endpoints except register/login require a session cookie. Success:
`{ "data": ..., "meta"?: { page, pageSize, total, totalPages } }`. Errors:
`{ "error": { "code", "message", "details?" } }`. Common statuses: `400`
malformed JSON, `401` not signed in, `403` forbidden (including cross-origin
writes), `404` not found (also used for other users' private data), `409`
duplicate, `413`/`415`/`422` invalid upload or data, `429` rate limited, `503`
service/configuration unavailable.

| Route                                      | Purpose                                                       |
| ------------------------------------------ | ------------------------------------------------------------- |
| `POST /api/auth/register`, `/login`        | Create account / sign in (rate limited)                       |
| `POST /api/auth/logout`, `GET /api/auth/me`| Sign out / current user                                       |
| `GET /api/auth/oauth/:provider` (+ `/callback`) | Start / finish GitHub or Google sign-in (browser redirects) |
| `POST /api/auth/forgot-password`           | Email a reset link (always `202`, rate limited)               |
| `POST /api/auth/reset-password`            | Set a new password with the emailed token                     |
| `GET/POST /api/assignments`                | List (`q`, `course`, `status`, `sort`, `page`, `pageSize`) / create |
| `GET /api/assignments/summary`             | Counts, completion rate, courses                              |
| `GET/PATCH/DELETE /api/assignments/:id`    | Read / update / delete your own assignment                    |
| `GET/POST /api/groups`                     | List (`q`, `subject`, `mine`, pagination) / create            |
| `GET/PATCH/DELETE /api/groups/:id`         | Read / update / delete (owner or admin)                       |
| `GET/POST/DELETE /api/groups/:id/members`  | List members / join / leave                                   |
| `DELETE /api/groups/:id/members/:userId`   | Owner removes a member                                        |
| `GET/POST /api/materials`                  | List (`q`, `subject`, pagination) / upload (`multipart/form-data`) |
| `GET/PATCH/DELETE /api/materials/:id`      | Read / update / delete (uploader or admin)                    |
| `GET /api/materials/:id/download`          | Download the file                                             |
| `GET/PATCH /api/profile`                   | Read / update your profile                                    |

## Security notes

- Authorization is enforced in the services/route handlers, not just the UI.
- Writes reject cross-origin requests (Origin check) on top of `SameSite=Lax`.
- Uploads are checked by extension, size and file signature, names are
  sanitised, and files are served with `nosniff` and as attachments.
- Login/registration are rate limited. The limiter is **in memory**, so it is
  per server instance (best effort on serverless).
- Security headers are set in `next.config.ts`.
- Reset links and OAuth redirects use `APP_URL`, never the request's Host
  header (prevents poisoned reset emails). Reset tokens are stored hashed,
  expire after 1 hour and work once; "forgot password" never reveals whether
  an email has an account.
- Social login only trusts a provider's **verified** email, and the OAuth
  `state` value is checked on return.

## Remaining limitations

- No `script-src` Content-Security-Policy yet (needs per-request nonces).
- Rate limiting is per instance; use a shared store (e.g. Redis) for strict
  limits.
- Files are stored in MongoDB (4 MB cap); move to object storage for larger
  files.
- No email verification at sign-up.
- Social sign-in and reset emails were tested with mocked providers; they have
  not been exercised against real GitHub, Google or Resend accounts.
- No browser-based accessibility audit tooling (axe/Lighthouse) has been run.
- Integration tests were run against FerretDB (MongoDB-compatible) in
  development; CI uses real MongoDB.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the branching and pull-request
workflow.
