// settings.ts
import { type App, PluginSettingTab, Setting } from 'obsidian';
import type { LogLevel } from './core/logger';
import { renderGinkoSettings } from './frameworks/ginko/settingsRenderer';
import {
  DEFAULT_IMAGE_COMPRESSION_SETTINGS,
  type ImageCompressionSettings
} from './settings/settingsTypes';
import { DEFAULT_SETTINGS_DEBOUNCE_MS, debounce } from './utils/debounce';

/**
 * Core locale configuration for the plugin
 */
export interface LocaleSettings {
  /** Whether multiple locales are supported */
  multipleLocales: boolean;
  /** The default locale identifier */
  defaultLocale: string;
  /** Array of supported locale identifiers */
  locales: string[];
}

/**
 * Core plugin settings interface shared across all frameworks.
 */
export interface FrameworkSyncSettings {
  /** The selected framework */
  framework: string;
  /** Target path mode: standard (../../) or custom */
  targetPathMode: 'standard' | 'custom';
  /** Whether to use symlinks for assets instead of copying */
  useSymlinks: boolean;
  /** Batch timeout in milliseconds */
  batchTimeoutMs: number;
  /** Log level */
  logLevel: LogLevel;
  /** Whether to write logs to a file */
  writeLogsToFile: boolean;
  /** Path to write logs to */
  logFilePath?: string;
  /** Whether to log performance statistics */
  logPerformanceStats: boolean;
  /** Core locale settings */
  locales: LocaleSettings;
  /** Image compression settings */
  imageCompression: ImageCompressionSettings;
  /** Framework-specific settings (will vary by framework) */
  frameworks: {
    [key: string]: any;
  };
}

/**
 * Default settings to use when none are provided.
 */
export const DEFAULT_SETTINGS: FrameworkSyncSettings = {
  framework: 'ginko',
  targetPathMode: 'standard',
  useSymlinks: false,
  batchTimeoutMs: 50, // As per requirements, exactly 50ms
  logLevel: 'info',
  writeLogsToFile: false,
  locales: {
    multipleLocales: true,
    defaultLocale: 'en',
    locales: ['en', 'de']
  },
  imageCompression: DEFAULT_IMAGE_COMPRESSION_SETTINGS,
  frameworks: {
    ginko: {
      ginkoContentPath: 'content',
      ginkoPublicPath: 'public/',
      ginkoAssetsPath: '_assets/',
      numberalPrefixBase: 3,
      ignoredFolders: ['_work', '_drafts', '_temp', '_originals'],
      i18n: {
        multipleLocales: true,
        defaultLocale: 'en',
        locales: ['en', 'de']
      },
      thumbnailImageSyntax: '#hero',
      colocationFolderIds: false,
      contentCollections: {},
      onlyPublishedFiles: true
    }
  },
  logPerformanceStats: false // Default to false
};

/**
 * Settings tab shown in the Obsidian settings panel.
 */
export class SettingsTab extends PluginSettingTab {
  plugin: any; // Type will be FrameworkSyncPlugin

  constructor(app: App, plugin: any) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl('h2', { text: 'Framework Sync Settings' });

    // Framework selection
    new Setting(containerEl)
      .setName('Framework')
      .setDesc('Select the framework to synchronize with')
      .addDropdown((dropdown) => {
        dropdown
          .addOption('ginko', 'Ginko')
          .addOption('docusaurus', 'Docusaurus')
          .addOption('vitepress', 'VitePress')
          .setValue(this.plugin.settings.framework || 'ginko')
          .onChange(async (value) => {
            this.plugin.settings.framework = value;
            await this.plugin.saveDataAndReload(this.plugin.settings);
            // Reload display to show framework-specific settings
            this.display();
          });
      });

