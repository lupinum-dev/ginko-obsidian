// src/frameworks/ginko/types.ts

import type { Result } from 'neverthrow';
import type { GinkoError } from './errors';
import type { GinkoState } from './ginkoState';

/**
 * Defines the types of raw events received from the underlying system (e.g., file watcher).
 */
export type RawEventType = 'create' | 'modify' | 'delete' | 'rename';

/**
 * Represents a raw file event detected by the system.
 */
export interface RawGinkoEvent {
  type: RawEventType;
  /** Information about the file involved in the event. */
  file: {
    /** The current path of the file relative to the vault root. */
    path: string;
    /** The previous path of the file (only relevant for 'rename' events). */
    oldPath?: string;
  };
}

/**
 * Interface defining the required operations for interacting with the vault storage.
 * This allows mocking or swapping the underlying file system access.
 */
export interface Vault {
  /**
   * Reads the content of a file from the vault.
   * @param path - The path of the file relative to the vault root.
   * @returns A promise resolving with the file content as a string.
   */
  read: (path: string) => Promise<string>;
}

/**
 * Interface defining the operations for managing the framework's state.
 */
export interface StateManager {
  /**
   * Retrieves the current snapshot of the Ginko framework state.
   * @returns A Result containing the GinkoState on success, or a GinkoError on failure.
   */
  getFrameworkState: () => Result<GinkoState, GinkoError>;
}

/**
 * Configuration settings for the Ginko transformer and potentially downstream generators.
 */
export interface GinkoSettings {
  /** The root path where transformed content will be placed (e.g., 'public'). */
  targetRootPath: string;
  /** The base path for generated content files relative to targetRootPath (e.g., 'content'). */
  ginkoContentPath: string; // <<< ADDED for content path generation
  /** The public base path for assets in the final output (e.g., '/'). */
  ginkoPublicPath: string;
  /** The path relative to `ginkoPublicPath` where assets will be stored (e.g., '_assets/'). */
  ginkoAssetsPath: string;
  /** The minimum number of digits for numerical prefixes in filenames (e.g., 3 means '1' becomes '001'). */
  numberalPrefixBase: number;
  /** Whether to include IDs from colocation folders in the clean path. */
  colocationFolderIds?: boolean;
  /** Internationalization settings. */
  i18n: {
    /** Whether multiple locales are supported. */
    multipleLocales: boolean;
    /** The default locale identifier (e.g., 'en'). */
    defaultLocale: string;
    /** An array of supported locale identifiers (e.g., ['en', 'de']). */
    locales: string[];
  };
  /** Syntax used to mark an image as the page thumbnail (e.g., '#hero'). */
  thumbnailImageSyntax?: string;
  /** Configuration for content collections and their path overrides */
  contentCollections?: {
    [key: string]: {
      pathOverride: {
        default: string;
        [locale: string]: string;
      };
    };
  };
  /** Whether to only copy files with published: true in frontmatter */
  onlyPublishedFiles?: boolean;
}

/**
 * Represents an action to be taken on an asset reference.
 * - `create`: The asset needs to be created/copied to the public directory.
 * - `update`: An existing asset has a new reference added (or a reference moved during rename).
 * - `delete`: The last reference to this asset was removed, so it can be deleted.
 * - `skip`: The asset exists and the reference already exists; no action needed for this specific reference.
 */
export type AssetFileAction = 'deploy' | 'delete' | 'skip';
export type AssetStateAction = 'register' | 'unregister' | 'rename' | 'skip';

/**
 * Describes a reference to an asset (like an image) found within content.
 */
export interface AssetReference {
  /** A unique identifier for the asset (typically derived from its source path). */
  id: string;
  /** The target path where the asset should reside in the public output directory. */
  path: string;
  /** The action required for this asset based on the event type and state. */
  fileAction: AssetFileAction;
  /** The action required for this asset based on the event type and state. */
  stateAction: AssetStateAction;
  /** The original path of the asset as referenced in the content (only for create and modify actions). */
  originalPath?: string;
  /** Metadata about the asset, such as dimensions for images */
  metadata?: {
    width?: number;
    height?: number;
  };
}

/**
 * Maps directory paths to meta slugs info for that directory.
 * Each value contains the sourcePath of the _meta.md and the full slugs object.
 */
export type EffectiveMetaSlugs = {
  [directoryPath: string]: {
    sourcePath: string;
    slug: Record<string, string>;
  };
};

/**
 * Represents information about a note affected by a meta file change.
 */
export interface AffectedNoteInfo {
  sourcePath: string;
  targetPath: string;
}

/**
 * Represents information about a navigation file affected by a meta file change.
 */
