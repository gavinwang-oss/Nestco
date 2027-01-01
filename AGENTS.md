# Nestco — Codebase Guide

## What this is
Nestco is a UC Berkeley student sublet marketplace. Students filter listings by dates, price and distance, message listers privately, post a sublet by pasting an existing post, post housing requests, and get notified when new listings match their criteria.

## Stack
- **Next.js 16** (App Router, TypeScript) — pages live in `app/`
- **Supabase** — Postgres DB + Auth + Realtime + Storage. Client: `@/lib/supabase`. Auth context: `@/contexts/AuthContext`
- **Tailwind CSS v4** — utility-first, no config file needed
- **Anthropic Claude API** (`claude-haiku-4-5`) — pasted-post import in `app/api/import-listing/route.ts`, request scoring in `app/api/match-requests/route.ts`
- **Framer Motion** — request card transitions

## Deployment
- Hosted on **Vercel** — auto-deploys on every push to `main`
- Domain: **nestco.ai** (Cloudflare registrar) → `www.nestco.ai` (canonical, via CNAME to Vercel)
- `nestco.ai` 307-redirects to `www.nestco.ai`
- **Important:** `NEXT_PUBLIC_APP_URL` must be `https://www.nestco.ai` (with www, no trailing slash). If it's `https://nestco.ai`, magic link hashes get stripped on the www redirect.
- Supabase Site URL: `https://www.nestco.ai`
- Supabase Redirect URLs: `https://www.nestco.ai/**` and `https://www.nestco.ai/auth/callback`

## Key pages
| Route | File | Purpose |
|---|---|---|
| `/` | `app/page.tsx` → `components/BrowseExperience.tsx` | **The homepage and main page** — filter bar and listing grid; `?listing=<id>` opens a listing. Filters live in the URL (`from`, `to`, `max`, `type`, `walk`). Logged-out visitors get the filters and an inline login form (`LoginGate`), never listing data or counts. |
| `/browse` | `app/browse/page.tsx` | Redirect-only alias for `/`. Client-side `router.replace` to `/`, preserving any query string (e.g. `?listing=123`) so old links, bookmarks, and emails keep working. |
| `/create` | `app/create/page.tsx` | Post a new listing (multi-step form with photo upload). Pasting an existing post pre-fills it. End date is required. |
| `/inbox` | `app/inbox/page.tsx` | Two-panel DM interface — conversation list left, thread right. Shows first name and school. |
| `/requests` | `app/requests/page.tsx` | Browse and post housing requests |
| `/profile` | `app/profile/page.tsx` | Edit profile (name, age, major, year, gender, bio, avatar), turn message and match emails on or off (`components/EmailSettings.tsx`), unblock people |
| `/my-listings` | `app/my-listings/page.tsx` | Manage your own listings — view, edit (full field + photo CRUD + photo reorder via EditModal), delete. Shows red "Expired" badge when `available_to` < today. |
| `/saved` | `app/saved/page.tsx` | Saved/bookmarked listings |
| `/tos` | `app/tos/page.tsx` | Terms of Service. Contact: support@nestco.ai |
| `/privacy` | `app/privacy/page.tsx` | Privacy Policy. **Update it whenever you collect new data, show data to more people, or add a provider that receives data.** |
| `/unsubscribe` | `app/unsubscribe/page.tsx` | Turns off match emails, or message emails with `?type=messages`, using the token in the email link. No login needed. |
| `/about` | `app/about/page.tsx` | About us — public page; "Berkeley students building a free housing resource for students." Linked in the Navbar (logged-in and logged-out). |
| `/login` | `app/login/page.tsx` | Magic link login and signup, using `components/LoginForm.tsx`. `?next=` is where to go afterwards. |
| `/dev-login` | `app/dev-login/page.tsx` | Dev-only login tool (returns null in production). One click signs you in on the local site as a dev account, without an email. |
| `/auth/callback` | `app/auth/callback/page.tsx` | Auth callback — reads `?next=` param (defaults to `/`) and redirects after SIGNED_IN. Uses both `onAuthStateChange` and `getSession()` fallback to fix race condition where SIGNED_IN fires before listener registers. |
| `/admin`, `/workspace` | `app/admin/page.tsx`, `app/workspace/page.tsx` | Internal-only dashboards. Suspend people from the Users or Reports tab. Admin API routes check `requireAdmin()`; `RouteGuard` only decides what is displayed. |

