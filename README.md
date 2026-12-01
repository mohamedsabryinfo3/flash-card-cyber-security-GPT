# Cyber Vocabulary

An Arabic-first, responsive cybersecurity vocabulary flashcard website built with Next.js and Supabase.

## Features

- Responsive 3D flashcards (tap/click to flip).
- English pronunciation on desktop hover, plus always-available audio buttons. Mobile users use the audio button.
- Search in English and Arabic, category filters, pagination, randomized page order, and locally saved favorites.
- Protected admin dashboard with single-term entry, editing, deletion, pasted bulk import, CSV import, and CSV backup export.
- Supabase PostgreSQL persistence with Row Level Security (RLS). Visitors can read; only allow-listed admin accounts can write.
- Duplicate terms are ignored during bulk import (case-insensitive, trimmed English term).

## Stack

- Next.js 16 / React 19
- Supabase PostgreSQL + Auth + RLS
- Browser Web Speech API for pronunciation

## 1. Create the Supabase database

1. Create a new project at [Supabase](https://supabase.com/dashboard).
2. Open **SQL Editor → New query**.
3. Copy and run `supabase/migrations/001_initial_schema.sql`.
4. Open **Project Settings → API Keys** and copy the Project URL and the **Publishable key** (`sb_publishable_...`). Do not use a service-role/secret key in the browser.

## 2. Create the admin account

1. In Supabase, open **Authentication → Users** and create an admin user with an email and password. Keep public sign-ups disabled.
2. Copy that user's UUID.
3. In SQL Editor, run (replace the UUID):

```sql
insert into public.admin_users(user_id)
values ('00000000-0000-0000-0000-000000000000');
```

Only user IDs in `admin_users` can add, update, or delete content. The browser key is publishable; RLS enforces these permissions in the database.

## 3. Configure the app

Copy `.env.example` to `.env.local` and fill in:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
```

Install and run locally:

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## 4. Deploy with GitHub + Vercel

1. Create a new empty GitHub repository named `cyber-vocabulary`.
2. Upload/push this project folder to the repository (do not upload `.env.local`).
3. In Vercel, choose **Add New → Project**, import the GitHub repository, and deploy.
4. In Vercel Project → **Settings → Environment Variables**, add the same two `NEXT_PUBLIC_...` values for Production, Preview, and Development.
5. Redeploy after adding the environment variables.
6. In Supabase → **Authentication → URL Configuration**, add your Vercel production URL to Site URL and Redirect URLs.

The repository contains no Supabase secret or service-role key. The only browser credentials are the publishable URL/key, with RLS protecting writes.

## 5. Add vocabulary

Go to `/admin` and sign in with the allow-listed administrator account.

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
Incident Response | الاستجابة للحوادث | SOC | خطوات التعامل مع الحادث
```

CSV header names accepted include `term`/`english`/`word`, `translation`/`arabic`/`meaning`, `category`/`group`, `note`/`notes`, and `example`.

Large imports are sent in batches of 250 records. Existing terms are ignored by the unique normalized English term key.

## Notes

- The first SQL migration inserts 12 starter terms. You can edit or delete them from `/admin`.
- Favorites are saved in the current browser only. Vocabulary itself is stored in Supabase and is shared across devices.
- Speech quality depends on the English voices installed in the visitor's browser/operating system.
