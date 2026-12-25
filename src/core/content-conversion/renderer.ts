// src/core/content-conversion/renderer.ts
import { type Result, err, ok } from 'neverthrow';
import {
  type ASTNode,
  type BlockNode,
  type CodeBlockNode,
  type DashElementNode,
  DocumentNode,
  type Property
} from './ast-types';
import { RenderError } from './error-formatter';

// Normalize property value for consistent handling
function normalizePropertyValue(value: any): string | boolean | number {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
}

// Helper to format node properties as a string
function propertiesToString(properties?: Property[]): string {
  if (!properties || properties.length === 0) return '';

  const props = properties
    .map((prop) => {
      // Normalize the property value
      const normalizedValue = normalizePropertyValue(prop.value);

      // Handle boolean values
      if (typeof normalizedValue === 'boolean') {
        if (normalizedValue === true) {
          return prop.name;
        }
        return null; // Skip false values
      }

      // Special handling for questions property - use single quotes
      if (prop.name === 'questions') {
        return `${prop.name}='${normalizedValue}'`;
      }

      // For all other types, use the standard format
      return `${prop.name}="${normalizedValue}"`;
    })
    .filter(Boolean) // Remove null values
    .join(' ');

  return props ? `{${props}}` : '';
}

/**
 * Renders an array of AST nodes to a markdown string,
 * preserving original line breaks between nodes based on their position information.
 * @param nodes - The array of AST nodes to render.
 * @param nestingLevel - The current nesting level (affects nested rendering).
 * @returns The rendered markdown string.
 */
function renderNodesToString(nodes: ASTNode[], nestingLevel: number): string {
  let markdown = '';
  for (let i = 0; i < nodes.length; i++) {
    // Render the current node
    markdown += nodeToMarkdown(nodes[i], nestingLevel); // Note: nestingLevel might need adjustment depending on context

    // Add newlines based on position relative to the next node
    if (i < nodes.length - 1) {
      const currentNode = nodes[i];
      const nextNode = nodes[i + 1];

      if (currentNode.position && nextNode.position) {
        const lineDiff =
          nextNode.position.start.line - currentNode.position.end.line;

        // Check if both nodes are block-like
        const isConsecutiveBlock =
          (currentNode.type === 'block' ||
            currentNode.type === 'dash-element') &&
          (nextNode.type === 'block' || nextNode.type === 'dash-element');

        if (isConsecutiveBlock) {
          // Always add exactly one newline between consecutive blocks/dash-elements,
          // ignoring potentially inaccurate lineDiff from modified ASTs.
          markdown += '\n';
        } else if (lineDiff > 0) {
          // Otherwise (e.g., text node follows block), use the calculated lineDiff.
          markdown += '\n'.repeat(lineDiff);
        }
        // If lineDiff is 0 or negative (e.g., inline elements), no newline is added.
      } else {
        // Fallback if position info is missing
        // Add a single newline as a cautious default?
        // markdown += '\n';
      }
    }
  }
  return markdown;
}

// Format block content using the helper function
function formatBlockContent(
  content: ASTNode[] | string | undefined,
  nestingLevel: number
): string {
  if (!content) return '';
  if (typeof content === 'string') return content; // Should not happen if parser always returns nodes?

  // Use the helper function for rendering content nodes
  // Pass nestingLevel + 1 because content is nested inside the block
  let formatted = renderNodesToString(content, nestingLevel + 1);

  // Ensure final content ends with a newline if it's block content, but avoid double newline if already present
  if (formatted.length > 0 && !formatted.endsWith('\n')) {
    formatted += '\n';
  }

  return formatted;
}

// Calculate colons for block nesting
function getColons(nestingLevel: number): string {
  return ':'.repeat(2 + nestingLevel);
}

// Convert AST node to markdown
function nodeToMarkdown(node: ASTNode, nestingLevel = 0): string {
  switch (node.type) {
    case 'document': {
      if (!node.content) return '';
      // Use the helper function to render top-level document nodes
      return renderNodesToString(node.content as ASTNode[], nestingLevel);
    }

    case 'text':
      return node.content as string;

    case 'code-block': {
      const codeBlock = node as CodeBlockNode;
      const language = codeBlock.language || '';
      const fence = codeBlock.fence || '```'; // Use stored fence or default to triple backticks
      return `${fence}${language}\n${codeBlock.content}${fence}`;
    }

    case 'inline-code':
      return `\`${node.content}\``;

    case 'divider':
      return '---\n';

    case 'inline-block': {
      const properties = propertiesToString(node.properties);
      return `:${node.name}${properties}`;
    }

    case 'block': {
      const blockNode = node as BlockNode;
      const properties = propertiesToString(blockNode.properties);
      const colons = getColons(nestingLevel);

      // Standard block rendering (incl. ginko-column, ginko-tab, ginko-step, ginko-callout etc.)
      // Use formatBlockContent which correctly handles internal content spacing via renderNodesToString
      const content = formatBlockContent(blockNode.content, nestingLevel);
      // content from formatBlockContent already ends with \n if non-empty
      return `${colons}${blockNode.name}${properties}\n${content}${colons}`;
    }

    case 'dash-element': {
      const dashElement = node as DashElementNode;
      const properties = propertiesToString(dashElement.properties);
      const labelProp = dashElement.label ? ` ${dashElement.label}` : '';
      // formatBlockContent already uses the helper
      const content = formatBlockContent(dashElement.content, nestingLevel);

      return `--${dashElement.name}${properties}${labelProp}\n${content}`;
    }

    default:
      return '';
  }
}

/**
 * Converts an Abstract Syntax Tree (AST) to a markdown string.
 * @param ast - The Abstract Syntax Tree to convert.
 * @returns A Result object containing the markdown string or a RenderError.
 */
export function astToMarkdown(ast: ASTNode): Result<string, RenderError> {
  try {
    const markdown = nodeToMarkdown(ast);
    return ok(markdown);
  } catch (error: any) {
    return err(new RenderError(`Failed to render markdown: ${error.message}`));
  }
}
