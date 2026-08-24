import { prisma } from '../../utils/prisma';
import {
  holdSlotSchema,
  bookAppointmentSchema,
  symptomSubmissionSchema,
  addVisitNotesSchema,
  addPrescriptionSchema,
  NotificationType,
} from '@healthcare/shared';
import { AppointmentStatus } from '@prisma/client';
import { AiService } from '../ai/ai.service';
import { enqueueNotification } from '../notifications/notification.service';
import { CalendarService } from '../calendar/calendar.service';
import { Logger } from '../../utils/logger';

// State Machine Allowed Transitions
const VALID_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  [AppointmentStatus.PENDING]: [AppointmentStatus.CONFIRMED, AppointmentStatus.CANCELLED],
  [AppointmentStatus.CONFIRMED]: [AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED, AppointmentStatus.REQUIRES_RESCHEDULE],
  [AppointmentStatus.REQUIRES_RESCHEDULE]: [AppointmentStatus.CONFIRMED, AppointmentStatus.CANCELLED],
  [AppointmentStatus.COMPLETED]: [],
  [AppointmentStatus.CANCELLED]: [],
};

export const validateStateTransition = (currentStatus: AppointmentStatus, nextStatus: AppointmentStatus) => {
  const allowed = VALID_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(nextStatus)) {
    const error: any = new Error(`Invalid status transition from ${currentStatus} to ${nextStatus}`);
    error.statusCode = 400;
    error.code = 'INVALID_STATE_TRANSITION';
    throw error;
  }
};

export const createSlotHold = async (patientId: string, input: any) => {
  const validated = holdSlotSchema.parse(input);
  const startTime = new Date(validated.startTime);

  const doctor = await prisma.doctorProfile.findUnique({
    where: { id: validated.doctorId },
  });
  if (!doctor) throw new Error('Doctor not found');

  const slotDurationMs = doctor.slotDurationMinutes * 60 * 1000;
  const endTime = new Date(startTime.getTime() + slotDurationMs);

  return prisma.$transaction(async (tx) => {
    // 1. Transactionally lock doctor profile row to serialize concurrent hold attempts
    await tx.$executeRaw`SELECT 1 FROM "DoctorProfile" WHERE "id"::text = ${validated.doctorId} FOR UPDATE`;

    // 2. Check existing active appointments
    const existingAppt = await tx.appointment.findFirst({
      where: {
        doctorId: validated.doctorId,
        startTime,
        status: { notIn: [AppointmentStatus.CANCELLED] },
      },
    });

    if (existingAppt) {
      Logger.warn('SLOT_EXPIRED', { doctorId: validated.doctorId, startTime });
      const error: any = new Error('This appointment slot is no longer available.');
      error.code = 'SLOT_UNAVAILABLE';
      error.statusCode = 409;
      throw error;
    }

    // 3. Check active non-expired holds by other patients
    const now = new Date();
    const existingHold = await tx.slotHold.findFirst({
      where: {
        doctorId: validated.doctorId,
        startTime,
        expiresAt: { gt: now },
        isConfirmed: false,
        patientId: { not: patientId },
      },
    });

    if (existingHold) {
      const error: any = new Error('This slot is currently being held by another patient.');
      error.code = 'SLOT_HELD';
      error.statusCode = 409;
      throw error;
    }

    const expiresAt = new Date(now.getTime() + 5 * 60 * 1000);

    const hold = await tx.slotHold.create({
      data: {
        doctorId: validated.doctorId,
        patientId,
        startTime,
        endTime,
        expiresAt,
      },
    });

    Logger.log('SLOT_HELD', { holdId: hold.id, patientId, expiresAt: hold.expiresAt });

    return {
      holdId: hold.id,
      doctorId: hold.doctorId,
      startTime: hold.startTime,
      endTime: hold.endTime,
      expiresAt: hold.expiresAt,
    };
  });
};

