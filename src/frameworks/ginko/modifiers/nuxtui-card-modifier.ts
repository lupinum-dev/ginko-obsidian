import type { ASTNode, BlockNode } from '@core/content-conversion/ast-types';
import { findLinkAndContent } from '@core/content-conversion/modifier-utils';
import type { Modifier, ModifierContext } from '@core/modifier/modifier-types';
import { extractDashElementBlocks } from '@core/modifier/modifier-utils';

/**
 * NuxtUICardModifier transforms ::nuxtui-cards blocks with --card elements into ::card-group
 * containing :::card blocks, extracting title, properties, and link URL for the 'to' property.
 */
export class NuxtUICardModifier implements Modifier {
  name = 'NuxtUICardModifier';
  priority = 95; // Higher priority than generic cards

  canHandle(node: ASTNode): boolean {
    return node.type === 'block' && node.name === 'nuxtui-cards';
  }

  transform(node: ASTNode, context: ModifierContext): ASTNode {
    if (
      node.type !== 'block' ||
      !node.content ||
      node.name !== 'nuxtui-cards'
    ) {
      return node;
    }

    const blockNode = node as BlockNode;

    // Step 1: Use the utility to extract --card elements into card blocks
    // We set useImplicitLabelAsProperty to true to capture the title.
    const initialCardItems = extractDashElementBlocks({
      content: blockNode.content,
      dashElementName: 'card',
      outputBlockName: 'card', // Outputting standard :::card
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

    // Create the main ::card-group block
    const mainCardGroup: BlockNode = {
      type: 'block',
      name: 'card-group',
      properties: blockNode.properties || [], // Preserve original ::nuxtui-cards properties
      content: finalCardItems,
      position: blockNode.position
    };

    return mainCardGroup;
  }
}

export const nuxtUICardModifier = new NuxtUICardModifier();
