import { PrismaClient } from '@prisma/client';

// Singleton pattern: Create one instance and reuse it
// This prevents multiple database connections and connection pool exhaustion
const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
});

// Handle graceful shutdown
process.on('beforeExit', async () => {
  await prisma.$disconnect();
});

export default prisma;
