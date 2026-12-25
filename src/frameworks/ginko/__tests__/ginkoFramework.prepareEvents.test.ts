import { describe, expect, test, vi } from 'vitest';
import type { Logger } from '../../../core/logger';
import type { RawEvent } from '../../../core/types';
import { GinkoFramework } from '../index';
import type { GinkoSettings } from '../types';

// Mock Logger
const mockLogger = {
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  debug: vi.fn()
} as unknown as Logger;

// Default Settings
const defaultSettings: GinkoSettings = {
  targetRootPath: '/target', // Example path
  ginkoContentPath: 'content',
  ginkoPublicPath: 'public/',
  ginkoAssetsPath: '_assets/',
  numberalPrefixBase: 3,
  colocationFolderIds: true,
  ignoredFolders: ['_work', '_drafts', '_temp'],
  i18n: {
    multipleLocales: true,
    defaultLocale: 'en',
    locales: ['en', 'de']
  }
};

// Helper to create a GinkoFramework instance
const createFramework = (settingsOverrides?: Partial<GinkoSettings>) => {
  const settings = { ...defaultSettings, ...settingsOverrides };
  // Mock vault is not directly used by prepareEvents, pass null or simple mock
  return new GinkoFramework(settings, null, mockLogger);
};

// Helper to create a RawEvent
const createRawEvent = (
  type: RawEvent['type'],
  path: string,
  oldPath?: string,
  timestamp: number = Date.now()
): RawEvent => ({
  type,
  file: { path, oldPath },
  timestamp
});

