import { ok } from 'neverthrow';
// main.ts
import {
  type App,
  DataAdapter,
  FileSystemAdapter,
  type Menu,
  Modal,
  Notice,
  Plugin,
  type TAbstractFile,
  TFile,
  TFolder
} from 'obsidian';
import { triggerActiveFileCreateEvent } from './commands/triggerActiveFileCreateEvent';
import { EventBatcher } from './core/eventBatcher';
import { EventListener } from './core/eventListener';
import { EventOrchestrator } from './core/eventOrchestrator';
import { FileExecutor } from './core/fileExecutor';
import { type LogLevel, Logger } from './core/logger';
import { ResetManager } from './core/resetManager';
import { StateLoader } from './core/stateLoader';
import { RawEvent } from './core/types';
import { GinkoFramework } from './frameworks/ginko/index';
import { createVaultAdapter } from './frameworks/ginko/vaultAdapter';
import {
  DEFAULT_SETTINGS,
  type FrameworkSyncSettings,
  SettingsTab
} from './settings';
import { DEFAULT_SETTINGS_DEBOUNCE_MS, debounce } from './utils/debounce';

import * as fs from 'fs';
import * as path from 'path';
import {
  ColocationFolderOptions,
  ColocationModal,
  ImageCompressionModal,
  ImageCompressionView,
  IMAGE_COMPRESSION_VIEW_TYPE,
  ImageCompressor,
  copyFrontmatter,
  copyIdToClipboard,
  createColocationFolder,
  hasCopiedFrontmatter,
  pasteFrontmatter
} from './tools';
import { ImageOptimizationStatusBar } from './tools/ImageOptimizationStatusBar';

// Constants for localStorage keys
const TARGET_PATH_KEY = 'framework-sync-target-path'; // For custom mode path
const IS_CONFIRMED_KEY = 'framework-sync-is-confirmed'; // For custom mode confirmation
const IS_LIVE_SYNC_ENABLED_KEY = 'framework-sync-is-live-sync-enabled'; // For user's live sync choice

// Static registry to prevent multiple instances during hot reloads
const PLUGIN_INSTANCE_KEY = 'framework-sync-plugin-instance';

/**
 * Confirm target path modal (Only for custom mode).
 */
class ConfirmTargetPathModal extends Modal {
  private plugin: FrameworkSyncPlugin;

  constructor(app: App, plugin: FrameworkSyncPlugin) {
    super(app);
    this.plugin = plugin;
  }

  onOpen() {
    const { contentEl } = this;

    contentEl.createEl('h2', { text: 'Confirm Target Path' });

    contentEl.createEl('p', {
      text: `Are you sure you want to use this path? The plugin will be able to create, modify, and delete files in this location.`
    });

    contentEl.createEl('p', {
      text: `Target path: ${this.plugin.localTargetPath || 'Not set'}`,
      attr: { style: 'font-weight: bold;' }
    });

    const buttonContainer = contentEl.createDiv({
      cls: 'modal-button-container'
    });

    buttonContainer
      .createEl('button', { text: 'Cancel' })
      .addEventListener('click', () => this.close());

    buttonContainer
      .createEl('button', {
        text: 'Confirm',
        cls: 'mod-cta'
      })
      .addEventListener('click', async () => {
        await this.plugin.confirmCurrentTargetPath();
        new Notice('Target path confirmed. Checking for package.json...');
        this.close();
      });
  }

  onClose() {
    const { contentEl } = this;
    contentEl.empty();
  }
}

/**
 * Confirm reset modal.
 */
class ConfirmResetModal extends Modal {
  private plugin: FrameworkSyncPlugin;

  constructor(app: App, plugin: FrameworkSyncPlugin) {
    super(app);
    this.plugin = plugin;
  }

  onOpen() {
    const { contentEl } = this;

    contentEl.createEl('h2', { text: 'Confirm Reset and Resync' });

    contentEl.createEl('p', {
      text: `Are you sure you want to reset and resync? This will delete all files in the target framework directories and resync them from scratch.`,
      attr: { style: 'color: red;' }
    });

    contentEl.createEl('p', {
      text: `Target path: ${this.plugin.localTargetPath || 'Not set'}`,
      attr: { style: 'font-weight: bold;' }
    });

    const buttonContainer = contentEl.createDiv({
      cls: 'modal-button-container'
    });

    buttonContainer
      .createEl('button', { text: 'Cancel' })
      .addEventListener('click', () => this.close());

    buttonContainer
      .createEl('button', {
        text: 'Reset and Resync',
        cls: 'mod-warning'
      })
      .addEventListener('click', async () => {
        this.close();
        await this.plugin.resetAndResync();
      });
  }

  onClose() {
    const { contentEl } = this;
    contentEl.empty();
  }
}

/**
 * Main plugin class for the Framework Sync plugin.
 */
export default class FrameworkSyncPlugin extends Plugin {
  public settings!: FrameworkSyncSettings;
  private eventListener!: EventListener;
  private eventBatcher!: EventBatcher;
  private eventOrchestrator!: EventOrchestrator;
  private stateLoader!: StateLoader;
  private fileExecutor!: FileExecutor;
  private logger!: Logger;
  private resetManager!: ResetManager;
  private statusBarItem!: HTMLElement;
  private activeFramework: any;
  public settingsTab!: SettingsTab;
  private temporaryStatusTimeoutId: NodeJS.Timeout | null = null; // Added for temporary status messages
  private fileMenuRegistered = false;
  private ribbonIcons: HTMLElement[] = [];
  private imageCompressor!: ImageCompressor;
  private imageStatusBar!: ImageOptimizationStatusBar;

  // User-specific settings (from localStorage)
  public localTargetPath: string | null = null;
  public isTargetPathConfirmed = false;
  public isLiveSyncEnabledUserChoice = false;

  // Runtime states
  public isPackageJsonPresent = false;
  private isSaving = false;

