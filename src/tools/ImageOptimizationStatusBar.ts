import { type App, TFile, Component, Notice } from 'obsidian';
import type { ImageCompressionSettings } from '../settings/settingsTypes';
import { ImageCompressionModal } from './ImageCompressionModal';
import { Logger } from '../core/logger';

interface OptimizationSummary {
  totalImages: number;
  needsOptimization: number;
  potentialSavingsKB: number;
  lastChecked: number;
}

interface CachedAssetInfo {
  path: string;
  size: number;
  dimensions?: { width: number; height: number };
  format: string;
  needsOptimization: boolean;
  reason?: string;
  lastModified: number;
}

export class ImageOptimizationStatusBar extends Component {
  private app: App;
  private settings: ImageCompressionSettings;
  private statusBarItem: HTMLElement | null = null;
  private assetCache: Map<string, CachedAssetInfo> = new Map();
  private usedAssetsCache: Set<string> = new Set();
  private lastContentHash = '';
  private updateDebounceTimer?: NodeJS.Timeout;
  private isVisible = false;
  private lastSummary: OptimizationSummary | null = null;
  private logger: Logger;

  // Efficiency settings - optimized for better performance
  private readonly CHECK_INTERVAL_MS = 60000; // Reduced frequency: check every 60 seconds max
  private readonly DEBOUNCE_MS = 3000; // Increased debounce: wait 3 seconds after changes
  private readonly CACHE_CLEANUP_INTERVAL = 300000; // Clean up cache every 5 minutes
  private checkTimer?: NodeJS.Timeout;
  private cleanupTimer?: NodeJS.Timeout;
  private performanceStats = {
    lastCheckDuration: 0,
    cacheHitRate: 0,
    totalChecks: 0,
    cacheHits: 0
  };

  constructor(app: App, settings: ImageCompressionSettings, statusBarContainer: HTMLElement) {
    super();
    this.app = app;
    this.settings = settings;
    this.logger = new Logger({ logLevel: 'debug', writeLogsToFile: false });
    this.createStatusBarItem(statusBarContainer);
    this.registerEvents();
    
    this.logger.debug('ImageOptimizationStatusBar initialized');
  }

  onload() {
    this.logger.debug('ImageOptimizationStatusBar onload - setting up initial check and timer');
    
    // Initial check after a delay to let everything load
    setTimeout(() => {
      this.logger.debug('Running initial optimization status check');
      this.checkOptimizationStatus();
    }, 5000); // Longer delay to avoid startup interference
    
    // Set up periodic checks (but only if visible)
    this.checkTimer = setInterval(() => {
      if (this.isVisible) {
        this.logger.debug('Running periodic optimization status check');
        this.checkOptimizationStatus();
      }
    }, this.CHECK_INTERVAL_MS);
    
    // Set up cache cleanup timer
    this.cleanupTimer = setInterval(() => {
      this.cleanupStaleCache();
    }, this.CACHE_CLEANUP_INTERVAL);
  }

  onunload() {
    this.cleanupStatusBarItem();
    if (this.updateDebounceTimer) {
      clearTimeout(this.updateDebounceTimer);
    }
    if (this.checkTimer) {
      clearInterval(this.checkTimer);
    }
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
    
    this.logger.debug(`Performance stats: ${this.performanceStats.totalChecks} checks, ${(this.performanceStats.cacheHitRate * 100).toFixed(1)}% cache hit rate, avg duration: ${this.performanceStats.lastCheckDuration}ms`);
  }

  private createStatusBarItem(container: HTMLElement) {
    this.statusBarItem = container.createDiv({
      cls: 'status-bar-item plugin-image-optimization mod-clickable',
      attr: {
        'aria-label': 'Image Optimization Status',
        'data-tooltip-position': 'top'
      }
    });
    
    this.statusBarItem.style.display = 'none'; // Hidden by default
    
    this.statusBarItem.addEventListener('click', (e) => {
      if (e.shiftKey) {
        this.startImmediateOptimization();
      } else {
        this.openOptimizationModal();
      }
    });
  }

