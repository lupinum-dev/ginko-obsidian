// src/frameworks/ginko/transformer/assetProcessor.ts

import path from 'path';
import type { GinkoState } from '../ginkoState';
import type {
  AssetFileAction,
  AssetReference,
  AssetStateAction,
  GinkoSettings
} from '../types';
import { escapeRegExp } from '../utils/helpers';
import { extractImageDimensions } from '../utils/imageUtils';
import { toUID } from '../utils/uid';

// Define common image extensions
const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.avif'];

/**
 * Extracts the file extension from a path, including the dot.
 *
 * @param path - The file path to extract the extension from.
 * @returns The file extension with dot (e.g., '.png') or empty string if no extension.
 */
function getFileExtension(path: string): string {
  const lastDotIndex = path.lastIndexOf('.');
  if (lastDotIndex === -1) return '';
  return path.substring(lastDotIndex);
}

/**
 * Normalizes an image path by decoding URL-encoded characters
 * This ensures consistent path comparison regardless of URL encoding
 *
 * @param path - The image path to normalize
 * @returns Normalized path with spaces and other characters decoded
 */
function normalizeImagePath(path: string): string {
  try {
    // Decode URL-encoded characters
    return decodeURIComponent(path);
  } catch (error) {
    // If decoding fails (e.g., invalid encoding), return the original path
    return path;
  }
}

/**
 * Processes image references found in content to determine required asset actions.
 *
 * @param imagePaths - Array of relative image paths found in the content.
 * @param registeredAssets - The current map of asset IDs to referencing file paths from the state.
 * @param referencingFilePath - The vault path of the file containing these image references.
 * @param context - The type of event ('create', 'modify', 'rename') influencing action determination.
 * @param settings - Ginko configuration settings.
 * @returns An array of AssetReference objects.
 */
export function processAssetReferences(
  imagePaths: string[],
  registeredAssets: GinkoState['registeredAssets'],
  referencingFilePath: string,
  context: 'create' | 'modify' | 'rename',
  settings: GinkoSettings
): AssetReference[] {
  if (!imagePaths.length) return [];

  const assets = registeredAssets || {};
  const baseAssetPath = `${settings.ginkoPublicPath}${settings.ginkoAssetsPath}`;

  // Pre-compute all asset IDs and extensions at once
  // Use normalized paths for consistent ID generation
  const assetInfoMap = new Map(
    imagePaths.map((path) => {
      const normalizedPath = normalizeImagePath(path);
      return [
        path, // Keep original path as key for lookup
        {
          id: toUID(normalizedPath), // Use normalized path for ID generation
          extension: getFileExtension(path),
          normalizedPath // Store normalized path
        }
      ];
    })
  );

  // Process all imagePaths to determine actions
  const assetReferences = imagePaths.map((imagePath) => {
    const pathInfo = assetInfoMap.get(imagePath)!;
    const assetId = pathInfo.id;
    const extension = pathInfo.extension;
    const assetPath = `${baseAssetPath}${assetId}${extension}`;

    // Default actions for new assets
    let fileAction: AssetFileAction = 'deploy';
    let stateAction: AssetStateAction = 'register';

    const registeredAssetInfo = assets[assetPath];
    if (registeredAssetInfo) {
      // Defensively check if referencingPaths is an array before using .includes
      const isAlreadyReferenced =
        Array.isArray(registeredAssetInfo.referencingPaths) &&
        registeredAssetInfo.referencingPaths.includes(referencingFilePath);

      // Simplified action determination logic
      fileAction = 'skip'; // Almost always skip if asset exists

      if (
        context === 'create' ||
        (context === 'modify' && !isAlreadyReferenced)
      ) {
        stateAction = 'register';
      } else if (context === 'rename') {
        stateAction = 'rename';
      } else {
        stateAction = 'skip';
      }
    }

    // Always carry originalPath so downstream transforms can rewrite content
    const assetRef: AssetReference = {
      id: assetId,
      path: assetPath,
      fileAction,
      stateAction,
      originalPath: imagePath
    };

    // Always include metadata if it exists in registered assets
    if (registeredAssetInfo?.metadata) {
      assetRef.metadata = { ...registeredAssetInfo.metadata };
    }

    return assetRef;
  });

  return assetReferences;
}

