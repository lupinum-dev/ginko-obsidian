import * as fs from 'fs';
import * as path from 'path';
import { stringifyYAML } from 'confbox';
// core/fileExecutor.ts
import { type Result, err, ok } from 'neverthrow';
import { FileSystemAdapter } from 'obsidian';
import type { FrameworkSyncSettings } from '../settings';
import { type GinkoError, createError } from '../utils/errorHandling';
import type { Logger } from './logger';
import type { Operation, Vault } from './types';

/**
 * Executes file system operations.
 */
export class FileExecutor {
  private settings: FrameworkSyncSettings;
  private logger: Logger;
  private pendingFileOperations: Operation[] = [];
  private vault: Vault;
  private vaultBasePathCache: string | null = null;
  private lastOperationTimings: Array<{
    path: string;
    time: number;
    type: string;
  }> = [];
  private actualTargetPath: string | null;

  /**
   * Creates a new file executor.
   * @param settings - Plugin settings
   * @param logger - Logger instance
   * @param vaultAdapter - An object conforming to the Vault interface from core/types
   * @param actualTargetPath - The actual target path
   */
  constructor(
    settings: FrameworkSyncSettings,
    logger: Logger,
    vaultAdapter: Vault,
    actualTargetPath: string | null
  ) {
    this.settings = settings;
    this.logger = logger;
    this.vault = vaultAdapter;
    this.actualTargetPath = actualTargetPath;

    this.logger.debug(
      `FileExecutor initialized. Actual target path: ${this.actualTargetPath}`
    );
  }

  /**
   * Execute a batch of operations.
   * @param operations - Array of operations to execute
   * @returns Result indicating success or failure
   */
  public async executeOperations(
    operations: Operation[]
  ): Promise<Result<void, GinkoError>> {
    try {
      if (!this.actualTargetPath) {
        return err(
          createError.framework(
            'FileExecutor: Actual target path is not set. Cannot execute operations.'
          )
        );
      }

      // Ensure the actual target path is absolute (it should be by the time it gets here from main.ts)
      if (!path.isAbsolute(this.actualTargetPath)) {
        this.logger.warn(
          `FileExecutor: Actual target path is not absolute: ${this.actualTargetPath}. This might indicate an issue upstream.`
        );
        // Attempt to resolve it, but this ideally shouldn't happen.
        this.actualTargetPath = path.resolve(
          process.cwd(),
          this.actualTargetPath
        );
        this.logger.warn(`FileExecutor: Resolved to: ${this.actualTargetPath}`);
      }

      // Ensure actual target path (directory) exists
      try {
        await fs.promises.access(this.actualTargetPath);
      } catch (error) {
        try {
          this.logger.warn(
            `FileExecutor: Target path directory does not exist, creating: ${this.actualTargetPath}`
          );
          await fs.promises.mkdir(this.actualTargetPath, { recursive: true });
        } catch (mkdirError) {
          const cause = mkdirError instanceof Error ? mkdirError : undefined;
          const message =
            mkdirError instanceof Error
              ? mkdirError.message
              : String(mkdirError);
          return err(
            createError.framework(
              `FileExecutor: Failed to create target path directory: ${message}`,
              cause
            )
          );
        }
      }

      // Parallelize file/asset operations with a concurrency limit
      const fileOps = operations.filter(
        (op) => op.type.startsWith('file.') || op.type.startsWith('asset.')
      );
      const concurrency = 16; // You can tune this value for your hardware
      let idx = 0;
      let errorResult: Result<void, GinkoError> | null = null;

      // Collect timings for performance tracking
      const operationTimings: Array<{
        path: string;
        time: number;
        type: string;
      }> = [];

      const runNext = async (): Promise<void> => {
        if (idx >= fileOps.length || errorResult) return;
        const op = fileOps[idx++];

        // Track the operation time
        const startTime = performance.now();
        const result = await this.executeOperation(op);
        const executionTime = performance.now() - startTime;

        // Store the timing data
        const path =
          op.targetPath || op.newTargetPath || op.oldTargetPath || 'unknown';
        operationTimings.push({
          path,
          time: executionTime,
          type: op.type
        });

        if (result.isErr()) {
          errorResult = result;
        }
        await runNext();
      };

      // Start N concurrent runners
      const runners = Array.from(
        { length: Math.min(concurrency, fileOps.length) },
        () => runNext()
      );
      await Promise.all(runners);

      // Save the operation timings
      this.lastOperationTimings = operationTimings;

      // Log the 5 slowest operations
      if (operationTimings.length > 0) {
        const slowestOps = operationTimings
          .sort((a, b) => b.time - a.time)
          .slice(0, 5);

        if (this.logger.settings.logPerformanceStats) {
          this.logger.debug(`Top 5 slowest file operations:`);
          slowestOps.forEach((op, i) => {
            this.logger.debug(
              `${i + 1}. ${op.type} (${op.time.toFixed(2)}ms): ${op.path}`
            );
          });
        }
      }

      if (errorResult) return errorResult;
      return ok(undefined);
    } catch (error) {
      const cause = error instanceof Error ? error : undefined;
      const message = error instanceof Error ? error.message : String(error);
      return err(
        createError.framework(
          `FileExecutor: Failed to execute operations: ${message}`,
          cause
        )
      );
    }
  }

