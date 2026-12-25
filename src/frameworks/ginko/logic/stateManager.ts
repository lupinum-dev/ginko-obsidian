// src/frameworks/ginko/stateManager.ts

import { enableMapSet, produce } from 'immer';
import { type Result, err, ok } from 'neverthrow';
import type { Logger } from '../../../core/logger';
import { type GinkoError, createError } from './errors';
import type { GinkoState } from './ginkoState';
import type { Operation } from './operations';

enableMapSet(); // Enable Immer support for Map and Set

/**
 * Applies a single operation to the given Ginko state using Immer,
 * producing a new immutable state.
 *
 * @param state - The current Ginko state
 * @param operation - The operation to apply
 * @returns A new immutable GinkoState
 * @throws GinkoError if the operation is invalid or cannot be applied
 */
export function applyOperation(
  state: GinkoState,
  operation: Operation
): GinkoState {
  return produce(state, (draft) => {
    try {
      // Handle different operation types by modifying the draft
      switch (operation.type) {
        // --- Source Target Map Operations ---
        case 'state.targetMap.add': {
          draft.sourceTargetMap[operation.sourcePath] = operation.targetPath;
          break;
        }
        case 'state.targetMap.rename': {
          const currentTarget = draft.sourceTargetMap[operation.sourcePath];
          if (currentTarget !== operation.oldTargetPath) {
            // Throw error for Immer to catch and handle
            throw createError.state(
              `Target path mismatch for ${operation.sourcePath}. ` +
                `Expected: ${operation.oldTargetPath}, Found: ${currentTarget}`
            );
          }
          draft.sourceTargetMap[operation.sourcePath] = operation.newTargetPath;
          break;
        }
        case 'state.targetMap.delete': {
          if (operation.sourcePath in draft.sourceTargetMap) {
            delete draft.sourceTargetMap[operation.sourcePath];
          }
          break;
        }

        // --- Asset Registration Operations ---
        case 'state.asset.register': {
          const { assetPath, notePath, metadata } = operation;
          const currentAssetEntry = draft.registeredAssets[assetPath];
          if (!currentAssetEntry) {
            draft.registeredAssets[assetPath] = {
              referencingPaths: [notePath],
              metadata
            };
          } else {
            if (!currentAssetEntry.referencingPaths.includes(notePath)) {
              // Immer handles immutability, just push
              currentAssetEntry.referencingPaths.push(notePath);
              // Update metadata if missing
              if (!currentAssetEntry.metadata && metadata) {
                currentAssetEntry.metadata = metadata;
              }
            } else if (!currentAssetEntry.metadata && metadata) {
              currentAssetEntry.metadata = metadata; // Update if missing
            }
          }
          break;
        }
        case 'state.asset.unregister': {
          const { assetPath, notePath } = operation;
          const currentAssetEntry = draft.registeredAssets[assetPath];
          if (!currentAssetEntry) {
            console.warn(
              `[applyOperation] Attempted to unregister non-existent asset: ${assetPath}`
            );
            break; // Don't throw, just skip
          }
          const initialLength = currentAssetEntry.referencingPaths.length;
          // Filter directly on the draft array
          currentAssetEntry.referencingPaths =
            currentAssetEntry.referencingPaths.filter(
              (path) => path !== notePath
            );
          // If references are now empty, delete the asset entry
          if (currentAssetEntry.referencingPaths.length === 0) {
            delete draft.registeredAssets[assetPath];
          } else if (
            currentAssetEntry.referencingPaths.length === initialLength
          ) {
            // Path wasn't found, log warning maybe?
            console.warn(
              `[applyOperation] notePath ${notePath} not found in references for asset ${assetPath} during unregister.`
            );
          }
          break;
        }
        case 'state.asset.rename': {
          const { assetPath, oldSourcePath, newSourcePath } = operation;
          const currentAssetEntry = draft.registeredAssets[assetPath];
          if (!currentAssetEntry) {
            throw createError.state(`Asset not found for rename: ${assetPath}`);
          }
          const index =
            currentAssetEntry.referencingPaths.indexOf(oldSourcePath);
          if (index === -1) {
            console.warn(
              `[applyOperation] Old source path ${oldSourcePath} not found for asset rename: ${assetPath}`
            );
            break; // Don't throw, just skip
          }
          // Modify the draft array directly
          currentAssetEntry.referencingPaths[index] = newSourcePath;
          break;
        }

        // --- Meta Information Operations ---
        case 'state.meta.update': {
          const { folderPath, sourcePath, metaInfo } = operation;
          // Ensure nested structure exists if needed (Immer handles this)
          draft.registeredMeta[folderPath] = {
            sourcePath,
            slug: metaInfo.slug,
            properties: metaInfo.properties || {}
          };
          break;
        }
        case 'state.meta.delete': {
          const { folderPath } = operation;
          if (folderPath in draft.registeredMeta) {
            delete draft.registeredMeta[folderPath];
          }
          break;
        }

        // --- Navigation Target Map Operations ---
        case 'state.navigationTargetMap.add': {
          const { sourcePath, locale, targetPath } = operation;
          // Ensure navigationTargetMap is defined
          draft.navigationTargetMap = draft.navigationTargetMap || {};
          // Ensure entry for source path exists
          draft.navigationTargetMap[sourcePath] =
            draft.navigationTargetMap[sourcePath] || {};
          // Add/update locale entry
          draft.navigationTargetMap[sourcePath][locale] = targetPath;
          break;
        }
        case 'state.navigationTargetMap.rename': {
          const { sourcePath, locale, oldTargetPath, newTargetPath } =
            operation;
          if (!draft.navigationTargetMap?.[sourcePath]?.[locale]) {
            throw createError.state(
              `Navigation target map entry not found for ${sourcePath}:${locale}`
            );
          }
          const currentTargetPath =
            draft.navigationTargetMap[sourcePath][locale];
          if (currentTargetPath !== oldTargetPath) {
            throw createError.state(
              `Navigation target path mismatch for ${sourcePath}:${locale}. ` +
                `Expected: ${oldTargetPath}, Found: ${currentTargetPath}`
            );
          }
          draft.navigationTargetMap[sourcePath][locale] = newTargetPath;
          break;
        }
        case 'state.navigationTargetMap.delete': {
          const { sourcePath } = operation;
          if (
            draft.navigationTargetMap &&
            sourcePath in draft.navigationTargetMap
          ) {
            delete draft.navigationTargetMap[sourcePath];
          }
          break;
        }

        default: {
          // Throw error for unhandled operations
          throw createError.state(
            `Unsupported state operation type: ${(operation as any).type}`
          );
        }
      }
    } catch (error) {
      // Check if it's likely a GinkoError (has the marker property)
      if (
        typeof error === 'object' &&
        error !== null &&
        'isGinkoError' in error &&
        error.isGinkoError
      ) {
        throw error; // Re-throw our specific error type
      }
      // Wrap other errors
      throw createError.state(
        `Error applying state operation: ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error : undefined
      );
    }
  });
}

/**
 * Applies multiple operations to the state in sequence using Immer.
 * If any operation fails (throws), the process stops and returns the error.
 *
 * @param state - The initial state
 * @param operations - Array of operations to apply
 * @returns A Result containing either the final state or an error
 */
export function applyOperations(
  state: GinkoState,
  operations: Operation[]
): Result<GinkoState, GinkoError> {
  let currentState = state;

  try {
    for (const operation of operations) {
      // applyOperation now returns the new state or throws
      currentState = applyOperation(currentState, operation);
    }
    // If all operations succeeded, return the final state
    return ok(currentState);
  } catch (error) {
    // Check if it's likely a GinkoError (has the marker property and essential fields)
    if (
      typeof error === 'object' &&
      error !== null &&
      'isGinkoError' in error &&
      error.isGinkoError &&
      'type' in error &&
      typeof error.type === 'string' &&
      'message' in error &&
      typeof error.message === 'string'
    ) {
      // It has the marker and the basic structure, safe to cast
      return err(error as GinkoError);
    } else {
      // Wrap unexpected errors or errors not fully matching the GinkoError structure
      return err(
        createError.state(
          `Error applying state operations: ${error instanceof Error ? error.message : String(error)}`,
          error instanceof Error ? error : undefined
        )
      );
    }
  }
}

/**
 * Interface for a persistent state manager that can save and load state.
 */
export interface PersistentStateManager {
  /**
   * Gets the current framework state.
   * @returns A Result containing either the state or an error
   */
  getFrameworkState(): Promise<Result<GinkoState, GinkoError>>;

  /**
   * Applies operations to the state and persists the result.
   * @param operations - Operations to apply
   * @returns A Result indicating success or failure
   */
  applyAndPersistOperations(
    operations: Operation[]
  ): Promise<Result<void, GinkoError>>;

  /**
   * Applies operations to the state without persisting.
   * @param operations - Operations to apply
   * @returns A Result indicating success or failure
   */
  applyOperationsWithoutPersisting(
    operations: Operation[]
  ): Promise<Result<void, GinkoError>>;

  /**
   * Persists the current state to disk.
   * @returns A Result indicating success or failure
   */
  persistState(): Promise<Result<void, GinkoError>>;

  /**
   * Resets the current state to an empty state and persists it.
   * @returns A Result indicating success or failure
   */
  resetState(): Promise<Result<void, GinkoError>>;
}

/**
 * Creates an empty Ginko state.
 * @returns A new GinkoState object with default values.
 */
export function createEmptyState(): GinkoState {
  return {
    sourceTargetMap: {},
    registeredAssets: {},
    registeredMeta: {},
    navigationTargetMap: {}
  };
}

export class GinkoStateManager implements PersistentStateManager {
  private stateLoader: any; // TODO: Define a proper type for StateLoader if it's from core
  private logger?: Logger; // Logger is now optional
  private ginkoState: GinkoState | null = null;
  private initialized = false;
  private instanceId: string;

  /**
   * Creates a new Ginko state manager.
   * @param stateLoader - The state loader instance
   * @param logger - Optional logger instance
   */
  constructor(stateLoader: any, logger?: Logger) {
    // logger parameter is now optional
    this.stateLoader = stateLoader;
    this.logger = logger;
    // Generate a unique ID for this instance for logging purposes
    this.instanceId = Math.random().toString(36).substring(2, 8);
    this.logger?.debug(
      `[${this.instanceId}] GinkoStateManager instance created.`
    );
  }

  /**
   * Initializes the state by loading it from the state loader.
   * If already initialized, this method does nothing.
   */
  public async initialize(): Promise<void> {
    if (this.initialized) {
      this.logger?.debug(
        `[${this.instanceId}] GinkoStateManager already initialized.`
      );
      return;
    }

    this.logger?.debug(
      `[${this.instanceId}] GinkoStateManager initializing...`
    );
    const loadResult = await this.stateLoader.loadState();

    if (loadResult.isOk()) {
      this.ginkoState = loadResult.value;
      this.logger?.debug(
        `[${this.instanceId}] GinkoStateManager initialized with state. ` +
          `SourceMap: ${this.ginkoState?.sourceTargetMap ? Object.keys(this.ginkoState.sourceTargetMap).length : 0}, ` +
          `Assets: ${this.ginkoState?.registeredAssets ? Object.keys(this.ginkoState.registeredAssets).length : 0}, ` +
          `Meta: ${this.ginkoState?.registeredMeta ? Object.keys(this.ginkoState.registeredMeta).length : 0}`
      );
    } else {
      this.logger?.warn(
        `[${this.instanceId}] GinkoStateManager: Failed to load state, creating empty state. Error: ${loadResult.error.message}`
      );
      this.ginkoState = createEmptyState();
    }
    this.initialized = true;
  }

  /**
   * Gets the current framework state.
   * Ensures state is initialized before returning.
   * @returns A Result containing either the GinkoState or an error
   */
  public async getFrameworkState(): Promise<Result<GinkoState, GinkoError>> {
    this.logger?.debug(
      `[${this.instanceId}] GinkoStateManager.getFrameworkState called.`
    );
    if (!this.initialized || !this.ginkoState) {
      this.logger?.debug(
        `[${this.instanceId}] GinkoStateManager: State not ready, initializing first...`
      );
      await this.initialize();
    }

    // After initialize, ginkoState is guaranteed to be non-null
    if (!this.ginkoState) {
      // This should ideally not happen if initialize works correctly
      this.logger?.error(
        `[${this.instanceId}] GinkoStateManager: State is null after initialization. This is unexpected.`
      );
      return err(
        createError.state('Critical: State is null after initialization.')
      );
    }

    const sourcesSize = this.ginkoState.sourceTargetMap
      ? Object.keys(this.ginkoState.sourceTargetMap).length
      : 0;
    const assetsSize = this.ginkoState.registeredAssets
      ? Object.keys(this.ginkoState.registeredAssets).length
      : 0;
    const metaSize = this.ginkoState.registeredMeta
      ? Object.keys(this.ginkoState.registeredMeta).length
      : 0;
    this.logger?.debug(
      `[${this.instanceId}] GinkoStateManager.getFrameworkState: Returning state. SourceMap: ${sourcesSize}, Assets: ${assetsSize}, Meta: ${metaSize}`
    );

    return ok(this.ginkoState);
  }

  /**
   * Applies operations to the state and persists the result.
   * Ensures state is initialized before applying operations.
   * @param operations - Operations to apply
   * @returns A Result indicating success or failure
   */
  public async applyAndPersistOperations(
    operations: Operation[]
  ): Promise<Result<void, GinkoError>> {
    this.logger?.debug(
      `[${this.instanceId}] GinkoStateManager.applyAndPersistOperations called with ${operations.length} operations.`
    );
    if (!this.initialized || !this.ginkoState) {
      this.logger?.debug(
        `[${this.instanceId}] GinkoStateManager: State not ready for applyAndPersist, initializing first...`
      );
      await this.initialize();
    }

    if (!this.ginkoState) {
      this.logger?.error(
        `[${this.instanceId}] GinkoStateManager: State is null after initialization before applyAndPersist. This is unexpected.`
      );
      return err(
        createError.state(
          'Critical: State is null before applyAndPersistOperations.'
        )
      );
    }

    const startTime = performance.now();
    const result = applyOperations(this.ginkoState, operations);
    const applyTime = performance.now() - startTime;
    this.logger?.debug(
      `[${this.instanceId}] GinkoStateManager: Applying ${operations.length} operations in memory took ${applyTime.toFixed(2)}ms.`
    );

    if (result.isErr()) {
      this.logger?.error(
        `[${this.instanceId}] GinkoStateManager: Error applying operations in memory: ${result.error.message}`
      );
      return err(result.error);
    }

    // Update the in-memory state
    this.ginkoState = result.value;
    this.logger?.debug(
      `[${this.instanceId}] GinkoStateManager: In-memory state updated after applying operations.`
    );

    // Persist the new state
    const persistStartTime = performance.now();
    const persistResult = await this.persistStateInternal();
    const persistTime = performance.now() - persistStartTime;

    if (persistResult.isErr()) {
      this.logger?.error(
        `[${this.instanceId}] GinkoStateManager: Failed to persist state after applyAndPersistOperations: ${persistResult.error.message}`
      );
      return persistResult;
    }

    this.logger?.debug(
      `[${this.instanceId}] GinkoStateManager: Successfully applied and persisted ${operations.length} operations. Persist time: ${persistTime.toFixed(2)}ms.`
    );
    return ok(undefined);
  }

  /**
   * Applies operations to the state in memory using Immer without persisting to disk.
   * Ensures state is initialized before applying operations.
   * Used for batch processing to avoid excessive disk I/O.
   *
   * @param operations - Operations to apply
   * @returns A Result indicating success or failure
   */
  public async applyOperationsWithoutPersisting(
    operations: Operation[]
  ): Promise<Result<void, GinkoError>> {
    this.logger?.debug(
      `[${this.instanceId}] GinkoStateManager.applyOperationsWithoutPersisting called with ${operations.length} operations.`
    );
    if (!this.initialized || !this.ginkoState) {
      this.logger?.debug(
        `[${this.instanceId}] GinkoStateManager: State not ready for applyOperationsWithoutPersisting, initializing first...`
      );
      await this.initialize();
    }

    if (!this.ginkoState) {
      this.logger?.error(
        `[${this.instanceId}] GinkoStateManager: State is null after initialization before applyOperationsWithoutPersisting. This is unexpected.`
      );
      return err(
        createError.state(
          'Critical: State is null before applyOperationsWithoutPersisting.'
        )
      );
    }

    const startTime = performance.now();
    const result = applyOperations(this.ginkoState, operations);
    const applyTime = performance.now() - startTime;
    this.logger?.debug(
      `[${this.instanceId}] GinkoStateManager: Applying ${operations.length} operations (in-memory only) took ${applyTime.toFixed(2)}ms.`
    );

    if (result.isErr()) {
      this.logger?.error(
        `[${this.instanceId}] GinkoStateManager: Error applying operations in memory (no persist): ${result.error.message}`
      );
      return err(result.error);
    }

    // Update the in-memory state only
    this.ginkoState = result.value;
    this.logger?.debug(
      `[${this.instanceId}] GinkoStateManager: In-memory state updated after applyOperationsWithoutPersisting.`
    );
    return ok(undefined);
  }

  /**
   * Persists the current in-memory state to disk.
   * Ensures state is initialized before persisting.
   * @returns A Result indicating success or failure
   */
  public async persistState(): Promise<Result<void, GinkoError>> {
    this.logger?.debug(
      `[${this.instanceId}] GinkoStateManager.persistState called.`
    );
    if (!this.initialized || !this.ginkoState) {
      this.logger?.warn(
        `[${this.instanceId}] GinkoStateManager: Attempted to persist uninitialized or null state. Initializing first.`
      );
      await this.initialize(); // Ensure state is loaded/created
    }

    if (!this.ginkoState) {
      this.logger?.error(
        `[${this.instanceId}] GinkoStateManager: State is null even after trying to initialize before persist. Cannot save.`
      );
      return err(
        createError.state(
          'Critical: State is null before persistState, cannot save.'
        )
      );
    }
    return this.persistStateInternal();
  }

  /**
   * Internal helper to persist state. Assumes this.ginkoState is populated.
   */
  private async persistStateInternal(): Promise<Result<void, GinkoError>> {
    if (!this.ginkoState) {
      this.logger?.error(
        `[${this.instanceId}] GinkoStateManager: persistStateInternal called with null state.`
      );
      return err(createError.state('Cannot persist null state.'));
    }
    this.logger?.debug(
      `[${this.instanceId}] GinkoStateManager: Persisting state...`
    );
    // Update the loader's internal state first
    this.stateLoader.setState(this.ginkoState);
    // Now call saveState to persist the loader's updated internal state
    const saveResult = await this.stateLoader.saveState();
    if (saveResult.isErr()) {
      this.logger?.error(
        `[${this.instanceId}] GinkoStateManager: Error persisting state: ${saveResult.error.message}`
      );
      return err(saveResult.error);
    }
    this.logger?.debug(
      `[${this.instanceId}] GinkoStateManager: State persisted successfully.`
    );
    return ok(undefined);
  }

  /**
   * Resets the current state to an empty state and persists it.
   * Also clears the in-memory state.
   * @returns A Result indicating success or failure
   */
  public async resetState(): Promise<Result<void, GinkoError>> {
    this.logger?.debug(
      `[${this.instanceId}] GinkoStateManager.resetState called.`
    );
    this.ginkoState = createEmptyState();
    this.initialized = true; // Mark as initialized with an empty state
    this.logger?.debug(
      `[${this.instanceId}] GinkoStateManager: In-memory state has been reset to empty.`
    );

    const persistResult = await this.persistStateInternal();
    if (persistResult.isErr()) {
      this.logger?.error(
        `[${this.instanceId}] GinkoStateManager: Failed to persist freshly reset state: ${persistResult.error.message}`
      );
      // Even if persist fails, the in-memory state is reset.
      return err(
        createError.state(
          `Failed to persist freshly reset state: ${persistResult.error.message}`,
          persistResult.error
        )
      );
    }
    this.logger?.debug(
      `[${this.instanceId}] GinkoStateManager: Empty state persisted successfully after reset.`
    );
    return ok(undefined);
  }
}
