// src/frameworks/ginko/utils/helpers.ts

/** Escapes characters with special meaning in regular expressions. */
export function escapeRegExp(string: string): string {
  // $& means the whole matched string
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
