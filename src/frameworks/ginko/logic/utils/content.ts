import { parseYAML } from 'confbox';
// src/frameworks/ginko/utils/content.ts
import type { MetaProperty } from '../ginkoState'; // Ensure this is correctly imported if needed elsewhere

// Precompile regular expressions for better performance
const LABEL_PATTERN = /^slug(?:__([a-zA-Z-]+))?$/;
const PROPERTY_PATTERN = /^([a-zA-Z0-9_]+?)(?:__([a-zA-Z-]+))?$/;
// Regex to find standard Markdown image links: ![alt](path)
// - Alt text: matches anything except ']'
// - Path: matches anything except ')' and whitespace
const IMAGE_REGEX = /!\[[^\]]*\]\(([^)\s]+)\)/g;
// Regex to find ginko media shortcodes with a src attribute
const GINKO_MEDIA_REGEX =
  /:ginko-(?:image|audio|video)\{[^}]*?\bsrc\s*=\s*["']([^"'}\s]+)["'][^}]*\}/gi;
// Regex for fenced code blocks
const FENCED_CODE_REGEX = /```[\s\S]*?```/g;
// Regex for inline code blocks (simple version, doesn't handle escaped backticks inside)
const INLINE_CODE_REGEX = /`.*?`/g;

/**
 * Parses markdown content into metadata and main content
 * Optimized for performance with minimal string operations
 *
 * @param content - The markdown content to parse
 * @returns An object containing metadata and the main content
 */
export function parseMarkdown(content: string): {
  metadata: Record<string, any>;
  content: string;
  /** Number of lines (including delimiters) that precede the main content */
  frontmatterLineOffset: number;
  /** Raw prefix (frontmatter + trailing newline) before the main content, when present */
  frontmatterPrefix?: string;
} {
  const metadata: Record<string, any> = {};
  let frontmatterPrefix: string | undefined;
  let frontmatterLineOffset = 0;

  // Early return if no frontmatter (empty or no starting delimiter)
  if (!content || !content.startsWith('---')) {
    return { metadata, content, frontmatterLineOffset };
  }

  // Find the closing frontmatter delimiter
  const firstSeparatorIndex = content.indexOf('\n---');

  // If no valid frontmatter block, return the original content
  if (firstSeparatorIndex <= 3) {
    return { metadata, content, frontmatterLineOffset };
  }

  // Extract the frontmatter content (between the delimiters)
  const frontmatter = content.substring(4, firstSeparatorIndex);

  // Find where the main content starts after the frontmatter
  const contentStartIndex = firstSeparatorIndex + 4; // Skip '\n---'
  const mainContentStart =
    contentStartIndex < content.length &&
    content.charAt(contentStartIndex) === '\n'
      ? contentStartIndex + 1
      : contentStartIndex;

  // Extract the main content, handling any newline after the closing delimiter
  const mainContent =
    mainContentStart < content.length ? content.substring(mainContentStart) : '';

  // Capture the raw prefix (frontmatter + trailing newline) to recover line offsets later
  frontmatterPrefix = content.substring(0, mainContentStart);
  if (frontmatterPrefix) {
    // Number of newline characters before the main content equals the line offset
    frontmatterLineOffset = frontmatterPrefix.split('\n').length - 1;
  }

  // Only parse YAML if there's actual frontmatter content
  if (frontmatter.trim()) {
    try {
      const parsedYaml = parseYAML(frontmatter);

      // Process the parsed YAML if it's a valid object
      if (parsedYaml && typeof parsedYaml === 'object') {
        // Process each key-value pair
        for (const [key, value] of Object.entries(parsedYaml)) {
          // Convert Date objects to YYYY-MM-DD strings
          metadata[key] =
            value instanceof Date ? value.toISOString().split('T')[0] : value;
        }
      }
    } catch (error) {
      console.error('Error parsing frontmatter YAML:', error);
    }
  }

  return {
    metadata,
    content: mainContent,
    frontmatterLineOffset,
    frontmatterPrefix
  };
}

