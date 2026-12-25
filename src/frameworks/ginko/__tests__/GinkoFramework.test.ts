import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { RawEvent } from '../../../core/types';
import { GinkoFramework } from '../index';
import type { GinkoSettings } from '../types';

describe('GinkoFramework', () => {
  let framework: GinkoFramework;
  let mockLogger: any;
  let mockVault: any;

  beforeEach(() => {
    mockLogger = {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn()
    };

    mockVault = {
      adapter: {
        read: vi.fn()
      }
    };

    // Create settings with all required properties
    const settings: GinkoSettings = {
      targetRootPath: '/test',
      ginkoContentPath: 'content',
      ginkoPublicPath: 'public/',
      ginkoAssetsPath: '_assets/',
      numberalPrefixBase: 3,
      i18n: {
        multipleLocales: true,
        defaultLocale: 'en',
        locales: ['en', 'de']
      }
    };

    framework = new GinkoFramework(settings, mockVault, mockLogger);
  });

  describe('prepareEvents', () => {
    test('should sort meta files first and by path depth', () => {
      const events: RawEvent[] = [
        { type: 'create', file: { path: 'A/B/C/file.md' }, timestamp: 1 },
        { type: 'create', file: { path: 'A/_meta.md' }, timestamp: 2 },
        { type: 'create', file: { path: 'A/B/_meta.md' }, timestamp: 3 }
      ];

      const sorted = framework.prepareEvents(events, {});

      expect(sorted).toHaveLength(3);
      expect(sorted[0].file.path).toBe('A/_meta.md');
      expect(sorted[1].file.path).toBe('A/B/_meta.md');
      expect(sorted[2].file.path).toBe('A/B/C/file.md');
    });

    test('should sort non-meta events by type priority', () => {
      const events: RawEvent[] = [
        { type: 'delete', file: { path: 'file1.md' }, timestamp: 1 },
        { type: 'create', file: { path: 'file2.md' }, timestamp: 2 },
        { type: 'modify', file: { path: 'file3.md' }, timestamp: 3 },
        {
          type: 'rename',
          file: { path: 'file4.md', oldPath: 'file4-old.md' },
          timestamp: 4
        }
      ];

      const sorted = framework.prepareEvents(events, {});

      expect(sorted).toHaveLength(4);
      expect(sorted[0].type).toBe('create');
      expect(sorted[1].type).toBe('modify');
      expect(sorted[2].type).toBe('delete');
      expect(sorted[3].type).toBe('rename');
    });

    test('should convert rename from regular note to meta file to delete+create', () => {
      const events: RawEvent[] = [
        {
          type: 'rename',
          file: {
            path: 'A/B/_meta.md',
            oldPath: 'A/B/note.md'
          },
          timestamp: 1
        }
      ];

      const result = framework.prepareEvents(events, {});

      expect(result).toHaveLength(2);
      expect(result[0].type).toBe('delete');
      expect(result[0].file.path).toBe('A/B/note.md');
      expect(result[1].type).toBe('create');
      expect(result[1].file.path).toBe('A/B/_meta.md');
    });

    test('should convert rename from meta file to regular note to delete+create', () => {
      const events: RawEvent[] = [
        {
          type: 'rename',
          file: {
            path: 'A/B/note.md',
            oldPath: 'A/B/_meta.md'
          },
          timestamp: 1
        }
      ];

      const result = framework.prepareEvents(events, {});

      expect(result).toHaveLength(2);
      expect(result[0].type).toBe('delete');
      expect(result[0].file.path).toBe('A/B/_meta.md');
      expect(result[1].type).toBe('create');
      expect(result[1].file.path).toBe('A/B/note.md');
    });

    test('should not modify rename between two regular notes', () => {
      const events: RawEvent[] = [
        {
          type: 'rename',
          file: {
            path: 'A/B/note2.md',
            oldPath: 'A/B/note1.md'
          },
          timestamp: 1
        }
      ];

      const result = framework.prepareEvents(events, {});

      expect(result).toHaveLength(1);
      expect(result[0].type).toBe('rename');
      expect(result[0].file.path).toBe('A/B/note2.md');
      expect(result[0].file.oldPath).toBe('A/B/note1.md');
    });

    test('should not modify rename between two meta files', () => {
      const events: RawEvent[] = [
        {
          type: 'rename',
          file: {
            path: 'A/B/_meta.md',
            oldPath: 'A/C/_meta.md'
          },
          timestamp: 1
        }
      ];

      const result = framework.prepareEvents(events, {});

      expect(result).toHaveLength(1);
      expect(result[0].type).toBe('rename');
      expect(result[0].file.path).toBe('A/B/_meta.md');
      expect(result[0].file.oldPath).toBe('A/C/_meta.md');
    });

    test('should handle multiple events including meta-to-note renames', () => {
      const events: RawEvent[] = [
        { type: 'create', file: { path: 'A/new-note.md' }, timestamp: 1 },
        {
          type: 'rename',
          file: {
            path: 'B/regular.md',
            oldPath: 'B/_meta.md'
          },
          timestamp: 2
        },
        { type: 'modify', file: { path: 'C/C/_meta.md' }, timestamp: 3 }
      ];

      const result = framework.prepareEvents(events, {});

      expect(result).toHaveLength(4);
      expect(result[0].type).toBe('delete');
      expect(result[0].file.path).toBe('B/_meta.md');
      expect(result[1].type).toBe('modify');
      expect(result[1].file.path).toBe('C/C/_meta.md');
      expect(result[2].type).toBe('create');
      expect(result[2].file.path).toBe('A/new-note.md');
      expect(result[3].type).toBe('create');
      expect(result[3].file.path).toBe('B/regular.md');
    });

    test('should ensure delete happens before create when converting content to meta renames', () => {
      const events: RawEvent[] = [
        {
          type: 'rename',
          file: {
            path: 'A/meta.md',
            oldPath: 'A/_meta.md'
          },
          timestamp: 1
        }
      ];

      const result = framework.prepareEvents(events, {});

      // Verify delete comes before create when processing events
      expect(result).toHaveLength(2);
      expect(result[0].type).toBe('delete');
      expect(result[0].file.path).toBe('A/_meta.md');
      expect(result[1].type).toBe('create');
      expect(result[1].file.path).toBe('A/meta.md');
    });

    test('should ensure delete happens before create when converting content to meta renames (reverse)', () => {
      const events: RawEvent[] = [
        {
          type: 'rename',
          file: {
            path: 'A/_meta.md',
            oldPath: 'A/meta.md'
          },
          timestamp: 1
        }
      ];

      const result = framework.prepareEvents(events, {});

      // Delete always comes before create with our implementation
      expect(result).toHaveLength(2);
      expect(result[0].type).toBe('delete');
      expect(result[0].file.path).toBe('A/meta.md');
      expect(result[1].type).toBe('create');
      expect(result[1].file.path).toBe('A/_meta.md');
    });

    test('should ensure delete happens before create when converting meta to regular note', () => {
      const events: RawEvent[] = [
        {
          type: 'rename',
          file: {
            path: 'A/meta.md',
            oldPath: 'A/_meta.md'
          },
          timestamp: 1
        }
      ];

      const result = framework.prepareEvents(events, {});

      // Verify meta file delete comes first when renaming from meta to regular
      expect(result).toHaveLength(2);
      expect(result[0].type).toBe('delete');
      expect(result[0].file.path).toBe('A/_meta.md');
      expect(result[1].type).toBe('create');
      expect(result[1].file.path).toBe('A/meta.md');
    });

    test('should ensure delete happens before create when converting regular note to meta', () => {
      const events: RawEvent[] = [
        {
          type: 'rename',
          file: {
            path: 'A/_meta.md',
            oldPath: 'A/meta.md'
          },
          timestamp: 1
        }
      ];

      const result = framework.prepareEvents(events, {});

      // Verify regular note delete comes first when renaming to meta
      expect(result).toHaveLength(2);
      expect(result[0].type).toBe('delete');
      expect(result[0].file.path).toBe('A/meta.md');
      expect(result[1].type).toBe('create');
      expect(result[1].file.path).toBe('A/_meta.md');
    });
  });
});
