// src/core/modifier/modifier-registry.ts
import type { ASTNode } from '../content-conversion/ast-types';
import type { Modifier, ModifierContext } from './modifier-types';

export class ModifierRegistry {
  private modifiers: Modifier[];

  constructor(modifiers: Modifier[] = []) {
    // Sort by priority during initialization
    this.modifiers = [...modifiers].sort((a, b) => a.priority - b.priority);
  }

  applyModifiers(ast: ASTNode): ASTNode {
    const context: ModifierContext = {
      transformNode: (node) => this.transformNode(node, context)
    };

    return this.transformNode(ast, context);
  }

  private transformNode(node: ASTNode, context: ModifierContext): ASTNode {
    // Apply modifiers that can handle this node
    let transformed = node;
    for (const modifier of this.modifiers) {
      if (modifier.canHandle(transformed)) {
        transformed = modifier.transform(transformed, context);
      }
    }

    // Recursively process children if they exist
    if (transformed.content && Array.isArray(transformed.content)) {
      transformed = {
        ...transformed,
        content: transformed.content.map((child) =>
          this.transformNode(child, context)
        )
      };
    }

    return transformed;
  }
}
