import prisma from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';

// Shared shape for every leave response, so the frontend can rely on
// employee.name and reviewedBy.name being present on all of them.
const LEAVE_INCLUDE = {
  employee: { select: { id: true, name: true, email: true, department: true } },
  reviewedBy: { select: { id: true, name: true } },
};

export async function createLeave(employeeId, { type, startDate, endDate, reason }) {
  if (endDate < startDate) {
    throw new AppError(400, 'endDate must be on or after startDate');
  }

  // Two ranges overlap when each starts on or before the other ends.
  // Only PENDING and APPROVED block: a rejected request is not a claim
  // on those days.
  const clash = await prisma.leaveRequest.findFirst({
    where: {
      employeeId,
      status: { in: ['PENDING', 'APPROVED'] },
      startDate: { lte: endDate },
      endDate: { gte: startDate },
    },
  });

  if (clash) {
    throw new AppError(409, 'You already have a request covering some of those dates');
  }

  return prisma.leaveRequest.create({
    data: { employeeId, type, startDate, endDate, reason: reason ?? null },
    include: LEAVE_INCLUDE,
  });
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
