import { Result } from "neverthrow";
import { createStateAdapter } from "../frameworks/ginko/stateAdapter";
import { GinkoError } from "../utils/errorHandling";
import type { FileExecutor } from "./fileExecutor";
// core/eventOrchestrator.ts
import type { Logger } from "./logger";
import { PerformanceTracker } from "./performanceTracker";
import type { StateLoader } from "./stateLoader";
import type {
  BatchProcessor,
  FrameworkState,
  IFrameworkAdapter,
  IStateAdapter,
  Operation,
  RawEvent,
  TransformedEvent,
} from "./types";

/**
 * Coordinates the processing of event batches through the framework pipeline.
 */
export class EventOrchestrator implements BatchProcessor {
  private framework: IFrameworkAdapter;
  private stateLoader: StateLoader;
  private stateAdapter: IStateAdapter;
  private fileExecutor: FileExecutor;
  private logger: Logger;

  /**
   * Creates a new event orchestrator.
   * @param framework - The active framework
   * @param stateLoader - State loader instance
   * @param fileExecutor - File executor instance
   * @param logger - Logger instance
   */
  constructor(
    framework: IFrameworkAdapter,
    stateLoader: StateLoader,
    fileExecutor: FileExecutor,
    logger: Logger
  ) {
    this.framework = framework;
    this.stateLoader = stateLoader;
    this.fileExecutor = fileExecutor;
    this.logger = logger;

    // Create a state adapter using the GinkoStateManager
    this.logger.debug("Creating state adapter in EventOrchestrator");
    this.stateAdapter = createStateAdapter(
      stateLoader,
      logger
    ) as IStateAdapter;
  }

  /**
   * Process a batch of events.
   * @param batch - Array of raw events
   */
  public async processBatch(batch: RawEvent[]): Promise<void> {
    if (batch.length === 0) {
      return;
    }

    const performanceTracker = new PerformanceTracker(this.logger);
    this.logger.debug(`Processing batch of ${batch.length} events`);

    let stateModified = false;
    let currentState: FrameworkState | null = null;

    try {
      // 1. Load the current state using the state adapter
      const stateLoadStartTime = performanceTracker.startTimer();
      const stateResult = await this.stateAdapter.getFrameworkState();
      performanceTracker.recordStateLoadingTime(stateLoadStartTime);

      if (stateResult.isErr()) {
        this.logger.error(`Failed to load state: ${stateResult.error.message}`);
        return;
      }

      currentState = stateResult.value;

      this.logger.debug(
        `EventOrchestrator: Retrieved state - hasState: ${!!currentState}`
      );

      // 2. Let the framework prepare the events
      const prepareStartTime = performanceTracker.startTimer();
      const preparedEvents = this.framework.prepareEvents(batch, currentState);
      performanceTracker.recordEventPreparationTime(
        prepareStartTime,
        preparedEvents.length
      );

      this.logger.debug(
        `Prepared ${preparedEvents.length} events for processing`
      );

      // 3. Process each event in order
      const eventProcessingStartTime = performanceTracker.startTimer();

      for (let i = 0; i < preparedEvents.length; i++) {
        const event = preparedEvents[i];
        try {
          const result = await this._processSingleEvent(
            event,
            currentState,
            performanceTracker,
            i
          );
          // Update state and modification flag based on result
          if (result.stateModified) stateModified = true;
          if (result.newState !== undefined) currentState = result.newState;
        } catch (error) {
          this.logger.error(
            `Error processing event (${event.type} for ${event.file.path}): ${error}`
          );
          // Continue with the next event even if one fails
          continue;
        }
      }

      performanceTracker.recordEventProcessingTime(eventProcessingStartTime);

      // 4. Execute all batched file operations
      await this._executeFileOperations(performanceTracker);

      // 5. Persist state changes if any were made
      if (stateModified) {
        await this._persistStateChanges(performanceTracker);
      }

      // Finalize performance tracking and log summary
      performanceTracker.finalize();
      if (this.logger.settings.logPerformanceStats) {
        performanceTracker.logSummary();
      }

      this.logger.debug(
        `Successfully processed batch of ${preparedEvents.length} events`
      );
    } catch (error) {
      performanceTracker.finalize();
      // Also check here if we want to log performance stats, even in case of an error
      if (this.logger.settings.logPerformanceStats) {
        performanceTracker.logSummary(); // Log what we have so far
      }
      this.logger.error(`Batch processing failed: ${error}`);
      // Clean up any pending operations in case of fatal error
      this.fileExecutor.clearBatchOperations();
    }
  }