export const bookAppointment = async (patientId: string, input: any) => {
  const validated = bookAppointmentSchema.parse(input);
  const startTime = new Date(validated.startTime);

  const patientProfile = await prisma.patientProfile.findUnique({
    where: { userId: patientId },
    include: { user: true },
  });
  if (!patientProfile) throw new Error('Patient profile not found');

  const doctor = await prisma.doctorProfile.findUnique({
    where: { id: validated.doctorId },
    include: { user: true },
  });
  if (!doctor) throw new Error('Doctor not found');

  const slotDurationMs = doctor.slotDurationMinutes * 60 * 1000;
  const endTime = new Date(startTime.getTime() + slotDurationMs);

  // SERVER-SIDE TRANSACTIONAL DOUBLE-BOOKING PREVENTION WITH PESSIMISTIC LOCKING
  const appointment = await prisma.$transaction(async (tx) => {
    // Lock Doctor Profile row FOR UPDATE to serialize concurrent booking attempts for this doctor
    await tx.$executeRaw`SELECT 1 FROM "DoctorProfile" WHERE "id"::text = ${validated.doctorId} FOR UPDATE`;

    // 1. Double-check if slot is already booked by another committed transaction
    const existingAppointment = await tx.appointment.findFirst({
      where: {
        doctorId: validated.doctorId,
        startTime,
        status: { notIn: [AppointmentStatus.CANCELLED] },
      },
    });

    if (existingAppointment) {
      Logger.warn('APPOINTMENT_CONFLICT', { doctorId: validated.doctorId, startTime });
      const error: any = new Error('This appointment slot is no longer available.');
      error.code = 'SLOT_UNAVAILABLE';
      error.statusCode = 409;
      throw error;
    }

    // 2. Check doctor leave
    const leaveConflict = await tx.doctorLeave.findFirst({
      where: {
        doctorId: validated.doctorId,
        startDate: { lte: endTime },
        endDate: { gte: startTime },
      },
    });

    if (leaveConflict) {
      const error: any = new Error('Doctor is on leave during this time slot.');
      error.code = 'DOCTOR_ON_LEAVE';
      error.statusCode = 409;
      throw error;
    }

    // 3. Confirm hold if provided
    if (validated.holdId) {
      const hold = await tx.slotHold.findUnique({ where: { id: validated.holdId } });
      if (!hold || hold.expiresAt < new Date() || hold.patientId !== patientId) {
        const error: any = new Error('Slot hold has expired or is invalid.');
        error.code = 'HOLD_EXPIRED';
        error.statusCode = 409;
        throw error;
      }
      await tx.slotHold.update({
        where: { id: validated.holdId },
        data: { isConfirmed: true },
      });
    }

    // 4. Create appointment (status: CONFIRMED)
    const appt = await tx.appointment.create({
      data: {
        patientId: patientProfile.id,
        doctorId: doctor.id,
        startTime,
        endTime,
        status: AppointmentStatus.CONFIRMED,
      },
    });

    // 5. Save symptom submission
    await tx.symptomSubmission.create({
      data: {
        appointmentId: appt.id,
        symptomsText: validated.symptomsText,
        symptomDuration: validated.symptomDuration,
        severity: validated.severity,
      },
    });

    Logger.log('APPOINTMENT_CREATED', { appointmentId: appt.id, doctorId: doctor.id, startTime });

    return appt;
  });

  // 6. Generate AI Pre-Visit Summary (AI failure MUST NOT block booking transaction)
  generatePreVisitSummaryAsync(appointment.id, validated.symptomsText, validated.severity).catch((err) => {
    Logger.error('AI_SUMMARY_FAILED', { appointmentId: appointment.id, error: err.message });
  });

  // 7. Enqueue notification with idempotency key
  const idempotencyKey = `booking-email-${appointment.id}`;
  await enqueueNotification({
    idempotencyKey,
    userId: patientProfile.userId,
    type: NotificationType.APPOINTMENT_BOOKED,
    recipientEmail: patientProfile.user.email,
    templateData: {
      patientName: patientProfile.user.name,
      doctorName: doctor.user.name,
      specialization: doctor.specializationId,
      startTime: appointment.startTime,
    },
  });

  // 8. Trigger Google Calendar Sync
  CalendarService.syncAppointmentEvent(appointment.id).catch((err) => {
    Logger.error('CALENDAR_SYNC_FAILED', { appointmentId: appointment.id, error: err.message });
  });

  return getAppointmentById(appointment.id, patientId, 'PATIENT');
};

