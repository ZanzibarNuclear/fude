# Neon setup

Dexie/IndexedDB was the browser-local store. **Neon** is the Postgres cloud DB so progress and catalog work from any device (and on Vercel).

## Do I need a database instance?

**Yes.** Neon is not embedded in the app — you need a Postgres project (one free tier is enough).

## Option A — Neon dashboard (simplest for local)

1. Sign up / log in: https://console.neon.tech  
2. **Create project** (e.g. name `wanikani-assist`).  
3. Open **Connect** → copy the connection string (prefer **pooled**).  
4. Put it in `.env`:

```bash
DATABASE_URL=postgresql://...@...neon.tech/neondb?sslmode=require
```

5. Apply schema:

```bash
npm run db:push
```

## Option B — Vercel Marketplace (best when deploying)

From the project directory:

```bash
npx vercel login
npx vercel link
npx vercel integration add neon
npx vercel env pull .env.local --yes
npm run db:push
```

That provisions a Neon database and injects `DATABASE_URL` / `POSTGRES_URL` into the Vercel project.

## Option C — neonctl CLI

You already have `neonctl` installed:

```bash
neonctl auth                    # browser login (complete in the browser)
neonctl projects create --name wanikani-assist
neonctl connection-string       # copy into .env as DATABASE_URL
npm run db:push
```

## Packages installed

- `@neondatabase/serverless` — HTTP driver (Vercel-friendly)  
- `drizzle-orm` + `drizzle-kit` — schema + migrations  

Schema lives in `server/db/schema.ts` (tables: `kanji`, `vocab`, `assignments`, `meta`).

## Next step after `DATABASE_URL` works

Migrate the Nuxt app off Dexie onto Nitro API routes that read/write Neon (catalog sync, SRS, settings).
