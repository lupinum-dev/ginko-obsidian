import {
  defaultSettings,
  expectOperationsMatch,
  settingsNumBase2,
  settingsSingleLocale
} from '@fwk-ginko/__tests__/testUtils/operationTestSetup'; // Import necessary items
// src/frameworks/ginko/__tests__/ginkoOperationGenerator.core.test.ts
import { describe, expect, test } from 'vitest';
import { generateOperations } from '../operationGenerator';
import type { Operation } from '../operations';
import type { GinkoSettings, TransformedGinkoEvent } from '../types';
import { toUID } from '../utils/uid';

describe('Operation Generator: Core Note Operations', () => {
  // --- Test Cases Focusing on Core Path/State Logic ---
  const coreTestCases: {
    name: string;
    inputEvent: TransformedGinkoEvent;
    testSettings?: GinkoSettings;
    expectedOperations: Operation[];
  }[] = [
    // Ops: Create note with numberal prefix no image ✅ (Focus: path, state map)
    {
      name: '[Core] Ops: Create note with numberal prefix no image (single locale)',
      testSettings: settingsSingleLocale,
      inputEvent: {
        type: 'create',
        vaultPath: 'A/B/C/1.example__de.md',
        payload: {
          cleanPath: 'A/B/C/001.example__de.md',
          metadata: { title: 'Title' },
          content: `# Example`,
          effectiveMetaSlugs: {
            'A/B': { sourcePath: 'A/B/_meta.md', slug: { default: 'Y' } }
          },
          assetReferences: []
        }
      },
      expectedOperations: [
        {
          type: 'file.write',
          targetPath: 'content/A/Y/C/001.example__de.md', // Path incorporates slug 'Y'
          metadata: { title: 'Title' },
          content: `# Example`
        },
        {
          type: 'state.targetMap.add',
          sourcePath: 'A/B/C/1.example__de.md',
          targetPath: 'content/A/Y/C/001.example__de.md'
        }
      ]
    },
    // Ops: Create note with numberal prefix and locale (num base 2) ✅ (Focus: path, state map)
    {
      name: '[Core] Ops: Create note with numberal prefix and locale (num base 2)',
      testSettings: settingsNumBase2,
      inputEvent: {
        type: 'create',
        vaultPath: 'A/B/C/1.example__de.md',
        payload: {
          cleanPath: 'A/B/C/01.example.md',
          metadata: { title: 'Title' },
          content: `# Example`,
          locale: 'de', // Specific locale
          effectiveMetaSlugs: {
            'A/B': {
              sourcePath: 'A/B/_meta.md',
              slug: { default: 'Y', de: 'Y-DE' }
            }
          }, // Locale specific slug
          assetReferences: []
        }
      },
      expectedOperations: [
        {
          type: 'file.write',
          targetPath: 'content/de/A/Y-DE/C/01.example.md', // Path uses locale and locale-slug
          metadata: { title: 'Title' },
          content: `# Example`
        },
        {
          type: 'state.targetMap.add',
          sourcePath: 'A/B/C/1.example__de.md',
          targetPath: 'content/de/A/Y-DE/C/01.example.md'
        }
      ]
    },
    // Ops: Modify note without asset changes (Focus: file.write only)
    {
      name: '[Core] Ops: Modify note without asset changes',
      inputEvent: {
        type: 'modify',
        vaultPath: 'A/B/C/example.md',
        payload: {
          metadata: { title: 'Updated Title' },
          cleanPath: 'A/B/C/example.md',
          content: `# Updated Example`,
          locale: 'en',
          assetReferences: [], // No assets involved
          effectiveMetaSlugs: {
            'A/B': { sourcePath: 'A/B/_meta.md', slug: { default: 'Y' } }
          }
        }
      },
      expectedOperations: [
        {
          type: 'file.write',
          targetPath: 'content/en/A/Y/C/example.md', // Uses slug 'Y'
          metadata: { title: 'Updated Title' },
          content: `# Updated Example`
        }
        // NO state.targetMap update needed for modify
      ]
    },
    // Ops: Delete note without asset changes (Focus: file.delete, state.targetMap.delete)
    {
      name: '[Core] Ops: Delete note without asset changes',
      inputEvent: {
        type: 'delete',
        vaultPath: 'A/B/C/example.md',
        payload: {
          targetPathToDelete: 'content/en/A/B/C/example.md', // Path provided by transformer
          locale: 'en',
          assetReferences: [] // No assets involved
        }
      },
      expectedOperations: [
        { type: 'file.delete', targetPath: 'content/en/A/B/C/example.md' },
        { type: 'state.targetMap.delete', sourcePath: 'A/B/C/example.md' }
      ]
    },
    // Ops: Rename note without asset changes (Focus: file.rename, state.targetMap.*)
    {
      name: '[Core] Ops: Rename note without asset changes',
      inputEvent: {
        type: 'rename',
        vaultPath: 'A/B/C/new-name.md',
        oldVaultPath: 'A/B/C/old-name.md',
        payload: {
          metadata: { title: 'Renamed Example' },
          cleanPath: 'A/B/C/new-name.md',
          content: `# Example`,
          locale: 'en',
          oldTargetPath: 'content/en/A/Y/C/old-name.md', // Provided by transformer, including slug
          effectiveMetaSlugs: {
            'A/B': { sourcePath: 'A/B/_meta.md', slug: { default: 'Y' } }
          }, // Same slug applies
          assetReferences: []
        }
      },
      expectedOperations: [
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/A/Y/C/old-name.md',
          newTargetPath: 'content/en/A/Y/C/new-name.md' // Path includes slug 'Y'
        },
        { type: 'state.targetMap.delete', sourcePath: 'A/B/C/old-name.md' },
        {
          type: 'state.targetMap.add',
          sourcePath: 'A/B/C/new-name.md',
          targetPath: 'content/en/A/Y/C/new-name.md'
        }
      ]
    },
    // Ops: Create note with _meta file influence ✅ (Focus: target path generation)
    {
      name: '[Core] Ops: Create note with meta influence',
      inputEvent: {
        type: 'create',
        vaultPath: 'A/B/meta-influence.md',
        payload: {
          metadata: {},
          cleanPath: 'A/B/meta-influence.md',
          content: '# Meta Test',
          locale: 'en',
          effectiveMetaSlugs: {
            'A/B': {
              sourcePath: 'A/B/_meta.md',
              slug: { default: 'Y', en: 'Y-EN' }
            }
          }, // en specific slug
          assetReferences: []
        }
      },
      expectedOperations: [
        {
          type: 'file.write',
          targetPath: 'content/en/A/Y-EN/meta-influence.md', // Uses en slug Y-EN
          metadata: {},
          content: '# Meta Test'
        },
        {
          type: 'state.targetMap.add',
          sourcePath: 'A/B/meta-influence.md',
          targetPath: 'content/en/A/Y-EN/meta-influence.md'
        }
      ]
    },
    // Ops: Create note with _meta file influence (single-locale) ✅ (Focus: target path generation)
    {
      name: '[Core] Ops: Create note with meta influence (single-locale)',
      testSettings: settingsSingleLocale,
      inputEvent: {
        type: 'create',
        vaultPath: 'A/B/meta-influence.md',
        payload: {
          cleanPath: 'A/B/meta-influence.md',
          metadata: {},
          content: '# Meta Test',
          effectiveMetaSlugs: {
            'A/B': { sourcePath: 'A/B/_meta.md', slug: { default: 'X' } }
          },
          assetReferences: []
        }
      },
      expectedOperations: [
        {
          type: 'file.write',
          targetPath: 'content/A/X/meta-influence.md', // Uses default slug X
          metadata: {},
          content: '# Meta Test'
        },
        {
          type: 'state.targetMap.add',
          sourcePath: 'A/B/meta-influence.md',
          targetPath: 'content/A/X/meta-influence.md'
        }
      ]
    },
    // Ops: Create note with multiple meta influences (single-locale) ✅ (Focus: target path generation)
    {
      name: '[Core] Ops: Create note with multiple meta influences (single-locale)',
      testSettings: settingsSingleLocale,
      inputEvent: {
        type: 'create',
        vaultPath: 'A/B/C/D/meta-influence.md',
        payload: {
          cleanPath: 'A/B/C/D/meta-influence.md',
          metadata: {},
          content: '# Meta Test',
          effectiveMetaSlugs: {
            'A/B': { sourcePath: 'A/B/_meta.md', slug: { default: 'X' } },
            'A/B/C/D': {
              sourcePath: 'A/B/C/D/_meta.md',
              slug: { default: 'Z' }
            }
          },
          assetReferences: []
        }
      },
      expectedOperations: [
        {
          type: 'file.write',
          targetPath: 'content/A/X/C/Z/meta-influence.md', // Uses slugs X and Z
          metadata: {},
          content: '# Meta Test'
        },
        {
          type: 'state.targetMap.add',
          sourcePath: 'A/B/C/D/meta-influence.md',
          targetPath: 'content/A/X/C/Z/meta-influence.md'
        }
      ]
    },
    // Ops: Create note with multiple meta influences (multi-locale) ✅ (Focus: target path generation)
    {
      name: '[Core] Ops: Create note with multiple meta influences (multi-locale)',
      inputEvent: {
        type: 'create',
        vaultPath: 'A/B/C/D/meta-influence.md',
        payload: {
          cleanPath: 'A/B/C/D/meta-influence.md',
          metadata: {},
          content: '# Meta Test',
          locale: 'en',
          effectiveMetaSlugs: {
            'A/B': {
              sourcePath: 'A/B/_meta.md',
              slug: { default: 'X', en: 'X-EN' }
            }, // en slug for B
            'A/B/C/D': {
              sourcePath: 'A/B/C/D/_meta.md',
              slug: { default: 'Z', de: 'Z-DE' }
            } // default slug for D (no en)
          },
          assetReferences: []
        }
      },
      expectedOperations: [
        {
          type: 'file.write',
          targetPath: 'content/en/A/X-EN/C/Z/meta-influence.md', // Uses X-EN and Z
          metadata: {},
          content: '# Meta Test'
        },
        {
          type: 'state.targetMap.add',
          sourcePath: 'A/B/C/D/meta-influence.md',
          targetPath: 'content/en/A/X-EN/C/Z/meta-influence.md'
        }
      ]
    },
    // Ops: Create note with specific locale ✅ (Focus: target path generation)
    {
      name: '[Core] Ops: Create note with specific locale',
      inputEvent: {
        type: 'create',
        vaultPath: 'A/B/C/example__de.md',
        payload: {
          metadata: { title: 'German Example' },
          cleanPath: 'A/B/C/example.md',
          content: '# German Example',
          locale: 'de',
          effectiveMetaSlugs: {
            'A/B': {
              sourcePath: 'A/B/_meta.md',
              slug: { default: 'Y', de: 'Y-DE' }
            }
          }, // de slug
          assetReferences: []
        }
      },
      expectedOperations: [
        {
          type: 'file.write',
          targetPath: 'content/de/A/Y-DE/C/example.md', // Uses de and Y-DE
          metadata: { title: 'German Example' },
          content: '# German Example'
        },
        {
          type: 'state.targetMap.add',
          sourcePath: 'A/B/C/example__de.md',
          targetPath: 'content/de/A/Y-DE/C/example.md'
        }
      ]
    },
    // Ops: Create note in root directory ✅ (Focus: target path generation)
    {
      name: '[Core] Ops: Create note in root directory (single locale)',
      testSettings: settingsSingleLocale,
      inputEvent: {
        type: 'create',
        vaultPath: 'root-note.md',
        payload: {
          cleanPath: 'root-note.md',
          metadata: { title: 'Root Note' },
          content: `# In the Root`,
          effectiveMetaSlugs: {},
          assetReferences: []
        }
      },
      expectedOperations: [
        {
          type: 'file.write',
          targetPath: 'content/root-note.md', // Root path
          metadata: { title: 'Root Note' },
          content: `# In the Root`
        },
        {
          type: 'state.targetMap.add',
          sourcePath: 'root-note.md',
          targetPath: 'content/root-note.md'
        }
      ]
    },
    // Ops: Create note with unsupported locale suffix ✅ (Focus: target path generation - fallback)
    {
      name: '[Core] Ops: Create note with unsupported locale suffix',
      inputEvent: {
        type: 'create',
        vaultPath: 'A/B/unsupported__fr.md',
        payload: {
          cleanPath: 'A/B/unsupported.md', // Transformer removed unsupported suffix
          metadata: {},
          content: '# French Content?',
          locale: 'en', // Falls back to default locale 'en'
          effectiveMetaSlugs: {},
          assetReferences: []
        }
      },
      expectedOperations: [
        {
          type: 'file.write',
          targetPath: 'content/en/A/B/unsupported.md', // Uses default locale 'en'
          metadata: {},
          content: '# French Content?'
        },
        {
          type: 'state.targetMap.add',
          sourcePath: 'A/B/unsupported__fr.md', // Original source path
          targetPath: 'content/en/A/B/unsupported.md'
        }
      ]
    },
    // Ops: Rename note into a folder with existing meta ✅ (Focus: new target path generation)
    {
      name: '[Core] Ops: Rename note into folder with meta',
      inputEvent: {
        type: 'rename',
        vaultPath: 'new-place/moved-note.md',
        oldVaultPath: 'old-place/move-me.md',
        payload: {
          cleanPath: 'new-place/moved-note.md',
          metadata: {},
          content: '# Moved Content',
          locale: 'en',
          oldTargetPath: 'content/en/old-place/move-me.md', // Old path without slug
          effectiveMetaSlugs: {
            'new-place': {
              sourcePath: 'new-place/_meta.md',
              slug: { default: 'X', en: 'X-EN' }
            }
          }, // Slug for NEW parent
          assetReferences: []
        }
      },
      expectedOperations: [
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/old-place/move-me.md',
          newTargetPath: 'content/en/X-EN/moved-note.md' // New path uses slug X-EN
        },
        { type: 'state.targetMap.delete', sourcePath: 'old-place/move-me.md' },
        {
          type: 'state.targetMap.add',
          sourcePath: 'new-place/moved-note.md',
          targetPath: 'content/en/X-EN/moved-note.md'
        }
      ]
    },
    // Ops: Create note with only frontmatter ✅ (Focus: correct file.write structure)
    {
      name: '[Core] Ops: Create note with only frontmatter (single locale)',
      testSettings: settingsSingleLocale,
      inputEvent: {
        type: 'create',
        vaultPath: 'A/only-fm.md',
        payload: {
          cleanPath: 'A/only-fm.md',
          metadata: { title: 'Only Frontmatter', value: 123 },
          content: '', // Empty content
          effectiveMetaSlugs: {},
          assetReferences: []
        }
      },
      expectedOperations: [
        {
          type: 'file.write',
          targetPath: 'content/A/only-fm.md',
          metadata: { title: 'Only Frontmatter', value: 123 },
          content: ''
        },
        {
          type: 'state.targetMap.add',
          sourcePath: 'A/only-fm.md',
          targetPath: 'content/A/only-fm.md'
        }
      ]
    },
    // Ops: Rename from locale file to default file (should clean up old locale files) ✅ (Focus: rename path logic)
    {
      name: '[Core] Ops: Rename from locale file to default file',
      inputEvent: {
        type: 'rename',
        vaultPath: 'A/notex.md', // New path is default locale
        oldVaultPath: 'A/notex__de.md', // Old path was German
        payload: {
          cleanPath: 'A/notex.md',
          metadata: { title: 'Title' },
          content: `# Example content`,
          locale: 'en', // New locale is 'en'
          oldTargetPath: 'content/de/A/notex.md', // Old target path was under 'de'
          assetReferences: [],
          effectiveMetaSlugs: {}
        }
      },
      expectedOperations: [
        // Rename operation from old DE path to new EN path
        {
          type: 'file.rename',
          oldTargetPath: 'content/de/A/notex.md',
          newTargetPath: 'content/en/A/notex.md' // Target path now under 'en'
        },
        // Delete old mapping
        {
          type: 'state.targetMap.delete',
          sourcePath: 'A/notex__de.md'
        },
        // Add new mapping
        {
          type: 'state.targetMap.add',
          sourcePath: 'A/notex.md',
          targetPath: 'content/en/A/notex.md'
        }
      ]
    }
  ];

  // --- Test Runner ---
  coreTestCases.forEach((tc) => {
    test(tc.name, () => {
      const currentSettings = tc.testSettings ?? defaultSettings;
      const result = generateOperations(tc.inputEvent, currentSettings);

      if (result.isErr()) {
        expect.fail(
          `generateOperations failed for [${tc.name}]: ${JSON.stringify(result.error)}`
        );
      }
      expectOperationsMatch(result.value, tc.expectedOperations);
    });
  });
});
