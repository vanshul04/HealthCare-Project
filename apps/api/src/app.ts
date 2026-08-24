import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config';
import { errorHandler } from './middleware/errorHandler';

import authRoutes from './modules/auth/auth.routes';
import doctorRoutes from './modules/doctors/doctors.routes';
import appointmentRoutes from './modules/appointments/appointments.routes';
import calendarRoutes from './modules/calendar/calendar.routes';
import adminRoutes from './modules/admin/admin.routes';

const app = express();

app.use(helmet());
app.use(cors({
  origin: true,
  credentials: true,
}));
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// API Documentation JSON
app.get('/api/docs.json', (req, res) => {
  res.json({
    openapi: '3.0.0',
    info: {
      title: 'Healthcare Appointment & Follow-up Manager API',
      version: '1.0.0',
      description: 'Production REST API for Healthcare Appointment Management, AI Pre/Post-Visit summaries, and Google Calendar sync.',
    },
    paths: {
      '/api/auth/register': { post: { summary: 'Register new user' } },
      '/api/auth/login': { post: { summary: 'User login' } },
      '/api/doctors': { get: { summary: 'List doctors' } },
      '/api/doctors/{id}/availability': { get: { summary: 'Get doctor availability slots' } },
      '/api/appointments/holds': { post: { summary: 'Create slot hold' } },
      '/api/appointments': { post: { summary: 'Book appointment' }, get: { summary: 'List appointments' } },
      '/api/appointments/{id}/visit': { post: { summary: 'Record clinical visit notes' } },
      '/api/appointments/{id}/prescription': { post: { summary: 'Add prescription' } },
      '/api/calendar/connect': { get: { summary: 'Connect Google Calendar' } },
    },
  });
});

// Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/calendar', calendarRoutes);
app.use('/api/admin', adminRoutes);

// Error handling
app.use(errorHandler);

export default app;
