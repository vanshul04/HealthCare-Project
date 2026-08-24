import { google } from 'googleapis';
import { prisma } from '../../utils/prisma';
import { config } from '../../config';

const createOAuth2Client = () => {
  return new google.auth.OAuth2(
    config.google.clientId,
    config.google.clientSecret,
    config.google.redirectUri
  );
};

export class CalendarService {
  static getAuthUrl(userId: string): string {
    if (config.google.enableMock) {
      return `${config.apiUrl}/api/calendar/callback?code=mock-auth-code&state=${userId}`;
    }

    const oauth2Client = createOAuth2Client();
    return oauth2Client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: ['https://www.googleapis.com/auth/calendar'],
      state: userId,
    });
  }

  static async handleCallback(code: string, userId: string) {
    if (config.google.enableMock) {
      const conn = await prisma.calendarConnection.upsert({
        where: { userId },
        update: {
          accessToken: 'mock-access-token',
          refreshToken: 'mock-refresh-token',
          isConnected: true,
        },
        create: {
          userId,
          provider: 'GOOGLE',
          accessToken: 'mock-access-token',
          refreshToken: 'mock-refresh-token',
          isConnected: true,
        },
      });
      return conn;
    }

    const oauth2Client = createOAuth2Client();
    const { tokens } = await oauth2Client.getToken(code);

    const conn = await prisma.calendarConnection.upsert({
      where: { userId },
      update: {
        accessToken: tokens.access_token || '',
        refreshToken: tokens.refresh_token || undefined,
        expiryDate: tokens.expiry_date ? BigInt(tokens.expiry_date) : undefined,
        isConnected: true,
      },
      create: {
        userId,
        provider: 'GOOGLE',
        accessToken: tokens.access_token || '',
        refreshToken: tokens.refresh_token || undefined,
        expiryDate: tokens.expiry_date ? BigInt(tokens.expiry_date) : undefined,
        isConnected: true,
      },
    });

    return conn;
  }

  static async syncAppointmentEvent(appointmentId: string) {
    try {
      const appt = await prisma.appointment.findUnique({
        where: { id: appointmentId },
        include: {
          patient: { include: { user: { include: { calendarConnection: true } } } },
          doctor: { include: { user: { include: { calendarConnection: true } } } },
        },
      });

      if (!appt) return;

      // Check if either patient or doctor has connected Google Calendar
      const connection = appt.patient.user.calendarConnection || appt.doctor.user.calendarConnection;

      if (!connection || !connection.isConnected) {
        return; // No calendar connection active
      }

      if (config.google.enableMock) {
        const mockExternalId = `google-event-${appointmentId}`;
        await prisma.calendarEvent.upsert({
          where: { appointmentId },
          update: { status: 'SYNCED', syncError: null },
          create: {
            appointmentId,
            calendarConnectionId: connection.id,
            externalEventId: mockExternalId,
            status: 'SYNCED',
          },
        });
        return;
      }

      const oauth2Client = createOAuth2Client();
      oauth2Client.setCredentials({
        access_token: connection.accessToken,
        refresh_token: connection.refreshToken || undefined,
      });

      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

      const existingEvent = await prisma.calendarEvent.findUnique({
        where: { appointmentId },
      });

      const eventBody = {
        summary: `Medical Appointment with ${appt.doctor.user.name}`,
        description: `Healthcare appointment. Patient: ${appt.patient.user.name}`,
        start: { dateTime: appt.startTime.toISOString() },
        end: { dateTime: appt.endTime.toISOString() },
      };

      if (existingEvent) {
        // Update existing calendar event
        await calendar.events.update({
          calendarId: 'primary',
          eventId: existingEvent.externalEventId,
          requestBody: eventBody,
        });

        await prisma.calendarEvent.update({
          where: { appointmentId },
          data: { status: 'SYNCED', syncError: null },
        });
      } else {
        // Create new calendar event
        const res = await calendar.events.insert({
          calendarId: 'primary',
          requestBody: eventBody,
        });

        if (res.data.id) {
          await prisma.calendarEvent.create({
            data: {
              appointmentId,
              calendarConnectionId: connection.id,
              externalEventId: res.data.id,
              status: 'SYNCED',
            },
          });
        }
      }
    } catch (err: any) {
      console.warn(`Calendar sync failed for appointment ${appointmentId}:`, err);
      // Record calendar sync failure without breaking appointment
      const existing = await prisma.calendarEvent.findUnique({ where: { appointmentId } });
      if (existing) {
        await prisma.calendarEvent.update({
          where: { appointmentId },
          data: { status: 'FAILED', syncError: err.message || String(err) },
        });
      }
    }
  }

  static async cancelAppointmentEvent(appointmentId: string) {
    try {
      const calendarEvent = await prisma.calendarEvent.findUnique({
        where: { appointmentId },
        include: { calendarConnection: true },
      });

      if (!calendarEvent) return;

      if (config.google.enableMock) {
        await prisma.calendarEvent.update({
          where: { appointmentId },
          data: { status: 'REMOVED' },
        });
        return;
      }

      const oauth2Client = createOAuth2Client();
      oauth2Client.setCredentials({
        access_token: calendarEvent.calendarConnection.accessToken,
        refresh_token: calendarEvent.calendarConnection.refreshToken || undefined,
      });

      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

      await calendar.events.delete({
        calendarId: 'primary',
        eventId: calendarEvent.externalEventId,
      });

      await prisma.calendarEvent.update({
        where: { appointmentId },
        data: { status: 'REMOVED' },
      });
    } catch (err) {
      console.warn(`Failed to delete calendar event for appointment ${appointmentId}:`, err);
    }
  }
}
