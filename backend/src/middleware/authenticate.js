import jwt from 'jsonwebtoken';
import { AppError } from '../lib/errors.js';

// WHO are you? Verifies the token and attaches the caller to the request.
export default function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new AppError(401, 'Missing or malformed Authorization header');
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    // Number(): the JWT spec treats `sub` as a string, and our id column
    // is an Int. Coercing here means every downstream query gets the
    // right type without each one having to remember.
    req.user = { id: Number(payload.sub), role: payload.role };
    next();
  } catch {
    throw new AppError(401, 'Invalid or expired token');
  }
}
