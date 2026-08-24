# Healthcare Appointment & Follow-up Manager (CareFlow)

CareFlow is an enterprise-grade monorepo application for healthcare appointment booking, AI-driven pre-visit triage, clinical notes recording, prescription generation, and automated follow-ups.

---

## 1. Project Overview
CareFlow provides dedicated portals for **Patients**, **Doctors**, and **Administrators**. It incorporates real-time transactional double-booking prevention, 5-minute temporary slot holds, doctor leave conflict management workflows, Google Calendar OAuth 2.0 synchronization, resilient background notification queues (BullMQ/Nodemailer), and OpenAI LLM pre/post-visit summary generation with fallback safety loops.

---

## 2. Architecture
The repository is organized as a clean TypeScript Monorepo:

```
/
├── apps/
│   ├── api/             # Node.js + Express REST API (Modular Architecture)
│   └── web/             # React + Vite + Tailwind CSS Frontend SPA
├── packages/
│   └── shared/          # Shared TypeScript types, enums & Zod validation schemas
├── prisma/
│   ├── schema.prisma    # PostgreSQL Schema definition
│   └── seed.ts          # Database seed script with demo data
├── docs/
│   └── system-design.md # Architecture & system design document
├── tests/               # Vitest integration & concurrency double-booking tests
├── docker-compose.yml   # PostgreSQL + Redis local dev stack
├── package.json         # Monorepo workspace configuration
└── README.md
```

---

## 3. Key Features
- **Patient Portal:** Search doctors by specialization, view real-time slot availability, 4-step booking flow with live hold countdown, pre-visit symptom submission, AI pre-visit summary, Care Timeline, Preparation Score, visit notes, prescription view.
- **Doctor Portal:** Consultation station, patient symptom review, AI triage summary with 3 suggested questions, clinical notes editor, prescription builder, AI patient-friendly summary generation.
- **Admin Portal:** System health metrics, doctor account creation, specialization config, working hours management, doctor leave & conflict reschedule workflow, notification failure logs.
- **Unique Differentiator - "Care Timeline":** Visual chronological event audit trail for every appointment (Symptoms → AI Summary → Booked → Doctor Notes → Prescription → Post-Visit Summary → Medication Reminders).
- **Preparation Score:** Administrative readiness indicator (0-5) verifying whether symptom prep, AI triage, confirmation, and calendar sync are complete.

---

## 4. Tech Stack
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, React Hook Form, Zod, Lucide React, Recharts.
- **Backend:** Node.js, TypeScript, Express, Prisma ORM, PostgreSQL, JWT Auth, bcrypt, express-rate-limit, Zod.
- **AI Integration:** OpenAI API (`gpt-4o-mini`) via dedicated abstraction layer + Zod response validation + Fallback parser.
- **Notifications & Jobs:** Nodemailer (SMTP abstraction), BullMQ, Redis.
- **Calendar Sync:** Google Calendar API (`googleapis`), OAuth 2.0 integration.

---

## 5. Environment Variables (`.env`)
Create a `.env` file in the monorepo root based on `.env.example`:

```env
PORT=4000
NODE_ENV=development
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/healthcare_db?schema=public"
JWT_SECRET="super-secret-jwt-key-for-healthcare-app"
JWT_EXPIRES_IN="7d"

OPENAI_API_KEY="sk-your-openai-api-key"
OPENAI_MODEL="gpt-4o-mini"
ENABLE_MOCK_AI=false

GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"
GOOGLE_REDIRECT_URI="http://localhost:4000/api/calendar/callback"
ENABLE_MOCK_CALENDAR=false

SMTP_HOST="smtp.mailtrap.io"
SMTP_PORT=2525
SMTP_USER="smtp-username"
SMTP_PASSWORD="smtp-password"
EMAIL_FROM="noreply@healthcare-manager.com"
ENABLE_MOCK_EMAIL=true

REDIS_URL="redis://localhost:6379"
FRONTEND_URL="http://localhost:5173"
API_URL="http://localhost:4000"
```

---

## 6. Local Setup Instructions

### Step 1: Install Dependencies
```bash
npm install
```

### Step 2: Start PostgreSQL & Redis Services
Using Docker Compose:
```bash
docker-compose up -d
```

### Step 3: Database Migrations & Prisma Generation
```bash
npm run prisma:generate
npx prisma db push --schema=prisma/schema.prisma
```

### Step 4: Seed Database
```bash
npm run prisma:seed
```

### Step 5: Start Development Servers
```bash
# Runs API backend & Web frontend concurrently
npm run dev
```
- Web UI: `http://localhost:5173`
- Backend API: `http://localhost:4000`
- API Docs JSON: `http://localhost:4000/api/docs.json`

---

## 7. Demo Accounts (Created by Seed)
- **Admin Portal:** `admin@healthcare.com` / `admin123`
- **Doctor Portal:** `doctor.sarah@healthcare.com` / `doctor123` (Cardiology)
- **Doctor Portal:** `doctor.michael@healthcare.com` / `doctor123` (Dermatology)
- **Patient Portal:** `patient.john@healthcare.com` / `patient123`

---

## 8. Strategy Overview

### Double-Booking Prevention Strategy
Server-side transactional double-booking prevention wrapped in PostgreSQL serializable transactions (`$transaction`) and enforced by composite unique constraints `[doctorId, startTime]` for active appointments. Simultaneous booking requests return `HTTP 409 Conflict`.

### Slot Hold Mechanism
`POST /api/appointments/holds` creates a 5-minute `SlotHold`. Unconfirmed holds expire automatically after 5 minutes and are ignored by slot calculation.

### Doctor Leave Handling Workflow
Adding doctor leave updates overlapping appointments to `REQUIRES_RESCHEDULE` and enqueues automated email notifications asking patients to select new times.

### AI Failure Handling
If OpenAI call or output parsing fails, `AiService` automatically engages a structured fallback triage mechanism, preserving original patient symptoms and proceeding without blocking booking.

---

## 9. Running Tests
```bash
# Run all vitest unit/integration tests
npm run test

# Run strict double-booking concurrency test (2 simultaneous requests)
npm run test:concurrency
```

---

## 10. Deployment & Hosting Options
- **Frontend (`apps/web`):** Deploy to Vercel / Netlify (`npm run build`).
- **Backend API (`apps/api`):** Deploy to Render / Railway / Fly.io (Docker or Node.js runtime).
- **PostgreSQL:** Managed database via Supabase, Neon, or Railway PostgreSQL.
- **Redis:** Upstash Redis or Render Redis instance.

---

## 11. Known Limitations
- Google OAuth 2.0 requires registering redirect URIs in Google Cloud Console for non-mock production sync.
- Production Redis background worker requires persistent connection string.
