import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { generateToken } from '../utils/generateToken.js';
import { logger } from '../utils/logger.js';

const BCRYPT_SALT_ROUNDS = 10;

export async function signup({ name, email, password }) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw ApiError.conflict('An account with this email already exists.');
  }

  const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  // Public signup MUST always assign the 'fan' role regardless of client input.
  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    password: hashedPassword,
    role: 'fan',
  });

  const token = generateToken(user);
  return {
    token,
    user: user.toSafeObject(),
  };
}

export async function login({ email, password }) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user) {
    throw ApiError.unauthorized('Invalid email or password.');
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw ApiError.unauthorized('Invalid email or password.');
  }

  const token = generateToken(user);
  return {
    token,
    user: user.toSafeObject(),
  };
}

export async function ensureSeedAdmin() {
  if (!env.adminEmail || !env.adminPassword) {
    return null;
  }

  const existing = await User.findOne({ email: env.adminEmail });
  if (existing) {
    return existing;
  }

  const hashedPassword = await bcrypt.hash(env.adminPassword, BCRYPT_SALT_ROUNDS);
  const admin = await User.create({
    name: env.adminName,
    email: env.adminEmail,
    password: hashedPassword,
    role: 'admin',
  });
  logger.info('Seeded admin account from environment variables', { email: admin.email });
  return admin;
}
