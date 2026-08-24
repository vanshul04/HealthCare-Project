import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import supertest from 'supertest';
import app from '../../apps/api/src/app';
import { prisma } from '../../apps/api/src/utils/prisma';

const request = supertest(app);

describe('End-to-End Complete Patient & Doctor Care Flow', () => {
  const ts = Date.now();
  let patientToken: string;
  let doctorToken: string;
  let adminToken: string;
  let doctorId: string;
  let appointmentId: string;

  beforeAll(async () => {
    // 1. Setup Admin & Specialization
    const adminRes = await request.post('/api/auth/register').send({
      email: `e2e.admin.${ts}@demo.local`,
      password: 'password123',
      name: 'E2E Admin',
      role: 'ADMIN',
    });
    adminToken = adminRes.body.data.token;

    const specRes = await request
      .post('/api/admin/specializations')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `E2E Specialization ${ts}`, description: 'E2E test spec' });

    // 2. Setup Doctor
    const docRes = await request
      .post('/api/doctors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: `e2e.doc.${ts}@demo.local`,
        password: 'password123',
        name: 'Dr. E2E Specialist',
        specializationId: specRes.body.data.id,
        consultationFee: 200,
      });
    doctorId = docRes.body.data.id;

    const docLogin = await request.post('/api/auth/login').send({
      email: `e2e.doc.${ts}@demo.local`,
      password: 'password123',
    });
    doctorToken = docLogin.body.data.token;

    // 3. Register Patient
    const pRes = await request.post('/api/auth/register').send({
      email: `e2e.patient.${ts}@demo.local`,
      password: 'password123',
      name: 'Jane Patient',
      role: 'PATIENT',
    });
    patientToken = pRes.body.data.token;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('Complete E2E Life-cycle: Search -> Hold -> Book -> AI Triage -> Clinical Notes -> Prescription -> Post-Visit Summary', async () => {
    // Step 1: Search Doctor
    const searchRes = await request.get('/api/doctors?search=E2E');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.length).toBeGreaterThan(0);

    // Step 2: Slot Hold Creation
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 3);
    futureDate.setHours(14, 0, 0, 0);

    const holdRes = await request
      .post('/api/appointments/holds')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ doctorId, startTime: futureDate.toISOString() });
    expect(holdRes.status).toBe(201);
    const holdId = holdRes.body.data.holdId;

    // Step 3: Book Appointment
    const bookRes = await request
      .post('/api/appointments')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        holdId,
        doctorId,
        startTime: futureDate.toISOString(),
        symptomsText: 'Frequent migraines with light sensitivity for 5 days',
        severity: 'Moderate',
      });
    expect(bookRes.status).toBe(201);
    appointmentId = bookRes.body.data.id;
    expect(appointmentId).toBeDefined();

    // Step 4: Patient reads appointment details with AI Triage summary
    const apptPatientView = await request
      .get(`/api/appointments/${appointmentId}`)
      .set('Authorization', `Bearer ${patientToken}`);
    expect(apptPatientView.status).toBe(200);
    expect(apptPatientView.body.data.symptomSubmission.symptomsText).toContain('migraines');
    expect(apptPatientView.body.data.careTimeline).toBeDefined();
    expect(apptPatientView.body.data.preparationScore).toBeDefined();

    // Step 5: Doctor sees consultation station & adds clinical notes
    const doctorView = await request
      .get(`/api/appointments/${appointmentId}`)
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(doctorView.status).toBe(200);

    const visitRes = await request
      .post(`/api/appointments/${appointmentId}/visit`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({
        clinicalNotes: 'Evaluated patient for acute migraines. Neurological examination normal.',
        diagnosis: 'Acute Migraine without aura',
      });
    expect(visitRes.status).toBe(201);

    // Step 6: Doctor adds prescription
    const rxRes = await request
      .post(`/api/appointments/${appointmentId}/prescription`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({
        medications: [
          {
            medicationName: 'Sumatriptan',
            dosage: '50mg',
            frequency: 'As needed at onset of headache',
            duration: '30 days',
          },
        ],
      });
    expect(rxRes.status).toBe(201);

    // Step 7: Patient views completed care timeline & medication schedule
    const finalPatientView = await request
      .get(`/api/appointments/${appointmentId}`)
      .set('Authorization', `Bearer ${patientToken}`);
    expect(finalPatientView.status).toBe(200);
    expect(finalPatientView.body.data.status).toBe('COMPLETED');
    expect(finalPatientView.body.data.visit.prescription.medications.length).toBe(1);
  });
});
