// frameworks/ginko/stateAdapter.ts
import { type Result, err, ok } from 'neverthrow';
import type { Logger } from '../../core/logger';
import type { StateLoader } from '../../core/stateLoader';
import type {
  Operation as CoreOperation,
  IStateAdapter
} from '../../core/types';
import type { GinkoError } from './logic/errors';
import type { Operation as GinkoOperation } from './logic/operations';
import { GinkoStateManager } from './logic/stateManager';

/**
 * Creates a state manager adapter for the Ginko framework.
 * Uses the GinkoStateManager to ensure proper state management and persistence.
 *
 * @param stateLoader - The state loader instance
 * @param logger - Optional logger for debugging
 * @returns A properly configured state manager for the Ginko framework, conforming to IStateAdapter
 */
export function createStateAdapter(
  stateLoader: StateLoader,
  logger?: Logger
): IStateAdapter {
  const stateManager = new GinkoStateManager(stateLoader, logger);
  return {
    /**
     * Gets the current framework state.
     * Uses the GinkoStateManager's implementation which includes validation and logging.
     */
    getFrameworkState: async () => {
      return await stateManager.getFrameworkState();
    },

    /**
     * Applies state operations and ensures they're properly persisted.
     * Uses the GinkoStateManager's implementation which includes validation, logging, and proper persistence.
     *
     * @param operations - Array of state operations to apply
     */
    applyStateOperations: async (
      operations: GinkoOperation[]
    ): Promise<Result<void, GinkoError>> => {
      return await stateManager.applyAndPersistOperations(operations);
    },

    /**
     * Applies state operations without persisting them to disk.
     * This is used during batch processing to avoid excessive disk I/O.
     *
     * @param operations - Array of state operations to apply in memory
     */
    applyStateOperationsWithoutPersisting: async (
      operations: CoreOperation[]
    ): Promise<Result<void, GinkoError>> => {
      return await stateManager.applyOperationsWithoutPersisting(
        operations as GinkoOperation[]
      );
    },

    /**
     * Persists the current in-memory state to disk.
     * This should be called at the end of a batch operation.
     */
    persistState: async (): Promise<Result<void, GinkoError>> => {
      return await stateManager.persistState();
    }
  };
}
