import type {
  ASTNode,
  BlockNode,
  DashElementNode
} from '@core/content-conversion/ast-types';
import type { Modifier, ModifierContext } from '@core/modifier/modifier-types';

/**
 * NuxtUIStepsModifier transforms ::nuxtui-steps blocks with --step elements
 * into ::steps blocks with Markdown Headings (###).
 */
export class NuxtUIStepsModifier implements Modifier {
  name = 'NuxtUIStepsModifier';
  priority = 100; // High priority

  canHandle(node: ASTNode): boolean {
    // Only handle nuxtui-steps specifically
    return node.type === 'block' && node.name === 'nuxtui-steps';
  }

  transform(node: ASTNode, context: ModifierContext): ASTNode {
    if (
      node.type !== 'block' ||
      !node.content ||
      node.name !== 'nuxtui-steps'
    ) {
      return node;
    }

    const blockNode = node as BlockNode;
    const transformedContent: ASTNode[] = [];
    let processedDashStep = false;

    // Determine the heading level from properties, default to 3
    let headingLevel = 3; // Default level
    const levelProp = blockNode.properties?.find(
      (prop) => prop.name === 'level'
    );
    if (levelProp && levelProp.value) {
      const parsedLevel = Number.parseInt(String(levelProp.value), 10);
      if (!isNaN(parsedLevel) && parsedLevel > 0) {
        headingLevel = parsedLevel;
      }
    }
    const headingPrefix = '#'.repeat(headingLevel);

    // Iterate through content, converting --step to ###
    for (const child of blockNode.content) {
      if (child.type === 'dash-element' && child.name === 'step') {
        processedDashStep = true;
        const dashElement = child as DashElementNode;
        // Create a text node representing the markdown heading
        transformedContent.push({
          type: 'text',
          content: `${headingPrefix} ${dashElement.label || ''}`.trim(), // Ensure no trailing space if label is empty
          position: dashElement.position // Use original position
        });
      } else if (processedDashStep) {
        // If we have already processed a dash step, append subsequent content
        transformedContent.push(child);
      } else {
        // If we haven't seen a dash step yet, ignore the node (e.g. initial text)
        // This assumes the primary use case starts with --step
        // If ::nuxtui-steps MUST contain --step, this is fine.
        // If it could contain only ###, this modifier shouldn't handle it anyway.
      }
    }

    // Always transform ::nuxtui-steps to ::steps, just adjust content if --step was found.
    // If only ### was present originally, this modifier shouldn't match `canHandle` based on intent,
    // but if it does match, it should at least rename the block.

    // Create the main ::steps block
    const mainStepsBlock: BlockNode = {
      type: 'block',
      name: 'steps',
      properties: blockNode.properties || [], // Preserve properties
      // Use transformed content only if we actually processed --step elements
      // Otherwise, keep original content (which might be ### already)
      content: processedDashStep ? transformedContent : blockNode.content,
      position: blockNode.position
    };

    return mainStepsBlock;
  }
}

export const nuxtUIStepsModifier = new NuxtUIStepsModifier();
