import * as authService from './auth.service.js';
import { AppError } from '../../lib/errors.js';

// Controllers read the request, call the service, send the response.
// No business rules, no database access.
export async function login(req, res) {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new AppError(400, 'email and password are required');
  }

  const result = await authService.login(email, password);
  res.json(result);
}

export async function me(req, res) {
  const user = await authService.findById(req.user.id);
  res.json(user);
}
