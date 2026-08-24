import { z } from 'zod';

export enum UserRole {
  PATIENT = 'PATIENT',
  DOCTOR = 'DOCTOR',
  ADMIN = 'ADMIN',
}

export enum AppointmentStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  REQUIRES_RESCHEDULE = 'REQUIRES_RESCHEDULE',
}

export enum UrgencyLevel {
  LOW = 'Low',
  MEDIUM = 'Medium',
  HIGH = 'High',
}

export enum NotificationType {
  APPOINTMENT_BOOKED = 'APPOINTMENT_BOOKED',
  APPOINTMENT_REMINDER = 'APPOINTMENT_REMINDER',
  APPOINTMENT_CANCELLED = 'APPOINTMENT_CANCELLED',
  APPOINTMENT_RESCHEDULED = 'APPOINTMENT_RESCHEDULED',
  DOCTOR_LEAVE_CONFLICT = 'DOCTOR_LEAVE_CONFLICT',
  MEDICATION_REMINDER = 'MEDICATION_REMINDER',
}

export enum NotificationStatus {
  PENDING = 'PENDING',
  SENT = 'SENT',
  FAILED = 'FAILED',
}

// Validation Schemas
export const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name: z.string().min(2, 'Name is required'),
  role: z.nativeEnum(UserRole).default(UserRole.PATIENT),
  phone: z.string().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.string().optional(),
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const createDoctorSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2),
  specializationId: z.string().uuid(),
  bio: z.string().optional(),
  consultationFee: z.number().min(0),
  slotDurationMinutes: z.number().min(15).default(30),
  workingHours: z.array(z.object({
    dayOfWeek: z.number().min(0).max(6),
    startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format HH:MM'),
    endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format HH:MM'),
  })).optional(),
});

export const doctorWorkingHoursSchema = z.object({
  workingHours: z.array(z.object({
    dayOfWeek: z.number().min(0).max(6), // 0=Sunday, 1=Monday...
    startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format HH:MM'),
    endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format HH:MM'),
  })),
});

export const createDoctorLeaveSchema = z.object({
  doctorId: z.string().uuid(),
  startDate: z.string(), // ISO date string
  endDate: z.string(), // ISO date string
  reason: z.string().optional(),
});

export const holdSlotSchema = z.object({
  doctorId: z.string().uuid(),
  startTime: z.string().datetime(), // ISO 8601 UTC
});

export const bookAppointmentSchema = z.object({
  holdId: z.string().uuid().optional(),
  doctorId: z.string().uuid(),
  startTime: z.string().datetime(),
  symptomsText: z.string().min(5, 'Please provide details about your symptoms'),
  symptomDuration: z.string().optional(),
  severity: z.enum(['Mild', 'Moderate', 'Severe']).default('Moderate'),
});

export const symptomSubmissionSchema = z.object({
  appointmentId: z.string().uuid(),
  symptomsText: z.string().min(5, 'Symptoms description required'),
  symptomDuration: z.string().optional(),
  severity: z.enum(['Mild', 'Moderate', 'Severe']).default('Moderate'),
});

export const preVisitSummarySchema = z.object({
  urgency: z.nativeEnum(UrgencyLevel),
  chiefComplaint: z.string(),
  suggestedQuestions: z.tuple([z.string(), z.string(), z.string()]),
});

export const addVisitNotesSchema = z.object({
  appointmentId: z.string().uuid().optional(),
  clinicalNotes: z.string().min(5, 'Clinical notes are required'),
  diagnosis: z.string().optional(),
});

export const prescriptionItemSchema = z.object({
  medicationName: z.string().min(1, 'Medication name required'),
  dosage: z.string().min(1, 'Dosage required'),
  frequency: z.string().min(1, 'Frequency required'),
  duration: z.string().min(1, 'Duration required'),
  instructions: z.string().optional(),
});

export const addPrescriptionSchema = z.object({
  appointmentId: z.string().uuid().optional(),
  notes: z.string().optional(),
  medications: z.array(prescriptionItemSchema).min(1, 'At least one medication is required'),
});

export const postVisitSummarySchema = z.object({
  summary: z.string(),
  medicationSchedule: z.array(z.object({
    medicationName: z.string(),
    dosage: z.string(),
    frequency: z.string(),
    duration: z.string(),
  })),
  followUpSteps: z.array(z.string()),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateDoctorInput = z.infer<typeof createDoctorSchema>;
export type HoldSlotInput = z.infer<typeof holdSlotSchema>;
export type BookAppointmentInput = z.infer<typeof bookAppointmentSchema>;
export type PreVisitSummaryOutput = z.infer<typeof preVisitSummarySchema>;
export type PostVisitSummaryOutput = z.infer<typeof postVisitSummarySchema>;
export type AddPrescriptionInput = z.infer<typeof addPrescriptionSchema>;
