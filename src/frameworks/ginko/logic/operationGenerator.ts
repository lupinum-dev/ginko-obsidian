// src/frameworks/ginko/operationGenerator.ts

import path from 'path';
import { type Result, err, ok } from 'neverthrow';
import { type GinkoError, createError } from './errors';
import type {
  AssetDeleteOperation,
  AssetDeployOperation,
  FileDeleteOperation,
  FileRenameOperation,
  FileWriteOperation,
  Operation,
  StateAssetRegisterOperation,
  StateAssetRenameOperation,
  StateAssetUnregisterOperation,
  StateMetaUpdateOperation,
  StateNavigationTargetMapAddOperation,
  StateNavigationTargetMapRenameOperation,
  StateTargetMapAddOperation,
  StateTargetMapDeleteOperation,
  StateTargetMapRenameOperation
} from './operations';
import type {
  AssetReference,
  EffectiveMetaSlugs,
  GinkoSettings,
  TransformedContentPayload,
  TransformedDeletePayload,
  TransformedGinkoEvent,
  TransformedMetaPayload,
  TransformedRenamePayload
} from './types';

/**
 * Helper to add both a file.write and state.targetMap.add operation.
 * This is frequently used for creating or updating content files.
 */
function pushFileAndStateAdd(
  operations: Operation[],
  vaultPath: string,
  targetPath: string,
  metadata: any,
  content: string,
  frontmatterLineOffset?: number,
  frontmatterPrefix?: string
) {
  operations.push({
    type: 'file.write',
    targetPath,
    metadata,
    content,
    frontmatterLineOffset,
    frontmatterPrefix
  } as FileWriteOperation);

  operations.push({
    type: 'state.targetMap.add',
    sourcePath: vaultPath,
    targetPath
  } as StateTargetMapAddOperation);
}

/**
 * Calculates the final target path for a note, applying all transformations:
 * - Base content path
 * - Locale (for multi-locale mode)
 * - Directory structure with meta slug substitutions
 *
 * @param cleanPath - Cleaned path relative to the vault root
 * @param locale - Locale string (e.g., 'en', 'de'), or undefined for single-locale mode
 * @param effectiveMetaSlugs - Directory meta slug mapping
 * @param settings - Ginko configuration
 * @returns The calculated target path (relative to targetRootPath)
 */
const calculateTargetPath = (
  cleanPath: string,
  locale: string | undefined,
  effectiveMetaSlugs: EffectiveMetaSlugs | undefined,
  settings: GinkoSettings
): string => {
  // Normalize path and split into segments
  const normalizedCleanPath = cleanPath
    .replace(/\\/g, '/')
    .replace(/^\/|\/$/g, '');
  const pathSegments = normalizedCleanPath.split('/').filter(Boolean);
  const filename = pathSegments.pop();

  if (!filename) {
    // Defensive: If no filename, return the content base path
    console.warn(
      `calculateTargetPath received potentially invalid cleanPath: ${cleanPath}`
    );
    return settings.ginkoContentPath;
  }

  // Determine locale prefix for path
  const pathLocale = settings.i18n.multipleLocales
    ? locale || settings.i18n.defaultLocale
    : undefined;

  // Build up the target path, applying meta slugs if present
  const targetPathParts = [settings.ginkoContentPath];
  if (pathLocale) targetPathParts.push(pathLocale);

  // Process each directory segment, applying meta slugs when applicable
  let currentSourceDir = '';
  for (const segment of pathSegments) {
    currentSourceDir = currentSourceDir
      ? path.posix.join(currentSourceDir, segment)
      : segment;
    const metaInfo = effectiveMetaSlugs?.[currentSourceDir];

    let targetSegment = segment;
    if (metaInfo?.slug) {
      const localeToUse = settings.i18n.multipleLocales
        ? pathLocale
        : settings.i18n.defaultLocale;
      const slugValue = localeToUse ? metaInfo.slug[localeToUse] : undefined;
      targetSegment = slugValue ?? metaInfo.slug.default ?? segment;
    }

    targetPathParts.push(targetSegment);
  }

  // Add the filename to complete the path
  targetPathParts.push(filename);
  return path.join(...targetPathParts);
};

/**
 * Generates operations for asset references associated with a note.
 * Handles file system operations (deploy/delete) and state tracking.
 *
 * @param assetRef - The asset reference from the payload
 * @param sourceNotePath - The vault path of the note referencing the asset
 * @param oldSourceNotePath - The previous vault path (for renames)
 * @returns Array of asset-related operations
 */