  private cleanupStatusBarItem() {
    if (this.statusBarItem) {
      this.statusBarItem.remove();
      this.statusBarItem = null;
    }
  }

  private registerEvents() {
    // Only watch for relevant changes
    this.registerEvent(
      this.app.vault.on('modify', (file) => {
        if (file instanceof TFile) {
          if (file.extension === 'md') {
            // Markdown file changed - might have new image references
            this.debounceUpdate();
          } else if (this.isImageFile(file)) {
            // Image file changed - update cache for this specific file
            this.updateSingleAssetCache(file);
            this.debounceUpdate();
          }
        }
      })
    );

    this.registerEvent(
      this.app.vault.on('create', (file) => {
        if (file instanceof TFile && (file.extension === 'md' || this.isImageFile(file))) {
          this.debounceUpdate();
        }
      })
    );

    this.registerEvent(
      this.app.vault.on('delete', (file) => {
        if (file instanceof TFile) {
          if (file.extension === 'md') {
            this.debounceUpdate();
          } else if (this.isImageFile(file)) {
            // Remove from cache
            this.assetCache.delete(file.path);
            this.usedAssetsCache.delete(file.path);
            this.debounceUpdate();
          }
        }
      })
    );

    this.registerEvent(
      this.app.vault.on('rename', (file, oldPath) => {
        if (file instanceof TFile) {
          if (this.isImageFile(file)) {
            // Update cache with new path
            const oldData = this.assetCache.get(oldPath);
            if (oldData) {
              this.assetCache.delete(oldPath);
              this.assetCache.set(file.path, { ...oldData, path: file.path });
            }
            if (this.usedAssetsCache.has(oldPath)) {
              this.usedAssetsCache.delete(oldPath);
              this.usedAssetsCache.add(file.path);
            }
          }
          this.debounceUpdate();
        }
      })
    );
  }

  private debounceUpdate() {
    if (this.updateDebounceTimer) {
      clearTimeout(this.updateDebounceTimer);
    }
    this.updateDebounceTimer = setTimeout(() => {
      this.checkOptimizationStatus();
    }, this.DEBOUNCE_MS);
  }

