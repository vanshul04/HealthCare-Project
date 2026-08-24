import app from './app';
import { config } from './config';
import { prisma } from './utils/prisma';

const server = app.listen(config.port, () => {
  console.log(`🚀 Healthcare API server listening on http://localhost:${config.port}`);
  console.log(`Environment: ${config.nodeEnv}`);
});

process.on('SIGTERM', async () => {
  console.log('SIGTERM signal received. Closing server...');
  server.close(async () => {
    await prisma.$disconnect();
    console.log('Server and database connection closed.');
  });
});
