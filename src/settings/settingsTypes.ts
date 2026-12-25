/**
 * Settings for the Ginko Web UI interface component.
 * This is a subset of the main GinkoSettings used specifically for the web UI components.
 */
export interface GinkoWebSettings {
  /**
   * Language configuration for the application.
   */
  languages: {
    /**
     * The primary language code (ISO code).
     */
    mainLanguage: string;

    /**
     * Additional supported language codes (ISO codes).
     */
    secondaryLanguages: string[];
  };

  /**
   * Internationalization configuration from GinkoSettings.
   */
  i18n?: {
    /**
     * Whether multiple locales are supported.
     */
    multipleLocales: boolean;

    /**
     * The default locale identifier.
     */
    defaultLocale: string;

    /**
     * An array of supported locale identifiers.
     */
    locales: string[];
  };

  /**
   * The minimum number of digits for numerical prefixes in filenames.
   */
  numberalPrefixBase?: number;

  /**
   * Whether to include IDs from colocation folders in the clean path.
   */
  colocationFolderIds?: boolean;
}

export interface ImageCompressionSettings {
  enabled: boolean;
  outputFormat: 'webp' | 'jpeg' | 'png' | 'auto';
  quality: number;
  maxWidth: number;
  maxHeight: number;
  maxFileSizeKB: number;
  preserveOriginals: boolean;
  originalBackupPath: string;
  skipFormats: string[];
  compressionLevel: number;
  generateMarkdownReport: boolean;
  reportFilenamePattern: string;
}

export const DEFAULT_IMAGE_COMPRESSION_SETTINGS: ImageCompressionSettings = {
  enabled: true,
  outputFormat: 'webp',
  quality: 80,
  maxWidth: 1920,
  maxHeight: 1080,
  maxFileSizeKB: 700,
  preserveOriginals: true,
  originalBackupPath: '_originals',
  skipFormats: [],
  compressionLevel: 6,
  generateMarkdownReport: true,
  reportFilenamePattern: 'image-compression-report-{{timestamp}}'
};
