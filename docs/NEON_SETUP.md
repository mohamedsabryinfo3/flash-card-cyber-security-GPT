# Neon environment setup

1. In Neon, open the project and select **Connect**.
2. Copy the pooled PostgreSQL connection string.
3. In Vercel, open the project settings and add it as `DATABASE_URL` for Production, Preview, and Development.
4. Add `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `SESSION_SECRET` as server-only environment variables.
5. Redeploy the Vercel project.
6. Open `/api/health`. Its first request initializes the database schema and seed categories/terms.

Never expose `DATABASE_URL` with a `NEXT_PUBLIC_` prefix and never commit credentials to Git.
