# Multi-user auth setup (Better Auth + Resend)

Fude uses the same pattern as **food-intake-tracker**: magic-link email sign-in via Better Auth and Resend.

## Session lifetime

Better Auth stores a signed `session_token` cookie (HttpOnly) and a matching row in the `session` table.

| Setting | Value | Meaning |
| --- | --- | --- |
| `session.expiresIn` | 1 year | Absolute login window from last refresh |
| `session.updateAge` | 1 day | When the session is used after this age, expiry is extended again |
| Magic link `expiresIn` | 10 minutes | One-time email link only — not how long you stay signed in |

So: open the app at least once a year and you stay signed in. Daily use continuously rolls the cookie forward.

## What you need to do

### 1. Env vars

Copy from food-intake-tracker where possible and put in `.env` / `.env.local` / Vercel:

| Variable | Source |
| --- | --- |
| `DATABASE_URL` | Already set (Neon for Fude) |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32` (new secret per app is fine) |
| `BETTER_AUTH_URL` | Local `http://127.0.0.1:3000` (must match how you open the app) or production URL. `npm run dev` binds to `127.0.0.1` so magic links work. |
| `BETTER_AUTH_TRUSTED_ORIGINS` | Same origins as the app |
| `RESEND_API_KEY` | **Reuse** from food-intake-tracker `.env.local` |
| `AUTH_EMAIL_FROM` | Prefer a verified domain sender, e.g. `書き方練習 <login@yourdomain.com>`. Resend’s `onboarding@resend.dev` only delivers to *your* Resend account email. |
| `LEGACY_OWNER_EMAIL` | **Your** email — receives existing SRS progress after migration |

See `.env.example`.

### 2. Run migrations

```bash
# App schema: user_id on assignments, user_settings table, legacy claim bucket
npm run db:migrate-multi-user

# Better Auth tables (user, session, account, verification, …)
npm run auth:migrate
```

### 3. Sign in

1. `npm run dev`
2. Enter **your** email (must match `LEGACY_OWNER_EMAIL` to claim old progress)
3. Open the magic link (email or server console if Resend is unset)
4. Second user: any other email → empty progress, own WK token in Settings

### 4. Production (Vercel)

Set the same env vars. `BETTER_AUTH_URL` must be the public HTTPS origin. Resend domain must be verified for `AUTH_EMAIL_FROM`.

---

## Data model

| Data | Scope |
| --- | --- |
| `assignments` | Per `user_id` |
| `user_settings` | Per `user_id` (WK token, stroke speed) |
| `kanji` / `vocab` | Shared catalog |
| Better Auth tables | Identity |

Legacy pre-auth rows use `user_id = 'legacy-pending'` until claimed by `LEGACY_OWNER_EMAIL`.

---

## Reusing Resend

You can use the **same** `RESEND_API_KEY` as food-intake-tracker. Optionally use a different `AUTH_EMAIL_FROM` display name so magic-link emails are recognizable (“書き方練習” vs “Daily Nutrition Tracker”).
