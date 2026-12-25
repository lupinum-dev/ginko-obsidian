import type { ASTNode, BlockNode } from '@core/content-conversion/ast-types';
import type { Modifier, ModifierContext } from '@core/modifier/modifier-types';
import { extractDashElementBlocks } from '@core/modifier/modifier-utils';

/**
 * NuxtUIAccordionModifier transforms nuxtui-accordion blocks into the standard accordion format
 * It handles the conversion from --accord elements to ::accordion-item blocks
 */
export class NuxtUIAccordionModifier implements Modifier {
  name = 'NuxtUIAccordionModifier';
  priority = 100;

  /**
   * Determines if this modifier can handle the given AST node
   */
  canHandle(node: ASTNode): boolean {
    return node.type === 'block' && node.name === 'nuxtui-accordion';
  }

  /**
   * Transforms nuxtui-accordion blocks into standard accordion blocks
   */
  transform(node: ASTNode, context: ModifierContext): ASTNode {
    // Basic type guard and check for content
    if (
      node.type !== 'block' ||
      !node.content ||
      node.name !== 'nuxtui-accordion'
    ) {
      return node;
    }

    const blockNode = node as BlockNode;

    // Use the utility to extract --accord elements into accordion-item blocks
    const accordionItems = extractDashElementBlocks({
      content: blockNode.content,
      dashElementName: 'accord',
      outputBlockName: 'accordion-item',
      useImplicitLabelAsProperty: true // Use the text after --accord as 'label'
    });

    // Create the main ::accordion block, preserving original properties
    const mainAccordionBlock: BlockNode = {
      type: 'block',
      name: 'accordion', // Standard name
      properties: blockNode.properties || [], // Preserve properties from ::nuxtui-accordion
      content: accordionItems, // Set content to the extracted items
      position: blockNode.position
    };

    return mainAccordionBlock;
  }
}

export const nuxtUIAccordionModifier = new NuxtUIAccordionModifier();
