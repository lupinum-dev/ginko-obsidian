// src/frameworks/ginko/logic/__tests__/ginkoOperationGenerator.published.test.ts

import { describe, expect, test } from 'vitest';
import { generateOperations } from '../operationGenerator';
import { FileWriteOperation, type Operation } from '../operations';
import type { GinkoSettings, TransformedGinkoEvent } from '../types';

describe('Operation Generator: Published Files Filter', () => {
  // Base settings with onlyPublishedFiles enabled (default)
  const baseSettings: GinkoSettings = {
    targetRootPath: 'root',
    ginkoContentPath: 'content',
    ginkoPublicPath: 'public/',
    ginkoAssetsPath: '_assets/',
    numberalPrefixBase: 3,
    onlyPublishedFiles: true, // Feature enabled
    i18n: {
      multipleLocales: false,
      defaultLocale: 'en',
      locales: ['en']
    }
  };

  const settingsDisabled: GinkoSettings = {
    ...baseSettings,
    onlyPublishedFiles: false // Feature disabled
  };

  test('should create file when published: true', () => {
    const event: TransformedGinkoEvent = {
      type: 'create',
      vaultPath: 'test-note.md',
      payload: {
        cleanPath: 'test-note.md',
        metadata: { 
          title: 'Test Note',
          published: true // Published file
        },
        content: 'Test content',
        assetReferences: []
      }
    };

    const result = generateOperations(event, baseSettings);
    expect(result.isOk()).toBe(true);
    
    const operations = result._unsafeUnwrap();
    expect(operations.length).toBeGreaterThan(0);
    
    // Should contain a file.write operation
    const writeOp = operations.find(op => op.type === 'file.write') as FileWriteOperation;
    expect(writeOp).toBeDefined();
    expect(writeOp.targetPath).toBe('content/test-note.md');
    expect(writeOp.metadata.published).toBe(true);
  });

  test('should skip file when published: false', () => {
    const event: TransformedGinkoEvent = {
      type: 'create',
      vaultPath: 'draft-note.md',
      payload: {
        cleanPath: 'draft-note.md',
        metadata: { 
          title: 'Draft Note',
          published: false // Unpublished file
        },
        content: 'Draft content',
        assetReferences: []
      }
    };

    const result = generateOperations(event, baseSettings);
    expect(result.isOk()).toBe(true);
    
    const operations = result._unsafeUnwrap();
    expect(operations.length).toBe(0); // Should be empty
  });

  test('should skip file when published field is missing', () => {
    const event: TransformedGinkoEvent = {
      type: 'create',
      vaultPath: 'no-published-field.md',
      payload: {
        cleanPath: 'no-published-field.md',
        metadata: { 
          title: 'No Published Field'
          // No published field
        },
        content: 'Content without published field',
        assetReferences: []
      }
    };

    const result = generateOperations(event, baseSettings);
    expect(result.isOk()).toBe(true);
    
    const operations = result._unsafeUnwrap();
    expect(operations.length).toBe(0); // Should be empty
  });

  test('should process all files when onlyPublishedFiles is disabled', () => {
    const event: TransformedGinkoEvent = {
      type: 'create',
      vaultPath: 'unpublished-but-processed.md',
      payload: {
        cleanPath: 'unpublished-but-processed.md',
        metadata: { 
          title: 'Unpublished But Processed',
          published: false // Would normally be skipped
        },
        content: 'Content that should be processed',
        assetReferences: []
      }
    };

    const result = generateOperations(event, settingsDisabled);
    expect(result.isOk()).toBe(true);
    
    const operations = result._unsafeUnwrap();
    expect(operations.length).toBeGreaterThan(0); // Should process the file
    
    // Should contain a file.write operation
    const writeOp = operations.find(op => op.type === 'file.write') as FileWriteOperation;
    expect(writeOp).toBeDefined();
    expect(writeOp.metadata.published).toBe(false);
  });

  test('should handle modify event with published: true', () => {
    const event: TransformedGinkoEvent = {
      type: 'modify',
      vaultPath: 'modified-note.md',
      payload: {
        cleanPath: 'modified-note.md',
        metadata: { 
          title: 'Modified Note',
          published: true
        },
        content: 'Modified content',
        assetReferences: []
      }
    };

    const result = generateOperations(event, baseSettings);
    expect(result.isOk()).toBe(true);
    
    const operations = result._unsafeUnwrap();
    expect(operations.length).toBeGreaterThan(0);
    
    // Should contain a file.write operation
    const writeOp = operations.find(op => op.type === 'file.write') as FileWriteOperation;
    expect(writeOp).toBeDefined();
  });

  test('should skip modify event with published: false', () => {
    const event: TransformedGinkoEvent = {
      type: 'modify',
      vaultPath: 'unpublished-modified.md',
      payload: {
        cleanPath: 'unpublished-modified.md',
        metadata: { 
          title: 'Unpublished Modified',
          published: false
        },
        content: 'Modified but unpublished content',
        assetReferences: []
      }
    };

    const result = generateOperations(event, baseSettings);
    expect(result.isOk()).toBe(true);
    
    const operations = result._unsafeUnwrap();
    expect(operations.length).toBe(0); // Should be empty
  });

  test('should handle rename event with published: true', () => {
    const event: TransformedGinkoEvent = {
      type: 'rename',
      vaultPath: 'renamed-note.md',
      oldVaultPath: 'old-note.md',
      payload: {
        cleanPath: 'renamed-note.md',
        metadata: { 
          title: 'Renamed Note',
          published: true
        },
        content: 'Renamed content',
        assetReferences: [],
        oldTargetPath: 'content/old-note.md'
      }
    };

    const result = generateOperations(event, baseSettings);
    expect(result.isOk()).toBe(true);
    
    const operations = result._unsafeUnwrap();
    expect(operations.length).toBeGreaterThan(0);
    
    // Should contain file operations
    const hasFileOp = operations.some(op => 
      op.type === 'file.rename' || op.type === 'file.write'
    );
    expect(hasFileOp).toBe(true);
  });

  test('should skip rename event with published: false', () => {
    const event: TransformedGinkoEvent = {
      type: 'rename',
      vaultPath: 'unpublished-renamed.md',
      oldVaultPath: 'unpublished-old.md',
      payload: {
        cleanPath: 'unpublished-renamed.md',
        metadata: { 
          title: 'Unpublished Renamed',
          published: false
        },
        content: 'Unpublished renamed content',
        assetReferences: [],
        oldTargetPath: 'content/unpublished-old.md'
      }
    };

    const result = generateOperations(event, baseSettings);
    expect(result.isOk()).toBe(true);
    
    const operations = result._unsafeUnwrap();
    expect(operations.length).toBe(0); // Should be empty
  });

  test('should handle delete event normally (published check not applicable)', () => {
    const event: TransformedGinkoEvent = {
      type: 'delete',
      vaultPath: 'deleted-note.md',
      payload: {
        targetPathToDelete: 'content/deleted-note.md',
        assetReferences: []
      }
    };

    // Delete should work regardless of published status
    const result = generateOperations(event, baseSettings);
    expect(result.isOk()).toBe(true);
    
    const operations = result._unsafeUnwrap();
    expect(operations.length).toBeGreaterThan(0);
    
    // Should contain delete operations
    const deleteOp = operations.find(op => op.type === 'file.delete');
    expect(deleteOp).toBeDefined();
  });

  test('should process meta files normally (published check not applicable)', () => {
    const event: TransformedGinkoEvent = {
      type: 'create',
      vaultPath: 'folder/_meta.md',
      payload: {
        type: 'meta',
        newMetaInfo: {
          slug: { default: 'test-folder' },
          properties: {}
        }
      }
    };

    // Meta files should work regardless of onlyPublishedFiles setting
    const result = generateOperations(event, baseSettings);
    expect(result.isOk()).toBe(true);
    
    const operations = result._unsafeUnwrap();
    // Meta operations would be generated (implementation depends on meta logic)
    expect(Array.isArray(operations)).toBe(true);
  });
});