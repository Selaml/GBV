# Backend — NestJS + PostgreSQL + TypeORM

## Commands

| Command | What it does |
|---|---|
| `npm run start:dev` | API with live reload on `http://localhost:4000/api` |
| `npm run build` / `npm run start:prod` | Compile to `dist/` and run it |
| `npm run seed` | Build, create tables (when `DB_SYNC=true`), super admin, settings, sample directory, starter guidance, example banned words, and (optionally) demo staff accounts. Safe to run again. |
| `npm run typecheck` | TypeScript check only |

Configuration lives in `.env` (see `.env.example` for every option, with explanations). The API refuses to start while `JWT_SECRET`, `FIELD_ENCRYPTION_KEYS` or `CAPTCHA_SECRET` still hold placeholder values.

## Structure (one module per feature)

```
src/
├── main.ts                 security headers, CORS, validation, /api prefix
├── app.module.ts           wires modules + global guards (rate limit → JWT → roles)
├── config/                 typed configuration and .env loading
├── common/
│   ├── crypto/field-crypto.ts   AES-256-GCM field + file encryption, code hashing
│   ├── guards/             JwtAuthGuard (global, @Public opt-out), RolesGuard (+2FA check)
│   ├── decorators.ts       @Public @Roles @Audit @CurrentUser
│   └── enums.ts            roles, statuses, categories
├── database/seed.ts        seed script (+ seed-guidance.ts starter content)
└── modules/
    ├── auth/               register, sign-in, TOTP two-step login, password
    ├── users/              staff accounts and roles (super admin), focal persons
    ├── audit/              activity log + @Audit interceptor
    ├── captcha/            stateless arithmetic captcha
    ├── storage/            encrypted file storage
    ├── notifications/      neutral in-app notifications
    ├── settings/           emergency contacts, site name
    ├── institutions/       directory + "where to report" suggestions
    ├── support-services/   hospitals, shelters (address hidden), legal aid, counselling
    ├── guidance/           draft → review → publish workflow
    ├── reports/            reports, recipients/consent, timeline, messages, evidence,
    │                       focal-person inbox, late-response alerts (hourly job)
    ├── therapy/            therapist applications, slots, bookings, groups,
    │                       WebRTC signaling gateway (/session namespace)
    ├── donations/          applications, social-worker checks, approvals, fund ledger
    ├── community/          stories, comments, reports, blocks, moderation (+AI flags)
    ├── events/             events, registrations, reminders, .ics
    ├── chatbot/            assistant limited to approved content, crisis detection
    ├── ai/                 optional Claude client (ANTHROPIC_API_KEY)
    ├── stats/              anonymous aggregates with small-number suppression
    └── privacy/            export my data, delete my account
```

## API overview

All routes are under `/api`. Anonymous access to a report uses the header `X-Reference-Code`, and to a booking uses `X-Booking-Code`. These codes never go in URLs.

- Public: `GET /settings/public`, `GET /captcha`, `GET /guidance`, `GET /institutions`, `GET /institutions/suggest`, `GET /support-services`, `GET /therapists`, `GET /groups`, `GET /events`, `GET /community/posts`, `GET /donations/fund`, `POST /chat`
- Reports: `POST /reports`, `PATCH /reports/:id`, `POST /reports/:id/evidence`, `POST /reports/:id/submit`, `POST /reports/track`, `GET /reports/:id`, `POST /reports/:id/recipients/:rid/messages`
- Institution inbox: `GET /institution/reports`, `GET /institution/reports/:id`, `POST …/status`, `POST …/messages`
- Staff portal: everything under `/admin/*`, each route limited to its roles

## Rotating the encryption key

1. Generate a new key: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`
2. Add it to the list: `FIELD_ENCRYPTION_KEYS=k1:OLD,k2:NEW` and set `FIELD_ENCRYPTION_ACTIVE_KEY=k2`.
3. Restart. New data uses `k2`, and old data is still readable with `k1`. Keep `k1` until all old rows have been re-saved.

**Back up the keys separately from the database.** Without them, the encrypted data cannot be read.
