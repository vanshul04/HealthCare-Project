import { Router, Response } from 'express';
import { authenticateToken, requireRoles } from '../../middleware/auth';
import { Role } from '@prisma/client';
import { getSpecializations, createSpecialization } from './specialization.controller';
import { prisma } from '../../utils/prisma';

const router = Router();

router.get('/specializations', getSpecializations);
router.post('/specializations', authenticateToken, requireRoles(Role.ADMIN), createSpecialization);

router.get('/notification-failures', authenticateToken, requireRoles(Role.ADMIN), async (req, res) => {
  const failures = await prisma.notification.findMany({
    where: { status: 'FAILED' },
    include: { attemptsList: true, user: { select: { name: true, email: true } } },
    orderBy: { createdAt: 'desc' },
  });
  return res.json({ success: true, data: failures });
});

router.get('/system-health', authenticateToken, requireRoles(Role.ADMIN), async (req, res) => {
  const doctorCount = await prisma.doctorProfile.count();
  const patientCount = await prisma.patientProfile.count();
  const appointmentCount = await prisma.appointment.count();
  const failedNotificationsCount = await prisma.notification.count({ where: { status: 'FAILED' } });

  return res.json({
    success: true,
    data: {
      status: 'HEALTHY',
      timestamp: new Date().toISOString(),
      counts: {
        doctors: doctorCount,
        patients: patientCount,
        appointments: appointmentCount,
        failedNotifications: failedNotificationsCount,
      },
    },
  });
});

export default router;
