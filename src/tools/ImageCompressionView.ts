import { type WorkspaceLeaf, ItemView, MarkdownRenderer, Setting } from 'obsidian';
import type { App, TFolder } from 'obsidian';
import type { ImageCompressionSettings } from '../settings/settingsTypes';
import { type CompressionProgress, ImageCompressor } from './imageCompressor';
import { Logger } from '../core/logger';

export const IMAGE_COMPRESSION_VIEW_TYPE = 'image-compression-view';

export class ImageCompressionView extends ItemView {
  private compressor: ImageCompressor;
  private settings: ImageCompressionSettings;
  private targetFolder?: TFolder;
  private progressContainer?: HTMLElement;
  private resultContainer?: HTMLElement;
  private isRunning = false;
  private logger: Logger;

  constructor(
    leaf: WorkspaceLeaf,
    app: App,
    settings: ImageCompressionSettings,
    targetFolder?: TFolder
  ) {
    super(leaf);
    this.compressor = new ImageCompressor(app, settings);
    this.settings = settings;
    this.targetFolder = targetFolder;
    this.logger = new Logger({ logLevel: 'debug', writeLogsToFile: false });
    
    this.logger.debug(`ImageCompressionView created for target: ${targetFolder?.path || 'entire vault'}`);
  }

  getViewType(): string {
    return IMAGE_COMPRESSION_VIEW_TYPE;
  }

  getDisplayText(): string {
    return 'Image Compression';
  }

  getIcon(): string {
    return 'image';
  }

  async onOpen() {
    const container = this.containerEl.children[1] as HTMLElement;
    container.empty();
    container.addClass('image-compression-view');

    // Header
    const headerEl = container.createDiv({ cls: 'image-compression-header' });
    headerEl.createEl('h2', { text: 'Image Compression Tool' });

    // Target folder info
    const targetInfo = container.createDiv({ cls: 'image-compression-target' });
    if (this.targetFolder) {
      targetInfo.createEl('p', {
        text: `Target folder: ${this.targetFolder.path || 'Root'}`,
      });
    } else {
      targetInfo.createEl('p', {
        text: 'Target: Entire vault (excluding backup folder)',
      });
    }

    // Settings preview
    this.createSettingsPreview(container);

    // Control buttons
    this.createControlButtons(container);

    // Progress section
    this.progressContainer = container.createDiv({
      cls: 'image-compression-progress'
    });
    this.progressContainer.style.display = 'none';

    // Results section
    this.resultContainer = container.createDiv({ 
      cls: 'image-compression-results' 
    });

    // Add custom styles
    this.addStyles();
  }

  private createSettingsPreview(containerEl: HTMLElement) {
    const settingsEl = containerEl.createDiv({
      cls: 'image-compression-settings-preview'
    });
    settingsEl.createEl('h3', { text: 'Current Settings' });

    const settingsGrid = settingsEl.createDiv({ cls: 'settings-grid' });

    const settings = [
      ['Output Format', this.settings.outputFormat],
      ['Quality', `${this.settings.quality}%`],
      [
        'Max Dimensions',
        `${this.settings.maxWidth}×${this.settings.maxHeight}`
      ],
      ['Max File Size', `${this.settings.maxFileSizeKB} KB`],
      ['Preserve Originals', this.settings.preserveOriginals ? 'Yes' : 'No'],
      [
        'Skip Formats',
        this.settings.skipFormats.join(', ') || 'None (smart auto-skip)'
      ]
    ];

    settings.forEach(([label, value]) => {
      const row = settingsGrid.createDiv({ cls: 'settings-row' });
      row.createSpan({ text: label, cls: 'settings-label' });
      row.createSpan({ text: String(value), cls: 'settings-value' });
    });
  }

  private createControlButtons(containerEl: HTMLElement) {
    const buttonContainer = containerEl.createDiv({
      cls: 'image-compression-buttons'
    });

    // Start compression button
    const startBtn = buttonContainer.createEl('button', {
      text: 'Start Compression',
      cls: 'mod-cta'
    });
    startBtn.addEventListener('click', () => this.startCompression());

    // Close button
    const closeBtn = buttonContainer.createEl('button', {
      text: 'Close View'
    });
    closeBtn.addEventListener('click', () => this.leaf.detach());
  }

  private async startCompression() {
    if (this.isRunning) return;

    this.isRunning = true;
    this.progressContainer!.style.display = 'block';
    this.resultContainer!.empty();

    // Setup progress tracking
    this.compressor.setProgressCallback((progress) => {
      this.updateProgress(progress);
    });

    try {
      // Use onlyUnoptimized=true by default for efficiency
      const finalProgress = await this.compressor.compressAllImages(
        this.targetFolder,
        true
      );
      this.showResults(finalProgress);
      
      // Only generate markdown report if enabled in settings
      if (this.settings.generateMarkdownReport) {
        this.writeProgressToFile(finalProgress);
      }
    } catch (error) {
      this.showError(error);
    } finally {
      this.isRunning = false;
    }
  }