  /**
   * Execute a single operation.
   * @param operation - The operation to execute
   * @returns Result indicating success or failure
   */
  private async executeOperation(
    operation: Operation
  ): Promise<Result<void, GinkoError>> {
    try {
      const startTime = performance.now();

      // Ensure target path is within the confirmed directory
      if (!this.isPathSafe(operation)) {
        return err(
          createError.framework(
            `Operation target path is not safe: ${JSON.stringify(operation)} relative to ${this.actualTargetPath}`
          )
        );
      }

      // Switch based on operation type
      switch (operation.type) {
        case 'file.write':
          await this.writeFile(
            operation.targetPath,
            operation.content,
            operation.metadata
          );
          break;

        case 'file.delete':
          await this.deleteFile(operation.targetPath);
          break;

        case 'file.rename':
          await this.renameFile(
            operation.oldTargetPath,
            operation.newTargetPath
          );
          break;

        case 'asset.deploy':
          // Handle the Result returned by deployAsset
          const deployResult = await this.deployAsset(
            operation.assetPath,
            operation.targetPath,
            operation.assetId
          );
          if (deployResult.isErr()) return deployResult; // Propagate error
          break;

        case 'asset.delete':
          await this.deleteFile(operation.targetPath);
          break;

        default:
          return err(
            createError.framework(
              `Unknown file operation type: ${operation.type}`
            )
          );
      }

      return ok(undefined);
    } catch (error) {
      // Catch errors potentially thrown by writeFile, deleteFile, renameFile
      const cause = error instanceof Error ? error : undefined;
      const message = error instanceof Error ? error.message : String(error);
      return err(
        createError.framework(
          `Failed to execute operation ${operation.type}: ${message}`,
          cause
        )
      );
    }
  }

  /**
   * Check if a path is safe to write to.
   * @param operation - The operation to check
   * @returns True if the path is safe
   */
  private isPathSafe(operation: Operation): boolean {
    if (!this.actualTargetPath) return false; // Should not execute if no actualTargetPath

    const targetPathOp = operation.targetPath || operation.newTargetPath || '';
    if (!targetPathOp) return false;

    const standardizedTargetPath = this.standardizePath(targetPathOp);
    // Resolve against actualTargetPath
    const absoluteOpPath = path.resolve(
      this.actualTargetPath,
      standardizedTargetPath
    );
    const absoluteConfirmedRootPath = path.resolve(this.actualTargetPath);

    // Check if the operation's resolved path starts with the resolved actualTargetPath root.
    // This ensures operations are within the intended root, even if relative paths like '../' are used in op paths.
    return absoluteOpPath.startsWith(absoluteConfirmedRootPath);
  }

  /**
   * Standardize a path to handle any potential issues.
   * @param inputPath - The path to standardize
   * @returns The standardized path
   */
  private standardizePath(inputPath: string): string {
    if (!inputPath) return inputPath;
    const normalized = path.normalize(inputPath);
    // Do not remove leading slash here, path.resolve and path.join will handle it correctly.
    // If inputPath is absolute, normalize will maintain that.
    // If relative, it will be resolved against actualTargetPath.
    return normalized;
  }

