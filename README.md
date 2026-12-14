# SkillSwap — Peer Skill Exchange & Time-Credit Platform

**Student Roll No:** `2601040080`

SkillSwap is a peer skill exchange web app where students teach what they know, learn what they need, and pay each other in time credits instead of money.

## Completed Features

- **Skill Marketplace**: 14 seeded peer offers across 6 categories (`Programming`, `Design`, `Languages`, `Music`, `Academics`, `Career & Writing`), search by title or mentor, category & level filters, sorting by rating / credit cost / open slots, `Fully Booked` handling, and own-offer booking prevention.
- **Credit Wallet**: 10 starting credits per member, live balance derived directly from `10 + sum(ledger)`, complete transaction ledger (`booking`, `refund`, `earning`) with reconciliation check, and CSV export.
- **Session Booking**: Enforces all 5 booking blocks (insufficient credits, taken/past slot, max 3 active bookings, overlapping time slots, own offer), deducts credits immediately, and issues a unique `BK-` booking ID.
- **My Sessions**: Tracks `Booked`, `Completed`, and `Cancelled` sessions; enforces the 2-hour cancellation rule (`>= 2h` full refund, `< 2h` 50% rounded down) and reopens cancelled slots; allows one 1–5★ rating per completed session; includes an upcoming Calendar View.
- **Mentor Desk**: Validated offer creation (title, category, level, duration `30`/`60`, cost `1–5`, at least 1 future slot), bookings sorted by start time, `Completed` allowed only after start time (crediting the mentor's wallet), and `Cancelled` completion blocked.
- **Extra Enhancements**: Category-based recommendations, Top Mentors Leaderboard, Dark Mode toggle, `Reset Demo` control, and interactive click/transition effects.
- **Persistence & Backend**: Lightweight zero-dependency Node.js REST API (`server.js` + `data/db.json`) with automatic `localStorage` fallback when deployed to static hosts (GitHub Pages, Netlify, Vercel).

## Run Locally

Requires Node.js 18+ (no external npm dependencies needed).

```bash
# Start full-stack server (API + frontend) on http://localhost:4173
npm start

# Run automated unit & backend API tests
npm test
```

## Static Deployment (GitHub Pages / Vercel / Netlify)

Because `src/store.js` automatically falls back to `localStorage` when `/api/state` is unavailable, you can also deploy the repository directly as a static site with zero build step.
