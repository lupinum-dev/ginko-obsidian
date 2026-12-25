// src/frameworks/ginko/transformer/metaUtils.ts

import { normalizePath } from '../../../../utils/pathUtils'; // Corrected path
import type { GinkoState } from '../ginkoState';
import {
  type AffectedNavigationFileInfo,
  type AffectedNoteInfo,
  EffectiveMetaSlug,
  EffectiveMetaSlugs,
  type GinkoSettings,
  MetaFolderInfo
} from '../types';
import { getDirectoryPath, isMetaFile } from '../utils/path';

/**
 * Finds all notes within or under a given folder path based on the state map.
 *
 * @param folderPath - The path of the folder to check within
 * @param state - The current Ginko state
 * @returns An array of objects containing affected note source and target paths
 */
export function findAffectedNotes(
  folderPath: string,
  state: GinkoState
): AffectedNoteInfo[] {
  const currentSourceTargetMap = state.sourceTargetMap || {};

  const result = Object.entries(currentSourceTargetMap)
    .filter(([sourcePath]) => {
      // Exclude meta files from the results
      if (isMetaFile(sourcePath)) return false;

      const noteDir = getDirectoryPath(sourcePath);

      // Special handling for root directory
      if (folderPath === '') {
        if (typeof noteDir === 'undefined') {
          console.error(
            '[findAffectedNotes] noteDir is undefined for sourcePath:',
            sourcePath
          );
        }
        const result = !noteDir.includes('/'); // Match notes in root only
        return result;
      }

      // Include both notes directly in the folder and in subfolders
      if (typeof noteDir === 'undefined') {
        console.error(
          '[findAffectedNotes] noteDir is undefined for sourcePath:',
          sourcePath
        );
      }
      const result =
        noteDir === folderPath || noteDir.startsWith(`${folderPath}/`);
      return result;
    })
    .map(([sourcePath, targetPath]) => {
      return { sourcePath, targetPath };
    });
  return result;
}

/**
 * Finds navigation files potentially affected by a change in a meta file.
 * Includes navigation files for the folder itself and any child folders,
 * but NOT parent directories.
 *
 * @param folderPath - The path of the folder where the meta file change occurred
 * @param state - The current Ginko state
 * @returns Array of affected navigation files with source, target, and locale information
 */
export function findAffectedNavigationFiles(
  folderPath: string,
  state: GinkoState
): AffectedNavigationFileInfo[] {
  const affected: AffectedNavigationFileInfo[] = [];
  const addedTargets = new Set<string>();
  const navigationTargetMap = state.navigationTargetMap || {};

  // Helper to add navigation files while preventing duplicates
  const addAffected = (source: string, target: string, locale: string) => {
    const key = `${source}|${target}`;
    if (!addedTargets.has(key)) {
      affected.push({
        sourcePath: source,
        targetPath: target,
        locale
      });
      addedTargets.add(key);
    }
  };

  // Process each navigation file defined in the state
  Object.entries(navigationTargetMap).forEach(
    ([navSourceMetaPath, localeTargets]) => {
      const navSourceFolder = getDirectoryPath(navSourceMetaPath);
      const folderPathPrefix = folderPath === '' ? '' : `${folderPath}/`;

      // Determine relationship between the changed folder and this navigation file
      const isSelf = navSourceFolder === folderPath;
      const isChild =
        folderPathPrefix !== '' && navSourceFolder.startsWith(folderPathPrefix);
      const isRootChangeAffectingChild =
        folderPath === '' && navSourceFolder !== '';

      // Include only self and children, not parents
      if (isSelf || isChild || isRootChangeAffectingChild) {
        Object.entries(localeTargets).forEach(([locale, targetPath]) => {
          addAffected(navSourceMetaPath, targetPath, locale);
        });
      }
    }
  );

  return affected;
}