  async onload() {
    try {
      // Check for existing plugin instance (handles hot reloads)
      const existingInstance = (window as any)[PLUGIN_INSTANCE_KEY] as
        | FrameworkSyncPlugin
        | undefined;
      if (existingInstance) {
        console.log(
          'Framework Sync Plugin: Cleaning up previous instance from hot reload'
        );
        try {
          if (existingInstance.eventListener) {
            existingInstance.eventListener.unregister();
          }
          // Clean up any other resources if needed
        } catch (err) {
          console.error('Error cleaning up previous plugin instance:', err);
        }
      }

      // Register this instance as the current one
      (window as any)[PLUGIN_INSTANCE_KEY] = this;

      // Register the image compression view
      this.registerView(
        IMAGE_COMPRESSION_VIEW_TYPE,
        (leaf) => new ImageCompressionView(leaf, this.app, this.settings.imageCompression)
      );

      // Load and initialize settings
      await this.loadSettings();

      // Initialize core components
      this.logger = new Logger(this.settings);
      this.logger.debug(
        `Plugin loading with targetPathMode: ${this.settings.targetPathMode}`
      );

      // Load user-specific settings from localStorage
      this.loadUserSettings();

      // Initialize all components
      this.initializeComponents();

      // Add settings tab
      this.settingsTab = new SettingsTab(this.app, this);
      this.addSettingTab(this.settingsTab);

      // Register all plugin functionality
      this.registerCommands();
      this.registerFileMenu();

      // Initialize status bar
      this.statusBarItem = this.addStatusBarItem();

      // Initialize image optimization status bar
      this.imageStatusBar = new ImageOptimizationStatusBar(
        this.app,
        this.settings.imageCompression,
        this.statusBarItem.parentElement as HTMLElement
      );
      this.addChild(this.imageStatusBar);

      // Update UI state based on current settings
      await this.updatePluginStateAndUI();

      this.logger.debug('Plugin loaded successfully');
    } catch (error) {
      console.error(
        `Error loading plugin: ${error instanceof Error ? error.message : String(error)}`
      );

      // Even if there's an error, try to initialize minimal functionality
      if (!this.logger) {
        this.logger = new Logger(this.settings || DEFAULT_SETTINGS);
      }

      if (!this.statusBarItem) {
        this.statusBarItem = this.addStatusBarItem();
      }

      this.setStatusBarMessage('⚠️ FS: Error during startup', false);
    }
  }

  onunload() {
    this.logger.debug('Plugin unloading');

    // Deregister all resources to ensure clean plugin reloading
    this.deregisterAllResources();

    // Clean up instance reference to prevent stale references
    if ((window as any)[PLUGIN_INSTANCE_KEY] === this) {
      (window as any)[PLUGIN_INSTANCE_KEY] = undefined;
    }

    this.logger.debug('Plugin unloaded');
  }

  /**
   * Initialize plugin components.
   */
  private initializeComponents(): void {
    this.logger.debug('Initializing components...');
    const currentTargetPath = this.getCurrentTargetPathToUse();
    this.logger.debug(
      `Current target path for component initialization: ${currentTargetPath}`
    );

    // Clean up any existing event listener first
    if (this.eventListener) {
      this.eventListener.unregister();
    }

    // Ensure i18n settings are synchronized before initializing components
    this.synchronizeFrameworkI18n();

    // Initialize state loader
    this.stateLoader = new StateLoader(this);

    // Initialize file executor with vault adapter and actual target path
    const vaultAdapter = createVaultAdapter(this.app);
    this.fileExecutor = new FileExecutor(
      this.settings,
      this.logger,
      vaultAdapter,
      currentTargetPath
    );

    // Initialize active framework
    this.activeFramework = this.createFramework(
      this.settings.framework,
      currentTargetPath
    );

    // Initialize orchestrator
    this.eventOrchestrator = new EventOrchestrator(
      this.activeFramework,
      this.stateLoader,
      this.fileExecutor,
      this.logger
    );

    // Initialize reset manager
    this.resetManager = new ResetManager(
      this.app,
      this.settings,
      this.logger,
      this.stateLoader,
      this.eventOrchestrator,
      () => this.getCurrentTargetPathToUse() // Pass a getter for the current target path
    );

    // Initialize batcher
    this.eventBatcher = new EventBatcher(
      this.eventOrchestrator,
      this.settings.batchTimeoutMs,
      this.logger,
      this
    );

    // Initialize listener
    this.eventListener = new EventListener(
      this.app,
      (event) => {
        this.eventBatcher.addEvent(event);
      },
      this.logger
    );

    // Initialize image compressor
    this.imageCompressor = new ImageCompressor(
      this.app,
      this.settings.imageCompression
    );

    // Initialize image optimization status bar (will be created after status bar is ready)
    // This will be initialized in updatePluginStateAndUI when status bar is available
  }

  /**
   * Create a framework instance based on the selected framework.
   * @param framework - The framework name
   * @param currentTargetPath - The actual target path to be used by the framework
   * @returns The framework instance
   */
  private createFramework(
    framework: string,
    currentTargetPath: string | null
  ): any {
    this.logger.debug(
      `Creating framework ${framework} with target path: ${currentTargetPath}`
    );

    // Ensure i18n settings are properly synchronized before framework creation
    this.synchronizeFrameworkI18n();

    // Currently only supports Ginko
    if (framework === 'ginko') {
      const ginkoFrameworkSettings = {
        ...(this.settings.frameworks.ginko || {}),
        targetRootPath: currentTargetPath || '' // Set the actual target root path
      };

      this.logger.debug(
        `Framework settings for ${framework}: ${JSON.stringify(ginkoFrameworkSettings)}`
      );

      return new GinkoFramework(
        ginkoFrameworkSettings,
        this.app.vault,
        this.logger,
        this // Pass the plugin instance for access to core settings
      );
    }

    this.logger.error(`Unknown framework: ${framework}, falling back to Ginko`);
    const ginkoFallbackSettings = {
      ...(this.settings.frameworks.ginko || {}),
      targetRootPath: currentTargetPath || ''
    };
    return new GinkoFramework(
      ginkoFallbackSettings,
      this.app.vault,
      this.logger,
      this // Pass the plugin instance for access to core settings
    );
  }