const generateAssetOperations = (
  assetRef: AssetReference,
  sourceNotePath: string,
  oldSourceNotePath?: string
): Operation[] => {
  const operations: Operation[] = [];

  // File system operation (deploy or delete the asset file)
  if (assetRef.fileAction === 'deploy' && assetRef.originalPath) {
    operations.push({
      type: 'asset.deploy',
      assetId: assetRef.id,
      assetPath: assetRef.originalPath,
      targetPath: assetRef.path
    } as AssetDeployOperation);
  } else if (assetRef.fileAction === 'delete') {
    operations.push({
      type: 'asset.delete',
      targetPath: assetRef.path
    } as AssetDeleteOperation);
  }

  // State operation (register, unregister, or rename the asset reference)
  if (assetRef.stateAction === 'register') {
    operations.push({
      type: 'state.asset.register',
      assetId: assetRef.id,
      assetPath: assetRef.path,
      notePath: sourceNotePath,
      // Include metadata if available, using type assertion
      metadata: (assetRef as any).metadata
    } as StateAssetRegisterOperation);
  } else if (assetRef.stateAction === 'unregister') {
    operations.push({
      type: 'state.asset.unregister',
      assetId: assetRef.id,
      assetPath: assetRef.path,
      notePath: sourceNotePath
    } as StateAssetUnregisterOperation);
  } else if (assetRef.stateAction === 'rename' && oldSourceNotePath) {
    operations.push({
      type: 'state.asset.rename',
      assetId: assetRef.id,
      assetPath: assetRef.path,
      oldSourcePath: oldSourceNotePath,
      newSourcePath: sourceNotePath
    } as StateAssetRenameOperation);
  }

  return operations;
};

/**
 * Builds a navigation file path for a folder using meta slugs.
 * Takes into account the folder hierarchy and applies meta slugs at each level.
 *
 * @param metaFolder - The folder path the meta file is for (e.g. 'A/B')
 * @param locale - The locale for which to build the path
 * @param effectiveMetaSlugs - The effective meta slugs for parent directories
 * @param newSlug - The slug for the current folder (from the meta)
 * @param settings - Ginko settings
 * @returns The navigation file path (relative to targetRootPath)
 */
function buildNavigationFilePath(
  metaFolder: string,
  locale: string,
  effectiveMetaSlugs: EffectiveMetaSlugs | undefined,
  newSlug: string,
  settings: GinkoSettings
): string {
  // For root meta, handle specially
  if (metaFolder === '') {
    if (settings.i18n.multipleLocales) {
      return `${settings.ginkoContentPath}/${locale}/.navigation.json`;
    } else {
      return `${settings.ginkoContentPath}/.navigation.json`;
    }
  }

  // Split metaFolder into segments
  const segments = metaFolder.split('/').filter(Boolean);

  // Start with base path
  const pathParts = [settings.ginkoContentPath];
  if (settings.i18n.multipleLocales) {
    pathParts.push(locale);
  }

  // Process each parent segment, applying meta slugs
  let currentSourceDir = '';
  for (let i = 0; i < segments.length - 1; i++) {
    const segment = segments[i];
    currentSourceDir = currentSourceDir
      ? `${currentSourceDir}/${segment}`
      : segment;

    const metaInfo = effectiveMetaSlugs?.[currentSourceDir];
    let targetSegment = segment;

    if (metaInfo?.slug) {
      // Try locale-specific slug, then default, then segment name
      const localeSlug = settings.i18n.multipleLocales
        ? metaInfo.slug[locale]
        : undefined;
      targetSegment = localeSlug || metaInfo.slug.default || segment;
    }

    // Handle non-ASCII characters consistently with content paths
    targetSegment = handleNonAsciiCharacters(targetSegment);
    pathParts.push(targetSegment);
  }

  // Only add the new slug if it is non-empty (avoid double slashes for empty meta)
  if (newSlug && newSlug.length > 0) {
    // Handle non-ASCII characters consistently
    const processedSlug = handleNonAsciiCharacters(newSlug);
    pathParts.push(processedSlug);
  } else {
    // For empty meta, use the folder name (last segment)
    if (segments.length > 0) {
      const lastSegment = handleNonAsciiCharacters(
        segments[segments.length - 1]
      );
      pathParts.push(lastSegment);
    }
  }

  // Add the navigation file name
  pathParts.push('.navigation.json');

  return pathParts.join('/');
}

/**
 * Handles non-ASCII characters in a path segment to ensure consistent behavior.
 * This preserves spaces and commonly used non-ASCII characters, but handles other
 * special characters that might cause issues.
 *
 * @param segment - The path segment to process
 * @returns The processed path segment
 */