export const getAppointmentById = async (appointmentId: string, userId?: string, role?: string) => {
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: {
      patient: { include: { user: { select: { id: true, name: true, email: true, phone: true } } } },
      doctor: {
        include: {
          user: { select: { id: true, name: true, email: true, phone: true } },
          specialization: true,
        },
      },
      symptomSubmission: true,
      preVisitSummary: true,
      visit: {
        include: {
          prescription: { include: { medications: true } },
          postVisitSummary: true,
        },
      },
      calendarEvent: true,
    },
  });

  if (!appointment) {
    const error: any = new Error('Appointment not found');
    error.statusCode = 404;
    throw error;
  }

  // SECURITY IDOR CHECK
  if (role && userId) {
    if (role === 'PATIENT' && appointment.patient.userId !== userId) {
      const error: any = new Error('Access denied for this appointment');
      error.statusCode = 403;
      throw error;
    }
    if (role === 'DOCTOR' && appointment.doctor.userId !== userId) {
      const error: any = new Error('Access denied for this appointment');
      error.statusCode = 403;
      throw error;
    }
  }

  const careTimeline = buildCareTimeline(appointment);
  const preparationScore = buildPreparationScore(appointment);

  return {
    ...appointment,
    careTimeline,
    preparationScore,
  };
};

export const listAppointments = async (userId: string, role: string) => {
  const where: any = {};

  if (role === 'PATIENT') {
    const patient = await prisma.patientProfile.findUnique({ where: { userId } });
    if (!patient) return [];
    where.patientId = patient.id;
  } else if (role === 'DOCTOR') {
    const doctor = await prisma.doctorProfile.findUnique({ where: { userId } });
    if (!doctor) return [];
    where.doctorId = doctor.id;
  }

  const appointments = await prisma.appointment.findMany({
    where,
    include: {
      patient: { include: { user: { select: { name: true, email: true } } } },
      doctor: {
        include: {
          user: { select: { name: true, email: true } },
          specialization: true,
        },
      },
      symptomSubmission: true,
      preVisitSummary: true,
      visit: { include: { prescription: true, postVisitSummary: true } },
    },
    orderBy: { startTime: 'desc' },
  });

  return appointments.map((appt) => ({
    ...appt,
    preparationScore: buildPreparationScore(appt),
  }));
};

export const cancelAppointment = async (appointmentId: string, requestingUserId: string, role: string, reason?: string) => {
  const existing = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: { patient: true, doctor: true },
  });

  if (!existing) {
    const error: any = new Error('Appointment not found');
    error.statusCode = 404;
    throw error;
  }

  // IDOR Check
  if (role === 'PATIENT' && existing.patient.userId !== requestingUserId) {
    const error: any = new Error('Access denied');
    error.statusCode = 403;
    throw error;
  }
  if (role === 'DOCTOR' && existing.doctor.userId !== requestingUserId) {
    const error: any = new Error('Access denied');
    error.statusCode = 403;
    throw error;
  }

  // Enforce state machine allowed transitions
  validateStateTransition(existing.status, AppointmentStatus.CANCELLED);

  const appt = await prisma.appointment.update({
    where: { id: appointmentId },
    data: {
      status: AppointmentStatus.CANCELLED,
      cancelReason: reason || 'Cancelled by user',
    },
    include: {
      patient: { include: { user: true } },
      doctor: { include: { user: true } },
    },
  });

  await enqueueNotification({
    idempotencyKey: `cancel-email-${appointmentId}`,
    userId: appt.patient.userId,
    type: NotificationType.APPOINTMENT_CANCELLED,
    recipientEmail: appt.patient.user.email,
    templateData: {
      patientName: appt.patient.user.name,
      doctorName: appt.doctor.user.name,
      startTime: appt.startTime,
      reason: appt.cancelReason,
    },
  });

  CalendarService.cancelAppointmentEvent(appointmentId).catch((err) => {
    Logger.error('CALENDAR_SYNC_FAILED', { appointmentId, error: err.message });
  });

  return appt;
};

