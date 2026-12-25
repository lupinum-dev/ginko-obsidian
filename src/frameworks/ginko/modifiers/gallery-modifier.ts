import type {
  ASTNode,
  BlockNode,
  TextNode
} from '@core/content-conversion/ast-types';
import type { Modifier, ModifierContext } from '@core/modifier/modifier-types';

/**
 * Regular expression to extract image data from markdown image syntax
 * Captures:
 * 1. Alt text
 * 2. Image source path
 * 3. Optional width parameter
 * 4. Optional height parameter
 */
const IMAGE_REGEX =
  /!\[(.*?)\]\((.*?)\)(?:\{width=(\d+)(?:\s+height=(\d+))?\})?/g;

/**
 * GalleryModifier transforms gallery blocks with markdown images into
 * structured ginko-gallery blocks with YAML metadata
 */
export class GalleryModifier implements Modifier {
  name = 'GalleryModifier';
  priority = 100;

  /**
   * Determines if this modifier can handle the given AST node
   */
  canHandle(node: ASTNode): boolean {
    return node.type === 'block' && node.name === 'gallery';
  }

  /**
   * Transforms a gallery block into a ginko-gallery block with YAML metadata
   */
  transform(node: ASTNode, context: ModifierContext): ASTNode {
    if (node.type !== 'block') return node;

    // Extract the content as text
    const contentText = this.extractTextContent(node as BlockNode);

    // Extract all images using regex
    const images = this.extractImageData(contentText);

    // Only transform if we found at least one valid image
    if (images.length === 0) return node;

    // Create YAML content structure
    const yamlContent = this.buildYamlContent(images);

    // Create a text node with the generated YAML
    const yamlNode: TextNode = {
      type: 'text',
      content: yamlContent,
      position: node.position
    };

    // Return transformed gallery node
    return {
      type: 'block',
      name: 'ginko-gallery',
      properties: node.properties || [],
      content: [yamlNode],
      position: node.position
    };
  }

  /**
   * Extracts all text content from block node's content
   */
  private extractTextContent(node: BlockNode): string {
    if (!node.content || !Array.isArray(node.content)) return '';

    return node.content
      .filter((child) => child.type === 'text')
      .map((child) => (child as TextNode).content)
      .join('\n');
  }

  /**
   * Extracts image data from content string using regex
   */
  private extractImageData(
    content: string
  ): Array<{ alt: string; src: string; width?: number; height?: number }> {
    if (!content || typeof content !== 'string') return [];

    const images = [];
    const matches = content.matchAll(IMAGE_REGEX);

    for (const match of matches) {
      const [_, alt, src, widthStr, heightStr] = match;

      // Normalize source path
      const normalizedSrc = this.normalizePath(src);

      // Build image object
      const imageObj: {
        alt: string;
        src: string;
        width?: number;
        height?: number;
      } = {
        alt: alt || '',
        src: normalizedSrc
      };

      // Add dimensions if provided
      if (widthStr) {
        const width = Number.parseInt(widthStr, 10);
        if (!isNaN(width)) {
          imageObj.width = width;
        }
      }

      if (heightStr) {
        const height = Number.parseInt(heightStr, 10);
        if (!isNaN(height)) {
          imageObj.height = height;
        }
      }

      images.push(imageObj);
    }

    return images;
  }

  /**
   * Normalizes path to ensure it starts with a forward slash
   */
  private normalizePath(path: string): string {
    if (!path) return '/';

    // Trim whitespace and ensure path starts with /
    const trimmedPath = path.trim();
    return trimmedPath.startsWith('/') ? trimmedPath : '/' + trimmedPath;
  }

  /**
   * Builds YAML content from image data
   */
  private buildYamlContent(
    images: Array<{ alt: string; src: string; width?: number; height?: number }>
  ): string {
    const yamlLines = ['---', 'images:'];

    images.forEach((img) => {
      yamlLines.push(`  - src: ${img.src}`);

      // Only add properties that exist
      if (img.alt) {
        yamlLines.push(`    alt: ${img.alt}`);
      }

      if (img.width !== undefined) {
        yamlLines.push(`    width: ${img.width}`);
      }

      if (img.height !== undefined) {
        yamlLines.push(`    height: ${img.height}`);
      }
    });

    yamlLines.push('---');
    return yamlLines.join('\n');
  }
}

export const galleryModifier = new GalleryModifier();