/**
 * Identifies assets that should be deleted due to a file deletion.
 *
 * @param filePath - Path to the file being deleted
 * @param state - Current Ginko state
 * @param settings - Ginko configuration settings
 * @returns Asset references for deletion
 */
export function processAssetDeletions(
  filePath: string,
  state: GinkoState,
  settings: GinkoSettings
): AssetReference[] {
  const registeredAssets = state.registeredAssets || {};
  const result: AssetReference[] = [];

  // For each registered asset, check if it's referenced by this file
  for (const [assetPath, assetInfo] of Object.entries(registeredAssets)) {
    // Defensively check if referencingPaths is an array before using .includes
    if (
      Array.isArray(assetInfo.referencingPaths) &&
      assetInfo.referencingPaths.includes(filePath)
    ) {
      // Extract asset ID from the path
      const assetId = assetPath.substring(
        (settings.ginkoPublicPath + settings.ginkoAssetsPath).length,
        assetPath.lastIndexOf('.')
      );

      // Determine if this is the last reference to the asset
      const isLastReference = assetInfo.referencingPaths.length === 1;

      // Add asset reference
      const assetRef: AssetReference = {
        id: assetId,
        path: assetPath,
        fileAction: isLastReference ? 'delete' : 'skip',
        stateAction: 'unregister'
      };

      // Include metadata if available
      if (assetInfo.metadata) {
        assetRef.metadata = { ...assetInfo.metadata };
      }

      result.push(assetRef);
    }
  }

  return result;
}

/**
 * Processes image references found in content to determine required asset actions
 * and extracts image dimensions when appropriate.
 *
 * @param imagePaths - Array of relative image paths found in the content.
 * @param registeredAssets - The current map of asset IDs to referencing file paths from the state.
 * @param referencingFilePath - The vault path of the file containing these image references.
 * @param context - The type of event ('create', 'modify', 'rename') influencing action determination.
 * @param settings - Ginko configuration settings.
 * @param vault - Optional vault object to get basePath for image dimensions.
 * @returns A promise resolving to an array of AssetReference objects with dimensions.
 */
export async function processAssetReferencesWithDimensions(
  imagePaths: string[],
  registeredAssets: GinkoState['registeredAssets'],
  referencingFilePath: string,
  context: 'create' | 'modify' | 'rename',
  settings: GinkoSettings,
  vault?: any
): Promise<AssetReference[]> {
  if (!imagePaths.length) return [];

  // First get the basic references (sync operation)
  const baseReferences = processAssetReferences(
    imagePaths,
    registeredAssets,
    referencingFilePath,
    context,
    settings
  );

  // Then process dimensions in parallel (async)
  return Promise.all(
    baseReferences.map(async (ref) => {
      // AssetReference type has been updated to include metadata
      const refWithMeta = ref as AssetReference & {
        metadata?: { width?: number; height?: number };
      };

      // Only attempt dimension extraction for image files
      const isImage =
        ref.originalPath &&
        IMAGE_EXTENSIONS.includes(
          getFileExtension(ref.originalPath).toLowerCase()
        );

      // For new image assets that need to be deployed, extract dimensions
      if (isImage && ref.fileAction === 'deploy' && ref.originalPath) {
        try {
          const dimensions = await extractImageDimensions(
            ref.originalPath,
            vault
          );
          if (dimensions) {
            refWithMeta.metadata = {
              width: dimensions.width,
              height: dimensions.height
            };
            return refWithMeta;
          }
        } catch (error) {
          console.error(
            `Failed to extract dimensions for ${ref.originalPath}:`,
            error
          );
        }
      }
      // For existing assets (skip, register, or rename), try to get dimensions from state
      // No need to check isImage here again, as metadata should only exist for images in the state
      else if (
        ref.stateAction === 'skip' ||
        ref.stateAction === 'register' ||
        ref.stateAction === 'rename'
      ) {
        // First check if metadata was already copied in processAssetReferences
        if (refWithMeta.metadata?.width && refWithMeta.metadata?.height) {
          return refWithMeta;
        }

        // Otherwise try to get it from the state
        const assetState = registeredAssets?.[ref.path];
        if (assetState?.metadata?.width && assetState?.metadata?.height) {
          refWithMeta.metadata = {
            width: assetState.metadata.width,
            height: assetState.metadata.height
          };
          return refWithMeta;
        }
      }
      return ref;
    })
  );
}

