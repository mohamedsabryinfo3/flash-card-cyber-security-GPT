# Cyber Vocabulary

A bilingual Arabic/English cybersecurity vocabulary flashcard app built with Next.js, Neon PostgreSQL, and Vercel.

## Features

- Responsive 3D flashcards with English pronunciation on desktop hover and an audio button on every device.
- Arabic and English interface toggle. The selected language is saved locally, page direction switches between RTL and LTR, and the browser tab title follows the selected language.
- Arabic translation remains the meaning shown on the reverse side of every vocabulary card in both interface languages.
- Search in English and Arabic, category filters, pagination, random ordering, and browser-local favorites.
- Admin dashboard with a signed HTTP-only session, single-term entry, edit/delete, pasted bulk import, CSV import, and CSV export.
- Neon PostgreSQL persistence. The application creates its tables and inserts starter terms automatically on the first successful API request.
- Duplicate English terms are ignored. Bulk requests are processed in batches.

## Stack

- Next.js 16 / React 19
- Neon PostgreSQL via `postgres` (server-side only)
- HMAC-signed admin session stored in an HTTP-only cookie
- Browser Web Speech API for English pronunciation

## 1. Configure Vercel Environment Variables

In Vercel → Project → Settings → Environment Variables, add these for Production, Preview, and Development:

```env
DATABASE_URL=your-neon-pooled-connection-string
ADMIN_EMAIL=your-admin-email
ADMIN_PASSWORD=choose-a-long-unique-password
SESSION_SECRET=at-least-32-random-characters
```

Use the connection string from the Neon dashboard's **Connect** panel. Prefer the pooled connection string for serverless hosting. Keep it server-side: do not prefix it with `NEXT_PUBLIC_`, put it in Git, or expose it to client components.

Generate a separate session secret locally, for example with:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Do not reuse your database password as the session secret. Never commit `.env.local` or any secret values.

## 2. Database Initialization

No manual SQL step is required. The first request to either the homepage data API or the health endpoint runs idempotent schema initialization:

- Creates `categories` and `vocabulary` tables if they do not exist.
- Creates indexes for category filtering and newest-first ordering.
- Inserts the standard categories.
- Adds 12 starter cybersecurity terms only when those normalized English terms do not already exist.

After deployment, open:

`https://YOUR-DOMAIN/api/health`

A successful response looks like:

```json
{
  "status": "ok",
  "database": "connected",
  "vocabularyCount": 12
}
```

If it returns 503, check that `DATABASE_URL` is set for the deployment environment and that the Neon database is active.

## 3. Redeploy

After adding or changing Environment Variables, trigger a new Vercel deployment so the server functions receive them. A push to the connected production branch also triggers a deployment when GitHub integration is enabled.

## 4. Admin Dashboard

Open `/admin` and sign in using `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

The login API creates a 12-hour signed session cookie. The signing key is `SESSION_SECRET`. The database password and admin password are never sent back to the browser or stored in client-side JavaScript.

## 5. Add Vocabulary

Single entry fields:

- English term
- Arabic translation
- Category
- Optional note
- Optional English example

Bulk pasted format (one term per line):

```text
Threat | تهديد | Cybersecurity
Vulnerability | ثغرة أمنية | Cybersecurity
Incident Response | الاستجابة للحوادث | SOC
```

CSV headers accepted include `term`/`english`/`word`, `translation`/`arabic`/`meaning`, `category`/`group`, `note`/`notes`, and `example`.

## Notes

- Vocabulary is shared across devices because it is stored in Neon.
- Favorites and selected interface language are saved in the current browser.
- Speech quality depends on English voices available in the visitor's browser/operating system.
- Public visitors can read vocabulary. Write operations require a valid admin session.
