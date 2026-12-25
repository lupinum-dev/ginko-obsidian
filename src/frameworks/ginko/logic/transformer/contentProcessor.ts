// src/frameworks/ginko/transformer/contentProcessor.ts

import slugify from 'slugify'; // Import the library
import type { GinkoState } from '../ginkoState';
import type {
  AssetReference,
  GinkoSettings,
  RawGinkoEvent,
  TransformedContentPayload,
  TransformedDeletePayload,
  TransformedGinkoEvent,
  TransformedRenamePayload
} from '../types';
import { extractImageReferences, parseMarkdown } from '../utils/content';
import { cleanPath, extractLocale } from '../utils/path';
import { toUID } from '../utils/uid';
import {
  processAssetDeletions,
  processAssetReferences,
  processAssetReferencesWithDimensions,
  transformImageContent,
  transformImageContentWithDimensions
} from './assetProcessor';
import { buildEffectiveMetaSlugs, resolveLinkTargetPath } from './metaUtils';

/**
 * Determines the locale of a file path based on settings.
 *
 * @param filePath - The file path to analyze
 * @param settings - Ginko configuration settings
 * @returns The locale code or null if multiple locales are disabled
 */
function determineLocale(
  filePath: string,
  settings: GinkoSettings
): string | null {
  if (!settings.i18n.multipleLocales) {
    return null;
  }

  return (
    extractLocale(filePath, settings.i18n.locales) ??
    settings.i18n.defaultLocale
  );
}

/**
 * Transforms internal Markdown links (not images, not http/https) within content
 * by applying the cleanPath function and resolving overrides.
 * Ignores links inside fenced, indented, or inline code blocks.
 *
 * @param content - The Markdown content string.
 * @param settings - Ginko configuration settings.
 * @param state - The current Ginko state (needed for resolving overrides).
 * @param sourceNoteLocale - The locale of the note containing the link.
 * @returns Content with internal link paths cleaned, resolved, and anchors slugified.
 */
