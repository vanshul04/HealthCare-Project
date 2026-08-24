import { Request, Response, NextFunction } from 'express';
import * as doctorService from './doctors.service';
import { getDoctorAvailability } from '../availability/availability.service';
import { AuthRequest } from '../../middleware/auth';

export const getDoctors = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { specializationId, search } = req.query;
    const doctors = await doctorService.listDoctors(
      specializationId as string | undefined,
      search as string | undefined
    );
    return res.json({ success: true, data: doctors });
  } catch (error) {
    next(error);
  }
};

export const getDoctor = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const doctor = await doctorService.getDoctorById(id);
    return res.json({ success: true, data: doctor });
  } catch (error) {
    next(error);
  }
};

export const getAvailability = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { date } = req.query;

    if (!date || typeof date !== 'string') {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_INPUT', message: 'Query parameter date (YYYY-MM-DD) is required' },
      });
    }

    const slots = await getDoctorAvailability(id, date);
    return res.json({ success: true, data: { doctorId: id, date, slots } });
  } catch (error) {
    next(error);
  }
};

export const createDoctor = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const doctor = await doctorService.createDoctor(req.body);
    return res.status(201).json({ success: true, data: doctor });
  } catch (error) {
    next(error);
  }
};

export const updateWorkingHours = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { workingHours } = req.body;
    const updated = await doctorService.updateWorkingHours(id, workingHours);
    return res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

export const addLeave = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await doctorService.addDoctorLeave(req.body);
    return res.status(201).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};
