import { prisma } from '../../utils/prisma';
import { createDoctorSchema, createDoctorLeaveSchema } from '@healthcare/shared';
import bcrypt from 'bcrypt';
import { Role, AppointmentStatus, NotificationType } from '@prisma/client';
import { getDoctorAvailability } from '../availability/availability.service';
import { enqueueNotification } from '../notifications/notification.service';

export const listDoctors = async (specializationId?: string, search?: string) => {
  const where: any = {};
  if (specializationId) {
    where.specializationId = specializationId;
  }
  if (search) {
    where.user = {
      name: { contains: search, mode: 'insensitive' },
    };
  }

  return prisma.doctorProfile.findMany({
    where,
    include: {
      user: {
        select: { id: true, name: true, email: true, phone: true },
      },
      specialization: true,
      workingHours: true,
    },
  });
};

export const getDoctorById = async (id: string) => {
  const doctor = await prisma.doctorProfile.findUnique({
    where: { id },
    include: {
      user: {
        select: { id: true, name: true, email: true, phone: true },
      },
      specialization: true,
      workingHours: true,
      leaves: {
        where: { endDate: { gte: new Date() } },
      },
    },
  });

  if (!doctor) {
    throw new Error('Doctor not found');
  }

  return doctor;
};

export const createDoctor = async (input: any) => {
  const validated = createDoctorSchema.parse(input);

  const existingUser = await prisma.user.findUnique({ where: { email: validated.email } });
  if (existingUser) {
    throw new Error('Email address is already in use');
  }

  const passwordHash = await bcrypt.hash(validated.password, 10);

  const user = await prisma.user.create({
    data: {
      email: validated.email,
      passwordHash,
      name: validated.name,
      role: Role.DOCTOR,
    },
  });

  const doctorProfile = await prisma.doctorProfile.create({
    data: {
      userId: user.id,
      specializationId: validated.specializationId,
      bio: validated.bio,
      consultationFee: validated.consultationFee,
      slotDurationMinutes: validated.slotDurationMinutes,
      workingHours: validated.workingHours
        ? {
            create: validated.workingHours,
          }
        : {
            create: [
              { dayOfWeek: 1, startTime: '09:00', endTime: '17:00' },
              { dayOfWeek: 2, startTime: '09:00', endTime: '17:00' },
              { dayOfWeek: 3, startTime: '09:00', endTime: '17:00' },
              { dayOfWeek: 4, startTime: '09:00', endTime: '17:00' },
              { dayOfWeek: 5, startTime: '09:00', endTime: '17:00' },
            ],
          },
    },
    include: {
      user: { select: { id: true, name: true, email: true } },
      specialization: true,
      workingHours: true,
    },
  });

  return doctorProfile;
};

export const updateWorkingHours = async (doctorId: string, workingHours: { dayOfWeek: number; startTime: string; endTime: string }[]) => {
  // Replace working hours transactionally
  await prisma.$transaction([
    prisma.doctorWorkingHours.deleteMany({ where: { doctorId } }),
    prisma.doctorWorkingHours.createMany({
      data: workingHours.map(wh => ({
        doctorId,
        dayOfWeek: wh.dayOfWeek,
        startTime: wh.startTime,
        endTime: wh.endTime,
      })),
    }),
  ]);

  return prisma.doctorWorkingHours.findMany({ where: { doctorId } });
};

export const addDoctorLeave = async (input: any) => {
  const validated = createDoctorLeaveSchema.parse(input);
  const startDate = new Date(validated.startDate);
  const endDate = new Date(validated.endDate);

  if (startDate > endDate) {
    throw new Error('Start date cannot be after end date');
  }

  const doctor = await prisma.doctorProfile.findUnique({
    where: { id: validated.doctorId },
    include: { user: true },
  });

  if (!doctor) {
    throw new Error('Doctor not found');
  }

  // 1. Create leave entry
  const leave = await prisma.doctorLeave.create({
    data: {
      doctorId: validated.doctorId,
      startDate,
      endDate,
      reason: validated.reason,
    },
  });

  // 2. Find affected appointments in conflict window
  const affectedAppointments = await prisma.appointment.findMany({
    where: {
      doctorId: validated.doctorId,
      startTime: { lte: endDate },
      endTime: { gte: startDate },
      status: { in: [AppointmentStatus.CONFIRMED, AppointmentStatus.PENDING] },
    },
    include: {
      patient: { include: { user: true } },
      doctor: { include: { user: true } },
    },
  });

  // 3. Mark affected appointments as REQUIRES_RESCHEDULE and send notifications
  for (const appt of affectedAppointments) {
    await prisma.appointment.update({
      where: { id: appt.id },
      data: {
        status: AppointmentStatus.REQUIRES_RESCHEDULE,
        cancelReason: `Doctor Leave: ${validated.reason || 'Doctor unavailable on this date'}`,
      },
    });

    // Notify patient
    await enqueueNotification({
      userId: appt.patient.userId,
      type: NotificationType.DOCTOR_LEAVE_CONFLICT,
      recipientEmail: appt.patient.user.email,
      subject: `Reschedule Required: Appointment with ${appt.doctor.user.name}`,
      body: `Dear ${appt.patient.user.name}, your appointment on ${new Date(appt.startTime).toLocaleString()} with ${appt.doctor.user.name} requires rescheduling due to doctor leave. Please log in to choose a new time.`,
    });
  }

  return {
    leave,
    affectedAppointmentsCount: affectedAppointments.length,
    affectedAppointments: affectedAppointments.map(a => ({
      id: a.id,
      patientName: a.patient.user.name,
      patientEmail: a.patient.user.email,
      startTime: a.startTime,
    })),
  };
};