  private async checkOptimizationStatus() {
    const startTime = Date.now();
    this.performanceStats.totalChecks++;
    
    try {
      this.logger.debug('Starting optimization status check');
      
      // Quick content hash check to see if anything changed
      const currentHash = await this.generateContentHash();
      if (currentHash === this.lastContentHash && this.lastSummary) {
        this.performanceStats.cacheHits++;
        this.performanceStats.cacheHitRate = this.performanceStats.cacheHits / this.performanceStats.totalChecks;
        this.logger.debug('Content hash unchanged, using cached result');
        return;
      }
      this.logger.debug(`Content hash changed: ${this.lastContentHash.substring(0, 20)}... -> ${currentHash.substring(0, 20)}...`);
      this.lastContentHash = currentHash;

      const usedImages = await this.getUsedImagesEfficiently();
      this.logger.debug(`Found ${usedImages.length} used images`);
      
      await this.updateAssetCache(usedImages);
      this.logger.debug(`Asset cache updated, now contains ${this.assetCache.size} entries`);
      
      const summary = this.calculateOptimizationSummary();
      this.logger.debug(`Optimization summary: ${summary.needsOptimization}/${summary.totalImages} images need optimization, potential savings: ${summary.potentialSavingsKB.toFixed(1)}KB`);
      this.lastSummary = summary;
      
      this.updateStatusBar(summary);
    } catch (error) {
      this.logger.error(`Error checking optimization status: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      this.performanceStats.lastCheckDuration = Date.now() - startTime;
      this.performanceStats.cacheHitRate = this.performanceStats.cacheHits / this.performanceStats.totalChecks;
      
      if (this.performanceStats.totalChecks % 10 === 0) {
        this.logger.debug(`Performance: ${this.performanceStats.lastCheckDuration}ms, cache hit rate: ${(this.performanceStats.cacheHitRate * 100).toFixed(1)}%`);
      }
    }
  }

  private async generateContentHash(): Promise<string> {
    // Optimized hash generation - only check what's necessary
    const markdownFiles = this.app.vault.getMarkdownFiles();
    const imageFiles = this.app.vault.getFiles().filter(f => this.isImageFile(f));
    
    // More efficient hash calculation - avoid expensive operations
    const contentSummary = {
      mdCount: markdownFiles.length,
      imageCount: imageFiles.length,
      // Use a sampling approach for large vaults - only check recently modified files
      recentMdModified: markdownFiles.length > 100 ? 
        Math.max(...markdownFiles.slice(-50).map(f => f.stat.mtime), 0) :
        Math.max(...markdownFiles.map(f => f.stat.mtime), 0),
      recentImageModified: imageFiles.length > 100 ? 
        Math.max(...imageFiles.slice(-50).map(f => f.stat.mtime), 0) :
        Math.max(...imageFiles.map(f => f.stat.mtime), 0),
      settingsChecksum: `${this.settings.maxFileSizeKB}-${this.settings.maxWidth}-${this.settings.maxHeight}-${this.settings.outputFormat}`
    };
    
    return JSON.stringify(contentSummary);
  }

  private async getUsedImagesEfficiently(): Promise<TFile[]> {
    const usedImages: TFile[] = [];
    const newUsedAssets: Set<string> = new Set();
    
    // Get all markdown files
    const allFiles = this.app.vault.getMarkdownFiles();
    
    for (const file of allFiles) {
      const cache = this.app.metadataCache.getFileCache(file);
      if (!cache) continue;

      // Extract embeds
      const embeds = cache.embeds || [];
      embeds.forEach((embed) => {
        newUsedAssets.add(embed.link);
      });

      // Extract asset links
      const links = cache.links || [];
      links.filter(link => /\.[a-zA-Z0-9]+(\|.*)?$/.test(link.link))
           .forEach(link => {
             const linkPath = link.link.split('|')[0];
             newUsedAssets.add(linkPath);
           });
    }

    // Convert asset paths to actual files - include ALL used images for cache building
    for (const assetPath of newUsedAssets) {
      const file = this.app.metadataCache.getFirstLinkpathDest(assetPath, '');
      
      if (file instanceof TFile && this.isImageFile(file)) {
        const backupPath = this.settings.originalBackupPath;
        if (!file.path.startsWith(backupPath + '/') && file.path !== backupPath) {
          usedImages.push(file);
        }
      }
    }

    this.usedAssetsCache = newUsedAssets;
    return usedImages;
  }

  public async getUnoptimizedImages(): Promise<TFile[]> {
    // Get all used images
    const allUsedImages = await this.getUsedImagesEfficiently();
    await this.updateAssetCache(allUsedImages);
    
    // Filter to only unoptimized ones
    const unoptimizedImages: TFile[] = [];
    for (const image of allUsedImages) {
      const cached = this.assetCache.get(image.path);
      if (cached && cached.needsOptimization) {
        unoptimizedImages.push(image);
      }
    }
    
    return unoptimizedImages;
  }

  private async updateAssetCache(usedImages: TFile[]) {
    let updatedCount = 0;
    let skippedCount = 0;
    let removedCount = 0;
    
    // Only update cache for files that have changed
    for (const image of usedImages) {
      const cached = this.assetCache.get(image.path);
      
      // Skip if already cached and file hasn't changed
      if (cached && cached.lastModified === image.stat.mtime) {
        skippedCount++;
        continue;
      }
      
      await this.updateSingleAssetCache(image);
      updatedCount++;
    }

    // Remove cached entries for files that are no longer used
    const usedPaths = new Set(usedImages.map(img => img.path));
    for (const cachedPath of this.assetCache.keys()) {
      if (!usedPaths.has(cachedPath)) {
        this.assetCache.delete(cachedPath);
        removedCount++;
      }
    }
    
    this.logger.debug(`Asset cache update: ${updatedCount} updated, ${skippedCount} skipped, ${removedCount} removed`);
  }

  private async updateSingleAssetCache(image: TFile) {
    const ext = this.getFileExtension(image.path).toLowerCase();
    const fileSizeKB = image.stat.size / 1024;
    const dimensions = await this.getImageDimensions(image);
    
    const targetExtension = this.getTargetExtension();
    const exceedsFileSize = fileSizeKB > this.settings.maxFileSizeKB;
    const needsResizing = dimensions ? 
      (dimensions.width > this.settings.maxWidth || dimensions.height > this.settings.maxHeight) : 
      false;

    let needsOptimization = false;
    let reason = '';

    // Check if optimization is needed
    if (this.settings.outputFormat !== 'auto' && ext !== targetExtension) {
      needsOptimization = true;
      reason = `Format: ${ext} → ${targetExtension}`;
    } else if (exceedsFileSize) {
      needsOptimization = true;
      reason = `Size: ${fileSizeKB.toFixed(1)}KB > ${this.settings.maxFileSizeKB}KB`;
    } else if (needsResizing && dimensions) {
      needsOptimization = true;
      reason = `Dimensions: ${dimensions.width}×${dimensions.height}`;
    } else if (this.settings.skipFormats.includes(ext) && (exceedsFileSize || needsResizing)) {
      needsOptimization = true;
      reason = 'Exceeds limits despite skip list';
    }

    this.logger.debug(`Cached ${image.path}: ${needsOptimization ? 'NEEDS' : 'OK'} (${reason || 'within limits'})`);

    this.assetCache.set(image.path, {
      path: image.path,
      size: image.stat.size,
      dimensions,
      format: ext,
      needsOptimization,
      reason,
      lastModified: image.stat.mtime
    });
  }

  private calculateOptimizationSummary(): OptimizationSummary {
    const assets = Array.from(this.assetCache.values());
    const needsOptimization = assets.filter(a => a.needsOptimization);
    
    // Rough estimate of potential savings (conservative 30% average)
    const potentialSavingsKB = needsOptimization.reduce((sum, asset) => {
      return sum + (asset.size * 0.3) / 1024; // 30% savings estimate
    }, 0);

    return {
      totalImages: assets.length,
      needsOptimization: needsOptimization.length,
      potentialSavingsKB,
      lastChecked: Date.now()
    };
  }

  private updateStatusBar(summary: OptimizationSummary) {
    if (!this.statusBarItem) return;

    if (summary.needsOptimization === 0) {
      // No optimizations needed - hide the status bar
      this.logger.debug('Hiding status bar - no optimizations needed');
      this.statusBarItem.style.display = 'none';
      this.isVisible = false;
      return;
    }

    // Show status bar with optimization info
    this.logger.debug(`Showing status bar - ${summary.needsOptimization} images need optimization`);
    this.isVisible = true;
    this.statusBarItem.style.display = '';
    
    const savingsText = summary.potentialSavingsKB > 1024 
      ? `${(summary.potentialSavingsKB / 1024).toFixed(1)}MB`
      : `${summary.potentialSavingsKB.toFixed(0)}KB`;

    // More precise text showing only unoptimized count
    if (summary.needsOptimization === 1) {
      this.statusBarItem.textContent = `🖼️ 1 image (~${savingsText})`;
    } else {
      this.statusBarItem.textContent = `🖼️ ${summary.needsOptimization} images (~${savingsText})`;
    }
    
    // Update tooltip
    const tooltip = `${summary.needsOptimization} image${summary.needsOptimization === 1 ? '' : 's'} need${summary.needsOptimization === 1 ? 's' : ''} optimization\n` +
                   `Potential savings: ~${savingsText}\n\n` +
                   `Click to open optimization modal\n` +
                   `Shift+click to optimize immediately`;
    
    this.statusBarItem.setAttribute('aria-label', tooltip);
  }

  private async openOptimizationModal() {
    if (!this.lastSummary || this.lastSummary.needsOptimization === 0) {
      new Notice('🎉 No images need optimization - all are already optimized!');
      return;
    }

    // Get the current list of unoptimized images
    const unoptimizedImages = await this.getUnoptimizedImages();
    
    if (unoptimizedImages.length === 0) {
      new Notice('🎉 No images need optimization - all are already optimized!');
      return;
    }
    
    const modal = new ImageCompressionModal(this.app, this.settings, undefined, unoptimizedImages);
    modal.open();
  }

  private async startImmediateOptimization() {
    if (!this.lastSummary || this.lastSummary.needsOptimization === 0) {
      new Notice('No images need optimization');
      return;
    }

    // Import the ImageCompressor here to avoid circular dependencies
    const { ImageCompressor } = await import('./imageCompressor');
    
    new Notice(`Starting optimization of ${this.lastSummary.needsOptimization} images...`);
    
    const compressor = new ImageCompressor(this.app, this.settings);
    
    try {
      // Use onlyUnoptimized=true to process only images that need optimization
      const progress = await compressor.compressAllImages(undefined, true);
      
      const successful = progress.results.filter((r) => !r.skipped).length;
      const skipped = progress.results.filter((r) => r.skipped).length;
      const totalSaved = progress.results
        .filter((r) => !r.skipped)
        .reduce((sum, r) => sum + (r.originalSize - r.compressedSize), 0);
      
      if (successful > 0) {
        new Notice(`✅ Optimized ${successful} images, saved ${(totalSaved / 1024).toFixed(1)}KB${skipped > 0 ? ` (${skipped} skipped)` : ''}`);
      } else if (progress.total === 0) {
        new Notice(`🎉 All images are already optimized!`);
      } else {
        new Notice(`⏭️ All ${skipped} images were skipped (already optimized)`);
      }
      
      // Refresh status after optimization
      setTimeout(() => this.checkOptimizationStatus(), 1000);
      
    } catch (error) {
      new Notice(`❌ Optimization failed: ${error instanceof Error ? error.message : String(error)}`);
      this.logger.error(`Image optimization error: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private async getImageDimensions(file: TFile): Promise<{ width: number; height: number } | null> {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        resolve({ width: img.width, height: img.height });
      };
      img.onerror = () => {
        resolve(null);
      };

      this.app.vault
        .readBinary(file)
        .then((data) => {
          const blob = new Blob([data]);
          const url = URL.createObjectURL(blob);
          img.src = url;
          // Clean up after 5 seconds
          setTimeout(() => URL.revokeObjectURL(url), 5000);
        })
        .catch(() => {
          resolve(null);
        });
    });
  }

  private isImageFile(file: TFile): boolean {
    const supportedFormats = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'tiff', 'webp'];
    const ext = this.getFileExtension(file.path).toLowerCase();
    return supportedFormats.includes(ext);
  }

  private getFileExtension(path: string): string {
    const match = path.match(/\.([^.]+)$/);
    return match ? match[1].toLowerCase() : '';
  }

  private getTargetExtension(): string {
    if (this.settings.outputFormat === 'auto') {
      return 'jpg';
    }
    return this.settings.outputFormat === 'jpeg' ? 'jpg' : this.settings.outputFormat;
  }

  private cleanupStaleCache() {
    const now = Date.now();
    const staleThreshold = 24 * 60 * 60 * 1000; // 24 hours
    let removed = 0;
    
    for (const [path, info] of this.assetCache.entries()) {
      if (now - info.lastModified > staleThreshold) {
        this.assetCache.delete(path);
        removed++;
      }
    }
    
    if (removed > 0) {
      this.logger.debug(`Cleaned up ${removed} stale cache entries`);
    }
  }
  
  public async forceUpdate() {
    this.logger.debug('Force updating optimization status');
    this.lastContentHash = ''; // Force update by clearing hash
    await this.checkOptimizationStatus();
  }
}