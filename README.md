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
- [Technical decisions (database, auth, file storage)](./docs/TECH_DECISIONS.md)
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

<<<<<<< HEAD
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
=======
- **Accounts**: registration, login, logout. The main sign-in flow uses Auth.js
  v5 with scrypt password verification and optional GitHub/Google sign-in.
  Auth.js encrypts the session cookie; its revocable session token is stored
  hashed in MongoDB. Roles: `student` (default) and `admin`.
>>>>>>> origin/main
- **Assignments** (private to each user): create, edit, delete, change status,
  search, filter (pending / overdue / completed), filter by course, sort and
  paginate. "Overdue" is derived from the due date, never stored.
- **Study groups**: create, edit, delete, join and leave. Owners and admins can
  manage groups and remove members; member lists are visible to members and admins.
- **Study materials**: upload (PDF, TXT, MD, PNG, JPG, DOCX, PPTX, XLSX, max
  4 MB) or share notes, search, filter by subject, and download attachments.
  Only the uploader (or an admin) can edit or delete.
- **Dashboard** with progress and upcoming/overdue work.
- Responsive layout, keyboard-accessible navigation, skip link, confirmation
  dialogs for destructive actions, loading/empty/error states, toasts.

## Local development

Requirements: Node.js 20 or newer and a MongoDB database (a free
[Atlas](https://www.mongodb.com/atlas) cluster or a local `mongod`).

From the repository root, set up the app and environment variables:

```bash
cd studyconnect
npm install
cp .env.example .env.local   # then set MONGODB_URI and AUTH_SECRET
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env.local` instead of `cp`
if preferred.

Generate a local `AUTH_SECRET` with
`node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`
and put the output only in `.env.local` (never in git).

The development server is available at [http://localhost:3000](http://localhost:3000).
Indexes (unique email, sessions TTL, ownership/search indexes) are created
automatically on first connection.

### Environment variables

<<<<<<< HEAD
| Variable      | Required | Purpose                                              |
| ------------- | -------- | ---------------------------------------------------- |
| `MONGODB_URI` | yes      | MongoDB connection string                            |
| `MONGODB_DB`  | no       | Database name (default `studyconnect`)               |
| `APP_URL` | production | Public site URL, used in reset emails and OAuth redirects |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | no | Enables "Continue with GitHub" |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | no | Enables "Continue with Google" |
| `RESEND_API_KEY` / `MAIL_FROM` | production | Sends password-reset emails |
=======
| Variable                | Required         | Purpose                                                 |
| ----------------------- | ---------------- | ------------------------------------------------------- |
| `MONGODB_URI`           | yes              | MongoDB connection string                               |
| `MONGODB_DB`            | no               | Database name (default `studyconnect`)                  |
| `AUTH_SECRET`           | yes              | Auth.js session and token signing secret                |
| `BLOB_READ_WRITE_TOKEN` | for file uploads | Vercel Blob token; notes-only materials work without it |
| `APP_URL`               | production email and OAuth | Public application URL; Vercel may supply a production URL |
| `RESEND_API_KEY`, `MAIL_FROM` | production password reset | Resend API key and verified sender address |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | optional | Enable GitHub sign-in |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | optional | Enable Google sign-in |
>>>>>>> origin/main

Put them in `studyconnect/.env.local` (git-ignored). Never commit secrets.
Without `MONGODB_URI`, API routes answer `503` with a generic message.

<<<<<<< HEAD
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
=======
For optional social sign-in, configure the provider's authorized callback URL
as `https://YOUR-DOMAIN/api/auth/callback/github` or
`https://YOUR-DOMAIN/api/auth/callback/google` respectively. Use
`http://localhost:3000` as the origin for local development. Set the matching
client ID and secret above; unconfigured providers remain disabled.
>>>>>>> origin/main

### Creating an admin

There is deliberately no public way to become an admin. Promote a user in the
database, for example with `mongosh`:

```js
db.users.updateOne(
  { emailKey: "you@example.com" },
  { $set: { role: "admin" } },
);
```

### Scripts

Run these commands inside `studyconnect`:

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
to `studyconnect`, and add `MONGODB_URI` and `AUTH_SECRET` under Project
Settings → Environment Variables. Add `BLOB_READ_WRITE_TOKEN` to enable file
uploads; `MONGODB_DB` is optional (defaults to `studyconnect`). Apply variables
to the Production environment (and Preview too, if using preview deployments),
then redeploy. Generate `AUTH_SECRET` locally with
`node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`
and paste it directly into Vercel—do not commit it or share it in chat. If you
use MongoDB Atlas, allow Vercel's outbound traffic in Atlas Network Access.

## API documentation

Protected resource endpoints require a session cookie. Registration, login,
password reset, and OAuth entry points are available without signing in. Success:
`{ "data": ..., "meta"?: { page, pageSize, total, totalPages } }`. Errors:
`{ "error": { "code", "message", "details?" } }`. Common statuses: `400`
malformed JSON, `401` not signed in, `403` forbidden (including cross-origin
writes), `404` not found (also used for other users' private data), `409`
duplicate, `413`/`415`/`422` invalid upload or data, `429` rate limited, `503`
service/configuration unavailable.

<<<<<<< HEAD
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
=======
| Route                                       | Purpose                                                             |
| ------------------------------------------- | ------------------------------------------------------------------- |
| `POST /api/auth/register`                   | Create an account (rate limited)                                    |
| `/api/auth/[...nextauth]`                   | Auth.js sign-in, sign-out and session endpoints                      |
| `POST /api/auth/logout`, `GET /api/auth/me` | Revoke database sessions / current user                             |
| `POST /api/auth/login`                      | Legacy sign-in endpoint retained for compatibility                 |
| `GET/POST /api/assignments`                 | List (`q`, `course`, `status`, `sort`, `page`, `pageSize`) / create |
| `GET /api/assignments/summary`              | Counts, completion rate, courses                                    |
| `GET/PATCH/DELETE /api/assignments/:id`     | Read / update / delete your own assignment                          |
| `GET/POST /api/groups`                      | List (`q`, `subject`, `mine`, pagination) / create                  |
| `GET/PATCH/DELETE /api/groups/:id`          | Read / update / delete (owner or admin)                             |
| `GET/POST/DELETE /api/groups/:id/members`   | List members / join / leave                                         |
| `DELETE /api/groups/:id/members/:userId`    | Owner removes a member                                              |
| `GET/POST /api/materials`                   | List (`q`, `subject`, pagination) / upload (`multipart/form-data`)  |
| `GET/PATCH/DELETE /api/materials/:id`       | Read / update / delete (uploader or admin)                          |
| `GET /api/materials/:id/download`           | Download the file                                                   |
| `GET/PATCH /api/profile`                    | Read / update your profile                                          |
>>>>>>> origin/main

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
<<<<<<< HEAD
- Files are stored in MongoDB (4 MB cap); move to object storage for larger
  files.
- No email verification at sign-up.
- Social sign-in and reset emails were tested with mocked providers; they have
  not been exercised against real GitHub, Google or Resend accounts.
- No browser-based accessibility audit tooling (axe/Lighthouse) has been run.
=======
- New attachments are stored in Vercel Blob; the server upload limit is 4 MB.
  Blob uploads use public access, so files are not private if their URLs are
  disclosed. Legacy attachments may remain in MongoDB.
- Email verification is not implemented. Password-reset emails require Resend
  configuration in production.
- Legacy login and OAuth endpoints and their session cookies remain supported
  for compatibility during the Auth.js migration; the primary UI uses Auth.js.
- A CSS Overview capture of the local welcome page reported no contrast errors
  after the welcome-page fixes; other views and states still need auditing.
  Run mobile Lighthouse against the final deployment before submission.
>>>>>>> origin/main
- Integration tests were run against FerretDB (MongoDB-compatible) in
  development; CI uses real MongoDB.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the branching and pull-request
workflow.