function handleNonAsciiCharacters(segment: string): string {
  // Preserve commonly used non-ASCII characters that are generally safe in paths
  const safeNonAsciiRegex = /[^\x00-\x7F]/g;
  // Don't replace anything - let the path system handle it
  // This ensures consistency with how calculateTargetPath handles it
  return segment;
}

/**
 * Gets the appropriate slug for a specific locale, with fallback to default.
 *
 * @param metaInfo - The meta info object containing slugs
 * @param locale - The locale to get the slug for
 * @param settings - Ginko settings
 * @returns The slug for the locale, or default if not found
 */
function getLocaleSlug(
  metaInfo: any,
  locale: string | undefined,
  settings: GinkoSettings
): string {
  if (!metaInfo?.slug) return '';
  if (!locale || locale === 'default' || !settings.i18n.multipleLocales) {
    return metaInfo?.slug?.default || '';
  }
  return metaInfo?.slug?.[locale] || metaInfo?.slug?.default || '';
}

/**
 * Generates the JSON content for a navigation file.
 * Combines default properties with locale-specific ones.
 *
 * @param slug - The slug to use for this locale
 * @param properties - The meta properties object
 * @param locale - The locale for which to generate content
 * @param settings - Ginko settings
 * @returns Stringified JSON for navigation content, or empty string for empty meta
 */
function generateNavigationContent(
  slug: string,
  properties: any,
  locale: string,
  settings: GinkoSettings
): string {
  // If there is no slug and no properties, return empty string (for empty meta)
  const hasSlug = slug && slug.length > 0;
  const hasProperties = properties && Object.keys(properties).length > 0;
  if (!hasSlug && !hasProperties) {
    return '';
  }
  const defaultProps = properties?.default?.[0] || {};
  const localeProps = properties?.[locale]?.[0] || {};

  // Combine properties with locale ones taking precedence
  return JSON.stringify({
    slug,
    ...defaultProps,
    ...localeProps
  });
}

/**
 * Creates navigation files for each relevant locale based on meta info.
 *
 * @param operations - Array to push operations to
 * @param event - The event containing meta info
 * @param metaFolder - The folder the meta is for
 * @param metaInfo - The meta info with slugs and properties
 * @param effectiveMetaSlugs - Parent meta slugs
 * @param settings - Ginko settings
 */
function addNavigationFiles(
  operations: Operation[],
  event: TransformedGinkoEvent,
  metaFolder: string,
  metaInfo: any,
  effectiveMetaSlugs: EffectiveMetaSlugs | undefined,
  settings: GinkoSettings
) {
  // Always create navigation files, even for empty meta files

  if (settings.i18n.multipleLocales) {
    // Create navigation files for each locale
    for (const locale of settings.i18n.locales) {
      const slug = getLocaleSlug(metaInfo, locale, settings);
      const navContent = generateNavigationContent(
        slug,
        metaInfo.properties,
        locale,
        settings
      );
      const navFilePath = buildNavigationFilePath(
        metaFolder,
        locale,
        effectiveMetaSlugs,
        slug,
        settings
      );

      // Add file write operation
      operations.push({
        type: 'file.write',
        targetPath: navFilePath,
        metadata: {},
        content: navContent
      } as FileWriteOperation);

      // Add state tracking operation
      operations.push({
        type: 'state.navigationTargetMap.add',
        sourcePath: event.vaultPath,
        locale,
        targetPath: navFilePath
      } as StateNavigationTargetMapAddOperation);
    }
  } else {
    // Single-locale mode: only one navigation file
    const slug = metaInfo.slug.default;
    const navContent = generateNavigationContent(
      slug,
      metaInfo.properties,
      'default',
      settings
    );
    const navFilePath = buildNavigationFilePath(
      metaFolder,
      'default',
      effectiveMetaSlugs,
      slug,
      settings
    );

    // Add file write operation
    operations.push({
      type: 'file.write',
      targetPath: navFilePath,
      metadata: {},
      content: navContent
    } as FileWriteOperation);

    // Add state tracking operation
    operations.push({
      type: 'state.navigationTargetMap.add',
      sourcePath: event.vaultPath,
      locale: 'default',
      targetPath: navFilePath
    } as StateNavigationTargetMapAddOperation);
  }
}

/**
 * Replaces a specific slug in a path with a new slug.
 * Used when folder slugs change and we need to update paths.
 *
 * @param targetPath - Original path
 * @param oldSlug - Old slug to replace
 * @param newSlug - New slug to use
 * @returns Updated path with the new slug
 */
