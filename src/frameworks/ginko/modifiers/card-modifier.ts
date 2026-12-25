import type { ASTNode, BlockNode } from '@core/content-conversion/ast-types';
import { findLinkAndContent } from '@core/content-conversion/modifier-utils';
import type { Modifier, ModifierContext } from '@core/modifier/modifier-types';
import { extractDashElementBlocks } from '@core/modifier/modifier-utils';

/**
 * CardModifier transforms ::cards blocks with --card elements into :::ginko-cards
 * containing :::ginko-card blocks.
 */
export class CardModifier implements Modifier {
  name = 'CardModifier';
  // Ensure it runs before generic block handling if any, but after specific syntax if needed.
  priority = 90;

  canHandle(node: ASTNode): boolean {
    return node.type === 'block' && node.name === 'cards';
  }

  transform(node: ASTNode, context: ModifierContext): ASTNode {
    // Basic type guard and check for content
    if (node.type !== 'block' || !node.content || node.name !== 'cards') {
      return node;
    }

    const blockNode = node as BlockNode;

    // Step 1: Use the utility to extract --card elements into ginko-card blocks
    // We set useImplicitLabelAsProperty to true to capture the title.
    const initialCardItems = extractDashElementBlocks({
      content: blockNode.content,
      dashElementName: 'card',
      outputBlockName: 'ginko-card',
      useImplicitLabelAsProperty: true // Use text after --card as 'label' property (initially)
    });

    // Step 2: Process each extracted card item to find links and adjust properties
    const finalCardItems = initialCardItems.map((cardItem) => {
      // The label from extractDashElementBlocks is our potential title
      const titleProp = cardItem.properties?.find((p) => p.name === 'label');
      const title = titleProp ? String(titleProp.value) : '';

      // Remove the temporary 'label' property if it exists
      let filteredProperties =
        cardItem.properties?.filter((p) => p.name !== 'label') || [];

      // Check card *content* for a link
      const { linkUrl, remainingNodes } = findLinkAndContent(
        cardItem.content || []
      );

      // Add the actual 'title' property and 'to' property if a link was found
      filteredProperties = [
        ...filteredProperties,
        { name: 'title', value: title },
        ...(linkUrl ? [{ name: 'to', value: linkUrl }] : [])
      ];

      return {
        ...cardItem,
        properties: filteredProperties,
        content: remainingNodes // Use content after link processing
      };
    });

    // Create the main :::ginko-cards block
    const mainGinkoBlock: BlockNode = {
      type: 'block',
      name: 'ginko-cards',
      properties: blockNode.properties || [], // Preserve original ::cards properties
      content: finalCardItems,
      position: blockNode.position
    };

    return mainGinkoBlock;
  }
}

export const cardModifier = new CardModifier();