  /**
   * Resolve the full path for a target path.
   * @param relativePath - The relative path from the operation
   * @returns The absolute path
   */
  private resolveFullPath(relativePath: string): string {
    if (!this.actualTargetPath) {
      this.logger.error(
        'FileExecutor: Cannot resolve full path, actualTargetPath is null.'
      );
      throw new Error(
        'FileExecutor critical error: actualTargetPath is null when expected.'
      );
    }
    // standardizePath now preserves absoluteness if input is absolute.
    // If relativePath is indeed always meant to be relative to actualTargetPath:
    const standardizedRelativePath = this.standardizePath(relativePath);
    return path.join(this.actualTargetPath, standardizedRelativePath);
    // If relativePath could itself be absolute and should override actualTargetPath,
    // then path.resolve(this.actualTargetPath, standardizedRelativePath) might be more appropriate
    // depending on desired behavior for absolute operation paths. Assuming join for now.
  }

  /**
   * Write content to a file.
   * @param targetPath - The target path
   * @param content - The content to write
   * @param metadata - Optional metadata to include as frontmatter
   */
  private async writeFile(
    targetPath: string,
    content: string,
    metadata?: any
  ): Promise<void> {
    // Ensure directory exists
    const fullPath = this.resolveFullPath(targetPath);
    const directory = path.dirname(fullPath);

    try {
      await fs.promises.mkdir(directory, { recursive: true });
    } catch (error) {
      this.logger.error(`Failed to create directory: ${directory} - ${error}`);
      throw error;
    }

    // Prepare file content
    let fileContent = '';

    // Add frontmatter if metadata exists
    if (metadata && Object.keys(metadata).length > 0) {
      try {
        // Use confbox to stringify YAML frontmatter
        const yamlContent = stringifyYAML(metadata).trim();
        fileContent += `---\n${yamlContent}\n---\n\n`;
      } catch (error) {
        this.logger.error(`Failed to stringify YAML frontmatter: ${error}`);
        throw error;
      }
    }

    // Add main content
    fileContent += content || '';

    // Write to file
    try {
      await fs.promises.writeFile(fullPath, fileContent, 'utf8');
      this.logger.debug(`Wrote file: ${targetPath}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to write file: ${fullPath} - ${message}`);
      throw error;
    }
  }

  /**
   * Delete a file.
   * @param targetPath - The target path
   */
  private async deleteFile(targetPath: string): Promise<void> {
    const fullPath = this.resolveFullPath(targetPath);

    try {
      await fs.promises.unlink(fullPath);
      this.logger.debug(`Deleted file: ${targetPath}`);
    } catch (error) {
      const isEnoent =
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'ENOENT';
      if (isEnoent) {
        // File doesn't exist, treat as a success rather than an error condition
        this.logger.debug(
          `File already doesn't exist when attempting to delete: ${targetPath} - marking as success`
        );
      } else {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(`Error deleting file: ${fullPath} - ${message}`);
        throw error;
      }
    }
  }