function replacePathSlug(
  targetPath: string,
  oldSlug: string,
  newSlug: string
): string {
  const pathParts = targetPath.split('/');
  const folderIndex = pathParts.findIndex((part) => part === oldSlug);

  if (folderIndex >= 0) {
    pathParts[folderIndex] = newSlug;
  }

  return pathParts.join('/');
}

/**
 * Generate operations for meta file events.
 *
 * Meta files (_meta.md) define directory configuration for content organization.
 * This function handles the complex logic for creating, updating, and deleting meta files,
 * including all associated navigation files and path updates.
 *
 * @param event - The transformed meta file event
 * @param settings - Ginko configuration settings
 * @returns Array of operations for the meta file event
 */
const generateMetaOperations = (
  event: TransformedGinkoEvent,
  settings: GinkoSettings
): Operation[] => {
  const operations: Operation[] = [];
  const payload = event.payload as TransformedMetaPayload;
  const metaFolder = event.metaFolder || '';

  // Handle meta file creation
  if (event.type === 'create' && payload.newMetaInfo) {
    handleMetaCreate(operations, event, metaFolder, payload, settings);
  }
  // Handle meta file modification
  else if (
    event.type === 'modify' &&
    payload.newMetaInfo &&
    payload.oldMetaInfo
  ) {
    handleMetaModify(operations, event, metaFolder, payload, settings);
  }
  // Handle meta file deletion
  else if (event.type === 'delete' && payload.removedMetaInfo) {
    handleMetaDelete(operations, event, metaFolder, payload, settings);
  }

  return operations;
};

/**
 * Handle meta file creation operations.
 */
function handleMetaCreate(
  operations: Operation[],
  event: TransformedGinkoEvent,
  metaFolder: string,
  payload: TransformedMetaPayload,
  settings: GinkoSettings
) {
  const newMetaInfo = payload.newMetaInfo!;

  // 1. Update meta info in state
  operations.push({
    type: 'state.meta.update',
    folderPath: metaFolder,
    sourcePath: event.vaultPath,
    metaInfo: {
      slug: newMetaInfo.slug,
      ...(newMetaInfo.properties ? { properties: newMetaInfo.properties } : {})
    }
  } as StateMetaUpdateOperation);

  // 2. Create navigation files if needed
  addNavigationFiles(
    operations,
    event,
    metaFolder,
    newMetaInfo,
    payload.effectiveMetaSlugs,
    settings
  );

  // Root meta doesn't affect paths, so we can exit early
  if (metaFolder === '') {
    return;
  }

  // 3. Rename affected notes to use the new slugs
  if (payload.affectedNotes) {
    renameAffectedNotes(
      operations,
      payload.affectedNotes,
      metaFolder,
      newMetaInfo,
      settings
    );
  }

  // 4. Rename affected navigation files in child directories
  if (payload.affectedNavigationFiles) {
    renameAffectedNavigationFiles(
      operations,
      payload.affectedNavigationFiles,
      metaFolder,
      newMetaInfo,
      settings
    );
  }
}

/**
 * Handle meta file modification operations.
 */
function handleMetaModify(
  operations: Operation[],
  event: TransformedGinkoEvent,
  metaFolder: string,
  payload: TransformedMetaPayload,
  settings: GinkoSettings
) {
  const newMetaInfo = payload.newMetaInfo!;
  const oldMetaInfo = payload.oldMetaInfo!;

  // 1. Update meta info in state
  operations.push({
    type: 'state.meta.update',
    folderPath: metaFolder,
    sourcePath: event.vaultPath,
    metaInfo: {
      slug: newMetaInfo.slug,
      properties: newMetaInfo.properties
    }
  } as StateMetaUpdateOperation);

  // 2. Determine what changed
  const slugChanged =
    JSON.stringify(newMetaInfo.slug) !== JSON.stringify(oldMetaInfo.slug);
  const propertiesChanged =
    JSON.stringify(newMetaInfo.properties) !==
    JSON.stringify(oldMetaInfo.properties);

  // 3. Rename affected notes (only if slug changed)
  if (payload.affectedNotes && slugChanged) {
    renameAffectedNotesWithLocaleAwareness(
      operations,
      payload.affectedNotes,
      oldMetaInfo,
      newMetaInfo,
      settings
    );
  }

  // 4. Handle navigation files
  if (payload.affectedNavigationFiles) {
    handleNavigationUpdates(
      operations,
      event,
      payload.affectedNavigationFiles,
      metaFolder,
      oldMetaInfo,
      newMetaInfo,
      slugChanged,
      propertiesChanged,
      settings
    );
  }
}

