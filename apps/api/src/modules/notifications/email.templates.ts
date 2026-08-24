import { NotificationType } from '@prisma/client';

export interface EmailContent {
  subject: string;
  html: string;
}

export const renderEmailTemplate = (type: NotificationType, data: any): EmailContent => {
  switch (type) {
    case NotificationType.APPOINTMENT_BOOKED:
      return {
        subject: `Appointment Confirmed with ${data.doctorName}`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
            <h2 style="color: #0284c7;">Healthcare Appointment Confirmed</h2>
            <p>Dear ${data.patientName},</p>
            <p>Your appointment has been successfully scheduled.</p>
            <div style="background-color: #f0f9ff; border-left: 4px solid #0284c7; padding: 15px; margin: 20px 0;">
              <p><strong>Doctor:</strong> ${data.doctorName} (${data.specialization})</p>
              <p><strong>Date & Time:</strong> ${new Date(data.startTime).toLocaleString()}</p>
            </div>
            <p>Thank you for choosing Healthcare Manager.</p>
          </div>
        `,
      };

    case NotificationType.APPOINTMENT_CANCELLED:
      return {
        subject: `Appointment Cancelled: ${data.doctorName}`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
            <h2 style="color: #ef4444;">Appointment Cancellation</h2>
            <p>Dear ${data.patientName},</p>
            <p>Your appointment scheduled for <strong>${new Date(data.startTime).toLocaleString()}</strong> with ${data.doctorName} has been cancelled.</p>
            <p>Reason: ${data.reason || 'User cancelled'}</p>
          </div>
        `,
      };

    case NotificationType.DOCTOR_LEAVE_CONFLICT:
      return {
        subject: `Reschedule Required: Appointment with ${data.doctorName}`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
            <h2 style="color: #f59e0b;">Action Required: Appointment Reschedule</h2>
            <p>Dear ${data.patientName},</p>
            <p>Dr. ${data.doctorName} is unavailable on <strong>${new Date(data.startTime).toLocaleString()}</strong> due to approved medical leave.</p>
            <p>Please log in to your patient portal to select an alternative time slot.</p>
          </div>
        `,
      };

    case NotificationType.APPOINTMENT_REMINDER:
      return {
        subject: `Reminder: Upcoming Appointment Tomorrow with ${data.doctorName}`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
            <h2 style="color: #0284c7;">Appointment Reminder</h2>
            <p>Dear ${data.patientName},</p>
            <p>This is a reminder for your upcoming appointment tomorrow at <strong>${new Date(data.startTime).toLocaleString()}</strong> with ${data.doctorName}.</p>
          </div>
        `,
      };

    case NotificationType.MEDICATION_REMINDER:
      return {
        subject: `Medication Reminder: ${data.medicationName}`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
            <h2 style="color: #10b981;">Medication Reminder</h2>
            <p>Dear ${data.patientName},</p>
            <p>It's time to take your prescribed medication: <strong>${data.medicationName}</strong> (${data.dosage}).</p>
            <p>Instructions: ${data.instructions || 'Take as directed by doctor.'}</p>
          </div>
        `,
      };

    default:
      return {
        subject: 'Healthcare Notification',
        html: `<p>${data.body || 'You have a new update in Healthcare Manager.'}</p>`,
      };
  }
};