    // Target Path Mode Selection
    new Setting(containerEl)
      .setName('Target Path Mode')
      .setDesc('Select how the target path is determined.')
      .addDropdown((dropdown) => {
        dropdown
          .addOption('standard', 'Standard (Automatic ../../)')
          .addOption('custom', 'Custom Path')
          .setValue(this.plugin.settings.targetPathMode || 'standard')
          .onChange(async (value: string) => {
            this.plugin.settings.targetPathMode = value as
              | 'standard'
              | 'custom';
            await this.plugin.saveDataAndReload(this.plugin.settings);
            // This will trigger a re-evaluation of paths and package.json in the plugin
            // and then updatePluginStateAndUI will refresh the settings tab.
          });
      });

    // Display derived standard path if in standard mode
    if (this.plugin.settings.targetPathMode === 'standard') {
      containerEl.createEl('p', {
        text: `Standard Path (derived): ${this.plugin.getStandardTargetPath() || 'Vault path not available'}`,
        cls: 'setting-item-description'
      });
    }

    // Target path (Only for custom mode)
    if (this.plugin.settings.targetPathMode === 'custom') {
      new Setting(containerEl)
        .setName('Custom Target Path')
        .setDesc(
          'Path where synchronized content will be stored. This path is saved locally per user.'
        )
        .addText((text) => {
          text
            .setValue(this.plugin.localTargetPath || '') // Still use localTargetPath for custom path input
            .onChange(async (value: string) => {
              await this.plugin.setTargetPathDebounced(value); // Use the debounced version
            });
        })
        .addButton((button) => {
          button
            .setButtonText('Confirm Path')
            // Disabled if no custom path entered, or if already confirmed for this custom path
            .setDisabled(
              !this.plugin.localTargetPath ||
                (this.plugin.settings.targetPathMode === 'custom' &&
                  this.plugin.isTargetPathConfirmed)
            )
            .onClick(async () => {
              this.plugin.showConfirmTargetPathModal();
            });
        });
    }

    // Display package.json status (common for both modes, but uses the active path)
    const activeTargetPath = this.plugin.getCurrentTargetPathToUse();
    if (activeTargetPath) {
      const packageJsonStatusEl = containerEl.createEl('div', {
        cls: 'setting-item-description',
        attr: { style: 'margin-top: 5px; margin-bottom: 10px;' }
      });
      if (this.plugin.isPackageJsonPresent) {
        packageJsonStatusEl.setText(
          `✅ package.json found in active target path: ${activeTargetPath}`
        );
        packageJsonStatusEl.style.color = 'green';
      } else {
        packageJsonStatusEl.setText(
          `❌ package.json NOT found in active target path: ${activeTargetPath}. Sync and Reset are disabled.`
        );
        packageJsonStatusEl.style.color = 'red';
      }
    } else {
      containerEl.createEl('p', {
        text: 'Target path is not currently set or derivable.',
        cls: 'setting-item-description',
        attr: { style: 'color: orange; margin-bottom: 10px;' }
      });
    }

    // Sync toggle
    new Setting(containerEl)
      .setName('Enable Live Sync')
      .setDesc(
        'Enable automatic live synchronization. This setting is user-specific.'
      )
      .addToggle((toggle) => {
        toggle
          .setValue(this.plugin.isLiveSyncEnabledUserChoice || false)
          .setDisabled(
            !this.plugin.getCurrentTargetPathToUse() ||
              !this.plugin.isPackageJsonPresent
          )
          .onChange(async (value) => {
            if (
              value &&
              (!this.plugin.getCurrentTargetPathToUse() ||
                !this.plugin.isPackageJsonPresent)
            ) {
              this.plugin.notifyUser(
                'Cannot enable live sync: Path not set/valid, or package.json missing.'
              );
              toggle.setValue(false);
              await this.plugin.setLiveSyncEnabled(false);
            } else {
              await this.plugin.setLiveSyncEnabled(value);
            }
          });
      });

    // Symlink mode toggle
    new Setting(containerEl)
      .setName('Use Symlinks for Assets')
      .setDesc(
        'Create symbolic links to assets instead of copying files (saves disk space)'
      )
      .addToggle((toggle) => {
        toggle
          .setValue(this.plugin.settings.useSymlinks || false)
          .onChange(async (value) => {
            this.plugin.settings.useSymlinks = value;
            await this.plugin.saveDataAndReload(this.plugin.settings);
          });
      });