export interface AffectedNavigationFileInfo {
  sourcePath: string; // The _meta.md file defining this nav entry
  targetPath: string; // The target .navigation.json path
  locale: string; // The locale for this navigation file
}

/**
 * Base structure for the payload of a transformed event.
 * Specific event types will extend this.
 */
type TransformedPayloadBase = {};

/**
 * Payload for 'create' or 'modify' events concerning regular content files.
 */
export interface TransformedContentPayload extends TransformedPayloadBase {
  /** The processed, cleaned path intended for the target structure. */
  cleanPath: string;
 /** Key-value pairs extracted from the frontmatter. */
 metadata: Record<string, any>;
  /** The main markdown content, with asset paths transformed. */
  content: string;
  /** Number of lines (including delimiters) removed with the frontmatter. */
  frontmatterLineOffset?: number;
  /** Raw prefix (frontmatter + trailing newline) before the main content. */
  frontmatterPrefix?: string;
  /** The locale determined for this file (undefined if i18n.multipleLocales is false). */
  locale?: string;
  /** List of assets referenced by this content and the required action. */
  assetReferences?: AssetReference[];
  /** Object of effective meta slugss inherited from parent _meta.md files. */
  effectiveMetaSlugs?: EffectiveMetaSlugs;
}

/**
 * Payload for 'delete' events concerning regular content files.
 */
export interface TransformedDeletePayload extends TransformedPayloadBase {
  /** The calculated target path that should be deleted in the output structure. */
  targetPathToDelete: string | null; // Null if not found in state map
  /** List of assets referenced by the deleted file and the required action (likely 'delete' or 'skip'). */
  assetReferences?: AssetReference[];
  /** The locale determined for this file (undefined if i18n.multipleLocales is false). */
  locale?: string;
}

/**
 * Payload for 'rename' events concerning regular content files.
 */
export interface TransformedRenamePayload extends TransformedContentPayload {
  // Inherits content fields
  /** The previous target path of the file before renaming. */
  oldTargetPath: string | null; // Null if not found in state map
}

/**
 * Payload for events concerning meta files (_meta.md).
 */
export interface TransformedMetaPayload extends TransformedPayloadBase {
  /** Indicates this payload is for a meta file event. */
  type: 'meta';
  /** Information about the meta file's content AFTER the change (for create, modify, rename). */
  newMetaInfo?: {
    slug: Record<string, string>;
    properties?: Record<string, any>;
  }; // For create, modify
  /** Information about the meta file's content BEFORE the change (for modify). */
  oldMetaInfo?: {
    slug: Record<string, string>;
    properties?: Record<string, any>;
  }; // For modify
  /** Information about the meta file's content that was removed (for delete). */
  removedMetaInfo?: {
    slug: Record<string, string>;
    properties?: Record<string, any>;
  }; // For delete
  /** Information about the meta file's content AFTER the rename operation. Includes the *new* folder path. */
  MetaInfo?: {
    folder: string;
    slug: Record<string, string>;
    properties?: Record<string, any>;
  }; // For rename
  /** List of notes potentially affected by this meta file change (within the new path for rename). */
  affectedNotes?: AffectedNoteInfo[];
  /** List of navigation files potentially affected by this meta file change (within the new path for rename). */
  affectedNavigationFiles?: AffectedNavigationFileInfo[];
  /** List of notes affected by the meta file at its OLD location (for rename). */
  oldAffectedNotes?: AffectedNoteInfo[];
  /** List of navigation files affected by the meta file at its OLD location (for rename). */
  oldNavigationFiles?: AffectedNavigationFileInfo[];
  /** Object of effective meta slugs inherited from parent and child _meta.md files. */
  effectiveMetaSlugs?: EffectiveMetaSlugs;
}

/**
 * Represents a successfully transformed Ginko event, ready for downstream processing.
 */
export interface TransformedGinkoEvent {
  /** The type of the original raw event ('create', 'modify', 'delete', 'rename'). */
  type: RawEventType;
  /** The source path of the file in the vault that triggered the event. */
  vaultPath: string;
  /** The previous source path (only for 'rename' events). */
  oldVaultPath?: string;
  /** The raw content of the file as read from the vault (for 'create', 'modify', 'rename'). */
  rawContent?: string;
  /** For meta file events, the path of the folder this _meta.md file belongs to. Added top-level for create/modify/delete based on tests. */
  metaFolder?: string;
  /** The structured payload containing the processed information relevant to the event type. */
  payload:
    | TransformedContentPayload
    | TransformedDeletePayload
    | TransformedRenamePayload
    | TransformedMetaPayload;
}
