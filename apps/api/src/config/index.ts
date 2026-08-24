import dotenv from 'dotenv';
import path from 'path';

// Load .env from root if available
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '4000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/healthcare_db?schema=public',
  jwtSecret: process.env.JWT_SECRET || 'super-secret-jwt-key-for-healthcare-app',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  
  openai: {
    apiKey: process.env.OPENAI_API_KEY || '',
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    enableMock: process.env.ENABLE_MOCK_AI === 'true' || !process.env.OPENAI_API_KEY,
  },
  
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    redirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:4000/api/calendar/callback',
    enableMock: process.env.ENABLE_MOCK_CALENDAR === 'true' || !process.env.GOOGLE_CLIENT_ID,
  },
  
  smtp: {
    host: process.env.SMTP_HOST || 'localhost',
    port: parseInt(process.env.SMTP_PORT || '1025', 10),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASSWORD || '',
    from: process.env.EMAIL_FROM || 'noreply@healthcare-manager.com',
    enableMock: process.env.ENABLE_MOCK_EMAIL === 'true' || process.env.NODE_ENV === 'development',
  },
  
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  apiUrl: process.env.API_URL || 'http://localhost:4000',
};
