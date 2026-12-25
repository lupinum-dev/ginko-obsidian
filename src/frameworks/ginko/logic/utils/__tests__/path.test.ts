// src/frameworks/ginko/utils/__tests__/path.test.ts
import { describe, expect, test } from 'vitest';
import {
  cleanPath,
  extractLocale,
  getDirectoryPath,
  isMetaFile
} from '../path';

describe('Path Utilities', () => {
  // Test extractLocale
  describe('extractLocale', () => {
    test('extracts locale from file path', () => {
      expect(extractLocale('path/to/file__en.md', ['en', 'de'])).toBe('en');
      expect(extractLocale('path/to/file__de.md', ['en', 'de'])).toBe('de');
    });

    test('returns null for no locale', () => {
      expect(extractLocale('path/to/file.md', ['en', 'de'])).toBeNull();
    });

    test('returns null for unsupported locale', () => {
      expect(extractLocale('path/to/file__fr.md', ['en', 'de'])).toBeNull();
    });
  });

  // Test cleanPath
  describe('cleanPath', () => {
    const settings = {
      targetRootPath: '/target',
      ginkoContentPath: 'content',
      ginkoPublicPath: '/',
      ginkoAssetsPath: '_assets/',
      numberalPrefixBase: 3,
      i18n: {
        multipleLocales: true,
        defaultLocale: 'en',
        locales: ['en', 'de']
      }
    };

    test('cleans path with locale', () => {
      expect(cleanPath('A/B/file__en.md', settings)).toBe('A/B/file.md');
    });

    test('handles numeric prefix', () => {
      expect(cleanPath('A/B/1.file.md', settings)).toBe('A/B/001.file.md');
      expect(cleanPath('A/B/12.file.md', settings)).toBe('A/B/012.file.md');
      expect(cleanPath('A/B/123.file.md', settings)).toBe('A/B/123.file.md');
    });

    test('handles numeric prefix with locale', () => {
      expect(cleanPath('A/B/1.file__en.md', settings)).toBe('A/B/001.file.md');
    });

    test('handles different prefix formats', () => {
      expect(cleanPath('A/B/1)file.md', settings)).toBe('A/B/001.file.md');
      expect(cleanPath('A/B/1. file.md', settings)).toBe('A/B/001.file.md');
    });

    test('respects numberalPrefixBase setting', () => {
      const customSettings = {
        ...settings,
        numberalPrefixBase: 2
      };
      expect(cleanPath('A/B/1.file.md', customSettings)).toBe('A/B/01.file.md');
    });

    test('preserves locale when multipleLocales is false', () => {
      const singleLocaleSettings = {
        ...settings,
        i18n: {
          ...settings.i18n,
          multipleLocales: false
        }
      };
      expect(cleanPath('A/B/file__en.md', singleLocaleSettings)).toBe(
        'A/B/file__en.md'
      );
    });

    // New tests for colocation folder handling
    test('handles basic colocation folder', () => {
      expect(cleanPath('A/B/C+/example.md', settings)).toBe('A/B/example.md');
    });

    test('handles colocation folder with numeric prefix', () => {
      expect(cleanPath('A/B/1.C+/example.md', settings)).toBe(
        'A/B/001.example.md'
      );
    });

    test('handles colocation folder with numeric prefix and locale', () => {
      expect(cleanPath('A/B/1.C+/example__de.md', settings)).toBe(
        'A/B/001.example.md'
      );
    });

    test('handles colocation folder with numeric prefix and spaces', () => {
      expect(cleanPath('A/B/1. C+/example.md', settings)).toBe(
        'A/B/001.example.md'
      );
    });

    test('handles colocation folder with ID when colocationFolderIds is true', () => {
      const settingsWithIds = {
        ...settings,
        colocationFolderIds: true
      };
      expect(cleanPath('A/B/5.C - 2364234+/example.md', settingsWithIds)).toBe(
        'A/B/005.example-2364234.md'
      );
    });

    test('handles colocation folder with ID and locale', () => {
      const settingsWithIds = {
        ...settings,
        colocationFolderIds: true
      };
      expect(
        cleanPath('A/B/5.C - 2364234+/example__de.md', settingsWithIds)
      ).toBe('A/B/005.example-2364234.md');
    });

    test('handles colocation folder with irregular spacing', () => {
      const settingsWithIds = {
        ...settings,
        colocationFolderIds: true
      };
      expect(
        cleanPath('A/B/5.C  -  2364234+/example.md', settingsWithIds)
      ).toBe('A/B/005.example-2364234.md');
    });

    test('ignores IDs when colocationFolderIds is false', () => {
      expect(cleanPath('A/B/5.C - 2364234+/example.md', settings)).toBe(
        'A/B/005.example.md'
      );
    });

    test('handles multiple colocation folders in path', () => {
      const settingsWithIds = {
        ...settings,
        colocationFolderIds: true
      };
      // Should use the last colocation folder's prefix and ID
      expect(
        cleanPath('A/1.X+/B/5.C - 2364234+/example.md', settingsWithIds)
      ).toBe('A/B/005.example-2364234.md');
    });

    test('handles file with existing numeric prefix in colocation folder', () => {
      // When a file already has a numeric prefix in a colocation folder,
      // the colocation folder's prefix takes precedence
      expect(cleanPath('A/B/3.C+/2.example.md', settings)).toBe(
        'A/B/003.example.md'
      );
    });

    // New additional test cases for colocation ID handling
    test('preserves colocation ID when isLinkPath is true', () => {
      const settingsWithIds = {
        ...settings,
        colocationFolderIds: true
      };
      // When isLinkPath=true, we should remove the numeric prefix but keep the ID
      expect(
        cleanPath('A/B/5.C - 2364234+/example.md', settingsWithIds, true)
      ).toBe('A/B/example-2364234.md');
    });

    test('handles complex colocation folder with special characters in ID', () => {
      const settingsWithIds = {
        ...settings,
        colocationFolderIds: true
      };
      // Note: According to the implementation, only alphanumeric IDs are extracted
      // The regex pattern COLOCATION_ID_REGEX = /^(?:(\d+)[.)]?\s*)?.*?-\s*([a-zA-Z0-9]+)\+$/
      // Only captures [a-zA-Z0-9] characters in the ID
      expect(
        cleanPath('A/B/3.Complex Name - abc123+/file.md', settingsWithIds)
      ).toBe('A/B/003.file-abc123.md');
    });

    test('handles colocation ID with single-locale mode', () => {
      const singleLocaleWithIds = {
        ...settings,
        colocationFolderIds: true,
        i18n: {
          ...settings.i18n,
          multipleLocales: false
        }
      };
      expect(
        cleanPath('A/B/5.Topic - xyz789+/example__de.md', singleLocaleWithIds)
      ).toBe('A/B/005.example__de-xyz789.md');
    });

    test('handles nested colocation folders with progressive IDs', () => {
      const settingsWithIds = {
        ...settings,
        colocationFolderIds: true
      };
      expect(
        cleanPath(
          'A/1.X - id1+/B/2.Y - id2+/C/3.Z - id3+/file.md',
          settingsWithIds
        )
      ).toBe('A/B/C/003.file-id3.md');
    });

    test('handles URL encoded characters in colocation folder paths', () => {
      const settingsWithIds = {
        ...settings,
        colocationFolderIds: true
      };
      expect(
        cleanPath(
          'A/B/1.Topic%20with%20spaces%20-%20id123+/file.md',
          settingsWithIds
        )
      ).toBe('A/B/001.file-id123.md');
    });

    test('handles colocation folder with hyphen in name but correct spacing for ID format', () => {
      const settingsWithIds = {
        ...settings,
        colocationFolderIds: true
      };
      // The regex wants a space around the hyphen for ID extraction: " - "
      expect(
        cleanPath('A/B/1.Topic-with-hyphens - id456+/file.md', settingsWithIds)
      ).toBe('A/B/001.file-id456.md');
    });
  });

  // Test isMetaFile
  describe('isMetaFile', () => {
    test('identifies meta files', () => {
      expect(isMetaFile('A/B/_meta.md')).toBe(true);
      expect(isMetaFile('A/_meta.md')).toBe(true);
    });

    test('rejects non-meta files', () => {
      expect(isMetaFile('A/B/file.md')).toBe(false);
      expect(isMetaFile('A/B/_meta_file.md')).toBe(false);
    });
  });

  // Test getDirectoryPath
  describe('getDirectoryPath', () => {
    test('extracts directory path', () => {
      expect(getDirectoryPath('A/B/file.md')).toBe('A/B');
      expect(getDirectoryPath('A/B/_meta.md')).toBe('A/B');
      expect(getDirectoryPath('file.md')).toBe('');
    });
  });
});
