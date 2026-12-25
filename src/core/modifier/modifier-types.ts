// src/core/modifier/modifier-types.ts
import type { ASTNode } from '../content-conversion/ast-types';

export interface ModifierContext {
  transformNode: (node: ASTNode) => ASTNode;
}

export interface Modifier {
  name: string;
  priority: number;
  canHandle(node: ASTNode): boolean;
  transform(node: ASTNode, context: ModifierContext): ASTNode;
}
