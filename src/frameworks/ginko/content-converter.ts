import {
  ConversionError,
  type ConversionOptions
} from '@core/content-conversion';
import { BaseContentConverter } from '@core/content-conversion/converter';
import type { Logger } from '@core/logger';
import type { Modifier } from '@core/modifier/modifier-types';
// src/frameworks/ginko/content-converter.ts
import type { Result } from 'neverthrow';
import { err } from 'neverthrow';
import { allGinkoModifiers } from './modifiers/index';

export class GinkoContentConverter extends BaseContentConverter {
  private logger?: Logger;

  constructor(logger?: Logger, additionalModifiers: Modifier[] = []) {
    // Combine built-in Ginko modifiers with any additional ones
    super([...allGinkoModifiers, ...additionalModifiers]);
    this.logger = logger;
  }

  convert(
    content: string,
    options?: ConversionOptions
  ): Result<string, ConversionError> {
    // Check for null content
    if (!content) {
      return err(
        new ConversionError(
          'Content is null or undefined',
          options?.sourcePath || 'unknown'
        )
      );
    }

    const result = super.convert(content, options);

    if (result.isErr()) {
      this.logger?.warn(
        `Conversion error in file ${options?.sourcePath || 'unknown'}: ${result.error.message}`
      );
    }

    return result;
  }
}