## Key API routes
- `app/api/import-listing/route.ts` — Turns a pasted post into listing fields with Claude structured outputs. Requires Bearer token; 30 per day per user. Returns null for anything the post doesn't say, and never publishes.
- `app/api/people/route.ts` — First name and school for listing owners, people with open requests, and people you've messaged with. Uses the service role: never add full names, emails or other profile fields.
- `app/api/me/route.ts` — `{ admin, suspended }` for the signed-in user. Only for display.
- `app/api/admin/users/route.ts` — Lists accounts; PATCH suspends or lifts a suspension. Admins can't be suspended.
- `app/api/admin/post-for/route.ts` — "Post for someone" admin tab (`components/AdminPostFor.tsx`). Creates an account under the person's .edu email and posts their sublet in it, with their written consent, then emails them. POST checks and returns photo upload slots; PUT publishes.
- **Every route for signed-in users starts with `requireUser()`** (`lib/requireUser.ts`), and admin routes with `requireAdmin()`. Both refuse suspended people.
- **Emails** go through `lib/email.ts`, which escapes text, adds a plain-text version, and adds an unsubscribe link to emails people can turn off. Send those with `sendOptionalEmail()`, which checks the person's setting. Put `emailTime()` in the subject of any email someone can get more than once: Gmail groups emails with the same subject and hides what repeats, including the button. The login email is a Supabase template, which uses a reference code for the same reason.
- `app/api/match-requests/route.ts` — Called after a new listing is created. Requires Bearer token + ownership check. Scores all active requests against the listing using Claude and inserts into `notifications` table.
- `app/api/dev-login/route.ts` — Dev-only (returns 404 in production). POST with `{ email }` from hardcoded allowlist (`gavin_wang+dev@berkeley.edu`, an ordinary student account; `gavin_wang@berkeley.edu`, an admin; `developer@nestco.edu`, an older student account with no inbox). Returns a one-time login token.
- `app/api/notify/message/route.ts` — "New message" email via Resend. Takes `recipient_id` and `listing_id`; only emails about messages the caller really sent, once per message (`messages.notified_at`).
- `app/api/email-preferences/route.ts` — Reads and changes your own email settings (`message_emails`, `match_emails`).
- `app/api/cron/unused-photos/route.ts` — Vercel runs it daily (`vercel.json`). Deletes photos that no listing has used for 50 days, tracked in `unused_photos`.
- `app/api/reports/route.ts` — Saves a report (listing, request or conversation), with a snapshot of what was reported, and emails support@nestco.ai. 10 per day per user. Admins review at `/admin?tab=reports` through `app/api/admin/reports/route.ts`.

## Database (Supabase)
**Source of truth: `supabase/migrations/`.** Never change tables or policies in the dashboard; add a migration. Logged-out visitors can read nothing. Grants limit which columns each role can touch, row policies limit which rows. API routes using the service role bypass both, so they must check ownership themselves.

| Table | Who can read | Who can write |
|---|---|---|
| `profiles` | Yourself | Yourself. Row is created at signup |
| `listings` | Any signed-in user, except across a block | Owner |
| `saved_listings` | Owner | Owner |
| `requests` | Any signed-in user while open; owner always | Owner. Has no email column |
| `messages` | Sender and recipient | Sender, insert only, if `private.can_message()` allows it |
| `match_interests` (unused) | The person who expressed it | `set_match_interest()` only |
| `matches` (unused) | Lister and renter | `set_match_interest()` only. A row exists only once interest was mutual |
| `notifications` | Owner | Server creates; owner can only set `read` |
| `blocks` | The blocker | The blocker. Never tell someone they were blocked |
| `chat_usage`, `daily_usage`, `reports`, `suspensions`, `email_preferences`, `unused_photos`, `workspace_members`, `workspace_tasks`, `Waitlist`, `pending_listings` | Server only | Server only |

