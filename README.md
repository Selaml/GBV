# GBV Reporting & Support Platform

A safe, private website where survivors of gender-based violence can report to the institution they choose, follow their case, read reviewed guidance, find help, talk to a verified therapist, apply for financial support and share their story. Staff run everything from a role-based portal.

```
bbn/
├── backend/    NestJS 12 · PostgreSQL · TypeORM (module-based API)
└── frontend/   React 19 · Redux Toolkit (RTK Query) · React Router · Tailwind CSS
```

## Quick start (local)

**Requirements:** Node.js 22+ (tested on 24), PostgreSQL 14+ (tested on 16).

```bash
# 1. Database
createdb gbv_platform            # or: CREATE DATABASE gbv_platform; in psql

# 2. Backend
cd backend
npm install
#   backend/.env already has fresh random secrets. Open it and set DB_PASSWORD
#   (and DB_USERNAME / DB_PORT if yours differ).
npm run seed                     # creates tables, super admin, sample data
npm run start:dev                # API on http://localhost:4000/api

# 3. Frontend (new terminal)
cd frontend
npm install
npm run dev                      # site on http://localhost:5173
```

Sign in as `superadmin` with the `SEED_SUPERADMIN_PASSWORD` from `backend/.env`. You will be asked to choose a new password and set up two-step login with an authenticator app (Google Authenticator, Aegis, Microsoft Authenticator…).

To try every staff screen locally, set `SEED_DEMO_ACCOUNTS=true` and `SEED_DEMO_PASSWORD=...` in `backend/.env`, run `npm run seed` again, and sign in as `demo_focal_person`, `demo_moderator`, `demo_analyst`, and so on. With `REQUIRE_STAFF_2FA=true` each will be asked to set up two-step login first. **Never enable demo accounts in production.**

## What is built

| Area | Survivor / public side | Staff side |
|---|---|---|
| **Safety** | Quick-exit button (or Esc ×3), neutral site name, idle sign-out, nothing stored in the browser, emergency numbers on every page | Same, plus a 15-minute idle sign-out |
| **Reporting** | 5-step wizard, drafts, anonymous reference code, encrypted evidence with SHA-256 fingerprints, choose institutions and what to share with each, explicit consent | Focal-person inbox (own institution only), status updates with notes, secure messages, evidence download, assisted reports by representatives |
| **Report status** | Timeline Sent → Received → Verified → In progress → Closed, institution contacts, messages | Late-response alerts for institution managers (timing only, no content) |
| **Directory** | Institutions, hospitals (post-rape care), legal aid, counselling; shelter addresses never shown | Add / edit / verify / deactivate, "last checked" dates, focal-person accounts |
| **Guidance** | 10 categories, urgent steps first, 4 languages with English fallback | Editor writes → doctor/lawyer approves; public sees only approved versions |
| **Therapy** | Browse verified therapists, book anonymously with a booking code, video / voice / **masked voice** sessions (WebRTC, peer-to-peer, not recorded), support groups | Therapist application with license + ID upload, manager approval, availability, sessions, groups |
| **Support fund** | Public totals, apply with documents, give to the fund | Social worker verifies → officer approves (two officers above the threshold) → payment recorded; fund ledger |
| **Stories** | Anonymous stories, comments, report, block | Every story reviewed; word list + phone/email/link detection (+ optional AI) flags content for a human |
| **Events** | Register, reminders, add to calendar (.ics), partner submissions | Create, approve partner events, cancel |
| **Assistant** | Answers only from approved guidance and the directory; emergency numbers first in a crisis; nothing saved | — |
| **Admin** | Download all my data, delete my account | Staff accounts & roles, anonymous statistics (counts under 5 hidden), activity log, settings |

## Staff roles

Each person gets one or more roles, and only sees what their roles need. Every staff action, and every opening of a report, is written to the activity log.

