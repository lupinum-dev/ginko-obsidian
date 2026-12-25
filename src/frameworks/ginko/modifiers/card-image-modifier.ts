import type {
  ASTNode,
  BlockNode,
  DashElementNode,
  InlineBlockNode
} from '@core/content-conversion/ast-types';
import { findLinkAndContent } from '@core/content-conversion/modifier-utils';
import type { Modifier, ModifierContext } from '@core/modifier/modifier-types';

/**
 * CardImageModifier transforms ::cards-image blocks with --card elements into :::ginko-cards-image
 * containing :::ginko-card-image blocks, extracting title and the first image src.
 */
export class CardImageModifier implements Modifier {
  name = 'CardImageModifier';
  priority = 90; // Same priority as CardModifier, order might matter if syntax overlaps

  canHandle(node: ASTNode): boolean {
    return node.type === 'block' && node.name === 'cards-image';
  }

  transform(node: ASTNode, context: ModifierContext): ASTNode {
    if (node.type !== 'block' || !node.content || node.name !== 'cards-image') {
      return node;
    }

    const blockNode = node as BlockNode;

    const mainGinkoBlock: BlockNode = {
      type: 'block',
      name: 'ginko-cards-image',
      properties: blockNode.properties || [],
      content: [],
      position: blockNode.position
    };

    const newContent: ASTNode[] = [];
    for (let i = 0; i < blockNode.content.length; i++) {
      const child = blockNode.content[i];

      if (child.type === 'dash-element' && child.name === 'card') {
        const dashElement = child as DashElementNode;
        const cardContentNodes: ASTNode[] = [];

        // Collect potential content nodes for this card
        let j = i + 1;
        while (j < blockNode.content.length) {
          const nextNode = blockNode.content[j];
          if (
            nextNode.type === 'dash-element' &&
            (nextNode as DashElementNode).name === 'card'
          ) {
            break;
          }
          cardContentNodes.push(nextNode);
          j++;
        }

        // Find the first image and separate its src from the rest of the content
        const { imageSrc, remainingNodes: nodesAfterImage } =
          this.findImageAndContent(cardContentNodes);

        // Now, find the link in the content *after* the image
        const { linkUrl, remainingNodes: finalContentNodes } =
          findLinkAndContent(nodesAfterImage);

        // Convert remaining nodes to a description string
        const description = finalContentNodes
          .map((node) => {
            if (node.type === 'text') {
              return node.content;
            }
            // Add handling for other node types if necessary, returning a string representation
            // For now, let's just return an empty string for non-text nodes
            return '';
          })
          .join(' ') // Join content with spaces
          .trim();

        // Create :::ginko-card-image block
        const cardItem: BlockNode = {
          type: 'block',
          name: 'ginko-card-image',
          properties: [
            ...(dashElement.properties || []),
            { name: 'title', value: dashElement.label || '' },
            // Add image property only if found
            ...(imageSrc ? [{ name: 'image', value: imageSrc }] : []),
            // Add 'to' property if a link URL was found after the image
            ...(linkUrl ? [{ name: 'to', value: linkUrl }] : []),
            // Add description property if it's not empty
            ...(description
              ? [{ name: 'description', value: description }]
              : [])
          ],
          content: [], // Content is now empty, moved to description property
          position: dashElement.position
        };

        newContent.push(cardItem);
        i = j - 1; // Move index past the processed content
      }
    }

    mainGinkoBlock.content = newContent;
    return mainGinkoBlock;
  }

  /**
   * Helper to find the first image node and separate it from the rest.
   * It handles both inline-block image nodes and text nodes starting with markdown image syntax ![]()...
   * Optionally followed by {}. Returns the image src and the remaining nodes.
   */
  private findImageAndContent(nodes: ASTNode[]): {
    imageSrc: string | null;
    remainingNodes: ASTNode[];
  } {
    if (nodes.length === 0) {
      return { imageSrc: null, remainingNodes: [] };
    }

    const firstNode = nodes[0];
    // Check if the first node is an inline image block (common representation)
    if (firstNode.type === 'inline-block' && firstNode.name === 'image') {
      const imageNode = firstNode as InlineBlockNode;
      const srcProp = imageNode.properties?.find((p) => p.name === 'src');
      const imageSrc = srcProp ? String(srcProp.value) : null;
      return { imageSrc, remainingNodes: nodes.slice(1) };
    }
    // Check if the first node is a text node starting with Markdown image syntax ![]()...{}?
    // Use a regex that captures the src and accounts for optional {...} attributes
    if (firstNode.type === 'text' && typeof firstNode.content === 'string') {
      // Regex: !\[ Capture Alt \] \( Capture Src \) Optional{...}?
      const imageMarkdownRegex = /^!\[.*?\]\((.*?)\)(?:\{.*?\})?/;
      const match = firstNode.content.match(imageMarkdownRegex);

      if (match) {
        const imageSrc = match[1]; // Captured src
        const fullMarkdownMatch = match[0]; // The entire matched image markdown e.g., ![alt](src.jpg){width=100}

        // Check if there's text *after* the image syntax in the same node
        const remainingText = firstNode.content
          .substring(fullMarkdownMatch.length)
          .trim();
        const remainingNodes = nodes.slice(1); // Start with nodes after the current one

        if (remainingText) {
          // If text remains in the current node after the image, prepend it as a new text node
          remainingNodes.unshift({
            type: 'text',
            content: remainingText,
            position: firstNode.position
          });
        }
        return { imageSrc, remainingNodes };
      }
    }

    // If no image found at the start, all nodes are considered remaining content
    return { imageSrc: null, remainingNodes: nodes };
  }
}

export const cardImageModifier = new CardImageModifier();
