import { AppError } from '../lib/errors.js';

// WHAT may you do? Runs after authenticate, which sets req.user.
// Returns a middleware so it can be configured per route: authorize('MANAGER')
export default function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) throw new AppError(401, 'Not authenticated');

    if (!allowedRoles.includes(req.user.role)) {
      throw new AppError(403, 'Insufficient permissions');
    }

    next();
  };
}