    // Log settings
    new Setting(containerEl)
      .setName('Log Level')
      .setDesc('Set the level of logging')
      .addDropdown((dropdown) => {
        dropdown
          .addOption('error', 'Error')
          .addOption('warn', 'Warning')
          .addOption('info', 'Info')
          .addOption('debug', 'Debug')
          .setValue(this.plugin.settings.logLevel || 'info')
          .onChange(async (value: string) => {
            this.plugin.settings.logLevel = value as LogLevel;
            await this.plugin.saveDataAndReload(this.plugin.settings);
            this.plugin.updateLogLevel(value as LogLevel);
          });
      });

    new Setting(containerEl)
      .setName('Write Logs to File')
      .setDesc('Write logs to a file on disk')
      .addToggle((toggle) => {
        toggle
          .setValue(this.plugin.settings.writeLogsToFile || false)
          .onChange(async (value) => {
            this.plugin.settings.writeLogsToFile = value;
            await this.plugin.saveDataAndReload(this.plugin.settings);
          });
      });

    // Performance Stats Logging Toggle
    new Setting(containerEl)
      .setName('Log Performance Stats')
      .setDesc(
        'Enable logging of detailed performance statistics after each batch.'
      )
      .addToggle((toggle) => {
        toggle
          .setValue(this.plugin.settings.logPerformanceStats || false)
          .onChange(async (value) => {
            this.plugin.settings.logPerformanceStats = value;
            await this.plugin.saveDataAndReload(this.plugin.settings);
          });
      });

    // Add core locale settings section
    this.addCoreLocaleSettings(containerEl);

    // Add image compression settings section
    this.addImageCompressionSettings(containerEl);

