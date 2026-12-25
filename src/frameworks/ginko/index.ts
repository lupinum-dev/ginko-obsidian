import * as fs from 'fs';
import * as path from 'path';
// frameworks/ginko/index.ts
import { type Result, err, ok } from 'neverthrow';
import type { ContentConverter } from '../../core/content-conversion';
import type { Logger } from '../../core/logger';
import type { IFrameworkAdapter, Operation, RawEvent } from '../../core/types';
import {
  type GinkoError as CoreGinkoError,
  createError as coreCreateError
} from '../../utils/errorHandling';
import type { BaseFramework } from '../baseFramework';
import { GinkoContentConverter } from './content-converter';
import { GinkoError as FrameworkGinkoError } from './logic/errors';
import { generateOperations } from './logic/operationGenerator';
import { transformSingleGinkoEvent } from './logic/transformer/index';
import type { GinkoSettings as GinkoLogicSettings } from './logic/types';
import type { GinkoSettings } from './types';

/**
 * Implementation of the Ginko framework.
 */
export class GinkoFramework implements BaseFramework, IFrameworkAdapter {
  private settings: GinkoSettings;
  private vault: any;
  private logger: Logger;
  private contentConverter: GinkoContentConverter;
  private plugin?: any;

  /**
   * Creates a new Ginko framework instance.
   * @param settings - Ginko-specific settings
   * @param vault - Obsidian vault access
   * @param logger - Logger instance
   */
  constructor(
    settings: GinkoSettings,
    vault: any,
    logger: Logger,
    plugin?: any
  ) {
    this.settings = settings;
    this.vault = vault;
    this.logger = logger;
    this.contentConverter = new GinkoContentConverter(logger);
    this.plugin = plugin;

    // Ensure settings are properly merged with plugin's locale settings if available
    if (plugin?.settings?.locales) {
      this.logger.debug(`Found plugin locales, merging with Ginko settings`);
      // Using type assertion to handle the i18n property that exists in GinkoLogicSettings
      (this.settings as any).i18n = plugin.settings.locales;
    }

    this.logger.debug(
      'GinkoFramework created with settings: ' + JSON.stringify(this.settings)
    );
  }

  /**
   * Returns the content converter for this framework.
   * @returns ContentConverter instance for Ginko
   */
  public getContentConverter(): ContentConverter {
    // Explicitly return the specific type
    return this.contentConverter;
  }