export const recordVisitNotes = async (appointmentId: string, doctorUserId: string, input: any) => {
  const validated = addVisitNotesSchema.parse(input);

  const doctor = await prisma.doctorProfile.findUnique({ where: { userId: doctorUserId } });
  if (!doctor) throw new Error('Doctor profile not found');

  const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId } });
  if (!appointment) throw new Error('Appointment not found');

  if (appointment.doctorId !== doctor.id) {
    const error: any = new Error('Doctor is not assigned to this appointment');
    error.statusCode = 403;
    throw error;
  }

  // State Machine transition to COMPLETED
  validateStateTransition(appointment.status, AppointmentStatus.COMPLETED);

  const visit = await prisma.visit.upsert({
    where: { appointmentId },
    update: {
      clinicalNotes: validated.clinicalNotes,
      diagnosis: validated.diagnosis,
    },
    create: {
      appointmentId,
      doctorId: doctor.id,
      clinicalNotes: validated.clinicalNotes,
      diagnosis: validated.diagnosis,
    },
  });

  await prisma.appointment.update({
    where: { id: appointmentId },
    data: { status: AppointmentStatus.COMPLETED },
  });

  return visit;
};

export const addPrescription = async (appointmentId: string, doctorUserId: string, input: any) => {
  const validated = addPrescriptionSchema.parse(input);

  const doctor = await prisma.doctorProfile.findUnique({ where: { userId: doctorUserId } });
  if (!doctor) throw new Error('Doctor profile not found');

  const visit = await prisma.visit.findUnique({
    where: { appointmentId },
    include: { prescription: true, appointment: true },
  });

  if (!visit) throw new Error('Visit notes must be created before prescription');

  if (visit.doctorId !== doctor.id) {
    const error: any = new Error('Doctor is not assigned to this appointment');
    error.statusCode = 403;
    throw error;
  }

  let prescription;
  if (visit.prescription) {
    await prisma.medication.deleteMany({ where: { prescriptionId: visit.prescription.id } });
    prescription = await prisma.prescription.update({
      where: { id: visit.prescription.id },
      data: {
        notes: validated.notes,
        medications: {
          create: validated.medications,
        },
      },
      include: { medications: true },
    });
  } else {
    prescription = await prisma.prescription.create({
      data: {
        visitId: visit.id,
        notes: validated.notes,
        medications: {
          create: validated.medications,
        },
      },
      include: { medications: true },
    });
  }

  generatePostVisitSummaryAsync(visit.id, visit.clinicalNotes, visit.diagnosis || undefined, validated.medications).catch((err) => {
    Logger.error('AI_SUMMARY_FAILED', { visitId: visit.id, error: err.message });
  });

  return prescription;
};

async function generatePreVisitSummaryAsync(appointmentId: string, symptomsText: string, severity: string) {
  const result = await AiService.generatePreVisitSummary(symptomsText, severity);

  await prisma.preVisitSummary.upsert({
    where: { appointmentId },
    update: {
      urgency: result.data.urgency,
      chiefComplaint: result.data.chiefComplaint,
      suggestedQuestions: result.data.suggestedQuestions,
      status: result.isFallback ? 'COMPLETED_FALLBACK' : 'COMPLETED',
      rawAiResponse: result.rawAiResponse,
    },
    create: {
      appointmentId,
      urgency: result.data.urgency,
      chiefComplaint: result.data.chiefComplaint,
      suggestedQuestions: result.data.suggestedQuestions,
      status: result.isFallback ? 'COMPLETED_FALLBACK' : 'COMPLETED',
      rawAiResponse: result.rawAiResponse,
    },
  });
}

