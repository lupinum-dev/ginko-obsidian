// frameworks/ginko/adapter.ts
import { type Result, err, ok } from 'neverthrow';
import type { RawEvent } from '../../core/types';
import { type GinkoError, createError } from '../../utils/errorHandling';

/**
 * Adapts a raw event to the format expected by the Ginko transformer.
 *
 * @param event - Raw event from Obsidian
 * @returns Adapted event
 */
export function adaptRawEvent(event: RawEvent): any {
  return {
    type: event.type,
    file: {
      path: event.file.path,
      oldPath: event.file.oldPath
    }
  };
}

/**
 * Creates a vault adapter for the Ginko transformer.
 *
 * @param vault - Obsidian vault
 * @returns Vault adapter
 */
export function createVaultAdapter(vault: any): any {
  return {
    read: async (path: string): Promise<string> => {
      try {
        return await vault.adapter.read(path);
      } catch (error) {
        throw new Error(`Failed to read file ${path}: ${error.message}`);
      }
    }
  };
}

/**
 * Creates a state manager adapter for the Ginko transformer.
 *
 * @param state - Current framework state
 * @returns State manager adapter
 */
export function createStateManagerAdapter(state: any): any {
  return {
    getFrameworkState: async () => ok(state)
  };
}

/**
 * Adapts the Ginko transformer result to the expected format.
 *
 * @param result - Result from the Ginko transformer
 * @returns Adapted result
 */
export function adaptTransformerResult(
  result: Result<any, any>
): Result<any[], GinkoError> {
  if (result.isOk()) {
    // Ensure the result is always an array
    const value = result.value;
    return ok(Array.isArray(value) ? value : [value]);
  } else {
    return err(result.error);
  }
}
