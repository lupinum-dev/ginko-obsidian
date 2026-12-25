import {
  type ASTNode,
  type BlockNode,
  type DashElementNode,
  type Property,
  TextNode
} from '../content-conversion/ast-types';

/**
 * Options for extracting dash element blocks.
 */
interface ExtractOptions {
  content: ASTNode[]; // The content array of the parent block
  dashElementName: string; // e.g., 'col', 'tab', 'step'
  outputBlockName: string; // e.g., 'ginko-column', 'ginko-tab', 'ginko-step'
  /** If true, the implicit label becomes a 'label' property.
   *  If false or undefined, the implicit label is ignored for properties. */
  useImplicitLabelAsProperty?: boolean;
}

/**
 * Extracts dash elements and their subsequent sibling content into new blocks.
 * Handles merging explicit properties and implicit labels consistently.
 *
 * Example: Transforms content like [--col A, text1, --col B, text2]
 * into [ { type: 'block', name: 'ginko-column', props: {label: 'A'}, content: [text1] },
 *         { type: 'block', name: 'ginko-column', props: {label: 'B'}, content: [text2] } ]
 */
export function extractDashElementBlocks(options: ExtractOptions): BlockNode[] {
  const {
    content,
    dashElementName,
    outputBlockName,
    useImplicitLabelAsProperty = false
  } = options;
  const elementIndices: number[] = [];
  const outputBlocks: BlockNode[] = [];

  // Find indices of all target dash elements
  content.forEach((child, index) => {
    if (child.type === 'dash-element' && child.name === dashElementName) {
      elementIndices.push(index);
    }
  });

  if (elementIndices.length === 0) {
    return []; // No elements found
  }

  for (let i = 0; i < elementIndices.length; i++) {
    const elementIndex = elementIndices[i];
    const dashElement = content[elementIndex] as DashElementNode;
    const nextElementIndex =
      i + 1 < elementIndices.length ? elementIndices[i + 1] : content.length;

    // Content for this block is ONLY siblings *after* the dash element
    const siblingContent = content.slice(elementIndex + 1, nextElementIndex);

    // Start with explicitly defined properties from (...)
    const outputProperties: Property[] = [...(dashElement.properties || [])];
    const hasExplicitLabel = outputProperties.some((p) => p.name === 'label');

    // Handle implicit label based on the option
    if (
      useImplicitLabelAsProperty &&
      !hasExplicitLabel &&
      dashElement.label &&
      dashElement.label.trim()
    ) {
      // Add the implicit label text as a property
      outputProperties.push({ name: 'label', value: dashElement.label.trim() });
    }

    // Calculate the end position for the new block
    // Default to the dash element's position
    let endPosition = dashElement.position?.end;
    // If there is content, use the end position of the last content node
    if (siblingContent.length > 0) {
      const lastContentNode = siblingContent[siblingContent.length - 1];
      if (lastContentNode.position?.end) {
        endPosition = lastContentNode.position.end;
      }
    }

    // Create the new block
    outputBlocks.push({
      type: 'block',
      name: outputBlockName,
      properties: outputProperties,
      content: siblingContent,
      position: dashElement.position
        ? {
            start: dashElement.position.start,
            end: endPosition || dashElement.position.start // Fallback if end is still undefined
          }
        : undefined
    });
  }

  return outputBlocks;
}
