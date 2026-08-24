import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { prisma } from '../utils/prisma';
import { Role } from '@prisma/client';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: Role;
    name: string;
    patientProfileId?: string;
    doctorProfileId?: string;
  };
}

export const authenticateToken = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Authentication token required' },
    });
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as {
      id: string;
      email: string;
      role: Role;
      name: string;
    };

    // Attach profile IDs if applicable
    let patientProfileId: string | undefined;
    let doctorProfileId: string | undefined;

    if (decoded.role === Role.PATIENT) {
      const patient = await prisma.patientProfile.findUnique({ where: { userId: decoded.id } });
      patientProfileId = patient?.id;
    } else if (decoded.role === Role.DOCTOR) {
      const doctor = await prisma.doctorProfile.findUnique({ where: { userId: decoded.id } });
      doctorProfileId = doctor?.id;
    }

    req.user = {
      ...decoded,
      patientProfileId,
      doctorProfileId,
    };

    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      error: { code: 'INVALID_TOKEN', message: 'Token is invalid or expired' },
    });
  }
};

export const requireRoles = (...roles: Role[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Access denied for your role' },
      });
    }

    next();
  };
};
