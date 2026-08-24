import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth';
import * as apptService from './appointments.service';

export const holdSlot = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, error: { message: 'Unauthorized' } });
    const hold = await apptService.createSlotHold(req.user.id, req.body);
    return res.status(201).json({ success: true, data: hold });
  } catch (error: any) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: { code: error.code || 'SLOT_HELD', message: error.message },
      });
    }
    next(error);
  }
};

export const bookAppointment = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, error: { message: 'Unauthorized' } });
    const appt = await apptService.bookAppointment(req.user.id, req.body);
    return res.status(201).json({ success: true, data: appt });
  } catch (error: any) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: { code: error.code || 'SLOT_UNAVAILABLE', message: error.message },
      });
    }
    next(error);
  }
};

export const getAppointments = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, error: { message: 'Unauthorized' } });
    const appts = await apptService.listAppointments(req.user.id, req.user.role);
    return res.json({ success: true, data: appts });
  } catch (error) {
    next(error);
  }
};

export const getAppointment = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, error: { message: 'Unauthorized' } });
    const { id } = req.params;
    const appt = await apptService.getAppointmentById(id, req.user.id, req.user.role);
    return res.json({ success: true, data: appt });
  } catch (error: any) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: { code: error.code || 'FORBIDDEN', message: error.message },
      });
    }
    next(error);
  }
};

export const cancelAppointment = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, error: { message: 'Unauthorized' } });
    const { id } = req.params;
    const { reason } = req.body;
    const appt = await apptService.cancelAppointment(id, req.user.id, req.user.role, reason);
    return res.json({ success: true, data: appt });
  } catch (error: any) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: { code: error.code || 'BAD_REQUEST', message: error.message },
      });
    }
    next(error);
  }
};

export const addVisitNotes = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, error: { message: 'Unauthorized' } });
    const { id } = req.params;
    const visit = await apptService.recordVisitNotes(id, req.user.id, req.body);
    return res.status(201).json({ success: true, data: visit });
  } catch (error: any) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: { code: error.code || 'FORBIDDEN', message: error.message },
      });
    }
    next(error);
  }
};

export const addPrescription = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, error: { message: 'Unauthorized' } });
    const { id } = req.params;
    const rx = await apptService.addPrescription(id, req.user.id, req.body);
    return res.status(201).json({ success: true, data: rx });
  } catch (error: any) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: { code: error.code || 'FORBIDDEN', message: error.message },
      });
    }
    next(error);
  }
};
