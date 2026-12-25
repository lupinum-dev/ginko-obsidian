import { type App, Notice, TFile, TFolder, normalizePath } from 'obsidian';
import type { ImageCompressionSettings } from '../settings/settingsTypes';
import { Logger } from '../core/logger';

export interface CompressionResult {
  originalPath: string;
  compressedPath: string;
  originalSize: number;
  compressedSize: number;
  compressionRatio: number;
  format: string;
  skipped?: boolean;
  skipReason?: string;
  qualityUsed?: number;
  attemptsUsed?: number;
}

export interface CompressionProgress {
  total: number;
  processed: number;
  errors: string[];
  results: CompressionResult[];
  totalOriginalSize: number;
  totalCompressedSize: number;
}

export class ImageCompressor {
  private app: App;
  private settings: ImageCompressionSettings;
  private supportedFormats = [
    'jpg',
    'jpeg',
    'png',
    'gif',
    'bmp',
    'tiff',
    'webp'
  ];
  private progressCallback?: (progress: CompressionProgress) => void;
  private logger: Logger;

  constructor(app: App, settings: ImageCompressionSettings) {
    this.app = app;
    this.settings = settings;
    this.logger = new Logger({ logLevel: 'debug', writeLogsToFile: false });
    
    this.logger.debug(`ImageCompressor initialized with settings: quality=${settings.quality}, format=${settings.outputFormat}`);
  }

  setProgressCallback(callback: (progress: CompressionProgress) => void) {
    this.progressCallback = callback;
  }

