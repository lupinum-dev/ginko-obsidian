// utils/safetyUtils.ts
import * as fs from 'fs';
import * as path from 'path';
import { isPathSafe, normalizePath } from './pathUtils';

/**
 * Validates a target path for safety and existence.
 *
 * @param targetPath - The path to validate
 * @returns Promise resolving to validation info
 */
export async function validateTargetPath(targetPath: string): Promise<{
  valid: boolean;
  exists: boolean;
  isDirectory: boolean;
  message: string;
}> {
  try {
    // Normalize path
    const normalizedPath = normalizePath(targetPath);

    // Check if path exists
    let exists = false;
    let isDirectory = false;
    let message = '';

    try {
      const stats = await fs.promises.stat(normalizedPath);
      exists = true;
      isDirectory = stats.isDirectory();
    } catch (error) {
      if (error.code !== 'ENOENT') {
        message = `Error checking path: ${error.message}`;
        return { valid: false, exists: false, isDirectory: false, message };
      }
    }

    // Validate path doesn't point to system directories
    const absolutePath = path.resolve(normalizedPath);
    const systemDirs = [
      path.resolve('/'),
      path.resolve('/usr'),
      path.resolve('/etc'),
      path.resolve('/bin'),
      path.resolve('/sbin'),
      path.resolve('/var'),
      path.resolve('/tmp'),
      path.resolve('/lib'),
      path.resolve('/boot'),
      path.resolve('/dev'),
      path.resolve('/proc'),
      path.resolve('/sys'),
      path.resolve('C:\\'),
      path.resolve('C:\\Windows'),
      path.resolve('C:\\Program Files'),
      path.resolve('C:\\Program Files (x86)'),
      path.resolve('C:\\Users'),
      path.resolve('C:\\System Volume Information')
    ];

    for (const dir of systemDirs) {
      if (absolutePath === dir) {
        message = `Cannot use system directory: ${normalizedPath}`;
        return { valid: false, exists, isDirectory, message };
      }
    }

    // Validate path is writable if it exists
    if (exists) {
      try {
        const testFile = path.join(normalizedPath, '.obsidian-sync-test');
        await fs.promises.writeFile(testFile, 'test');
        await fs.promises.unlink(testFile);
      } catch (error) {
        message = `Path is not writable: ${error.message}`;
        return { valid: false, exists, isDirectory, message };
      }
    }

    // All checks passed
    return {
      valid: true,
      exists,
      isDirectory,
      message: exists
        ? 'Path exists and is valid'
        : 'Path is valid but does not exist'
    };
  } catch (error) {
    return {
      valid: false,
      exists: false,
      isDirectory: false,
      message: `Failed to validate path: ${error.message}`
    };
  }
}

/**
 * Validates an operation target path is safe.
 *
 * @param rootPath - The confirmed root path
 * @param targetPath - The target path to validate
 * @returns True if the path is safe
 */
export function validateOperationPath(
  rootPath: string,
  targetPath: string
): boolean {
  // Check if path is safe
  return isPathSafe(rootPath, targetPath);
}

/**
 * Checks if a directory has any content.
 *
 * @param dirPath - The directory path
 * @returns Promise resolving to true if directory has content
 */
export async function dirHasContent(dirPath: string): Promise<boolean> {
  try {
    const files = await fs.promises.readdir(dirPath);
    return files.length > 0;
  } catch (error) {
    if (error.code === 'ENOENT') {
      return false;
    }
    throw error;
  }
}

/**
 * Shows a confirmation dialog for overwriting target directory.
 *
 * @param targetPath - The path to confirm
 * @param hasContent - Whether the directory has content
 * @returns Promise resolving to true if confirmed
 */
export async function confirmTargetOverwrite(
  targetPath: string,
  hasContent: boolean
): Promise<boolean> {
  // This is a placeholder for the actual confirmation dialog
  // In Obsidian, this would show a modal dialog

  if (!hasContent) {
    return true;
  }

  // For testing, always return true
  return true;
}
