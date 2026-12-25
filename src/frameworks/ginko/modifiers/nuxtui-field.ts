import {
  type ASTNode,
  type BlockNode,
  DashElementNode
} from '@core/content-conversion/ast-types';
import type { Modifier, ModifierContext } from '@core/modifier/modifier-types';
import { extractDashElementBlocks } from '@core/modifier/modifier-utils';

/**
 * NuxtUIFieldModifier transforms nuxtui-field blocks into the standard form-field format
 * and nuxtui-fields blocks with --field elements into field-group with field blocks
 */
export class NuxtUIFieldModifier implements Modifier {
  name = 'NuxtUIFieldModifier';
  priority = 100;

  /**
   * Determines if this modifier can handle the given AST node
   */
  canHandle(node: ASTNode): boolean {
    return (
      (node.type === 'block' && node.name === 'nuxtui-field') ||
      (node.type === 'block' && node.name === 'nuxtui-fields')
    );
  }

  /**
   * Transforms nuxtui-field blocks into standard form-field blocks
   * and nuxtui-fields blocks into field-group blocks
   */
  transform(node: ASTNode, context: ModifierContext): ASTNode {
    if (node.type !== 'block') return node;

    const blockNode = node as BlockNode;

    if (blockNode.name === 'nuxtui-field') {
      // Convert to a form-field block
      return {
        type: 'block',
        name: 'form-field',
        properties: blockNode.properties || [],
        content: blockNode.content || [],
        position: blockNode.position
      };
    } else if (blockNode.name === 'nuxtui-fields') {
      // Convert to a field-group block with field blocks inside
      const fieldItems = extractDashElementBlocks({
        content: blockNode.content || [],
        dashElementName: 'field',
        outputBlockName: 'field',
        // Note: --field doesn't use implicit label like --tab or --card
        // Properties like 'label' must be explicitly set in parentheses: --field(label="...")
        useImplicitLabelAsProperty: false
      });

      const fieldGroupBlock: BlockNode = {
        type: 'block',
        name: 'field-group',
        properties: blockNode.properties || [],
        content: fieldItems, // Use the extracted field blocks
        position: blockNode.position
      };

      return fieldGroupBlock;
    }

    return node;
  }
}

export const nuxtUIFieldModifier = new NuxtUIFieldModifier();
