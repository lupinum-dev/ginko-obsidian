// utils/uid.ts
import crypto from 'crypto';

/**
 * Generates a deterministic unique identifier (UID) for a given string, typically a path.
 * Uses MD5 hashing for consistency. This ensures that the same input path
 * always produces the same output UID, which is essential for tracking assets.
 *
 * @param input - The string (e.g., asset path) to generate a UID for.
 * @returns An MD5 hash string representing the unique ID.
 */
export function toUID(input: string): string {
  // Input validation
  if (typeof input !== 'string') {
    console.warn('toUID received non-string input:', input);
    input = String(input); // Attempt to coerce to string
  }

  // Generate hash using MD5
  return crypto.createHash('md5').update(input).digest('hex');
}
