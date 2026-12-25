import {
  type ASTNode,
  BlockNode,
  type TextNode
} from '@core/content-conversion/ast-types';
import type { Modifier, ModifierContext } from '@core/modifier/modifier-types';

/**
 * Regular expression to extract image data from markdown image syntax with additional display dimensions
 * Captures:
 * 1. Alt text (with optional display dimensions after |)
 * 2. Display width (optional)
 * 3. Display height (optional)
 * 4. Image source path
 * 5. Width
 * 6. Height
 * 7. Additional properties string
 */
const IMAGE_REGEX =
  /!\[(.*?)(?:\|(\d+)x(\d+))?\]\((.*?)\)(?:\{(?:width=(\d+)(?:\s+height=(\d+))?)?(?:\s*(.+?))?\})?/g;

// Regex to extract additional properties from the property string
const PROP_REGEX = /(\w+)(?:=(?:["']([^"']*)["']|(\w+)))?/g;

// Audio and video file extensions to skip (handled by AudioModifier and VideoModifier)
const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac'];
const VIDEO_EXTENSIONS = ['.mp4', '.webm', '.mov', '.avi', '.mkv', '.m4v', '.ogv'];

/**
 * ImageModifier transforms markdown image syntax with dimensions into ginko-image blocks
 */
export class ImageModifier implements Modifier {
  name = 'ImageModifier';
  // Higher priority number means it runs LATER
  // We want this to run after gallery modifier (100)
  priority = 200;

  /**
   * Determines if this modifier can handle the given AST node
   * We only process 'text' nodes that contain image markdown syntax
   */
  canHandle(node: ASTNode): boolean {
    if (node.type !== 'text' || !node.content) return false;

    // For text nodes, check if they contain image syntax
    const content = (node as TextNode).content;
    return (
      typeof content === 'string' &&
      content.includes('![') &&
      content.includes('](')
    );
  }

  /**
   * Transforms markdown image syntax into a ginko-image block
   */
  transform(node: ASTNode, context: ModifierContext): ASTNode {
    if (node.type !== 'text' || !node.content) return node;

    const textNode = node as TextNode;
    const originalContent = textNode.content;

    // Skip if we're already inside a gallery
    const parentIsGallery = this.isInsideGallery(node);
    if (parentIsGallery) return node;

    // Process all image matches
    let newContent = originalContent;
    const matches = Array.from(originalContent.matchAll(IMAGE_REGEX));

    // If no images found, return the original node
    if (matches.length === 0) return node;

    // Process each match from end to start to maintain position indices
    for (let i = matches.length - 1; i >= 0; i--) {
      const match = matches[i];

      const [
        fullMatch,
        altText,
        displayWidth,
        displayHeight,
        src,
        width,
        height,
        propString
      ] = match;

      // Skip audio and video files - they're handled by AudioModifier and VideoModifier
      // Note: We still transform external URLs to ginko-image syntax, they just won't
      // go through the UID-based asset path transformation (handled separately)
      if (this.isAudioOrVideoFile(src)) {
        continue;
      }

      // Check if we're in "prop mode" - alt text contains key="value" patterns
      const isPropMode = altText && altText.includes('="');

      let alt = '';
      let altProps: Record<string, string | boolean> = {};

      if (isPropMode) {
        // Parse properties from alt text
        altProps = this.parseProperties(altText);
        // Extract actual alt text from the alt property, preserving the full text
        alt = altProps.alt ? String(altProps.alt) : '';
        // Remove alt from altProps since we'll handle it separately
        delete altProps.alt;
      } else {
        // Extract the "real" alt text (before the pipe)
        alt = altText ? altText.split('|')[0].trim() : '';
      }

      // Build the property list for the ginko-image tag
      const props = [];

      // Add the basic properties
      if (alt) props.push(`alt="${this.escapeQuotes(alt)}"`);
      if (src) props.push(`src="${src}"`);
      if (width) props.push(`width="${width}"`);
      if (height) props.push(`height="${height}"`);

      // Add display dimensions as new-width and new-height
      if (displayWidth) props.push(`new-width="${displayWidth}"`);
      if (displayHeight) props.push(`new-height="${displayHeight}"`);

      // Add properties from alt text (in prop mode)
      if (isPropMode) {
        for (const [key, value] of Object.entries(altProps)) {
          if (value === true) {
            props.push(`${key}="true"`);
          } else if (value !== null && value !== undefined) {
            props.push(`${key}="${value}"`);
          }
        }
      }

      // Process additional properties from the braces
      if (propString) {
        const additionalProps = this.parseProperties(propString);
        for (const [key, value] of Object.entries(additionalProps)) {
          if (value === true) {
            props.push(`${key}="true"`);
          } else if (value !== null && value !== undefined) {
            props.push(`${key}="${value}"`);
          }
        }
      }

      // Create the replacement string
      const replacement = `:ginko-image{${props.join(' ')}}`;

      // Replace the match in the original string
      const startIndex = match.index !== undefined ? match.index : 0;
      const endIndex = startIndex + fullMatch.length;

      newContent =
        newContent.substring(0, startIndex) +
        replacement +
        newContent.substring(endIndex);
    }

    // Return the new node with transformed content
    return {
      ...node,
      content: newContent
    };
  }

  /**
   * Checks if the node is inside a gallery block
   */
  private isInsideGallery(node: ASTNode): boolean {
    // Since we don't have direct parent references in the AST,
    // we'll use a more basic check for now
    // This would need to be implemented based on how the AST is structured
    // or by using context information passed by the modifier system

    // For now, we'll return false to process all images
    return false;
  }

  /**
   * Checks if the given path is an external URL
   */
  private isExternalUrl(path: string): boolean {
    if (!path) return false;
    const lowerPath = path.toLowerCase();
    return lowerPath.startsWith('http://') || lowerPath.startsWith('https://');
  }

  /**
   * Checks if the given path is an audio or video file
   * These files should be handled by AudioModifier and VideoModifier instead
   */
  private isAudioOrVideoFile(path: string): boolean {
    if (!path) return false;
    const lowerPath = path.toLowerCase();

    // Check audio extensions
    const isAudio = AUDIO_EXTENSIONS.some((ext) => lowerPath.endsWith(ext));
    if (isAudio) return true;

    // Check video extensions
    const isVideo = VIDEO_EXTENSIONS.some((ext) => lowerPath.endsWith(ext));
    return isVideo;
  }

  /**
   * Escapes double quotes in strings by converting them to single quotes
   */
  private escapeQuotes(text: string): string {
    return text.replace(/"/g, "'");
  }

  /**
   * Parses the property string into a structured object
   */
  private parseProperties(
    propString: string
  ): Record<string, string | boolean> {
    const result: Record<string, string | boolean> = {};
    let match;

    // Reset regex state
    PROP_REGEX.lastIndex = 0;

    while ((match = PROP_REGEX.exec(propString)) !== null) {
      const [_, key, quotedValue, unquotedValue] = match;

      if (quotedValue !== undefined) {
        // String value with quotes
        result[key] = quotedValue;
      } else if (unquotedValue !== undefined) {
        // Unquoted value - could be boolean or string
        if (unquotedValue === 'true') {
          result[key] = true;
        } else if (unquotedValue === 'false') {
          result[key] = false;
        } else {
          // Treat as string
          result[key] = unquotedValue;
        }
      } else {
        // Boolean flag (no value)
        result[key] = true;
      }
    }

    return result;
  }
}

export const imageModifier = new ImageModifier();
