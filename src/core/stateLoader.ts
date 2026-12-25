// core/stateLoader.ts
import { type Result, err, ok } from 'neverthrow';
import type FrameworkSyncPlugin from '../main'; // Import FrameworkSyncPlugin
// Operation type is likely unused now
// import { Operation } from './types';
import { type GinkoError, createError } from '../utils/errorHandling';
import type { Logger } from './logger';
import type { FrameworkState } from './types'; // Import FrameworkState
// Avoid importing framework-specific types in core
// import { GinkoState } from '../frameworks/ginko/ginkoState';

/**
 * Key used to store the framework state in localStorage for the current vault.
 */
const FRAMEWORK_STATE_LOCAL_STORAGE_KEY = 'ginko-transformer-state';

/**
 * Creates an empty state object conforming to the expected structure.
 * This function is used when no previous state is found or needs resetting.
 * @returns An empty FrameworkState object.
 */
export function createEmptyState(): FrameworkState {
  // Return FrameworkState
  return {
    sourceTargetMap: {},
    registeredAssets: {},
    registeredMeta: {},
    navigationTargetMap: {}
  };
}

/**
 * Handles loading, saving, and managing the plugin's persisted state cache
 * using Obsidian's vault-specific localStorage.
 */
export class StateLoader {
  private plugin: FrameworkSyncPlugin; // Typed plugin
  private logger: Logger | undefined;
  private state: FrameworkState | null = null; // Use FrameworkState
  private instanceId: string;

  /**
   * Creates a new state loader.
   * @param plugin - The plugin instance, used to access `app.loadLocalStorage` and `app.saveLocalStorage`.
   * @param logger - Optional logger instance for detailed output.
   */
  constructor(plugin: FrameworkSyncPlugin, logger?: Logger) {
    // Typed plugin parameter
    this.plugin = plugin;
    this.logger = logger;
    this.instanceId = `StateLoader-${Math.random().toString(36).substring(2, 9)}`;
    this.logger?.debug(`[${this.instanceId}] Constructor called.`);
  }

  /**
   * Loads the state from vault-specific localStorage into the in-memory cache.
   * If no persisted state exists or it's invalid, initializes with an empty state.
   * @returns Result containing the loaded FrameworkState or a GinkoError.
   */
  public async loadState(): Promise<Result<FrameworkState, GinkoError>> {
    // Return FrameworkState
    this.logger?.debug(`[${this.instanceId}] loadState called.`);
    try {
      const storedState = this.plugin.app.loadLocalStorage(
        FRAMEWORK_STATE_LOCAL_STORAGE_KEY
      );
      this.logger?.debug(
        `[${this.instanceId}] Raw data loaded from localStorage: ${JSON.stringify(storedState)?.substring(0, 200)}...`
      );

      if (!storedState || typeof storedState !== 'object') {
        this.logger?.info(
          `[${this.instanceId}] No valid persisted state found, initializing with empty state.`
        );
        this.state = createEmptyState();
      } else {
        // Basic validation
        if (
          typeof storedState.sourceTargetMap !== 'object' ||
          storedState.sourceTargetMap === null ||
          typeof storedState.registeredAssets !== 'object' ||
          storedState.registeredAssets === null ||
          typeof storedState.registeredMeta !== 'object' ||
          storedState.registeredMeta === null ||
          typeof storedState.navigationTargetMap !== 'object' ||
          storedState.navigationTargetMap === null
        ) {
          this.logger?.warn(
            `[${this.instanceId}] Persisted state has invalid structure, initializing with empty state.`
          );
          this.state = createEmptyState();
          await this.saveState(); // Persist the empty state
        } else {
          this.state = storedState as FrameworkState; // Assign validated state
          const sourceKeys = Object.keys(this.state.sourceTargetMap).length;
          const assetKeys = Object.keys(this.state.registeredAssets).length;
          const metaKeys = Object.keys(this.state.registeredMeta).length;
          this.logger?.debug(
            `[${this.instanceId}] Loaded existing state from localStorage. SourceMap: ${sourceKeys}, Assets: ${assetKeys}, Meta: ${metaKeys}`
          );
        }
      }

      if (!this.state) {
        // Should not happen if logic above is correct
        this.state = createEmptyState();
        this.logger?.warn(
          `[${this.instanceId}] State was unexpectedly null after loading, created empty state.`
        );
      }

      // Return direct reference to the cached state
      return ok(this.state);
    } catch (error) {
      const cause = error instanceof Error ? error : undefined;
      const message = error instanceof Error ? error.message : String(error);
      this.logger?.error(
        `[${this.instanceId}] Failed to load state from localStorage: ${message}`
      );
      this.state = createEmptyState(); // Ensure empty state on error
      return err(
        createError.state(
          `[${this.instanceId}] Failed to load state from localStorage: ${message}`,
          cause
        )
      );
    }
  }

