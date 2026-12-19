import prisma from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';

// Shared shape for every leave response, so the frontend can rely on
// employee.name and reviewedBy.name being present on all of them.
const LEAVE_INCLUDE = {
  employee: { select: { id: true, name: true, email: true, department: true } },
  reviewedBy: { select: { id: true, name: true } },
};

// Two ranges overlap when each starts on or before the other ends.
// Only PENDING and APPROVED block: a rejected request is not a claim on
// those days. excludeId lets an edit ignore the request being edited.
async function assertNoOverlap(employeeId, startDate, endDate, excludeId = null) {
  const clash = await prisma.leaveRequest.findFirst({
    where: {
      employeeId,
      status: { in: ['PENDING', 'APPROVED'] },
      startDate: { lte: endDate },
      endDate: { gte: startDate },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
  });

  if (clash) {
    throw new AppError(409, 'You already have a request covering some of those dates');
  }
}

export async function createLeave(employeeId, { type, startDate, endDate, reason }) {
  if (endDate < startDate) {
    throw new AppError(400, 'endDate must be on or after startDate');
  }

  await assertNoOverlap(employeeId, startDate, endDate);

  return prisma.leaveRequest.create({
    data: { employeeId, type, startDate, endDate, reason: reason ?? null },
    include: LEAVE_INCLUDE,
  });
}

// Loads a request the caller owns and that is still open for changes.
// Shared by edit and withdraw, which have exactly the same preconditions.
async function findOwnPending(leaveId, user) {
  const leave = await prisma.leaveRequest.findUnique({ where: { id: leaveId } });

  // Same 404 for "missing" and "not yours", as in getLeaveForUser.
  if (!leave || leave.employeeId !== user.id) {
    throw new AppError(404, 'Leave request not found');
  }

  // A decided request is history. Changing it would rewrite what the
  // manager actually approved or rejected.
  if (leave.status !== 'PENDING') {
    throw new AppError(409, `Only pending requests can be changed; this one was ${leave.status.toLowerCase()}`);
  }

  return leave;
}

export async function updateLeave(leaveId, user, changes) {
  const leave = await findOwnPending(leaveId, user);

  // Validate the dates the row will have after the edit, not just the
  // ones that were sent - changing only endDate can still invert the range.
  const startDate = changes.startDate ?? leave.startDate;
  const endDate = changes.endDate ?? leave.endDate;

  if (endDate < startDate) {
    throw new AppError(400, 'endDate must be on or after startDate');
  }

  await assertNoOverlap(user.id, startDate, endDate, leaveId);

  return prisma.leaveRequest.update({
    where: { id: leaveId },
    data: changes,
    include: LEAVE_INCLUDE,
  });
}

// Withdraw. Only the owner, only while pending. A manager who disagrees
// rejects instead - that leaves a record, a delete does not.
export async function withdrawLeave(leaveId, user) {
  await findOwnPending(leaveId, user);
  await prisma.leaveRequest.delete({ where: { id: leaveId } });
}

// Dashboard counts. groupBy runs as a single SQL GROUP BY, so Postgres
// does the counting instead of shipping every row to Node to count there.
// Same scoping rule as listLeaves: an employee is always pinned to their
// own rows; a manager sees everyone unless they ask for one employee.
export async function summarize(user, { employeeId } = {}) {
  const where = {};

  if (user.role === 'EMPLOYEE') {
    where.employeeId = user.id;
  } else if (employeeId) {
    where.employeeId = employeeId;
  }

  const groups = await prisma.leaveRequest.groupBy({
    by: ['status'],
    where,
    _count: { _all: true },
  });

  // Statuses with no rows are absent from the result, so start from zero.
  const counts = { PENDING: 0, APPROVED: 0, REJECTED: 0 };
  for (const group of groups) counts[group.status] = group._count._all;

  return { ...counts, TOTAL: counts.PENDING + counts.APPROVED + counts.REJECTED };
}

// One function, two audiences. The role decides the rows, not the caller,
// so an employee cannot widen their own view by changing the request.
export function listLeaves(user, { status, employeeId }) {
  const where = {};

  if (user.role === 'EMPLOYEE') {
    where.employeeId = user.id;
  } else if (employeeId) {
    where.employeeId = employeeId;
  }

  if (status) where.status = status;

  return prisma.leaveRequest.findMany({
    where,
    include: LEAVE_INCLUDE,
    orderBy: { createdAt: 'desc' },
  });
}

export async function getLeaveForUser(leaveId, user) {
  const leave = await prisma.leaveRequest.findUnique({
    where: { id: leaveId },
    include: LEAVE_INCLUDE,
  });

  if (!leave) throw new AppError(404, 'Leave request not found');

  // 404 rather than 403: telling a stranger "forbidden" confirms the
  // record exists.
  if (user.role === 'EMPLOYEE' && leave.employeeId !== user.id) {
    throw new AppError(404, 'Leave request not found');
  }

  return leave;
}

export async function reviewLeave(leaveId, reviewerId, status, note) {
  const leave = await prisma.leaveRequest.findUnique({ where: { id: leaveId } });

  if (!leave) throw new AppError(404, 'Leave request not found');

  // A decision is final. Without this, a manager could flip an approved
  // request weeks later and the audit trail would quietly change.
  if (leave.status !== 'PENDING') {
    throw new AppError(409, `This request was already ${leave.status.toLowerCase()}`);
  }

  if (leave.employeeId === reviewerId) {
    throw new AppError(403, 'You cannot review your own leave request');
  }

  // A business rule, so it lives here rather than in the controller:
  // an employee who is turned down is owed a reason. Approvals may
  // carry a note but do not need one.
  if (status === 'REJECTED' && !note) {
    throw new AppError(400, 'A note is required when rejecting a request');
  }

  return prisma.leaveRequest.update({
    where: { id: leaveId },
    data: {
      status,
      reviewedById: reviewerId,
      reviewedAt: new Date(),
      reviewNote: note || null,
    },
    include: LEAVE_INCLUDE,
  });
}
