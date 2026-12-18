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

export async function updateEmployee(id, changes) {
  try {
    return await prisma.user.update({
      where: { id },
      data: changes,
      select: PUBLIC_FIELDS,
    });
  } catch (err) {
    // P2025: the row to update does not exist.
    if (err.code === 'P2025') throw new AppError(404, 'Employee not found');
    throw err;
  }
}

export async function deleteEmployee(id, actingUserId) {
  if (id === actingUserId) {
    throw new AppError(400, 'You cannot delete your own account');
  }

  try {
    await prisma.user.delete({ where: { id } });
  } catch (err) {
    if (err.code === 'P2025') throw new AppError(404, 'Employee not found');

    // P2003: foreign-key violation. LeaveRequest.employeeId is
    // ON DELETE RESTRICT, so Postgres refuses to delete someone who has
    // leave history - the requests would lose their owner. The database
    // enforces the rule; this only turns it into a readable 409.
    if (err.code === 'P2003') {
      throw new AppError(409, 'This employee has leave history and cannot be deleted');
    }
    throw err;
  }
}
