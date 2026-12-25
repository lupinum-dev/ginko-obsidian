// src/core/content-conversion/ast-types.ts
export type NodeType =
  | 'document'
  | 'block'
  | 'text'
  | 'dash-element'
  | 'inline-code'
  | 'code-block'
  | 'divider'
  | 'inline-block';

/** Represents the location of a node in the source document */
export interface Position {
  start: { line: number; column: number; offset: number };
  end: { line: number; column: number; offset: number };
}

/** Represents a key-value property for block or dash elements */
export interface Property {
  name: string;
  value: string | boolean | number;
}

/** Base interface for all Abstract Syntax Tree nodes */
export interface ASTNode {
  type: NodeType;
  name?: string;
  properties?: Property[];
  content?: string | ASTNode[];
  position?: Position;
  [key: string]: any; // Allow additional properties specific to node types
}

/** Represents the root of the document */
export interface DocumentNode extends ASTNode {
  type: 'document';
  content: ASTNode[];
}

/** Represents a block element like ::blockname ... :: */
export interface BlockNode extends ASTNode {
  type: 'block';
  name: string;
  properties: Property[];
  content: ASTNode[];
}

/** Represents plain text content */
export interface TextNode extends ASTNode {
  type: 'text';
  content: string;
}

/** Represents a dash element like --element ... */
export interface DashElementNode extends ASTNode {
  type: 'dash-element';
  name: string;
  properties: Property[];
  label?: string;
  content: ASTNode[];
}

/** Represents inline code like `code` */
export interface InlineCodeNode extends ASTNode {
  type: 'inline-code';
  content: string;
}

/** Represents a fenced code block like ```lang ... ``` */
export interface CodeBlockNode extends ASTNode {
  type: 'code-block';
  language?: string;
  content: string;
  fence?: string; // Store the actual fence characters used (like "```" or "````")
}

/** Represents a horizontal rule / divider like --- */
export interface DividerNode extends ASTNode {
  type: 'divider';
}

/** Represents an inline block like :blockname{...} */
export interface InlineBlockNode extends ASTNode {
  type: 'inline-block';
  name: string;
  properties: Property[];
}