  /**
   * Prepare events for processing in the correct order.
   * @param events - Raw events from Obsidian
   * @param state - Current framework state
   * @returns Sorted and prepared events
   */
  public prepareEvents(events: RawEvent[], state: any): RawEvent[] {
    this.logger.debug('Preparing events for Ginko framework');
    this.logger.debug(
      'Current ignoredFolders: ' + JSON.stringify(this.settings.ignoredFolders)
    );

    // Filter out non-markdown files and files in ignored folders
    events = events.filter((event) => {
      // Skip non-markdown files
      if (!event.file.path.endsWith('.md')) {
        this.logger.debug(`Skipping non-markdown file: ${event.file.path}`);
        return false;
      }

      // Skip files in ignored folders
      if (
        this.settings.ignoredFolders &&
        this.settings.ignoredFolders.length > 0
      ) {
        for (const ignoredFolder of this.settings.ignoredFolders) {
          if (
            event.file.path.includes(`/${ignoredFolder}/`) ||
            event.file.path.startsWith(`${ignoredFolder}/`)
          ) {
            this.logger.debug(
              `Skipping file in ignored folder: ${event.file.path}`
            );
            return false;
          }
        }
      }

      return true;
    });

    // Process events that need conversion (renames involving meta files)
    const processedEvents: RawEvent[] = [];

    // Track special delete+create pairs created from meta file renames
    const metaDeleteCreatePairs: Array<{ delete: RawEvent; create: RawEvent }> =
      [];

    for (const event of events) {
      // If this is a rename event, we need to check if it involves a meta file
      if (event.type === 'rename') {
        const oldPath = event.file.oldPath!;
        const newPath = event.file.path;

        // If one path contains _meta.md and the other doesn't, replace with delete + create
        const isOldMeta = oldPath.includes('_meta.md');
        const isNewMeta = newPath.includes('_meta.md');

        if ((isOldMeta && !isNewMeta) || (!isOldMeta && isNewMeta)) {
          this.logger.debug(
            `Replacing rename involving meta file: ${oldPath} -> ${newPath}`
          );

          // Create delete event for the old file
          const deleteEvent: RawEvent = {
            type: 'delete',
            file: {
              path: oldPath
            },
            timestamp: event.timestamp
          };

          // Create create event for the new file
          const createEvent: RawEvent = {
            type: 'create',
            file: {
              path: newPath
            },
            timestamp: event.timestamp
          };

          // Track special delete+create pairs
          metaDeleteCreatePairs.push({
            delete: deleteEvent,
            create: createEvent
          });

          // Don't add these to processedEvents yet - we'll handle them specially
        } else {
          // Regular rename (or meta-to-meta rename), keep as-is
          processedEvents.push(event);
        }
      } else {
        // Non-rename events, keep as-is
        processedEvents.push(event);
      }
    }

    // --- Deduplication Logic Start ---
    const uniqueEventsMap = new Map<string, RawEvent>();
    processedEvents.forEach((event) => {
      let key: string;
      if (event.type === 'rename') {
        // Use both old and new path for rename key to distinguish from simple create/delete
        key = `${event.type}:${event.file.oldPath}->${event.file.path}`;
      } else {
        key = `${event.type}:${event.file.path}`;
      }

      const existingEvent = uniqueEventsMap.get(key);
      // Keep the latest event based on timestamp
      if (!existingEvent || event.timestamp > existingEvent.timestamp) {
        uniqueEventsMap.set(key, event);
      }
    });
    const deduplicatedProcessedEvents = Array.from(uniqueEventsMap.values());
    this.logger.debug(
      `Deduplicated ${processedEvents.length} events down to ${deduplicatedProcessedEvents.length}`
    );
    // --- Deduplication Logic End ---

    // First, separate meta and non-meta events from the deduplicated list
    const regularEvents = deduplicatedProcessedEvents.filter(
      (event) => !event.file.path.endsWith('_meta.md')
    );
    const metaEvents = deduplicatedProcessedEvents.filter((event) =>
      event.file.path.endsWith('_meta.md')
    );

    // Special handling for meta file rename events which we want to ensure
    // in the correct order: old file must be deleted before new one is created
    const metaDeleteEvents: RawEvent[] = [];
    const metaCreateEvents: RawEvent[] = [];
    const nonMetaDeleteEvents: RawEvent[] = [];
    const nonMetaCreateEvents: RawEvent[] = [];

    // Sort the events into their appropriate arrays
    for (const pair of metaDeleteCreatePairs) {
      if (pair.create.file.path.endsWith('_meta.md')) {
        // Meta file being created - for this case we want delete first, then create
        nonMetaDeleteEvents.push(pair.delete);
        metaCreateEvents.push(pair.create);
      } else {
        // Meta file being deleted - for this case we want delete first, then create
        metaDeleteEvents.push(pair.delete);
        nonMetaCreateEvents.push(pair.create);
      }
    }

    // Sort meta events by path depth (shallowest first)
    const sortMetaByDepth = (events: RawEvent[]) => {
      return [...events].sort((a, b) => {
        const aDepth = a.file.path.split('/').length;
        const bDepth = b.file.path.split('/').length;
        return aDepth - bDepth;
      });
    };

    const sortedMetaEvents = sortMetaByDepth([
      ...metaEvents,
      ...metaCreateEvents
    ]);

    // Sort non-meta events by type priority
    const typeOrder: { [key: string]: number } = {
      create: 0,
      modify: 1,
      delete: 2,
      rename: 3
    };

    const sortNonMetaByType = (events: RawEvent[]) => {
      return [...events].sort((a, b) => {
        return typeOrder[a.type] - typeOrder[b.type];
      });
    };

    const sortedRegularEvents = sortNonMetaByType(regularEvents);

    // Process all the events in the proper order
    const combinedEvents: RawEvent[] = [];

    // Add delete events first (both meta and non-meta)
    combinedEvents.push(...metaDeleteEvents);
    combinedEvents.push(...nonMetaDeleteEvents);

    // Then add regular sorted events (meta first, then non-meta)
    combinedEvents.push(...sortedMetaEvents);
    combinedEvents.push(...sortedRegularEvents);

    // Finally add the create events for content files
    combinedEvents.push(...nonMetaCreateEvents);

    this.logger.debug(`Prepared ${combinedEvents.length} events in order`);

    return combinedEvents;
  }

