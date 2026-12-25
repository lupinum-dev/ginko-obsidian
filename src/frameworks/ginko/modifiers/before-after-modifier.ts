import type {
  ASTNode,
  BlockNode,
  Property,
  TextNode
} from '@core/content-conversion/ast-types';
import type { Modifier, ModifierContext } from '@core/modifier/modifier-types';

/**
 * Regular expression to extract image data from markdown image syntax
 * Captures: alt text, image source path, width, height, and additional properties
 */
const IMAGE_REGEX =
  /!\[(.*?)\]\((.*?)\)(?:\{(?:width=(\d+)(?:\s+height=(\d+))?)?(?:\s*(.+?))?\})?/g;

/**
 * BeforeAfterModifier transforms before-after blocks containing two images
 * into ginko-before-after components
 */
export class BeforeAfterModifier implements Modifier {
  name = 'BeforeAfterModifier';
  priority = 100;

  /**
   * Determines if this modifier can handle the given AST node
   */
  canHandle(node: ASTNode): boolean {
    return node.type === 'block' && node.name === 'before-after';
  }

  /**
   * Transforms a before-after block into a ginko-before-after block
   */
  transform(node: ASTNode, context: ModifierContext): ASTNode {
    if (node.type !== 'block' || node.name !== 'before-after') return node;

    const blockNode = node as BlockNode;
    
    // Extract images from the content
    const images = this.extractImagesFromContent(blockNode.content);
    
    if (images.length < 2) {
      // If we don't have two images, return the node unchanged
      return node;
    }

    // Build YAML content
    const yamlContent = this.buildYamlContent(images[0], images[1], blockNode.properties);

    // Create a text node with the generated YAML
    const yamlNode: TextNode = {
      type: 'text',
      content: yamlContent,
      position: node.position
    };

    // Return transformed node
    return {
      type: 'block',
      name: 'ginko-before-after',
      properties: [], // Properties are now in YAML content
      content: [yamlNode],
      position: node.position
    };
  }

  /**
   * Extracts image information from the content array
   */
  private extractImagesFromContent(content: ASTNode[]): Array<{
    alt: string;
    src: string;
    width?: string;
    height?: string;
  }> {
    const images: Array<{
      alt: string;
      src: string;
      width?: string;
      height?: string;
    }> = [];

    for (const child of content) {
      if (child.type === 'text' && child.content) {
        const textContent = (child as TextNode).content;
        if (typeof textContent === 'string') {
          const matches = Array.from(textContent.matchAll(IMAGE_REGEX));
          for (const match of matches) {
            const [_, alt, src, width, height] = match;
            images.push({
              alt: alt || '',
              src: src || '',
              width,
              height
            });
          }
        }
      }
    }

    return images;
  }

  /**
   * Builds YAML content from two images and properties
   */
  private buildYamlContent(
    image1: { alt: string; src: string; width?: string; height?: string },
    image2: { alt: string; src: string; width?: string; height?: string },
    properties?: Property[]
  ): string {
    const yamlLines = ['---'];

    // Add src1 and src2 with leading slash
    yamlLines.push(`src1: /${image1.src}`);
    yamlLines.push(`src2: /${image2.src}`);

    // Add dimensions from both images with width1/height1 and width2/height2 format
    if (image1.width) {
      yamlLines.push(`width1: ${image1.width}`);
    }
    if (image1.height) {
      yamlLines.push(`height1: ${image1.height}`);
    }
    if (image2.width) {
      yamlLines.push(`width2: ${image2.width}`);
    }
    if (image2.height) {
      yamlLines.push(`height2: ${image2.height}`);
    }

    // Add properties from the original block (like show-labels)
    if (properties) {
      for (const prop of properties) {
        if (prop.name === 'show-labels') {
          yamlLines.push('show-labels: true');
        } else {
          yamlLines.push(`${prop.name}: ${prop.value}`);
        }
      }
    }

    yamlLines.push('---');
    return yamlLines.join('\n');
  }
}

export const beforeAfterModifier = new BeforeAfterModifier();