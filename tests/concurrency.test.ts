import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import supertest from 'supertest';
import app from '../apps/api/src/app';
import { prisma } from '../apps/api/src/utils/prisma';
import bcrypt from 'bcrypt';

const request = supertest(app);

describe('Double-Booking Concurrency Safety Test', () => {
  let patientToken1: string;
  let patientToken2: string;
  let doctorId: string;
  let targetSlotTime: string;

  beforeAll(async () => {
    // Setup test specialization & doctor
    const spec = await prisma.specialization.upsert({
      where: { name: 'Test Cardiology' },
      update: {},
      create: { name: 'Test Cardiology' },
    });

    const docUser = await prisma.user.create({
      data: {
        email: `concurrency.doc.${Date.now()}@test.com`,
        passwordHash: await bcrypt.hash('doc123', 10),
        name: 'Dr. Concurrency Test',
        role: 'DOCTOR',
      },
    });

    const docProfile = await prisma.doctorProfile.create({
      data: {
        userId: docUser.id,
        specializationId: spec.id,
        consultationFee: 100,
        slotDurationMinutes: 30,
        workingHours: {
          create: [{ dayOfWeek: 1, startTime: '09:00', endTime: '17:00' }],
        },
      },
    });
    doctorId = docProfile.id;

    // Create 2 Patients
    const p1 = await prisma.user.create({
      data: {
        email: `p1.${Date.now()}@test.com`,
        passwordHash: await bcrypt.hash('pass123', 10),
        name: 'Patient One',
        role: 'PATIENT',
      },
    });
    await prisma.patientProfile.create({ data: { userId: p1.id } });

    const p2 = await prisma.user.create({
      data: {
        email: `p2.${Date.now()}@test.com`,
        passwordHash: await bcrypt.hash('pass123', 10),
        name: 'Patient Two',
        role: 'PATIENT',
      },
    });
    await prisma.patientProfile.create({ data: { userId: p2.id } });

    // Login patients to get JWT tokens
    const res1 = await request.post('/api/auth/login').send({ email: p1.email, password: 'pass123' });
    patientToken1 = res1.body.data.token;

    const res2 = await request.post('/api/auth/login').send({ email: p2.email, password: 'pass123' });
    patientToken2 = res2.body.data.token;

    // Fixed future Monday 10:00 AM slot
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 7);
    futureDate.setHours(10, 0, 0, 0);
    targetSlotTime = futureDate.toISOString();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('MUST prevent double booking when two simultaneous requests attempt to book the exact same slot', async () => {
    // Fire two simultaneous booking requests in parallel using Promise.all
    const [req1, req2] = await Promise.all([
      request
        .post('/api/appointments')
        .set('Authorization', `Bearer ${patientToken1}`)
        .send({
          doctorId,
          startTime: targetSlotTime,
          symptomsText: 'Patient 1 chest pain attempt',
          severity: 'Moderate',
        }),
      request
        .post('/api/appointments')
        .set('Authorization', `Bearer ${patientToken2}`)
        .send({
          doctorId,
          startTime: targetSlotTime,
          symptomsText: 'Patient 2 chest pain attempt',
          severity: 'Moderate',
        }),
    ]);

    const statuses = [req1.status, req2.status].sort();

    // Verify: Exactly one succeeds (201) and exactly one receives conflict (409)
    expect(statuses).toEqual([201, 409]);

    // Verify: Database contains exactly one active appointment for this slot
    const activeAppts = await prisma.appointment.findMany({
      where: {
        doctorId,
        startTime: new Date(targetSlotTime),
        status: { notIn: ['CANCELLED'] },
      },
    });

    expect(activeAppts.length).toBe(1);
  });
});