  /**
   * Transform a raw event using the Ginko event transformer.
   * @param event - Raw event
   * @param state - Current framework state
   * @returns Result containing transformed events or error
   */
  public async transformEvent(
    event: RawEvent,
    state: any
  ): Promise<Result<any[], CoreGinkoError>> {
    try {
      // Skip non-markdown files
      if (!event.file.path.endsWith('.md')) {
        this.logger.debug(`Skipping non-markdown file: ${event.file.path}`);
        return ok([]);
      }

      // Log locale sources for debugging
      if (this.plugin?.settings?.locales) {
        this.logger.debug(
          `Using plugin core locales: ${JSON.stringify(this.plugin.settings.locales)}`
        );
      } else if ((this.settings as any).i18n) {
        this.logger.debug(
          `Using settings.i18n: ${JSON.stringify((this.settings as any).i18n)}`
        );
      } else {
        this.logger.debug(`No locale settings found, using defaults`);
      }

      // Create vault adapter for the transformer
      const vaultAdapter = {
        read: async (path: string): Promise<string> => {
          try {
            // Read file content from Obsidian
            return await this.vault.adapter.read(path);
          } catch (error) {
            // Assert error type for safe property access
            const typedError = error as Error;
            throw new Error(
              `Failed to read file ${path}: ${typedError.message}`
            );
          }
        }
      };

      // Create state manager adapter for the transformer
      const stateManagerAdapter = {
        getFrameworkState: () => ok(state)
      };

      // Use the existing Ginko transformer
      // Create a combined settings object that includes core locale settings
      const combinedSettings: GinkoLogicSettings = {
        ...this.settings,
        // Properly use the core locale settings
        i18n: this.plugin?.settings?.locales ||
          (this.settings as any).i18n || {
            multipleLocales: true,
            defaultLocale: 'en',
            locales: ['en', 'de']
          }
      };

      this.logger.debug(
        `Using i18n settings: ${JSON.stringify(combinedSettings.i18n)}`
      );

      const result = await transformSingleGinkoEvent(
        event,
        vaultAdapter,
        combinedSettings,
        stateManagerAdapter
      );

      // Map FrameworkGinkoError to CoreGinkoError
      return result.mapErr((fwkError) =>
        coreCreateError.transformer(
          `[Ginko Transformer Error] ${fwkError.message}`
        )
      );
    } catch (error) {
      // Wrap generic errors into CoreGinkoError
      return err(
        coreCreateError.transformer(
          `Failed to transform event: ${error instanceof Error ? error.message : String(error)}`,
          error instanceof Error ? error : undefined
        )
      );
    }
  }

  /**
   * Generate operations from a transformed event.
   * @param transformedEvent - Transformed event
   * @param state - Current framework state
   * @returns Result containing operations or error
   */
  public generateOperations(
    transformedEvent: any,
    state: any
  ): Result<Operation[], CoreGinkoError> {
    try {
      // Log locale sources for debugging
      if (this.plugin?.settings?.locales) {
        this.logger.debug(
          `Using plugin core locales for operations: ${JSON.stringify(this.plugin.settings.locales)}`
        );
      } else if ((this.settings as any).i18n) {
        this.logger.debug(
          `Using settings.i18n for operations: ${JSON.stringify((this.settings as any).i18n)}`
        );
      } else {
        this.logger.debug(
          `No locale settings found for operations, using defaults`
        );
      }

      // Create a combined settings object that includes core locale settings
      const combinedSettingsForOps: GinkoLogicSettings = {
        ...this.settings,
        // Properly use the core locale settings
        i18n: this.plugin?.settings?.locales ||
          (this.settings as any).i18n || {
            multipleLocales: true,
            defaultLocale: 'en',
            locales: ['en', 'de']
          }
      };

      this.logger.debug(
        `Using i18n settings for operations: ${JSON.stringify(combinedSettingsForOps.i18n)}`
      );

      // Use the existing Ginko operation generator
      const result = generateOperations(
        transformedEvent,
        combinedSettingsForOps
      );

      // Map FrameworkGinkoError to CoreGinkoError
      return result.mapErr((fwkError) =>
        coreCreateError.framework(
          `[Ginko Operation Generator Error] ${fwkError.message}`
        )
      );
    } catch (error) {
      // Wrap generic errors into CoreGinkoError
      return err(
        coreCreateError.framework(
          `Failed to generate operations: ${error instanceof Error ? error.message : String(error)}`,
          error instanceof Error ? error : undefined
        )
      );
    }
  }

