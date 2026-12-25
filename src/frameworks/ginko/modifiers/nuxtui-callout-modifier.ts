import type { ASTNode, BlockNode } from '@core/content-conversion/ast-types';
import type { Modifier, ModifierContext } from '@core/modifier/modifier-types';

const nuxtCalloutTypes = [
  'nuxtui-note',
  'nuxtui-tip',
  'nuxtui-warning',
  'nuxtui-caution'
];
const standardCalloutTypes = ['note', 'tip', 'warning', 'caution'];

/**
 * NuxtUICalloutModifier transforms Nuxt UI specific callouts (e.g., ::nuxtui-note)
 * into standard Ginko callouts (e.g., ::note).
 */
export class NuxtUICalloutModifier implements Modifier {
  name = 'NuxtUICalloutModifier';
  priority = 100; // Should run before the generic Ginko callout modifier if it exists

  canHandle(node: ASTNode): boolean {
    // Ensure node.name is a string before checking includes
    return (
      node.type === 'block' &&
      typeof node.name === 'string' &&
      nuxtCalloutTypes.includes(node.name)
    );
  }

  transform(node: ASTNode, context: ModifierContext): ASTNode {
    // Ensure node.name is a string before checking includes
    if (
      node.type !== 'block' ||
      typeof node.name !== 'string' ||
      !nuxtCalloutTypes.includes(node.name)
    ) {
      return node;
    }

    const blockNode = node as BlockNode;
    const index = nuxtCalloutTypes.indexOf(blockNode.name);
    const standardName = standardCalloutTypes[index];

    // Return a new node with the updated name, preserving other details
    return {
      ...blockNode,
      name: standardName
    };
  }
}

export const nuxtUICalloutModifier = new NuxtUICalloutModifier();
