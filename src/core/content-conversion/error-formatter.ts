// src/core/content-conversion/error-formatter.ts
import type { Position } from './ast-types';

export class ConversionError extends Error {
  private _html: string | null = null;

  constructor(
    message: string,
    readonly sourcePath?: string,
    readonly position?: Position,
    readonly sourceCode?: string
  ) {
    super(message);
    this.name = 'ConversionError';
    // Don't generate HTML immediately, only when requested
  }

  private generateHTML(): string {
    // Generate HTML representation of error
    const sourceInfo = this.sourcePath
      ? `<strong>File:</strong> ${this.sourcePath}<br>`
      : '';
    const positionInfo = this.position
      ? `<strong>Line:</strong> ${this.position.start.line}, <strong>Column:</strong> ${this.position.start.column}<br>`
      : '';

    let sourceContext = '';
    if (this.sourceCode && this.position) {
      // Extract lines around error
      const lines = this.sourceCode.split('\n');
      const startLine = Math.max(1, this.position.start?.line - 2 || 1);
      const endLine = Math.min(
        lines.length,
        this.position.start?.line + 2 || lines.length
      );

      sourceContext = `
<pre class="error-context">
${lines
  .slice(startLine - 1, endLine)
  .map((line, i) => {
    const lineNumber = startLine + i;
    const isErrorLine = lineNumber === this.position?.start?.line;
    return `<span class="${isErrorLine ? 'error-line' : 'context-line'}">${lineNumber} | ${line}</span>`;
  })
  .join('\n')}
</pre>`;
    }

    return `
<div class="conversion-error" style="border:2px solid #e57373; background:#fff3f3; padding:1em; border-radius:8px; margin:1em 0;">
  <h2 style="color:#c62828; margin-top:0;">❌ Conversion Error</h2>
  <p>
    <strong>Description:</strong> ${this.message}<br>
    ${sourceInfo}
    ${positionInfo}
  </p>
  ${sourceContext}
  <p>
    <strong>Hint:</strong> ${this.generateHint()}
  </p>
</div>`;
  }

  private generateHint(): string {
    // Generate helpful hint based on error message pattern
    if (this.message.includes('Unclosed block')) {
      return 'Make sure all blocks are properly closed with a matching "::" tag.';
    }

    if (this.message.includes('Unexpected block end')) {
      return 'Found a closing "::" without a matching opening block. Check your block structure.';
    }

    if (this.message.includes('missing name')) {
      return 'Block elements require a name. For example: "::name"';
    }

    // Default hint
    return 'Check your markdown syntax for potential issues.';
  }

  get html(): string {
    // Lazy generation of HTML
    if (this._html === null) {
      this._html = this.generateHTML();
    }
    return this._html;
  }

  toHTML(): string {
    return this.html;
  }

  toConsole(): string {
    // Simpler version for console output
    let output = `Error: ${this.message}\n`;

    if (this.sourcePath) {
      output += `File: ${this.sourcePath}\n`;
    }

    if (this.position && this.position.start) {
      output += `Line: ${this.position.start.line}, Column: ${this.position.start.column}\n`;
    }

    if (this.sourceCode && this.position && this.position.start) {
      const lines = this.sourceCode.split('\n');
      const startLine = Math.max(1, this.position.start.line - 2);
      const endLine = Math.min(lines.length, this.position.start.line + 2);

      for (let i = startLine - 1; i < endLine; i++) {
        const lineNumber = i + 1;
        const prefix = lineNumber === this.position.start.line ? '> ' : '  ';
        output += `${prefix}${lineNumber} | ${lines[i]}\n`;
      }
    }

    output += `\nHint: ${this.generateHint()}\n`;

    return output;
  }
}

export class ParseError extends ConversionError {
  constructor(
    message: string,
    position?: Position,
    sourceCode?: string,
    sourcePath?: string
  ) {
    super(`Parse Error: ${message}`, sourcePath, position, sourceCode);
    this.name = 'ParseError';
  }
}

export class ModifierError extends ConversionError {
  constructor(
    message: string,
    position?: Position,
    sourceCode?: string,
    sourcePath?: string
  ) {
    super(`Modifier Error: ${message}`, sourcePath, position, sourceCode);
    this.name = 'ModifierError';
  }
}

export class RenderError extends ConversionError {
  constructor(
    message: string,
    position?: Position,
    sourceCode?: string,
    sourcePath?: string
  ) {
    super(`Render Error: ${message}`, sourcePath, position, sourceCode);
    this.name = 'RenderError';
  }
}
