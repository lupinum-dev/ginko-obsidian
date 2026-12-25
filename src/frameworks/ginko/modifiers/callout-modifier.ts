import type {
  ASTNode,
  DashElementNode,
  Property
} from '@core/content-conversion/ast-types';
// src/frameworks/ginko/modifiers/callout-modifier.ts
import type { Modifier, ModifierContext } from '@core/modifier/modifier-types';

const VALID_TYPES = [
  'note',
  'info',
  'danger',
  'warning',
  'quote',
  'question',
  'tip'
] as const;
type CalloutType = (typeof VALID_TYPES)[number];

export class CalloutModifier implements Modifier {
  name = 'CalloutModifier';
  priority = 100;

  canHandle(node: ASTNode): boolean {
    if (node.type !== 'block' || !node.name) return false;
    const baseType = node.name.replace(/-$/, '');
    return VALID_TYPES.includes(baseType as CalloutType);
  }

  transform(node: ASTNode, context: ModifierContext): ASTNode {
    if (node.type !== 'block' || !node.name) return node;

    const isCollapsed = node.name.endsWith('-');
    const type = node.name.replace(/-$/, '') as CalloutType;

    // Build properties array using the correct types
    const properties: Property[] = [{ name: 'type', value: type }];

    if (isCollapsed) {
      // Use a proper boolean value
      properties.push({ name: 'collapsed', value: true });
    }

    // Handle title from properties or --title element
    if (node.content && Array.isArray(node.content)) {
      const titleElement = node.content.find(
        (child) => child.type === 'dash-element' && child.name === 'title'
      ) as DashElementNode | undefined;

      if (titleElement) {
        // Get title from element label
        const titleLabel = titleElement.label;
        if (titleLabel) {
          properties.push({ name: 'title', value: titleLabel });

          // Remove the title element from content
          node.content = node.content.filter((child) => child !== titleElement);
        }
      }
    }

    // Add existing properties that aren't duplicates
    if (node.properties) {
      for (const prop of node.properties) {
        if (
          prop.name === 'title' &&
          !properties.some((p) => p.name === 'title')
        ) {
          properties.push({ name: 'title', value: prop.value });
        } else if (prop.name !== 'title' && prop.name !== 'type') {
          properties.push({ name: prop.name, value: prop.value });
        }
      }
    }

    // Return transformed node
    return {
      type: 'block',
      name: 'ginko-callout',
      properties,
      content: node.content,
      position: node.position // Preserve source position for error reporting
    };
  }
}

export const calloutModifier = new CalloutModifier();