  /**
   * Get settings definition for the Ginko framework.
   * @returns Settings definition object
   */
  public getSettingsDefinition(): any {
    return {
      ginkoContentPath: {
        type: 'text',
        default: 'content',
        label: 'Content Path',
        description: 'Relative base path for notes'
      },
      ginkoPublicPath: {
        type: 'text',
        default: 'public/',
        label: 'Public Path',
        description: 'Relative base path for public files'
      },
      ginkoAssetsPath: {
        type: 'text',
        default: '_assets/',
        label: 'Assets Path',
        description: 'Subdir for assets'
      },
      numberalPrefixBase: {
        type: 'number',
        default: 3,
        label: 'Numeral Prefix Base',
        description: 'Number of digits for numerical prefixes'
      },
      ignoredFolders: {
        type: 'array',
        default: ['_work', '_drafts', '_temp'],
        label: 'Ignored Folders',
        description:
          'Folders to ignore when processing events (e.g., draft content)'
      },
      thumbnailImageSyntax: {
        type: 'text',
        default: '#hero',
        label: 'Thumbnail Image Syntax',
        description: 'Tag to identify thumbnail images in alt text'
      }
      // i18n settings have been moved to core settings
    };
  }

  /**
   * Initialize the Ginko framework.
   * @param settings - Framework settings
   * @returns Result indicating success or failure
   */
  public async initialize(
    settings: any
  ): Promise<Result<void, CoreGinkoError>> {
    try {
      this.settings = settings;
      this.logger.debug('Ginko framework initialized');
      return ok(undefined);
    } catch (error) {
      return err(
        coreCreateError.framework(
          `Failed to initialize Ginko framework: ${error instanceof Error ? error.message : String(error)}`,
          error instanceof Error ? error : undefined
        )
      );
    }
  }

  /**
   * Reset the Ginko framework state and target files.
   * @returns Result indicating success or failure
   */
  public async reset(): Promise<Result<void, CoreGinkoError>> {
    try {
      // Define paths to reset
      const resetPaths = [
        this.settings.ginkoContentPath,
        `${this.settings.ginkoPublicPath}${this.settings.ginkoAssetsPath}`
      ];

      this.logger.debug(`Resetting Ginko framework: ${resetPaths.join(', ')}`);

      // Delete all files in these paths
      for (const resetPath of resetPaths) {
        const fullPath = path.join(this.settings.targetRootPath, resetPath);

        try {
          await this.deleteDirectory(fullPath);
        } catch (error) {
          // Assert error type
          const typedError = error as Error & { code?: string };
          this.logger.warn(
            `Failed to delete directory ${fullPath}: ${typedError.message}`
          );
        }

        try {
          await fs.promises.mkdir(fullPath, { recursive: true });
        } catch (error) {
          // Assert error type
          const typedError = error as Error;
          this.logger.warn(
            `Failed to create directory ${fullPath}: ${typedError.message}`
          );
        }
      }

      this.logger.debug('Reset complete');
      return ok(undefined);
    } catch (error) {
      return err(
        coreCreateError.framework(
          `Failed to reset Ginko framework: ${error instanceof Error ? error.message : String(error)}`,
          error instanceof Error ? error : undefined
        )
      );
    }
  }

  /**
   * Recursively delete a directory.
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
      // Assert error type
      const typedError = error as Error & { code?: string };
      // Ignore if directory doesn't exist
      if (typedError.code !== 'ENOENT') {
        throw error;
      }
    }
  }
}