  private updateProgress(progress: CompressionProgress) {
    if (!this.progressContainer) return;

    this.progressContainer.empty();
    this.progressContainer.createEl('h3', { text: 'Compression Progress' });

    // Progress bar
    const progressBarContainer = this.progressContainer.createDiv({
      cls: 'progress-bar-container'
    });
    const progressBar = progressBarContainer.createDiv({ cls: 'progress-bar' });
    const percentage =
      progress.total > 0 ? (progress.processed / progress.total) * 100 : 0;
    progressBar.style.width = `${percentage}%`;

    // Progress text with emojis
    const statusIcon = percentage === 100 ? '🎉' : '🔄';
    this.progressContainer.createEl('p', {
      text: `${statusIcon} ${progress.processed} / ${progress.total} images processed (${percentage.toFixed(1)}%)`
    });

    // Current stats
    if (progress.results.length > 0) {
      const successful = progress.results.filter((r) => !r.skipped).length;
      const skipped = progress.results.filter((r) => r.skipped).length;
      const totalSaved = progress.results
        .filter((r) => !r.skipped)
        .reduce((sum, r) => sum + (r.originalSize - r.compressedSize), 0);

      const totalOriginal = progress.results.reduce(
        (sum, r) => sum + r.originalSize,
        0
      );

      const overallRatio =
        totalOriginal > 0 ? (totalSaved / totalOriginal) * 100 : 0;

      // Real-time stats
      const statsEl = this.progressContainer.createDiv({ cls: 'progress-stats' });
      statsEl.createEl('p', {
        text: `✅ Compressed: ${successful} • ⏭️ Skipped: ${skipped}`
      });
      statsEl.createEl('p', {
        text: `💾 Space saved: ${this.formatBytes(totalSaved)} (${overallRatio.toFixed(1)}% reduction)`
      });
    }

    // Errors
    if (progress.errors.length > 0) {
      const errorEl = this.progressContainer.createDiv({ cls: 'error-summary' });
      errorEl.createEl('p', {
        text: `❌ Errors: ${progress.errors.length}`,
        cls: 'error-count'
      });
    }
  }

  private showResults(progress: CompressionProgress) {
    this.resultContainer!.empty();
    this.resultContainer!.createEl('h3', { text: 'Compression Results' });

    // Summary stats
    const summaryEl = this.resultContainer!.createDiv({ cls: 'compression-summary' });

    const successful = progress.results.filter((r) => !r.skipped).length;
    const skipped = progress.results.filter((r) => r.skipped).length;
    const totalSaved = progress.results
      .filter((r) => !r.skipped)
      .reduce((sum, r) => sum + (r.originalSize - r.compressedSize), 0);

    summaryEl.createEl('p', { text: `✅ Compressed: ${successful}` });
    summaryEl.createEl('p', { text: `⏭️ Skipped: ${skipped}` });
    summaryEl.createEl('p', { text: `❌ Errors: ${progress.errors.length}` });
    summaryEl.createEl('p', {
      text: `📄 Total size before: ${this.formatBytes(progress.totalOriginalSize)}`
    });
    summaryEl.createEl('p', {
      text: `📄 Total size after: ${this.formatBytes(progress.totalCompressedSize)}`
    });
    summaryEl.createEl('p', {
      text: `💾 Space saved: ${this.formatBytes(totalSaved)}`
    });

    // Report generation status
    if (this.settings.generateMarkdownReport) {
      summaryEl.createEl('p', {
        text: `📄 Report generated`,
        cls: 'report-status-enabled'
      });
    } else {
      summaryEl.createEl('p', {
        text: `📄 Report disabled`,
        cls: 'report-status-disabled'
      });
    }

    // Detailed results table
    if (progress.results.length > 0) {
      const detailsEl = this.resultContainer!.createDiv({
        cls: 'compression-details'
      });
      detailsEl.createEl('h4', { text: 'Detailed Results' });

      const tableEl = detailsEl.createEl('table', { cls: 'compression-table' });
      const headerRow = tableEl.createEl('tr');
      ['File', 'Status', 'Original Size', 'New Size', 'Savings', 'Quality Used'].forEach(
        (header) => {
          headerRow.createEl('th', { text: header });
        }
      );

      progress.results.forEach((result) => {
        const row = tableEl.createEl('tr');

        // File name
        const fileName =
          result.originalPath.split('/').pop() || result.originalPath;
        row.createEl('td', {
          text: fileName,
          attr: { title: result.originalPath }
        });

        // Status
        const statusCell = row.createEl('td');
        if (result.skipped) {
          statusCell.createSpan({ text: '⏭️ Skipped', cls: 'status-skipped' });
          if (result.skipReason) {
            statusCell.setAttribute('title', result.skipReason);
          }
        } else {
          statusCell.createSpan({
            text: '✅ Compressed',
            cls: 'status-success'
          });
        }

        // Original size
        row.createEl('td', { text: this.formatBytes(result.originalSize) });

        // New size
        row.createEl('td', { text: this.formatBytes(result.compressedSize) });

        // Savings
        const savings = result.originalSize - result.compressedSize;
        const savingsText = result.skipped
          ? '-'
          : `${this.formatBytes(savings)} (${result.compressionRatio.toFixed(1)}%)`;
        row.createEl('td', { text: savingsText });

        // Quality used
        const qualityText = result.skipped
          ? '-'
          : result.qualityUsed 
            ? `${result.qualityUsed}% (${result.attemptsUsed || 1} attempts)`
            : 'N/A';
        row.createEl('td', { text: qualityText });
      });
    }

    // Errors section
    if (progress.errors.length > 0) {
      const errorEl = this.resultContainer!.createDiv({ cls: 'compression-errors' });
      errorEl.createEl('h4', { text: 'Errors' });
      progress.errors.forEach((error) => {
        errorEl.createEl('p', { text: error, cls: 'error-message' });
      });
    }
  }

