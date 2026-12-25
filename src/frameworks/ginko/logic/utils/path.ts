// src/frameworks/ginko/utils/path.ts
import type { GinkoSettings } from '../types'; // Import for settings structure

// Precompile regular expressions for better performance
const LOCALE_SUFFIX_REGEX = /__([a-zA-Z-]+)(?:\.[^.]+)?$/;
const CLEAN_LOCALE_SUFFIX_REGEX = /__[a-zA-Z-]+$/; // Used for checking existence before removing
// const FILENAME_PARTS_REGEX = /^(.*?)\/?([^/]+?)(\.[^.]+)?$/; // Not used in new approach
const NUMERIC_PREFIX_REGEX = /^(\d+)(?:[.)])?\.?\s*(.*)$/;
const FILENAME_EXTENSION_REGEX = /^(.+?)(\.[^.]+)?$/;
const COLOCATION_ID_REGEX = /^(?:(\d+)[.)]?\s*)?.*?-\s*([a-zA-Z0-9]+)\+$/;
const COLOCATION_PREFIX_REGEX = /^(\d+)[.)]?\s*.*\+$/;
const FILENAME_PREFIX_REGEX = /^\d+[.)]?\s*/;
const CLEANED_NUMERIC_PREFIX_REGEX = /^\d+\./; // Regex to remove standardized numeric prefix like "001."

/**
 * Extracts a locale suffix (e.g., "__en") from a filename or path segment,
 * if present and supported.
 *
 * @param segment - The string to check (e.g., "file__en.md" or ".md__en").
 * @param locales - An array of supported locale codes (e.g., ['en', 'de']).
 * @returns The extracted locale code (e.g., "en") or null if no valid suffix is found.
 */
export function extractLocale(
  segment: string,
  locales: string[]
): string | null {
  const match = segment.match(LOCALE_SUFFIX_REGEX);
  return match && locales.includes(match[1]) ? match[1] : null;
}

/**
 * Checks if a path segment represents a colocation folder (ends with '+').
 * @param segment - The path segment to check.
 * @returns True if the segment is a colocation folder, false otherwise.
 */
function isColocationFolder(segment: string): boolean {
  return segment.endsWith('+');
}

/**
 * Cleans a file path according to Ginko conventions:
 * 1. Decodes URI components.
 * 2. Removes the locale suffix (if `settings.i18n.multipleLocales` is true).
 * 3. Processes colocation folders (folders with a '+' suffix) to extract prefix/ID.
 * 4. Standardizes numerical prefixes (e.g., "1." -> "001." based on `settings.numberalPrefixBase`),
 *    prioritizing colocation prefix.
 * 5. Appends colocation ID if applicable.
 * 6. Ensures the file has a ".md" extension.
 * 7. Sanitizes path components.
 * 8. If `isLinkPath` is true, removes the standardized numeric prefix from the filename.
 *
 * @param path - The original file path (e.g., "A/B/1.C%20- gg346j+/example__de.md").
 * @param settings - The Ginko configuration settings.
 * @param isLinkPath - Optional. If true, removes the numeric prefix from the final filename. Defaults to false.
 * @returns The cleaned path (e.g., "A/B/001.example-gg346j.md" or "A/B/example-gg346j.md" if isLinkPath=true).
 */