  /**
   * Toggle sync on or off.
   * @param enable - Whether to enable sync
   */
  public async toggleSync(enable: boolean): Promise<void> {
    // This method's logic is now largely handled by setLiveSyncEnabled and toggleSyncInternal.
    // We call setLiveSyncEnabled to ensure user choice is persisted and the correct internal logic is triggered.
    await this.setLiveSyncEnabled(enable);
  }

  /**
   * Update the status bar text.
   * @param text - The text to display
   */
  public updateStatusBar(text: string): void {
    this.statusBarItem.setText(text);
  }

  /**
   * Sets a message on the status bar, optionally making it temporary.
   * @param message - The message to display.
   * @param isTemporary - If true, the message will be cleared after durationMs.
   * @param durationMs - The duration in milliseconds to display a temporary message.
   */
  public setStatusBarMessage(
    message: string,
    isTemporary = false,
    durationMs = 2000
  ): void {
    if (this.temporaryStatusTimeoutId) {
      clearTimeout(this.temporaryStatusTimeoutId);
      this.temporaryStatusTimeoutId = null;
    }

    this.updateStatusBar(message); // Update the display immediately

    if (isTemporary) {
      this.temporaryStatusTimeoutId = setTimeout(() => {
        this.temporaryStatusTimeoutId = null;
        // After the temporary message duration, refresh to the standard UI state
        this.updatePluginStateAndUI();
      }, durationMs);
    }
  }

  /**
   * Update the log level.
   * @param level - The new log level
   */
  public updateLogLevel(level: LogLevel): void {
    this.settings.logLevel = level;
    this.logger.debug(`Log level changed to ${level}`);
  }

  /**
   * Perform a full reset and resync of the framework.
   * @returns Promise resolving to a boolean indicating success or failure
   */
  public async resetAndResync(): Promise<boolean> {
    this.logger.debug('Manually triggering reset and resync');

    if (!this._canOperate()) {
      this.notifyUser(
        'Cannot reset: Prerequisites not met (check path, package.json, and confirmation if custom path). Please check settings.'
      );
      return false;
    }

    new Notice('Starting reset and resync...');
    // Set a temporary message that will persist or be cleared by the finally block.
    this.setStatusBarMessage('⚙️ FS: Resetting framework...', true, 60000); // 60s, effectively indefinite until cleared

    const startTime = performance.now();
    let success = false;

    try {
      const currentTargetPath = this.getCurrentTargetPathToUse();
      const result = await this.resetManager.fullReset(currentTargetPath);

      if (result.isErr()) {
        new Notice(`Reset failed: ${result.error.message}`);
        this.logger.error(`Reset failed: ${result.error.message}`);
        success = false;
      } else {
        new Notice('✅ Reset and resync completed successfully');
        this.logger.debug('Reset and resync completed successfully');
        success = true;
      }
    } catch (error) {
      this.logger.error(`Unexpected error during reset: ${error}`);
      new Notice('An unexpected error occurred during reset.');
      success = false;
    } finally {
      const duration = performance.now() - startTime;
      this.logger.debug(`Reset operation took ${duration.toFixed(2)}ms`);

      // Clear the "Resetting..." message's timeout immediately
      if (this.temporaryStatusTimeoutId) {
        clearTimeout(this.temporaryStatusTimeoutId);
        this.temporaryStatusTimeoutId = null;
      }
      // And refresh the UI to the true current state promptly
      await this.updatePluginStateAndUI();
    }
    return success;
  }

  /**
   * Show the confirm reset modal.
   */
  public confirmReset(): void {
    if (!this._canOperate()) {
      this.notifyUser(
        'Cannot reset: Prerequisites not met (check path, package.json, and confirmation if custom path). Please check settings.'
      );
      return;
    }
    new ConfirmResetModal(this.app, this).open();
  }

  /**
   * Show the confirm target path modal (Only for custom mode).
   */
  public showConfirmTargetPathModal(): void {
    if (this.settings.targetPathMode !== 'custom') {
      this.notifyUser('Path confirmation is only for custom target path mode.');
      return;
    }
    if (!this.localTargetPath) {
      this.notifyUser('Please enter a target path first.');
      return;
    }
    new ConfirmTargetPathModal(this.app, this).open();
  }

  /**
   * Get the app's vault for file operations.
   */
  public getVault() {
    return this.app.vault;
  }