  /**
   * Rename a file.
   * @param oldTargetPath - The old target path
   * @param newTargetPath - The new target path
   */
  private async renameFile(
    oldTargetPath: string,
    newTargetPath: string
  ): Promise<void> {
    const fullOldPath = this.resolveFullPath(oldTargetPath);
    const fullNewPath = this.resolveFullPath(newTargetPath);
    const newDir = path.dirname(fullNewPath);
    const oldDir = path.dirname(fullOldPath);

    // Ensure target directory exists
    await fs.promises.mkdir(newDir, { recursive: true });

    try {
      // Check if old file exists and is accessible
      await fs.promises.access(fullOldPath, fs.constants.R_OK);

      try {
        // Read the content of the source file as binary to handle all file types
        const content = await fs.promises.readFile(fullOldPath);

        // Write the content to the new location
        await fs.promises.writeFile(fullNewPath, content);

        // Delete the original file only after successful write
        await fs.promises.unlink(fullOldPath);

        this.logger.debug(`Renamed file: ${oldTargetPath} -> ${newTargetPath}`);
      } catch (writeError) {
        const message =
          writeError instanceof Error ? writeError.message : String(writeError);
        this.logger.error(`Error during rename operation: ${message}`);

        // Check if the new file was created but there was an error deleting the old one
        try {
          const newFileExists = await fs.promises
            .access(fullNewPath)
            .then(() => true)
            .catch(() => false);
          if (newFileExists) {
            this.logger.warn(
              `New file was created at ${newTargetPath}, but could not delete original at ${oldTargetPath}`
            );
          }
        } catch (checkError) {
          // Ignore errors from this check
        }

        throw writeError;
      }

      // Clean up empty directories in the source path
      await this.cleanupEmptyDirectories(oldDir);
    } catch (error) {
      const isEnoent =
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'ENOENT';
      if (isEnoent) {
        // Old file doesn't exist, write empty file instead
        this.logger.warn(
          `Source file not found for rename: ${oldTargetPath}, creating empty file at ${newTargetPath}`
        );
        await fs.promises.writeFile(fullNewPath, '', 'utf8');
      } else {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(`Error accessing file for rename: ${message}`);
        throw error;
      }
    }
  }

  /**
   * Recursively clean up empty directories, starting from the specified directory
   * and working up the tree until reaching the target path root.
   * @param directory - The directory to start cleaning up from
   */
  private async cleanupEmptyDirectories(directory: string): Promise<void> {
    if (!this.actualTargetPath) return; // Guard against null actualTargetPath

    const rootPath = path.resolve(this.actualTargetPath);
    if (!directory.startsWith(rootPath) || directory === rootPath) {
      return;
    }

    try {
      // Read directory contents
      const files = await fs.promises.readdir(directory);

      // If directory is not empty, we're done
      if (files.length > 0) {
        return;
      }

      // Directory is empty, remove it
      await fs.promises.rmdir(directory);
      this.logger.debug(`Removed empty directory: ${directory}`);

      // Continue with the parent directory
      await this.cleanupEmptyDirectories(path.dirname(directory));
    } catch (error) {
      const isEnoent =
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'ENOENT';
      if (!isEnoent) {
        // Only log if it's not an ENOENT error
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn(
          `Error cleaning up directory ${directory}: ${message}`
        );
      }
      // If directory doesn't exist (ENOENT), that's fine - no need to log or re-throw
    }
  }

