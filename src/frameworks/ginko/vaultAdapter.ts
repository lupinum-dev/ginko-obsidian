import * as path from 'path';
// frameworks/ginko/vaultAdapter.ts
import { type App, FileSystemAdapter } from 'obsidian';
import type { Vault } from '../../core/types';

/**
 * Creates a vault adapter for Ginko framework.
 *
 * @param app - The Obsidian app
 * @returns Vault adapter
 */
export function createVaultAdapter(app: App): Vault {
  let basePathCache: string | null = null;

  return {
    read: async (path: string): Promise<string> => {
      try {
        return await app.vault.adapter.read(path);
      } catch (error) {
        console.error(`Error reading file ${path}:`, error);
        throw new Error(
          `Failed to read file ${path}: ${(error as Error).message}`
        );
      }
    },

    readBinary: async (path: string): Promise<Buffer> => {
      try {
        const arrayBuffer = await app.vault.adapter.readBinary(path);
        return Buffer.from(arrayBuffer);
      } catch (error) {
        console.error(`Error reading binary file ${path}:`, error);
        throw new Error(
          `Failed to read binary file ${path}: ${(error as Error).message}`
        );
      }
    },

    exists: async (path: string): Promise<boolean> => {
      try {
        return await app.vault.adapter.exists(path);
      } catch (error) {
        console.error(`Error checking if ${path} exists:`, error);
        return false;
      }
    },

    getAbsolutePath: async (vaultPath: string): Promise<string | null> => {
      if (basePathCache) {
        return path.join(basePathCache, vaultPath);
      }
      const adapter = app.vault.adapter;
      if (adapter instanceof FileSystemAdapter) {
        try {
          const basePath = adapter.getBasePath();
          if (basePath) {
            basePathCache = basePath;
            return path.join(basePath, vaultPath);
          }
        } catch (e) {
          console.error('Error getting base path from FileSystemAdapter:', e);
          return null;
        }
      }
      return null;
    }
  };
}