describe('GinkoFramework: prepareEvents', () => {
  test('should filter non-markdown files', () => {
    const framework = createFramework();
    const batch: RawEvent[] = [
      createRawEvent('create', 'notes/note1.md'),
      createRawEvent('modify', 'images/pic.png'),
      createRawEvent('delete', 'notes/note2.md'),
      createRawEvent('rename', 'config.json', 'old_config.json')
    ];
    const expected: RawEvent[] = [batch[0], batch[2]];
    const result = framework.prepareEvents(batch, {}); // Pass empty state
    expect(result).toEqual(expected);
  });

  test('should filter files in ignored folders', () => {
    const framework = createFramework();
    const batch: RawEvent[] = [
      createRawEvent('create', 'notes/note1.md'),
      createRawEvent('modify', '_drafts/draft1.md'),
      createRawEvent('delete', 'notes/_temp/temp_note.md'),
      createRawEvent('rename', '_work/project/plan.md', 'old_plan.md'),
      createRawEvent('create', 'src/_work/code.md') // Test nested ignored
    ];
    const expected: RawEvent[] = [batch[0]];
    const result = framework.prepareEvents(batch, {});
    expect(result).toEqual(expected);
  });

  test('should deduplicate events, keeping the latest', () => {
    const framework = createFramework();
    const now = Date.now();
    const batch: RawEvent[] = [
      createRawEvent('modify', 'notes/note1.md', undefined, now - 200),
      createRawEvent('create', 'notes/note2.md', undefined, now - 150),
      createRawEvent('modify', 'notes/note1.md', undefined, now - 100), // Newer modify
      createRawEvent('delete', 'notes/note3.md', undefined, now - 50),
      createRawEvent('modify', 'notes/note1.md', undefined, now - 120) // Older modify (should be ignored)
    ];
    const expected: RawEvent[] = [
      batch[2], // Latest modify for note1
      batch[1],
      batch[3]
    ].sort((a, b) => a.timestamp - b.timestamp); // Expected order is based on final sort, not just dedupe

    const result = framework.prepareEvents(batch, {});
    // We need to sort the result as well, as prepareEvents sorts internally
    const sortedResult = [...result].sort((a, b) => a.timestamp - b.timestamp);
    expect(sortedResult).toEqual(expected);
  });

  test('should sort events correctly (meta first, then by type)', () => {
    const framework = createFramework();
    const batch: RawEvent[] = [
      createRawEvent('modify', 'notes/content.md'),
      createRawEvent('create', 'notes/_meta.md'),
      createRawEvent('delete', 'notes/old_content.md'),
      createRawEvent('rename', 'notes/new_name.md', 'notes/old_name.md'),
      createRawEvent('modify', 'notes/subfolder/_meta.md'), // Deeper meta
      createRawEvent('create', 'notes/another.md')
    ];

    // Expected order: Meta shallow->deep, then Content by type prio (create, modify, delete, rename)
    const expectedPathsInOrder = [
      'notes/_meta.md', // Meta create (shallow)
      'notes/subfolder/_meta.md', // Meta modify (deep)
      'notes/another.md', // Content create
      'notes/content.md', // Content modify
      'notes/old_content.md', // Content delete
      'notes/new_name.md' // Content rename
    ];

    const result = framework.prepareEvents(batch, {});
    const resultPaths = result.map((e) => e.file.path);
    expect(resultPaths).toEqual(expectedPathsInOrder);
  });

  //  TODO: CURRENTLY FAILING? --- Folder Rename Specific Test ---
  // test('should filter subsequent file/folder events when a folder rename event is present', () => {
  //   const framework = createFramework();
  //   const oldFolder = 'journal/daily';
  //   const newFolder = 'journal/archive/daily';
  //   const oldSubFolder = `${oldFolder}/attachments`;
  //   const newSubFolder = `${newFolder}/attachments`;

  //   const batch: RawEvent[] = [
  //     // The main folder rename event (dispatched by the plugin listener)
  //     {
  //       type: 'framework-internal-folder-rename' as any, // Use type assertion for test
  //       file: { path: newFolder, oldPath: oldFolder },
  //       timestamp: Date.now() - 100
  //     },
  //     // Individual file/folder events Obsidian might also fire
  //     createRawEvent('rename', `${newFolder}/2024-01-15.md`, `${oldFolder}/2024-01-15.md`, Date.now() - 90), // File rename within
  //     createRawEvent('rename', `${newFolder}/2024-01-16__de.md`, `${oldFolder}/2024-01-16__de.md`, Date.now() - 80), // File rename within
  //     createRawEvent('rename', newSubFolder, oldSubFolder, Date.now() - 75), // Subfolder rename
  //     createRawEvent('rename', `${newSubFolder}/image.png`, `${oldSubFolder}/image.png`, Date.now() - 70), // Asset rename within
  //     createRawEvent('modify', `${newFolder}/2024-01-15.md`, undefined, Date.now() - 60), // Modify within new folder
  //     createRawEvent('delete', `${oldFolder}/temp.md`, undefined, Date.now() - 55), // Delete within old folder (should be filtered)
  //     // An unrelated event that should be kept
  //     createRawEvent('create', 'notes/unrelated.md', undefined, Date.now() - 50)
  //   ];

  //   // Expected output: Only the folder rename event and the unrelated event
  //   const expected: RawEvent[] = [
  //     batch[0], // The framework-internal-folder-rename event
  //     batch[6]  // The unrelated event
  //   ];

  //   const result = framework.prepareEvents(batch, {});

  //   // Check length first
  //   expect(result.length).toBe(expected.length);

  //   // Check that the result contains the expected events based on key properties
  //   // Using expect.objectContaining to avoid strict equality checks on timestamps/references
  //   expect(result).toEqual(expect.arrayContaining([
  //     expect.objectContaining({ type: expected[0].type, file: expected[0].file }),
  //     expect.objectContaining({ type: expected[1].type, file: expected[1].file })
  //   ]));
  // });

  // --- Meta File Rename Conversion Tests ---
  test('should convert rename FROM _meta.md to delete + create', () => {
    const framework = createFramework();
    const batch: RawEvent[] = [
      createRawEvent('rename', 'notes/config.md', 'notes/_meta.md')
    ];
    const result = framework.prepareEvents(batch, {});

    expect(result.length).toBe(2);
    expect(result).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'delete',
          file: { path: 'notes/_meta.md' }
        }),
        expect.objectContaining({
          type: 'create',
          file: { path: 'notes/config.md' }
        })
      ])
    );
    // Check timestamps are preserved (or close)
    expect(result[0].timestamp).toBeCloseTo(batch[0].timestamp);
    expect(result[1].timestamp).toBeCloseTo(batch[0].timestamp);
  });

  test('should convert rename TO _meta.md to delete + create', () => {
    const framework = createFramework();
    const batch: RawEvent[] = [
      createRawEvent('rename', 'notes/_meta.md', 'notes/config.md')
    ];
    const result = framework.prepareEvents(batch, {});

    expect(result.length).toBe(2);
    expect(result).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'delete',
          file: { path: 'notes/config.md' }
        }),
        expect.objectContaining({
          type: 'create',
          file: { path: 'notes/_meta.md' }
        })
      ])
    );
    expect(result[0].timestamp).toBeCloseTo(batch[0].timestamp);
    expect(result[1].timestamp).toBeCloseTo(batch[0].timestamp);
  });

  test('should NOT convert rename between two _meta.md files', () => {
    const framework = createFramework();
    const batch: RawEvent[] = [
      createRawEvent('rename', 'notes/sub/_meta.md', 'notes/_meta.md')
    ];
    const result = framework.prepareEvents(batch, {});

    expect(result.length).toBe(1);
    expect(result[0]).toEqual(batch[0]); // Should remain a single rename event
  });
});
