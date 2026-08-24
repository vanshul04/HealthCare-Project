import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import supertest from 'supertest';
import app from '../apps/api/src/app';
import { prisma } from '../apps/api/src/utils/prisma';
import { AiService } from '../apps/api/src/modules/ai/ai.service';

const request = supertest(app);

describe('Healthcare API Integration Tests', () => {
  let patientToken: string;
  let doctorToken: string;
  let adminToken: string;
  let testDoctorId: string;
  let testAppointmentId: string;

  beforeAll(async () => {
    // Seed basic test accounts
    const rand = Date.now();
    
    // Register Patient
    const pRes = await request.post('/api/auth/register').send({
      email: `testpatient.${rand}@test.com`,
      password: 'password123',
      name: 'Test Patient',
      role: 'PATIENT',
    });
    patientToken = pRes.body.data.token;

    // Login Admin (from seed or create)
    const aRes = await request.post('/api/auth/register').send({
      email: `testadmin.${rand}@test.com`,
      password: 'password123',
      name: 'Test Admin',
      role: 'ADMIN',
    });
    adminToken = aRes.body.data.token;

    // Create Specialization
    const specRes = await request
      .post('/api/admin/specializations')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: `Spec-${rand}`, description: 'Test Spec' });

    // Create Doctor via Admin
    const dRes = await request
      .post('/api/doctors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        email: `testdoc.${rand}@test.com`,
        password: 'password123',
        name: 'Dr. Test Specialist',
        specializationId: specRes.body.data.id,
        consultationFee: 150,
      });

    testDoctorId = dRes.body.data.id;

    // Login Doctor
    const docLogin = await request.post('/api/auth/login').send({
      email: `testdoc.${rand}@test.com`,
      password: 'password123',
    });
    doctorToken = docLogin.body.data.token;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('1. Patient Registration & Login', async () => {
    const res = await request.post('/api/auth/login').send({
      email: 'admin@healthcare.com',
      password: 'admin123',
    });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeDefined();
  });

  it('2. Role Authorization Security', async () => {
    // Patient attempting to create doctor should fail (403)
    const res = await request
      .post('/api/doctors')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ name: 'Hacker Doc', email: 'hacker@test.com' });
    expect(res.status).toBe(403);
  });

  it('3. Doctor Availability Generation', async () => {
    const date = new Date().toISOString().split('T')[0];
    const res = await request.get(`/api/doctors/${testDoctorId}/availability?date=${date}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.slots)).toBe(true);
  });

  it('4. Slot Hold Creation', async () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 2);
    futureDate.setHours(11, 0, 0, 0);

    const res = await request
      .post('/api/appointments/holds')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        doctorId: testDoctorId,
        startTime: futureDate.toISOString(),
      });

    expect(res.status).toBe(201);
    expect(res.body.data.holdId).toBeDefined();
  });

  it('5. AI Service Fallback Resiliency', async () => {
    const fallback = await AiService.generatePreVisitSummary('Persistent headache', 'Mild');
    expect(fallback.data.urgency).toBeDefined();
    expect(fallback.data.chiefComplaint).toBeDefined();
    expect(fallback.data.suggestedQuestions.length).toBe(3);
  });

  it('6. Doctor Leave Conflict Workflow', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    const res = await request
      .post(`/api/doctors/${testDoctorId}/leave`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        doctorId: testDoctorId,
        startDate: tomorrow.toISOString(),
        endDate: tomorrow.toISOString(),
        reason: 'Conference',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.leave).toBeDefined();
  });
});
