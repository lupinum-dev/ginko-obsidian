// src/core/content-conversion/parser.ts
import { type Result, err, ok } from 'neverthrow';
import {
  ASTNode,
  type BlockNode,
  type CodeBlockNode,
  type DashElementNode,
  type DividerNode,
  type DocumentNode,
  type InlineBlockNode,
  type InlineCodeNode,
  Position,
  type Property,
  type TextNode
} from './ast-types';
import { ParseError } from './error-formatter';

// Token types for parsing
type TokenType =
  | 'BLOCK_START'
  | 'BLOCK_END'
  | 'DASH_ELEMENT'
  | 'CODE_BLOCK_START'
  | 'CODE_BLOCK_END'
  | 'CODE_BLOCK_CONTENT'
  | 'INLINE_CODE'
  | 'DIVIDER'
  | 'INLINE_BLOCK'
  | 'TEXT';

interface Token {
  type: TokenType;
  value: string;
  name?: string;
  properties?: string;
  language?: string;
  line: number;
  column: number;
  offset: number;
  label?: string;
  fence?: string;
}

// Tokenizer: Converts markdown string into a stream of tokens
function tokenize(input: string): Result<Token[], ParseError> {
  try {
    const tokens: Token[] = [];
    const lines = input.split('\n');
    let position = 0;

    // Pre-compiled regexes for performance
    const BLOCK_START_REGEX =
      /^::([a-zA-Z0-9_-]+)(?:[\({]([^)}\n]*)[\)}])?\s*$/;
    const BLOCK_END_REGEX = /^::\s*$/;
    const DASH_ELEMENT_REGEX =
      /^--([a-zA-Z][a-zA-Z0-9_-]*)(?:[\({]([^)}\n]*)[\)}])?\s*(.*?)$/;
    const CODE_BLOCK_START_REGEX = /^(`{3,})([^\n]*)$/;
    const CODE_BLOCK_END_REGEX = /^(`{3,})\s*$/;
    const INLINE_CODE_REGEX = /`([^`]+)`/g;
    const DIVIDER_REGEX = /^-{3,}\s*$/;
    const INLINE_BLOCK_REGEX =
      /^:([a-zA-Z0-9_\[\]]+)(?:[\({]([^)}\n]*)[\)}]|\{([^}]*)\})/;

    // Process each line
    let inCodeBlock = false;
    let codeBlockContent = '';
    let codeBlockLanguage = '';
    let codeBlockStartLine = 0;
    let codeBlockStartColumn = 0;
    let codeBlockStartOffset = 0;
    let codeBlockFence = ''; // Track the fence type/length

    for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
      const line = lines[lineIndex];
      const linePosition = 0;
      const offset = position;

      // Handle code blocks specially
      if (inCodeBlock) {
        const endMatch = CODE_BLOCK_END_REGEX.exec(line);
        if (endMatch && endMatch[1] === codeBlockFence) {
          // End code block - fence type matches start
          tokens.push({
            type: 'CODE_BLOCK_CONTENT',
            value: codeBlockContent,
            line: codeBlockStartLine,
            column: codeBlockStartColumn,
            offset: codeBlockStartOffset
          });

          tokens.push({
            type: 'CODE_BLOCK_END',
            value: line,
            fence: codeBlockFence,
            line: lineIndex + 1,
            column: 1,
            offset: position
          });

          inCodeBlock = false;
          codeBlockContent = '';
          codeBlockFence = '';
        } else {
          // Continue collecting code block content
          codeBlockContent += line + '\n';
        }

        position += line.length + 1; // +1 for newline
        continue;
      }

      // Check for block patterns
      if (BLOCK_START_REGEX.test(line)) {
        const match = BLOCK_START_REGEX.exec(line)!;
        tokens.push({
          type: 'BLOCK_START',
          value: line,
          name: match[1],
          properties: match[2]?.trim(),
          line: lineIndex + 1,
          column: 1,
          offset
        });
      } else if (BLOCK_END_REGEX.test(line)) {
        tokens.push({
          type: 'BLOCK_END',
          value: line,
          line: lineIndex + 1,
          column: 1,
          offset
        });
      } else if (DASH_ELEMENT_REGEX.test(line)) {
        const match = DASH_ELEMENT_REGEX.exec(line)!;
        tokens.push({
          type: 'DASH_ELEMENT',
          value: line,
          name: match[1],
          properties: match[2]?.trim(),
          label: match[3]?.trim(),
          line: lineIndex + 1,
          column: 1,
          offset
        });
      } else if (CODE_BLOCK_START_REGEX.test(line)) {
        const match = CODE_BLOCK_START_REGEX.exec(line)!;
        tokens.push({
          type: 'CODE_BLOCK_START',
          value: line,
          language: match[2]?.trim(),
          fence: match[1], // Save the fence characters
          line: lineIndex + 1,
          column: 1,
          offset
        });

        inCodeBlock = true;
        codeBlockStartLine = lineIndex + 1;
        codeBlockStartColumn = 1;
        codeBlockStartOffset = position;
        codeBlockLanguage = match[2]?.trim() || '';
        codeBlockFence = match[1]; // Save the fence type/length
      } else if (DIVIDER_REGEX.test(line)) {
        tokens.push({
          type: 'DIVIDER',
          value: line,
          line: lineIndex + 1,
          column: 1,
          offset
        });
      } else {
        // Process inline elements or plain text
        const textContent = line;
        let lastIndex = 0;
        let match;

        // Process inline code
        while ((match = INLINE_CODE_REGEX.exec(textContent)) !== null) {
          // Add text before the match
          if (match.index > lastIndex) {
            const textBefore = textContent.substring(lastIndex, match.index);
            tokens.push({
              type: 'TEXT',
              value: textBefore,
              line: lineIndex + 1,
              column: lastIndex + 1,
              offset: offset + lastIndex
            });
          }

          // Add inline code
          tokens.push({
            type: 'INLINE_CODE',
            value: match[1],
            line: lineIndex + 1,
            column: match.index + 1,
            offset: offset + match.index
          });

          lastIndex = match.index + match[0].length;
        }

        // Add remaining text
        if (lastIndex < textContent.length) {
          tokens.push({
            type: 'TEXT',
            value: textContent.substring(lastIndex),
            line: lineIndex + 1,
            column: lastIndex + 1,
            offset: offset + lastIndex
          });
        }

        // If the line was empty, add an empty text token
        if (textContent.length === 0) {
          tokens.push({
            type: 'TEXT',
            value: '',
            line: lineIndex + 1,
            column: 1,
            offset
          });
        }
      }

      position += line.length + 1; // +1 for newline
    }

    // If we ended in a code block, add its content
    if (inCodeBlock) {
      tokens.push({
        type: 'CODE_BLOCK_CONTENT',
        value: codeBlockContent,
        line: codeBlockStartLine,
        column: codeBlockStartColumn,
        offset: codeBlockStartOffset
      });

      // Add a synthetic code block end using the same fence type
      tokens.push({
        type: 'CODE_BLOCK_END',
        value: codeBlockFence,
        line: lines.length,
        column: 1,
        offset: position
      });
    }

    return ok(tokens);
  } catch (error: any) {
    return err(new ParseError(`Tokenization failed: ${error.message}`));
  }
}

// Parse properties string into structured Property objects
function parseProperties(propString?: string): Property[] {
  if (!propString || propString.trim() === '') return [];

  const properties: Property[] = [];
  const PROPERTY_REGEX =
    /([a-zA-Z0-9_-]+)(?:=(?:['"]([^'"]*)['"](}|\))?|(true|false|[0-9]+(?:\.[0-9]+)?)))?/g;

  let match;
  while ((match = PROPERTY_REGEX.exec(propString)) !== null) {
    const name = match[1];
    let value: string | boolean | number;

    if (match[2] !== undefined) {
      // String value in quotes
      value = match[2];
    } else if (match[4] !== undefined) {
      // Boolean or number
      if (match[4] === 'true') value = true;
      else if (match[4] === 'false') value = false;
      else value = +match[4]; // Convert to number
    } else {
      // Flag without value (implicit true)
      value = true;
    }

    properties.push({ name, value });
  }

  return properties;
}

// Build AST from tokens
function buildAST(tokens: Token[]): Result<DocumentNode, ParseError> {
  try {
    const document: DocumentNode = { type: 'document', content: [] };
    const stack: (DocumentNode | BlockNode | DashElementNode)[] = [document];
    let currentParent = stack[0];

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];

      switch (token.type) {
        case 'BLOCK_START': {
          if (!token.name) {
            return err(
              new ParseError('Block start missing name', {
                start: {
                  line: token.line,
                  column: token.column,
                  offset: token.offset
                },
                end: {
                  line: token.line,
                  column: token.column + token.value.length,
                  offset: token.offset + token.value.length
                }
              })
            );
          }

          const block: BlockNode = {
            type: 'block',
            name: token.name,
            properties: parseProperties(token.properties),
            content: [],
            position: {
              start: {
                line: token.line,
                column: token.column,
                offset: token.offset
              },
              end: {
                line: token.line,
                column: token.column + token.value.length,
                offset: token.offset + token.value.length
              }
            }
          };

          currentParent.content.push(block);
          stack.push(block);
          currentParent = block;
          break;
        }

        case 'BLOCK_END': {
          if (stack.length <= 1) {
            return err(
              new ParseError('Unexpected block end with no open blocks', {
                start: {
                  line: token.line,
                  column: token.column,
                  offset: token.offset
                },
                end: {
                  line: token.line,
                  column: token.column + token.value.length,
                  offset: token.offset + token.value.length
                }
              })
            );
          }

          // Update end position of the block
          const block = stack[stack.length - 1];
          if (block.position) {
            block.position.end = {
              line: token.line,
              column: token.column + token.value.length,
              offset: token.offset + token.value.length
            };
          }

          stack.pop();
          currentParent = stack[stack.length - 1];
          break;
        }

        case 'DASH_ELEMENT': {
          if (!token.name) {
            return err(
              new ParseError('Dash element missing name', {
                start: {
                  line: token.line,
                  column: token.column,
                  offset: token.offset
                },
                end: {
                  line: token.line,
                  column: token.column + token.value.length,
                  offset: token.offset + token.value.length
                }
              })
            );
          }

          const dashElement: DashElementNode = {
            type: 'dash-element',
            name: token.name,
            properties: parseProperties(token.properties),
            label: token.label, // Just use the label captured by the tokenizer
            content: [], // ALWAYS empty content for dash elements in the parser
            position: {
              start: {
                line: token.line,
                column: token.column,
                offset: token.offset
              },
              end: {
                line: token.line,
                column: token.column + token.value.length,
                offset: token.offset + token.value.length
              }
            }
          };

          currentParent.content.push(dashElement);

          // The dash element itself is now fully processed.
          // Subsequent tokens (siblings) will be handled by later iterations.
          break;
        }

        case 'CODE_BLOCK_START': {
          // Find matching CODE_BLOCK_CONTENT and CODE_BLOCK_END
          let contentToken = null;
          let endToken = null;

          for (let j = i + 1; j < tokens.length; j++) {
            if (tokens[j].type === 'CODE_BLOCK_CONTENT') {
              contentToken = tokens[j];
            } else if (tokens[j].type === 'CODE_BLOCK_END') {
              endToken = tokens[j];
              break;
            }
          }

          if (!contentToken || !endToken) {
            return err(
              new ParseError('Unclosed code block', {
                start: {
                  line: token.line,
                  column: token.column,
                  offset: token.offset
                },
                end: {
                  line: token.line,
                  column: token.column + token.value.length,
                  offset: token.offset + token.value.length
                }
              })
            );
          }

          const codeBlock: CodeBlockNode = {
            type: 'code-block',
            language: token.language,
            content: contentToken.value,
            fence: token.fence,
            position: {
              start: {
                line: token.line,
                column: token.column,
                offset: token.offset
              },
              end: {
                line: endToken.line,
                column: endToken.column + endToken.value.length,
                offset: endToken.offset + endToken.value.length
              }
            }
          };

          currentParent.content.push(codeBlock);

          // Skip consumed tokens
          i = tokens.indexOf(endToken);
          break;
        }

        case 'INLINE_CODE': {
          const inlineCode: InlineCodeNode = {
            type: 'inline-code',
            content: token.value,
            position: {
              start: {
                line: token.line,
                column: token.column,
                offset: token.offset
              },
              end: {
                line: token.line,
                column: token.column + token.value.length,
                offset: token.offset + token.value.length
              }
            }
          };

          currentParent.content.push(inlineCode);
          break;
        }

        case 'DIVIDER': {
          const divider: DividerNode = {
            type: 'divider',
            position: {
              start: {
                line: token.line,
                column: token.column,
                offset: token.offset
              },
              end: {
                line: token.line,
                column: token.column + token.value.length,
                offset: token.offset + token.value.length
              }
            }
          };

          currentParent.content.push(divider);
          break;
        }

        case 'INLINE_BLOCK': {
          if (!token.name) {
            return err(
              new ParseError('Inline block missing name', {
                start: {
                  line: token.line,
                  column: token.column,
                  offset: token.offset
                },
                end: {
                  line: token.line,
                  column: token.column + token.value.length,
                  offset: token.offset + token.value.length
                }
              })
            );
          }

          const inlineBlock: InlineBlockNode = {
            type: 'inline-block',
            name: token.name,
            properties: parseProperties(token.properties),
            position: {
              start: {
                line: token.line,
                column: token.column,
                offset: token.offset
              },
              end: {
                line: token.line,
                column: token.column + token.value.length,
                offset: token.offset + token.value.length
              }
            }
          };

          currentParent.content.push(inlineBlock);
          break;
        }

        case 'TEXT': {
          // Create TextNode immediately instead of buffering
          const textNode: TextNode = {
            type: 'text',
            content: token.value, // Use the token's value directly
            position: {
              start: {
                line: token.line,
                column: token.column,
                offset: token.offset
              },
              end: {
                line: token.line, // Assuming TEXT token is always single line for now
                column: token.column + token.value.length,
                offset: token.offset + token.value.length
              }
            }
          };
          currentParent.content.push(textNode);
          break;
        }

        // Ignore other token types
        default:
          break;
      }
    }

    // Check for unclosed blocks
    if (stack.length > 1) {
      const unclosedBlock = stack[stack.length - 1] as BlockNode;
      const position = unclosedBlock.position?.start;

      return err(
        new ParseError(
          `Unclosed block: ${unclosedBlock.name} (opened at line ${position?.line || 0})`,
          {
            start: {
              line: tokens[tokens.length - 1].line,
              column:
                tokens[tokens.length - 1].column +
                tokens[tokens.length - 1].value.length,
              offset:
                tokens[tokens.length - 1].offset +
                tokens[tokens.length - 1].value.length
            },
            end: {
              line: tokens[tokens.length - 1].line,
              column:
                tokens[tokens.length - 1].column +
                tokens[tokens.length - 1].value.length,
              offset:
                tokens[tokens.length - 1].offset +
                tokens[tokens.length - 1].value.length
            }
          }
        )
      );
    }

    return ok(document);
  } catch (error: any) {
    return err(new ParseError(`AST building failed: ${error.message}`));
  }
}

/**
 * Parses a markdown string into an Abstract Syntax Tree (AST).
 * Handles custom block syntax (::), dash elements (--), code blocks, and standard markdown inline elements.
 * Preserves line breaks and empty lines.
 * @param input - The markdown string to parse.
 * @returns A Result object containing the root DocumentNode or a ParseError.
 */
export function parseMarkdown(input: string): Result<DocumentNode, ParseError> {
  return tokenize(input)
    .andThen((tokens) => buildAST(tokens))
    .mapErr((error) => {
      // Enhance error with source code
      return new ParseError(
        error.message,
        error.position,
        input,
        error.sourcePath
      );
    });
}
