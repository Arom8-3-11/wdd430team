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
- Tailwind CSS for styling
- [Zod](https://zod.dev/) for input validation
- [Vitest](https://vitest.dev/) for automated tests
- ESLint and Prettier for code quality
- MongoDB (selected database) and Vercel (hosting)

## Current features

Implemented:

- Responsive layout with header, footer, skip link, and keyboard-friendly
  navigation
- Student registration, sign-in, and profile management
- Dashboard and assignments views with sample data, plus placeholder pages for
  Study Groups and Materials
- `POST /api/assignments` with input validation and consistent error responses
  (no assignment persistence yet)

Planned (see [SPECIFICATION.md](./SPECIFICATION.md)): persistent assignment
CRUD, study groups, material sharing, and search.

## Local development

Requirements: Node.js 20 or newer.

First, set up environment variables (required for accounts and sign-in):

```bash
cd studyconnect
cp .env.example .env.local   # Windows PowerShell: Copy-Item .env.example .env.local
```

Fill in `MONGODB_URI` and `AUTH_SECRET` in `.env.local` following
[docs/TECH_DECISIONS.md](./docs/TECH_DECISIONS.md). Never commit `.env.local`
or real secrets — only `.env.example` (placeholders) is tracked.

Then return to the repository root and run:

```bash
cd ..
npm run install:app
npm run dev
```

Alternatively, run `npm install` and `npm run dev` inside `studyconnect`.

The development server is available at [http://localhost:3000](http://localhost:3000).

### Environment variables

Accounts and sign-in require `MONGODB_URI` and `AUTH_SECRET`. See
`studyconnect/.env.example` for available variables and
[docs/TECH_DECISIONS.md](./docs/TECH_DECISIONS.md) for setup details.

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

Before opening a pull request, run these commands inside `studyconnect`:

```bash
npm run lint
npm run typecheck
npm test
npm run format:check
npm run build
```

Lint, typecheck, tests, and build also run on every pull request through GitHub
Actions (`.github/workflows/ci.yml`).

## Project structure

```text
studyconnect/
├── app/            # Routes, layouts, and API route handlers
├── components/
│   ├── layout/     # Header, Footer, navigation
│   └── ui/         # Reusable UI pieces
├── lib/            # Shared helpers (navigation, API responses)
│   └── validations/# Zod schemas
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

We selected Vercel for hosting. The public site is available
at [StudyConnect](https://studyconnect-wdd430.vercel.app).
Use this domain for reviews and submissions; certain preview deployment
URLs may require Vercel sign-in.

To deploy, import this repository into Vercel, set the project root directory
to `studyconnect`, and deploy using the existing Next.js build configuration.
Set the environment variables listed in
[docs/TECH_DECISIONS.md](./docs/TECH_DECISIONS.md) (`MONGODB_URI`,
`AUTH_SECRET`, and later `BLOB_READ_WRITE_TOKEN`) in the Vercel project
settings. Do not commit secrets to the repository.

## API documentation

Implemented routes:

- `GET /api/hello` returns `{ "message": "Hello, world!" }` (scaffold check).
- `POST /api/auth/register` creates a student account. Validates name, email,
  and password server-side; returns `400` with field errors, `409` for a
  duplicate email, or `201` with the new profile.
- `GET|POST /api/auth/*` (Auth.js) handles sign-in, sign-out, and session
  management for the credentials provider.
- `GET /api/profile` returns the signed-in student's own profile
  (`401` when unauthenticated). Password hashes are never returned.
- `PATCH /api/profile` updates the signed-in student's name and bio with
  server-side validation (`400`/`401` on failure).
- `GET /api/assignments` returns `{ "data": [] }` (placeholder until the
  database is connected).
- `POST /api/assignments` validates a JSON body with `title` (3-100
  characters), optional `description` (up to 500 characters), `dueDate` (ISO
  8601 date-time), and optional `status` (`todo`, `in-progress`, or `done`).
  Responses: `201` with the validated data, `400` for malformed JSON, `422`
  with per-field `details` for invalid data, and `500` for unexpected errors.
  Nothing is stored yet.
- Other planned API routes are documented in
  [SPECIFICATION.md](./SPECIFICATION.md). They are not implemented yet.

## Known issues and planned work

- Assignments are validated but not persisted; dashboard and assignment views
  use sample data by default.
- Study groups, materials, and search workflows are not implemented yet.
- Material uploads (Vercel Blob) are decided but not implemented; the
  `BLOB_READ_WRITE_TOKEN` is only needed once issue #4 starts.
- Confirm that the Project Board link is accessible to reviewers.
- The seven open GitHub issues still need owners and must be added to the
  Project Board.

## Project setup status

The repository includes the Next.js App Router project, TypeScript, Tailwind
CSS, ESLint, Prettier, and a Node.js `.gitignore`. The team selected MongoDB
Atlas, Auth.js v5 (credentials), Vercel Blob, and Vercel hosting — see
[docs/TECH_DECISIONS.md](./docs/TECH_DECISIONS.md). Student registration,
sign-in, and profile management are implemented. See
[CONTRIBUTING.md](./CONTRIBUTING.md) for the feature-branch and pull-request
workflow. GitHub collaborator invitations and `main` branch protection are
managed in repository settings.
