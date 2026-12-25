import type {
  ASTNode,
  BlockNode,
  InlineBlockNode
} from '@core/content-conversion/ast-types';
import type { Modifier, ModifierContext } from '@core/modifier/modifier-types';

export const snippetModifier: Modifier = {
  name: 'ginko-snippet',
  priority: 200, // Lower priority, runs after structural modifiers usually
  canHandle: (node: ASTNode): boolean => {
    // Handles both block and inline snippets
    return (
      (node.type === 'block' || node.type === 'inline-block') &&
      node.name === 'snippet'
    );
  },
  transform: (node: ASTNode, context: ModifierContext): ASTNode => {
    const properties = node.properties || [];

    if (node.type === 'block') {
      const blockNode = node as BlockNode;
      // Transform block snippet
      return {
        ...blockNode, // Preserve position and content
        name: 'ginko-snippet-source',
        properties: properties
      } as BlockNode;
    } else if (node.type === 'inline-block') {
      const inlineNode = node as InlineBlockNode;
      // Transform inline snippet
      return {
        ...inlineNode, // Preserve position
        name: 'ginko-snippet',
        properties: properties
        // Inline blocks don't have content in the AST structure itself
      } as InlineBlockNode;
    }

    // Should not be reached if canHandle is true
    return node;
  }
};