/**
 * Replaces relative image paths in markdown content with their UID-based paths
 * and adds dimension information if available.
 * Also identifies thumbnail images marked with the thumbnailImageSyntax.
 *
 * @param content - The markdown content string.
 * @param imagePaths - Array of original relative image paths found in the content.
 * @param assetReferences - Array of asset references with metadata.
 * @param settings - Ginko configuration settings.
 * @returns Object containing transformed content and thumbnail metadata if found.
 */
export function transformImageContentWithDimensions(
  content: string,
  imagePaths: string[],
  assetReferences: AssetReference[],
  settings: GinkoSettings
): {
  content: string;
  thumbnailInfo?: {
    path: string;
    width?: number;
    height?: number;
    originalImagePath: string;
  };
} {
  if (!imagePaths.length) return { content };

  // Create lookup maps for efficiency
  const assetRefMap = new Map<
    string,
    AssetReference & { metadata?: { width?: number; height?: number } }
  >();
  for (const ref of assetReferences) {
    // Use originalPath as the key for lookup
    if (ref.originalPath) {
      assetRefMap.set(
        ref.originalPath,
        ref as AssetReference & {
          metadata?: { width?: number; height?: number };
        }
      );
    }
  }

  let newContent = content;
  let thumbnailInfo:
    | {
        path: string;
        width?: number;
        height?: number;
        originalImagePath: string;
      }
    | undefined;

  // Check if thumbnailImageSyntax is defined in settings
  const thumbnailSyntax = settings.thumbnailImageSyntax || '#hero';

  // Process unique paths to avoid issues with replacing the same path multiple times incorrectly
  const uniqueImagePaths = [...new Set(imagePaths)];

  for (const originalImagePath of uniqueImagePaths) {
    const assetRef = assetRefMap.get(originalImagePath);
    if (!assetRef) continue;

    const extension = getFileExtension(originalImagePath);
    const newImagePath = `${settings.ginkoAssetsPath}${assetRef.id}${extension}`;

    // Regex to find ![alt|optional_size](originalImagePath)
    // Capture groups:
    // 1: The full prefix `![alt|optional_size]`
    // 2: The alt text part (excluding any existing |size)
    // 3: The optional existing size part (e.g., 300 or 800x600)
    // 4: The literal originalImagePath
    const escapedOriginalPath = escapeRegExp(originalImagePath);
    const specificImageRegex = new RegExp(
      `(!\\\[([^|\\\]]*)(?:\\|([^\\\]]*))?\\])\\(${escapedOriginalPath}\\)`,
      'g'
    );

    // Track if this image was found as a thumbnail
    let isThumbnail = false;

    newContent = newContent.replace(
      specificImageRegex,
      (match, prefixPart, altText, existingSize, pathPart) => {
        // Check if alt text contains the thumbnail syntax
        const hasThumbnailSyntax = altText && altText.includes(thumbnailSyntax);

        // If this is a thumbnail image and we haven't found one yet, store the info
        if (hasThumbnailSyntax && !thumbnailInfo && assetRef.path) {
          // Generate web-friendly path without the ginkoPublicPath prefix
          const webThumbnailPath = `${settings.ginkoAssetsPath}${assetRef.id}${extension}`;
          thumbnailInfo = {
            path: webThumbnailPath,
            width: assetRef.metadata?.width,
            height: assetRef.metadata?.height,
            originalImagePath
          };
          isThumbnail = true;

          // Remove the thumbnail syntax from the alt text
          const cleanedAltText = altText.replace(thumbnailSyntax, '').trim();

          // If this is a thumbnail and we want to hide it from content, return empty string
          if (hasThumbnailSyntax) {
            return '';
          }

          // Otherwise update the alt text without the syntax
          prefixPart = `![${cleanedAltText}${existingSize ? '|' + existingSize : ''}]`;
        }

        // Start with the original prefix (contains alt text and potentially existing size)
        let finalTag = prefixPart;

        // Add the new path
        finalTag += `(${newImagePath})`;

        // Append dimensions as suffix if available
        if (assetRef.metadata?.width && assetRef.metadata?.height) {
          finalTag += `{width=${assetRef.metadata.width} height=${assetRef.metadata.height}}`;
        }

        return finalTag;
      }
    );

    // Also replace ginko media shortcodes (:ginko-image/audio/video{src="..." ...})
    const ginkoMediaRegex = new RegExp(
      `(:ginko-(?:image|audio|video)\\{[^}]*?src=)(["'])${escapedOriginalPath}\\2`,
      'gi'
    );
    newContent = newContent.replace(
      ginkoMediaRegex,
      (_, prefix, quote) => `${prefix}${quote}${newImagePath}${quote}`
    );
  }

  return { content: newContent, thumbnailInfo };
}

