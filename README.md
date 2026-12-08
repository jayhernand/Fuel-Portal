# Fuel Portal

Athlete portal for Fuel Sports Performance. Coaches create athlete profiles and logins, enter Proteus test
results, and prescribe custom programs. Athletes sign in to see their own results and program.

## What's inside

| Path | What it is |
| --- | --- |
| `src/` | React + TypeScript app (Vite) |
| `supabase/migrations/0001_init.sql` | Database tables and access rules |
| `supabase/functions/admin-athletes/` | Coach-only function that creates athlete logins, resets passwords and deletes accounts |

**Roles**

- **Coach**: sees every athlete; adds athletes, tests and programs.
- **Athlete**: sees only their own profile, published tests and non-draft programs. Enforced in the database
  with row level security, not just in the UI.

## Setup

1. Create a Supabase project and run `supabase/migrations/0001_init.sql` against it.
2. Deploy the `admin-athletes` edge function (JWT verification on).
3. Approve the first coach's email, in the Supabase SQL editor:
   ```sql
   insert into public.coach_allowlist (email) values ('coach@example.com');
   ```
   That coach then uses **Staff sign-up** on the login page. Further coaches are added the same way.
4. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key.
5. Install and run:
   ```bash
   npm install
   ```
   ```bash
   npm run dev
   ```

## Deploying

Any static host works (`npm run build` outputs `dist/`). `vercel.json` and `public/_redirects` already route
all paths to the app. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the host's environment, and set
the site URL in Supabase (Authentication → URL Configuration) so password-reset emails link back to the app.

## Day to day

- **Add athlete**: Coach home → Add athlete. Share the email and temporary password shown afterwards.
- **Add a test**: open the athlete → Test results → Add test. Copy the numbers from the Proteus report; blank
  sections are left off the athlete's view.
- **Prescribe a program**: open the athlete → My program → New program. Build training days and exercises.
  Draft programs stay hidden until set to Active.
