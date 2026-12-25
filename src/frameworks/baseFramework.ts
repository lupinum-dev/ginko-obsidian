// frameworks/baseFramework.ts
import type { Result } from 'neverthrow';
import type { ContentConverter } from '../core/content-conversion';
import type { Operation, RawEvent } from '../core/types';
import type { GinkoError } from '../utils/errorHandling';

/**
 * Base interface that all frameworks must implement.
 */
export interface BaseFramework {
  /**
   * Prepare events for processing.
   * @param events - Array of raw events
   * @param state - Current framework state
   * @returns Array of prepared events
   */
  prepareEvents(events: RawEvent[], state: any): RawEvent[];

  /**
   * Transform a raw event into framework-specific events.
   * @param event - The raw event
   * @param state - Current framework state
   * @returns Result containing transformed events or error
   */
  transformEvent(
    event: RawEvent,
    state: any
  ): Promise<Result<any[], GinkoError>>;

  /**
   * Generate operations from a transformed event.
   * @param transformedEvent - The transformed event
   * @param state - Current framework state
   * @returns Result containing operations or error
   */
  generateOperations(
    transformedEvent: any,
    state: any
  ): Result<Operation[], GinkoError>;

  /**
   * Get the content converter for this framework.
   * @returns ContentConverter instance specific to this framework
   */
  getContentConverter(): ContentConverter;

  /**
   * Get settings definition for this framework.
   * @returns Settings definition object
   */
  getSettingsDefinition(): any;

  /**
   * Initialize the framework.
   * @param settings - Framework settings
   * @returns Result indicating success or failure
   */
  initialize(settings: any): Promise<Result<void, GinkoError>>;

  /**
   * Reset the framework state and target files.
   * @returns Result indicating success or failure
   */
  reset(): Promise<Result<void, GinkoError>>;
}
