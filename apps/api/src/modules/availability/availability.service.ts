import { prisma } from '../../utils/prisma';
import { AppointmentStatus } from '@prisma/client';

export interface TimeSlot {
  startTime: string; // ISO String
  endTime: string;   // ISO String
  available: boolean;
  reason?: string;
}

export const getDoctorAvailability = async (
  doctorId: string,
  dateStr: string // YYYY-MM-DD
): Promise<TimeSlot[]> => {
  const doctor = await prisma.doctorProfile.findUnique({
    where: { id: doctorId },
    include: {
      workingHours: true,
      leaves: true,
    },
  });

  if (!doctor) {
    throw new Error('Doctor not found');
  }

  // Parse target date in UTC
  const targetDate = new Date(`${dateStr}T00:00:00.000Z`);
  if (isNaN(targetDate.getTime())) {
    throw new Error('Invalid date format. Use YYYY-MM-DD');
  }

  const dayOfWeek = targetDate.getUTCDay(); // 0 = Sunday, 1 = Monday...

  // Check working hours for this day of week
  const workingHoursForDay = doctor.workingHours.find(wh => wh.dayOfWeek === dayOfWeek);
  if (!workingHoursForDay) {
    return []; // Doctor does not work on this day
  }

  // Check if doctor is on leave on this date
  const startOfDay = new Date(`${dateStr}T00:00:00.000Z`);
  const endOfDay = new Date(`${dateStr}T23:59:59.999Z`);

  const isOnLeave = doctor.leaves.some(leave => {
    return leave.startDate <= endOfDay && leave.endDate >= startOfDay;
  });

  if (isOnLeave) {
    return []; // Doctor on leave
  }

  // Parse working start and end time
  const [startHour, startMinute] = workingHoursForDay.startTime.split(':').map(Number);
  const [endHour, endMinute] = workingHoursForDay.endTime.split(':').map(Number);

  const workStart = new Date(targetDate);
  workStart.setUTCHours(startHour, startMinute, 0, 0);

  const workEnd = new Date(targetDate);
  workEnd.setUTCHours(endHour, endMinute, 0, 0);

  // Fetch existing appointments for this doctor on this day
  const existingAppointments = await prisma.appointment.findMany({
    where: {
      doctorId,
      startTime: { gte: startOfDay, lte: endOfDay },
      status: { notIn: [AppointmentStatus.CANCELLED] },
    },
  });

  // Fetch active holds for this doctor on this day
  const now = new Date();
  const activeHolds = await prisma.slotHold.findMany({
    where: {
      doctorId,
      startTime: { gte: startOfDay, lte: endOfDay },
      expiresAt: { gt: now },
      isConfirmed: false,
    },
  });

  const slotDurationMs = doctor.slotDurationMinutes * 60 * 1000;
  const slots: TimeSlot[] = [];

  let currentSlotStart = new Date(workStart);

  while (currentSlotStart.getTime() + slotDurationMs <= workEnd.getTime()) {
    const currentSlotEnd = new Date(currentSlotStart.getTime() + slotDurationMs);
    const slotStartIso = currentSlotStart.toISOString();
    const slotEndIso = currentSlotEnd.toISOString();

    // Check past time
    const isPast = currentSlotStart < now;

    // Check appointment overlap
    const hasAppointment = existingAppointments.some(appt => {
      return appt.startTime < currentSlotEnd && appt.endTime > currentSlotStart;
    });

    // Check hold overlap
    const hasHold = activeHolds.some(hold => {
      return hold.startTime < currentSlotEnd && hold.endTime > currentSlotStart;
    });

    let available = true;
    let reason: string | undefined;

    if (isPast) {
      available = false;
      reason = 'Time has passed';
    } else if (hasAppointment) {
      available = false;
      reason = 'Already booked';
    } else if (hasHold) {
      available = false;
      reason = 'Slot currently on hold';
    }

    slots.push({
      startTime: slotStartIso,
      endTime: slotEndIso,
      available,
      reason,
    });

    currentSlotStart = new Date(currentSlotStart.getTime() + slotDurationMs);
  }

  return slots;
};
