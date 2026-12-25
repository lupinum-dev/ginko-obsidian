// core/resetManager.ts
import * as fs from 'fs';
import * as path from 'path';
import { type Result, err, ok } from 'neverthrow';
import { type GinkoError, createError } from '../utils/errorHandling';
import { generateInitialSyncEvents } from '../utils/obsidianUtils';
import type { EventOrchestrator } from './eventOrchestrator';
import type { Logger } from './logger';
import type { StateLoader } from './stateLoader';

/**
 * Handles reset operations for the plugin.
 */
export class ResetManager {
  private settings: any;
  private logger: Logger;
  private stateLoader: StateLoader;
  private eventOrchestrator: EventOrchestrator;
  private app: any;
  private getTargetPathFn: () => string | null;

  /**
   * Creates a new reset manager.
   * @param app - The Obsidian app
   * @param settings - Plugin settings
   * @param logger - Logger instance
   * @param stateLoader - State loader instance
   * @param eventOrchestrator - Event orchestrator instance
   * @param getTargetPathFn - Function to get the current target path
   */
  constructor(
    app: any,
    settings: any,
    logger: Logger,
    stateLoader: StateLoader,
    eventOrchestrator: EventOrchestrator,
    getTargetPathFn: () => string | null
  ) {
    this.app = app;
    this.settings = settings;
    this.logger = logger;
    this.stateLoader = stateLoader;
    this.eventOrchestrator = eventOrchestrator;
    this.getTargetPathFn = getTargetPathFn;
  }

  /**
   * Performs a full reset of the plugin.
   * @param actualTargetPath - The current, confirmed target path to reset.
   * @returns Result indicating success or failure
   */
  public async fullReset(
    actualTargetPath: string | null
  ): Promise<Result<void, GinkoError>> {
    try {
      this.logger.debug('Starting full reset...');

      if (!actualTargetPath) {
        this.logger.error(
          'Full reset cannot proceed without a valid target path.'
        );
        return err(
          createError.framework('Target path not provided for reset.')
        );
      }

      // 1. Reset framework
      const result = await this.resetFramework(actualTargetPath);
      if (result.isErr()) {
        return result;
      }

      // 2. Reset state
      this.stateLoader.resetState();
      await this.stateLoader.saveState();

      // 3. Perform initial sync
      await this.performInitialSync();

      this.logger.debug('Full reset completed successfully');
      return ok(undefined);
    } catch (error) {
      return err(
        createError.framework(
          `Failed to perform full reset: ${error}`,
          error instanceof Error ? error : undefined
        )
      );
    }
  }

  /**
   * Resets the framework's target files.
   * @param actualTargetPath - The current, confirmed target path to reset.
   * @returns Result indicating success or failure
   */
  private async resetFramework(
    actualTargetPath: string
  ): Promise<Result<void, GinkoError>> {
    try {
      this.logger.debug('Resetting framework target files...');

      const frameworkName = this.settings.framework;

      if (frameworkName === 'ginko') {
        // Get Ginko-specific reset paths
        const resetPaths = [
          this.settings.frameworks.ginko.ginkoContentPath,
          path.join(
            this.settings.frameworks.ginko.ginkoPublicPath,
            this.settings.frameworks.ginko.ginkoAssetsPath
          )
        ];

        // Delete all files in these paths
        for (const resetPath of resetPaths) {
          const fullPath = path.join(actualTargetPath, resetPath);

          this.logger.debug(`Clearing directory: ${fullPath}`);

          try {
            await this.deleteDirectory(fullPath);
          } catch (error) {
            this.logger.warn(
              `Failed to delete directory ${fullPath}: ${(error as Error).message}`
            );
          }

          try {
            await fs.promises.mkdir(fullPath, { recursive: true });
          } catch (error) {
            this.logger.warn(
              `Failed to create directory ${fullPath}: ${(error as Error).message}`
            );
          }
        }
      } else {
        return err(
          createError.framework(`Unsupported framework: ${frameworkName}`)
        );
      }

      this.logger.debug('Framework reset completed');
      return ok(undefined);
    } catch (error) {
      return err(
        createError.framework(
          `Failed to reset framework: ${(error as Error).message}`,
          error instanceof Error ? error : undefined
        )
      );
    }
  }

  /**
   * Recursively deletes a directory.
   * @param dirPath - Directory path to delete
   */
  private async deleteDirectory(dirPath: string): Promise<void> {
    try {
      const entries = await fs.promises.readdir(dirPath, {
        withFileTypes: true
      });

      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);

        if (entry.isDirectory()) {
          await this.deleteDirectory(fullPath);
        } else {
          await fs.promises.unlink(fullPath);
        }
      }

      await fs.promises.rmdir(dirPath);
    } catch (error) {
      // Ignore error if directory doesn't exist
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
    }
  }

  /**
   * Performs initial synchronization of all files.
   */
  private async performInitialSync(): Promise<void> {
    this.logger.debug('Performing initial sync...');

    // Generate events for all files
    const events = generateInitialSyncEvents(this.app);

    this.logger.debug(`Generated ${events.length} events for initial sync`);

    // Process events
    await this.eventOrchestrator.processBatch(events);

    this.logger.debug('Initial sync completed');
  }
}
