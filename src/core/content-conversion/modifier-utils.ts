import type { ASTNode, InlineBlockNode } from './ast-types';

/**
 * Finds the first link node (either Markdown string or specific AST node)
 * in an array of nodes, extracts its URL, and returns the URL and remaining nodes.
 *
 * @param nodes The array of AST nodes to search within.
 * @returns An object containing the extracted link URL (or null) and the remaining nodes.
 */
export function findLinkAndContent(nodes: ASTNode[]): {
  linkUrl: string | null;
  remainingNodes: ASTNode[];
} {
  if (nodes.length === 0) {
    return { linkUrl: null, remainingNodes: [] };
  }

  const firstNode = nodes[0];
  let linkUrl: string | null = null;
  let processedFirstNode = false;
  let nodesToKeep = [...nodes]; // Start with all nodes

  // Case 1: First node is a dedicated link node (e.g., parser creates it)
  // Assuming a hypothetical 'link' inline-block type for demonstration
  if (firstNode.type === 'inline-block' && firstNode.name === 'link') {
    const linkNode = firstNode as InlineBlockNode;
    const hrefProp = linkNode.properties?.find(
      (p) => p.name === 'href' || p.name === 'to' || p.name === 'src'
    );
    linkUrl = hrefProp ? String(hrefProp.value) : null;
    nodesToKeep = nodes.slice(1); // Remove the link node
    processedFirstNode = true;
  }
  // Case 2: First node is text starting with Markdown link syntax
  else if (
    firstNode.type === 'text' &&
    typeof firstNode.content === 'string' &&
    /^\[.*?\]\(.*?\)/.test(firstNode.content)
  ) {
    const match = firstNode.content.match(/^\[.*?\]\((.*?)\)/);
    linkUrl = match ? match[1] : null;
    const remainingText = firstNode.content
      .substring(match ? match[0].length : 0)
      .trim();

    if (remainingText) {
      // Update the first node to contain only the remaining text
      nodesToKeep[0] = { ...firstNode, content: remainingText };
    } else {
      // Remove the first node entirely if it was only the link
      nodesToKeep = nodes.slice(1);
    }
    processedFirstNode = true;
  }

  return { linkUrl, remainingNodes: nodesToKeep };
}

// Add other modifier utilities here if needed later
