/**
 * Utility function to debounce function calls.
 * Particularly useful for text input handlers to avoid saving after each keystroke.
 *
 * @param func - The function to debounce
 * @param wait - The time to wait in milliseconds before executing the function
 * @returns A debounced version of the function
 */
export const debounce = <T extends (...args: any[]) => any>(
  func: T,
  wait: number
): ((...args: Parameters<T>) => void) => {
  let timeout: NodeJS.Timeout | null = null;

  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => {
      func(...args);
    }, wait);
  };
};

/**
 * Default debounce time for settings inputs in milliseconds
 */
export const DEFAULT_SETTINGS_DEBOUNCE_MS = 1000;