  /**
   * Processes a single prepared event.
   * Handles transformation, operation generation, content conversion,
   * adding file ops to batch, and applying state ops in memory.
   * @returns An object indicating if state was modified and the potentially new state.
   * @throws Error if a step critically fails and processing should stop for this event.
   */
  private async _processSingleEvent(
    event: RawEvent,
    currentState: FrameworkState | null,
    performanceTracker: PerformanceTracker,
    eventIndex: number
  ): Promise<{ stateModified: boolean; newState?: FrameworkState | null }> {
    let localStateModified = false;
    let currentEventState = currentState; // Use a local copy for potential updates within this event

    // 3a. Transform the event
    const transformStartTime = performanceTracker.startTimer();
    const transformResult = await this.framework.transformEvent(
      event,
      currentEventState
    );
    const transformTime = performance.now() - transformStartTime;

    if (transformResult.isErr()) {
      this.logger.error(
        `Event transformation failed for ${event.file.path}: ${transformResult.error.message}`
      );
      return { stateModified: false }; // Skip rest of processing for this event
    }
    const transformedEvents: TransformedEvent[] = transformResult.value;

    // Process each potentially generated transformed event
    for (const transformedEvent of transformedEvents) {
      // 3b. Generate operations
      const operationsStartTime = performanceTracker.startTimer();
      const operationsResult = this.framework.generateOperations(
        transformedEvent,
        currentEventState
      );
      const operationTime = performance.now() - operationsStartTime;

      if (operationsResult.isErr()) {
        this.logger.error(
          `Operation generation failed for ${event.file.path}: ${operationsResult.error.message}`
        );
        continue; // Skip this transformedEvent, try the next one if any
      }
      const operations = operationsResult.value;

      // 3c. Apply content conversion
      const conversionStartTime = performanceTracker.startTimer();
      const convertedOperations = this.applyContentConversion(operations);
      performanceTracker.recordContentConversionTime(
        conversionStartTime,
        operations.length,
        event.file?.path || "unknown"
      );

      // 3d. Split operations
      const fileOperations = convertedOperations.filter(
        (op) => op.type.startsWith("file.") || op.type.startsWith("asset.")
      );
      const stateOperations = convertedOperations.filter((op) =>
        op.type.startsWith("state.")
      );

      // Track file operations for metrics
      fileOperations.forEach((op) => {
        const path =
          op.targetPath || op.assetPath || op.oldTargetPath || "unknown";
        performanceTracker.recordFileOperationMetric(path, 0);
      });

      // 3e. Add file operations to batch
      if (fileOperations.length > 0) {
        const addResult =
          this.fileExecutor.addToBatchOperations(fileOperations);
        if (addResult.isErr()) {
          this.logger.error(
            `Failed to add file operations to batch for ${event.file.path}: ${addResult.error.message}`
          );
          // Potentially critical, decide whether to continue or throw
          continue; // Continue with state ops for this transformedEvent for now
        }
      }

      // 3f. Apply state operations in memory
      if (stateOperations.length > 0) {
        this.logger.debug(
          `Applying ${stateOperations.length} state operations (in-memory) for ${event.file.path}`
        );
        localStateModified = true;

        const stateUpdateStartTime = performanceTracker.startTimer();
        const stateUpdateResult =
          await this.stateAdapter.applyStateOperationsWithoutPersisting(
            stateOperations
          );
        const stateUpdateTime = performance.now() - stateUpdateStartTime;

        if (stateUpdateResult.isErr()) {
          this.logger.error(
            `In-memory state update failed for ${event.file.path}: ${stateUpdateResult.error.message}`
          );
          // Potentially critical, decide whether to continue or throw
          continue; // Continue processing other transformedEvents if any
        }

        // State was modified, update our local copy for the next transformedEvent/event
        // This assumes applyStateOperationsWithoutPersisting modified the state accessible via getFrameworkState
        const updatedStateResult = await this.stateAdapter.getFrameworkState();
        if (updatedStateResult.isOk()) {
          currentEventState = updatedStateResult.value;
          this.logger.debug(
            `Updated internal state reference after state ops for ${event.file.path}`
          );
        } else {
          this.logger.error(
            `Failed to re-fetch state after in-memory update for ${event.file.path}: ${updatedStateResult.error.message}`
          );
          // This is problematic, the state is inconsistent. Throw?
        }

        // Record metrics for this sub-part (state update)
        performanceTracker.recordEventMetrics(
          eventIndex,
          event,
          0,
          0,
          stateUpdateTime
        ); // Only record state time here
      }
    }
    // Record overall transform and op gen time for the raw event
    performanceTracker.recordEventMetrics(
      eventIndex,
      event,
      transformTime,
      0,
      0
    );

    this.logger.debug(
      `Finished processing event: ${event.type} for ${event.file.path}`
    );
    // Return if state was modified and the latest state *after processing this event*
    return { stateModified: localStateModified, newState: currentEventState };
  }

