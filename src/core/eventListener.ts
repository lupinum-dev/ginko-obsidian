// core/eventListener.ts
import {
  type App,
  type EventRef,
  type TAbstractFile,
  TFile,
  type Vault
} from 'obsidian';
import type { Logger } from './logger';
import type { RawEvent, RawEventType } from './types';

/**
 * Listens for file events in the Obsidian vault and forwards them for processing.
 */
export class EventListener {
  private app: App;
  private vault: Vault;
  private eventCallback: (event: RawEvent) => void;
  private logger: Logger;
  private eventRefs: EventRef[] = [];
  private registered = false;
  private recentEvents: Map<string, number> = new Map();
  private dedupeTimeWindow = 50; // ms

  /**
   * Creates a new event listener.
   * @param app - The Obsidian app
   * @param eventCallback - Callback to handle captured events
   * @param logger - Logger instance
   */
  constructor(
    app: App,
    eventCallback: (event: RawEvent) => void,
    logger: Logger
  ) {
    this.app = app;
    this.vault = app.vault;
    this.eventCallback = eventCallback;
    this.logger = logger;
  }

  /**
   * Start listening for vault events.
   */
  public register(): void {
    if (this.registered) {
      this.logger.debug('EventListener already registered.');
      return;
    }

    this.logger.debug('Registering vault event listeners');

    const createFileEventHandler = (file: TAbstractFile) => {
      if (file instanceof TFile) {
        this.handleEvent('create', file.path);
      }
    };

    const modifyFileEventHandler = (file: TAbstractFile) => {
      if (file instanceof TFile) {
        this.handleEvent('modify', file.path);
      }
    };

    const deleteFileEventHandler = (file: TAbstractFile) => {
      if (file instanceof TFile) {
        this.handleEvent('delete', file.path);
      }
    };

    const renameFileEventHandler = (file: TAbstractFile, oldPath: string) => {
      if (file instanceof TFile) {
        this.handleEvent('rename', file.path, oldPath);
      }
    };

    this.eventRefs = [
      this.vault.on('create', createFileEventHandler),
      this.vault.on('modify', modifyFileEventHandler),
      this.vault.on('delete', deleteFileEventHandler),
      this.vault.on('rename', renameFileEventHandler)
    ];
    this.registered = true;
    this.logger.debug('Vault event listeners registered');
  }

  /**
   * Stop listening for vault events.
   */
  public unregister(): void {
    if (!this.registered) {
      // this.logger.debug('EventListener not registered, nothing to unregister.');
      return; // Silently return if not registered or already unregistered
    }
    this.logger.debug('Unregistering vault event listeners');
    this.eventRefs.forEach((ref) => this.vault.offref(ref));
    this.eventRefs = [];
    this.registered = false;
    this.logger.debug('Vault event listeners unregistered');
  }

  public isRegistered(): boolean {
    return this.registered;
  }

  /**
   * Check if certain files should be ignored.
   * @param file - The file to check
   * @returns True if the file should be ignored
   */
  private shouldIgnore(file: TFile): boolean {
    // Ignore hidden files and non-markdown files (except for explicitly allowed extensions)
    const allowedExtensions = ['md', 'png', 'jpg', 'jpeg', 'gif', 'svg'];
    const isHidden = file.path.startsWith('.');
    const isAllowedExtension = allowedExtensions.includes(
      file.extension.toLowerCase()
    );

    return isHidden || !isAllowedExtension;
  }

  /**
   * Create an event object from the file information.
   * @param type - The event type
   * @param path - The file path
   * @param oldPath - The previous path (for rename events)
   * @returns The event object or null if it's a duplicate
   */
  private createEvent(
    type: RawEventType,
    path: string,
    oldPath?: string
  ): RawEvent | null {
    // Create a unique key for this event
    const eventKey = `${type}-${path}`;
    const now = Date.now();

    // Check if we've seen this exact event recently
    const lastSeenTime = this.recentEvents.get(eventKey);
    if (lastSeenTime && now - lastSeenTime < this.dedupeTimeWindow) {
      // Skip this duplicate event
      this.logger.debug(
        `Skipping duplicate event: ${type} for ${path} (${now - lastSeenTime}ms after previous)`
      );
      return null;
    }

    // Store this event's timestamp
    this.recentEvents.set(eventKey, now);

    // Cleanup old events periodically
    if (this.recentEvents.size > 100) {
      const cutoff = now - this.dedupeTimeWindow;
      for (const [key, timestamp] of this.recentEvents.entries()) {
        if (timestamp < cutoff) {
          this.recentEvents.delete(key);
        }
      }
    }

    return {
      type,
      file: {
        path,
        oldPath
      },
      timestamp: now
    };
  }

  // Modify existing event handlers to handle null return values
  private handleEvent(
    type: RawEventType,
    path: string,
    oldPath?: string
  ): void {
    // Special handling for delete events since the file no longer exists
    if (type === 'delete') {
      // For delete events, don't try to check the file (it's already deleted)
      this.logger.debug(`Processing delete event for ${path}`);
      const event = this.createEvent(type, path, oldPath);
      if (event) {
        this.logger.debug(`File ${type}: ${path}`);
        this.eventCallback(event);
      }
      return;
    }

    // For other event types, check if we should ignore the file
    const file = this.app.vault.getAbstractFileByPath(path) as TFile;
    if (!file) {
      this.logger.debug(`File not found for ${type} event: ${path}, skipping`);
      return;
    }

    if (this.shouldIgnore(file)) {
      this.logger.debug(
        `Ignoring ${type} event for ${path} based on file type or path`
      );
      return;
    }

    const event = this.createEvent(type, path, oldPath);
    if (event) {
      this.logger.debug(`File ${type}: ${path}`);
      this.eventCallback(event);
    }
  }
}
