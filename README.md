# Cherish — hobby-first dating

React 19 + Vite front end, Supabase (Postgres, Auth, Storage, Realtime) back end, deployed on Vercel.

## Features

- Email-verified signup (OTP), 2–4 photos, hobbies, bio and up to 3 prompts
- Discover feed that respects both people's "interested in", hides passes and blocks,
  and ranks people by shared hobbies
- Like / pass, **Likes you** screen, instant match on a like-back
- Messaging only between mutual matches, with a "new matches" strip in the inbox
- Report and block from any profile or chat; blocked members can be managed in Settings
- Chat with read receipts ("Seen"), live typing indicator and suggested openers
- "Active now / today" status and distance ("4 km away", computed in the database)
- Pause profile (hide from Discover without deleting anything)
- Photos resized and stripped of EXIF/GPS metadata before upload
- Installable as an app (web manifest); pages are code-split
- In-app account deletion (App Store / Google Play requirement)
- Terms, Privacy (DPDP Act 2023) and Community guidelines pages; consent at signup

## Setup

1. `npm install`
2. Create `.env` (never commit it):
   ```
   VITE_SUPABASE_URL=...
   VITE_SUPABASE_ANON_KEY=...
   ```
3. In the Supabase SQL editor, run the migrations in `supabase/migrations/` in date order.
   **The app needs `20261205_market_standards.sql` and `20261206_engagement.sql`.**
4. `npm run dev`

## Scripts

- `npm run dev` — local dev server
- `npm run build` — production build to `dist/`
- `npm run lint` — ESLint