export function cleanPath(
  path: string,
  settings: GinkoSettings,
  isLinkPath = false
): string {
  // 0. Decode URI components first
  let decodedPath = path;
  let prevPath = ''; // Declare prevPath here to be accessible in catch
  try {
    while (decodedPath !== prevPath) {
      prevPath = decodedPath;
      decodedPath = decodeURIComponent(decodedPath);
    }
  } catch (e) {
    console.warn(`Failed to decode URI path: ${path}`, e);
    // Continue with potentially partially decoded path or original path
    decodedPath = prevPath || path; // Now prevPath is accessible
  }

  // 1. Separate directory and full filename (including extension)
  const lastSlashIndex = decodedPath.lastIndexOf('/');
  const dirPath =
    lastSlashIndex === -1 ? '' : decodedPath.substring(0, lastSlashIndex);
  const fullFilename =
    lastSlashIndex === -1
      ? decodedPath
      : decodedPath.substring(lastSlashIndex + 1);

  // 2. Separate base filename and extension
  const extMatch = fullFilename.match(FILENAME_EXTENSION_REGEX);
  let baseFilename = extMatch?.[1] || fullFilename;
  let ext = extMatch?.[2] || ''; // Keep original extension or empty

  // 3. Remove locale suffix from BASE filename if needed
  if (settings.i18n.multipleLocales) {
    const extractedLocale = extractLocale(baseFilename, settings.i18n.locales);
    if (extractedLocale) {
      // More robust removal using the found locale length
      const suffix = '__' + extractedLocale;
      if (baseFilename.endsWith(suffix)) {
        baseFilename = baseFilename.substring(
          0,
          baseFilename.length - suffix.length
        );
      }
    }
    // Also attempt removal from extension (less common but possible)
    if (ext) {
      const extLocale = extractLocale(ext, settings.i18n.locales);
      if (extLocale) {
        const extSuffix = '__' + extLocale;
        if (ext.endsWith(extSuffix)) {
          ext = ext.substring(0, ext.length - extSuffix.length);
        }
      }
    }
  }

  // 4. Process directory path for colocation info
  let processedDirPath = '';
  let prefix: string | null = null;
  let idSuffix: string | null = null;
  if (dirPath) {
    const dirSegments = dirPath.split('/');
    const resultSegments: string[] = [];
    for (const segment of dirSegments) {
      if (isColocationFolder(segment)) {
        const useColocationIds = settings?.colocationFolderIds === true;
        if (useColocationIds && segment.includes(' - ')) {
          const cleanSegment = segment.replace(/\s+/g, ' ').trim();
          const idMatch = cleanSegment.match(COLOCATION_ID_REGEX);
          if (idMatch) {
            prefix = idMatch[1] || prefix;
            idSuffix = idMatch[2];
          } else {
            const prefixMatchFallback = segment.match(COLOCATION_PREFIX_REGEX);
            if (prefixMatchFallback) {
              prefix = prefixMatchFallback[1] || prefix;
            }
          }
        } else {
          const prefixMatch = segment.match(COLOCATION_PREFIX_REGEX);
          if (prefixMatch) {
            prefix = prefixMatch[1] || prefix;
          }
        }
        // Colocation folder itself is *not* added to the processed dir path
      } else {
        resultSegments.push(segment);
      }
    }
    processedDirPath = resultSegments.join('/');
  }

  // 5. Handle numerical prefix (prioritize colocation prefix)
  let finalBaseFilename = baseFilename;
  if (prefix) {
    // Remove any existing prefix from the original filename part
    finalBaseFilename = baseFilename.replace(FILENAME_PREFIX_REGEX, '');
    const paddedPrefix = prefix
      .toString()
      .padStart(settings.numberalPrefixBase, '0');
    finalBaseFilename = `${paddedPrefix}.${finalBaseFilename}`;
  } else {
    // Check filename for prefix if no colocation prefix exists
    const prefixMatch = baseFilename.match(NUMERIC_PREFIX_REGEX);
    if (prefixMatch) {
      const number = Number.parseInt(prefixMatch[1], 10);
      const restOfFilename = prefixMatch[2];
      const paddedNumber = number
        .toString()
        .padStart(settings.numberalPrefixBase, '0');
      finalBaseFilename = `${paddedNumber}.${restOfFilename}`;
    }
  }

  // 6. Append colocation ID suffix if present and enabled
  // Ensure ID is only appended if the setting is explicitly true
  if (idSuffix && settings.colocationFolderIds === true) {
    finalBaseFilename += `-${idSuffix}`;
  }

  // 7. Ensure correct extension (default to .md if none)
  const finalExt = ext || '.md';
  // Check if filename *already* ends with the final extension before appending
  if (finalBaseFilename.endsWith(finalExt)) {
    // Do nothing, extension is already correct
  } else {
    finalBaseFilename = finalBaseFilename + finalExt;
  }
  let cleanedFilename = finalBaseFilename;

  // 8. Remove numeric prefix from filename if it's a link path
  if (isLinkPath) {
    cleanedFilename = cleanedFilename.replace(CLEANED_NUMERIC_PREFIX_REGEX, '');
  }

  // 9. Reconstruct the full path
  const finalPath = processedDirPath
    ? `${processedDirPath}/${cleanedFilename}`
    : cleanedFilename;

  // 10. Sanitize path components - preserve spaces and non-ASCII characters
  return finalPath;
}

/**
 * Checks if a given path corresponds to a Ginko metadata file (`_meta.md`).
 *
 * @param path - The file path to check.
 * @returns True if the path ends with "/_meta.md" or is exactly "_meta.md" (for root).
 */
export function isMetaFile(path: string): boolean {
  if (typeof path !== 'string') {
    console.error(
      '[isMetaFile] path is not a string:',
      path,
      'Type:',
      typeof path,
      new Error().stack
    );
    return false;
  }
  // Check for both cases: files in a directory ("some/path/_meta.md") and in the root ("_meta.md")
  const result = path.endsWith('/_meta.md') || path === '_meta.md';
  return result;
}

/**
 * Extracts the directory portion of a file path.
 *
 * @param path - The full file path (e.g., "a/b/c/file.md").
 * @returns The directory path (e.g., "a/b/c") or an empty string if the file is in the root.
 */
export function getDirectoryPath(path: string): string {
  if (typeof path !== 'string') {
    console.error(
      '[getDirectoryPath] path is not a string:',
      path,
      'Type:',
      typeof path,
      new Error().stack
    );
    return '';
  }
  const lastSlashIndex = path.lastIndexOf('/');
  // If no slash is found, it's in the root, return empty string.
  // Otherwise, return the substring up to the last slash.
  const result = lastSlashIndex === -1 ? '' : path.substring(0, lastSlashIndex);
  return result;
}
