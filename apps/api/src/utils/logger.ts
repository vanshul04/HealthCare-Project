export type EventType =
  | 'AUTH_LOGIN'
  | 'AUTH_REGISTER'
  | 'APPOINTMENT_CREATED'
  | 'APPOINTMENT_CONFLICT'
  | 'SLOT_HELD'
  | 'SLOT_EXPIRED'
  | 'DOCTOR_LEAVE_CREATED'
  | 'NOTIFICATION_ENQUEUED'
  | 'NOTIFICATION_FAILED'
  | 'NOTIFICATION_RETRY'
  | 'AI_SUMMARY_GENERATED'
  | 'AI_SUMMARY_FAILED'
  | 'CALENDAR_SYNC_SUCCESS'
  | 'CALENDAR_SYNC_FAILED';

export class Logger {
  static log(event: EventType, details: Record<string, any>) {
    const sanitized = { ...details };
    // Redact sensitive fields if inadvertently passed
    delete sanitized.password;
    delete sanitized.passwordHash;
    delete sanitized.accessToken;
    delete sanitized.refreshToken;
    delete sanitized.jwtSecret;

    const logPayload = {
      timestamp: new Date().toISOString(),
      event,
      ...sanitized,
    };

    console.log(JSON.stringify(logPayload));
  }

  static warn(event: EventType, details: Record<string, any>) {
    const sanitized = { ...details };
    delete sanitized.password;
    delete sanitized.passwordHash;

    console.warn(JSON.stringify({ timestamp: new Date().toISOString(), level: 'WARN', event, ...sanitized }));
  }

  static error(event: EventType, details: Record<string, any>) {
    const sanitized = { ...details };
    delete sanitized.password;

    console.error(JSON.stringify({ timestamp: new Date().toISOString(), level: 'ERROR', event, ...sanitized }));
  }
}
