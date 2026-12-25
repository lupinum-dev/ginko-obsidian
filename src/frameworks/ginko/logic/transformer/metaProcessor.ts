// src/frameworks/ginko/transformer/metaProcessor.ts

import type { GinkoState } from '../ginkoState';
import type {
  EffectiveMetaSlugs,
  GinkoSettings,
  RawGinkoEvent,
  TransformedGinkoEvent
} from '../types';
import { parseMetaContent } from '../utils/content';
import { getDirectoryPath } from '../utils/path';
import { findAffectedNavigationFiles, findAffectedNotes } from './metaUtils';

/**
 * Partial meta information that can be used for updates
 */
interface MetaInfoData {
  /** The slugs in different languages */
  slug?: Record<string, string>;
  /** Order of sections in the content */
  sectionOrder?: string[];
  /** Custom metadata properties defined by the user */
  customMetadata?: Record<string, unknown>;
  /** Locale of the content */
  locale?: string;
}

/**
 * Payload structure for meta information
 */
interface MetaInfoPayload {
  /** The path to the meta file */
  path: string;
  /** The meta information data */
  data: MetaInfoData;
}

/**
 * Creates a meta info payload from raw data
 */
export function createMetaInfoPayload(
  path: string,
  data: MetaInfoData
): MetaInfoPayload {
  return {
    path,
    data
  };
}

/**
 * Transform a create event for a meta file
 */
export async function transformMetaCreate(
  event: RawGinkoEvent,
  content: string,
  state: GinkoState,
  settings: GinkoSettings,
  vault?: any
): Promise<TransformedGinkoEvent> {
  const filePath = event.file.path;
  const folderPath = getDirectoryPath(filePath);

  // Parse meta content
  const { slug, properties } = parseMetaContent(content);

  // Find affected notes and navigation files
  const affectedNotes = findAffectedNotes(folderPath, state);
  const affectedNavigationFiles = findAffectedNavigationFiles(
    folderPath,
    state
  );

  // Build effective meta slugs
  const effectiveMetaSlugs: EffectiveMetaSlugs = {};
  const parentFolderPath = getDirectoryPath(folderPath);
  const parentMeta = state.registeredMeta[parentFolderPath];
  if (parentMeta?.slug) {
    effectiveMetaSlugs[parentFolderPath] = {
      sourcePath: parentMeta.sourcePath,
      slug: { ...parentMeta.slug }
    };
  }

  return {
    type: 'create',
    vaultPath: filePath,
    metaFolder: folderPath,
    rawContent: content,
    payload: {
      type: 'meta',
      newMetaInfo: {
        slug,
        properties
      },
      effectiveMetaSlugs,
      affectedNotes,
      affectedNavigationFiles
    }
  };
}

/**
 * Transform a modify event for a meta file
 */
export async function transformMetaModify(
  event: RawGinkoEvent,
  content: string,
  state: GinkoState,
  settings: GinkoSettings,
  vault?: any
): Promise<TransformedGinkoEvent> {
  const filePath = event.file.path;
  const folderPath = getDirectoryPath(filePath);

  // Parse meta content
  const { slug, properties } = parseMetaContent(content);

  // Get old meta info
  const oldMetaInfo = state.registeredMeta[folderPath];
  if (!oldMetaInfo) {
    throw new Error(`Old meta info not found for: ${folderPath}`);
  }

  // Find affected notes and navigation files
  const affectedNotes = findAffectedNotes(folderPath, state);
  const affectedNavigationFiles = findAffectedNavigationFiles(
    folderPath,
    state
  );

  // Build effective meta slugs
  const effectiveMetaSlugs: EffectiveMetaSlugs = {};
  const parentFolderPath = getDirectoryPath(folderPath);
  const parentMeta = state.registeredMeta[parentFolderPath];
  if (parentMeta?.slug) {
    effectiveMetaSlugs[parentFolderPath] = {
      sourcePath: parentMeta.sourcePath,
      slug: { ...parentMeta.slug }
    };
  }

  return {
    type: 'modify',
    vaultPath: filePath,
    metaFolder: folderPath,
    rawContent: content,
    payload: {
      type: 'meta',
      newMetaInfo: {
        slug,
        properties
      },
      oldMetaInfo: {
        slug: oldMetaInfo.slug,
        properties: oldMetaInfo.properties
      },
      effectiveMetaSlugs,
      affectedNotes,
      affectedNavigationFiles
    }
  };
}

/**
 * Transform a delete event for a meta file
 */
export async function transformMetaDelete(
  event: RawGinkoEvent,
  state: GinkoState,
  settings: GinkoSettings
): Promise<TransformedGinkoEvent> {
  const filePath = event.file.path;
  const folderPath = getDirectoryPath(filePath);

  // Get meta info being removed
  const removedMetaInfo = state.registeredMeta[folderPath];
  if (!removedMetaInfo) {
    throw new Error(`Meta info not found for: ${folderPath}`);
  }

  // Find affected notes and navigation files
  const affectedNotes = findAffectedNotes(folderPath, state);
  const affectedNavigationFiles = findAffectedNavigationFiles(
    folderPath,
    state
  );

  // Build effective meta slugs
  const effectiveMetaSlugs: EffectiveMetaSlugs = {};
  const parentFolderPath = getDirectoryPath(folderPath);
  const parentMeta = state.registeredMeta[parentFolderPath];
  if (parentMeta?.slug) {
    effectiveMetaSlugs[parentFolderPath] = {
      sourcePath: parentMeta.sourcePath,
      slug: { ...parentMeta.slug }
    };
  }

  return {
    type: 'delete',
    vaultPath: filePath,
    metaFolder: folderPath,
    payload: {
      type: 'meta',
      removedMetaInfo: {
        slug: removedMetaInfo.slug,
        properties: removedMetaInfo.properties
      },
      effectiveMetaSlugs,
      affectedNotes,
      affectedNavigationFiles
    }
  };
}
