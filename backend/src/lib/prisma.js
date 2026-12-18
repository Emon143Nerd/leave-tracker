import { PrismaClient } from '@prisma/client';

// One client for the whole process. Creating a PrismaClient per request
// opens a new connection pool each time and exhausts the database.
const prisma = new PrismaClient();

export default prisma;