/**
 * Handle meta file deletion operations.
 */
function handleMetaDelete(
  operations: Operation[],
  event: TransformedGinkoEvent,
  metaFolder: string,
  payload: TransformedMetaPayload,
  settings: GinkoSettings
) {
  const removedMetaInfo = payload.removedMetaInfo!;

  // 1. Delete meta info from state
  operations.push({
    type: 'state.meta.delete',
    folderPath: metaFolder
  });

  // 2. Rename affected notes (revert to folder name)
  if (payload.affectedNotes) {
    const folderName = metaFolder.split('/').pop() || '';

    for (const noteInfo of payload.affectedNotes) {
      const oldTargetPath = noteInfo.targetPath;
      const pathParts = oldTargetPath.split('/');
      const locale = settings.i18n.multipleLocales ? pathParts[1] : undefined;

      // Get the slug that was previously used
      const oldSlug = getLocaleSlug(removedMetaInfo, locale, settings);

      // Replace slug with folder name
      const newTargetPath = replacePathSlug(oldTargetPath, oldSlug, folderName);

      // Add rename operations
      operations.push({
        type: 'file.rename',
        oldTargetPath,
        newTargetPath
      } as FileRenameOperation);

      operations.push({
        type: 'state.targetMap.rename',
        sourcePath: noteInfo.sourcePath,
        oldTargetPath,
        newTargetPath
      } as StateTargetMapRenameOperation);
    }
  }

  // 3. Handle navigation files
  if (payload.affectedNavigationFiles) {
    const ownNavFiles = payload.affectedNavigationFiles.filter(
      (navInfo) => navInfo.sourcePath === event.vaultPath
    );

    const childNavFiles = payload.affectedNavigationFiles.filter(
      (navInfo) => navInfo.sourcePath !== event.vaultPath
    );

    // 3a. Delete own navigation files
    for (const navInfo of ownNavFiles) {
      operations.push({
        type: 'file.delete',
        targetPath: navInfo.targetPath
      } as FileDeleteOperation);
    }

    // Single delete operation for state mapping
    if (ownNavFiles.length > 0) {
      operations.push({
        type: 'state.navigationTargetMap.delete',
        sourcePath: event.vaultPath
      });
    }

    // 3b. Rename child navigation files
    const folderName = metaFolder.split('/').pop() || '';

    for (const navInfo of childNavFiles) {
      const oldTargetPath = navInfo.targetPath;
      const locale = navInfo.locale;

      // Get the slug that was previously used
      const oldSlug = getLocaleSlug(removedMetaInfo, locale, settings);

      // Replace slug with folder name
      const newTargetPath = replacePathSlug(oldTargetPath, oldSlug, folderName);

      // Rename file
      operations.push({
        type: 'file.rename',
        oldTargetPath,
        newTargetPath
      } as FileRenameOperation);

      operations.push({
        type: 'state.navigationTargetMap.rename',
        sourcePath: navInfo.sourcePath,
        locale: navInfo.locale,
        oldTargetPath,
        newTargetPath
      } as StateNavigationTargetMapRenameOperation);
    }
  }
}

/**
 * Renames notes affected by a meta file change.
 */
function renameAffectedNotes(
  operations: Operation[],
  affectedNotes: Array<{ sourcePath: string; targetPath: string }>,
  metaFolder: string,
  metaInfo: any,
  settings: GinkoSettings
) {
  // Extract folder name from metaFolder path
  const folderName = metaFolder.split('/').pop() || '';

  for (const noteInfo of affectedNotes) {
    const oldTargetPath = noteInfo.targetPath;
    const pathParts = oldTargetPath.split('/');
    const locale = settings.i18n.multipleLocales ? pathParts[1] : undefined;

    // Get slug for this locale
    const slug = getLocaleSlug(metaInfo, locale, settings);

    // Replace the folder name with the slug
    const newTargetPath = replacePathSlug(oldTargetPath, folderName, slug);

    // Add rename operations
    operations.push({
      type: 'file.rename',
      oldTargetPath,
      newTargetPath
    } as FileRenameOperation);

    operations.push({
      type: 'state.targetMap.rename',
      sourcePath: noteInfo.sourcePath,
      oldTargetPath,
      newTargetPath
    } as StateTargetMapRenameOperation);
  }
}

/**
 * Renames notes affected by a meta file change, with locale-aware slug comparison.
 * Used for modification events where we need to check if the slug changed for a specific locale.
 */