  /**
   * Deploy an asset.
   * @param assetPath - The source asset path
   * @param targetPath - The target path
   * @param assetId - The asset ID
   */
  private async deployAsset(
    assetPath: string,
    targetPath: string,
    assetId: string
  ): Promise<Result<void, GinkoError>> {
    const fullTargetPath = this.resolveFullPath(targetPath);
    const targetDir = path.dirname(fullTargetPath);

    // --- Defensive Check ---
    if (!this.vault) {
      const errorMsg = `Vault adapter object is undefined when deploying asset.`;
      this.logger.error(errorMsg);
      return err(
        createError.framework(`FileExecutor critical error: ${errorMsg}`)
      );
    }
    // --- End Check ---

    try {
      await fs.promises.mkdir(targetDir, { recursive: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const errObj = createError.framework(
        `Failed to create target directory for asset: ${message}`,
        error instanceof Error ? error : undefined
      );
      this.logger.error(errObj.message);
      return err(errObj);
    }

    try {
      try {
        await fs.promises.access(fullTargetPath);
        this.logger.debug(
          `Asset already exists at ${targetPath}, skipping deployment`
        );
        return ok(undefined);
      } catch (e) {
        /* Target doesn't exist, continue */
      }

      const decodedAssetPath = decodeURI(assetPath);
      this.logger.debug(
        `Trying to deploy asset from vault path: ${decodedAssetPath}`
      );

      // Use vault.exists (method is directly on the adapter object now)
      const exists = await this.vault.exists(decodedAssetPath);
      if (!exists) {
        this.logger.warn(`Asset does not exist in vault: ${decodedAssetPath}`);
        return ok(undefined);
      }

      // Get the absolute path of the asset in the vault
      // Note: This is less reliable now as we don't have direct access to FileSystemAdapter
      const absoluteAssetPath =
        await this.getVaultAbsolutePath(decodedAssetPath);
      if (!absoluteAssetPath) {
        const errObj = createError.framework(
          `Could not resolve absolute path for asset: ${decodedAssetPath}. Deployment skipped.`
        );
        this.logger.warn(errObj.message);
        return err(errObj);
      }

      if (this.settings.useSymlinks) {
        try {
          await this._createSymlink(absoluteAssetPath, fullTargetPath);
          this.logger.debug(
            `Created symlink: ${absoluteAssetPath} -> ${targetPath}`
          );
        } catch (symlinkError) {
          this.logger.warn(
            `Failed to create symlink, falling back to copy: ${symlinkError}`
          );
          try {
            await this._copyAsset(decodedAssetPath, fullTargetPath);
            this.logger.debug(
              `Deployed asset (copy fallback): ${decodedAssetPath} -> ${targetPath}`
            );
          } catch (copyError) {
            const message =
              copyError instanceof Error
                ? copyError.message
                : String(copyError);
            const errObj = createError.framework(
              `Symlink failed and copy fallback failed for asset ${decodedAssetPath}: ${message}`,
              copyError instanceof Error ? copyError : undefined
            );
            this.logger.error(errObj.message);
            return err(errObj);
          }
        }
      } else {
        try {
          await this._copyAsset(decodedAssetPath, fullTargetPath);
          this.logger.debug(
            `Deployed asset (copy mode): ${decodedAssetPath} -> ${targetPath}`
          );
        } catch (copyError) {
          const message =
            copyError instanceof Error ? copyError.message : String(copyError);
          const errObj = createError.framework(
            `Failed to copy asset ${decodedAssetPath}: ${message}`,
            copyError instanceof Error ? copyError : undefined
          );
          this.logger.error(errObj.message);
          return err(errObj);
        }
      }
      return ok(undefined);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const errObj = createError.framework(
        `Unexpected error deploying asset ${assetPath}: ${message}`,
        error instanceof Error ? error : undefined
      );
      this.logger.error(errObj.message);
      return err(errObj);
    }
  }

  /**
   * Helper to copy asset from vault to target path.
   */
  private async _copyAsset(
    decodedAssetPath: string,
    fullTargetPath: string
  ): Promise<void> {
    // Use vault.readBinary (method is directly on the adapter object now)
    const assetBuffer = await this.vault.readBinary(decodedAssetPath);
    if (!assetBuffer || assetBuffer.byteLength === 0) {
      this.logger.warn(
        `Asset buffer is empty when copying: ${decodedAssetPath}`
      );
      throw new Error(`Asset buffer is empty for: ${decodedAssetPath}`);
    }
    // WriteFile now expects Buffer directly from our adapter
    await fs.promises.writeFile(fullTargetPath, assetBuffer);
  }

  /**
   * Helper to create a symlink, handling platform differences.
   */
  private async _createSymlink(
    absoluteAssetPath: string,
    fullTargetPath: string
  ): Promise<void> {
    // Remove any existing file/symlink at the target location first
    try {
      await fs.promises.unlink(fullTargetPath);
    } catch (e) {
      // Ignore if target doesn't exist (e.g., code === 'ENOENT')
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
    }

    if (process.platform === 'win32') {
      const stats = await fs.promises.stat(absoluteAssetPath);
      const symType = stats.isDirectory() ? 'dir' : 'file';
      await fs.promises.symlink(absoluteAssetPath, fullTargetPath, symType);
    } else {
      await fs.promises.symlink(absoluteAssetPath, fullTargetPath);
    }
  }

  /**
   * Gets the *intended* absolute file path for a vault asset.
   * WARNING: This is less reliable as it no longer has direct access to the underlying adapter type.
   * It might rely on potentially unavailable information or make assumptions.
   * Delegates to the vault adapter's getAbsolutePath method if available.
   * @param vaultPath - The path in the vault
   * @returns The potentially resolved absolute file path or null
   */
  private async getVaultAbsolutePath(
    vaultPath: string
  ): Promise<string | null> {
    // Check if the adapter provides the method
    if (this.vault.getAbsolutePath) {
      try {
        const absolutePath = await this.vault.getAbsolutePath(vaultPath);
        if (absolutePath) {
          return absolutePath;
        } else {
          this.logger.warn(
            `Vault adapter returned null for absolute path of: ${vaultPath}`
          );
          return null;
        }
      } catch (error) {
        this.logger.error(
          `Error calling vault adapter getAbsolutePath for ${vaultPath}: ${error}`
        );
        return null;
      }
    } else {
      // Fallback if the adapter doesn't implement the method
      this.logger.warn(
        `Vault adapter does not implement getAbsolutePath. Cannot resolve absolute path for: ${vaultPath}`
      );
      return null;
    }
  }

  /**
   * Additional method to try to get the resource path from Obsidian
   * @param vaultPath - The path in the vault
   * @returns The absolute path or null if not available
   */
  private async getObsidianResourcePath(
    vaultPath: string
  ): Promise<string | null> {
    try {
      // Try to access the Obsidian app global if available
      // @ts-ignore - This is a runtime check for the Obsidian environment
      if (typeof app !== 'undefined' && app.vault && app.vault.adapter) {
        // @ts-ignore - Checking if we have FileSystemAdapter
        if (app.vault.adapter.constructor.name === 'FileSystemAdapter') {
          // @ts-ignore - Getting base path from adapter
          const basePath = app.vault.adapter.getBasePath();
          if (basePath) {
            return path.join(basePath, vaultPath);
          }
        }
      }
      return null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Add operations to the pending batch without executing them.
   * This is used during batch processing to collect operations before executing them all at once.
   * @param operations - Array of operations to add to the batch
   * @returns Result indicating success or failure
   */
  public addToBatchOperations(
    operations: Operation[]
  ): Result<void, GinkoError> {
    try {
      for (const operation of operations) {
        if (
          operation.type.startsWith('file.') ||
          operation.type.startsWith('asset.')
        ) {
          this.pendingFileOperations.push(operation);
        }
      }
      this.logger.debug(
        `Added ${operations.length} operations to pending batch. Total pending: ${this.pendingFileOperations.length}`
      );
      return ok(undefined);
    } catch (error) {
      const cause = error instanceof Error ? error : undefined;
      const message = error instanceof Error ? error.message : String(error);
      return err(
        createError.framework(
          `Failed to add operations to batch: ${message}`,
          cause
        )
      );
    }
  }

  /**
   * Execute all pending batch operations and clear the batch.
   * @returns Result indicating success or failure
   */
  public async executeBatchOperations(): Promise<Result<void, GinkoError>> {
    try {
      if (this.pendingFileOperations.length === 0) {
        this.logger.debug('No pending file operations to execute');
        return ok(undefined);
      }

      this.logger.debug(
        `Executing batch of ${this.pendingFileOperations.length} file operations`
      );

      const result = await this.executeOperations(this.pendingFileOperations);

      // Clear the batch regardless of success or failure
      this.pendingFileOperations = [];

      return result;
    } catch (error) {
      // Clear the batch on error to avoid leaving it in a bad state
      this.pendingFileOperations = [];
      const cause = error instanceof Error ? error : undefined;
      const message = error instanceof Error ? error.message : String(error);
      return err(
        createError.framework(
          `Failed to execute batch operations: ${message}`,
          cause
        )
      );
    }
  }

  /**
   * Get the count of pending file operations.
   * @returns The number of pending operations
   */
  public getPendingOperationCount(): number {
    return this.pendingFileOperations.length;
  }

  /**
   * Clear all pending batch operations without executing them.
   */
  public clearBatchOperations(): void {
    const count = this.pendingFileOperations.length;
    this.pendingFileOperations = [];
    this.logger.debug(`Cleared ${count} pending file operations`);
  }

  /**
   * Gets the timing data for the most recent batch of operations.
   * @returns Array of operation timing data
   */
  public getLastOperationTimings(): Array<{
    path: string;
    time: number;
    type: string;
  }> {
    return this.lastOperationTimings;
  }
}
