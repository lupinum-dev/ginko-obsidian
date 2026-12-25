// utils/obsidianUtils.ts
import { type App, type TAbstractFile, TFile, TFolder } from 'obsidian';
import type { RawEvent } from '../core/types';
import { normalizePath } from './pathUtils';

/**
 * Creates a raw event from Obsidian file information.
 *
 * @param type - Event type
 * @param file - The file object
 * @param oldPath - Previous path (for rename events)
 * @returns Raw event object
 */
export function createEvent(
  type: 'create' | 'modify' | 'delete' | 'rename',
  file: TAbstractFile,
  oldPath?: string
): RawEvent {
  return {
    type,
    file: {
      path: normalizePath(file.path),
      oldPath: oldPath ? normalizePath(oldPath) : undefined
    },
    timestamp: Date.now()
  };
}

/**
 * Determines if a file should be processed.
 *
 * @param file - The file to check
 * @returns True if the file should be processed
 */
export function shouldProcessFile(file: TAbstractFile): boolean {
  // Skip directories, hidden files, and system files
  if (!(file instanceof TFile)) {
    return false;
  }

  // Skip files in hidden folders
  if (file.path.split('/').some((part) => part.startsWith('.'))) {
    return false;
  }

  // Process markdown files and allowed assets
  const allowedExtensions = ['md', 'png', 'jpg', 'jpeg', 'gif', 'svg', 'pdf'];
  return allowedExtensions.includes(file.extension.toLowerCase());
}

/**
 * Recursively gets all files from a folder.
 *
 * @param app - The Obsidian app
 * @param folder - The folder to scan
 * @param result - Array to store results
 * @returns Array of files
 */
export function getAllFiles(
  app: App,
  folder: TFolder,
  result: TFile[] = []
): TFile[] {
  folder.children.forEach((child) => {
    if (child instanceof TFile) {
      if (shouldProcessFile(child)) {
        result.push(child);
      }
    } else if (child instanceof TFolder) {
      getAllFiles(app, child, result);
    }
  });

  return result;
}

/**
 * Gets all eligible files from the vault.
 *
 * @param app - The Obsidian app
 * @returns Array of eligible files
 */
export function getEligibleVaultFiles(app: App): TFile[] {
  const result: TFile[] = [];

  // Process each top-level folder
  app.vault.getRoot().children.forEach((child) => {
    if (child instanceof TFile) {
      if (shouldProcessFile(child)) {
        result.push(child);
      }
    } else if (child instanceof TFolder) {
      getAllFiles(app, child, result);
    }
  });

  return result;
}

/**
 * Generates events for initial synchronization.
 *
 * @param app - The Obsidian app
 * @returns Array of events
 */
export function generateInitialSyncEvents(app: App): RawEvent[] {
  const files = getEligibleVaultFiles(app);

  // Sort files - meta files first, then regular files
  files.sort((a, b) => {
    const aIsMeta = a.path.endsWith('_meta.md');
    const bIsMeta = b.path.endsWith('_meta.md');

    if (aIsMeta && !bIsMeta) return -1;
    if (!aIsMeta && bIsMeta) return 1;

    // For meta files, sort by path depth
    if (aIsMeta && bIsMeta) {
      return a.path.split('/').length - b.path.split('/').length;
    }

    return 0;
  });

  // Create create events for all files
  return files.map((file) => createEvent('create', file));
}
