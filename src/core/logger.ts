// core/logger.ts
import * as fs from 'fs';
import * as path from 'path';

/**
 * Log levels supported by the logger.
 */
export type LogLevel = 'error' | 'warn' | 'info' | 'debug';

/**
 * Provides logging functionality with different severity levels
 * and optional file output.
 */
export class Logger {
  public settings: any;
  private logBuffer: string[] = [];

  constructor(settings: any) {
    this.settings = settings || { logLevel: 'info' };
  }

  /**
   * Log a debug message.
   * @param message - The message to log
   */
  public debug(message: string): void {
    if (this.settings.logLevel === 'debug') {
      this.log('DEBUG', message);
    }
  }

  /**
   * Log an informational message.
   * @param message - The message to log
   */
  public info(message: string): void {
    if (['debug', 'info'].includes(this.settings.logLevel)) {
      this.log('INFO', message);
    }
  }

  /**
   * Log a warning message.
   * @param message - The message to log
   */
  public warn(message: string): void {
    if (['debug', 'info', 'warn'].includes(this.settings.logLevel)) {
      this.log('WARN', message);
    }
  }

  /**
   * Log an error message.
   * @param message - The message to log
   */
  public error(message: string): void {
    // Errors are always logged
    this.log('ERROR', message);
  }

  /**
   * Internal logging implementation.
   * @param level - The log level
   * @param message - The message to log
   */
  private log(level: string, message: string): void {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] [${level}] ${message}`;

    // In a Node.js environment, we can't completely remove console.log
    // as it's the primary way to output information during development.
    // We'll keep this for now but could be replaced with a custom output method
    // when running in a production environment.
    if (this.settings.consoleOutput !== false) {
      // Keep console output for debugging purposes
      // This is intentional and different from the other console.log statements
      // we removed that should be using the logger
      console.log(logMessage);
    }

    // Add to buffer
    this.logBuffer.push(logMessage);

    // If enabled, write to file
    if (this.settings.writeLogsToFile) {
      this.writeToFile(logMessage);
    }
  }

  /**
   * Write a message to the log file.
   * @param message - The message to write
   */
  private async writeToFile(message: string): Promise<void> {
    try {
      const logDir = path.dirname(
        this.settings.logFilePath || './logs/sync.log'
      );
      await fs.promises.mkdir(logDir, { recursive: true });

      // Append to log file
      await fs.promises.appendFile(
        this.settings.logFilePath || './logs/sync.log',
        message + '\n'
      );
    } catch (error) {
      // This is a special case - we're in the logger itself, so we can't use this.logger
      // Just use console.error as a fallback for logging errors
      console.error('Failed to write to log file:', error);
    }
  }

  /**
   * Clear the log buffer.
   */
  public clearBuffer(): void {
    this.logBuffer = [];
  }

  /**
   * Get the current log buffer.
   * @returns A copy of the log buffer
   */
  public getBuffer(): string[] {
    return [...this.logBuffer];
  }
}