  private showError(error: any) {
    this.resultContainer!.empty();
    this.resultContainer!.createEl('h3', { text: 'Error' });
    this.resultContainer!.createEl('p', {
      text: `Compression failed: ${error instanceof Error ? error.message : String(error)}`,
      cls: 'error-message'
    });
  }

  private generateFileName(): string {
    const now = new Date();
    const timestamp = now.toISOString().replace(/[:.]/g, '-');
    const dateStr = now.toISOString().split('T')[0];
    const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '-');
    
    let pattern = this.settings.reportFilenamePattern || 'image-compression-report-{{timestamp}}';
    
    // Replace template variables
    pattern = pattern
      .replace(/{{timestamp}}/g, timestamp)
      .replace(/{{date}}/g, dateStr)
      .replace(/{{time}}/g, timeStr)
      .replace(/{{datetime}}/g, `${dateStr}_${timeStr}`);
    
    // Ensure .md extension
    if (!pattern.endsWith('.md')) {
      pattern += '.md';
    }
    
    return pattern;
  }

  private async writeProgressToFile(progress: CompressionProgress) {
    try {
      const fileName = this.generateFileName();
      const content = this.generateMarkdownReport(progress);

      await this.app.vault.create(fileName, content);
      this.logger.debug(`Created report file: ${fileName}`);
    } catch (error) {
      this.logger.error(`Failed to write progress file: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private generateMarkdownReport(progress: CompressionProgress): string {
    const timestamp = new Date().toISOString();
    const successful = progress.results.filter((r) => !r.skipped).length;
    const skipped = progress.results.filter((r) => r.skipped).length;
    const totalSaved = progress.results
      .filter((r) => !r.skipped)
      .reduce((sum, r) => sum + (r.originalSize - r.compressedSize), 0);

    let content = `# Image Compression Report\n\n`;
    content += `**Date:** ${timestamp}\n`;
    content += `**Target:** ${this.targetFolder?.path || 'Entire vault'}\n\n`;

    content += `## Summary\n\n`;
    content += `- ✅ **Compressed:** ${successful} images\n`;
    content += `- ⏭️ **Skipped:** ${skipped} images\n`;
    content += `- ❌ **Errors:** ${progress.errors.length}\n`;
    content += `- 📄 **Total size before:** ${this.formatBytes(progress.totalOriginalSize)}\n`;
    content += `- 📄 **Total size after:** ${this.formatBytes(progress.totalCompressedSize)}\n`;
    content += `- 💾 **Space Saved:** ${this.formatBytes(totalSaved)}\n\n`;

    content += `## Settings Used\n\n`;
    content += `- **Output Format:** ${this.settings.outputFormat}\n`;
    content += `- **Quality:** ${this.settings.quality}%\n`;
    content += `- **Max Dimensions:** ${this.settings.maxWidth}×${this.settings.maxHeight}\n`;
    content += `- **Max File Size:** ${this.settings.maxFileSizeKB} KB\n`;
    content += `- **Preserve Originals:** ${this.settings.preserveOriginals}\n`;
    content += `- **Skip Formats:** ${this.settings.skipFormats.join(', ') || 'None (smart auto-skip)'}\n\n`;

    if (progress.results.length > 0) {
      content += `## Detailed Results\n\n`;
      content += `| File | Status | Original Size | New Size | Savings | Quality Used |\n`;
      content += `|------|--------|---------------|----------|----------|---------------|\n`;

      progress.results.forEach((result) => {
        const fileName =
          result.originalPath.split('/').pop() || result.originalPath;
        const status = result.skipped ? '⏭️ Skipped' : '✅ Compressed';
        const savings = result.skipped
          ? '-'
          : `${this.formatBytes(result.originalSize - result.compressedSize)} (${result.compressionRatio.toFixed(1)}%)`;
        const qualityUsed = result.skipped
          ? '-'
          : result.qualityUsed 
            ? `${result.qualityUsed}% (${result.attemptsUsed || 1} attempts)`
            : 'N/A';

        content += `| ${fileName} | ${status} | ${this.formatBytes(result.originalSize)} | ${this.formatBytes(result.compressedSize)} | ${savings} | ${qualityUsed} |\n`;
      });
      content += `\n`;
    }

    if (progress.errors.length > 0) {
      content += `## Errors\n\n`;
      progress.errors.forEach((error) => {
        content += `- ${error}\n`;
      });
    }

    return content;
  }

  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return (
      Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
    );
  }

  private addStyles() {
    const style = document.createElement('style');
    style.textContent = `
      .image-compression-view {
        padding: 20px;
        max-width: 100%;
        overflow-y: auto;
      }
      
      .image-compression-header h2 {
        margin-top: 0;
        color: var(--text-normal);
      }
      
      .image-compression-target {
        font-weight: bold;
        margin-bottom: 20px;
        padding: 10px;
        background: var(--background-secondary);
        border-radius: 5px;
      }
      
      .image-compression-settings-preview {
        margin-bottom: 20px;
        padding: 15px;
        background: var(--background-secondary);
        border-radius: 5px;
      }
      
      .settings-grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 8px;
        margin-top: 10px;
      }
      
      .settings-row {
        display: flex;
        justify-content: space-between;
        padding: 4px 0;
      }
      
      .settings-label {
        font-weight: 500;
        color: var(--text-muted);
      }
      
      .settings-value {
        font-family: var(--font-monospace);
      }
      
      .image-compression-buttons {
        display: flex;
        gap: 10px;
        margin-bottom: 20px;
      }
      
      .image-compression-buttons button {
        padding: 8px 16px;
        border-radius: 4px;
        border: 1px solid var(--background-modifier-border);
        background: var(--background-primary);
        color: var(--text-normal);
        cursor: pointer;
      }
      
      .image-compression-buttons button:hover {
        background: var(--background-secondary);
      }
      
      .image-compression-buttons button.mod-cta {
        background: var(--interactive-accent);
        color: var(--text-on-accent);
        border-color: var(--interactive-accent);
      }
      
      .progress-bar-container {
        width: 100%;
        height: 20px;
        background: var(--background-secondary);
        border-radius: 10px;
        overflow: hidden;
        margin: 10px 0;
      }
      
      .progress-bar {
        height: 100%;
        background: var(--interactive-accent);
        transition: width 0.3s ease;
      }
      
      .compression-summary {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 10px;
        margin-bottom: 20px;
      }
      
      .compression-summary p {
        margin: 5px 0;
        padding: 8px;
        background: var(--background-secondary);
        border-radius: 4px;
        text-align: center;
      }
      
      .compression-table {
        width: 100%;
        border-collapse: collapse;
        margin-top: 10px;
      }
      
      .compression-table th,
      .compression-table td {
        padding: 8px 12px;
        text-align: left;
        border-bottom: 1px solid var(--background-modifier-border);
      }
      
      .compression-table th {
        background: var(--background-secondary);
        font-weight: 600;
      }
      
      .status-success {
        color: var(--text-success);
      }
      
      .status-skipped {
        color: var(--text-muted);
      }
      
      .error-message {
        color: var(--text-error);
        font-family: var(--font-monospace);
        font-size: 0.9em;
        margin: 5px 0;
      }
      
      .error-count {
        color: var(--text-error);
        font-weight: bold;
      }
      
      .report-status-enabled {
        color: var(--text-success) !important;
      }
      
      .report-status-disabled {
        color: var(--text-muted) !important;
      }
      
      .progress-stats {
        margin-top: 12px;
        padding: 10px;
        background: var(--background-secondary);
        border-radius: 5px;
      }
      
      .progress-stats p {
        margin: 4px 0;
        font-size: 14px;
      }
    `;
    document.head.appendChild(style);
  }

  async onClose() {
    const container = this.containerEl.children[1] as HTMLElement;
    container.empty();
  }
} 