import type FrameworkSyncPlugin from '../main';
// core/eventBatcher.ts
import type { Logger } from './logger';
import type { BatchProcessor, RawEvent } from './types';

/**
 * Batches events over a short time window before processing.
 */
export class EventBatcher {
  private events: RawEvent[] = [];
  private timeout: NodeJS.Timeout | null = null;
  private batchProcessor: BatchProcessor;
  private batchTimeoutMs: number;
  private logger: Logger;
  private plugin: FrameworkSyncPlugin;

  /**
   * Creates a new event batcher.
   * @param batchProcessor - The processor for completed batches
   * @param batchTimeoutMs - Timeout in ms before processing a batch
   * @param logger - Logger instance
   * @param plugin - The FrameworkSyncPlugin instance
   */
  constructor(
    batchProcessor: BatchProcessor,
    batchTimeoutMs: number,
    logger: Logger,
    plugin: FrameworkSyncPlugin
  ) {
    this.batchProcessor = batchProcessor;
    this.batchTimeoutMs = batchTimeoutMs;
    this.logger = logger;
    this.plugin = plugin;
  }

  /**
   * Add an event to the current batch.
   * @param event - The event to add
   */
  public addEvent(event: RawEvent): void {
    // Add the event to the batch
    this.events.push(event);

    this.logger.debug(
      `Added event to batch: ${event.type} for ${event.file.path}`
    );

    // Reset the timeout
    if (this.timeout) {
      clearTimeout(this.timeout);
    }

    // Set a new timeout - IMPORTANT: Use specified timeout (50ms by default)
    this.timeout = setTimeout(() => {
      this.processBatch();
    }, this.batchTimeoutMs);
    this.plugin.setStatusBarMessage('⚙️ FS: Change detected...', true, 300);
  }

  /**
   * Process the current batch of events.
   */
  private processBatch(): void {
    if (this.events.length === 0) {
      return;
    }

    this.plugin.setStatusBarMessage('⚙️ FS: Processing batch...', true, 500);

    this.logger.debug(`Processing batch of ${this.events.length} events`);

    // IMPORTANT: Do NOT optimize multiple events on the same file
    // Process events as-is without combining modifications
    const batch = [...this.events];
    this.events = [];

    try {
      // Call the process batch callback
      this.batchProcessor.processBatch(batch);
    } finally {
      // Ensure the status bar is reset to the normal state after processing
      this.plugin.updatePluginStateAndUI();
    }
  }
}
