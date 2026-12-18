import { AppError } from './errors.js';

// Every helper either returns a clean value or throws a 400.
// Validation lives here so controllers stay short and every
// bad-input error has the same shape.

export function requireFields(body, fields) {
  const missing = fields.filter(
    (f) => body?.[f] === undefined || body[f] === null || body[f] === ''
  );
  if (missing.length) {
    throw new AppError(400, `Missing required field(s): ${missing.join(', ')}`);
  }
}

// URL params are always strings. Prisma expects a real Int for an Int
// column, so an unchecked value would surface as a Prisma error (500)
// instead of a 400.
export function parseId(value, label = 'id') {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) {
    throw new AppError(400, `${label} must be a positive integer`);
  }
  return id;
}

export function parseEnum(value, allowed, label) {
  const upper = String(value).toUpperCase();
  if (!allowed.includes(upper)) {
    throw new AppError(400, `${label} must be one of: ${allowed.join(', ')}`);
  }
  return upper;
}

// Dates arrive as "2026-12-20". We build them at UTC midnight explicitly:
// the column is a DATE, so there is no time of day, and pinning the zone
// stops a leave starting on the 20th from being stored as the 19th.
export function parseDate(value, label) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    throw new AppError(400, `${label} must be in YYYY-MM-DD format`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    throw new AppError(400, `${label} is not a valid date`);
  }
  return date;
}
