import nodemailer from 'nodemailer';
import { prisma } from '../../utils/prisma';
import { config } from '../../config';
import { NotificationType, NotificationStatus } from '@prisma/client';
import { renderEmailTemplate } from './email.templates';
import { Logger } from '../../utils/logger';

let transporter = nodemailer.createTransport({
  host: config.smtp.host,
  port: config.smtp.port,
  secure: config.smtp.port === 465,
  auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
});

export interface EnqueueNotificationInput {
  userId: string;
  type: NotificationType;
  recipientEmail: string;
  subject?: string;
  body?: string;
  templateData?: any;
  idempotencyKey?: string;
}

export const enqueueNotification = async (input: EnqueueNotificationInput) => {
  const template = renderEmailTemplate(input.type, input.templateData || { body: input.body, patientName: 'User' });
  const subject = input.subject || template.subject;
  const body = input.body || template.html;

  try {
    // If idempotency key provided, check for existing notification
    if (input.idempotencyKey) {
      const existing = await prisma.notification.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing) {
        Logger.log('NOTIFICATION_ENQUEUED', { duplicateSkipped: true, idempotencyKey: input.idempotencyKey });
        return existing;
      }
    }

    const notification = await prisma.notification.create({
      data: {
        idempotencyKey: input.idempotencyKey,
        userId: input.userId,
        type: input.type,
        recipientEmail: input.recipientEmail,
        subject,
        body,
        status: NotificationStatus.PENDING,
        attempts: 0,
      },
    });

    Logger.log('NOTIFICATION_ENQUEUED', { notificationId: notification.id, recipient: input.recipientEmail });

    // Process notification asynchronously - email failure MUST NOT throw error to caller
    processNotification(notification.id).catch((err) => {
      Logger.error('NOTIFICATION_FAILED', { notificationId: notification.id, error: err.message });
    });

    return notification;
  } catch (err: any) {
    Logger.error('NOTIFICATION_FAILED', { error: err.message });
    // Return null or empty notification rather than failing parent business transaction
    return null;
  }
};

export const processNotification = async (notificationId: string): Promise<boolean> => {
  const notification = await prisma.notification.findUnique({
    where: { id: notificationId },
  });

  if (!notification || notification.status === NotificationStatus.SENT) {
    return true;
  }

  const attemptNumber = notification.attempts + 1;
  const now = new Date();

  try {
    if (config.smtp.enableMock) {
      console.log(`[MOCK EMAIL SENT] To: ${notification.recipientEmail} | Subject: ${notification.subject}`);
    } else {
      await transporter.sendMail({
        from: config.smtp.from,
        to: notification.recipientEmail,
        subject: notification.subject,
        html: notification.body,
      });
    }

    await prisma.$transaction([
      prisma.notification.update({
        where: { id: notificationId },
        data: {
          status: NotificationStatus.SENT,
          attempts: attemptNumber,
          lastAttemptAt: now,
          sentAt: now,
          error: null,
        },
      }),
      prisma.notificationAttempt.create({
        data: {
          notificationId,
          attemptNumber,
          status: 'SUCCESS',
          attemptedAt: now,
        },
      }),
    ]);

    return true;
  } catch (err: any) {
    const errorMsg = err.message || String(err);
    Logger.warn('NOTIFICATION_RETRY', { notificationId, attemptNumber, error: errorMsg });

    const newStatus = attemptNumber >= 5 ? NotificationStatus.FAILED : NotificationStatus.PENDING;

    await prisma.$transaction([
      prisma.notification.update({
        where: { id: notificationId },
        data: {
          status: newStatus,
          attempts: attemptNumber,
          lastAttemptAt: now,
          error: errorMsg,
        },
      }),
      prisma.notificationAttempt.create({
        data: {
          notificationId,
          attemptNumber,
          status: 'FAILED',
          error: errorMsg,
          attemptedAt: now,
        },
      }),
    ]);

    return false;
  }
};

export const retryFailedNotifications = async () => {
  const pendingOrFailed = await prisma.notification.findMany({
    where: {
      status: { in: [NotificationStatus.PENDING, NotificationStatus.FAILED] },
      attempts: { lt: 5 },
    },
    take: 20,
  });

  for (const notif of pendingOrFailed) {
    await processNotification(notif.id);
  }
};
