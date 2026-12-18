import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';

// Never let a password hash leave this layer.
function toPublicUser(user) {
  const { passwordHash, ...safe } = user;
  return safe;
}

export async function login(email, password) {
  const user = await prisma.user.findUnique({ where: { email } });

  // Same message whether the email is unknown or the password is wrong,
  // so the endpoint cannot be used to discover which accounts exist.
  if (!user) throw new AppError(401, 'Invalid email or password');

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) throw new AppError(401, 'Invalid email or password');

  const token = jwt.sign(
    { sub: user.id, role: user.role },   // id and role only - a JWT is readable by anyone
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1h' }
  );

  return { token, user: toPublicUser(user) };
}

export async function findById(id) {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new AppError(404, 'User not found');
  return toPublicUser(user);
}