    // Add framework-specific settings section
    this.addFrameworkSpecificSettings(containerEl);
  }

  private addFrameworkSpecificSettings(containerEl: HTMLElement): void {
    const framework = this.plugin.settings.framework;

    if (framework === 'ginko') {
      containerEl.createEl('h3', { text: 'Ginko Framework Settings' });
      if (
        !this.plugin.getCurrentTargetPathToUse() ||
        !this.plugin.isPackageJsonPresent
      ) {
        containerEl.createEl('p', {
          text: 'Ginko specific settings require an active and valid target path (with package.json).',
          cls: 'setting-item-description',
          attr: { style: 'color: orange;' }
        });
      } else {
        // Use the dedicated renderer for Ginko settings
        renderGinkoSettings(containerEl, this.plugin);
      }
    }
  }

  private addCoreLocaleSettings(containerEl: HTMLElement): void {
    containerEl.createEl('h3', { text: 'Core Locale Settings' });

    // Add info about synchronization
    containerEl.createEl('p', {
      text: 'These locale settings are automatically synchronized with framework-specific i18n settings.',
      cls: 'setting-item-description',
      attr: { style: 'margin-bottom: 10px; font-style: italic;' }
    });

    // Access the locales settings
    const locales = this.plugin.settings.locales;

    // Multiple locales toggle
    new Setting(containerEl)
      .setName('Multiple Locales')
      .setDesc('Enable support for multiple languages across the application')
      .addToggle((toggle) => {
        toggle.setValue(locales.multipleLocales).onChange(async (value) => {
          locales.multipleLocales = value;
          await this.plugin.saveDataAndReload(this.plugin.settings);
          // Refresh to show/hide locale settings
          this.display();
        });
      });

    // Only show these if multiple locales is enabled
    if (locales.multipleLocales) {
      // Default locale
      new Setting(containerEl)
        .setName('Default Locale')
        .setDesc('Default language code for the application')
        .addText((text) => {
          text.setValue(locales.defaultLocale || 'en').onChange(
            debounce(async (value: string) => {
              locales.defaultLocale = value;
              await this.plugin.saveDataAndReload(this.plugin.settings);
            }, DEFAULT_SETTINGS_DEBOUNCE_MS)
          );
        });

      // Locales
      new Setting(containerEl)
        .setName('Supported Locales')
        .setDesc('Comma-separated list of supported language codes')
        .addText((text) => {
          text.setValue(locales.locales.join(', ')).onChange(
            debounce(async (value: string) => {
              locales.locales = value
                .split(',')
                .map((s: string) => s.trim())
                .filter(Boolean);
              await this.plugin.saveDataAndReload(this.plugin.settings);
            }, DEFAULT_SETTINGS_DEBOUNCE_MS)
          );
        });
    }
  }

  private addImageCompressionSettings(containerEl: HTMLElement): void {
    containerEl.createEl('h3', { text: 'Image Compression Settings' });

    const imageSettings = this.plugin.settings.imageCompression;

    // Enable/disable image compression
    new Setting(containerEl)
      .setName('Enable Image Compression')
      .setDesc('Enable automatic image compression features')
      .addToggle((toggle) => {
        toggle.setValue(imageSettings.enabled).onChange(async (value) => {
          imageSettings.enabled = value;
          await this.plugin.saveDataAndReload(this.plugin.settings);
          this.display(); // Refresh to show/hide other settings
        });
      });

    if (!imageSettings.enabled) {
      containerEl.createEl('p', {
        text: 'Image compression is disabled. Enable it to see more options.',
        cls: 'setting-item-description',
        attr: { style: 'color: var(--text-muted);' }
      });
      return;
    }

    // Output format
    new Setting(containerEl)
      .setName('Output Format')
      .setDesc('Format to convert images to')
      .addDropdown((dropdown) => {
        dropdown
          .addOption('webp', 'WebP (Recommended)')
          .addOption('jpeg', 'JPEG')
          .addOption('png', 'PNG')
          .addOption('auto', 'Auto (Keep Original)')
          .setValue(imageSettings.outputFormat)
          .onChange(async (value) => {
            imageSettings.outputFormat = value as any;
            await this.plugin.saveDataAndReload(this.plugin.settings);
          });
      });

    // Quality setting
    new Setting(containerEl)
      .setName('Compression Quality')
      .setDesc('Quality level for compression (1-100, higher = better quality)')
      .addSlider((slider) => {
        slider
          .setLimits(1, 100, 1)
          .setValue(imageSettings.quality)
          .setDynamicTooltip()
          .onChange(async (value) => {
            imageSettings.quality = value;
            await this.plugin.saveDataAndReload(this.plugin.settings);
          });
      });

    // Max dimensions
    new Setting(containerEl)
      .setName('Max Width')
      .setDesc('Maximum width in pixels (images larger will be resized)')
      .addText((text) => {
        text.setValue(String(imageSettings.maxWidth)).onChange(
          debounce(async (value) => {
            const num = Number.parseInt(value);
            if (!isNaN(num) && num > 0) {
              imageSettings.maxWidth = num;
              await this.plugin.saveDataAndReload(this.plugin.settings);
            }
          }, DEFAULT_SETTINGS_DEBOUNCE_MS)
        );
      });

    new Setting(containerEl)
      .setName('Max Height')
      .setDesc('Maximum height in pixels (images larger will be resized)')
      .addText((text) => {
        text.setValue(String(imageSettings.maxHeight)).onChange(
          debounce(async (value) => {
            const num = Number.parseInt(value);
            if (!isNaN(num) && num > 0) {
              imageSettings.maxHeight = num;
              await this.plugin.saveDataAndReload(this.plugin.settings);
            }
          }, DEFAULT_SETTINGS_DEBOUNCE_MS)
        );
      });

    new Setting(containerEl)
      .setName('Max File Size (KB)')
      .setDesc(
        'Maximum file size in kilobytes (files larger will be quality-compressed)'
      )
      .addText((text) => {
        text.setValue(String(imageSettings.maxFileSizeKB)).onChange(
          debounce(async (value) => {
            const num = Number.parseInt(value);
            if (!isNaN(num) && num > 0) {
              imageSettings.maxFileSizeKB = num;
              await this.plugin.saveDataAndReload(this.plugin.settings);
            }
          }, DEFAULT_SETTINGS_DEBOUNCE_MS)
        );
      });

    // Preserve originals
    new Setting(containerEl)
      .setName('Preserve Original Files')
      .setDesc('Keep backup copies of original images before compression')
      .addToggle((toggle) => {
        toggle
          .setValue(imageSettings.preserveOriginals)
          .onChange(async (value) => {
            imageSettings.preserveOriginals = value;
            await this.plugin.saveDataAndReload(this.plugin.settings);
            this.display(); // Refresh to show/hide backup path setting
          });
      });

    // Backup path (only if preserve originals is enabled)
    if (imageSettings.preserveOriginals) {
      new Setting(containerEl)
        .setName('Backup Path')
        .setDesc('Folder path where original images will be backed up')
        .addText((text) => {
          text.setValue(imageSettings.originalBackupPath).onChange(
            debounce(async (value) => {
              imageSettings.originalBackupPath = value;
              await this.plugin.saveDataAndReload(this.plugin.settings);
            }, DEFAULT_SETTINGS_DEBOUNCE_MS)
          );
        });
    }

    // Generate markdown report
    new Setting(containerEl)
      .setName('Generate Markdown Report')
      .setDesc('Create a detailed markdown report after each compression operation')
      .addToggle((toggle) => {
        toggle
          .setValue(imageSettings.generateMarkdownReport)
          .onChange(async (value) => {
            imageSettings.generateMarkdownReport = value;
            await this.plugin.saveDataAndReload(this.plugin.settings);
            this.display(); // Refresh to show/hide filename pattern setting
          });
      });

    // Report filename pattern (only if generating reports is enabled)
    if (imageSettings.generateMarkdownReport) {
      new Setting(containerEl)
        .setName('Report Filename Pattern')
        .setDesc('Template for markdown report filenames. Available variables: {{timestamp}}, {{date}}, {{time}}, {{datetime}}')
        .addText((text) => {
          text.setValue(imageSettings.reportFilenamePattern).onChange(
            debounce(async (value) => {
              imageSettings.reportFilenamePattern = value || 'image-compression-report-{{timestamp}}';
              await this.plugin.saveDataAndReload(this.plugin.settings);
            }, DEFAULT_SETTINGS_DEBOUNCE_MS)
          );
        });

      // Add example/preview
      const exampleEl = containerEl.createDiv({
        cls: 'setting-item-description',
        attr: { style: 'margin-top: -10px; margin-bottom: 10px; font-style: italic; color: var(--text-muted);' }
      });
      const now = new Date();
      const timestamp = now.toISOString().replace(/[:.]/g, '-');
      const dateStr = now.toISOString().split('T')[0];
      const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '-');
      
      let preview = imageSettings.reportFilenamePattern
        .replace(/{{timestamp}}/g, timestamp)
        .replace(/{{date}}/g, dateStr)
        .replace(/{{time}}/g, timeStr)
        .replace(/{{datetime}}/g, `${dateStr}_${timeStr}`);
      
      if (!preview.endsWith('.md')) {
        preview += '.md';
      }
      
      exampleEl.setText(`Preview: ${preview}`);
    }

    // Skip formats
    new Setting(containerEl)
      .setName('Skip Formats')
      .setDesc(
        'Formats to skip when already within size limits (e.g., webp, svg). Images larger than max dimensions will still be processed.'
      )
      .addText((text) => {
        text.setValue(imageSettings.skipFormats.join(', ')).onChange(
          debounce(async (value) => {
            imageSettings.skipFormats = value
              .split(',')
              .map((s: string) => s.trim())
              .filter(Boolean);
            await this.plugin.saveDataAndReload(this.plugin.settings);
          }, DEFAULT_SETTINGS_DEBOUNCE_MS)
        );
      });
  }
}
