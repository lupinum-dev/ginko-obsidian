// src/frameworks/ginko/transformer/index.ts

import { type Result, err, ok } from 'neverthrow';
import { type GinkoError, createError } from '../errors';
import type { GinkoState } from '../ginkoState';
import type {
  GinkoSettings,
  RawGinkoEvent,
  StateManager,
  TransformedGinkoEvent,
  Vault
} from '../types';
import { isMetaFile } from '../utils/path';
import {
  transformContentCreate,
  transformContentDelete,
  transformContentModify,
  transformContentRename
} from './contentProcessor';
import {
  transformMetaCreate,
  transformMetaDelete,
  transformMetaModify
} from './metaProcessor';

/**
 * Types for event transformers with specific signatures
 */
type ContentTransformer = (
  event: RawGinkoEvent,
  content: string,
  state: GinkoState,
  settings: GinkoSettings,
  vault?: any
) => Promise<TransformedGinkoEvent>;

type DeleteTransformer = (
  event: RawGinkoEvent,
  state: GinkoState,
  settings: GinkoSettings
) => Promise<TransformedGinkoEvent>;

/**
 * Reads file content using the vault abstraction, handling errors.
 */
async function readFileContent(vault: Vault, path: string): Promise<string> {
  try {
    return await vault.read(path);
  } catch (error) {
    throw createError.framework(
      `Failed to read file: ${path}`,
      error instanceof Error ? error : undefined
    );
  }
}

/**
 * Gets the appropriate content transformer function (for create, modify, rename)
 */
function getContentTransformer(
  eventType: string,
  isMeta: boolean
): ContentTransformer {
  // Meta transformers don't use the vault parameter for image dimensions, but they
  // have it in their interface for consistency, so we need to handle it
  switch (eventType) {
    case 'create':
      return isMeta ? transformMetaCreate : transformContentCreate;
    case 'modify':
      return isMeta ? transformMetaModify : transformContentModify;
    case 'rename':
      return transformContentRename; // Only used for content files now
    default:
      throw createError.transformer(`Unsupported event type: ${eventType}`);
  }
}

/**
 * Gets the appropriate delete transformer function
 */
function getDeleteTransformer(isMeta: boolean): DeleteTransformer {
  return isMeta ? transformMetaDelete : transformContentDelete;
}

/**
 * Transforms a single raw Ginko event into one processed event.
 * It determines the file type (meta or content) and delegates to the appropriate processor.
 *
 * @param rawEvent - The raw file event from the system.
 * @param vault - An object implementing the Vault interface for file access.
 * @param settings - The Ginko configuration settings.
 * @param stateManager - An object implementing the StateManager interface for state access.
 * @returns A Promise resolving to a Result with TransformedGinkoEvent[] or GinkoError.
 */
export async function transformSingleGinkoEvent(
  rawEvent: RawGinkoEvent,
  vault: Vault,
  settings: GinkoSettings,
  stateManager: StateManager
): Promise<Result<TransformedGinkoEvent[], GinkoError>> {
  // Get state or return error if state access fails
  const stateResult = await stateManager.getFrameworkState();
  if (stateResult.isErr()) {
    return err(stateResult.error);
  }
  const state = stateResult.value;
  // Check if rawEvent or rawEvent.file or rawEvent.file.path is missing
  if (!rawEvent || !rawEvent.file || typeof rawEvent.file.path !== 'string') {
    return err(createError.framework('Invalid rawEvent structure received'));
  }
  const filePath = rawEvent.file.path;
  const eventType = rawEvent.type;

  try {
    // Determine if this is a meta file
    let isMeta;
    try {
      isMeta = isMetaFile(filePath);
    } catch (metaError) {
      // Log error with stack if available
      const stack =
        metaError instanceof Error
          ? metaError.stack
          : 'No stack trace available';
      const message =
        metaError instanceof Error ? metaError.message : String(metaError);
      console.error(
        '[transformSingleGinkoEvent] Error calling or processing result of isMetaFile',
        { filePath, metaError, stack }
      );
      // Re-throw or handle as appropriate, maybe return an error Result
      return err(
        createError.framework(
          `Error determining if file is meta: ${message}`,
          metaError instanceof Error ? metaError : undefined
        )
      );
    }

    // Handle the event based on its type
    let transformedEvent: TransformedGinkoEvent;

    if (eventType === 'delete') {
      // Delete doesn't need file content
      const deleteTransformer = getDeleteTransformer(isMeta);
      transformedEvent = await deleteTransformer(rawEvent, state, settings);
    } else {
      // Create, modify, and rename need file content
      const content = await readFileContent(vault, filePath);
      const contentTransformer = getContentTransformer(eventType, isMeta);
      transformedEvent = await contentTransformer(
        rawEvent,
        content,
        state,
        settings,
        vault
      );
    }

    // Return the transformed event in an array for consistency
    return ok([transformedEvent]);
  } catch (error) {
    // Log the original error first
    console.error(
      '[transformSingleGinkoEvent] Caught error during transformation:',
      error
    );
    // Handle different error types safely
    const ginkoErrorType =
      error && typeof error === 'object' && 'type' in error
        ? (error as GinkoError).type
        : undefined;

    if (
      typeof ginkoErrorType === 'string' &&
      ['FrameworkError', 'StateError', 'TransformerError'].includes(
        ginkoErrorType
      )
    ) {
      // It's a known GinkoError
      console.error(
        '[transformSingleGinkoEvent] Caught known GinkoError:',
        ginkoErrorType
      );
      return err(error as GinkoError);
    }

    // Handle standard JS Errors
    if (error instanceof Error) {
      console.error(
        '[transformSingleGinkoEvent] Caught standard Error:',
        error.message,
        error.stack
      );
      return err(
        createError.framework(
          `Error processing event for path ${filePath}: ${error.message}`,
          error
        )
      );
    }

    // Handle unknown errors
    console.error(
      '[transformSingleGinkoEvent] Caught unknown error type:',
      error
    );
    return err(
      createError.framework(
        `Unknown error processing event for path ${filePath}: ${String(error)}`
      )
    );
  }
}