/**
 * Replaces relative image paths in markdown content with their UID-based paths.
 * Legacy version without dimensions for backward compatibility.
 *
 * @param content - The markdown content string.
 * @param imagePaths - Array of original relative image paths found in the content.
 * @param settings - Ginko configuration settings.
 * @returns The content string with image paths transformed.
 */
export function transformImageContent(
  content: string,
  imagePaths: string[],
  settings: GinkoSettings
): string {
  if (!imagePaths.length) return content;

  const assetUrlPrefix = settings.ginkoAssetsPath;

  // Create a map of original paths to transformed paths
  const pathTransformations = new Map(
    imagePaths.map((path) => {
      const extension = getFileExtension(path);
      return [path, `${assetUrlPrefix}${toUID(path)}${extension}`];
    })
  );

  // Create a single regex pattern for all paths to reduce regex operations
  const pathPattern = imagePaths.map((path) => escapeRegExp(path)).join('|');

  if (!pathPattern) return content;

  // Single regex operation to replace all image references
  const imageRefPattern = new RegExp(
    `!\\[([^\\]]*?)\\]\\((${pathPattern})\\)`,
    'g'
  );

  let transformedContent = content.replace(
    imageRefPattern,
    (_, altText, originalPath) =>
      `![${altText}](${pathTransformations.get(originalPath)})`
  );

  // Also handle ginko media shortcodes (:ginko-image/audio/video{src="..."})
  const ginkoMediaPattern = new RegExp(
    `(:ginko-(?:image|audio|video)\\{[^}]*?src=)(["'])(${pathPattern})\\2`,
    'gi'
  );
  transformedContent = transformedContent.replace(
    ginkoMediaPattern,
    (_, prefix, quote, originalPath) =>
      `${prefix}${quote}${pathTransformations.get(originalPath)}${quote}`
  );

  return transformedContent;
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
export function findRemovedAssetReferences(
  filePath: string,
  currentImagePaths: string[],
  state: GinkoState,
  settings: GinkoSettings
): AssetReference[] {
  const registeredAssets = state.registeredAssets || {};
  const publicAssetBasePath = `${settings.ginkoPublicPath}${settings.ginkoAssetsPath}`;

  // Create a set of UIDs for the current image paths
  // Normalize paths before generating UIDs to handle URL-encoded characters
  const currentAssetUIDs = new Set(
    currentImagePaths.map((imagePath) => {
      const normalizedPath = normalizeImagePath(imagePath);
      return toUID(normalizedPath);
    })
  );

  const removedAssetRefs: AssetReference[] = [];

  // For each registered asset, check if it was referenced by this file but is now missing
  for (const [assetPath, assetInfo] of Object.entries(registeredAssets)) {
    if (assetInfo.referencingPaths.includes(filePath)) {
      // Extract asset ID (UID) from the path
      const assetId = assetPath.substring(
        publicAssetBasePath.length,
        assetPath.lastIndexOf('.')
      );

      // Check if any of the current image paths maps to this asset ID
      const isStillReferenced = currentAssetUIDs.has(assetId);

      if (!isStillReferenced) {
        // Determine if this is the last reference to the asset
        const isLastReference = assetInfo.referencingPaths.length === 1;

        // Add asset reference for removal
        const assetRef: AssetReference = {
          id: assetId,
          path: assetPath,
          fileAction: isLastReference ? 'delete' : 'skip',
          stateAction: 'unregister'
        };

        // Include metadata if available
        if (assetInfo.metadata) {
          assetRef.metadata = { ...assetInfo.metadata };
        }

        removedAssetRefs.push(assetRef);
      }
    }
  }

  return removedAssetRefs;
}
