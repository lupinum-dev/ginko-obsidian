// src/frameworks/ginko/errors.ts

/**
 * Defines the specific categories of errors that can occur within the Ginko framework.
 * - `FrameworkError`: General operational errors (e.g., file I/O).
 * - `StateError`: Errors related to accessing or interpreting the framework state.
 * - `TransformerError`: Errors specific to the data transformation logic.
 */
export type ErrorType = 'FrameworkError' | 'StateError' | 'TransformerError';

/**
 * Standard structure for Ginko framework specific errors.
 */
export interface GinkoError {
  /** The category of the error. */
  type: ErrorType;
  /** A human-readable message describing the error. */
  message: string;
  /** The original error object, if available, for context and stack traces. */
  originalError?: Error | GinkoError;
  readonly isGinkoError: true;
}

/**
 * Factory utility for creating standardized GinkoError objects.
 */
export const createError = {
  /**
   * Creates a FrameworkError.
   * @param message - The error description.
   * @param originalError - The original caught error, if any.
   * @returns A GinkoError object with type 'FrameworkError'.
   */
  framework: (
    message: string,
    originalError?: Error | GinkoError
  ): GinkoError => ({
    type: 'FrameworkError',
    message,
    originalError,
    isGinkoError: true
  }),

  /**
   * Creates a StateError.
   * @param message - The error description.
   * @param originalError - The original caught error, if any.
   * @returns A GinkoError object with type 'StateError'.
   */
  state: (message: string, originalError?: Error | GinkoError): GinkoError => ({
    type: 'StateError',
    message,
    originalError,
    isGinkoError: true
  }),

  /**
   * Creates a TransformerError.
   * @param message - The error description.
   * @param originalError - The original caught error, if any.
   * @returns A GinkoError object with type 'TransformerError'.
   */
  transformer: (
    message: string,
    originalError?: Error | GinkoError
  ): GinkoError => ({
    type: 'TransformerError',
    message,
    originalError,
    isGinkoError: true
  })
};
