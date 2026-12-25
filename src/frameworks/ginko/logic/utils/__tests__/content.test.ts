// src/frameworks/ginko/utils/__tests__/content.test.ts
import { describe, expect, test } from 'vitest';
import {
  extractImageReferences,
  parseMarkdown,
  parseMetaContent
} from '../content';

describe('Content Utilities', () => {
  // Test parseMarkdown
  describe('parseMarkdown', () => {
    test('parses content with frontmatter', () => {
      const content =
        '---\ntitle: Test\ndate: 2023-01-01\n---\n\n# Heading\nContent';
      const result = parseMarkdown(content);

      expect(result.metadata).toEqual({
        title: 'Test',
        date: '2023-01-01'
      });
      expect(result.content).toBe('\n# Heading\nContent');
      expect(result.frontmatterLineOffset).toBe(4);
      expect(result.frontmatterPrefix).toBe(
        '---\ntitle: Test\ndate: 2023-01-01\n---\n'
      );
    });

    test('handles content without frontmatter', () => {
      const content = '# Heading\nContent';
      const result = parseMarkdown(content);

      expect(result.metadata).toEqual({});
      expect(result.content).toBe('# Heading\nContent');
      expect(result.frontmatterLineOffset).toBe(0);
      expect(result.frontmatterPrefix).toBeUndefined();
    });

    test('handles empty content', () => {
      const result = parseMarkdown('');

      expect(result.metadata).toEqual({});
      expect(result.content).toBe('');
    });
  });

  // Test extractImageReferences
  describe('extractImageReferences', () => {
    test('extracts image references', () => {
      const content =
        '# Test\n\n![Image 1](path/to/image1.png)\nText\n![Image 2](path/to/image2.jpg)';
      const images = extractImageReferences(content);

      expect(images).toEqual(['path/to/image1.png', 'path/to/image2.jpg']);
    });

    test('handles content with no images', () => {
      const content = '# Test\n\nText without images';
      const images = extractImageReferences(content);

      expect(images).toEqual([]);
    });

    test('handles images with empty alt text', () => {
      const content = '# Test\n\n![](path/to/image.png)';
      const images = extractImageReferences(content);

      expect(images).toEqual(['path/to/image.png']);
    });

    test('ignores images inside code blocks', () => {
      const content =
        '# Test\n\n```\n![Image](path/to/codeblock-image.png)\n```\n\n![Real Image](path/to/real-image.png)';
      const images = extractImageReferences(content);

      // Should only contain the image outside of code blocks
      expect(images).toEqual(['path/to/real-image.png']);
      // Should not contain the image inside code blocks
      expect(images).not.toContain('path/to/codeblock-image.png');
    });
  });

  // Test parseMetaContent
  describe('parseMetaContent', () => {
    test('parses meta content with slugs and properties', () => {
      const content =
        '---\nslug: Default\nslug__en: English\ntitle: Default Title\ntitle__en: English Title\n---\n';
      const result = parseMetaContent(content);

      expect(result.slug).toEqual({
        default: 'Default',
        en: 'English'
      });

      expect(result.properties.default).toContainEqual({
        title: 'Default Title'
      });

      expect(result.properties.en).toContainEqual({
        title: 'English Title'
      });
    });

    test('handles meta content with only default values', () => {
      const content = '---\nslug: Default\ntitle: Default Title\n---\n';
      const result = parseMetaContent(content);

      expect(result.slug).toEqual({
        default: 'Default'
      });

      expect(result.properties.default).toContainEqual({
        title: 'Default Title'
      });
    });
  });
});