  /**
   * Persists the current in-memory state cache to the vault-specific localStorage.
   * @returns Result indicating success or failure.
   */
  public async saveState(): Promise<Result<void, GinkoError>> {
    this.logger?.debug(`[${this.instanceId}] saveState called.`);
    try {
      // Ensure there is a state object to save.
      if (!this.state) {
        this.logger?.error(
          `[${this.instanceId}] Attempted to save a null state. Initializing to empty state first.`
        );
        this.state = createEmptyState();
      }

      // Log a snippet of the state being saved for debugging.
      const stateToSaveSnippet = JSON.stringify(this.state)?.substring(0, 200);
      this.logger?.debug(
        `[${this.instanceId}] State data before saving to localStorage: ${stateToSaveSnippet}...`
      );

      // Save the current state to localStorage.
      // `app` is assumed to be the global Obsidian `App` object.
      this.plugin.app.saveLocalStorage(
        FRAMEWORK_STATE_LOCAL_STORAGE_KEY,
        this.state
      );

      // Log confirmation and size details.
      const sourceKeys = Object.keys(this.state.sourceTargetMap).length;
      const assetKeys = Object.keys(this.state.registeredAssets).length;
      const metaKeys = Object.keys(this.state.registeredMeta).length;
      this.logger?.debug(
        `[${this.instanceId}] Saved state to localStorage. SourceMap: ${sourceKeys}, Assets: ${assetKeys}, Meta: ${metaKeys}`
      );

      return ok(undefined);
    } catch (error) {
      const cause = error instanceof Error ? error : undefined;
      const message = error instanceof Error ? error.message : String(error);
      this.logger?.error(
        `[${this.instanceId}] Failed to save state to localStorage: ${message}`
      );
      return err(
        createError.state(
          `[${this.instanceId}] Failed to save state to localStorage: ${message}`,
          cause
        )
      );
    }
  }

  /**
   * Returns the current in-memory state cache.
   * @returns The current FrameworkState object, or null if not loaded.
   */
  public getState(): FrameworkState | null {
    // Return FrameworkState | null
    this.logger?.debug(`[${this.instanceId}] getState called.`);
    return this.state;
  }

  /**
   * Directly replaces the in-memory state cache with the provided state object.
   * @param state - The new FrameworkState object to cache.
   */
  public setState(state: FrameworkState | null): void {
    // Accept FrameworkState | null
    this.logger?.debug(`[${this.instanceId}] setState called directly.`);
    if (!state || typeof state !== 'object') {
      // Also check for null explicitly
      this.logger?.warn(
        `[${this.instanceId}] Attempted to set state to invalid value. Setting to empty state instead.`
      );
      this.state = createEmptyState();
    } else {
      this.state = state;
      const sourceKeys = Object.keys(this.state.sourceTargetMap).length;
      const assetKeys = Object.keys(this.state.registeredAssets).length;
      const metaKeys = Object.keys(this.state.registeredMeta).length;
      this.logger?.debug(
        `[${this.instanceId}] State cache updated directly. SourceMap: ${sourceKeys}, Assets: ${assetKeys}, Meta: ${metaKeys}`
      );
    }
  }

  /**
   * Resets the in-memory state cache to an empty state AND persists this empty state
   * to vault-specific localStorage.
   * @returns Result indicating success or failure of the save operation.
   */
  public async resetState(): Promise<Result<void, GinkoError>> {
    this.logger?.info(
      `[${this.instanceId}] Resetting state cache to empty and saving to localStorage.`
    );
    // Set the in-memory state to empty.
    this.state = createEmptyState();
    // Persist the empty state.
    const result = await this.saveState();
    // Short delay might still be useful, though less critical than with file I/O.
    await new Promise((resolve) => setTimeout(resolve, 50));
    this.logger?.debug(
      `[${this.instanceId}] Delay after reset save completed.`
    );
    return result;
  }
}