function renameAffectedNotesWithLocaleAwareness(
  operations: Operation[],
  affectedNotes: Array<{ sourcePath: string; targetPath: string }>,
  oldMetaInfo: any,
  newMetaInfo: any,
  settings: GinkoSettings
) {
  for (const noteInfo of affectedNotes) {
    const oldTargetPath = noteInfo.targetPath;
    const pathParts = oldTargetPath.split('/');
    const locale = settings.i18n.multipleLocales ? pathParts[1] : undefined;

    // Get new and old slugs for this locale
    const newSlug = getLocaleSlug(newMetaInfo, locale, settings);
    const oldSlug = getLocaleSlug(oldMetaInfo, locale, settings);

    // Only proceed with rename if the slug for this specific locale changed
    if (newSlug !== oldSlug) {
      const newTargetPath = replacePathSlug(oldTargetPath, oldSlug, newSlug);

      // Add rename operations
      operations.push({
        type: 'file.rename',
        oldTargetPath,
        newTargetPath
      } as FileRenameOperation);

      operations.push({
        type: 'state.targetMap.rename',
        sourcePath: noteInfo.sourcePath,
        oldTargetPath,
        newTargetPath
      } as StateTargetMapRenameOperation);
    }
  }
}

/**
 * Renames navigation files affected by a meta file change.
 */
function renameAffectedNavigationFiles(
  operations: Operation[],
  affectedNavigationFiles: Array<{
    sourcePath: string;
    targetPath: string;
    locale: string;
  }>,
  metaFolder: string,
  metaInfo: any,
  settings: GinkoSettings
) {
  // Extract folder name from metaFolder path
  const folderName = metaFolder.split('/').pop() || '';

  for (const navInfo of affectedNavigationFiles) {
    const oldTargetPath = navInfo.targetPath;
    const locale = navInfo.locale;

    // Get slug for this locale
    const slug = getLocaleSlug(metaInfo, locale, settings);

    // Replace folder name with the slug
    const newTargetPath = replacePathSlug(oldTargetPath, folderName, slug);

    // Add rename operations
    operations.push({
      type: 'file.rename',
      oldTargetPath,
      newTargetPath
    } as FileRenameOperation);

    operations.push({
      type: 'state.navigationTargetMap.rename',
      sourcePath: navInfo.sourcePath,
      locale: navInfo.locale,
      oldTargetPath,
      newTargetPath
    } as StateNavigationTargetMapRenameOperation);
  }
}

/**
 * Handles updates to navigation files when a meta file is modified.
 */
function handleNavigationUpdates(
  operations: Operation[],
  event: TransformedGinkoEvent,
  affectedNavigationFiles: Array<{
    sourcePath: string;
    targetPath: string;
    locale: string;
  }>,
  metaFolder: string,
  oldMetaInfo: any,
  newMetaInfo: any,
  slugChanged: boolean,
  propertiesChanged: boolean,
  settings: GinkoSettings
) {
  // Separate own nav files from child nav files
  const ownNavFiles = affectedNavigationFiles.filter(
    (navInfo) => navInfo.sourcePath === event.vaultPath
  );

  const childNavFiles = affectedNavigationFiles.filter(
    (navInfo) => navInfo.sourcePath !== event.vaultPath
  );

  // Handle own navigation files
  if (ownNavFiles.length > 0 && (slugChanged || propertiesChanged)) {
    for (const navInfo of ownNavFiles) {
      const oldTargetPath = navInfo.targetPath;
      const locale = navInfo.locale;

      // Get new and old slugs for this specific locale
      const newSlug = getLocaleSlug(newMetaInfo, locale, settings);
      const oldSlug = getLocaleSlug(oldMetaInfo, locale, settings);

      // Generate navigation content with new slug and properties
      const navContent = generateNavigationContent(
        newSlug,
        newMetaInfo.properties,
        locale,
        settings
      );

      // Check if this specific locale's slug changed
      const localeSpecificSlugChanged = newSlug !== oldSlug;

      if (localeSpecificSlugChanged) {
        // If slug changed for this locale, delete old file and create new one
        const newTargetPath = replacePathSlug(oldTargetPath, oldSlug, newSlug);

        operations.push({
          type: 'file.delete',
          targetPath: oldTargetPath
        } as FileDeleteOperation);

        operations.push({
          type: 'file.write',
          targetPath: newTargetPath,
          metadata: {},
          content: navContent
        } as FileWriteOperation);

        operations.push({
          type: 'state.navigationTargetMap.rename',
          sourcePath: event.vaultPath,
          locale: navInfo.locale,
          oldTargetPath,
          newTargetPath
        } as StateNavigationTargetMapRenameOperation);
      } else if (propertiesChanged) {
        // If only properties changed, just overwrite existing file
        operations.push({
          type: 'file.write',
          targetPath: oldTargetPath,
          metadata: {},
          content: navContent
        } as FileWriteOperation);
      }
    }
  }

  // Handle child navigation files (only if slug changed)
  if (slugChanged && childNavFiles.length > 0) {
    for (const navInfo of childNavFiles) {
      const oldTargetPath = navInfo.targetPath;
      const locale = navInfo.locale;

      // Get new and old slugs for this specific locale
      const newSlug = getLocaleSlug(newMetaInfo, locale, settings);
      const oldSlug = getLocaleSlug(oldMetaInfo, locale, settings);

      // Only rename if the slug for this specific locale changed
      if (newSlug !== oldSlug) {
        // Replace old slug with new slug
        const newTargetPath = replacePathSlug(oldTargetPath, oldSlug, newSlug);

        // Rename file
        operations.push({
          type: 'file.rename',
          oldTargetPath,
          newTargetPath
        } as FileRenameOperation);

        operations.push({
          type: 'state.navigationTargetMap.rename',
          sourcePath: navInfo.sourcePath,
          locale: navInfo.locale,
          oldTargetPath,
          newTargetPath
        } as StateNavigationTargetMapRenameOperation);
      }
    }
  }
}