  /**
   * Executes all batched file operations and records performance.
   */
  private async _executeFileOperations(
    performanceTracker: PerformanceTracker
  ): Promise<void> {
    const fileExecutionStartTime = performanceTracker.startTimer();
    const operationCount = this.fileExecutor.getPendingOperationCount();
    if (operationCount === 0) {
      this.logger.debug("No file operations to execute.");
      return;
    }
    this.logger.debug(`Executing ${operationCount} batched file operations...`);

    const fileExecutionResult =
      await this.fileExecutor.executeBatchOperations();

    // Record timings even if execution failed partially
    const slowestFileOps = this.fileExecutor.getLastOperationTimings();
    if (slowestFileOps && slowestFileOps.length > 0) {
      slowestFileOps.forEach(
        (op: { path: string; time: number; type: string }) => {
          performanceTracker.recordFileOperationMetric(op.path, op.time);
        }
      );
    }

    performanceTracker.recordFileExecutionTime(
      fileExecutionStartTime,
      operationCount
    );

    if (fileExecutionResult.isErr()) {
      // Log error but don't necessarily stop batch processing (it might have partially succeeded)
      this.logger.error(
        `Failed to execute batched file operations: ${fileExecutionResult.error.message}`
      );
    }
    this.logger.debug(`Finished executing file operations.`);
  }

  /**
   * Persists state changes and records performance.
   */
  private async _persistStateChanges(
    performanceTracker: PerformanceTracker
  ): Promise<void> {
    this.logger.debug("Persisting state changes...");
    const persistStartTime = performanceTracker.startTimer();
    const persistResult = await this.stateAdapter.persistState();
    performanceTracker.recordStatePersistenceTime(persistStartTime);

    if (persistResult.isErr()) {
      this.logger.error(
        `Failed to persist state: ${persistResult.error.message}`
      );
    } else {
      this.logger.debug(`Successfully persisted state changes for batch`);
    }
  }

  /**
   * Apply content conversion to operations that contain content.
   * Uses the framework's content converter to transform content.
   * @param operations - Array of operations
   * @returns Array of operations with converted content
   */
  private applyContentConversion(operations: Operation[]): Operation[] {
    // Check if content converter exists
    const contentConverter = this.framework.getContentConverter();

    // If no content converter is available, return operations as-is
    if (!contentConverter || typeof contentConverter.convert !== "function") {
      return operations;
    }

    // First, create a lookup for source paths from state.targetMap.add operations
    const sourcePathMap = new Map<string, string>();
    operations.forEach((op) => {
      if (op.type === "state.targetMap.add" && op.sourcePath && op.targetPath) {
        sourcePathMap.set(op.targetPath, op.sourcePath);
      }
    });

    // NOTE: We're extracting the source path from state operations here since the file.write operations
    // don't include it. A cleaner approach would be to add the sourcePath to file.write operations
    // directly in the operation generator, but this approach keeps the error display working without
    // requiring changes to the operation generator.

    // Apply content conversion to operations that contain content
    return operations.map((op) => {
      if (op.type === "file.write" && op.content) {
        const conversionOptions = {
          sourcePath: op.sourcePath,
          targetPath: op.targetPath,
          lineOffset: op.frontmatterLineOffset,
          sourceContentPrefix: op.frontmatterPrefix,
        };

        // Try to find the actual source path from state operations if not provided in file.write operation
        const actualSourcePath =
          op.sourcePath ||
          (op.targetPath ? sourcePathMap.get(op.targetPath) : undefined);
        const originalMetadata = op.metadata; // Preserve original metadata

        try {
          const conversionResult = contentConverter.convert(
            op.content,
            conversionOptions
          );

          // Handle the Result type properly
          if (conversionResult.isOk && conversionResult.isOk()) {
            return {
              ...op,
              content: conversionResult.value,
            };
          } else if (conversionResult.isErr && conversionResult.isErr()) {
            this.logger.error(
              `Content conversion failed: ${conversionResult.error.message} for file ${op.targetPath}`
            );
            const errorContent = this._formatConversionError(
              conversionResult.error,
              op,
              actualSourcePath
            );
            return {
              ...op,
              content: errorContent,
              metadata: this._buildErrorMetadata(originalMetadata),
            };
          } else {
            // Handle case where conversionResult is not a Result object
            this.logger.error(
              `Content conversion returned unexpected type for file ${op.targetPath}`
            );
            return op; // Return original operation
          }
        } catch (error: any) {
          this.logger.error(
            `Content conversion threw error: ${
              error?.message || "Unknown error"
            } for file ${op.targetPath}`
          );
          const errorContent = this._formatThrownConversionError(
            error,
            op,
            actualSourcePath
          );
          return {
            ...op,
            content: errorContent,
            metadata: this._buildErrorMetadata(originalMetadata),
          };
        }
      }
      return op;
    });
  }

