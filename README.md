# Human Potential

A calm task and habit app where each task contributes to one of six pillars: Health, Body, Intelligence, Focus & Discipline, Relationships, and Wealth & Independence.

## Features

- Email magic link and Google sign in through Supabase Auth.
- Six step starting assessment and a live custom SVG radar chart with target shape.
- Required pillar tags, energy, first step, due date, goal, and task completion/undo.
- Focus timer, energy aware random pick, repeatable habits, weekly activity and streak counts, and backlog archive. Tasks can be edited or deleted from the full task list.
- Goals, weekly/monthly metric entries with trend lines, weekly reviews, season suggestions, templates, and pillar history.
- Lifetime impact totals, pillar levels, and a daily points graph with 7 day, 14 day, 1 month, quarter, 6 month, and 1 year ranges.
- Static SVG wallpaper view with three palettes, hashed revocable access keys, partner invitations that expose scores only, JSON export, and account deletion.
- Optional server only Groq task impact estimates. AI off or unavailable means impact 2 and tasks still save.

The dashboard shows an interactive demo when Supabase is not configured. Demo task changes live only in browser memory. Use Supabase for signed in, persisted data.

## Local setup

1. Install dependencies with `npm install`.
2. Create a Supabase project.
3. Copy `.env.example` to `.env.local` and fill the Supabase URL and publishable key. Next.js does not load `.env.example` directly.
4. Run the SQL files in `supabase/migrations` in filename order, or apply them with the Supabase CLI.
5. In Supabase Auth, enable email, configure the Google OAuth provider if wanted, and add `http://localhost:3000/auth/callback` plus your production callback URL to the redirect allow list.
6. Start with `npm run dev`.

Copy the example values to `.env.local`. Core sign in, task persistence, lifetime totals, and signed-in wallpaper customization use the publishable key with Row Level Security. Groq estimation is optional; tasks use impact 2 when AI is not configured. No service-role value is needed for these features.

## Database and security

The migrations create profiles, tasks, completions, goals, metrics, seasons, reviews, partner links, wallpaper keys, and AI cache/usage tables. RLS scopes user data to `auth.uid()`. Task pillars are required in Postgres; clients do not have insert or update privileges for task impact. Completion inserts copy pillar and impact from the task in a database trigger. Migrations `202612270004_preferences.sql` and `202612270005_public_wallpaper_chart.sql` add saved graph and wallpaper preferences plus narrowly scoped chart access by hashed wallpaper key.

Run the checks with:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Scoring is in `lib/scoring.ts` and uses pure functions covered by Vitest. For a Supabase project, verify the RLS boundary with two test users before release: sign in as user A, create/read A’s profile and task; sign in as user B and confirm A’s rows are absent and an insert/update using A’s IDs is rejected. The migration’s RLS policies and composite task/completion ownership foreign key enforce this boundary.

## Deploying to Vercel

Connect the repository to Vercel, add the environment variables in Project Settings, run all migrations against the production Supabase project, and add the production callback URL to Supabase Auth. Configure Google OAuth credentials in both Google Cloud and Supabase if using Google sign in. Vercel Hobby is intended for non-commercial use; select a plan that fits the project.

## Choices where the spec was open

- Target grades map to score targets E 10, D 30, C 50, B 70, and A 90.
- A “repeat” task uses a daily cadence by default. Completion history is still date based, so habits can be completed again each local calendar day.
- Metrics are stored as dated values, and the pillar page draws a line for the latest metric series.
- Season focus changes task ordering and random picks only; it does not change any score.
- A partner can view the owner’s chart after accepting an email invitation. Only one connection is supported per owner.
- A wallpaper key is returned once when created. Creating a replacement revokes the old key immediately.
