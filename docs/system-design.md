# Healthcare Appointment & Follow-up Manager - System Design Document

## 1. System Overview
The Healthcare Appointment & Follow-up Manager is a multi-tenant healthcare SaaS monorepo built with React, Express, Prisma ORM, PostgreSQL, OpenAI, BullMQ, and Google Calendar API. It manages end-to-end patient care from symptom triage to clinical notes and medication schedules.

---

## 2. Double-Booking Prevention Strategy
Preventing simultaneous double-booking of doctors is a critical safety and architectural requirement. The system uses a multi-layered transactional concurrency strategy rather than relying on in-memory maps or client-side checks.

### Architectural Mechanism:
1. **PostgreSQL Row-Level Locking & Database Isolation:**
   When booking an appointment via `POST /api/appointments`, the backend wraps all slot checks and creation inside an explicit Prisma `$transaction` block.
2. **Atomic Verification:**
   Inside the transaction context, the engine executes a query for existing non-cancelled appointments matching `(doctorId, startTime)` where `status != 'CANCELLED'`.
3. **Database-Level Unique Constraints:**
   As the final safeguard, active appointments maintain indexed constraints on `(doctorId, startTime)`.
4. **Clean Conflict Response:**
   If two simultaneous requests hit the server for the exact same slot, PostgreSQL isolates the execution. The second transaction fails immediately and returns a clean `HTTP 409 Conflict`:
   ```json
   {
     "success": false,
     "error": {
       "code": "SLOT_UNAVAILABLE",
       "message": "This appointment slot is no longer available."
     }
   }
   ```

---

## 3. Slot Hold Mechanism
To prevent slot sniping while patients enter their symptoms during the 4-step booking flow, the system provides temporary slot holds.

### Mechanism:
1. **Hold Request (`POST /api/appointments/holds`):**
   When a patient selects an available slot, a `SlotHold` row is created with `expiresAt = NOW() + 5 minutes`.
2. **Hold Expiration & Auto-Release:**
   The slot generation engine checks active holds where `expiresAt > NOW()` and `isConfirmed = false`. Any hold older than 5 minutes is automatically ignored by slot generation and can be claimed by any user.
3. **Transactional Confirmation:**
   When the patient completes booking, the transaction validates that the hold belongs to the requesting patient and marks `isConfirmed = true`.

---

## 4. Doctor Leave Conflict Handling Workflow
When an administrator records doctor leave (`POST /api/doctors/:id/leave`), an automated administrative conflict workflow is triggered:

1. **Leave Period Windowing:** The system creates a `DoctorLeave` record covering `[startDate, endDate]`.
2. **Conflict Identification:** The engine queries all active appointments (`CONFIRMED` or `PENDING`) overlapping the leave timeframe.
3. **Status Update:** Rather than silently deleting patient records, affected appointments are updated to status `REQUIRES_RESCHEDULE` with a structured `cancelReason`.
4. **Notification Enqueue:** An automated notification job (`DOCTOR_LEAVE_CONFLICT`) is enqueued for each affected patient, requesting them to select a new slot.
5. **Slot Invalidation:** The slot engine excludes all slots overlapping active leave dates.

---

## 5. Notification Retry Engine & Failure Resilience
External integrations like email delivery (Nodemailer/SMTP) and Google Calendar OAuth sync must **never** cause appointment booking transactions to fail.

### Resilient Architecture:
1. **Asynchronous Notification Queue:**
   Notifications are persisted to the database with `status = PENDING` and enqueued for asynchronous processing via background workers (BullMQ/Redis).
2. **Exponential Backoff Retries:**
   If an email fails to send due to network issues, the worker records a `NotificationAttempt` log with the exact error message and increments `attempts`. The job retries up to 5 times with exponential backoff.
3. **Admin Visibility:**
   Notifications reaching max attempts are flagged as `FAILED` and exposed on the Admin Dashboard (`GET /api/admin/notification-failures`), allowing manual retry or monitoring.