  /**
   * Extracts the colocationFolderId from metadata, returning an object with only that key if present.
   * @param metadata - The original operation metadata.
   * @returns Metadata object with colocationFolderId or an empty object.
   */
  private _extractColocationFolderId(metadata: any): any {
    const colocationFolderId = metadata?.colocationFolderId;
    return colocationFolderId ? { colocationFolderId } : {};
  }

  /**
   * Build metadata for emitted conversion error files.
   * Ensures a stable title and preserves colocation folder id when present.
   */
  private _buildErrorMetadata(metadata: any): any {
    return {
      title: "❌ Conversion Error",
      ...this._extractColocationFolderId(metadata),
    };
  }

  /**
   * Returns user-facing hints for known conversion error types.
   */
  private _deriveConversionHints(message?: string): {
    hint: string;
    detailedFixHint: string;
  } {
    const defaultHint = "Check your markdown syntax for potential issues.";
    if (!message) {
      return { hint: defaultHint, detailedFixHint: "" };
    }

    if (message.includes("Unclosed block")) {
      return {
        hint: 'Make sure all blocks are properly closed with a matching "::" tag.',
        detailedFixHint: [
          'Add a matching "::" closing tag to your block.',
          "",
          "Example of proper block structure:",
          "```markdown",
          "::blockname",
          "Content goes here...",
          "::",
          "```",
        ].join("\n"),
      };
    }

    if (message.includes("Unexpected block end")) {
      return {
        hint: 'Found a closing "::" without a matching opening block. Check your block structure.',
        detailedFixHint: [
          'Remove the extra "::" or add a missing opening block.',
          'You have a closing "::" tag without a matching opening tag. Either:',
          "1. Remove this closing tag if it is not needed",
          '2. Add a proper opening tag before it (e.g., "::blockname")',
          "3. Check for proper nesting of your blocks",
        ].join("\n"),
      };
    }

    if (message.includes("missing name")) {
      return {
        hint: 'Block elements require a name. For example: "::name"',
        detailedFixHint: [
          'Add a name to your block. Example: "::name"',
          "",
          "All blocks must have a name. Change:",
          "```markdown",
          "::",
          "Content",
          "::",
          "```",
          "",
          "To:",
          "```markdown",
          "::blockname",
          "Content",
          "::",
          "```",
        ].join("\n"),
      };
    }

    return { hint: defaultHint, detailedFixHint: "" };
  }

