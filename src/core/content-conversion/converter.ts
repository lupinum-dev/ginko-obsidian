// src/core/content-conversion/converter.ts
import { type Result, err, ok } from 'neverthrow';
import { ModifierRegistry } from '../modifier/modifier-registry';
import type { Modifier } from '../modifier/modifier-types';
import { ConversionError } from './error-formatter';
import type { ContentConverter, ConversionOptions } from './index';
import { parseMarkdown } from './parser';
import { astToMarkdown } from './renderer';
import type { Position } from './ast-types';

export class BaseContentConverter implements ContentConverter {
  protected modifierRegistry: ModifierRegistry;

  constructor(modifiers: Modifier[] = []) {
    this.modifierRegistry = new ModifierRegistry(modifiers);
  }

  convert(
    content: string,
    options?: ConversionOptions
  ): Result<string, ConversionError> {
    const prefixLineOffset =
      options?.sourceContentPrefix !== undefined
        ? options.sourceContentPrefix.split('\n').length - 1
        : 0;
    const lineOffset = options?.lineOffset ?? prefixLineOffset;
    const sourcePrefix =
      options?.sourceContentPrefix ??
      (lineOffset > 0 ? '\n'.repeat(lineOffset) : '');
    const prefixLength = sourcePrefix.length;
    const sourceForError =
      sourcePrefix.length > 0 ? `${sourcePrefix}${content}` : content;

    const adjustPosition = (position?: Position): Position | undefined => {
      if (!position) return undefined;
      return {
        start: {
          ...position.start,
          line: position.start.line + lineOffset,
          offset: position.start.offset + prefixLength
        },
        end: {
          ...position.end,
          line: position.end.line + lineOffset,
          offset: position.end.offset + prefixLength
        }
      };
    };

    return parseMarkdown(content)
      .mapErr((error) => {
        // Create a new error with the source path and source code
        return new ConversionError(
          error.message,
          options?.sourcePath,
          adjustPosition(error.position),
          sourceForError
        );
      })
      .andThen((ast) => {
        try {
          // Apply modifiers
          const modifiedAst = this.modifierRegistry.applyModifiers(ast);
          return ok(modifiedAst);
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : String(error);
          const convError = new ConversionError(
            `Error applying modifiers: ${errorMessage}`,
            options?.sourcePath,
            undefined,
            sourceForError
          );
          return err(convError);
        }
      })
      .andThen((modifiedAst) =>
        astToMarkdown(modifiedAst).mapErr((error) => {
          // Create a new error with the source path and source code
          return new ConversionError(
            error.message,
            options?.sourcePath,
            adjustPosition(error.position),
            sourceForError
          );
        })
      );
  }
}