function transformInternalLinks(
  content: string,
  settings: GinkoSettings,
  state: GinkoState,
  sourceNoteLocale: string
): string {
  const lines = content.split('\n');
  const resultLines: string[] = [];
  let inFencedCodeBlock = false;

  for (const line of lines) {
    // 1. Handle Fenced Code Blocks
    if (line.trimStart().startsWith('```')) {
      inFencedCodeBlock = !inFencedCodeBlock;
      resultLines.push(line); // Keep the fence line
      continue;
    }
    if (inFencedCodeBlock) {
      resultLines.push(line); // Keep lines inside fences as is
      continue;
    }

    // 2. Handle Indented Code Blocks
    if (line.startsWith('    ') || line.startsWith('\t')) {
      resultLines.push(line); // Keep indented lines as is
      continue;
    }

    // 3. Process regular lines for inline code and links
    let processedLine = '';
    let scanIndex = 0;
    let inInlineCode = false;

    while (scanIndex < line.length) {
      // Find next backtick or potential link start `[` (not `![`)
      let nextBacktickIndex = -1;
      let tempIndex = scanIndex;
      while ((tempIndex = line.indexOf('`', tempIndex)) !== -1) {
        if (tempIndex === 0 || line[tempIndex - 1] !== '\\') {
          nextBacktickIndex = tempIndex;
          break;
        }
        tempIndex++;
      }

      let nextLinkStartIndex = -1;
      tempIndex = scanIndex;
      while ((tempIndex = line.indexOf('[', tempIndex)) !== -1) {
        if (tempIndex === 0 || line[tempIndex - 1] !== '!') {
          // Check it's not an image
          nextLinkStartIndex = tempIndex;
          break;
        }
        tempIndex++;
      }

      let nextRelevantIndex = -1;
      let isBacktick = false;
      let isLink = false;

      // Determine the nearest relevant token
      if (
        nextBacktickIndex !== -1 &&
        (nextLinkStartIndex === -1 || nextBacktickIndex < nextLinkStartIndex)
      ) {
        nextRelevantIndex = nextBacktickIndex;
        isBacktick = true;
      } else if (nextLinkStartIndex !== -1) {
        nextRelevantIndex = nextLinkStartIndex;
        isLink = true;
      } else {
        // No more backticks or links found on the line
        processedLine += line.substring(scanIndex);
        break;
      }

      // Append text before the token
      processedLine += line.substring(scanIndex, nextRelevantIndex);

      if (isBacktick) {
        processedLine += '`';
        inInlineCode = !inInlineCode;
        scanIndex = nextRelevantIndex + 1;
      } else if (isLink) {
        if (!inInlineCode) {
          // Found a potential link start '[' at nextRelevantIndex
          // Look for the closing ']'
          const closingBracketIndex = line.indexOf(']', nextRelevantIndex + 1);
          if (
            closingBracketIndex !== -1 &&
            line.charAt(closingBracketIndex + 1) === '('
          ) {
            // Found '](' pattern
            const openingParenIndex = closingBracketIndex + 1;
            // Find the closing ')'
            const closingParenIndex = line.indexOf(')', openingParenIndex + 1);
            if (closingParenIndex !== -1) {
              // We have a full ![...] (...) structure candidate
              const linkText = line.substring(
                nextRelevantIndex + 1,
                closingBracketIndex
              );
              const linkTarget = line.substring(
                openingParenIndex + 1,
                closingParenIndex
              );
              const fullMatchText = line.substring(
                nextRelevantIndex,
                closingParenIndex + 1
              );

              // Check if it's an external/protocol link *before* trying to transform
              // Allows letters, numbers, plus, period, hyphen in protocol name
              if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(linkTarget)) {
                // It's an external/protocol link, append original and advance
                processedLine += fullMatchText;
                scanIndex = nextRelevantIndex + fullMatchText.length;
              } else {
                // It's an internal link, try to transform
                try {
                  // --- Link Transformation Logic ---
                  if (linkTarget.startsWith('#')) {
                    const anchorPart = linkTarget.substring(1);
                    const decodedAnchor = decodeURIComponent(anchorPart);
                    const slugifiedAnchor = slugify(decodedAnchor, {
                      lower: true
                    });
                    processedLine += `[${linkText}](#${slugifiedAnchor})`;
                  } else {
                    const hashIndex = linkTarget.indexOf('#');
                    let linkPath = linkTarget;
                    let anchorPart = '';
                    if (hashIndex !== -1) {
                      linkPath = linkTarget.substring(0, hashIndex);
                      anchorPart = linkTarget.substring(hashIndex + 1);
                    }
                    const cleanedLinkPath = cleanPath(linkPath, settings, true);
                    let resolvedLinkPath = resolveLinkTargetPath(
                      cleanedLinkPath,
                      state,
                      settings,
                      sourceNoteLocale
                    );

                    // If the original linkPath was exactly "/" and it resolved to empty,
                    // but there's an anchor, restore the "/" to ensure links like "/#anchor" are correct.
                    if (
                      linkPath === '/' &&
                      resolvedLinkPath === '' &&
                      anchorPart
                    ) {
                      resolvedLinkPath = '/';
                    }

                    let finalAnchor = '';
                    if (anchorPart) {
                      const decodedAnchor = decodeURIComponent(anchorPart);
                      finalAnchor =
                        '#' + slugify(decodedAnchor, { lower: true });
                    }
                    processedLine += `[${linkText}](${resolvedLinkPath}${finalAnchor})`;
                  }
                  // --- End Link Transformation Logic ---
                  scanIndex = nextRelevantIndex + fullMatchText.length;
                } catch (e) {
                  console.error('Link transformation failed:', e);
                  processedLine += fullMatchText; // Append original on error
                  scanIndex = nextRelevantIndex + fullMatchText.length;
                }
              }
            } else {
              // No closing ')', treat '[' as literal
              processedLine += '[';
              scanIndex = nextRelevantIndex + 1;
            }
          } else {
            // No '](' pattern, treat '[' as literal
            processedLine += '[';
            scanIndex = nextRelevantIndex + 1;
          }
        } else {
          // In inline code, treat '[' as literal
          processedLine += '[';
          scanIndex = nextRelevantIndex + 1;
        }
      }
    }
    resultLines.push(processedLine);
  }

  return resultLines.join('\n');
}