// Helper function to sanitize individual path segments
function sanitizeSegment(segment: string): string {
  return segment
    .replace(/[^a-zA-Z0-9._\-]/g, '-') // Allow dot and underscore
    .replace(/--+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase(); // Add lowercase conversion
}

/**
 * Builds the map of effective meta slugs for a given file path.
 *
 * Traverses up the directory structure, collecting *all* slugs from `_meta.md` files.
 * The returned object is a flat map where keys are source directory paths.
 *
 * @param filePath - The source path of the content file.
 * @param state - The current Ginko state containing registered meta information.
 * @param locale - The target locale (currently unused in this revised logic but kept for signature consistency).
 * @param settings - Ginko settings (currently unused in this revised logic but kept for signature consistency).
 * @returns A flat map where keys are source directory paths and values are { sourcePath: string, slug: Record<string, string> } objects containing all slugs.
 */
export function buildEffectiveMetaSlugs(
  filePath: string,
  state: GinkoState,
  locale: string, // Keep for signature consistency
  settings: GinkoSettings // Keep for signature consistency
): Record<string, { sourcePath: string; slug: Record<string, string> }> {
  const effectiveSlugs: Record<
    string,
    { sourcePath: string; slug: Record<string, string> }
  > = {};
  let currentDir = getDirectoryPath(filePath);

  while (true) {
    const metaInfo = state.registeredMeta?.[currentDir];
    // If meta exists for this dir and hasn't been added yet, add its full slug object
    if (metaInfo?.slug && !effectiveSlugs[currentDir]) {
      effectiveSlugs[currentDir] = {
        sourcePath: metaInfo.sourcePath,
        slug: { ...metaInfo.slug } // Copy the entire slug object
      };
    }

    // Move to the parent directory
    const parentDir = getDirectoryPath(currentDir);
    if (parentDir === currentDir || currentDir === '') {
      break; // Reached root or cannot go further up
    }
    currentDir = parentDir;
  }

  return effectiveSlugs;
}

/**
 * Resolves the final target path for an internal link, applying content collection
 * path overrides and meta slug overrides.
 *
 * Assumes the input `cleanedLinkPath` has already been processed by `cleanPath(..., isLinkPath=true)`.
 *
 * @param cleanedLinkPath - The link path after basic cleaning (URI decode, locale removal, prefix removal, etc.).
 * @param state - The current Ginko state containing registered meta and source-target mappings.
 * @param settings - Ginko settings, including content collections and i18n config.
 * @param sourceNoteLocale - The locale of the note containing the link.
 * @returns The fully resolved target path for the link.
 */
export function resolveLinkTargetPath(
  cleanedLinkPath: string,
  state: GinkoState,
  settings: GinkoSettings,
  sourceNoteLocale: string // Use the locale of the linking note for overrides
): string {
  const pathSegments = cleanedLinkPath.split('/');
  const filename = (pathSegments.pop() || '').toLowerCase(); // Get filename AND lowercase it
  let initialResolvedPathSegments: string[] = [];
  let sourcePathPrefixForLookup = '';

  // 1. Handle the first segment (Collection or regular path)
  if (pathSegments.length > 0) {
    const firstSegmentOriginal = pathSegments.shift() || ''; // Get the first segment

    if (settings.contentCollections?.[firstSegmentOriginal]) {
      // --- It's a Content Collection ---
      sourcePathPrefixForLookup = firstSegmentOriginal;
      const collectionConfig =
        settings.contentCollections[firstSegmentOriginal];
      const overridePath =
        collectionConfig.pathOverride?.[sourceNoteLocale] ??
        collectionConfig.pathOverride?.default;
      if (overridePath) {
        initialResolvedPathSegments = overridePath.split('/').filter(Boolean);
      } else {
        // No override path, use sanitized original collection key
        initialResolvedPathSegments = [sanitizeSegment(firstSegmentOriginal)];
      }
    } else {
      // --- It's a regular path segment ---
      sourcePathPrefixForLookup = firstSegmentOriginal;
      let segmentToProcess = firstSegmentOriginal;
      // Check for meta slug for this first segment
      const metaInfo = state.registeredMeta?.[sourcePathPrefixForLookup];
      if (metaInfo) {
        const slug =
          metaInfo.slug?.[sourceNoteLocale] ??
          metaInfo.slug?.[settings.i18n.defaultLocale] ??
          metaInfo.slug?.default;
        if (slug) {
          segmentToProcess = slug; // Use slug instead of original
        }
      }
      // Sanitize the result (either original or slug)
      initialResolvedPathSegments = [
        sanitizeSegment(segmentToProcess.replace(/^\d+\.\s*/, ''))
      ];
    }
  }

  // 2. Iterate through remaining segments, applying meta slugs and sanitizing
  const resolvedPathSegments: string[] = [...initialResolvedPathSegments];

  for (const segment of pathSegments) {
    // Construct the source directory path using the *original* segment for lookup
    const sourceLookupSegment = segment;
    sourcePathPrefixForLookup = sourcePathPrefixForLookup
      ? `${sourcePathPrefixForLookup}/${sourceLookupSegment}`
      : sourceLookupSegment;

    const metaInfo = state.registeredMeta?.[sourcePathPrefixForLookup];
    let resolvedSegment = segment; // Start with the segment from the cleaned path

    if (metaInfo) {
      const slug =
        metaInfo.slug?.[sourceNoteLocale] ??
        metaInfo.slug?.[settings.i18n.defaultLocale] ??
        metaInfo.slug?.default;
      if (slug) {
        resolvedSegment = slug; // Use the meta slug
      }
    }

    // Sanitize the resolved segment (removes prefixes, special chars, converts to lowercase)
    const sanitizedSegment = sanitizeSegment(
      resolvedSegment.replace(/^\d+\.\s*/, '')
    );

    // Add the final sanitized segment to our list
    resolvedPathSegments.push(sanitizedSegment);
  }

  // 3. Construct the final directory path by joining resolved segments
  const finalDirPath = resolvedPathSegments.join('/');

  // 4. Append the original filename (now lowercased)
  const finalPathWithExt = finalDirPath
    ? `${finalDirPath}/${filename}`
    : filename;

  // 5. Normalize the final path
  const normalizedPath = normalizePath(finalPathWithExt);

  // 6. Remove .md extension if present
  if (normalizedPath.endsWith('.md')) {
    return normalizedPath.slice(0, -3);
  }
  return normalizedPath;
}
