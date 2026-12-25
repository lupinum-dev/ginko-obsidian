import type { Result } from 'neverthrow';
// core/types.ts
import type { GinkoError } from '../utils/errorHandling';
import { type ContentConverter, ConversionError } from './content-conversion'; // Corrected path

/**
 * Defines the types of raw events received from the Obsidian vault.
 */
export type RawEventType = 'create' | 'modify' | 'delete' | 'rename';

/**
 * Represents a raw file event detected by Obsidian.
 */
export interface RawEvent {
  type: RawEventType;
  /** Information about the file involved in the event. */
  file: {
    /** The current path of the file relative to the vault root. */
    path: string;
    /** The previous path of the file (only relevant for 'rename' events). */
    oldPath?: string;
  };
  /** Timestamp when the event was captured */
  timestamp: number;
}

/**
 * Interface for components that can process batches of events.
 */
export interface BatchProcessor {
  /**
   * Process a batch of events.
   * @param batch - Array of raw events to process
   */
  processBatch(batch: RawEvent[]): Promise<void>;
}

/**
 * Interface for vault access operations.
 */
export interface Vault {
  /**
   * Reads the content of a file from the vault.
   * @param path - The path of the file relative to the vault root.
   * @returns A promise resolving with the file content as a string.
   */
  read(path: string): Promise<string>;

  /**
   * Reads binary content from the vault.
   * @param path - The path of the file relative to the vault root.
   * @returns A promise resolving with the file content as a Buffer.
   */
  readBinary(path: string): Promise<Buffer>;

  /**
   * Checks if a file exists in the vault.
   * @param path - The path to check
   * @returns A promise resolving to a boolean indicating if the file exists
   */
  exists(path: string): Promise<boolean>;

  /**
   * Gets the absolute OS path for a vault-relative path, if possible.
   * Needed for features like symlinks. May return null if not applicable (e.g., mobile).
   * @param vaultPath - The path relative to the vault root.
   * @returns A promise resolving to the absolute path string or null.
   */
  getAbsolutePath?(vaultPath: string): Promise<string | null>;
}

/**
 * Interface for state management operations.
 */
export interface StateManager {
  /**
   * Loads the framework state.
   * @returns A Result containing the state or an error
   */
  loadState(): Promise<Result<any, GinkoError>>;

  /**
   * Saves the framework state.
   * @returns A Result indicating success or failure
   */
  saveState(): Promise<Result<void, GinkoError>>;

  /**
   * Applies operations to the state.
   * @param operations - The operations to apply
   * @returns A Result indicating success or failure
   */
  applyStateOperations(operations: any[]): Promise<Result<void, GinkoError>>;

  /**
   * Creates a new empty state.
   * @returns The empty state object
   */
  createEmptyState(): any;
}

/**
 * Base interface for all operations.
 */
export interface Operation {
  type: string;
  [key: string]: any;
}

/**
 * Content conversion rule definition.
 */
export interface ConversionRule {
  type: string;
  pattern: RegExp;
  replacement: string | ((match: string, ...args: any[]) => string);
}

// --- Base Types for Framework Interaction ---

/** Placeholder for the base structure of framework state. */
export interface FrameworkState {
  [key: string]: any; // Allows framework-specific properties
}

/** Placeholder for the base structure of a transformed event. */
export interface TransformedEvent {
  [key: string]: any; // Allows framework-specific properties
}

// --- Interfaces for EventOrchestrator Dependencies ---

/**
 * Defines the interface for a framework adapter used by EventOrchestrator.
 */
export interface IFrameworkAdapter {
  prepareEvents(
    batch: RawEvent[],
    currentState: FrameworkState | null
  ): RawEvent[];
  transformEvent(
    event: RawEvent,
    currentState: FrameworkState | null
  ): Promise<Result<TransformedEvent[], GinkoError>>;
  generateOperations(
    transformedEvent: TransformedEvent,
    currentState: FrameworkState | null
  ): Result<Operation[], GinkoError>;
  getContentConverter(): ContentConverter;
}

/**
 * Defines the interface for a state adapter used by EventOrchestrator.
 */
export interface IStateAdapter {
  getFrameworkState(): Promise<Result<FrameworkState | null, GinkoError>>; // State can be null initially
  applyStateOperationsWithoutPersisting(
    operations: Operation[]
  ): Promise<Result<void, GinkoError>>;
  persistState(): Promise<Result<void, GinkoError>>;
}