/**
 * Creates base content payload with common properties for content events
 *
 * @param filePath - Path to the content file
 * @param content - Raw file content
 * @param state - Current Ginko state
 * @param settings - Ginko configuration settings
 * @param context - Event context (create, modify, or rename)
 * @param vault - Optional vault parameter
 * @returns Promise resolving to common payload structure for content operations
 */
async function createBaseContentPayload(
  filePath: string,
  content: string,
  state: GinkoState,
  settings: GinkoSettings,
  context: 'create' | 'modify' | 'rename',
  vault?: any
): Promise<TransformedContentPayload> {
  const {
    metadata,
    content: mainContent,
    frontmatterLineOffset,
    frontmatterPrefix
  } = parseMarkdown(content);
  const locale = determineLocale(filePath, settings);
  const resolvedLocale = locale ?? settings.i18n.defaultLocale;
  const imagePaths = extractImageReferences(mainContent);

  // Extract colocation folder ID if enabled in settings
  if (settings.colocationFolderIds === true) {
    // First decode the path to handle URL-encoded spaces
    try {
      const decodedPath = decodeURIComponent(filePath);
      // Use regex to find the colocation ID in the file path
      const colocationRegex = /\s-\s([a-zA-Z0-9]+)\+/;
      const match = decodedPath.match(colocationRegex);
      if (match && match[1]) {
        metadata.colocationFolderId = match[1];
      }
    } catch (error) {
      // If there's an error decoding, try with the original path
      const colocationRegex = /\s-\s([a-zA-Z0-9]+)\+/;
      const match = filePath.match(colocationRegex);
      if (match && match[1]) {
        metadata.colocationFolderId = match[1];
      }
    }
  }

  let processedContent = transformInternalLinks(
    mainContent,
    settings,
    state,
    resolvedLocale
  );

  const assetReferences = await processAssetReferencesWithDimensions(
    imagePaths,
    state.registeredAssets,
    filePath,
    context,
    settings,
    vault
  );

  // Use the updated version that can detect thumbnails
  const { content: contentWithImages, thumbnailInfo } =
    transformImageContentWithDimensions(
      processedContent, // Apply to already link-cleaned content
      imagePaths,
      assetReferences,
      settings
    );

  // Use the transformed content with images
  processedContent = contentWithImages;

  // If a thumbnail was found, add it to the metadata
  if (thumbnailInfo) {
    metadata.thumbnail = thumbnailInfo.path;
    if (thumbnailInfo.width) metadata.thumbnailWidth = thumbnailInfo.width;
    if (thumbnailInfo.height) metadata.thumbnailHeight = thumbnailInfo.height;
  }

  const effectiveMetaSlugs = buildEffectiveMetaSlugs(
    filePath,
    state,
    resolvedLocale,
    settings
  );

  const payload: TransformedContentPayload = {
    cleanPath: cleanPath(filePath, settings), // Clean the file's own path
    metadata,
    content: processedContent, // Use the fully processed content
    frontmatterLineOffset,
    frontmatterPrefix,
    effectiveMetaSlugs: effectiveMetaSlugs || {},
    assetReferences
  };

  if (settings.i18n.multipleLocales && locale) {
    payload.locale = locale;
  }

  return payload;
}

/**
 * Identifies assets that were previously referenced but are now missing from the content.
 * These assets need to be unregistered and potentially deleted.
 *
 * @param filePath - Path to the file being modified
 * @param currentImagePaths - Set of image paths found in the current content
 * @param state - Current Ginko state
 * @param settings - Ginko configuration settings
 * @returns Array of AssetReference objects for assets that need to be removed
 */