  /**
   * Formats a ConversionError from a failed Result into a markdown string.
   * @param errorDetails - The ConversionError object (from conversionResult.error).
   * @param operation - The operation that failed.
   * @param actualSourcePath - The determined source path of the file.
   * @returns A markdown string representing the error.
   */
  private _formatConversionError(
    errorDetails: any,
    operation: Operation,
    actualSourcePath?: string
  ): string {
    const errorLines: string[] = [
      "# ❌ Conversion Error",
      "",
      "> **Alert:** There was an error processing this markdown file. Please check the details below.",
      "",
    ];

    const { hint, detailedFixHint } = this._deriveConversionHints(
      errorDetails?.message
    );

    if (typeof errorDetails.toConsole === "function") {
      const consoleOutput = errorDetails.toConsole();
      errorLines.push("```error", consoleOutput, "```", "");
      if (!consoleOutput.includes("Source File") && actualSourcePath) {
        errorLines.push(`**Source File:** \`${actualSourcePath}\``, "");
      }
      if (!consoleOutput.includes("Target File") && operation.targetPath) {
        errorLines.push(`**Target File:** \`${operation.targetPath}\``, "");
      }
    } else {
      errorLines.push("## Error Details", "");
      errorLines.push(`**Message:** ${errorDetails.message}`, "");
      if (actualSourcePath) {
        errorLines.push(`**Source File:** \`${actualSourcePath}\``, "");
      }
      if (operation.targetPath) {
        errorLines.push(`**Target File:** \`${operation.targetPath}\``, "");
      }
      if (errorDetails.sourcePath) {
        errorLines.push(`**Error File:** \`${errorDetails.sourcePath}\``, "");
      }
      if (errorDetails.position) {
        errorLines.push(
          `**Location:** Line ${errorDetails.position.start.line}, Column ${errorDetails.position.start.column}`,
          ""
        );
      }
      if (errorDetails.sourceCode && errorDetails.position) {
        const lines = errorDetails.sourceCode.split("\n");
        const startLine = Math.max(1, errorDetails.position.start.line - 2);
        const endLine = Math.min(
          lines.length,
          errorDetails.position.start.line + 2
        );
        errorLines.push("```markdown");
        for (let i = startLine - 1; i < endLine; i++) {
          const lineNumber = i + 1;
          const prefix =
            lineNumber === errorDetails.position.start.line ? "➤ " : "  ";
          errorLines.push(`${prefix}${lineNumber} | ${lines[i]}`);
          if (
            lineNumber === errorDetails.position.start.line &&
            errorDetails.position.start.column
          ) {
            const caretSpacing = " ".repeat(
              prefix.length +
                String(lineNumber).length +
                3 +
                errorDetails.position.start.column -
                1
            );
            errorLines.push(`${caretSpacing}^`);
          }
        }
        errorLines.push("```", "");
      }
    }

    errorLines.push(
      "## 💡 How to Fix",
      "",
      detailedFixHint || hint,
      "",
      "---",
      ""
    );
    errorLines.push(
      "## 📄 Original Content",
      "",
      "```markdown",
      operation.content,
      "```"
    );

    return errorLines.join("\n");
  }

  /**
   * Formats an error thrown during content conversion into a markdown string.
   * @param thrownError - The error object (typically 'any' from a catch block).
   * @param operation - The operation that failed.
   * @param actualSourcePath - The determined source path of the file.
   * @returns A markdown string representing the error.
   */
  private _formatThrownConversionError(
    thrownError: any,
    operation: Operation,
    actualSourcePath?: string
  ): string {
    const errorMessage = thrownError?.message || "Unknown error";
    const errorLines: string[] = [
      "# ❌ Conversion Error",
      "",
      "> **Alert:** There was an unexpected error processing this markdown file.",
      "",
      "## Error Details",
      "",
      `**Message:** ${errorMessage}`,
      "",
    ];
    if (actualSourcePath) {
      errorLines.push(`**Source File:** \`${actualSourcePath}\``, "");
    }
    if (operation.targetPath) {
      errorLines.push(`**Target File:** \`${operation.targetPath}\``, "");
    } else {
      errorLines.push("File: unknown", "");
    }
    errorLines.push(
      "## 💡 How to Fix",
      "",
      "This appears to be an unexpected error in the conversion process. Try the following:",
      "",
      "1. **Check your syntax:** Make sure all blocks are properly opened and closed",
      "2. **Simplify your content:** Try removing complex or nested blocks to isolate the issue",
      "3. **Validate extensions:** Ensure any custom syntax or extensions are used correctly",
      "4. **Special characters:** Look for unusual characters or encodings that might cause issues",
      "---",
      "",
      "## 📄 Original Content",
      "",
      "```markdown",
      operation.content,
      "```"
    );
    return errorLines.join("\n");
  }
}