  /**
   * Saves settings and reloads plugin components.
   * This method handles serialization of settings to disk, synchronizes i18n settings,
   * and refreshes all components to ensure they're using the latest configuration.
   *
   * @param settings - The new settings to save
   * @returns Promise that resolves when the operation completes
   */
  public async saveDataAndReload(settings: FrameworkSyncSettings) {
    if (this.isSaving) {
      this.logger.debug('Settings save already in progress, skipping');
      return; // Prevent concurrent saves
    }

    try {
      this.isSaving = true;
      this.showSavingIndicator();

      // Make a deep copy of settings to prevent accidental mutations during saving
      this.settings = structuredClone(settings);

      // Synchronize framework-specific i18n with core locales before saving
      this.synchronizeFrameworkI18n();

      // Persist settings to disk
      this.logger.debug('Saving settings to disk');
      await this.saveData(this.settings);

      this.logger.debug(
        'Settings saved, re-evaluating paths and components...'
      );

      // Reload components and UI with the new settings
      await this.updatePluginStateAndUI();

      this.logger.debug('Settings reload complete');
    } catch (error) {
      // Handle errors during the save process
      const errorMsg = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to save settings: ${errorMsg}`);
      new Notice(`Error saving settings: ${errorMsg}`);
    } finally {
      this.isSaving = false;
      this.hideSavingIndicator();
    }
  }

  /**
   * Shows a visual indicator that settings are being saved
   */
  private showSavingIndicator(): void {
    const statusBarText = this.statusBarItem.getText();
    this.setStatusBarMessage(`💾 Saving...`, true, 500);

    // Add a small visual indicator to the settings tab if it's open
    if (
      this.settingsTab &&
      (this.settingsTab as any).containerEl.parentElement
    ) {
      const containerEl = (this.settingsTab as any).containerEl;
      const saveIndicator = containerEl.createDiv({
        cls: 'settings-save-indicator'
      });
      saveIndicator.setText('Saving...');
      saveIndicator.style.position = 'fixed';
      saveIndicator.style.top = '10px';
      saveIndicator.style.right = '20px';
      saveIndicator.style.backgroundColor = 'rgba(0, 0, 0, 0.7)';
      saveIndicator.style.color = 'white';
      saveIndicator.style.padding = '8px 12px';
      saveIndicator.style.borderRadius = '4px';
      saveIndicator.style.zIndex = '1000';

      // Remove after timeout
      setTimeout(() => {
        saveIndicator.remove();
      }, 800);
    }
  }

  /**
   * Hides the saving indicator
   */
  private hideSavingIndicator(): void {
    // The indicators will auto-hide through their timeouts
    // This method exists for symmetry and potential future enhancements
  }

  // --- Methods for local path management (custom mode) ---

  public async setTargetPath(newPath: string): Promise<void> {
    // For custom path input
    const sanitizedPath = newPath.trim();
    this.localTargetPath = sanitizedPath || null;
    this.isTargetPathConfirmed = false;
    this.isPackageJsonPresent = false;

    if (this.localTargetPath) {
      this.app.saveLocalStorage(TARGET_PATH_KEY, this.localTargetPath);
    } else {
      this.app.saveLocalStorage(TARGET_PATH_KEY, null);
    }
    this.app.saveLocalStorage(IS_CONFIRMED_KEY, false);

    this.logger.debug(
      `Custom target path set to: ${this.localTargetPath}. Confirmation reset.`
    );
    // updatePluginStateAndUI will handle checks if mode is custom
    await this.updatePluginStateAndUI();
  }

  // Debounced version of setTargetPath for use in settings UI
  public setTargetPathDebounced = debounce(
    async (newPath: string): Promise<void> => {
      await this.setTargetPath(newPath);
    },
    DEFAULT_SETTINGS_DEBOUNCE_MS
  );

  public async confirmCurrentTargetPath(): Promise<void> {
    // For custom path confirmation
    if (this.settings.targetPathMode !== 'custom') return; // Should not be called otherwise

    if (!this.localTargetPath) {
      this.notifyUser('No custom target path set to confirm.');
      return;
    }
    this.isTargetPathConfirmed = true;
    this.app.saveLocalStorage(IS_CONFIRMED_KEY, true);
    this.logger.debug(`Custom target path confirmed: ${this.localTargetPath}`);

    // checkPackageJsonExists and updatePluginStateAndUI will be called by the caller (updatePluginStateAndUI)
    // No, confirm should trigger its own check for the path it's confirming.
    await this.checkPackageJsonExists(this.localTargetPath);
    await this.updatePluginStateAndUI();
  }

  // getTargetPath() is effectively replaced by getCurrentTargetPathToUse()
  // public getTargetPath(): string | null {
  //   return this.localTargetPath;
  // }

  // --- New methods for path mode logic ---
  public getStandardTargetPath(): string | null {
    // ../../ from vault path
    let vaultBasePath: string | null = null;
    if (this.app.vault.adapter instanceof FileSystemAdapter) {
      vaultBasePath = this.app.vault.adapter.getBasePath();
    }

    if (vaultBasePath) {
      try {
        return path.resolve(vaultBasePath, '..', '..');
      } catch (e) {
        this.logger.error(
          `Error resolving standard target path: ${e instanceof Error ? e.message : String(e)}`
        );
        return null;
      }
    }
    this.logger.warn(
      'Could not determine vault base path for standard target path (adapter is not FileSystemAdapter or getBasePath() failed).'
    );
    return null;
  }

  public getCurrentTargetPathToUse(): string | null {
    if (this.settings.targetPathMode === 'standard') {
      return this.getStandardTargetPath();
    } else {
      // custom
      return this.localTargetPath;
    }
  }

  private async checkPackageJsonExists(
    pathToCheck: string | null
  ): Promise<boolean> {
    if (!pathToCheck) {
      this.isPackageJsonPresent = false;
      return false;
    }
    // In standard mode, confirmation is implicit if package.json exists.
    // In custom mode, pathToCheck is this.localTargetPath, and this.isTargetPathConfirmed must also be true.
    if (
      this.settings.targetPathMode === 'custom' &&
      !this.isTargetPathConfirmed &&
      pathToCheck === this.localTargetPath
    ) {
      this.logger.debug(
        'Custom path not confirmed, skipping package.json check for it.'
      );
      this.isPackageJsonPresent = false; // Ensure it's false if custom path not confirmed
      return false;
    }

    try {
      const packageJsonPath = path.join(pathToCheck, 'package.json');
      await fs.promises.access(packageJsonPath, fs.constants.F_OK);
      this.logger.debug(`package.json found at: ${packageJsonPath}`);
      // this.isPackageJsonPresent = true; // Set by updatePluginStateAndUI after this check returns
      return true;
    } catch (error) {
      this.logger.warn(
        `package.json not found in ${pathToCheck} or path not accessible. Error: ${(error as Error).message}`
      );
      // this.isPackageJsonPresent = false; // Set by updatePluginStateAndUI
      return false;
    }
  }

  /**
   * Checks if the plugin has all prerequisites to operate (valid path, package.json, etc.).
   * This method relies on this.isPackageJsonPresent being up-to-date.
   */
  private _canOperate(): boolean {
    const currentPathToUse = this.getCurrentTargetPathToUse();
    if (this.settings.targetPathMode === 'standard') {
      return !!currentPathToUse && this.isPackageJsonPresent;
    } else {
      // custom mode
      return (
        !!this.localTargetPath &&
        this.isTargetPathConfirmed &&
        this.isPackageJsonPresent
      );
    }
  }

  public async updatePluginStateAndUI(): Promise<void> {
    // If a temporary status message is currently active and its timeout hasn't elapsed,
    // don't override it. The timeout's expiration will call this method again.
    if (this.temporaryStatusTimeoutId) {
      this.logger.debug(
        'Temporary status active, deferring updatePluginStateAndUI.'
      );
      return;
    }

    this.logger.debug('Updating plugin state and UI...');
    const currentPathToUse = this.getCurrentTargetPathToUse();
    this.logger.debug(`Current path to use for checks: ${currentPathToUse}`);

    this.isPackageJsonPresent =
      await this.checkPackageJsonExists(currentPathToUse);
    this.logger.debug(
      `isPackageJsonPresent state after check: ${this.isPackageJsonPresent}`
    );

    const canOperate = this._canOperate(); // Use the new helper method

    let statusEmoji = '⚙️'; // Default: Initializing or config issue
    let mainMessage = 'Initializing...'; // Default message for startup or indeterminate states
    let pathHint = '';

    if (this.settings.targetPathMode === 'standard') {
      if (!currentPathToUse) {
        statusEmoji = '⚠️';
        mainMessage = 'Std. path error';
      } else {
        // currentPathToUse is valid
        pathHint = `(${path.basename(currentPathToUse)})`;
        if (!this.isPackageJsonPresent) {
          statusEmoji = '⚠️';
          mainMessage = 'No package.json';
        } else {
          // canOperate = true; // Determined by _canOperate()
          // mainMessage will be determined by sync status below
        }
      }
    } else {
      // Custom mode
      if (!this.localTargetPath) {
        statusEmoji = '⚙️';
        mainMessage = 'Set custom path';
      } else {
        // localTargetPath is valid
        pathHint = `(${path.basename(this.localTargetPath)})`;
        if (!this.isTargetPathConfirmed) {
          statusEmoji = '❔';
          mainMessage = 'Confirm path';
        } else if (!this.isPackageJsonPresent) {
          statusEmoji = '⚠️';
          mainMessage = 'No package.json';
        } else {
          // canOperate = true; // Determined by _canOperate()
          // mainMessage will be determined by sync status below
        }
      }
    }

    // If all checks passed and we are operational, update mainMessage from "Initializing..."
    // This ensures that if no error/setup messages were set, we show an operational status.
    if (canOperate && mainMessage === 'Initializing...') {
      if (this.isLiveSyncEnabledUserChoice) {
        // If live sync is the user's choice and we can operate, reflect that.
        // The actual listener registration/unregistration happens later in this function,
        // so this reflects the intended state based on user choice.
        statusEmoji = '⚡'; // Symbol for active/enabled sync
        mainMessage = 'Live Sync ON';
      } else {
        statusEmoji = '✔️'; // Symbol for ready, sync not actively chosen
        mainMessage = 'Ready (Sync OFF)';
      }
    }

    // Determine final message based on operational capability and sync choice
    let finalStatusBarText = `${statusEmoji} FS: ${mainMessage}`;
    if (
      pathHint &&
      (canOperate ||
        mainMessage === 'No package.json' ||
        mainMessage === 'Confirm path')
    ) {
      // Add pathHint if relevant to the current message
      finalStatusBarText += ` ${pathHint}`;
    }

    this.updateStatusBar(finalStatusBarText.trim());

    this.initializeComponents();

    // If conditions are right and user had sync enabled, ensure listener is active.
    // This handles the case where plugin loads and everything is good to go.
    if (canOperate && this.isLiveSyncEnabledUserChoice) {
      if (!this.eventListener.isRegistered()) {
        // Add a hypothetical isRegistered() method to EventListener
        this.logger.debug(
          'Conditions met and user wants sync, ensuring listener is active.'
        );
        this.eventListener.register(); // Register if not already
      }
    } else {
      if (this.eventListener.isRegistered()) {
        this.logger.debug(
          'Conditions no longer met for sync, or user disabled it. Ensuring listener is off.'
        );
        this.eventListener.unregister();
      }
    }

    if (
      this.settingsTab &&
      (this.settingsTab as any).containerEl.parentElement
    ) {
      this.settingsTab.display();
    }

    // Update image optimization status bar when settings change
    if (this.imageStatusBar) {
      this.imageStatusBar.forceUpdate();
    }
  }

  public notifyUser(message: string, duration?: number): void {
    new Notice(message, duration);
  }

  /**
   * Sets the user's choice for live sync and saves it to localStorage.
   * Then calls toggleSyncInternal to apply the state.
   */
  public async setLiveSyncEnabled(enable: boolean): Promise<void> {
    this.isLiveSyncEnabledUserChoice = enable;
    this.app.saveLocalStorage(IS_LIVE_SYNC_ENABLED_KEY, enable);
    this.logger.debug(`User choice for live sync set to: ${enable}`);
    await this.toggleSyncInternal(enable); // Apply the change
  }

  /**
   * Internal method to enable/disable sync listeners and update UI.
   * Called by setLiveSyncEnabled or during onload checks.
   */
  private async toggleSyncInternal(enable: boolean): Promise<void> {
    if (enable && !this._canOperate()) {
      this.notifyUser(
        'Cannot enable live sync: Prerequisites not met (check path, package.json, and confirmation if custom path).'
      );
      if (this.isLiveSyncEnabledUserChoice) {
        // If user wanted it on, but we can't, ensure their choice is flipped back.
        this.isLiveSyncEnabledUserChoice = false;
        this.app.saveLocalStorage(IS_LIVE_SYNC_ENABLED_KEY, false);
      }
      if (this.eventListener.isRegistered()) {
        // Check if listener exists and is registered
        this.eventListener.unregister();
      }
      this.logger.debug('Live sync NOT enabled due to prerequisites.');
    } else if (enable) {
      if (this.eventListener && !this.eventListener.isRegistered()) {
        // Check if listener exists
        this.eventListener.register();
      }
      this.logger.debug('Live sync enabled.');
    } else {
      if (this.eventListener && this.eventListener.isRegistered()) {
        // Check if listener exists
        this.eventListener.unregister();
      }
      this.logger.debug('Live sync disabled.');
    }
    await this.updatePluginStateAndUI(); // This will refresh the status bar based on the new state
  }

  private registerCommands(): void {
    // Clear any existing ribbon icons
    this.ribbonIcons.forEach((icon) => icon.remove());
    this.ribbonIcons = [];

    // Register core commands
    this.registerCoreCommands();

    // Register utility tools
    this.registerToolCommands();

    // Setup ribbon icons
    this.setupRibbonIcons();
  }

  /**
   * Register the core sync commands
   */
  private registerCoreCommands(): void {
    // Reset and resync command
    this.addCommand({
      id: 'reset-and-resync',
      name: 'Reset and Resync',
      callback: () => {
        this.confirmReset();
      }
    });

    // Trigger create event command
    this.addCommand({
      id: 'trigger-create-event-active-file',
      name: 'Trigger Create Event for Active File',
      callback: () => {
        triggerActiveFileCreateEvent(this.app, this.logger, this.eventBatcher);
      }
    });
  }

  /**
   * Register utility tool commands
   */
  private registerToolCommands(): void {
    // ID Generation command
    this.addCommand({
      id: 'generate-copy-id',
      name: 'Generate and Copy ID',
      callback: () => this.createId()
    });



    // Frontmatter copy command
    this.addCommand({
      id: 'copy-frontmatter',
      name: 'Copy Frontmatter',
      checkCallback: (checking: boolean) => {
        const activeFile = this.app.workspace.getActiveFile();
        if (activeFile && activeFile.extension === 'md') {
          if (!checking) {
            this.copyFrontmatter(activeFile.path);
          }
          return true;
        }
        return false;
      }
    });

    // Frontmatter paste commands
    this.addCommand({
      id: 'paste-frontmatter-override',
      name: 'Paste Frontmatter (Override)',
      checkCallback: (checking: boolean) => {
        const activeFile = this.app.workspace.getActiveFile();
        if (
          activeFile &&
          activeFile.extension === 'md' &&
          hasCopiedFrontmatter()
        ) {
          if (!checking) {
            this.pasteFrontmatter(activeFile.path, 'override');
          }
          return true;
        }
        return false;
      }
    });

    this.addCommand({
      id: 'paste-frontmatter-smart',
      name: 'Paste Frontmatter (Smart Merge)',
      checkCallback: (checking: boolean) => {
        const activeFile = this.app.workspace.getActiveFile();
        if (
          activeFile &&
          activeFile.extension === 'md' &&
          hasCopiedFrontmatter()
        ) {
          if (!checking) {
            this.pasteFrontmatter(activeFile.path, 'smart');
          }
          return true;
        }
        return false;
      }
    });

    // Colocation folder command
    this.addCommand({
      id: 'create-colocation-folder',
      name: 'Create Colocation Folder',
      editorCheckCallback: (checking: boolean, editor, view) => {
        const file = view.file;
        if (!file || file.extension !== 'md') {
          return false;
        }

        if (!checking) {
          this.openColocationModal(file.parent?.path || '', file.path);
        }
        return true;
      }
    });

    // Image compression commands
    this.addCommand({
      id: 'compress-all-images',
      name: 'Compress All Images in Vault',
      callback: () => this.openImageCompressionView()
    });

    this.addCommand({
      id: 'compress-current-image',
      name: 'Compress Current Image',
      checkCallback: (checking: boolean) => {
        const activeFile = this.app.workspace.getActiveFile();
        if (activeFile && this.isImageFile(activeFile)) {
          if (!checking) {
            this.compressCurrentImage(activeFile);
          }
          return true;
        }
        return false;
      }
    });
  }

  /**
   * Set up ribbon icons for quick access
   */
  private setupRibbonIcons(): void {
    // Reset and Resync icon
    this.ribbonIcons.push(
      this.addRibbonIcon(
        'reset',
        'Reset and Resync Framework',
        (evt: MouseEvent) => {
          this.confirmReset();
        }
      )
    );

    // Create Event icon
    this.ribbonIcons.push(
      this.addRibbonIcon(
        'file-plus',
        'Trigger Create Event for Active File',
        (evt: MouseEvent) => {
          triggerActiveFileCreateEvent(
            this.app,
            this.logger,
            this.eventBatcher
          );
        }
      )
    );

    // Generate ID icon
    this.ribbonIcons.push(
      this.addRibbonIcon('key', 'Generate and Copy ID', (evt: MouseEvent) => {
        this.createId();
      })
    );

    // Image compression icon
    this.ribbonIcons.push(
      this.addRibbonIcon('image', 'Compress All Images', (evt: MouseEvent) => {
        this.openImageCompressionView();
      })
    );
  }

  private createId(): void {
    try {
      copyIdToClipboard();
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to create ID: ${errorMsg}`);
      new Notice(`Error: ${errorMsg}`);
    }
  }

  private registerFileMenu(): void {
    if (this.fileMenuRegistered) {
      return;
    }

    this.fileMenuRegistered = true;

    this.registerEvent(
      this.app.workspace.on('file-menu', (menu: Menu, file: TAbstractFile) => {
        if (file instanceof TFolder) {
          this.addFolderMenuItem(menu, file);
        } else if (file instanceof TFile && file.extension === 'md') {
          this.addFileMenuItem(menu, file);
        }
      })
    );
  }

  private addFolderMenuItem(menu: Menu, folder: TFolder): void {
    menu.addItem((item) => {
      item
        .setTitle('Add Colocation Folder')
        .setIcon('folder-plus')
        .onClick(() => {
          this.openColocationModal(folder.path);
        });
    });

    // Add image compression for folder
    menu.addItem((item) => {
      item
        .setTitle('Compress Images in Folder')
        .setIcon('image')
        .onClick(() => {
          this.openImageCompressionView(folder);
        });
    });
  }

  private addFileMenuItem(menu: Menu, file: TFile): void {
    // Colocation folder conversion
    menu.addItem((item) => {
      item
        .setTitle('Convert to Colocation Folder')
        .setIcon('folder-input')
        .onClick(() => {
          this.openColocationModal(file.parent?.path || '', file.path);
        });
    });

    // Frontmatter operations
    menu.addItem((item) => {
      item
        .setTitle('Copy Frontmatter')
        .setIcon('clipboard-copy')
        .onClick(() => {
          this.copyFrontmatter(file.path);
        });
    });

    if (hasCopiedFrontmatter()) {
      menu.addItem((item) => {
        item
          .setTitle('Paste Frontmatter (Override)')
          .setIcon('clipboard-paste')
          .onClick(() => {
            this.pasteFrontmatter(file.path, 'override');
          });
      });

      menu.addItem((item) => {
        item
          .setTitle('Paste Frontmatter (Smart Merge)')
          .setIcon('git-merge')
          .onClick(() => {
            this.pasteFrontmatter(file.path, 'smart');
          });
      });
    }

    // Add image compression for image files
    if (this.isImageFile(file)) {
      menu.addItem((item) => {
        item
          .setTitle('Compress Image')
          .setIcon('image')
          .onClick(() => {
            this.compressCurrentImage(file);
          });
      });
    }
  }

  private openColocationModal(folderPath: string, filePath?: string): void {
    const lastTemplateValue =
      this.app.loadLocalStorage('last-template-value') || true;

    const modal = new ColocationModal(
      this.app,
      this.settings,
      lastTemplateValue,
      async (result) => {
        try {
          // Save template selection for next time
          this.app.saveLocalStorage('last-template-value', result.useTemplate);

          // Create the colocation folder
          const newFolderPath = await createColocationFolder(
            this.app.vault,
            folderPath,
            result
          );

          const actionText = filePath ? 'Converted to' : 'Created';
          new Notice(`${actionText} colocation folder: ${result.title}`);
        } catch (error) {
          const errorMsg =
            error instanceof Error ? error.message : String(error);
          this.logger.error(`Error with colocation folder: ${errorMsg}`);
          new Notice(`Error: ${errorMsg}`);
        }
      },
      filePath
    );

    modal.open();
  }

  private copyFrontmatter(filePath: string): void {
    copyFrontmatter(this.app.vault, filePath)
      .then(() => {
        new Notice('Frontmatter copied');
      })
      .catch((error) => {
        const errorMsg = error instanceof Error ? error.message : String(error);
        this.logger.error(`Failed to copy frontmatter: ${errorMsg}`);
        new Notice(`Error: ${errorMsg}`);
      });
  }

  private pasteFrontmatter(filePath: string, mode: 'override' | 'smart'): void {
    pasteFrontmatter(this.app.vault, filePath, mode)
      .then(() => {
        new Notice(`Frontmatter pasted (${mode} mode)`);
      })
      .catch((error) => {
        const errorMsg = error instanceof Error ? error.message : String(error);
        this.logger.error(`Failed to paste frontmatter: ${errorMsg}`);
        new Notice(`Error: ${errorMsg}`);
      });
  }

  /**
   * Deregister all resources to ensure clean plugin reloading
   */
  private deregisterAllResources(): void {
    // Unregister event listeners
    if (this.eventListener) {
      this.eventListener.unregister();
    }

    // Remove ribbon icons
    this.ribbonIcons.forEach((icon) => icon.remove());
    this.ribbonIcons = [];

    // Clear any active timeouts
    if (this.temporaryStatusTimeoutId) {
      clearTimeout(this.temporaryStatusTimeoutId);
      this.temporaryStatusTimeoutId = null;
    }

    // Remove status bar item if it exists
    if (this.statusBarItem) {
      this.statusBarItem.remove();
    }

    // Reset file menu registration flag
    this.fileMenuRegistered = false;
  }

  /**
   * Synchronizes framework-specific i18n settings with core locale settings.
   * This ensures that changes to core locale settings are propagated to all framework-specific
   * i18n settings, maintaining consistency throughout the application.
   */
  private synchronizeFrameworkI18n(): void {
    if (!this.settings?.locales) {
      return; // No core locales to sync with
    }

    try {
      // Create a clean copy of the core locale settings
      const coreLocales = {
        multipleLocales: this.settings.locales.multipleLocales,
        defaultLocale: this.settings.locales.defaultLocale,
        locales: [...this.settings.locales.locales] // Create a copy of the array
      };

      // For each framework that has i18n settings, synchronize with core locales
      Object.values(this.settings.frameworks).forEach((frameworkSettings) => {
        if (
          frameworkSettings &&
          typeof frameworkSettings === 'object' &&
          'i18n' in frameworkSettings
        ) {
          frameworkSettings.i18n = coreLocales;
        }
      });

      if (this.logger) {
        this.logger.debug(
          `Synchronized framework i18n settings with core locales: ${JSON.stringify(coreLocales)}`
        );
        // Log detailed locale configuration after sync
        this.logLocaleConfiguration();
      }
    } catch (error) {
      // Handle potential errors to prevent initialization failures
      if (this.logger) {
        this.logger.error(
          `Failed to synchronize i18n settings: ${error instanceof Error ? error.message : String(error)}`
        );
      } else {
        console.error(
          `Failed to synchronize i18n settings: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }
  }

  /**
   * Loads and initializes settings from disk, with proper fallbacks.
   */
  private async loadSettings(): Promise<void> {
    try {
      const loaded = await this.loadData();

      // Initial merge of loaded data with defaults.
      // The result might temporarily contain deprecated keys if present in 'loaded'.
      const mergedSettings: any = deepMerge(
        loaded || {},
        structuredClone(DEFAULT_SETTINGS)
      );

      // Explicitly delete any deprecated keys to ensure the settings object strictly
      // conforms to the FrameworkSyncSettings type before assigning to this.settings.
      if (typeof mergedSettings.isSyncEnabled !== 'undefined') {
        delete mergedSettings.isSyncEnabled;
        // Logger not up yet, but this indicates an old setting was present and removed.
      }
      // Add any other deprecated key cleanups here in the future.

      this.settings = mergedSettings as FrameworkSyncSettings; // Assign the cleaned object.

      // Log the initial locale settings before synchronization
      if (this.logger) {
        this.logger.debug('Initial locale settings before synchronization:');
        this.logLocaleConfiguration();
      }

      // Synchronize framework-specific i18n with core locales
      this.synchronizeFrameworkI18n();
    } catch (error) {
      console.error(
        `Failed to load settings: ${error instanceof Error ? error.message : String(error)}`
      );

      // Fall back to default settings if loading fails
      this.settings = structuredClone(DEFAULT_SETTINGS);
    }
  }

  /**
   * Loads user-specific settings from localStorage.
   */
  private loadUserSettings(): void {
    try {
      this.localTargetPath = this.app.loadLocalStorage(TARGET_PATH_KEY) || null;
      this.isTargetPathConfirmed =
        this.app.loadLocalStorage(IS_CONFIRMED_KEY) || false;
      this.isLiveSyncEnabledUserChoice =
        this.app.loadLocalStorage(IS_LIVE_SYNC_ENABLED_KEY) || false;
      this.logger.debug(`User settings loaded: target path: ${this.localTargetPath || 'none'}, 
        confirmed: ${this.isTargetPathConfirmed}, live sync: ${this.isLiveSyncEnabledUserChoice}`);
    } catch (error) {
      this.logger.error(
        `Failed to load user settings: ${error instanceof Error ? error.message : String(error)}`
      );
      // Set safe defaults
      this.localTargetPath = null;
      this.isTargetPathConfirmed = false;
      this.isLiveSyncEnabledUserChoice = false;
    }
  }

  /**
   * Logs the current locale configuration for debugging purposes.
   * Shows both core and framework-specific locale settings.
   */
  private logLocaleConfiguration(): void {
    if (!this.logger) return;

    try {
      const coreLocales = this.settings?.locales;

      this.logger.debug(`Core locales: ${JSON.stringify(coreLocales)}`);

      // Log each framework's i18n settings
      Object.entries(this.settings.frameworks).forEach(
        ([framework, settings]) => {
          if (settings && typeof settings === 'object' && 'i18n' in settings) {
            this.logger.debug(
              `Framework ${framework} i18n: ${JSON.stringify(settings.i18n)}`
            );
          }
        }
      );

      // Check if they match (sanity check)
      const frameworkI18n = Object.values(this.settings.frameworks).find(
        (fs) => fs && typeof fs === 'object' && 'i18n' in fs
      )?.i18n;

      if (frameworkI18n) {
        const areMatching =
          JSON.stringify(coreLocales) === JSON.stringify(frameworkI18n);

        this.logger.debug(
          `Core and framework locale settings ${areMatching ? 'match exactly' : 'DO NOT MATCH'}`
        );
      }
    } catch (error) {
      this.logger.error(
        `Error logging locale configuration: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  // Image compression methods
  private async openImageCompressionView(folder?: TFolder): Promise<void> {
    if (!this.settings.imageCompression.enabled) {
      new Notice('Image compression is disabled. Enable it in settings first.');
      return;
    }

    // Check if view is already open
    const existingLeaf = this.app.workspace.getLeavesOfType(IMAGE_COMPRESSION_VIEW_TYPE)[0];
    if (existingLeaf) {
      this.app.workspace.revealLeaf(existingLeaf);
      return;
    }

    // Create new leaf in right split
    const leaf = this.app.workspace.getRightLeaf(false);
    if (leaf) {
      await leaf.setViewState({
        type: IMAGE_COMPRESSION_VIEW_TYPE,
        active: true
      });

      // Update the view with the target folder
      const view = leaf.view as ImageCompressionView;
      if (view && folder) {
        (view as any).targetFolder = folder;
        view.onOpen(); // Refresh the view
      }

      this.app.workspace.revealLeaf(leaf);
    }
  }

  private async compressCurrentImage(file: TFile): Promise<void> {
    if (!this.settings.imageCompression.enabled) {
      new Notice('Image compression is disabled. Enable it in settings first.');
      return;
    }

    if (!this.isImageFile(file)) {
      new Notice('Selected file is not an image.');
      return;
    }

    try {
      new Notice('Compressing image...');
      const result = await this.imageCompressor.compressImage(file);

      if (result.skipped) {
        new Notice(`Image skipped: ${result.skipReason}`);
      } else {
        const savings = (
          ((result.originalSize - result.compressedSize) /
            result.originalSize) *
          100
        ).toFixed(1);
        new Notice(`Image compressed successfully! ${savings}% size reduction`);
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to compress image: ${errorMsg}`);
      new Notice(`Error compressing image: ${errorMsg}`);
    }
  }

  private isImageFile(file: TFile): boolean {
    const supportedFormats = [
      'jpg',
      'jpeg',
      'png',
      'gif',
      'bmp',
      'tiff',
      'webp'
    ];
    const ext = file.extension.toLowerCase();
    return supportedFormats.includes(ext);
  }


}

// Helper for deep merging settings, ensuring defaults are applied correctly
// for nested objects (like framework-specific settings) without overwriting existing values unnecessarily.
// Target is modified in place and also returned.
function deepMerge(target: any, source: any): any {
  if (
    typeof target !== 'object' ||
    target === null ||
    Array.isArray(target) ||
    typeof source !== 'object' ||
    source === null ||
    Array.isArray(source)
  ) {
    return target === undefined ? source : target;
  }

  const output = { ...target };

  for (const key in source) {
    if (source.hasOwnProperty(key)) {
      if (
        source[key] &&
        typeof source[key] === 'object' &&
        !Array.isArray(source[key])
      ) {
        if (
          !output[key] ||
          typeof output[key] !== 'object' ||
          Array.isArray(output[key])
        ) {
          output[key] = {};
        }
        output[key] = deepMerge(output[key], source[key]);
      } else if (output[key] === undefined) {
        output[key] = source[key];
      }
    }
  }
  return output;
}