/**
 * Checks if a file should be processed based on the published frontmatter field.
 * @param metadata - The parsed frontmatter metadata
 * @param settings - Ginko configuration settings
 * @returns true if the file should be processed, false if it should be skipped
 */
function shouldProcessFile(
  metadata: Record<string, any>,
  settings: GinkoSettings
): boolean {
  // If the setting is disabled, process all files
  if (settings.onlyPublishedFiles === false) {
    return true;
  }

  // Check if the file has published: true in frontmatter
  return metadata.published === true;
}

/**
 * Main operation generator for Ginko events.
 *
 * Given a transformed event and settings, returns a list of operations to perform.
 *
 * @param event - The transformed Ginko event (create, modify, delete, rename).
 * @param settings - Ginko configuration settings.
 * @returns Result<Operation[], GinkoError> - Ok(operations) or Err(error).
 */
export const generateOperations = (
  event: TransformedGinkoEvent,
  settings: GinkoSettings
): Result<Operation[], GinkoError> => {
  try {
    const operations: Operation[] = [];
    // Asset references are always an array (may be empty)
    const assetReferences =
      ((event.payload as any)?.assetReferences as
        | AssetReference[]
        | undefined) ?? [];
    // By default, handle assets unless a special case disables it
    let handleAssets = true;

    // Check if this is a meta file operation
    if ((event.payload as any)?.type === 'meta') {
      return ok(generateMetaOperations(event, settings));
    }

    // Main event type switch
    switch (event.type) {
      case 'create': {
        // Create a new note file and add to state
        const payload = event.payload as TransformedContentPayload;
        
        // Check if file should be processed based on published frontmatter
        if (!shouldProcessFile(payload.metadata, settings)) {
          console.debug(
            `[OperationGenerator] Skipping unpublished file: ${event.vaultPath}`
          );
          return ok([]); // Return empty operations array
        }
        
        const targetPath = calculateTargetPath(
          payload.cleanPath,
          payload.locale,
          payload.effectiveMetaSlugs,
          settings
        );
        pushFileAndStateAdd(
          operations,
          event.vaultPath,
          targetPath,
          payload.metadata,
          payload.content,
          payload.frontmatterLineOffset,
          payload.frontmatterPrefix
        );
        break;
      }
      case 'modify': {
        // Always rewrite the note file on modify
        const payload = event.payload as TransformedContentPayload;
        
        // Check if file should be processed based on published frontmatter
        if (!shouldProcessFile(payload.metadata, settings)) {
          console.debug(
            `[OperationGenerator] Skipping unpublished file: ${event.vaultPath}`
          );
          return ok([]); // Return empty operations array
        }
        
        const targetPath = calculateTargetPath(
          payload.cleanPath,
          payload.locale,
          payload.effectiveMetaSlugs,
          settings
        );
        operations.push({
          type: 'file.write',
          targetPath,
          metadata: payload.metadata,
          content: payload.content,
          frontmatterLineOffset: payload.frontmatterLineOffset,
          frontmatterPrefix: payload.frontmatterPrefix
        } as FileWriteOperation);
        break;
      }
      case 'delete': {
        // Delete the note file and remove from state
        const payload = event.payload as TransformedDeletePayload;

        // Add debug logging
        console.debug(
          `[OperationGenerator] Processing delete for ${event.vaultPath}, target: ${payload.targetPathToDelete || 'unknown'}`
        );

        if (payload.targetPathToDelete) {
          operations.push({
            type: 'file.delete',
            targetPath: payload.targetPathToDelete
          } as FileDeleteOperation);
          console.debug(
            `[OperationGenerator] Added file.delete operation for: ${payload.targetPathToDelete}`
          );
        } else {
          // If no target path exists in the state, this might be a file that was never
          // properly tracked. Log this but don't treat as an error.
          console.debug(
            `[OperationGenerator] No target path found for deleted file: ${event.vaultPath}`
          );
        }

        // Always remove from state tracking
        operations.push({
          type: 'state.targetMap.delete',
          sourcePath: event.vaultPath
        } as StateTargetMapDeleteOperation);
        console.debug(
          `[OperationGenerator] Added state.targetMap.delete operation for: ${event.vaultPath}`
        );

        break;
      }
      case 'rename': {
        // Handle both simple and asset-carrying renames
        const payload = event.payload as TransformedRenamePayload;
        if (!event.oldVaultPath) {
          // Defensive: oldVaultPath is required for rename
          return err(
            createError.framework(
              `Rename event for ${event.vaultPath} is missing oldVaultPath.`
            )
          );
        }
        
        // Check if file should be processed based on published frontmatter
        if (!shouldProcessFile(payload.metadata, settings)) {
          console.debug(
            `[OperationGenerator] Skipping unpublished file: ${event.vaultPath}`
          );
          return ok([]); // Return empty operations array
        }
        
        const newTargetPath = calculateTargetPath(
          payload.cleanPath,
          payload.locale,
          payload.effectiveMetaSlugs,
          settings
        );
        const oldTargetPath = payload.oldTargetPath;
        // Scenario 1: Simple rename (no asset references)
        if (
          assetReferences.length === 0 &&
          oldTargetPath !== null &&
          oldTargetPath !== undefined
        ) {
          operations.push({
            type: 'file.rename',
            oldTargetPath,
            newTargetPath
          } as FileRenameOperation);
          operations.push({
            type: 'state.targetMap.delete',
            sourcePath: event.oldVaultPath
          } as StateTargetMapDeleteOperation);
          operations.push({
            type: 'state.targetMap.add',
            sourcePath: event.vaultPath,
            targetPath: newTargetPath
          } as StateTargetMapAddOperation);
          handleAssets = false; // No asset ops for this scenario
        }
        // Scenario 2: Rename with asset references
        else if (oldTargetPath !== null && oldTargetPath !== undefined) {
          operations.push({
            type: 'file.rename',
            oldTargetPath,
            newTargetPath
          } as FileRenameOperation);
          operations.push({
            type: 'state.targetMap.delete',
            sourcePath: event.oldVaultPath
          } as StateTargetMapDeleteOperation);
          operations.push({
            type: 'state.targetMap.add',
            sourcePath: event.vaultPath,
            targetPath: newTargetPath
          } as StateTargetMapAddOperation);
        }
        // Scenario 3: Fallback (treat as create/write)
        else {
          pushFileAndStateAdd(
            operations,
            event.vaultPath,
            newTargetPath,
            payload.metadata,
            payload.content,
            payload.frontmatterLineOffset,
            payload.frontmatterPrefix
          );
        }
        break;
      }
      default:
        // Defensive: Unknown event type
        console.warn(
          `[OperationGenerator] Encountered unknown event type: ${(event as any)?.type}`
        );
        return err(
          createError.framework(
            `Unsupported event type: ${(event as any)?.type}`
          )
        );
    }

    // Handle asset operations if needed (testable hook)
    if (handleAssets) {
      if (event.type === 'rename') {
        for (const assetRef of assetReferences) {
          operations.push(
            ...generateAssetOperations(
              assetRef,
              event.vaultPath,
              event.oldVaultPath
            )
          );
        }
      } else {
        for (const assetRef of assetReferences) {
          operations.push(
            ...generateAssetOperations(assetRef, event.vaultPath)
          );
        }
      }
    }

    return ok(operations);
  } catch (error: any) {
    console.error(
      `[OperationGenerator] Error generating operations for ${event?.vaultPath}:`,
      error
    );
    return err(
      createError.framework(
        `Failed to generate operations for ${event?.vaultPath}: ${error.message}`,
        error instanceof Error ? error : undefined
      )
    );
  }
};
