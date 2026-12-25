import {
  type ASTNode,
  type TextNode
} from '@core/content-conversion/ast-types';
import type { Modifier, ModifierContext } from '@core/modifier/modifier-types';

/**
 * Audio file extensions that should be transformed
 */
const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac'];

/**
 * Regular expression to extract audio data from markdown image syntax
 * Captures:
 * 1. Alt text (optional, can contain properties)
 * 2. Audio source path
 * 3. Additional properties string (optional)
 */
const AUDIO_IMAGE_REGEX =
  /!\[(.*?)\]\((.*?)\)(?:\{(.+?)\})?/g;

// Regex to extract additional properties from the property string
const PROP_REGEX = /(\w+)(?:=(?:["']([^"']*)["']|(\w+)))?/g;

/**
 * AudioModifier transforms markdown image syntax with audio files into ginko-audio components
 *
 * Transforms: ![](path/to/audio.mp3)
 * Into: :ginko-audio{src="path/to/audio.mp3"}
 *
 * Supports additional properties:
 * - ![label](audio.mp3){autoplay loop}
 * - ![title="My Audio"](audio.mp3)
 */
export class AudioModifier implements Modifier {
  name = 'AudioModifier';
  // Higher priority number means it runs LATER
  // Run after image modifier (200) and gallery modifier (100)
  priority = 210;

  /**
   * Determines if this modifier can handle the given AST node
   * We only process 'text' nodes that contain image syntax with audio file extensions
   */
  canHandle(node: ASTNode): boolean {
    if (node.type !== 'text' || !node.content) return false;

    const content = (node as TextNode).content;
    if (
      typeof content !== 'string' ||
      !content.includes('![') ||
      !content.includes('](')
    ) {
      return false;
    }

    // Check if any audio extension is present
    return AUDIO_EXTENSIONS.some((ext) =>
      content.toLowerCase().includes(ext)
    );
  }

  /**
   * Transforms markdown image syntax with audio files into ginko-audio components
   */
  transform(node: ASTNode, context: ModifierContext): ASTNode {
    if (node.type !== 'text' || !node.content) return node;

    const textNode = node as TextNode;
    const originalContent = textNode.content;

    let newContent = originalContent;
    const matches = Array.from(originalContent.matchAll(AUDIO_IMAGE_REGEX));

    // If no matches found, return the original node
    if (matches.length === 0) return node;

    // Process each match from end to start to maintain position indices
    for (let i = matches.length - 1; i >= 0; i--) {
      const match = matches[i];
      const [fullMatch, altText, src, propString] = match;

      // Check if this is actually an audio file
      if (!this.isAudioFile(src)) {
        continue; // Skip non-audio files
      }

      // Check if we're in "prop mode" - alt text contains key="value" patterns
      const isPropMode = altText && altText.includes('="');

      let label = '';
      let altProps: Record<string, string | boolean> = {};

      if (isPropMode) {
        // Parse properties from alt text
        altProps = this.parseProperties(altText);
        // Extract label/title from properties
        label = altProps.title ? String(altProps.title) : altProps.label ? String(altProps.label) : '';
        // Remove processed properties
        delete altProps.title;
        delete altProps.label;
      } else {
        // Use alt text as label
        label = altText ? altText.trim() : '';
      }

      // Build the property list for the ginko-audio tag
      const props = [];

      // Add the source path
      if (src) props.push(`src="${src}"`);

      // Add label if present
      if (label) props.push(`label="${this.escapeQuotes(label)}"`);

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
      const replacement = `:ginko-audio{${props.join(' ')}}`;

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
   * Checks if the given path is an audio file based on extension
   */
  private isAudioFile(path: string): boolean {
    if (!path) return false;
    const lowerPath = path.toLowerCase();
    return AUDIO_EXTENSIONS.some((ext) => lowerPath.endsWith(ext));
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

export const audioModifier = new AudioModifier();