function findRemovedAssetReferences(
  filePath: string,
  currentImagePaths: string[],
  state: GinkoState,
  settings: GinkoSettings
): AssetReference[] {
  const registeredAssets = state.registeredAssets || {};
  const publicAssetBasePath = `${settings.ginkoPublicPath}${settings.ginkoAssetsPath}`;

  // Extract file extension properly
  function getFileExtension(path: string): string {
    const lastDotIndex = path.lastIndexOf('.');
    if (lastDotIndex === -1) return '';
    return path.substring(lastDotIndex);
  }

  // Get the full asset paths for currently referenced images
  const currentAssetPaths = new Set(
    currentImagePaths.map((imagePath) => {
      // Normalize (decode) the path *before* generating UID and appending extension
      // This ensures consistency with how state keys are generated in processAssetReferences
      const normalizedImagePath = decodeURIComponent(imagePath);
      const extension = getFileExtension(imagePath); // Get extension from original path
      const calculatedPath = `${publicAssetBasePath}${toUID(normalizedImagePath)}${extension}`;
      return calculatedPath;
    })
  );

  // Find asset references to remove (those in registered assets but not in current content)
  const removedReferences = Object.entries(registeredAssets)
    .filter(([assetPath, assetInfo]) => {
      const isReferencedByFile =
        Array.isArray(assetInfo.referencingPaths) &&
        assetInfo.referencingPaths.includes(filePath);
      const isInCurrentContent = currentAssetPaths.has(assetPath);
      return isReferencedByFile && !isInCurrentContent;
    })
    .map(([assetPath, assetInfo]) => {
      // Determine if other files still reference this asset
      const otherReferences = assetInfo.referencingPaths.filter(
        (refPath: string) => refPath !== filePath
      );
      const fileAction = otherReferences.length ? 'skip' : 'delete';

      // Extract the asset ID from the path (handling paths with or without extensions)
      let assetId;
      const lastDotIndex = assetPath.lastIndexOf('.');
      if (lastDotIndex !== -1 && lastDotIndex > assetPath.lastIndexOf('/')) {
        // Path has an extension
        assetId = assetPath.substring(publicAssetBasePath.length, lastDotIndex);
      } else {
        // Path has no extension
        assetId = assetPath.substring(publicAssetBasePath.length);
      }

      const assetRef: AssetReference = {
        id: assetId,
        path: assetPath,
        fileAction,
        stateAction: 'unregister'
      };

      if (assetInfo.metadata) {
        assetRef.metadata = { ...assetInfo.metadata };
      }

      return assetRef;
    });

  return removedReferences;
}

/**
 * Transforms a 'create' event for a regular content file.
 *
 * @param event - Raw event data
 * @param content - File content
 * @param state - Current Ginko state
 * @param settings - Ginko configuration settings
 * @param vault - Optional vault parameter
 * @returns Transformed event with create-specific payload
 */
export async function transformContentCreate(
  event: RawGinkoEvent,
  content: string,
  state: GinkoState,
  settings: GinkoSettings,
  vault?: any
): Promise<TransformedGinkoEvent> {
  const filePath = event.file.path;
  const payload = await createBaseContentPayload(
    filePath,
    content,
    state,
    settings,
    'create',
    vault
  );
  const result = {
    type: 'create' as const,
    vaultPath: filePath,
    rawContent: content,
    payload
  };
  return result;
}

/**
 * Transforms a 'modify' event for a regular content file.
 *
 * @param event - Raw event data
 * @param content - File content
 * @param state - Current Ginko state
 * @param settings - Ginko configuration settings
 * @param vault - Optional vault parameter
 * @returns Transformed event with modify-specific payload
 */
