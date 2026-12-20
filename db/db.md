# PandalPass database

PandalPass stores its product content and user accounts in Neon Postgres. The
application reads the database through `lib/db.ts` and `lib/repository.ts`; it
never reads a real `.env` file itself.

## Files

| File | Purpose |
|---|---|
| `db/schema.sql` | Schema DDL for PostgreSQL 15+ (content tables plus `users`). |
| `db/seed.sql` | Demo seed data (replaces all content rows, preserves `users`). |
| `db/queries.sql` | All SQL queries used across the application, with comments. |
| `db/db.md` | This guide. |

## 1. Create the Neon database

1. Create a project and database in the Neon console.
2. Copy the project connection string.
3. Put it in the project environment (not in git):

```text
DATABASE_URL=postgresql://user:password@ep-example-123456.us-east-2.aws.neon.tech/neondb?sslmode=require
```

Optional value:

```text
AUTH_SECRET=a-long-random-string
```

- `DATABASE_URL`: the only database variable the app reads. Use the Neon
  connection string with `sslmode=require`.
- `AUTH_SECRET`: signs session cookies. Set it in production. Without it the app
  uses a fixed local fallback, which makes session cookies predictable.

## 2. Apply the schema

Use the `psql` client with `DATABASE_URL` already present in your shell:

```bash
psql "$DATABASE_URL" -f db/schema.sql
```

The SQL creates the tables and leaves the `users` table alone. Running it again refreshes the content tables and keeps existing accounts.

Load demo content with `db/seed.sql`:

```bash
psql "$DATABASE_URL" -f db/seed.sql
```

`db/seed.sql` replaces all existing content rows but preserves `users` and user accounts.

## 3. Verify

```sql
SELECT COUNT(*) FROM pandals;        -- 56
SELECT COUNT(*) FROM starts;         -- 24
SELECT COUNT(*) FROM foods;          -- 30
SELECT COUNT(*) FROM vibes;          -- 5
SELECT COUNT(*) FROM time_options;   -- 9
SELECT COUNT(*) FROM travel_modes;   -- 4
SELECT COUNT(*) FROM map_areas;      -- 22
SELECT COUNT(*) FROM settings;       -- 8
```

Then start the app with `npm run dev` and check `GET /api/data`. The response
should return 56 pandals, 24 starts and 30 foods, and the terminal should not log
a Postgres read error.

## Tables

| Table | Contents |
|---|---|
| `pandals` | 56 pandals with area, tagline, crowd level and planner grid coordinates. |
| `pandal_tags` | Vibe tags per pandal, ordered with `position`. |
| `starts` | 24 start points, ordered with `position`. |
| `foods` | 30 food stops with icon name and estimated price. |
| `vibes` | 5 planner vibes. |
| `time_options` | Duration choices and how many pandals each fits. |
| `travel_modes` | 4 travel styles used by the itinerary engine. |
| `map_areas` | Labels for the stylised SVG map. |
| `settings` | JSONB rows: `site`, `defaultPrefs`, `home`, `pandalGlyphs`, `crowdLabels`, `tagLabels`, `engine`, `dataProvenance`. |
| `users` | Username, scrypt password hash and creation time. |

Content tables use standard PostgreSQL types with `utf8` encoding. Usernames are
unique case-insensitively via a `LOWER(username)` unique index. The itinerary
engine configuration lives in `settings.engine` (JSONB), so planner weighting
can change without a deploy.

## How the app uses the database

- `lib/db.ts` creates a single `pg` pool from the `DATABASE_URL` connection
  string. TLS is enabled unless `sslmode=disable` or the host is local.
- `lib/repository.ts` reads every table in parallel and assembles the same typed
  object the app expects. Results are cached in memory for 30 seconds.
- If `DATABASE_URL` is missing or a query fails, the repository logs the error
  and the read fails. There is no file fallback: pages and APIs require the
  database.
- Pages and the `/api/data` and `/api/pass` routes use the repository and run per
  request (`dynamic = "force-dynamic"`), so a database change appears within the
  30 second cache window.

## Accounts and sessions

- Accounts are created at `/login` with a username and password. Registration
  posts to `POST /api/auth/register`, login to `POST /api/auth/login`.
- Usernames are 3 to 24 letters, numbers or underscores and are unique
  case-insensitively. Passwords must be 8 to 128 characters.
- Passwords are hashed with Node's `scrypt` and stored as
  `scrypt:salt:hash`. Plain passwords are never stored or logged.
- A successful login returns a JWT signed with HS256 in the
  `pandalpass.session` cookie. The cookie is `httpOnly`, `SameSite=Lax`, `Secure`
  in production, and lasts seven days.
- `GET /api/auth/me` returns the current user or `null`.
  `POST /api/auth/logout` clears the cookie.
- There is no email field, password reset flow or account deletion endpoint.

## Troubleshooting

| Symptom | Check |
|---|---|
| `Accounts are unavailable because the database is not configured.` | `DATABASE_URL` is set for the running process. |
| `Neon Postgres read failed` in the terminal | The connection string, password, database name and that the Neon project is active. |
| `42P01` (undefined table) | Apply `db/schema.sql` to the database in `DATABASE_URL`. |
| TLS or certificate errors | Keep `sslmode=require` in the Neon URL, or use `sslmode=disable` for a local server. |
| `That username is already taken.` | Usernames are unique case-insensitively; choose another. |
| Login works but the header still says Sign in | Confirm cookies are allowed for the site and `AUTH_SECRET` did not change. |

## Updating content

The SQL seed lives in `db/seed.sql`; `legacy/data.json` is now only an archive.
When product content changes, edit the rows in Postgres or update the matching
`INSERT` statements in `db/seed.sql` and reapply it with `psql`.
Editing `legacy/data.json` has no effect on the app.
