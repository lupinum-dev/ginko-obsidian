import type { ASTNode, BlockNode } from '@core/content-conversion/ast-types';
import type { Modifier, ModifierContext } from '@core/modifier/modifier-types';
import { extractDashElementBlocks } from '@core/modifier/modifier-utils';

/**
 * NuxtUITabsModifier transforms ::nuxtui-tabs blocks with --tab elements into ::tabs
 * containing :::tab blocks.
 */
export class NuxtUITabsModifier implements Modifier {
  name = 'NuxtUITabsModifier';
  priority = 100; // Should run before any generic tab/dash element handler

  canHandle(node: ASTNode): boolean {
    return node.type === 'block' && node.name === 'nuxtui-tabs';
  }

  transform(node: ASTNode, context: ModifierContext): ASTNode {
    if (node.type !== 'block' || !node.content || node.name !== 'nuxtui-tabs') {
      return node;
    }

    const blockNode = node as BlockNode;

    // Use the utility to extract --tab elements into tab blocks
    const tabItems = extractDashElementBlocks({
      content: blockNode.content,
      dashElementName: 'tab',
      outputBlockName: 'tab', // Standard tab block name
      useImplicitLabelAsProperty: true // Use text after --tab as 'label' property
    });

    // Create the main ::tabs block
    const mainTabsBlock: BlockNode = {
      type: 'block',
      name: 'tabs',
      properties: blockNode.properties || [], // Preserve properties from ::nuxtui-tabs
      content: tabItems,
      position: blockNode.position
    };

    return mainTabsBlock;
  }
}

export const nuxtUITabsModifier = new NuxtUITabsModifier();
