import type {
  ASTNode,
  BlockNode,
  TextNode
} from '@core/content-conversion/ast-types';
import type { Modifier, ModifierContext } from '@core/modifier/modifier-types';

/**
 * Regular expression to extract image data from markdown image syntax with additional dimensions
 * Captures:
 * 1. Alt text
 * 2. Image source path  
 * 3. Width
 * 4. Height
 * 5. Additional properties string
 */
const IMAGE_REGEX =
  /!\[(.*?)\]\((.*?)\)(?:\{(?:width=(\d+)(?:\s+height=(\d+))?)?(?:\s*(.+?))?\})?/g;

/**
 * TextImageWrapModifier transforms ::text-wrap blocks containing images into ::ginko-text-wrap-image blocks
 */
export class TextImageWrapModifier implements Modifier {
  name = 'TextImageWrapModifier';
  priority = 150; // Run after most other modifiers but before final processing

  /**
   * Determines if this modifier can handle the given AST node
   * We only process 'block' nodes with name 'text-wrap'
   */
  canHandle(node: ASTNode): boolean {
    return node.type === 'block' && node.name === 'text-wrap';
  }

  /**
   * Transforms ::text-wrap blocks containing images into ::ginko-text-wrap-image blocks
   */
  transform(node: ASTNode, context: ModifierContext): ASTNode {
    if (node.type !== 'block' || node.name !== 'text-wrap') {
      return node;
    }

    const blockNode = node as BlockNode;
    
    // Look for image content in the block
    const imageData = this.extractImageFromContent(blockNode.content || []);
    
    if (!imageData) {
      // No image found, return original node
      return node;
    }

    // Create the new ginko-text-wrap-image block
    const newProperties = [
      // Add image properties first
      { name: 'src', value: imageData.src },
      { name: 'alt', value: this.escapeQuotes(imageData.alt) },
      ...(imageData.width ? [{ name: 'width', value: imageData.width }] : []),
      ...(imageData.height ? [{ name: 'height', value: imageData.height }] : [])
      // Note: Based on the test, we don't include the original block properties
    ];

    return {
      type: 'block',
      name: 'ginko-text-wrap-image',
      properties: newProperties,
      content: [], // Content is now empty as it's moved to properties
      position: blockNode.position
    };
  }

  /**
   * Extracts image data from block content nodes
   */
  private extractImageFromContent(content: ASTNode[]): {
    src: string;
    alt: string;
    width?: string;
    height?: string;
  } | null {
    for (const node of content) {
      if (node.type === 'text' && node.content) {
        const textContent = (node as TextNode).content;
        if (typeof textContent === 'string') {
          // Reset regex state
          IMAGE_REGEX.lastIndex = 0;
          const match = IMAGE_REGEX.exec(textContent);
          if (match) {
            const [_, alt, src, width, height] = match;
            return {
              src: src || '',
              alt: alt || '',
              ...(width ? { width } : {}),
              ...(height ? { height } : {})
            };
          }
        }
      }
    }
    return null;
  }

  /**
   * Escapes double quotes in strings by converting them to single quotes
   */
  private escapeQuotes(text: string): string {
    return text.replace(/"/g, "'");
  }
}

export const textImageWrapModifier = new TextImageWrapModifier(); 