/**
 * Extracts media asset references (images, audio, video) from markdown content, ignoring code blocks.
 * Uses a regex-based approach for simplicity.
 * Note: Does not handle escaped backticks within inline code blocks perfectly.
 *
 * Supports media files referenced using:
 * - Markdown image syntax: ![](path)
 * - Ginko media shortcodes: :ginko-image{src="..."} :ginko-audio{src="..."} :ginko-video{src="..."}
 *
 * @param content - The markdown content to extract media references from
 * @returns Array of media asset paths found in the content (excluding those in code blocks)
 */
export function extractImageReferences(content: string): string[] {
  if (!content) {
    return [];
  }

  // 1. Remove fenced code blocks
  let processedContent = content.replace(FENCED_CODE_REGEX, '');

  // 2. Remove indented code blocks
  processedContent = processedContent
    .split('\n')
    .filter((line) => !line.startsWith('    ') && !line.startsWith('\t'))
    .join('\n');

  // 3. Remove inline code blocks
  // Note: This simple regex might incorrectly remove content if there are escaped backticks inside.
  processedContent = processedContent.replace(INLINE_CODE_REGEX, '');

  // 4. Find all media links in the remaining content
  const media: string[] = [];
  let match;

  // Reset lastIndex before exec loop
  IMAGE_REGEX.lastIndex = 0;

  while ((match = IMAGE_REGEX.exec(processedContent)) !== null) {
    const imagePath = match[1].trim(); // Group 1 captures the path

    // Include only local images (skip external and data URLs)
    if (
      imagePath &&
      !imagePath.startsWith('http:') &&
      !imagePath.startsWith('https:') &&
      !imagePath.startsWith('data:')
    ) {
      media.push(imagePath);
    }
  }

  // 5. Find ginko media shortcode references
  GINKO_MEDIA_REGEX.lastIndex = 0;
  while ((match = GINKO_MEDIA_REGEX.exec(processedContent)) !== null) {
    const mediaPath = match[1].trim();
    if (
      mediaPath &&
      !mediaPath.startsWith('http:') &&
      !mediaPath.startsWith('https:') &&
      !mediaPath.startsWith('data:')
    ) {
      media.push(mediaPath);
    }
  }

  return media;
}

/**
 * Parses meta file content into slugs and properties
 * Optimized structure with clear property organization
 *
 * @param content - The meta file content to parse
 * @returns An object containing slugs and properties organized by locale
 */
export function parseMetaContent(content: string): {
  slug: Record<string, string>;
  properties: Record<string, MetaProperty[]>;
} {
  const { metadata } = parseMarkdown(content);
  const slug: Record<string, string> = {};
  // First, collect base (non-locale) properties and locale-specific properties
  const baseProperties: Record<string, string> = {};
  const localeProperties: Record<string, Record<string, string>> = {};

  // Skip processing if no metadata
  if (!metadata || Object.keys(metadata).length === 0) {
    return { slug, properties: {} };
  }

  // First pass: collect base and locale-specific properties
  for (const [key, value] of Object.entries(metadata)) {
    // Handle slug fields (e.g., "slug", "slug__en")
    const slugMatch = key.match(LABEL_PATTERN);
    if (slugMatch) {
      const locale = slugMatch[1] || 'default';
      slug[locale] = String(value);
      continue;
    }

    // Handle property fields (any key with optional locale suffix)
    const propertyMatch = key.match(PROPERTY_PATTERN);
    if (propertyMatch) {
      const propKey = propertyMatch[1];
      const locale = propertyMatch[2];
      if (locale) {
        if (!localeProperties[locale]) localeProperties[locale] = {};
        localeProperties[locale][propKey] = String(value);
      } else {
        baseProperties[propKey] = String(value);
      }
    }
  }

  // Merge base properties into each locale, with locale-specific overriding base
  const allLocales = new Set<string>([
    'default',
    ...Object.keys(localeProperties)
  ]);
  const properties: Record<string, MetaProperty[]> = {};
  for (const locale of allLocales) {
    properties[locale] = [
      {
        ...baseProperties,
        ...(locale !== 'default' ? localeProperties[locale] || {} : {})
      }
    ];
  }

  return { slug, properties };
}
