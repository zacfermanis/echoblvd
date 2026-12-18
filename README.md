This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Playwright E2E

End-to-end tests live in `e2e/` and cover public pages, navigation, forms, and the disabled `/music` route. After each test, Playwright attaches a screenshot. A dedicated gallery test also writes PNGs that CI posts on pull requests.

```bash
npx playwright install chromium
npm run test:e2e
```

On pull requests, `.github/workflows/playwright.yml` builds the app, runs the suite, uploads the HTML report, and attaches the gallery screenshots to a sticky PR comment.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Admin Dashboard

- Route: `/admin`
- Protection: Password via environment variable `ADMIN_PASSWORD`
- First feature: Manage Shows (add, update, delete). Data is stored in Supabase `shows` table.

### Setup

1. Create a `.env.local` in the project root:

```bash
ADMIN_PASSWORD=your-strong-password
NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
SUPABASE_URL=https://<your-project-ref>.supabase.co
SUPABASE_ANON_KEY=<your-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key> # server-only
```

2. Restart the dev server.
3. Visit `/admin` and sign in.

### Supabase Schema & RLS

Run the SQL in `supabase/shows.sql` in your Supabase SQL editor to create the `shows` table, indexes, and Row Level Security (RLS) policies.

- Public read is allowed (SELECT for `anon` and `authenticated` roles)
- Inserts/updates/deletes are restricted; the server uses `SUPABASE_SERVICE_ROLE_KEY` for admin writes

## Instagram Feed

- Route: `/social`
- Source: Instagram Graph API (server-side fetch + caching)

### Setup

1. Convert the Instagram account to a Business or Creator account.
2. Connect the Instagram account to a Facebook Page.
3. Create a Meta app and add the Instagram Graph API product.
4. Generate a long-lived access token with permissions: `instagram_basic`, `pages_show_list`, `pages_read_engagement`, `instagram_manage_insights`.
5. Find the Instagram User ID:
   - `GET /me/accounts` to list pages
   - `GET /{page-id}?fields=instagram_business_account`
   - Use the returned `instagram_business_account.id`
6. Add the credentials to `.env.local`:

```bash
INSTAGRAM_ACCESS_TOKEN=your-long-lived-token
INSTAGRAM_USER_ID=your-instagram-user-id
```

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