async function generatePostVisitSummaryAsync(visitId: string, clinicalNotes: string, diagnosis: string | undefined, medications: any[]) {
  const result = await AiService.generatePostVisitSummary(clinicalNotes, diagnosis, medications);

  await prisma.postVisitSummary.upsert({
    where: { visitId },
    update: {
      summary: result.data.summary,
      medicationSchedule: result.data.medicationSchedule,
      followUpSteps: result.data.followUpSteps,
      status: result.isFallback ? 'COMPLETED_FALLBACK' : 'COMPLETED',
      rawAiResponse: result.rawAiResponse,
    },
    create: {
      visitId,
      summary: result.data.summary,
      medicationSchedule: result.data.medicationSchedule,
      followUpSteps: result.data.followUpSteps,
      status: result.isFallback ? 'COMPLETED_FALLBACK' : 'COMPLETED',
      rawAiResponse: result.rawAiResponse,
    },
  });
}

function buildCareTimeline(appt: any) {
  const timeline: Array<{ title: string; date: string; status: 'completed' | 'pending' | 'in_progress'; details?: string }> = [];

  if (appt.symptomSubmission) {
    timeline.push({
      title: 'Symptoms Submitted',
      date: appt.symptomSubmission.createdAt.toISOString(),
      status: 'completed',
      details: appt.symptomSubmission.symptomsText,
    });
  }

  if (appt.preVisitSummary) {
    timeline.push({
      title: 'AI Pre-Visit Summary Generated',
      date: appt.preVisitSummary.createdAt.toISOString(),
      status: 'completed',
      details: `Urgency: ${appt.preVisitSummary.urgency} | Chief Complaint: ${appt.preVisitSummary.chiefComplaint}`,
    });
  }

  timeline.push({
    title: 'Appointment Booked',
    date: appt.createdAt.toISOString(),
    status: appt.status === 'CONFIRMED' || appt.status === 'COMPLETED' ? 'completed' : 'pending',
    details: `Status: ${appt.status}`,
  });

  if (appt.visit) {
    timeline.push({
      title: 'Doctor Consultation & Notes',
      date: appt.visit.createdAt.toISOString(),
      status: 'completed',
      details: appt.visit.diagnosis || appt.visit.clinicalNotes,
    });

    if (appt.visit.prescription) {
      timeline.push({
        title: 'Prescription Added',
        date: appt.visit.prescription.createdAt.toISOString(),
        status: 'completed',
        details: `${appt.visit.prescription.medications.length} medication(s) prescribed`,
      });
    }

    if (appt.visit.postVisitSummary) {
      timeline.push({
        title: 'Patient-Friendly Summary Generated',
        date: appt.visit.postVisitSummary.createdAt.toISOString(),
        status: 'completed',
        details: appt.visit.postVisitSummary.summary,
      });

      timeline.push({
        title: 'Medication Schedule Active',
        date: appt.visit.postVisitSummary.createdAt.toISOString(),
        status: 'completed',
        details: 'Daily reminders configured for active prescriptions.',
      });
    }
  }

  return timeline;
}

function buildPreparationScore(appt: any) {
  let score = 0;
  const maxScore = 5;
  const checks: Array<{ label: string; pass: boolean }> = [];

  const hasSymptoms = Boolean(appt.symptomSubmission);
  checks.push({ label: 'Symptoms Submitted', pass: hasSymptoms });
  if (hasSymptoms) score++;

  const hasAiPrevisit = Boolean(appt.preVisitSummary);
  checks.push({ label: 'AI Summary Generated', pass: hasAiPrevisit });
  if (hasAiPrevisit) score++;

  const isConfirmed = appt.status === 'CONFIRMED' || appt.status === 'COMPLETED';
  checks.push({ label: 'Appointment Confirmed', pass: isConfirmed });
  if (isConfirmed) score++;

  const isCalendarSynced = appt.calendarEvent?.status === 'SYNCED';
  checks.push({ label: 'Google Calendar Synced', pass: isCalendarSynced });
  if (isCalendarSynced) score++;

  const hasNotesOrPrevious = Boolean(appt.visit) || isConfirmed;
  checks.push({ label: 'Patient Readiness Verified', pass: hasNotesOrPrevious });
  if (hasNotesOrPrevious) score++;

  return {
    score,
    maxScore,
    percentage: Math.round((score / maxScore) * 100),
    label: `Visit Preparation: ${score}/${maxScore}`,
    disclaimer: 'Administrative readiness indicator based on submitted data.',
    checks,
  };
}
