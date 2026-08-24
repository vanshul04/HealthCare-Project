import { Router } from 'express';
import {
  getDoctors,
  getDoctor,
  getAvailability,
  createDoctor,
  updateWorkingHours,
  addLeave,
} from './doctors.controller';
import { authenticateToken, requireRoles } from '../../middleware/auth';
import { Role } from '@prisma/client';

const router = Router();

router.get('/', getDoctors);
router.get('/:id', getDoctor);
router.get('/:id/availability', getAvailability);

// Admin-only endpoints
router.post('/', authenticateToken, requireRoles(Role.ADMIN), createDoctor);
router.put('/:id/working-hours', authenticateToken, requireRoles(Role.ADMIN, Role.DOCTOR), updateWorkingHours);
router.post('/:id/leave', authenticateToken, requireRoles(Role.ADMIN, Role.DOCTOR), addLeave);

export default router;