- **Never add emails to a table users can read.** Look them up in the API route with `auth.admin.getUserById`.
- **Who can message:** a renter can message a listing's owner. An owner can message someone with an open request, or continue an existing conversation about that listing.
- **Blocks** work both ways and are enforced by row policies: no messages, and neither sees the other's listings or requests. Service-role routes must filter with `hiddenUserIds()` in `lib/matchLimits.ts`.
- **Suspension** is a row in `suspensions`. Restrictive policies then refuse every read and write by that person, and hide their posts from everyone else.
- **Daily limits** in the database: 100 messages, 10 listings and 10 requests per person.
- **Admin emails** come from `lib/admin.ts`, which is server only. Importing it in a page would publish the list.
- **Gender preference** is only allowed for private and shared rooms (fair housing law). Use `allowsGenderPreference()`; the database enforces it too.
- **Signup** is limited to `.edu` addresses (any school) by a trigger on `auth.users`. Existing accounts are unaffected.
- **`legacy` schema:** untouched copies of the tables from before the December 2026 rebuild. Contains personal data; drop it once the new tables are confirmed good.

## Important patterns & conventions

### Auth token passing
API calls send `Authorization: Bearer <token>` with the token from `supabase.auth.getSession()`. Routes return 401 if it is missing or invalid.

### Login state in the browser
`AuthContext` reads the saved login with `getSession()`, never `getUser()`, which makes every page wait on the network. If an expired login can't be renewed because the connection failed, it keeps retrying rather than treating the person as logged out. `RouteGuard` shows `LoadingScreen` meanwhile, with a Reload button after 8 seconds. This only controls what is displayed; API routes must still verify the token with `getUser(token)`.

### Listing creation
Authenticated users post listings via the in-app `/create` multi-step form (photos compressed client-side, then uploaded to `listing-photos/`). The old pre-account waitlist + magic-link "publish your listing" flow was removed at launch.

### Auth callback routing
`/auth/callback` reads `?next=` query param (defaults to `/`). Uses both `onAuthStateChange` and `getSession()` as fallback in case the SIGNED_IN event fires before the listener is registered. Wrapped in Suspense boundary (required by Next.js for `useSearchParams`).

### Login gate
Listings are for logged-in users only. The database enforces it; the UI just explains it. `LoginGate` shows blank card shapes, so never pass it listing data. Login links carry `next` so people land back on their filters or listing; always run it through `safeNextPath()` in `lib/nextPath.ts` so it can't point to another site.

### Names and privacy
- First name and school show from the start, via `fetchPeople()` in `lib/people.ts`. Someone with no name shows as "A student"; messaging from a listing and posting a listing ask for one.
- Mutual matching was removed from the app. Its tables are still in the database, but nobody can create a match.
- AI prompts and UI copy must not use race, ethnicity, cultural background, religion, national origin, or similar protected traits.
- Request cards show your own email from your session; other people's emails never reach the browser.

### Filters
Browse filters live in `lib/listingFilters.ts`. Listings with no end date match any move-out date. Listings with no walking time are hidden when a walk filter is set. Show date-only values with `formatDay()`; `new Date("YYYY-MM-DD")` shows a day early in the US.

### Listing types
Internal values: `"Private Room"`, `"Shared Room"`, `"Entire Studio"`, `"Entire 1BR"`, `"Entire 2BR"`. Use `formatType()` in `components/BrowseExperience.tsx` for display labels.

### AI rate limiting
Supabase-backed via `chat_usage` table + `increment_chat_usage` SECURITY DEFINER RPC. Resets daily. Limit: 30 post imports/day per user. Returns 429 with a friendly message if exceeded.

