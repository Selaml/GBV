# Frontend — React + Redux Toolkit

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on `http://localhost:5173`. `/api` and `/socket.io` are proxied to the backend on port 4000. |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the built site locally |

Optional settings go in `.env` (see `.env.example`): `VITE_API_URL`, `VITE_SITE_NAME`, `VITE_EXIT_URL`.

## Structure

```
src/
├── app/            Redux store (+ wipeAll used by Quick exit), typed hooks
├── api/            RTK Query: baseApi + one file per area (public, auth, reports,
│                   therapy, community, admin) and shared types
├── features/session/  in-memory session: token, user, reference/booking codes, language
├── i18n/           en (complete), am / om / ti (main screens; review needed)
├── components/     UI kit, layouts, safety (Quick exit, idle sign-out,
│                   emergency bar), captcha, status timeline, route guards
└── pages/
    ├── public/     home, guidance, directory, assistant
    ├── report/     reporting wizard, follow a report, my reports
    ├── therapy/    browse, book, manage booking, session room, therapist area
    ├── community/  stories, events
    ├── support/    support fund, apply, my applications
    ├── account/    sign in/up, two-step login, password, account, notifications
    └── staff/      dashboard, inbox, assisted reports, alerts, directory,
                    guidance, therapists, donations, fund, moderation, events,
                    users, activity log, settings
```

## Safety behaviour

- **Quick exit**: the red button, or Esc three times. It wipes all state, blanks the page and replaces the history entry with a weather search.
- **Nothing is persisted**: there is no localStorage, cookies or service worker, and API responses are fetched with `cache: no-store`. Refreshing or closing the tab signs out.
- **Neutral identity**: the browser tab always shows the site name only. No page titles describe the content.
- **Idle sign-out**: after 10 minutes on the public site, 15 minutes in the staff portal.
- **No third-party requests**: system fonts only (including Ethiopic fonts that ship with Windows and Android). Map links open OpenStreetMap only when the person clicks.

## Deployment

Build with `npm run build` and serve `dist/` as static files from any web server, with a fallback to `index.html` for client routes. Proxy `/api` and `/socket.io` (WebSocket) to the backend. Cache `/assets/*` for a long time, because file names contain content hashes.
