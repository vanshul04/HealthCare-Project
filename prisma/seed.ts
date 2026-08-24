import { PrismaClient, Role, UrgencyLevel, AppointmentStatus } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding healthcare database...');

  // Clean existing data
  await prisma.notificationAttempt.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.calendarEvent.deleteMany();
  await prisma.calendarConnection.deleteMany();
  await prisma.postVisitSummary.deleteMany();
  await prisma.medication.deleteMany();
  await prisma.prescription.deleteMany();
  await prisma.visit.deleteMany();
  await prisma.preVisitSummary.deleteMany();
  await prisma.symptomSubmission.deleteMany();
  await prisma.slotHold.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.doctorLeave.deleteMany();
  await prisma.doctorWorkingHours.deleteMany();
  await prisma.doctorProfile.deleteMany();
  await prisma.patientProfile.deleteMany();
  await prisma.specialization.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();

  // Create Specializations
  const cardio = await prisma.specialization.create({
    data: {
      name: 'Cardiology',
      description: 'Heart and cardiovascular system care.',
    },
  });

  const derm = await prisma.specialization.create({
    data: {
      name: 'Dermatology',
      description: 'Skin, hair, and nail conditions.',
    },
  });

  const peds = await prisma.specialization.create({
    data: {
      name: 'Pediatrics',
      description: 'Medical care for infants, children, and adolescents.',
    },
  });

  const neuro = await prisma.specialization.create({
    data: {
      name: 'Neurology',
      description: 'Disorders of the nervous system and brain.',
    },
  });

  const general = await prisma.specialization.create({
    data: {
      name: 'General Practice',
      description: 'Comprehensive healthcare and routine medical checkups.',
    },
  });

  // Password hashes
  const adminPassword = await bcrypt.hash('admin123', 10);
  const doctorPassword = await bcrypt.hash('doctor123', 10);
  const patientPassword = await bcrypt.hash('patient123', 10);

  // Create Admin
  const adminUser = await prisma.user.create({
    data: {
      email: 'admin@healthcare.com',
      passwordHash: adminPassword,
      name: 'System Admin',
      role: Role.ADMIN,
      phone: '+1-555-0100',
    },
  });

  // Create Doctor 1: Dr. Sarah Jenkins (Cardiology)
  const doctorUser1 = await prisma.user.create({
    data: {
      email: 'doctor.sarah@healthcare.com',
      passwordHash: doctorPassword,
      name: 'Dr. Sarah Jenkins',
      role: Role.DOCTOR,
      phone: '+1-555-0101',
    },
  });

  const doctor1 = await prisma.doctorProfile.create({
    data: {
      userId: doctorUser1.id,
      specializationId: cardio.id,
      bio: 'Board-certified cardiologist with over 12 years of clinical experience in preventative heart health.',
      consultationFee: 150.0,
      slotDurationMinutes: 30,
      workingHours: {
        create: [
          { dayOfWeek: 1, startTime: '09:00', endTime: '17:00' }, // Monday
          { dayOfWeek: 2, startTime: '09:00', endTime: '17:00' }, // Tuesday
          { dayOfWeek: 3, startTime: '09:00', endTime: '17:00' }, // Wednesday
          { dayOfWeek: 4, startTime: '09:00', endTime: '17:00' }, // Thursday
          { dayOfWeek: 5, startTime: '09:00', endTime: '16:00' }, // Friday
        ],
      },
    },
  });

  // Create Doctor 2: Dr. Michael Chang (Dermatology)
  const doctorUser2 = await prisma.user.create({
    data: {
      email: 'doctor.michael@healthcare.com',
      passwordHash: doctorPassword,
      name: 'Dr. Michael Chang',
      role: Role.DOCTOR,
      phone: '+1-555-0102',
    },
  });

  const doctor2 = await prisma.doctorProfile.create({
    data: {
      userId: doctorUser2.id,
      specializationId: derm.id,
      bio: 'Specialist in clinical dermatology, skin cancer screening, and chronic eczema management.',
      consultationFee: 130.0,
      slotDurationMinutes: 30,
      workingHours: {
        create: [
          { dayOfWeek: 1, startTime: '10:00', endTime: '18:00' },
          { dayOfWeek: 3, startTime: '10:00', endTime: '18:00' },
          { dayOfWeek: 5, startTime: '10:00', endTime: '16:00' },
        ],
      },
    },
  });

  // Create Doctor 3: Dr. Emily Rodriguez (General Practice)
  const doctorUser3 = await prisma.user.create({
    data: {
      email: 'doctor.emily@healthcare.com',
      passwordHash: doctorPassword,
      name: 'Dr. Emily Rodriguez',
      role: Role.DOCTOR,
      phone: '+1-555-0103',
    },
  });

  const doctor3 = await prisma.doctorProfile.create({
    data: {
      userId: doctorUser3.id,
      specializationId: general.id,
      bio: 'Primary care physician focused on holistic patient wellness and disease management.',
      consultationFee: 100.0,
      slotDurationMinutes: 30,
      workingHours: {
        create: [
          { dayOfWeek: 1, startTime: '08:30', endTime: '16:30' },
          { dayOfWeek: 2, startTime: '08:30', endTime: '16:30' },
          { dayOfWeek: 3, startTime: '08:30', endTime: '16:30' },
          { dayOfWeek: 4, startTime: '08:30', endTime: '16:30' },
          { dayOfWeek: 5, startTime: '08:30', endTime: '15:00' },
        ],
      },
    },
  });

  // Create Patient: John Doe
  const patientUser = await prisma.user.create({
    data: {
      email: 'patient.john@healthcare.com',
      passwordHash: patientPassword,
      name: 'John Doe (Demo Patient)',
      role: Role.PATIENT,
      phone: '+1-555-0199',
    },
  });

  const patient = await prisma.patientProfile.create({
    data: {
      userId: patientUser.id,
      dateOfBirth: new Date('1990-05-15'),
      gender: 'Male',
      emergencyContact: 'Jane Doe (+1-555-0198)',
    },
  });

  // Create Sample Past Completed Appointment
  const pastDate = new Date();
  pastDate.setDate(pastDate.getDate() - 3);
  pastDate.setHours(10, 0, 0, 0);

  const pastEndDate = new Date(pastDate);
  pastEndDate.setMinutes(pastEndDate.getMinutes() + 30);

  const pastAppt = await prisma.appointment.create({
    data: {
      patientId: patient.id,
      doctorId: doctor1.id,
      startTime: pastDate,
      endTime: pastEndDate,
      status: AppointmentStatus.COMPLETED,
    },
  });

  await prisma.symptomSubmission.create({
    data: {
      appointmentId: pastAppt.id,
      symptomsText: 'Experiencing mild chest tightness during morning exercise and intermittent palpitations for the past 2 weeks.',
      symptomDuration: '2 weeks',
      severity: 'Moderate',
    },
  });

  await prisma.preVisitSummary.create({
    data: {
      appointmentId: pastAppt.id,
      urgency: UrgencyLevel.Medium,
      chiefComplaint: 'Exertional chest tightness and episodic palpitations',
      suggestedQuestions: [
        'What specific activities trigger the chest tightness?',
        'Have you noticed any associated shortness of breath or dizziness?',
        'Do you have a personal or family history of high blood pressure?',
      ],
      status: 'COMPLETED',
      rawAiResponse: 'Generated via structured triage rule.',
    },
  });

  const visit = await prisma.visit.create({
    data: {
      appointmentId: pastAppt.id,
      doctorId: doctor1.id,
      clinicalNotes: 'Patient evaluated for exertional chest tightness. Resting ECG showed normal sinus rhythm. BP 128/82. Commencing trial of low-dose beta blocker and scheduled exercise stress test.',
      diagnosis: 'Mild exertional angina / benign arrhythmia rule-out',
    },
  });

  const rx = await prisma.prescription.create({
    data: {
      visitId: visit.id,
      notes: 'Take with morning meal. Do not skip doses.',
      medications: {
        create: [
          {
            medicationName: 'Metoprolol Succinate',
            dosage: '25mg',
            frequency: 'Once daily',
            duration: '30 days',
            instructions: 'Take in the morning with breakfast.',
          },
        ],
      },
    },
  });

  await prisma.postVisitSummary.create({
    data: {
      visitId: visit.id,
      summary: 'Your doctor reviewed your symptoms of chest tightness during exercise. Initial heart tracings look good. You have been prescribed a mild medication to help manage heart rate during exercise.',
      medicationSchedule: [
        {
          medicationName: 'Metoprolol Succinate',
          dosage: '25mg',
          frequency: 'Once daily (morning)',
          duration: '30 days',
        },
      ],
      followUpSteps: [
        'Take Metoprolol 25mg every morning with breakfast.',
        'Schedule an Exercise Stress Test within 2 weeks.',
        'Avoid strenuous competitive exertion until test results are reviewed.',
      ],
      status: 'COMPLETED',
    },
  });

  // Create Sample Upcoming Appointment
  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + 2);
  futureDate.setHours(14, 0, 0, 0);

  const futureEndDate = new Date(futureDate);
  futureEndDate.setMinutes(futureEndDate.getMinutes() + 30);

  const upcomingAppt = await prisma.appointment.create({
    data: {
      patientId: patient.id,
      doctorId: doctor2.id,
      startTime: futureDate,
      endTime: futureEndDate,
      status: AppointmentStatus.CONFIRMED,
    },
  });

  await prisma.symptomSubmission.create({
    data: {
      appointmentId: upcomingAppt.id,
      symptomsText: 'Dry itchy skin patches on arms and back that flared up over the last month.',
      symptomDuration: '1 month',
      severity: 'Mild',
    },
  });

  await prisma.preVisitSummary.create({
    data: {
      appointmentId: upcomingAppt.id,
      urgency: UrgencyLevel.Low,
      chiefComplaint: 'Pruritic dry skin rash on arms and back',
      suggestedQuestions: [
        'Have you started using any new soaps, detergents, or skincare products?',
        'Do the symptoms worsen in specific environments or temperatures?',
        'Is there any personal or family history of eczema or psoriasis?',
      ],
      status: 'COMPLETED',
    },
  });

  console.log('Database successfully seeded!');
  console.log('Demo Accounts:');
  console.log('Admin: admin@healthcare.com / admin123');
  console.log('Doctor: doctor.sarah@healthcare.com / doctor123');
  console.log('Doctor: doctor.michael@healthcare.com / doctor123');
  console.log('Patient: patient.john@healthcare.com / patient123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