`FOCAL_PERSON` · `ADMIN_REPRESENTATIVE` · `INSTITUTION_MANAGER` · `DIRECTORY_MANAGER` · `CONTENT_EDITOR` · `CONTENT_REVIEWER` · `THERAPIST_MANAGER` · `SOCIAL_WORKER` · `DONATION_OFFICER` · `MODERATOR` · `EVENT_MANAGER` · `ANALYST` · `SUPER_ADMIN`

Platform staff never read reports. Only the focal person of an institution the survivor chose can open one, and only the parts she agreed to share.

## Security design

- **Encryption at rest:** report text, messages, contact details, consent statements, licence numbers and other sensitive fields use AES-256-GCM field encryption with key ids (rotation-ready). Uploaded files are encrypted on disk.
- **Codes, not identities:** anonymous reports and bookings are reached with a random code. Only a SHA-256 hash of it is stored.
- **No tracking:** no IP addresses are stored, there are no analytics scripts and no third-party fonts, and the browser keeps nothing between visits.
- **Access:** JWT sessions, roles re-checked on every request, two-step login (TOTP) required for staff and therapists, lockout after 5 failed sign-ins.
- **Abuse protection:** rate limits on every route (stricter on sign-in, reporting and booking), arithmetic captcha, honeypot field, duplicate-report and spam checks.
- **Neutral notifications:** in-app updates never say what they are about ("You have a new update").

## Before going live: decisions and work left

These need people and decisions, not code:

1. **Professional review of content.** The 10 guidance articles are *starter text* in English, seeded as published so the site is usable. Doctors and lawyers must review them for each region.
2. **Translations.** English is complete. Amharic, Afaan Oromo and Tigrinya cover the main survivor screens and need review by native speakers. The crisis phrases in `backend/src/modules/chatbot/crisis.ts` must be checked and extended by native speakers and crisis professionals.
3. **Real data.** Sample institutions and services are named "Sample …" with `[phone]` placeholders. Replace them with verified entries. Confirm the emergency numbers (seeded as Police 991, Ambulance 907) under Staff portal → Settings.
4. **Legal questions.** Who the data controller is, data-retention rules, and mandatory reporting for children. Reports about minors are flagged to institutions, but the platform does not decide the legal duty.
5. **Payments.** Gifts are recorded as pledges that an officer confirms. Telebirr, CBE Birr or card integration is not connected yet.
6. **Video at scale.** Sessions are peer-to-peer. Add a TURN server to `ICE_SERVERS` so people behind strict mobile networks can connect.
7. **Production database.** Set `DB_SYNC=false` in production and manage schema changes with TypeORM migrations.
8. **AI assistant (optional).** Without `ANTHROPIC_API_KEY` the assistant uses keyword matching over the guidance. With a key it uses Claude, limited to the approved content.

## Testing done

- **Backend:** type-checked, built, seeded, and run against PostgreSQL 16. An end-to-end API script covered 100+ checks with all passing. These included anonymous drafts, evidence encryption and decryption, consent and sharing rules, focal-person inbox, role isolation (403s), assisted reports, alerts, statistics, guidance approval, therapist approval, slot booking, double-booking protection, groups, two-officer donation approval, moderation flags, events and calendar file, crisis detection, data export and account deletion.
- **Frontend:** type-checked and production-built. A browser run in Microsoft Edge clicked through the main flows with no runtime errors. These included every public page, the language switch, the crisis assistant, a full anonymous report with evidence, the focal-person inbox, quick exit clearing the session, the analyst dashboard, role-blocked pages, moderator, donation and editor screens, and the mobile menu.
- **Not tested end to end:** a live two-person video call (it needs two devices and microphones) and the AI assistant with a real API key.

## Known trade-offs

- **Refreshing the page signs you out.** This is deliberate: nothing is kept in browser storage, so a shared or seized phone shows nothing. Use the in-app links to move around.
- The first page load is about 175 KB compressed. Other pages load on demand. To get closer to the 3-second-on-3G target, serve the site with HTTP/2 and long-lived caching for `/assets/*`.
