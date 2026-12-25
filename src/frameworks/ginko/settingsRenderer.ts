// frameworks/ginko/settingsRenderer.ts
import { Setting } from 'obsidian';
import { DEFAULT_SETTINGS_DEBOUNCE_MS, debounce } from '../../utils/debounce';

/**
 * Renders Ginko-specific settings in the settings tab.
 * @param containerEl - The container element to render settings in
 * @param plugin - The plugin instance
 */
export function renderGinkoSettings(
  containerEl: HTMLElement,
  plugin: any
): void {
  const ginkoSettings = plugin.settings.frameworks.ginko;

  // Content path
  new Setting(containerEl)
    .setName('Content Path')
    .setDesc('Relative base path for notes')
    .addText((text) => {
      text.setValue(ginkoSettings.ginkoContentPath || 'content').onChange(
        debounce(async (value: string) => {
          ginkoSettings.ginkoContentPath = value;
          await plugin.saveDataAndReload(plugin.settings);
        }, DEFAULT_SETTINGS_DEBOUNCE_MS)
      );
    });

  // Public path
  new Setting(containerEl)
    .setName('Public Path')
    .setDesc('Relative base path for public files')
    .addText((text) => {
      text.setValue(ginkoSettings.ginkoPublicPath || 'public/').onChange(
        debounce(async (value: string) => {
          ginkoSettings.ginkoPublicPath = value;
          await plugin.saveDataAndReload(plugin.settings);
        }, DEFAULT_SETTINGS_DEBOUNCE_MS)
      );
    });

  // Assets path
  new Setting(containerEl)
    .setName('Assets Path')
    .setDesc('Subdir for assets')
    .addText((text) => {
      text.setValue(ginkoSettings.ginkoAssetsPath || '_assets/').onChange(
        debounce(async (value: string) => {
          ginkoSettings.ginkoAssetsPath = value;
          await plugin.saveDataAndReload(plugin.settings);
        }, DEFAULT_SETTINGS_DEBOUNCE_MS)
      );
    });

  // Numeral prefix base
  new Setting(containerEl)
    .setName('Numeral Prefix Base')
    .setDesc('Number of digits for numerical prefixes')
    .addText((text) => {
      text.setValue(String(ginkoSettings.numberalPrefixBase || 3)).onChange(
        debounce(async (value: string) => {
          const num = Number.parseInt(value);
          if (!isNaN(num) && num > 0) {
            ginkoSettings.numberalPrefixBase = num;
            await plugin.saveDataAndReload(plugin.settings);
          }
        }, DEFAULT_SETTINGS_DEBOUNCE_MS)
      );
    });

  // Thumbnail Image Syntax
  new Setting(containerEl)
    .setName('Thumbnail Image Syntax')
    .setDesc(
      'Tag to identify thumbnail images (e.g., "#hero" in ![Alt text #hero](image.png))'
    )
    .addText((text) => {
      text.setValue(ginkoSettings.thumbnailImageSyntax || '#hero').onChange(
        debounce(async (value: string) => {
          ginkoSettings.thumbnailImageSyntax = value;
          await plugin.saveDataAndReload(plugin.settings);
        }, DEFAULT_SETTINGS_DEBOUNCE_MS)
      );
    });

  // Colocation Folder IDs Toggle
  new Setting(containerEl)
    .setName('Use Folder IDs for Colocation')
    .setDesc(
      "Extract and append IDs (e.g., -aBcDeF) from folder names ending with '+' (like 'Folder - aBcDeF+')."
    )
    .addToggle((toggle) => {
      toggle
        .setValue(ginkoSettings.colocationFolderIds || false)
        .onChange(async (value) => {
          ginkoSettings.colocationFolderIds = value;
          await plugin.saveDataAndReload(plugin.settings);
        });
    });

  // Ignored folders
  new Setting(containerEl)
    .setName('Ignored Folders')
    .setDesc('Folders to ignore when processing events (comma-separated)')
    .addText((text) => {
      const ignoredFolders = ginkoSettings.ignoredFolders || [
        '_work',
        '_drafts',
        '_temp'
      ];
      text.setValue(ignoredFolders.join(', ')).onChange(
        debounce(async (value: string) => {
          ginkoSettings.ignoredFolders = value
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          await plugin.saveDataAndReload(plugin.settings);
        }, DEFAULT_SETTINGS_DEBOUNCE_MS)
      );
    });

  // Only Published Files Toggle
  new Setting(containerEl)
    .setName('Only Copy Published Files')
    .setDesc(
      'Only copy files that have "published: true" in their frontmatter. Files without the published field or with "published: false" will be skipped.'
    )
    .addToggle((toggle) => {
      toggle
        .setValue(ginkoSettings.onlyPublishedFiles !== false) // Default to true if undefined
        .onChange(async (value) => {
          ginkoSettings.onlyPublishedFiles = value;
          await plugin.saveDataAndReload(plugin.settings);
        });
    });

  // Note: i18n settings have been moved to core settings

  // Content Collections Area
  new Setting(containerEl)
    .setName('Content Collections')
    .setDesc(
      'Define content collections and their path overrides (JSON format). Example: { "lectures": { "pathOverride": { "default": "user/lectures", "de": "user/vorlesungen" } } }'
    )
    .addTextArea((text) => {
      text
        .setValue(
          JSON.stringify(ginkoSettings.contentCollections || {}, null, 2)
        )
        .onChange(
          debounce(async (value: string) => {
            try {
              ginkoSettings.contentCollections = JSON.parse(value);
              await plugin.saveDataAndReload(plugin.settings);
              // Add visual feedback for valid JSON if possible (e.g., border color)
              text.inputEl.style.border = ''; // Reset border on success
            } catch (e) {
              console.error('Invalid JSON for Content Collections:', e);
              // Add visual feedback for invalid JSON
              text.inputEl.style.border = '1px solid red';
            }
          }, DEFAULT_SETTINGS_DEBOUNCE_MS)
        );
      // Set initial height and potentially other styles
      text.inputEl.rows = 8;
      text.inputEl.style.width = '100%';
      text.inputEl.style.fontFamily = 'monospace';
    });
}
