// utils/pathUtils.ts
import * as path from 'path';

/**
 * Normalizes a path, converting backslashes to forward slashes
 * and removing leading/trailing slashes.
 *
 * @param inputPath - The path to normalize
 * @returns Normalized path
 */
export function normalizePath(inputPath: string): string {
  // Convert backslashes to forward slashes
  let normalized = inputPath.replace(/\\/g, '/');

  // Remove leading and trailing slashes
  normalized = normalized.replace(/^\/+|\/+$/g, '');

  return normalized;
}

/**
 * Validates that a path is within a given root path.
 *
 * @param rootPath - The root path
 * @param targetPath - The path to validate
 * @returns True if the path is valid
 */
export function isPathSafe(rootPath: string, targetPath: string): boolean {
  if (!rootPath || !targetPath) {
    return false;
  }

  // Normalize paths
  const normalizedRoot = normalizePath(rootPath);
  const normalizedTarget = normalizePath(targetPath);

  // Get absolute paths
  const absoluteRoot = path.resolve(normalizedRoot);
  const absoluteTarget = path.resolve(normalizedRoot, normalizedTarget);

  // Check if target is within root
  return absoluteTarget.startsWith(absoluteRoot);
}

/**
 * Gets the directory part of a path.
 *
 * @param filePath - The file path
 * @returns The directory path
 */
export function getDirectoryPath(filePath: string): string {
  const normalized = normalizePath(filePath);
  const lastSlashIndex = normalized.lastIndexOf('/');

  // If no slash, it's in the root
  if (lastSlashIndex === -1) {
    return '';
  }

  return normalized.substring(0, lastSlashIndex);
}

/**
 * Gets the filename part of a path.
 *
 * @param filePath - The file path
 * @returns The filename
 */
export function getFileName(filePath: string): string {
  const normalized = normalizePath(filePath);
  const lastSlashIndex = normalized.lastIndexOf('/');

  // If no slash, the whole string is the filename
  if (lastSlashIndex === -1) {
    return normalized;
  }

  return normalized.substring(lastSlashIndex + 1);
}

/**
 * Checks if a path is a meta file (_meta.md).
 *
 * @param filePath - The file path
 * @returns True if the path is a meta file
 */
export function isMetaFile(filePath: string): boolean {
  const fileName = getFileName(filePath);
  return fileName === '_meta.md';
}

/**
 * Combines path segments, ensuring proper normalization.
 *
 * @param segments - Path segments to combine
 * @returns Combined path
 */
export function combinePath(...segments: string[]): string {
  // Join segments with forward slashes
  const combined = segments.map(normalizePath).join('/');

  // Remove any double slashes that might have been created
  return combined.replace(/\/+/g, '/');
}

/**
 * Extracts the extension from a filename.
 *
 * @param fileName - The filename
 * @returns The extension without the dot
 */
export function getExtension(fileName: string): string {
  const lastDotIndex = fileName.lastIndexOf('.');

  if (lastDotIndex === -1) {
    return '';
  }

  return fileName.substring(lastDotIndex + 1);
}

/**
 * Checks if a directory is empty.
 *
 * @param dirPath - The directory path
 * @returns Promise resolving to true if empty
 */
export async function isDirectoryEmpty(dirPath: string): Promise<boolean> {
  try {
    const fs = require('fs');
    const files = await fs.promises.readdir(dirPath);
    return files.length === 0;
  } catch (error) {
    // If directory doesn't exist, consider it empty
    if (error.code === 'ENOENT') {
      return true;
    }
    throw error;
  }
}
