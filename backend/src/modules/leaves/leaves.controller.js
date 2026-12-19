import * as leavesService from './leaves.service.js';
import { AppError } from '../../lib/errors.js';
import {
  requireFields, parseId, parseEnum, parseDate,
} from '../../lib/validate.js';

const LEAVE_TYPES = ['ANNUAL', 'SICK', 'UNPAID'];
const LEAVE_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];

export async function create(req, res) {
  requireFields(req.body, ['type', 'startDate', 'endDate']);

  const leave = await leavesService.createLeave(req.user.id, {
    type: parseEnum(req.body.type, LEAVE_TYPES, 'type'),
    startDate: parseDate(req.body.startDate, 'startDate'),
    endDate: parseDate(req.body.endDate, 'endDate'),
    reason: req.body.reason,
  });

  res.status(201).json(leave);
}

export async function list(req, res) {
  // The employee a manager filters by comes from the query string;
  // who the caller is comes from the token. Never the other way round.
  const filters = {
    status: req.query.status
      ? parseEnum(req.query.status, LEAVE_STATUSES, 'status')
      : undefined,
    employeeId: req.query.employeeId
      ? parseId(req.query.employeeId, 'employeeId')
      : undefined,
  };

  const leaves = await leavesService.listLeaves(req.user, filters);
  res.json(leaves);
}

export async function getOne(req, res) {
  const leave = await leavesService.getLeaveForUser(
    parseId(req.params.id), req.user
  );
  res.json(leave);
}

export async function review(req, res) {
  requireFields(req.body, ['status']);

  // Only these two are a decision. PENDING is the starting state, not
  // something a manager can set.
  const status = parseEnum(req.body.status, ['APPROVED', 'REJECTED'], 'status');

  // Input shape is the controller's job: trim, and cap the length so a
  // client cannot store an arbitrarily large string. Whether a note is
  // *required* is a business rule, decided in the service.
  const note = typeof req.body.note === 'string' ? req.body.note.trim() : '';
  if (note.length > 500) {
    throw new AppError(400, 'note must be 500 characters or fewer');
  }

  const leave = await leavesService.reviewLeave(
    parseId(req.params.id), req.user.id, status, note
  );

  res.json(leave);
}

export async function summary(req, res) {
  const employeeId = req.query.employeeId
    ? parseId(req.query.employeeId, 'employeeId')
    : undefined;

  res.json(await leavesService.summarize(req.user, { employeeId }));
}

export async function update(req, res) {
  const changes = {};

  if (req.body.type !== undefined) {
    changes.type = parseEnum(req.body.type, LEAVE_TYPES, 'type');
  }
  if (req.body.startDate !== undefined) {
    changes.startDate = parseDate(req.body.startDate, 'startDate');
  }
  if (req.body.endDate !== undefined) {
    changes.endDate = parseDate(req.body.endDate, 'endDate');
  }
  if (req.body.reason !== undefined) {
    changes.reason = String(req.body.reason ?? '').trim() || null;
  }

  // status is deliberately not accepted here. Deciding a request goes
  // through PATCH /:id/status, which only a manager can reach.
  if (!Object.keys(changes).length) {
    throw new AppError(400, 'Nothing to update: send type, startDate, endDate or reason');
  }

  const leave = await leavesService.updateLeave(parseId(req.params.id), req.user, changes);
  res.json(leave);
}

export async function withdraw(req, res) {
  await leavesService.withdrawLeave(parseId(req.params.id), req.user);
  res.status(204).end();
}
