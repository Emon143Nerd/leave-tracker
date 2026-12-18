import bcrypt from 'bcryptjs';
import prisma from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';

// Columns safe to return. Listing fields explicitly (rather than
// deleting passwordHash afterwards) means a sensitive column added
// later cannot leak by accident.
const PUBLIC_FIELDS = {
  id: true,
  name: true,
  email: true,
  role: true,
  department: true,
  createdAt: true,
};

export function listEmployees() {
  return prisma.user.findMany({
    select: PUBLIC_FIELDS,
    orderBy: { name: 'asc' },
  });
}

export async function createEmployee({ name, email, password, role, department }) {
  const passwordHash = await bcrypt.hash(password, 10);

  try {
    return await prisma.user.create({
      data: { name, email, passwordHash, role, department: department ?? null },
      select: PUBLIC_FIELDS,
    });
  } catch (err) {
    // P2002 is Prisma's unique-constraint violation. Letting the database
    // decide is the only way that is actually safe: a check-then-insert
    // can be beaten by a second request arriving between the two steps.
    if (err.code === 'P2002') {
      throw new AppError(409, 'An account with that email already exists');
    }
    throw err;
  }
}
