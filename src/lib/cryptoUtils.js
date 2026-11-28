// Secure Password Hashing (bcrypt) and Random Token Utilities
import bcrypt from 'bcryptjs';

/**
 * Synchronously hash a plaintext password with bcrypt (cost 10).
 */
export function hashPasswordSync(password) {
  if (!password) return '';
  const salt = bcrypt.genSaltSync(10);
  return bcrypt.hashSync(password, salt);
}

/**
 * Hash a plaintext password with bcrypt (cost 10).
 */
export async function hashPassword(password) {
  return hashPasswordSync(password);
}

/**
 * Verify a plaintext password against a stored bcrypt hash.
 */
export async function verifyPassword(password, storedHash) {
  if (!password || !storedHash) return false;
  if (storedHash.startsWith('$2a$') || storedHash.startsWith('$2b$') || storedHash.startsWith('$2y$')) {
    return bcrypt.compareSync(password, storedHash);
  }
  return false;
}

/**
 * Generate a cryptographically random opaque bearer token.
 */
export function generateRandomToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `rtv_${hex}`;
}
