import { Router } from 'express';
import {
  holdSlot,
  bookAppointment,
  getAppointments,
  getAppointment,
  cancelAppointment,
  addVisitNotes,
  addPrescription,
} from './appointments.controller';
import { authenticateToken, requireRoles } from '../../middleware/auth';
import { Role } from '@prisma/client';

const router = Router();

router.use(authenticateToken);

router.post('/holds', requireRoles(Role.PATIENT), holdSlot);
router.post('/', requireRoles(Role.PATIENT), bookAppointment);
router.get('/', getAppointments);
router.get('/:id', getAppointment);
router.post('/:id/cancel', cancelAppointment);

// Doctor clinical actions
router.post('/:id/visit', requireRoles(Role.DOCTOR, Role.ADMIN), addVisitNotes);
router.post('/:id/prescription', requireRoles(Role.DOCTOR, Role.ADMIN), addPrescription);

export default router;
