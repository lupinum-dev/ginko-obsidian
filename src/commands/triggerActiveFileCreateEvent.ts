import { type App, Notice, TFile } from 'obsidian';
import type { EventBatcher } from '../core/eventBatcher';
import type { Logger } from '../core/logger';
import type { RawEvent } from '../core/types';

/**
 * Manually triggers a 'create' event for the currently active file.
 * @param app - The Obsidian App instance.
 * @param logger - The Logger instance.
 * @param eventBatcher - The EventBatcher instance.
 */
export function triggerActiveFileCreateEvent(
  app: App,
  logger: Logger,
  eventBatcher: EventBatcher
): void {
  const activeFile = app.workspace.getActiveFile();

  if (activeFile instanceof TFile) {
    logger.debug(`Manually triggering create event for: ${activeFile.path}`);

    // Construct RawEvent object
    const event: RawEvent = {
      type: 'create',
      // Use the TFile object directly, consistent with previous implementation
      file: activeFile,
      timestamp: Date.now()
    };

    eventBatcher.addEvent(event);
    new Notice(`Create event triggered for: ${activeFile.name}`);
  } else {
    new Notice('No active file found to trigger event.');
    logger.warn(
      'Attempted to trigger create event, but no active file was found.'
    );
  }
}
