import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../utils/prisma';

export const getSpecializations = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const specializations = await prisma.specialization.findMany({
      orderBy: { name: 'asc' },
    });
    return res.json({ success: true, data: specializations });
  } catch (error) {
    next(error);
  }
};

export const createSpecialization = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, description } = req.body;
    if (!name) {
      return res.status(400).json({ success: false, error: { code: 'INVALID_INPUT', message: 'Name is required' } });
    }

    const spec = await prisma.specialization.create({
      data: { name, description },
    });
    return res.status(201).json({ success: true, data: spec });
  } catch (error) {
    next(error);
  }
};
