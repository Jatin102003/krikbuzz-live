import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export function generateToken(user) {
  const payload = {
    sub: String(user._id ?? user.id),
    email: user.email,
    role: user.role,
    name: user.name,
  };
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

export function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret);
}