export async function transformContentModify(
  event: RawGinkoEvent,
  content: string,
  state: GinkoState,
  settings: GinkoSettings,
  vault?: any
): Promise<TransformedGinkoEvent> {
  const filePath = event.file.path;

  // 1. Create base payload (processes current assets)
  const basePayload = await createBaseContentPayload(
    filePath,
    content,
    state,
    settings,
    'modify',
    vault
  );

  // 2. Find assets that were previously referenced but are now removed.
  //    We need to compare the assets currently in the file *before* transformations
  //    (like image path rewriting) against the assets registered in the *current state*.
  //    Therefore, we re-parse the original content here to get the original image paths.
  const { content: rawMainContent } = parseMarkdown(content);
  const currentImagePaths = extractImageReferences(rawMainContent);

  const removedAssetReferences = findRemovedAssetReferences(
    filePath,
    currentImagePaths, // Use paths from raw content for comparison against state
    state, // Use the state *before* this modification
    settings
  );

  // 3. Combine current and removed asset references
  //    Ensure no duplicates by ID (shouldn't happen, but defensively check)
  const combinedReferencesMap = new Map<string, AssetReference>();

  // Add current references first
  (basePayload.assetReferences || []).forEach((ref) => {
    if (ref.id) {
      // Ensure ref.id exists
      combinedReferencesMap.set(ref.id, ref);
    }
  });

  // Add removed references, potentially overwriting if ID somehow clashed (unlikely)
  // More importantly, this adds the unregister/delete actions for removed assets
  removedAssetReferences.forEach((ref) => {
    if (ref.id) {
      // Ensure ref.id exists
      // If an asset ID is somehow present in both current and removed (e.g., path changed but ID didn't),
      // the 'removed' entry (with unregister) should likely take precedence in this specific scenario,
      // but typically they should be distinct sets.
      // Let's log a warning if we overwrite, as it might indicate an issue.
      if (combinedReferencesMap.has(ref.id)) {
        console.warn(
          `[transformContentModify] Asset ID ${ref.id} found in both current and removed references for ${filePath}. Prioritizing removed reference action.`
        );
      }
      combinedReferencesMap.set(ref.id, ref);
    }
  });

  const finalAssetReferences = Array.from(combinedReferencesMap.values());

  // 4. Create final payload
  const payload: TransformedContentPayload = {
    ...basePayload,
    assetReferences: finalAssetReferences // Use the combined list
  };

  // (metadata, content, locale, etc. are already set in basePayload)

  const result = {
    type: 'modify' as const,
    vaultPath: filePath,
    rawContent: content,
    payload
  };
  return result;
}

/**
 * Transforms a 'delete' event for a regular content file.
 *
 * @param event - Raw event data
 * @param state - Current Ginko state
 * @param settings - Ginko configuration settings
 * @returns Transformed event with delete-specific payload
 */
export async function transformContentDelete(
  event: RawGinkoEvent,
  state: GinkoState,
  settings: GinkoSettings
): Promise<TransformedGinkoEvent> {
  const filePath = event.file.path;

  // Get target path that needs to be deleted (if any)
  const targetPathToDelete = state.sourceTargetMap?.[filePath] ?? null;

  // Process any asset references that need to be deleted
  const assetReferences = processAssetDeletions(filePath, state, settings);

  // Determine the locale from the file path
  const locale = settings.i18n.multipleLocales
    ? (extractLocale(filePath, settings.i18n.locales) ??
      settings.i18n.defaultLocale)
    : undefined;

  const payload: TransformedDeletePayload = {
    targetPathToDelete,
    assetReferences
  };

  // Add locale if multipleLocales is enabled
  if (settings.i18n.multipleLocales && locale) {
    payload.locale = locale;
  }

  const result = {
    type: 'delete' as const,
    vaultPath: filePath,
    payload
  };
  return result;
}

/**
 * Transforms a 'rename' event for a regular content file.
 *
 * @param event - Raw event data
 * @param content - File content
 * @param state - Current Ginko state
 * @param settings - Ginko configuration settings
 * @param vault - Optional vault parameter
 * @returns Transformed event with rename-specific payload
 */
export async function transformContentRename(
  event: RawGinkoEvent,
  content: string,
  state: GinkoState,
  settings: GinkoSettings,
  vault?: any
): Promise<TransformedGinkoEvent> {
  const newPath = event.file.path;
  const oldPath = event.file.oldPath!;

  // Create base payload for the content at the new path
  const basePayload = await createBaseContentPayload(
    newPath,
    content,
    state,
    settings,
    'rename',
    vault
  );

  // Get the old target path from state for reference
  const oldTargetPath = state.sourceTargetMap?.[oldPath] ?? null;

  // Extend base payload with rename-specific properties
  const payload: TransformedRenamePayload = {
    ...basePayload,
    oldTargetPath
  };

  const result = {
    type: 'rename' as const,
    vaultPath: newPath,
    oldVaultPath: oldPath,
    rawContent: content,
    payload
  };
  return result;
}