### Onboarding & tutorial components
- `components/OnboardingTooltip.tsx` — 4-step walkthrough shown on first browse visit. localStorage key: `nestco_onboarding_v2`. Steps: Dates → Browse & message → Save → Post a request. Backdrop blur overlay, step dots, Next/Skip buttons.

### Listing expiry
The browse page filters out expired listings using `.or('available_to.is.null,available_to.gte.TODAY')`, with today from `berkeleyToday()`. My-listings page shows a red "Expired" badge when `available_to` < today.

### Photo reordering
The EditModal in `/my-listings` supports ←/→ buttons on photo thumbnails to reorder photos. First photo is labelled "Cover". Reorder swaps adjacent elements in both the `photos[]` URL array and `photoPreviews[]` display array.

### Photo compression
Photos are compressed client-side before upload to handle large files (e.g. HEIC from iPhones, high-res camera shots) that would exceed Vercel's 4.5MB request limit. `lib/imageUtils.ts` `toJpegBlob()` resizes to max 1920px wide, 80% JPEG quality using canvas. Used in the `/create` form and the `/my-listings` edit modal.

### Photo lightbox
Clicking a photo in the detail panel opens a fullscreen lightbox overlay (`fixed inset-0 z-[9999]`). Arrow navigation, dot indicators, close via X button, click outside, or Escape key. Implemented directly inside the `ListingDetail` component in `components/BrowseExperience.tsx` using local `lightboxOpen` state.

### Message sending flow
1. User clicks "Message <name>" on a listing detail panel → opens `MessageModal`
2. User writes their own message and sends → inserts into `messages` with `recipient_id = listing.user_id`
3. A fire-and-forget email notification is sent to the lister via `/api/notify/message`
(AI-drafted intro messages were removed — users write their own.)

### Inbox conversation threading
Conversations are grouped by `${listing_id}__${other_user_id}` from the current user's perspective. Each `Conversation` object includes `listing_user_id` to determine who is lister vs renter.

### Supabase storage
- Both buckets (`avatars`, `listing-photos`) are private. The database stores the public-style URL, and `components/StoredImage.tsx` swaps it for a one-hour signed link. Never use a plain `<img>` for a stored photo.
- `StoredImage` ignores addresses outside our storage, so a listing can't load an image from another site.
- Uploads must go in a folder named after the user's id, or storage rejects them.

### match-requests security
The `/api/match-requests` endpoint verifies the Bearer token, fetches the listing, and checks that the caller owns it or is an admin before proceeding. Returns 401/403 otherwise. Both matching routes share 5 scans per user per day and score at most 50 candidates (`lib/matchLimits.ts`); over the limit they return 429 and the listing or request still gets posted.

## Navbar / access model
- The app is launched: any authenticated user can access Browse (`/`), Requests, My listings, Saved, Inbox, and Profile — all shown in `Navbar.tsx` (desktop + mobile). The logo and the "Browse" link point to `/`.
- **Canonical browse URL is `/`** (the root), not `/browse`. All internal navigation uses `/` and `/?listing=<id>`; `/browse` only exists as a redirect. When updating links, point to `/`, not `/browse`.
- `RouteGuard.tsx`:
  - `PUBLIC_PATHS` (no login): `/` (no listings shown), `/login`, `/dev-login`, `/tos`, `/privacy`, `/about`, `/unsubscribe`, `/auth/callback`.
  - `ADMIN_PATHS` (admin emails only, via `/api/me`): `/admin`, `/workspace`. Non-admins are bounced to `/`.
  - Everything else requires authentication; unauthenticated visitors are redirected to `/login?next=<page>`.
- Unauthenticated users see a "Log in" link (href="/login") in the Navbar (desktop + mobile).

## Things NOT yet built
- Referral/ambassador tracking links
- Dropping the unused `Waitlist` / `pending_listings` tables (`/admin` still counts them)

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
