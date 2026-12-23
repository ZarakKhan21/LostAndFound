# Lost & Found Stories — Frontend

**Proof of ownership — not public descriptions.** The web app for a campus lost-and-found where a found item goes back only to the person who can answer the finder's secret question.

This package is **frontend only**: React + TypeScript + Vite + Tailwind CSS. There is **no server and no database to install**. A small demo backend runs inside the browser (`src/mock/`) and keeps its data in `localStorage`, so every screen and flow works straight after `npm install`.

| | |
|---|---|
| Figma design | https://www.figma.com/design/fXzoI3FmG0a54nIIJxCgY4 |
| Desktop prototype | https://www.figma.com/proto/fXzoI3FmG0a54nIIJxCgY4?node-id=12-352&starting-point-node-id=12-352 |
| Mobile prototype | https://www.figma.com/proto/fXzoI3FmG0a54nIIJxCgY4?node-id=27-352&starting-point-node-id=27-352 |
| HCI report | [docs/HCI-Report.docx](docs/HCI-Report.docx) |
| Demo video (Urdu) | [docs/Demo-Video-Urdu.mp4](docs/Demo-Video-Urdu.mp4) |

## Run it

Requires **Node.js 20+** and npm.

```bash
npm install
npm run dev          # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run build` | Type-check and build static files into `dist/` |
| `npm run preview` | Serve the built `dist/` at http://localhost:4173 |
| `npm test` | Unit tests (components + demo backend rules) |
| `npm run test:e2e` | Playwright end-to-end tests at desktop, tablet and mobile sizes (first time: `npx playwright install chromium`) |
| `npm run lint` / `npm run typecheck` | ESLint (incl. accessibility rules) / TypeScript |

`dist/` is plain static files — it can be hosted on Vercel, Netlify, GitHub Pages or any web server. For deep links (e.g. `/items/…`) configure the host to serve `index.html` for unknown paths (SPA fallback).

## Demo accounts

A dark **demo bar** at the top lets you switch persona in one click ("View as") and **Reset demo data**.

| Persona | Email | Password |
|---|---|---|
| Owner (has a chat waiting) | `zarak@cuiatd.edu.pk` | `LostFound!2026` |
| Finder (reported the keys) | `hamza@cuiatd.edu.pk` | `LostFound!2026` |
| Another student | `areeba@cuiatd.edu.pk` | `LostFound!2026` |
| New user | `ayesha@cuiatd.edu.pk` | `LostFound!2026` |
| Campus staff | `staff@cuiatd.edu.pk` | `StaffDesk!2026` |

**Try it:** view as **Zarak** → open *Key ring with teal fob* → answer something wrong, then `yellow star`. The photo clears and a private chat opens. Switch to **Hamza**, open the chat, propose a time, confirm; switch back to Zarak, accept and confirm → a story is published and Hamza gets +25 points.

Seeded answers: water bottle → `mountain`, phone → `sunset`, earphones → `wavy line`, notebook → `eye`, student card → `grey`.

## What's included

- Landing, home dashboard, search & filters (mobile filter sheet), item detail with protected photo.
- Sign in / register.
- 6-step report wizard: photo upload or camera, **frosting preview at 3 strengths**, details, campus-map pin, secret question with suggestions and "gives the answer away / easy to guess" checks, safe handover spot, review & publish. Drafts are kept on the device (never the answer).
- Verification: 3 attempts, then a 30-minute lock with countdown; correct answer reveals the photo with an animation.
- Private chat with quick replies, handover proposals (accept / suggest another), two-sided handover confirmation.
- Returned screen with thank-you note, story feed and story detail, profile with trust points, levels and medals, my reported / claimed items, notifications.
- Report / block user, campus staff desk (office custody, hand-over in person, report review).
- Loading, empty, error, locked and already-returned states; desktop, tablet and mobile layouts; keyboard and screen-reader support.

## Frontend-only demo — what that means

The in-browser backend (`src/mock/server.ts`) applies the same rules a real server would: answer normalisation, salted hashing (SHA-256), attempt limits and lockout, participant-only chats, both-sides handover, idempotent points. But because it runs on the user's own device:

- **It is a simulation, not real security.** Anyone can open DevTools and edit `localStorage`. Real protection of answers and original photos needs a server.
- **Data is per browser.** Two people on two computers don't see each other's items — use the "View as" switcher to play both roles.
- **Photos are blurred in the browser** with a canvas (downscale → blur → upscale) and stored as data URLs; localStorage holds a few MB, so use **Reset demo data** if it fills up.
- Chat "real-time" updates poll every 3 seconds.

To connect a real API later, replace `mockRequest()` in `src/lib/api.ts` with `fetch()` — every page already uses REST paths such as `GET /api/items` and `POST /api/items/:id/verify`, and the response shapes are defined in `src/lib/types.ts` and `src/mock/server.ts`.

## Project structure

```
├── docs/                      HCI report and demo video
├── e2e/                       Playwright end-to-end tests + fixtures
├── public/
│   ├── favicon.svg
│   └── demo/                 sample item photos (clear + 3 frost strengths)
├── src/
│   ├── main.tsx / App.tsx     providers + routes (code-split pages)
│   ├── index.css              Tailwind 4 + design tokens from Figma + text styles
│   ├── components/ui/         Button, Field (TextField, Select, Checkbox), Chip, Status
│   │                          (StatusPill, TrustBadge, Avatar), Feedback (Alert, Toast, Dialog,
│   │                          EmptyState, Spinner), Misc (Stepper, Attempts, SkeletonCard)
│   ├── components/            Layout (desktop nav, mobile top bar, bottom nav, drawer), DemoBar,
│   │                          ProtectedImage, ItemCard, StoryCard, CampusMap, ReportDialog, Logo
│   ├── pages/                 Landing, Home, Search, ItemDetail, Auth, Report, ReportSuccess, Chats,
│   │                          Returned, Stories, StoryDetail, Profile, MyItems, Notifications, Staff, NotFound
│   ├── lib/                   api client, auth & meta contexts, formatting, report drafts, types
│   ├── mock/                  in-browser demo backend: db.ts (seed + storage), server.ts (routes & rules),
│   │                          image.ts (canvas frosting), reference.ts (categories, campus zones, trust rules)
│   └── test/                  unit tests
├── index.html                 app entry page
├── package.json               scripts and dependencies
├── vite.config.ts             build + unit-test config
├── playwright.config.ts       end-to-end test config
├── tsconfig.json              TypeScript config
└── eslint.config.js           lint rules (incl. accessibility)
```

The config files stay in the root folder because Vite, TypeScript, ESLint and Playwright look for them there.

## Design tokens

Colours, type and radii mirror the Figma variables (`src/index.css`): canvas `#F6F2EA`, ink `#1B2320`, pine `#1F4D3A` (primary), brass `#C98A2B` (accent), plus success/danger/warning/info. Fonts: **Fraunces** (headings, stories) and **Instrument Sans** (UI), self-hosted via `@fontsource`. Icons: lucide-react (same set as the Figma file).

## Tests (last run)

- Unit: **10 / 10** passed (components, drafts never store the answer, demo-backend lockout/normalisation/no-leak/handover/chat privacy).
- End-to-end: **27 / 27** passed — full finder → owner → chat → confirm → story journey, upload validation and lockout, every main page at 1440 / 820 / Pixel 7 with no horizontal overflow, keyboard skip link, mobile nav and drawer.
