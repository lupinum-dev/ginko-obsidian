import { describe, expect, it } from 'vitest';
import { parseMarkdown } from '../parser';
import { astToMarkdown } from '../renderer';

describe('Markdown Parser and Renderer', () => {
  describe('Code Block Fence Length', () => {
    it('should handle 3 backticks (standard)', () => {
      const input = '```javascript\nconst x = 1;\n```';
      const parseResult = parseMarkdown(input);

      expect(parseResult.isOk()).toBe(true);

      if (parseResult.isOk()) {
        const ast = parseResult.value;
        expect(ast.content.length).toBe(1);
        expect(ast.content[0].type).toBe('code-block');

        const codeBlock = ast.content[0];
        expect(codeBlock.language).toBe('javascript');
        expect(codeBlock.content).toBe('const x = 1;\n');
        expect(codeBlock.fence).toBe('```');

        const renderResult = astToMarkdown(ast);
        expect(renderResult.isOk()).toBe(true);

        if (renderResult.isOk()) {
          expect(renderResult.value).toBe(input);
        }
      }
    });

    it('should handle 4 backticks', () => {
      const input = '````python\nprint("Hello, world!")\n````';
      const parseResult = parseMarkdown(input);

      expect(parseResult.isOk()).toBe(true);

      if (parseResult.isOk()) {
        const ast = parseResult.value;
        expect(ast.content.length).toBe(1);
        expect(ast.content[0].type).toBe('code-block');

        const codeBlock = ast.content[0];
        expect(codeBlock.language).toBe('python');
        expect(codeBlock.content).toBe('print("Hello, world!")\n');
        expect(codeBlock.fence).toBe('````');

        const renderResult = astToMarkdown(ast);
        expect(renderResult.isOk()).toBe(true);

        if (renderResult.isOk()) {
          expect(renderResult.value).toBe(input);
        }
      }
    });

    it('should handle 5 backticks', () => {
      const input =
        '`````typescript\ninterface User { id: number; name: string; }\n`````';
      const parseResult = parseMarkdown(input);

      expect(parseResult.isOk()).toBe(true);

      if (parseResult.isOk()) {
        const ast = parseResult.value;
        expect(ast.content.length).toBe(1);
        expect(ast.content[0].type).toBe('code-block');

        const codeBlock = ast.content[0];
        expect(codeBlock.language).toBe('typescript');
        expect(codeBlock.content).toBe(
          'interface User { id: number; name: string; }\n'
        );
        expect(codeBlock.fence).toBe('`````');

        const renderResult = astToMarkdown(ast);
        expect(renderResult.isOk()).toBe(true);

        if (renderResult.isOk()) {
          expect(renderResult.value).toBe(input);
        }
      }
    });

    it('should handle 6 backticks', () => {
      const input = '``````ruby\nputs "Hello from Ruby"\n``````';
      const parseResult = parseMarkdown(input);

      expect(parseResult.isOk()).toBe(true);

      if (parseResult.isOk()) {
        const ast = parseResult.value;
        expect(ast.content.length).toBe(1);
        expect(ast.content[0].type).toBe('code-block');

        const codeBlock = ast.content[0];
        expect(codeBlock.language).toBe('ruby');
        expect(codeBlock.content).toBe('puts "Hello from Ruby"\n');
        expect(codeBlock.fence).toBe('``````');

        const renderResult = astToMarkdown(ast);
        expect(renderResult.isOk()).toBe(true);

        if (renderResult.isOk()) {
          expect(renderResult.value).toBe(input);
        }
      }
    });

    it('should handle mixed fence lengths in the same document', () => {
      const input =
        '```javascript\nconst x = 1;\n```\n\n````python\nprint("Hello")\n````\n\n`````ruby\nputs "Ruby"\n`````';
      const parseResult = parseMarkdown(input);

      expect(parseResult.isOk()).toBe(true);

      if (parseResult.isOk()) {
        const ast = parseResult.value;
        expect(ast.content.length).toBe(5); // 3 code blocks + 2 newline text nodes

        // First code block
        expect(ast.content[0].type).toBe('code-block');
        expect(ast.content[0].language).toBe('javascript');
        expect(ast.content[0].fence).toBe('```');

        // Second code block
        expect(ast.content[2].type).toBe('code-block');
        expect(ast.content[2].language).toBe('python');
        expect(ast.content[2].fence).toBe('````');

        // Third code block
        expect(ast.content[4].type).toBe('code-block');
        expect(ast.content[4].language).toBe('ruby');
        expect(ast.content[4].fence).toBe('`````');

        const renderResult = astToMarkdown(ast);
        expect(renderResult.isOk()).toBe(true);

        if (renderResult.isOk()) {
          expect(renderResult.value).toBe(input);
        }
      }
    });

    it('should handle nested code blocks in fenced code blocks', () => {
      const input =
        '````markdown\n# Example\n```javascript\nconst x = 1;\n```\n````';
      const parseResult = parseMarkdown(input);

      expect(parseResult.isOk()).toBe(true);

      if (parseResult.isOk()) {
        const ast = parseResult.value;
        expect(ast.content.length).toBe(1);
        expect(ast.content[0].type).toBe('code-block');

        const codeBlock = ast.content[0];
        expect(codeBlock.language).toBe('markdown');
        expect(codeBlock.content).toBe(
          '# Example\n```javascript\nconst x = 1;\n```\n'
        );
        expect(codeBlock.fence).toBe('````');

        const renderResult = astToMarkdown(ast);
        expect(renderResult.isOk()).toBe(true);

        if (renderResult.isOk()) {
          expect(renderResult.value).toBe(input);
        }
      }
    });

    it('should handle the ginko-steps test case with nested code blocks', () => {
      const input =
        '````markdown\n::steps\n--step(icon="file-text") Create your configuration file\nCreate a new file named `config.json` with the following structure:\n```json\n{\n  "apiKey": "your-key-here",\n  "endpoint": "https://api.example.com"\n}\n```\n--step(icon="terminal") Run the installation command\nExecute the following in your terminal:\n```bash\nnpm install @ginko/client\n```\n--step(icon="check") Verify your installation\nRun the verification command to ensure everything is working correctly:\n```bash\nginko verify --config ./config.json\n```\n::\n````';
      const parseResult = parseMarkdown(input);

      expect(parseResult.isOk()).toBe(true);

      if (parseResult.isOk()) {
        const ast = parseResult.value;
        expect(ast.content.length).toBe(1);
        expect(ast.content[0].type).toBe('code-block');

        const codeBlock = ast.content[0];
        expect(codeBlock.language).toBe('markdown');
        expect(codeBlock.fence).toBe('````');

        // The content should contain the steps block as text without interpretation
        expect(codeBlock.content).toContain('::steps');
        expect(codeBlock.content).toContain('--step(icon="file-text")');
        expect(codeBlock.content).toContain('```json');

        const renderResult = astToMarkdown(ast);
        expect(renderResult.isOk()).toBe(true);

        if (renderResult.isOk()) {
          expect(renderResult.value).toBe(input);
        }
      }
    });
  });
});
