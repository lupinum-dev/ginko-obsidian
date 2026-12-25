// frameworks/ginko/types.ts

/**
 * Configuration settings specific to the Ginko framework.
 */
export interface GinkoSettings {
  /** The root path where transformed content will be placed. */
  targetRootPath: string;
  /** The base path for generated content files relative to targetRootPath. */
  ginkoContentPath: string;
  /** The public base path for assets in the final output. */
  ginkoPublicPath: string;
  /** The path relative to ginkoPublicPath where assets will be stored. */
  ginkoAssetsPath: string;
  /** The minimum number of digits for numerical prefixes in filenames. */
  numberalPrefixBase: number;
  /** Whether to include IDs from colocation folders in the clean path. */
  colocationFolderIds?: boolean;
  /** List of folder patterns that should be ignored when processing events. */
  ignoredFolders?: string[];
  // Note: i18n settings have been moved to core settings
}

/**
 * Represents information about meta file slugs.
 */
export interface MetaSlugInfo {
  /** The source path of the meta file. */
  sourcePath: string;
  /** Slugs for different locales. */
  slug: Record<string, string>;
}

/**
 * Maps directory paths to meta slug info for that directory.
 */
export type EffectiveMetaSlugs = {
  [directoryPath: string]: MetaSlugInfo;
};

/**
 * Represents an action to be taken on an asset reference.
 */
export type AssetFileAction = 'deploy' | 'delete' | 'skip';
export type AssetStateAction = 'register' | 'unregister' | 'rename' | 'skip';

/**
 * Describes a reference to an asset found within content.
 */
export interface AssetReference {
  /** A unique identifier for the asset. */
  id: string;
  /** The target path where the asset should reside. */
  path: string;
  /** The action required for this asset's file. */
  fileAction: AssetFileAction;
  /** The action required for this asset's state. */
  stateAction: AssetStateAction;
  /** The original path of the asset as referenced in the content. */
  originalPath?: string;
  /** Metadata about the asset, such as dimensions for images */
  metadata?: {
    width?: number;
    height?: number;
  };
}

/**
 * Information about a note affected by a meta file change.
 */
export interface AffectedNoteInfo {
  /** The source path of the note. */
  sourcePath: string;
  /** The target path of the note. */
  targetPath: string;
}

/**
 * Information about a navigation file affected by a meta file change.
 */
export interface AffectedNavigationFileInfo {
  /** The source meta file defining this nav entry. */
  sourcePath: string;
  /** The target navigation file path. */
  targetPath: string;
  /** The locale for this navigation file. */
  locale: string;
}

/**
 * Payload for delete events.
 */
export interface TransformedDeletePayload {
  /** The target path to delete. */
  targetPathToDelete: string | null;
  /** List of assets referenced by the deleted file. */
  assetReferences?: AssetReference[];
  /** The locale of the file. */
  locale?: string;
}

/**
 * Payload for content events (create/modify).
 */
export interface TransformedContentPayload {
  /** The processed, cleaned path. */
  cleanPath: string;
  /** Metadata extracted from frontmatter. */
  metadata: Record<string, any>;
  /** The main content. */
  content: string;
  /** The locale of the file. */
  locale?: string;
  /** List of assets referenced by this content. */
  assetReferences?: AssetReference[];
  /** Object of effective meta slugs. */
  effectiveMetaSlugs?: EffectiveMetaSlugs;
}

/**
 * Payload for rename events.
 */
export interface TransformedRenamePayload extends TransformedContentPayload {
  /** The previous target path of the file. */
  oldTargetPath: string | null;
}

/**
 * Payload for meta file events.
 */
export interface TransformedMetaPayload {
  /** Indicates this payload is for a meta file. */
  type: 'meta';
  /** Info about the meta file's content AFTER the change. */
  newMetaInfo?: {
    slug: Record<string, string>;
    properties?: Record<string, any>;
  };
  /** Info about the meta file's content BEFORE the change. */
  oldMetaInfo?: {
    slug: Record<string, string>;
    properties?: Record<string, any>;
  };
  /** Info about the meta file's content that was removed. */
  removedMetaInfo?: {
    slug: Record<string, string>;
    properties?: Record<string, any>;
  };
  /** Object of effective meta slugs. */
  effectiveMetaSlugs?: EffectiveMetaSlugs;
  /** List of notes affected by this meta file change. */
  affectedNotes?: AffectedNoteInfo[];
  /** List of navigation files affected by this meta file change. */
  affectedNavigationFiles?: AffectedNavigationFileInfo[];
}

/**
 * Represents a transformed Ginko event.
 */
export interface TransformedGinkoEvent {
  /** The type of the event. */
  type: 'create' | 'modify' | 'delete' | 'rename';
  /** The source path of the file in the vault. */
  vaultPath: string;
  /** The previous source path (only for 'rename' events). */
  oldVaultPath?: string;
  /** The raw content of the file. */
  rawContent?: string;
  /** For meta file events, the path of the folder. */
  metaFolder?: string;
  /** The structured payload. */
  payload:
    | TransformedContentPayload
    | TransformedDeletePayload
    | TransformedRenamePayload
    | TransformedMetaPayload;
}