    async compressAllImages(folder?: TFolder, onlyUnoptimized = true): Promise<CompressionProgress> {
    const progress: CompressionProgress = {
      total: 0,
      processed: 0,
      errors: [],
      results: [],
      totalOriginalSize: 0,
      totalCompressedSize: 0
    };

    let images: TFile[];
    
    if (folder) {
      // Process specific folder - get all images in folder
      images = await this.findAllImages(folder);
      new Notice(`🎯 Processing specific folder: ${folder.path}`);
    } else {
      // Process whole vault - only get images that are actually used in notes
      new Notice('🚀 Starting asset query process...');
      images = await this.findUsedImages();
      new Notice(`✨ Found ${images.length} used images`);
    }

    // Filter to only unoptimized images if requested
    if (onlyUnoptimized) {
      this.logger.debug('Filtering for images that need optimization...');
      const unoptimizedImages: TFile[] = [];
      
      for (const image of images) {
        const needsOptimization = await this.checkIfImageNeedsOptimization(image);
        if (needsOptimization.needs) {
          unoptimizedImages.push(image);
          this.logger.debug(`Needs optimization: ${image.name} - ${needsOptimization.reason}`);
        } else {
          this.logger.debug(`Already optimized: ${image.name} - ${needsOptimization.reason}`);
        }
      }
      
      images = unoptimizedImages;
      new Notice(`📊 ${images.length} images need optimization`);
    }
    
    progress.total = images.length;

    if (images.length === 0) {
      new Notice('🎉 No images need optimization - all are already optimized!');
      return progress;
    }

    new Notice(``);

    // Process images in batches for better performance
    this.logger.debug('Processing images for compression...');
    const batchSize = 3;
    for (let i = 0; i < images.length; i += batchSize) {
      const batch = images.slice(i, i + batchSize);
      this.logger.debug(`Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(images.length / batchSize)} (${batch.length} images)`);
      
      // Process batch concurrently for efficiency
      const batchPromises = batch.map(async (image, batchIndex) => {
        const globalIndex = i + batchIndex + 1;
        
        try {
          const result = await this.compressImage(image);
          progress.results.push(result);
          progress.totalOriginalSize += result.originalSize;
          progress.totalCompressedSize += result.compressedSize;
          
          if (result.skipped) {
            this.logger.debug(`Skipped ${image.name}: ${result.skipReason}`);
          } else {
            const savingsKB = (result.originalSize - result.compressedSize) / 1024;
            this.logger.info(`Compressed ${image.name}: ${(result.originalSize / 1024).toFixed(1)}KB → ${(result.compressedSize / 1024).toFixed(1)}KB (saved ${savingsKB.toFixed(1)}KB)`);
          }
          
          return { success: true, result };
        } catch (error) {
          const errorMsg = `Failed to compress ${image.path}: ${error instanceof Error ? error.message : String(error)}`;
          progress.errors.push(errorMsg);
          this.logger.error(errorMsg);
          return { success: false, error: errorMsg };
        }
      });

      await Promise.all(batchPromises);
      progress.processed += batch.length;
      
      const percentComplete = Math.round((progress.processed / progress.total) * 100);
      this.logger.info(`Progress: ${progress.processed}/${progress.total} images processed (${percentComplete}%)`);
      
      if (this.progressCallback) {
        this.progressCallback({ ...progress });
      }

      // Small delay between batches to prevent overwhelming the system
      if (i + batchSize < images.length) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    // Final summary
    const successful = progress.results.filter((r) => !r.skipped).length;
    const skipped = progress.results.filter((r) => r.skipped).length;
    const totalSaved = progress.results
      .filter((r) => !r.skipped)
      .reduce((sum, r) => sum + (r.originalSize - r.compressedSize), 0);
    
    this.logger.info('COMPRESSION COMPLETE!');
    this.logger.info('===================================');
    this.logger.info(`Successfully compressed: ${successful} images`);
    this.logger.info(`Skipped: ${skipped} images`);
    this.logger.info(`Errors: ${progress.errors.length}`);
    this.logger.info(`Total space saved: ${(totalSaved / 1024).toFixed(1)} KB`);
    this.logger.info('===================================');

    return progress;
  }

  async compressSpecificImages(images: TFile[]): Promise<CompressionProgress> {
    const progress: CompressionProgress = {
      total: images.length,
      processed: 0,
      errors: [],
      results: [],
      totalOriginalSize: 0,
      totalCompressedSize: 0
    };

    if (images.length === 0) {
      new Notice('📄 No images provided to compress');
      return progress;
    }

    new Notice(``);

    // Process images in batches for better performance
    this.logger.info('Processing specific images for compression...');
    const batchSize = 3;
    for (let i = 0; i < images.length; i += batchSize) {
      const batch = images.slice(i, i + batchSize);
      this.logger.debug(`Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(images.length / batchSize)} (${batch.length} images)`);
      
      // Process batch concurrently for efficiency
      const batchPromises = batch.map(async (image, batchIndex) => {
        const globalIndex = i + batchIndex + 1;
        this.logger.debug(`Compressing image ${globalIndex}/${images.length}: ${image.name}`);
        try {
          const result = await this.compressImage(image);
          progress.results.push(result);
          progress.totalOriginalSize += result.originalSize;
          progress.totalCompressedSize += result.compressedSize;
          
          if (result.skipped) {
            this.logger.debug(`Skipped ${image.name}: ${result.skipReason}`);
          } else {
            const savingsKB = (result.originalSize - result.compressedSize) / 1024;
            this.logger.info(`Compressed ${image.name}: ${(result.originalSize / 1024).toFixed(1)}KB → ${(result.compressedSize / 1024).toFixed(1)}KB (saved ${savingsKB.toFixed(1)}KB)`);
          }
          
          return { success: true, result };
        } catch (error) {
          const errorMsg = `Failed to compress ${image.path}: ${error instanceof Error ? error.message : String(error)}`;
          progress.errors.push(errorMsg);
          this.logger.error(errorMsg);
          return { success: false, error: errorMsg };
        }
      });

      await Promise.all(batchPromises);
      progress.processed += batch.length;
      
      const percentComplete = Math.round((progress.processed / progress.total) * 100);
      this.logger.info(`Progress: ${progress.processed}/${progress.total} images processed (${percentComplete}%)`);
      
      if (this.progressCallback) {
        this.progressCallback({ ...progress });
      }

      // Small delay between batches to prevent overwhelming the system
      if (i + batchSize < images.length) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    // Final summary
    const successful = progress.results.filter((r) => !r.skipped).length;
    const skipped = progress.results.filter((r) => r.skipped).length;
    const totalSaved = progress.results
      .filter((r) => !r.skipped)
      .reduce((sum, r) => sum + (r.originalSize - r.compressedSize), 0);
    
    this.logger.info('COMPRESSION COMPLETE!');
    this.logger.info('===================================');
    this.logger.info(`Successfully compressed: ${successful} images`);
    this.logger.info(`Skipped: ${skipped} images`);
    this.logger.info(`Errors: ${progress.errors.length}`);
    this.logger.info(`Total space saved: ${(totalSaved / 1024).toFixed(1)} KB`);
    this.logger.info('===================================');

    return progress;
  }

  async compressImage(file: TFile): Promise<CompressionResult> {
    const result: CompressionResult = {
      originalPath: file.path,
      compressedPath: file.path,
      originalSize: file.stat.size,
      compressedSize: file.stat.size,
      compressionRatio: 0,
      format: this.getFileExtension(file.path)
    };

    // Check if we should skip this image
    const skipCheck = await this.shouldSkipImage(file);
    if (skipCheck.skip) {
      result.skipped = true;
      result.skipReason = skipCheck.reason;
      return result;
    }

    // Backup original if enabled
    if (this.settings.preserveOriginals) {
      await this.backupOriginal(file);
    }

    // Step 1: First rename the file if format needs to change
    // This allows Obsidian to automatically update all references
    let currentFile = file;
    const targetExtension = this.getTargetExtension();
    const currentExtension = this.getFileExtension(file.path);

    if (targetExtension !== currentExtension) {
      const newPath = this.getOutputPath(file.path);
      
      try {
        await this.app.fileManager.renameFile(file, newPath);

        // Wait a moment for the file system to update
        await new Promise(resolve => setTimeout(resolve, 100));

        // Get the renamed file reference with retry logic
        let renamedFile = this.app.vault.getAbstractFileByPath(newPath);
        let retries = 0;
        while (!(renamedFile instanceof TFile) && retries < 5) {
          await new Promise(resolve => setTimeout(resolve, 50));
          renamedFile = this.app.vault.getAbstractFileByPath(newPath);
          retries++;
        }

        if (!(renamedFile instanceof TFile)) {
          throw new Error(`Failed to get renamed file reference after ${retries} retries. Path: ${newPath}`);
        }
        
        currentFile = renamedFile;
        result.compressedPath = newPath;
      } catch (error) {
        throw new Error(`Failed to rename file from ${file.path} to ${newPath}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    // Step 2: Now compress the actual image data with retry logic
    const compressionResult = await this.performCompressionWithRetry(currentFile);

    // Check if we actually got a smaller file
    const originalData = await this.app.vault.readBinary(file);
    if (compressionResult.data.byteLength >= originalData.byteLength) {
      // Compression didn't help or made it worse, mark as skipped
      result.skipped = true;
      result.skipReason = `Compression would not reduce size (${(originalData.byteLength / 1024).toFixed(1)}KB → ${(compressionResult.data.byteLength / 1024).toFixed(1)}KB)`;
      result.compressedSize = result.originalSize;
      result.compressionRatio = 0;
      result.qualityUsed = compressionResult.quality;
      result.attemptsUsed = compressionResult.attempts;
      
      // If we renamed the file but compression failed, rename it back
      if (targetExtension !== currentExtension) {
        await this.app.fileManager.renameFile(currentFile, file.path);
        result.compressedPath = file.path;
      }
      
      return result;
    }

    // Write compressed data to the file
    await this.app.vault.adapter.writeBinary(currentFile.path, compressionResult.data);

    // Update result
    result.compressedSize = compressionResult.data.byteLength;
    result.compressionRatio =
      ((result.originalSize - result.compressedSize) / result.originalSize) *
      100;
    result.qualityUsed = compressionResult.quality;
    result.attemptsUsed = compressionResult.attempts;

    return result;
  }

  private async checkIfImageNeedsOptimization(file: TFile): Promise<{ needs: boolean; reason: string }> {
    const ext = this.getFileExtension(file.path).toLowerCase();
    const fileSizeKB = file.stat.size / 1024;
    const dimensions = await this.getImageDimensions(file);
    
    const targetExtension = this.getTargetExtension();
    const exceedsFileSize = fileSizeKB > this.settings.maxFileSizeKB;
    const needsResizing = dimensions ? 
      (dimensions.width > this.settings.maxWidth || dimensions.height > this.settings.maxHeight) : 
      false;

    // Check if format conversion is needed
    if (this.settings.outputFormat !== 'auto' && ext !== targetExtension) {
      return {
        needs: true,
        reason: `Format conversion needed: ${ext} → ${targetExtension}`
      };
    }
    
    // Check if file size is too large
    if (exceedsFileSize) {
      return {
        needs: true,
        reason: `File size too large: ${fileSizeKB.toFixed(1)}KB > ${this.settings.maxFileSizeKB}KB`
      };
    }
    
    // Check if dimensions are too large
    if (needsResizing && dimensions) {
      return {
        needs: true,
        reason: `Dimensions too large: ${dimensions.width}×${dimensions.height} > ${this.settings.maxWidth}×${this.settings.maxHeight}`
      };
    }
    
    // Check if it's in skip formats but still could benefit from optimization
    if (this.settings.skipFormats.includes(ext) && (exceedsFileSize || needsResizing)) {
      return {
        needs: true,
        reason: 'In skip list but exceeds size/dimension limits'
      };
    }

    // Already optimized
    return {
      needs: false,
      reason: 'Already optimized'
    };
  }

  private async findUsedImages(): Promise<TFile[]> {
    const usedImages: TFile[] = [];
    this.logger.debug('Getting all markdown files...');
    
    const allFiles = this.app.vault.getMarkdownFiles();
    this.logger.debug(`Found ${allFiles.length} markdown files in vault`);
    
    this.logger.debug('Processing each file for embeds and links...');
    const allAssets: string[] = [];
    
    for (let i = 0; i < allFiles.length; i++) {
      const file = allFiles[i];
      this.logger.debug(`Processing file ${i + 1}/${allFiles.length}: ${file.name}`);
      
      const cache = this.app.metadataCache.getFileCache(file);
      if (!cache) continue;

      // Extract embeds
      const embeds = cache.embeds || [];
      this.logger.debug(`Found ${embeds.length} embeds in ${file.name}`);
      
      embeds.forEach((embed, embedIndex) => {
        const assetPath = embed.link;
        
        allAssets.push(assetPath);
      });

      // Extract asset links (links with file extensions)
      const links = cache.links || [];
      const assetLinks = links.filter(link => {
        const linkPath = link.link;
        return /\.[a-zA-Z0-9]+(\|.*)?$/.test(linkPath);
      });
      
      
      
      assetLinks.forEach((link, linkIndex) => {
        const linkPath = link.link.split('|')[0]; // Remove display text
        
        allAssets.push(linkPath);
      });
    }

    
    this.logger.debug('🧹 Step 4: Deduplicating assets...');
    
    const uniqueAssets = [...new Set(allAssets)];
    const duplicatesRemoved = allAssets.length - uniqueAssets.length;
    
    
    
    this.logger.debug('📝 Step 5: Filtering for image files...');
    
    for (const assetPath of uniqueAssets) {
      // Try to resolve the asset path to a file
      const file = this.app.metadataCache.getFirstLinkpathDest(assetPath, '');
      
      if (file instanceof TFile && this.isImageFile(file)) {
        // Skip if it's in the backup folder
        const backupPath = normalizePath(this.settings.originalBackupPath);
        if (!file.path.startsWith(backupPath + '/') && file.path !== backupPath) {
          usedImages.push(file);
        }
      }
    }

    
    return usedImages;
  }

  private async findAllImages(folder?: TFolder): Promise<TFile[]> {
    const images: TFile[] = [];
    const searchFolder = folder || this.app.vault.getRoot();
    const backupPath = normalizePath(this.settings.originalBackupPath);

    const searchRecursively = (currentFolder: TFolder) => {
      // Skip the backup folder entirely to avoid processing backed up originals
      if (currentFolder.path === backupPath || currentFolder.path.startsWith(backupPath + '/')) {
        return;
      }

      for (const child of currentFolder.children) {
        if (child instanceof TFile && this.isImageFile(child)) {
          images.push(child);
        } else if (child instanceof TFolder) {
          searchRecursively(child);
        }
      }
    };

    searchRecursively(searchFolder);
    return images;
  }

  private isImageFile(file: TFile): boolean {
    const ext = this.getFileExtension(file.path).toLowerCase();
    return this.supportedFormats.includes(ext);
  }

  private getFileExtension(path: string): string {
    const match = path.match(/\.([^.]+)$/);
    return match ? match[1].toLowerCase() : '';
  }

  private getTargetExtension(): string {
    if (this.settings.outputFormat === 'auto') {
      return 'jpg'; // Default when auto is selected
    }
    return this.settings.outputFormat === 'jpeg'
      ? 'jpg'
      : this.settings.outputFormat;
  }


  private async shouldSkipImage(
    file: TFile
  ): Promise<{ skip: boolean; reason?: string }> {
    const ext = this.getFileExtension(file.path);
    const targetExt = this.getTargetExtension();
    const fileSizeKB = file.stat.size / 1024;

    // Get image dimensions to check if it needs resizing
    const imageDimensions = await this.getImageDimensions(file);
    if (!imageDimensions) {
      return { skip: false }; // If we can't get dimensions, process anyway
    }

    const needsResizing =
      imageDimensions.width > this.settings.maxWidth ||
      imageDimensions.height > this.settings.maxHeight;
    const exceedsFileSize = fileSizeKB > this.settings.maxFileSizeKB;

    // Skip if format is in skip list AND image doesn't need resizing AND file size is OK
    if (
      this.settings.skipFormats.includes(ext) &&
      !needsResizing &&
      !exceedsFileSize
    ) {
      return {
        skip: true,
        reason: `Format ${ext} is in skip list, within size limits, and file size OK`
      };
    }

    // If already in target format, check if we need to do anything
    if (
      (ext === targetExt ||
        (this.settings.outputFormat === 'auto' && ext === 'jpg')) &&
      !needsResizing &&
      !exceedsFileSize
    ) {
      return {
        skip: true,
        reason: `Already in target format (${ext}), within size limits, and file size OK`
      };
    }

    // Special handling for already highly compressed formats
    // If file is already WebP and quite small, skip unless it really needs resizing or exceeds file size
    if (ext === 'webp' && fileSizeKB < 200 && !needsResizing && !exceedsFileSize) {
      return {
        skip: true,
        reason: `WebP file already well compressed (${fileSizeKB.toFixed(1)}KB) and within all limits`
      };
    }

    // For WebP conversion, be more lenient - only skip very small files that don't need resizing
    if (ext === 'jpg' && targetExt === 'webp' && fileSizeKB < 50 && !needsResizing && !exceedsFileSize) {
      return {
        skip: true,
        reason: `Very small JPEG (${fileSizeKB.toFixed(1)}KB) unlikely to benefit from WebP conversion`
      };
    }

    return { skip: false };
  }

  private async getImageDimensions(
    file: TFile
  ): Promise<{ width: number; height: number } | null> {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        resolve({ width: img.width, height: img.height });
      };
      img.onerror = () => {
        resolve(null);
      };

      // Read file and create object URL
      this.app.vault
        .readBinary(file)
        .then((data) => {
          const blob = new Blob([data]);
          img.src = URL.createObjectURL(blob);
        })
        .catch(() => {
          resolve(null);
        });
    });
  }

  private async backupOriginal(file: TFile): Promise<void> {
    const backupDir = normalizePath(this.settings.originalBackupPath);

    // Ensure backup directory exists
    try {
      if (!(await this.app.vault.adapter.exists(backupDir))) {
        await this.app.vault.createFolder(backupDir);
      }
    } catch (error) {
      // Ignore "folder already exists" errors from concurrent operations
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (!errorMessage.includes('already exists') && !errorMessage.includes('Folder already exists')) {
        throw error;
      }
    }

    // Create backup path preserving directory structure
    const relativePath = file.path;
    const backupPath = normalizePath(`${backupDir}/${relativePath}`);

    // Ensure subdirectories exist
    const backupDirPath = backupPath.substring(0, backupPath.lastIndexOf('/'));
    if (
      backupDirPath !== backupDir &&
      !(await this.app.vault.adapter.exists(backupDirPath))
    ) {
      await this.createFolderRecursive(backupDirPath);
    }

    // Copy original to backup location
    const data = await this.app.vault.readBinary(file);
    await this.app.vault.adapter.writeBinary(backupPath, data);
  }

  private async createFolderRecursive(path: string): Promise<void> {
    const parts = path.split('/');
    let currentPath = '';

    for (const part of parts) {
      if (part) {
        currentPath = currentPath ? `${currentPath}/${part}` : part;
        if (!(await this.app.vault.adapter.exists(currentPath))) {
          try {
            await this.app.vault.createFolder(currentPath);
          } catch (error) {
            // Ignore "folder already exists" errors from concurrent operations
            const errorMessage = error instanceof Error ? error.message : String(error);
            if (!errorMessage.includes('already exists') && !errorMessage.includes('Folder already exists')) {
              throw error;
            }
          }
        }
      }
    }
  }

  private async performCompressionWithRetry(file: TFile): Promise<{data: ArrayBuffer, quality: number, attempts: number}> {
    const maxRetries = 20; // Allow many attempts to hit target
    const targetSizeKB = this.settings.maxFileSizeKB;
    const originalSizeKB = file.stat.size / 1024;
    const outputFormat = this.getTargetExtension();
    const currentFormat = this.getFileExtension(file.path);
    
    // For WebP conversion, start with the user's quality setting
    let currentQuality = this.settings.quality;
    if (outputFormat === 'webp' && currentFormat !== 'webp') {
      // Start with user's quality for WebP, only reduce if needed
      currentQuality = this.settings.quality;
    }
    
    let bestResult: ArrayBuffer | null = null;
    let bestSize = Infinity;
    let bestQuality = currentQuality;
    let attempts = 0;
    
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      attempts++;
      const compressedData = await this.performCompression(file, currentQuality);
      const compressedSizeKB = compressedData.byteLength / 1024;
      
      // Keep track of the best result that's smaller than original
      if (compressedSizeKB < originalSizeKB && compressedSizeKB < bestSize) {
        bestResult = compressedData;
        bestSize = compressedSizeKB;
        bestQuality = currentQuality;
      }
      
      // If we've achieved both goals (smaller than original AND under target), we're done
      if (compressedSizeKB < originalSizeKB && compressedSizeKB <= targetSizeKB) {
        return {data: compressedData, quality: currentQuality, attempts};
      }
      
      // If we're still larger than original, reduce quality more aggressively
      if (compressedSizeKB >= originalSizeKB) {
        currentQuality = Math.max(50, currentQuality - 10); // Simple 10% reduction
      } 
      // If we're smaller than original but still over target, calculate quality reduction
      else if (compressedSizeKB > targetSizeKB) {
        const overagePercent = (compressedSizeKB - targetSizeKB) / targetSizeKB * 100;
        
        // Formula: quality_reduction = (overage_percent * overage_multiplier) + (attempt_number * attempt_factor)
        // These are tunable parameters we can adjust based on real examples
        const overageMultiplier = 0.7;  // How aggressive to be based on overage (tunable)
        const attemptFactor = 3;        // Additional reduction per attempt (tunable)
        const minReduction = 2;         // Minimum reduction per attempt (tunable)
        
        const overageReduction = overagePercent * overageMultiplier;
        const attemptReduction = attempt * attemptFactor;
        const totalReduction = Math.max(minReduction, overageReduction + attemptReduction);
        
        const newQuality = Math.round(currentQuality - totalReduction);
        
        this.logger.debug(`Attempt ${attempt + 1}: ${compressedSizeKB.toFixed(1)}KB (target: ${targetSizeKB}KB, ${overagePercent.toFixed(1)}% over)`);
        this.logger.debug(`  Formula: ${overagePercent.toFixed(1)}% * ${overageMultiplier} + ${attempt} * ${attemptFactor} = ${totalReduction.toFixed(1)}% reduction`);
        this.logger.debug(`  Quality: ${currentQuality}% → ${newQuality}%`);
        
        currentQuality = Math.max(65, newQuality);
      }
      // If we're at or under target, we're done
      else {
        return {data: compressedData, quality: currentQuality, attempts};
      }
      
      // Safety check - don't go too low 
      if (currentQuality < 65) {
        this.logger.debug(`Reached minimum quality threshold (65%) for ${file.path}, accepting current result`);
        break;
      }
    }
    
    // Return the best result if we found one that's smaller than original
    if (bestResult) {
      const targetInfo = bestSize <= targetSizeKB 
        ? "✅ target achieved" 
        : `⚠️ over target by ${((bestSize - targetSizeKB) / targetSizeKB * 100).toFixed(1)}%`;
      this.logger.debug(`Final result for ${file.path}: ${originalSizeKB.toFixed(1)}KB → ${bestSize.toFixed(1)}KB at quality ${bestQuality}% (${targetInfo})`);
      return {data: bestResult, quality: bestQuality, attempts};
    }
    
    // Final fallback: if we couldn't make it smaller, return original data
    this.logger.warn(`Could not compress ${file.path} to be smaller than original (${originalSizeKB.toFixed(1)}KB), keeping original`);
    const originalData = await this.app.vault.readBinary(file);
    return {data: originalData, quality: this.settings.quality, attempts};
  }

  private async performCompression(file: TFile, overrideQuality?: number): Promise<ArrayBuffer> {
    // Always read the original image data for each attempt to ensure best quality
    const imageData = await this.app.vault.readBinary(file);
    const fileSizeKB = file.stat.size / 1024;

    // Create a canvas for image processing
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = async () => {
        try {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');

          if (!ctx) {
            reject(new Error('Failed to get canvas context'));
            return;
          }

          // Check if we need resizing
          const needsResizing =
            img.width > this.settings.maxWidth ||
            img.height > this.settings.maxHeight;
          const exceedsFileSize = fileSizeKB > this.settings.maxFileSizeKB;

          // Calculate new dimensions
          const { width, height } = needsResizing
            ? this.calculateDimensions(img.width, img.height)
            : { width: img.width, height: img.height };

          canvas.width = width;
          canvas.height = height;

          // Draw image to canvas
          ctx.drawImage(img, 0, 0, width, height);

          // Determine quality based on file size and whether we're resizing
          let quality: number;
          if (overrideQuality !== undefined) {
            // Use override quality from retry logic
            quality = overrideQuality / 100;
          } else if (needsResizing && exceedsFileSize) {
            // Both resizing and quality reduction needed
            quality = this.settings.quality / 100;
          } else if (needsResizing && !exceedsFileSize) {
            // Only resizing needed, keep high quality
            quality = 0.95;
          } else if (!needsResizing && exceedsFileSize) {
            // Only quality reduction needed
            quality = this.settings.quality / 100;
          } else {
            // Neither needed (shouldn't reach here due to skip check, but just in case)
            quality = 0.95;
          }

          // For already compressed formats like JPEG, use more conservative quality
          // to avoid cases where compression increases file size
          const currentExt = this.getFileExtension(file.path);
          if ((currentExt === 'jpg' || currentExt === 'jpeg') && !exceedsFileSize && !needsResizing) {
            quality = Math.min(quality, 0.85); // Be more conservative with already compressed JPEGs
          }

          // Convert to blob with compression
          const outputFormat = this.getOutputFormat(file.path);

          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error('Failed to compress image'));
                return;
              }

              blob.arrayBuffer().then(resolve).catch(reject);
            },
            outputFormat,
            quality
          );
        } catch (error) {
          reject(error);
        }
      };

      img.onerror = () => reject(new Error('Failed to load image'));

      // Convert ArrayBuffer to blob URL
      const blob = new Blob([imageData]);
      const objectUrl = URL.createObjectURL(blob);
      img.src = objectUrl;
      
      // Clean up object URL after processing
      setTimeout(() => URL.revokeObjectURL(objectUrl), 5000);
    });
  }

  private calculateDimensions(
    originalWidth: number,
    originalHeight: number
  ): { width: number; height: number } {
    let { width, height } = { width: originalWidth, height: originalHeight };

    // Check if we need to resize
    if (width > this.settings.maxWidth || height > this.settings.maxHeight) {
      const widthRatio = this.settings.maxWidth / width;
      const heightRatio = this.settings.maxHeight / height;
      const ratio = Math.min(widthRatio, heightRatio);

      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    return { width, height };
  }

  private getOutputFormat(inputPath: string): string {
    if (this.settings.outputFormat === 'auto') {
      const ext = this.getFileExtension(inputPath);
      return ext === 'png' ? 'image/png' : 'image/jpeg';
    }

    switch (this.settings.outputFormat) {
      case 'webp':
        return 'image/webp';
      case 'jpeg':
        return 'image/jpeg';
      case 'png':
        return 'image/png';
      default:
        return 'image/jpeg';
    }
  }

  private getOutputPath(inputPath: string): string {
    if (this.settings.outputFormat === 'auto') {
      return inputPath; // Keep same path
    }

    const basePath = inputPath.replace(/\.[^.]+$/, '');
    const ext =
      this.settings.outputFormat === 'jpeg'
        ? 'jpg'
        : this.settings.outputFormat;
    return `${basePath}.${ext}`;
  }

  async compressImageFile(filePath: string): Promise<CompressionResult | null> {
    const file = this.app.vault.getAbstractFileByPath(filePath);
    if (!(file instanceof TFile) || !this.isImageFile(file)) {
      return null;
    }

    return await this.compressImage(file);
  }
}
