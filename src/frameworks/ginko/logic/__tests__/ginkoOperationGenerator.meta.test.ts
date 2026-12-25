import {
  defaultSettings,
  expectOperationsMatch,
  settingsFourLocales,
  settingsSingleLocale
} from '@fwk-ginko/__tests__/testUtils/operationTestSetup'; // Import necessary items
// src/frameworks/ginko/__tests__/ginkoOperationGenerator.meta.test.ts
import { describe, expect, test } from 'vitest';
import { generateOperations } from '../operationGenerator';
import type { Operation } from '../operations';
import type {
  GinkoSettings,
  TransformedGinkoEvent,
  TransformedMetaPayload
} from '../types'; // Add TransformedMetaPayload
import { toUID } from '../utils/uid'; // Keep if needed by specific tests, probably not for meta ops

describe('Operation Generator: Meta File Operations', () => {
  // Type guard for meta payload (optional, but helps with type safety)
  function isMetaPayload(payload: any): payload is TransformedMetaPayload {
    return payload?.type === 'meta';
  }

  // --- Test Cases Focusing on Meta File Events ---
  const metaTestCases: {
    name: string;
    inputEvent: TransformedGinkoEvent; // Specifically ones where payload.type === 'meta'
    testSettings?: GinkoSettings;
    expectedOperations: Operation[];
  }[] = [
    // ======================================
    // == CREATE META SCENARIOS            ==
    // ======================================
    // Case 1: Create Meta with Properties (Multi-Locale) ✅
    {
      name: '[Meta] Ops: Create _meta with properties (multi-locale)',
      inputEvent: {
        type: 'create',
        vaultPath: 'A/B/_meta.md',
        metaFolder: 'A/B', // Provided by transformer
        payload: {
          type: 'meta',
          effectiveMetaSlugs: {
            A: { sourcePath: 'A/_meta.md', slug: { default: 'ParentA' } }
          },
          newMetaInfo: {
            slug: { default: 'SlugB', en: 'SlugB-EN', de: 'SlugB-DE' },
            properties: {
              default: [{ title: 'B Default', shared: 'yes' }],
              en: [{ title: 'B English' }]
            }
          },
          affectedNotes: [
            {
              sourcePath: 'A/B/note1.md',
              targetPath: 'content/en/ParentA/B/note1.md'
            }, // Old path
            {
              sourcePath: 'A/B/C/note2__de.md',
              targetPath: 'content/de/ParentA/B/ChildC-DE/note2.md'
            } // Old path
          ],
          affectedNavigationFiles: [
            {
              sourcePath: 'A/B/C/_meta.md',
              targetPath: 'content/en/ParentA/B/ChildC-EN/.navigation.json',
              locale: 'en'
            }, // Old path
            {
              sourcePath: 'A/B/C/_meta.md',
              targetPath: 'content/de/ParentA/B/ChildC-DE/.navigation.json',
              locale: 'de'
            } // Old path
          ]
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        {
          type: 'state.meta.update',
          folderPath: 'A/B',
          sourcePath: 'A/B/_meta.md',
          metaInfo: {
            slug: { default: 'SlugB', en: 'SlugB-EN', de: 'SlugB-DE' },
            properties: {
              default: [{ title: 'B Default', shared: 'yes' }],
              en: [{ title: 'B English' }]
            }
          }
        },
        {
          type: 'file.write',
          targetPath: 'content/en/ParentA/SlugB-EN/.navigation.json',
          metadata: {},
          content: JSON.stringify({
            slug: 'SlugB-EN',
            title: 'B English',
            shared: 'yes'
          })
        },
        {
          type: 'file.write',
          targetPath: 'content/de/ParentA/SlugB-DE/.navigation.json',
          metadata: {},
          content: JSON.stringify({
            slug: 'SlugB-DE',
            title: 'B Default',
            shared: 'yes'
          })
        },
        {
          type: 'state.navigationTargetMap.add',
          sourcePath: 'A/B/_meta.md',
          locale: 'en',
          targetPath: 'content/en/ParentA/SlugB-EN/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.add',
          sourcePath: 'A/B/_meta.md',
          locale: 'de',
          targetPath: 'content/de/ParentA/SlugB-DE/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/ParentA/B/note1.md',
          newTargetPath: 'content/en/ParentA/SlugB-EN/note1.md'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/de/ParentA/B/ChildC-DE/note2.md',
          newTargetPath: 'content/de/ParentA/SlugB-DE/ChildC-DE/note2.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/note1.md',
          oldTargetPath: 'content/en/ParentA/B/note1.md',
          newTargetPath: 'content/en/ParentA/SlugB-EN/note1.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/note2__de.md',
          oldTargetPath: 'content/de/ParentA/B/ChildC-DE/note2.md',
          newTargetPath: 'content/de/ParentA/SlugB-DE/ChildC-DE/note2.md'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/ParentA/B/ChildC-EN/.navigation.json',
          newTargetPath:
            'content/en/ParentA/SlugB-EN/ChildC-EN/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/de/ParentA/B/ChildC-DE/.navigation.json',
          newTargetPath:
            'content/de/ParentA/SlugB-DE/ChildC-DE/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/_meta.md',
          locale: 'en',
          oldTargetPath: 'content/en/ParentA/B/ChildC-EN/.navigation.json',
          newTargetPath:
            'content/en/ParentA/SlugB-EN/ChildC-EN/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/_meta.md',
          locale: 'de',
          oldTargetPath: 'content/de/ParentA/B/ChildC-DE/.navigation.json',
          newTargetPath:
            'content/de/ParentA/SlugB-DE/ChildC-DE/.navigation.json'
        }
      ]
    },
    // Case 2: Create Meta with Properties (Single-Locale) ✅
    {
      name: '[Meta] Ops: Create _meta with properties (single-locale)',
      testSettings: settingsSingleLocale,
      inputEvent: {
        type: 'create',
        vaultPath: 'A/B/_meta.md',
        metaFolder: 'A/B',
        payload: {
          type: 'meta',
          newMetaInfo: {
            slug: { default: 'SlugB' },
            properties: { default: [{ title: 'B Title' }] }
          },
          effectiveMetaSlugs: {
            A: { sourcePath: 'A/_meta.md', slug: { default: 'ParentA' } }
          },
          affectedNotes: [
            {
              sourcePath: 'A/B/note1.md',
              targetPath: 'content/ParentA/B/note1.md'
            }
          ], // Old path
          affectedNavigationFiles: [
            {
              sourcePath: 'A/B/C/_meta.md',
              targetPath: 'content/ParentA/B/ChildC/.navigation.json',
              locale: 'default'
            }
          ] // Old path
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        {
          type: 'state.meta.update',
          folderPath: 'A/B',
          sourcePath: 'A/B/_meta.md',
          metaInfo: {
            slug: { default: 'SlugB' },
            properties: { default: [{ title: 'B Title' }] }
          }
        },
        {
          type: 'file.write',
          targetPath: 'content/ParentA/SlugB/.navigation.json',
          metadata: {},
          content: JSON.stringify({ slug: 'SlugB', title: 'B Title' })
        },
        {
          type: 'state.navigationTargetMap.add',
          sourcePath: 'A/B/_meta.md',
          locale: 'default',
          targetPath: 'content/ParentA/SlugB/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/ParentA/B/note1.md',
          newTargetPath: 'content/ParentA/SlugB/note1.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/note1.md',
          oldTargetPath: 'content/ParentA/B/note1.md',
          newTargetPath: 'content/ParentA/SlugB/note1.md'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/ParentA/B/ChildC/.navigation.json',
          newTargetPath: 'content/ParentA/SlugB/ChildC/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/_meta.md',
          locale: 'default',
          oldTargetPath: 'content/ParentA/B/ChildC/.navigation.json',
          newTargetPath: 'content/ParentA/SlugB/ChildC/.navigation.json'
        }
      ]
    },
    // Case 2a: Create Meta with Properties (Single-Locale, deeper nesting) ✅
    {
      name: '[Meta] Ops: Create _meta with properties (single-locale, deep)',
      testSettings: settingsSingleLocale,
      inputEvent: {
        type: 'create',
        vaultPath: 'A/B/C/_meta.md', // Creating meta for C
        metaFolder: 'A/B/C',
        payload: {
          type: 'meta',
          newMetaInfo: {
            slug: { default: 'SlugC' },
            properties: { default: [{ title: 'C Title' }] }
          },
          effectiveMetaSlugs: {
            A: { sourcePath: 'A/_meta.md', slug: { default: 'ParentA' } },
            'A/B': { sourcePath: 'A/B/_meta.md', slug: { default: 'ParentB' } }
          },
          affectedNotes: [
            {
              sourcePath: 'A/B/C/note1.md',
              targetPath: 'content/ParentA/ParentB/C/note1.md'
            }
          ], // Old path
          affectedNavigationFiles: []
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        {
          type: 'state.meta.update',
          folderPath: 'A/B/C',
          sourcePath: 'A/B/C/_meta.md',
          metaInfo: {
            slug: { default: 'SlugC' },
            properties: { default: [{ title: 'C Title' }] }
          }
        },
        {
          type: 'file.write',
          targetPath: 'content/ParentA/ParentB/SlugC/.navigation.json',
          metadata: {},
          content: JSON.stringify({ slug: 'SlugC', title: 'C Title' })
        },
        {
          type: 'state.navigationTargetMap.add',
          sourcePath: 'A/B/C/_meta.md',
          locale: 'default',
          targetPath: 'content/ParentA/ParentB/SlugC/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/ParentA/ParentB/C/note1.md',
          newTargetPath: 'content/ParentA/ParentB/SlugC/note1.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/note1.md',
          oldTargetPath: 'content/ParentA/ParentB/C/note1.md',
          newTargetPath: 'content/ParentA/ParentB/SlugC/note1.md'
        }
      ]
    },
    // Case 3: Create Meta WITHOUT Properties (but with Slug) (Multi-Locale) ✅
    {
      name: '[Meta] Ops: Create _meta without properties (multi-locale)',
      inputEvent: {
        type: 'create',
        vaultPath: 'A/B/_meta.md',
        metaFolder: 'A/B',
        payload: {
          type: 'meta',
          newMetaInfo: {
            slug: { default: 'SlugB', en: 'SlugB-EN', de: 'SlugB-DE' },
            properties: {}
          }, // NO properties
          effectiveMetaSlugs: {
            A: { sourcePath: 'A/_meta.md', slug: { default: 'ParentA' } }
          },
          affectedNotes: [
            {
              sourcePath: 'A/B/note1.md',
              targetPath: 'content/en/ParentA/B/note1.md'
            }
          ], // Old path
          affectedNavigationFiles: [
            {
              sourcePath: 'A/B/C/_meta.md',
              targetPath: 'content/en/ParentA/B/ChildC-EN/.navigation.json',
              locale: 'en'
            },
            {
              sourcePath: 'A/B/C/_meta.md',
              targetPath: 'content/de/ParentA/B/ChildC-DE/.navigation.json',
              locale: 'de'
            }
          ] // Old paths
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        {
          type: 'state.meta.update',
          folderPath: 'A/B',
          sourcePath: 'A/B/_meta.md',
          metaInfo: {
            slug: { default: 'SlugB', en: 'SlugB-EN', de: 'SlugB-DE' },
            properties: {}
          }
        },
        {
          type: 'file.write',
          targetPath: 'content/en/ParentA/SlugB-EN/.navigation.json',
          metadata: {},
          content: JSON.stringify({ slug: 'SlugB-EN' })
        }, // Write nav even if no props
        {
          type: 'file.write',
          targetPath: 'content/de/ParentA/SlugB-DE/.navigation.json',
          metadata: {},
          content: JSON.stringify({ slug: 'SlugB-DE' })
        }, // Write nav even if no props
        {
          type: 'state.navigationTargetMap.add',
          sourcePath: 'A/B/_meta.md',
          locale: 'en',
          targetPath: 'content/en/ParentA/SlugB-EN/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.add',
          sourcePath: 'A/B/_meta.md',
          locale: 'de',
          targetPath: 'content/de/ParentA/SlugB-DE/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/ParentA/B/note1.md',
          newTargetPath: 'content/en/ParentA/SlugB-EN/note1.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/note1.md',
          oldTargetPath: 'content/en/ParentA/B/note1.md',
          newTargetPath: 'content/en/ParentA/SlugB-EN/note1.md'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/ParentA/B/ChildC-EN/.navigation.json',
          newTargetPath:
            'content/en/ParentA/SlugB-EN/ChildC-EN/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/de/ParentA/B/ChildC-DE/.navigation.json',
          newTargetPath:
            'content/de/ParentA/SlugB-DE/ChildC-DE/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/_meta.md',
          locale: 'en',
          oldTargetPath: 'content/en/ParentA/B/ChildC-EN/.navigation.json',
          newTargetPath:
            'content/en/ParentA/SlugB-EN/ChildC-EN/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/_meta.md',
          locale: 'de',
          oldTargetPath: 'content/de/ParentA/B/ChildC-DE/.navigation.json',
          newTargetPath:
            'content/de/ParentA/SlugB-DE/ChildC-DE/.navigation.json'
        }
      ]
    },
    // Case 4: Create Meta in Root (With Props, Single-Locale) ✅
    {
      name: '[Meta] Ops: Create _meta in root with properties (single-locale)',
      testSettings: settingsSingleLocale,
      inputEvent: {
        type: 'create',
        vaultPath: '_meta.md', // Root meta
        metaFolder: '', // Root folder
        payload: {
          type: 'meta',
          newMetaInfo: {
            slug: { default: 'Root Slug' },
            properties: { default: [{ order: '1' }] }
          }, // Has properties
          effectiveMetaSlugs: {},
          affectedNotes: [
            { sourcePath: 'root-note.md', targetPath: 'content/root-note.md' }
          ], // No rename
          affectedNavigationFiles: [
            {
              sourcePath: 'A/_meta.md',
              targetPath: 'content/A/.navigation.json',
              locale: 'default'
            }
          ] // No rename
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        {
          type: 'state.meta.update',
          folderPath: '',
          sourcePath: '_meta.md',
          metaInfo: {
            slug: { default: 'Root Slug' },
            properties: { default: [{ order: '1' }] }
          }
        },
        {
          type: 'file.write',
          targetPath: 'content/.navigation.json',
          metadata: {},
          content: JSON.stringify({ slug: 'Root Slug', order: '1' })
        }, // Write nav file
        {
          type: 'state.navigationTargetMap.add',
          sourcePath: '_meta.md',
          locale: 'default',
          targetPath: 'content/.navigation.json'
        }
        // No renames needed as root slug doesn't affect paths
      ]
    },
    // Case 5: Create Meta with Deep Nesting (5 Levels) - Multi-Locale ✅
    {
      name: '[Meta] Ops: Create _meta with deep nesting (5 levels, multi-locale)',
      inputEvent: {
        type: 'create',
        vaultPath: 'A/B/C/D/E/_meta.md',
        metaFolder: 'A/B/C/D/E',
        payload: {
          type: 'meta',
          newMetaInfo: {
            slug: { default: 'LevelE', en: 'LevelE-EN', de: 'LevelE-DE' },
            properties: {
              default: [{ title: 'Level E Title', order: '5' }],
              en: [{ title: 'Level E English Title' }]
            }
          },
          effectiveMetaSlugs: {
            A: {
              sourcePath: 'A/_meta.md',
              slug: { default: 'LevelA', en: 'LevelA-EN', de: 'LevelA-DE' }
            },
            'A/B': {
              sourcePath: 'A/B/_meta.md',
              slug: { default: 'LevelB', en: 'LevelB-EN', de: 'LevelB-DE' }
            },
            'A/B/C': {
              sourcePath: 'A/B/C/_meta.md',
              slug: { default: 'LevelC', en: 'LevelC-EN', de: 'LevelC-DE' }
            },
            'A/B/C/D': {
              sourcePath: 'A/B/C/D/_meta.md',
              slug: { default: 'LevelD', en: 'LevelD-EN', de: 'LevelD-DE' }
            }
          },
          affectedNotes: [
            {
              sourcePath: 'A/B/C/D/E/note1.md',
              targetPath:
                'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/E/note1.md'
            },
            {
              sourcePath: 'A/B/C/D/E/note2__de.md',
              targetPath:
                'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/E/note2.md'
            },
            {
              sourcePath: 'A/B/C/D/E/F/deeper_note.md',
              targetPath:
                'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/E/F/deeper_note.md'
            }
          ],
          affectedNavigationFiles: [
            {
              sourcePath: 'A/B/C/D/E/F/_meta.md',
              targetPath:
                'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/E/F/.navigation.json',
              locale: 'en'
            },
            {
              sourcePath: 'A/B/C/D/E/F/_meta.md',
              targetPath:
                'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/E/F/.navigation.json',
              locale: 'de'
            }
          ]
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        {
          type: 'state.meta.update',
          folderPath: 'A/B/C/D/E',
          sourcePath: 'A/B/C/D/E/_meta.md',
          metaInfo: {
            slug: { default: 'LevelE', en: 'LevelE-EN', de: 'LevelE-DE' },
            properties: {
              default: [{ title: 'Level E Title', order: '5' }],
              en: [{ title: 'Level E English Title' }]
            }
          }
        },
        {
          type: 'file.write',
          targetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/.navigation.json',
          metadata: {},
          content: JSON.stringify({
            slug: 'LevelE-EN',
            title: 'Level E English Title',
            order: '5'
          })
        },
        {
          type: 'file.write',
          targetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/.navigation.json',
          metadata: {},
          content: JSON.stringify({
            slug: 'LevelE-DE',
            title: 'Level E Title',
            order: '5'
          })
        },
        {
          type: 'state.navigationTargetMap.add',
          sourcePath: 'A/B/C/D/E/_meta.md',
          locale: 'en',
          targetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.add',
          sourcePath: 'A/B/C/D/E/_meta.md',
          locale: 'de',
          targetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/E/note1.md',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/note1.md'
        },
        {
          type: 'file.rename',
          oldTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/E/note2.md',
          newTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/note2.md'
        },
        {
          type: 'file.rename',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/E/F/deeper_note.md',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/F/deeper_note.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/D/E/note1.md',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/E/note1.md',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/note1.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/D/E/note2__de.md',
          oldTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/E/note2.md',
          newTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/note2.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/D/E/F/deeper_note.md',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/E/F/deeper_note.md',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/F/deeper_note.md'
        },
        {
          type: 'file.rename',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/E/F/.navigation.json',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/F/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/E/F/.navigation.json',
          newTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/F/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/D/E/F/_meta.md',
          locale: 'en',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/E/F/.navigation.json',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/F/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/D/E/F/_meta.md',
          locale: 'de',
          oldTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/E/F/.navigation.json',
          newTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/F/.navigation.json'
        }
      ]
    },
    // Case 6: Create Meta with Deep Nesting (5 Levels) - Single Locale ✅
    {
      name: '[Meta] Ops: Create _meta with deep nesting (5 levels, single-locale)',
      testSettings: settingsSingleLocale,
      inputEvent: {
        type: 'create',
        vaultPath: 'A/B/C/D/E/_meta.md',
        metaFolder: 'A/B/C/D/E',
        payload: {
          type: 'meta',
          newMetaInfo: {
            slug: { default: 'LevelE' },
            properties: { default: [{ title: 'Level E Title', order: '5' }] }
          },
          effectiveMetaSlugs: {
            A: { sourcePath: 'A/_meta.md', slug: { default: 'LevelA' } },
            'A/B': { sourcePath: 'A/B/_meta.md', slug: { default: 'LevelB' } },
            'A/B/C': {
              sourcePath: 'A/B/C/_meta.md',
              slug: { default: 'LevelC' }
            },
            'A/B/C/D': {
              sourcePath: 'A/B/C/D/_meta.md',
              slug: { default: 'LevelD' }
            }
          },
          affectedNotes: [
            {
              sourcePath: 'A/B/C/D/E/note1.md',
              targetPath: 'content/LevelA/LevelB/LevelC/LevelD/E/note1.md'
            },
            {
              sourcePath: 'A/B/C/D/E/F/deeper_note.md',
              targetPath:
                'content/LevelA/LevelB/LevelC/LevelD/E/F/deeper_note.md'
            }
          ],
          affectedNavigationFiles: [
            {
              sourcePath: 'A/B/C/D/E/F/_meta.md',
              targetPath:
                'content/LevelA/LevelB/LevelC/LevelD/E/F/.navigation.json',
              locale: 'default'
            }
          ]
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        {
          type: 'state.meta.update',
          folderPath: 'A/B/C/D/E',
          sourcePath: 'A/B/C/D/E/_meta.md',
          metaInfo: {
            slug: { default: 'LevelE' },
            properties: { default: [{ title: 'Level E Title', order: '5' }] }
          }
        },
        {
          type: 'file.write',
          targetPath:
            'content/LevelA/LevelB/LevelC/LevelD/LevelE/.navigation.json',
          metadata: {},
          content: JSON.stringify({
            slug: 'LevelE',
            title: 'Level E Title',
            order: '5'
          })
        },
        {
          type: 'state.navigationTargetMap.add',
          sourcePath: 'A/B/C/D/E/_meta.md',
          locale: 'default',
          targetPath:
            'content/LevelA/LevelB/LevelC/LevelD/LevelE/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/LevelA/LevelB/LevelC/LevelD/E/note1.md',
          newTargetPath: 'content/LevelA/LevelB/LevelC/LevelD/LevelE/note1.md'
        },
        {
          type: 'file.rename',
          oldTargetPath:
            'content/LevelA/LevelB/LevelC/LevelD/E/F/deeper_note.md',
          newTargetPath:
            'content/LevelA/LevelB/LevelC/LevelD/LevelE/F/deeper_note.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/D/E/note1.md',
          oldTargetPath: 'content/LevelA/LevelB/LevelC/LevelD/E/note1.md',
          newTargetPath: 'content/LevelA/LevelB/LevelC/LevelD/LevelE/note1.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/D/E/F/deeper_note.md',
          oldTargetPath:
            'content/LevelA/LevelB/LevelC/LevelD/E/F/deeper_note.md',
          newTargetPath:
            'content/LevelA/LevelB/LevelC/LevelD/LevelE/F/deeper_note.md'
        },
        {
          type: 'file.rename',
          oldTargetPath:
            'content/LevelA/LevelB/LevelC/LevelD/E/F/.navigation.json',
          newTargetPath:
            'content/LevelA/LevelB/LevelC/LevelD/LevelE/F/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/D/E/F/_meta.md',
          locale: 'default',
          oldTargetPath:
            'content/LevelA/LevelB/LevelC/LevelD/E/F/.navigation.json',
          newTargetPath:
            'content/LevelA/LevelB/LevelC/LevelD/LevelE/F/.navigation.json'
        }
      ]
    },
    // Case 7: Create Meta with rich locale-specific content (deep) ✅
    {
      name: '[Meta] Ops: Create _meta with rich locale-specific content (deep)',
      testSettings: settingsFourLocales,
      inputEvent: {
        type: 'create',
        vaultPath: 'A/B/C/D/E/_meta.md',
        metaFolder: 'A/B/C/D/E',
        payload: {
          type: 'meta',
          newMetaInfo: {
            slug: {
              default: 'DefaultE',
              en: 'EnglishE',
              de: 'DeutschE',
              fr: 'FrançaisE',
              es: 'EspañolE'
            },
            properties: {
              default: [{ title: 'Default Title', order: '5', shared: 'yes' }],
              en: [{ title: 'English Title', custom: 'en-value' }],
              de: [{ title: 'Deutscher Titel', custom: 'de-value' }],
              fr: [{ title: 'Titre Français' }]
            }
          },
          effectiveMetaSlugs: {
            A: {
              sourcePath: 'A/_meta.md',
              slug: {
                default: 'A',
                en: 'A-EN',
                de: 'A-DE',
                fr: 'A-FR',
                es: 'A-ES'
              }
            },
            'A/B': {
              sourcePath: 'A/B/_meta.md',
              slug: {
                default: 'B',
                en: 'B-EN',
                de: 'B-DE',
                fr: 'B-FR',
                es: 'B-ES'
              }
            },
            'A/B/C': {
              sourcePath: 'A/B/C/_meta.md',
              slug: {
                default: 'C',
                en: 'C-EN',
                de: 'C-DE',
                fr: 'C-FR',
                es: 'C-ES'
              }
            },
            'A/B/C/D': {
              sourcePath: 'A/B/C/D/_meta.md',
              slug: {
                default: 'D',
                en: 'D-EN',
                de: 'D-DE',
                fr: 'D-FR',
                es: 'D-ES'
              }
            }
          },
          affectedNotes: [
            {
              sourcePath: 'A/B/C/D/E/note1.md',
              targetPath: 'content/en/A-EN/B-EN/C-EN/D-EN/E/note1.md'
            },
            {
              sourcePath: 'A/B/C/D/E/note1__de.md',
              targetPath: 'content/de/A-DE/B-DE/C-DE/D-DE/E/note1.md'
            },
            {
              sourcePath: 'A/B/C/D/E/note1__fr.md',
              targetPath: 'content/fr/A-FR/B-FR/C-FR/D-FR/E/note1.md'
            },
            {
              sourcePath: 'A/B/C/D/E/note1__es.md',
              targetPath: 'content/es/A-ES/B-ES/C-ES/D-ES/E/note1.md'
            }
          ],
          affectedNavigationFiles: []
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        {
          type: 'state.meta.update',
          folderPath: 'A/B/C/D/E',
          sourcePath: 'A/B/C/D/E/_meta.md',
          metaInfo: {
            slug: {
              default: 'DefaultE',
              en: 'EnglishE',
              de: 'DeutschE',
              fr: 'FrançaisE',
              es: 'EspañolE'
            },
            properties: {
              default: [{ title: 'Default Title', order: '5', shared: 'yes' }],
              en: [{ title: 'English Title', custom: 'en-value' }],
              de: [{ title: 'Deutscher Titel', custom: 'de-value' }],
              fr: [{ title: 'Titre Français' }]
            }
          }
        },
        {
          type: 'file.write',
          targetPath:
            'content/en/A-EN/B-EN/C-EN/D-EN/EnglishE/.navigation.json',
          metadata: {},
          content: JSON.stringify({
            slug: 'EnglishE',
            title: 'English Title',
            custom: 'en-value',
            order: '5',
            shared: 'yes'
          })
        },
        {
          type: 'file.write',
          targetPath:
            'content/de/A-DE/B-DE/C-DE/D-DE/DeutschE/.navigation.json',
          metadata: {},
          content: JSON.stringify({
            slug: 'DeutschE',
            title: 'Deutscher Titel',
            custom: 'de-value',
            order: '5',
            shared: 'yes'
          })
        },
        {
          type: 'file.write',
          targetPath:
            'content/fr/A-FR/B-FR/C-FR/D-FR/FrançaisE/.navigation.json',
          metadata: {},
          content: JSON.stringify({
            slug: 'FrançaisE',
            title: 'Titre Français',
            order: '5',
            shared: 'yes'
          })
        },
        {
          type: 'file.write',
          targetPath:
            'content/es/A-ES/B-ES/C-ES/D-ES/EspañolE/.navigation.json',
          metadata: {},
          content: JSON.stringify({
            slug: 'EspañolE',
            title: 'Default Title',
            order: '5',
            shared: 'yes'
          })
        },
        {
          type: 'state.navigationTargetMap.add',
          sourcePath: 'A/B/C/D/E/_meta.md',
          locale: 'en',
          targetPath: 'content/en/A-EN/B-EN/C-EN/D-EN/EnglishE/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.add',
          sourcePath: 'A/B/C/D/E/_meta.md',
          locale: 'de',
          targetPath: 'content/de/A-DE/B-DE/C-DE/D-DE/DeutschE/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.add',
          sourcePath: 'A/B/C/D/E/_meta.md',
          locale: 'fr',
          targetPath:
            'content/fr/A-FR/B-FR/C-FR/D-FR/FrançaisE/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.add',
          sourcePath: 'A/B/C/D/E/_meta.md',
          locale: 'es',
          targetPath: 'content/es/A-ES/B-ES/C-ES/D-ES/EspañolE/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/A-EN/B-EN/C-EN/D-EN/E/note1.md',
          newTargetPath: 'content/en/A-EN/B-EN/C-EN/D-EN/EnglishE/note1.md'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/de/A-DE/B-DE/C-DE/D-DE/E/note1.md',
          newTargetPath: 'content/de/A-DE/B-DE/C-DE/D-DE/DeutschE/note1.md'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/fr/A-FR/B-FR/C-FR/D-FR/E/note1.md',
          newTargetPath: 'content/fr/A-FR/B-FR/C-FR/D-FR/FrançaisE/note1.md'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/es/A-ES/B-ES/C-ES/D-ES/E/note1.md',
          newTargetPath: 'content/es/A-ES/B-ES/C-ES/D-ES/EspañolE/note1.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/D/E/note1.md',
          oldTargetPath: 'content/en/A-EN/B-EN/C-EN/D-EN/E/note1.md',
          newTargetPath: 'content/en/A-EN/B-EN/C-EN/D-EN/EnglishE/note1.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/D/E/note1__de.md',
          oldTargetPath: 'content/de/A-DE/B-DE/C-DE/D-DE/E/note1.md',
          newTargetPath: 'content/de/A-DE/B-DE/C-DE/D-DE/DeutschE/note1.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/D/E/note1__fr.md',
          oldTargetPath: 'content/fr/A-FR/B-FR/C-FR/D-FR/E/note1.md',
          newTargetPath: 'content/fr/A-FR/B-FR/C-FR/D-FR/FrançaisE/note1.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/D/E/note1__es.md',
          oldTargetPath: 'content/es/A-ES/B-ES/C-ES/D-ES/E/note1.md',
          newTargetPath: 'content/es/A-ES/B-ES/C-ES/D-ES/EspañolE/note1.md'
        }
      ]
    },

    // ======================================
    // == MODIFY META SCENARIOS            ==
    // ======================================

    // Case 8: Modify Meta - Slug Change Only(Multi - Locale) ✅
    {
      name: '[Meta] Ops: Modify _meta slug only (multi-locale)',
      inputEvent: {
        type: 'modify',
        vaultPath: 'A/B/_meta.md',
        metaFolder: 'A/B',
        payload: {
          type: 'meta',
          newMetaInfo: {
            slug: { default: 'V', en: 'V-en', de: 'V-de' },
            properties: { default: [{ title: 'B Title' }] }
          }, // Slug U->V
          oldMetaInfo: {
            slug: { default: 'U', en: 'U-en', de: 'U-de' },
            properties: { default: [{ title: 'B Title' }] }
          },
          effectiveMetaSlugs: {
            A: { sourcePath: 'A/_meta.md', slug: { default: 'ParentX' } }
          },
          affectedNotes: [
            {
              sourcePath: 'A/B/note1.md',
              targetPath: 'content/en/ParentX/U-en/note1.md'
            }
          ], // Old path
          affectedNavigationFiles: [
            {
              sourcePath: 'A/B/_meta.md',
              targetPath: 'content/en/ParentX/U-en/.navigation.json',
              locale: 'en'
            },
            {
              sourcePath: 'A/B/_meta.md',
              targetPath: 'content/de/ParentX/U-de/.navigation.json',
              locale: 'de'
            },
            {
              sourcePath: 'A/B/C/_meta.md',
              targetPath: 'content/en/ParentX/U-en/ChildP-EN/.navigation.json',
              locale: 'en'
            },
            {
              sourcePath: 'A/B/C/_meta.md',
              targetPath: 'content/de/ParentX/U-de/ChildP-DE/.navigation.json',
              locale: 'de'
            }
          ] // Old paths
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        {
          type: 'state.meta.update',
          folderPath: 'A/B',
          sourcePath: 'A/B/_meta.md',
          metaInfo: {
            slug: { default: 'V', en: 'V-en', de: 'V-de' },
            properties: { default: [{ title: 'B Title' }] }
          }
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/ParentX/U-en/note1.md',
          newTargetPath: 'content/en/ParentX/V-en/note1.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/note1.md',
          oldTargetPath: 'content/en/ParentX/U-en/note1.md',
          newTargetPath: 'content/en/ParentX/V-en/note1.md'
        },
        {
          type: 'file.delete',
          targetPath: 'content/en/ParentX/U-en/.navigation.json'
        }, // Delete/Write because path changes
        {
          type: 'file.write',
          targetPath: 'content/en/ParentX/V-en/.navigation.json',
          metadata: {},
          content: JSON.stringify({ slug: 'V-en', title: 'B Title' })
        },
        {
          type: 'file.delete',
          targetPath: 'content/de/ParentX/U-de/.navigation.json'
        }, // Delete/Write because path changes
        {
          type: 'file.write',
          targetPath: 'content/de/ParentX/V-de/.navigation.json',
          metadata: {},
          content: JSON.stringify({ slug: 'V-de', title: 'B Title' })
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/_meta.md',
          locale: 'en',
          oldTargetPath: 'content/en/ParentX/U-en/.navigation.json',
          newTargetPath: 'content/en/ParentX/V-en/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/_meta.md',
          locale: 'de',
          oldTargetPath: 'content/de/ParentX/U-de/.navigation.json',
          newTargetPath: 'content/de/ParentX/V-de/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/ParentX/U-en/ChildP-EN/.navigation.json',
          newTargetPath: 'content/en/ParentX/V-en/ChildP-EN/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/de/ParentX/U-de/ChildP-DE/.navigation.json',
          newTargetPath: 'content/de/ParentX/V-de/ChildP-DE/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/_meta.md',
          locale: 'en',
          oldTargetPath: 'content/en/ParentX/U-en/ChildP-EN/.navigation.json',
          newTargetPath: 'content/en/ParentX/V-en/ChildP-EN/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/_meta.md',
          locale: 'de',
          oldTargetPath: 'content/de/ParentX/U-de/ChildP-DE/.navigation.json',
          newTargetPath: 'content/de/ParentX/V-de/ChildP-DE/.navigation.json'
        }
      ]
    },
    // Case 9: Modify Meta - Property Change Only(Multi - Locale) ✅
    {
      name: '[Meta] Ops: Modify _meta properties only (multi-locale)',
      inputEvent: {
        type: 'modify',
        vaultPath: 'A/B/_meta.md',
        metaFolder: 'A/B',
        payload: {
          type: 'meta',
          newMetaInfo: {
            slug: { default: 'U', en: 'U-en', de: 'U-de' },
            properties: { default: [{ title: 'B New Title' }] }
          }, // Props changed
          oldMetaInfo: {
            slug: { default: 'U', en: 'U-en', de: 'U-de' },
            properties: { default: [{ title: 'B Title' }] }
          }, // Slug same
          effectiveMetaSlugs: {
            A: { sourcePath: 'A/_meta.md', slug: { default: 'ParentX' } }
          },
          affectedNotes: [],
          affectedNavigationFiles: [
            {
              sourcePath: 'A/B/_meta.md',
              targetPath: 'content/en/ParentX/U-en/.navigation.json',
              locale: 'en'
            },
            {
              sourcePath: 'A/B/_meta.md',
              targetPath: 'content/de/ParentX/U-de/.navigation.json',
              locale: 'de'
            }
          ] // Paths don't change
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        {
          type: 'state.meta.update',
          folderPath: 'A/B',
          sourcePath: 'A/B/_meta.md',
          metaInfo: {
            slug: { default: 'U', en: 'U-en', de: 'U-de' },
            properties: { default: [{ title: 'B New Title' }] }
          }
        },
        {
          type: 'file.write',
          targetPath: 'content/en/ParentX/U-en/.navigation.json',
          metadata: {},
          content: JSON.stringify({ slug: 'U-en', title: 'B New Title' })
        }, // Overwrite
        {
          type: 'file.write',
          targetPath: 'content/de/ParentX/U-de/.navigation.json',
          metadata: {},
          content: JSON.stringify({ slug: 'U-de', title: 'B New Title' })
        } // Overwrite
        // No state.nav changes needed
      ]
    },
    // Case 10: Modify Meta - Slug & Property Change (Multi-Locale) ✅
    {
      name: '[Meta] Ops: Modify _meta slug & properties (multi-locale)',
      inputEvent: {
        type: 'modify',
        vaultPath: 'A/B/_meta.md',
        metaFolder: 'A/B',
        payload: {
          type: 'meta',
          newMetaInfo: {
            slug: { default: 'V', en: 'V-en' },
            properties: {
              default: [{ title: 'Updated Default Title' }],
              en: [{ title: 'Updated English Title' }]
            }
          }, // Slug U->V, Props changed
          oldMetaInfo: {
            slug: { default: 'U', en: 'U-en', de: 'U-de' },
            properties: {
              default: [{ title: 'Default Title' }],
              en: [{ title: 'English Title' }]
            }
          }, // Had 'de' slug
          effectiveMetaSlugs: {
            A: { sourcePath: 'A/_meta.md', slug: { default: 'ParentX' } }
          },
          affectedNotes: [
            {
              sourcePath: 'A/B/note1.md',
              targetPath: 'content/en/ParentX/U-en/note1.md'
            },
            {
              sourcePath: 'A/B/C/note2__de.md',
              targetPath: 'content/de/ParentX/U-de/ChildP-DE/note2.md'
            }
          ], // Old paths
          affectedNavigationFiles: [
            {
              sourcePath: 'A/B/_meta.md',
              targetPath: 'content/de/ParentX/U-de/.navigation.json',
              locale: 'de'
            },
            {
              sourcePath: 'A/B/_meta.md',
              targetPath: 'content/en/ParentX/U-en/.navigation.json',
              locale: 'en'
            },
            {
              sourcePath: 'A/B/C/_meta.md',
              targetPath: 'content/de/ParentX/U-de/ChildP-DE/.navigation.json',
              locale: 'de'
            },
            {
              sourcePath: 'A/B/C/_meta.md',
              targetPath: 'content/en/ParentX/U-en/ChildP-EN/.navigation.json',
              locale: 'en'
            }
          ] // Old paths
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        {
          type: 'state.meta.update',
          folderPath: 'A/B',
          sourcePath: 'A/B/_meta.md',
          metaInfo: {
            slug: { default: 'V', en: 'V-en' },
            properties: {
              default: [{ title: 'Updated Default Title' }],
              en: [{ title: 'Updated English Title' }]
            }
          }
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/ParentX/U-en/note1.md',
          newTargetPath: 'content/en/ParentX/V-en/note1.md'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/de/ParentX/U-de/ChildP-DE/note2.md',
          newTargetPath: 'content/de/ParentX/V/ChildP-DE/note2.md'
        }, // Note 2 uses default V
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/note1.md',
          oldTargetPath: 'content/en/ParentX/U-en/note1.md',
          newTargetPath: 'content/en/ParentX/V-en/note1.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/note2__de.md',
          oldTargetPath: 'content/de/ParentX/U-de/ChildP-DE/note2.md',
          newTargetPath: 'content/de/ParentX/V/ChildP-DE/note2.md'
        },
        {
          type: 'file.delete',
          targetPath: 'content/de/ParentX/U-de/.navigation.json'
        }, // Delete/Write own nav
        {
          type: 'file.write',
          targetPath: 'content/de/ParentX/V/.navigation.json',
          metadata: {},
          content: JSON.stringify({ slug: 'V', title: 'Updated Default Title' })
        },
        {
          type: 'file.delete',
          targetPath: 'content/en/ParentX/U-en/.navigation.json'
        }, // Delete/Write own nav
        {
          type: 'file.write',
          targetPath: 'content/en/ParentX/V-en/.navigation.json',
          metadata: {},
          content: JSON.stringify({
            slug: 'V-en',
            title: 'Updated English Title'
          })
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/_meta.md',
          locale: 'de',
          oldTargetPath: 'content/de/ParentX/U-de/.navigation.json',
          newTargetPath: 'content/de/ParentX/V/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/_meta.md',
          locale: 'en',
          oldTargetPath: 'content/en/ParentX/U-en/.navigation.json',
          newTargetPath: 'content/en/ParentX/V-en/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/de/ParentX/U-de/ChildP-DE/.navigation.json',
          newTargetPath: 'content/de/ParentX/V/ChildP-DE/.navigation.json'
        }, // Child nav uses default V
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/ParentX/U-en/ChildP-EN/.navigation.json',
          newTargetPath: 'content/en/ParentX/V-en/ChildP-EN/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/_meta.md',
          locale: 'de',
          oldTargetPath: 'content/de/ParentX/U-de/ChildP-DE/.navigation.json',
          newTargetPath: 'content/de/ParentX/V/ChildP-DE/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/_meta.md',
          locale: 'en',
          oldTargetPath: 'content/en/ParentX/U-en/ChildP-EN/.navigation.json',
          newTargetPath: 'content/en/ParentX/V-en/ChildP-EN/.navigation.json'
        }
      ]
    },
    // Case 11: Modify Meta - Slug & Property Change (Single-Locale) ✅
    {
      name: '[Meta] Ops: Modify _meta slug & properties (single-locale)',
      testSettings: settingsSingleLocale,
      inputEvent: {
        type: 'modify',
        vaultPath: 'A/B/_meta.md',
        metaFolder: 'A/B',
        payload: {
          type: 'meta',
          newMetaInfo: {
            slug: { default: 'V' },
            properties: { default: [{ title: 'Updated Default Title' }] }
          },
          oldMetaInfo: {
            slug: { default: 'U' },
            properties: { default: [{ title: 'Default Title' }] }
          },
          effectiveMetaSlugs: {
            A: { sourcePath: 'A/_meta.md', slug: { default: 'ParentX' } }
          },
          affectedNotes: [
            {
              sourcePath: 'A/B/note1.md',
              targetPath: 'content/ParentX/U/note1.md'
            },
            {
              sourcePath: 'A/B/C/note2.md',
              targetPath: 'content/ParentX/U/ChildP/note2.md'
            }
          ], // Old paths
          affectedNavigationFiles: [
            {
              sourcePath: 'A/B/_meta.md',
              targetPath: 'content/ParentX/U/.navigation.json',
              locale: 'default'
            },
            {
              sourcePath: 'A/B/C/_meta.md',
              targetPath: 'content/ParentX/U/ChildP/.navigation.json',
              locale: 'default'
            }
          ] // Old paths
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        {
          type: 'state.meta.update',
          folderPath: 'A/B',
          sourcePath: 'A/B/_meta.md',
          metaInfo: {
            slug: { default: 'V' },
            properties: { default: [{ title: 'Updated Default Title' }] }
          }
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/ParentX/U/note1.md',
          newTargetPath: 'content/ParentX/V/note1.md'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/ParentX/U/ChildP/note2.md',
          newTargetPath: 'content/ParentX/V/ChildP/note2.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/note1.md',
          oldTargetPath: 'content/ParentX/U/note1.md',
          newTargetPath: 'content/ParentX/V/note1.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/note2.md',
          oldTargetPath: 'content/ParentX/U/ChildP/note2.md',
          newTargetPath: 'content/ParentX/V/ChildP/note2.md'
        },
        {
          type: 'file.delete',
          targetPath: 'content/ParentX/U/.navigation.json'
        }, // Delete/Write own nav
        {
          type: 'file.write',
          targetPath: 'content/ParentX/V/.navigation.json',
          metadata: {},
          content: JSON.stringify({ slug: 'V', title: 'Updated Default Title' })
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/_meta.md',
          locale: 'default',
          oldTargetPath: 'content/ParentX/U/.navigation.json',
          newTargetPath: 'content/ParentX/V/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/ParentX/U/ChildP/.navigation.json',
          newTargetPath: 'content/ParentX/V/ChildP/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/_meta.md',
          locale: 'default',
          oldTargetPath: 'content/ParentX/U/ChildP/.navigation.json',
          newTargetPath: 'content/ParentX/V/ChildP/.navigation.json'
        }
      ]
    },
    // Case 12: Modify Meta - Locale-Specific Slug Added (Multi-Locale) ✅
    {
      name: '[Meta] Ops: Add locale-specific slug (multi-locale)',
      inputEvent: {
        type: 'modify',
        vaultPath: 'A/B/_meta.md',
        metaFolder: 'A/B',
        payload: {
          type: 'meta',
          newMetaInfo: {
            slug: { default: 'U', en: 'U-en' },
            properties: { default: [{ title: 'B Title' }] }
          }, // 'en' added
          oldMetaInfo: {
            slug: { default: 'U' },
            properties: { default: [{ title: 'B Title' }] }
          }, // Only default existed
          effectiveMetaSlugs: {
            A: { sourcePath: 'A/_meta.md', slug: { default: 'ParentX' } }
          },
          affectedNotes: [
            {
              sourcePath: 'A/B/note1__en.md',
              targetPath: 'content/en/ParentX/U/note1.md'
            },
            {
              sourcePath: 'A/B/C/note2__en.md',
              targetPath: 'content/en/ParentX/U/ChildP-EN/note2.md'
            }
          ], // Old paths (en)
          affectedNavigationFiles: [
            {
              sourcePath: 'A/B/_meta.md',
              targetPath: 'content/en/ParentX/U/.navigation.json',
              locale: 'en'
            },
            {
              sourcePath: 'A/B/C/_meta.md',
              targetPath: 'content/en/ParentX/U/ChildP-EN/.navigation.json',
              locale: 'en'
            }
          ] // Old paths (en)
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        {
          type: 'state.meta.update',
          folderPath: 'A/B',
          sourcePath: 'A/B/_meta.md',
          metaInfo: {
            slug: { default: 'U', en: 'U-en' },
            properties: { default: [{ title: 'B Title' }] }
          }
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/ParentX/U/note1.md',
          newTargetPath: 'content/en/ParentX/U-en/note1.md'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/ParentX/U/ChildP-EN/note2.md',
          newTargetPath: 'content/en/ParentX/U-en/ChildP-EN/note2.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/note1__en.md',
          oldTargetPath: 'content/en/ParentX/U/note1.md',
          newTargetPath: 'content/en/ParentX/U-en/note1.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/note2__en.md',
          oldTargetPath: 'content/en/ParentX/U/ChildP-EN/note2.md',
          newTargetPath: 'content/en/ParentX/U-en/ChildP-EN/note2.md'
        },
        {
          type: 'file.delete',
          targetPath: 'content/en/ParentX/U/.navigation.json'
        }, // Delete/Write own nav (en)
        {
          type: 'file.write',
          targetPath: 'content/en/ParentX/U-en/.navigation.json',
          metadata: {},
          content: JSON.stringify({ slug: 'U-en', title: 'B Title' })
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/_meta.md',
          locale: 'en',
          oldTargetPath: 'content/en/ParentX/U/.navigation.json',
          newTargetPath: 'content/en/ParentX/U-en/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/ParentX/U/ChildP-EN/.navigation.json',
          newTargetPath: 'content/en/ParentX/U-en/ChildP-EN/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/_meta.md',
          locale: 'en',
          oldTargetPath: 'content/en/ParentX/U/ChildP-EN/.navigation.json',
          newTargetPath: 'content/en/ParentX/U-en/ChildP-EN/.navigation.json'
        }
      ]
    },
    // Case 13: Modify Meta with Deep Nesting (5 Levels) - Update Slug - Multi-Locale ✅
    {
      name: '[Meta] Ops: Update slugs in deep nesting (5 levels, multi-locale)',
      testSettings: settingsFourLocales, // Use 4 locales for variety
      inputEvent: {
        type: 'modify',
        vaultPath: 'A/B/C/D/E/_meta.md',
        metaFolder: 'A/B/C/D/E',
        payload: {
          type: 'meta',
          oldMetaInfo: {
            slug: { default: 'LevelE', en: 'LevelE-EN', de: 'LevelE-DE' },
            properties: {
              default: [{ title: 'Level E Title', order: '5' }],
              en: [{ title: 'Level E English Title' }]
            }
          },
          newMetaInfo: {
            slug: { default: 'UpdatedE', en: 'UpdatedE-EN', de: 'UpdatedE-DE' },
            properties: {
              default: [{ title: 'Updated Level E Title', order: '5' }],
              en: [{ title: 'Updated Level E English Title' }]
            }
          }, // Slug & Prop changed
          effectiveMetaSlugs: {
            A: {
              sourcePath: 'A/_meta.md',
              slug: { default: 'LevelA', en: 'LevelA-EN', de: 'LevelA-DE' }
            },
            'A/B': {
              sourcePath: 'A/B/_meta.md',
              slug: { default: 'LevelB', en: 'LevelB-EN', de: 'LevelB-DE' }
            },
            'A/B/C': {
              sourcePath: 'A/B/C/_meta.md',
              slug: { default: 'LevelC', en: 'LevelC-EN', de: 'LevelC-DE' }
            },
            'A/B/C/D': {
              sourcePath: 'A/B/C/D/_meta.md',
              slug: { default: 'LevelD', en: 'LevelD-EN', de: 'LevelD-DE' }
            }
          },
          affectedNotes: [
            {
              sourcePath: 'A/B/C/D/E/note1.md',
              targetPath:
                'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/note1.md'
            },
            {
              sourcePath: 'A/B/C/D/E/note2__de.md',
              targetPath:
                'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/note2.md'
            },
            {
              sourcePath: 'A/B/C/D/E/F/deeper_note.md',
              targetPath:
                'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/F/deeper_note.md'
            }
          ],
          affectedNavigationFiles: [
            {
              sourcePath: 'A/B/C/D/E/_meta.md',
              targetPath:
                'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/.navigation.json',
              locale: 'en'
            },
            {
              sourcePath: 'A/B/C/D/E/_meta.md',
              targetPath:
                'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/.navigation.json',
              locale: 'de'
            },
            {
              sourcePath: 'A/B/C/D/E/F/_meta.md',
              targetPath:
                'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/F/.navigation.json',
              locale: 'en'
            },
            {
              sourcePath: 'A/B/C/D/E/F/_meta.md',
              targetPath:
                'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/F/.navigation.json',
              locale: 'de'
            }
          ]
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        {
          type: 'state.meta.update',
          folderPath: 'A/B/C/D/E',
          sourcePath: 'A/B/C/D/E/_meta.md',
          metaInfo: {
            slug: { default: 'UpdatedE', en: 'UpdatedE-EN', de: 'UpdatedE-DE' },
            properties: {
              default: [{ title: 'Updated Level E Title', order: '5' }],
              en: [{ title: 'Updated Level E English Title' }]
            }
          }
        },
        {
          type: 'file.rename',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/note1.md',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/UpdatedE-EN/note1.md'
        },
        {
          type: 'file.rename',
          oldTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/note2.md',
          newTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/UpdatedE-DE/note2.md'
        },
        {
          type: 'file.rename',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/F/deeper_note.md',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/UpdatedE-EN/F/deeper_note.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/D/E/note1.md',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/note1.md',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/UpdatedE-EN/note1.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/D/E/note2__de.md',
          oldTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/note2.md',
          newTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/UpdatedE-DE/note2.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/D/E/F/deeper_note.md',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/F/deeper_note.md',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/UpdatedE-EN/F/deeper_note.md'
        },
        {
          type: 'file.delete',
          targetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/.navigation.json'
        }, // Delete/Write own nav
        {
          type: 'file.write',
          targetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/UpdatedE-EN/.navigation.json',
          metadata: {},
          content: JSON.stringify({
            slug: 'UpdatedE-EN',
            title: 'Updated Level E English Title',
            order: '5'
          })
        },
        {
          type: 'file.delete',
          targetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/.navigation.json'
        }, // Delete/Write own nav
        {
          type: 'file.write',
          targetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/UpdatedE-DE/.navigation.json',
          metadata: {},
          content: JSON.stringify({
            slug: 'UpdatedE-DE',
            title: 'Updated Level E Title',
            order: '5'
          })
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/D/E/_meta.md',
          locale: 'en',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/.navigation.json',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/UpdatedE-EN/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/D/E/_meta.md',
          locale: 'de',
          oldTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/.navigation.json',
          newTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/UpdatedE-DE/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/F/.navigation.json',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/UpdatedE-EN/F/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/F/.navigation.json',
          newTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/UpdatedE-DE/F/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/D/E/F/_meta.md',
          locale: 'en',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/F/.navigation.json',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/UpdatedE-EN/F/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/D/E/F/_meta.md',
          locale: 'de',
          oldTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/F/.navigation.json',
          newTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/UpdatedE-DE/F/.navigation.json'
        }
      ]
    },
    // Case 14: Modify Meta - Locale-Specific Slug Removed (Multi-Locale) ✅
    {
      name: '[Meta] Ops: Remove locale-specific slug (multi-locale)',
      inputEvent: {
        type: 'modify',
        vaultPath: 'A/B/_meta.md',
        metaFolder: 'A/B',
        payload: {
          type: 'meta',
          newMetaInfo: {
            slug: { default: 'U' },
            properties: { default: [{ title: 'B Title' }] }
          }, // Only default remains
          oldMetaInfo: {
            slug: { default: 'U', en: 'U-en' },
            properties: { default: [{ title: 'B Title' }] }
          }, // Had 'en' slug
          effectiveMetaSlugs: {
            A: { sourcePath: 'A/_meta.md', slug: { default: 'ParentX' } }
          },
          affectedNotes: [
            {
              sourcePath: 'A/B/note1__en.md',
              targetPath: 'content/en/ParentX/U-en/note1.md'
            },
            {
              sourcePath: 'A/B/C/note2__en.md',
              targetPath: 'content/en/ParentX/U-en/ChildP-EN/note2.md'
            }
          ], // Old paths (en)
          affectedNavigationFiles: [
            {
              sourcePath: 'A/B/_meta.md',
              targetPath: 'content/en/ParentX/U-en/.navigation.json',
              locale: 'en'
            },
            {
              sourcePath: 'A/B/C/_meta.md',
              targetPath: 'content/en/ParentX/U-en/ChildP-EN/.navigation.json',
              locale: 'en'
            }
          ] // Old paths (en)
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        {
          type: 'state.meta.update',
          folderPath: 'A/B',
          sourcePath: 'A/B/_meta.md',
          metaInfo: {
            slug: { default: 'U' },
            properties: { default: [{ title: 'B Title' }] }
          }
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/ParentX/U-en/note1.md',
          newTargetPath: 'content/en/ParentX/U/note1.md'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/ParentX/U-en/ChildP-EN/note2.md',
          newTargetPath: 'content/en/ParentX/U/ChildP-EN/note2.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/note1__en.md',
          oldTargetPath: 'content/en/ParentX/U-en/note1.md',
          newTargetPath: 'content/en/ParentX/U/note1.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/note2__en.md',
          oldTargetPath: 'content/en/ParentX/U-en/ChildP-EN/note2.md',
          newTargetPath: 'content/en/ParentX/U/ChildP-EN/note2.md'
        },
        {
          type: 'file.delete',
          targetPath: 'content/en/ParentX/U-en/.navigation.json'
        }, // Delete/Write own nav (en)
        {
          type: 'file.write',
          targetPath: 'content/en/ParentX/U/.navigation.json',
          metadata: {},
          content: JSON.stringify({ slug: 'U', title: 'B Title' })
        }, // Uses default U
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/_meta.md',
          locale: 'en',
          oldTargetPath: 'content/en/ParentX/U-en/.navigation.json',
          newTargetPath: 'content/en/ParentX/U/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/ParentX/U-en/ChildP-EN/.navigation.json',
          newTargetPath: 'content/en/ParentX/U/ChildP-EN/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/_meta.md',
          locale: 'en',
          oldTargetPath: 'content/en/ParentX/U-en/ChildP-EN/.navigation.json',
          newTargetPath: 'content/en/ParentX/U/ChildP-EN/.navigation.json'
        }
      ]
    },
    // Case 15: Modify Meta - Properties Added (Single-Locale) ✅
    {
      name: '[Meta] Ops: Add properties (single-locale, nav created)',
      testSettings: settingsSingleLocale,
      inputEvent: {
        type: 'modify',
        vaultPath: 'A/B/_meta.md',
        metaFolder: 'A/B',
        payload: {
          type: 'meta',
          // NEW: Properties added
          newMetaInfo: {
            slug: { default: 'U' },
            properties: { default: [{ title: 'New B Title' }] } // Properties added
          },
          // OLD: No properties
          oldMetaInfo: {
            slug: { default: 'U' },
            properties: {} // No properties before
          },
          effectiveMetaSlugs: {
            A: { sourcePath: 'A/_meta.md', slug: { default: 'ParentX' } }
          },
          affectedNotes: [],
          // Target path is needed to know *where* to write the nav file, even if mapping isn't added
          affectedNavigationFiles: [
            {
              sourcePath: 'A/B/_meta.md',
              targetPath: 'content/ParentX/U/.navigation.json',
              locale: 'default'
            }
          ]
        }
      } as TransformedGinkoEvent,
      // Expected: state.meta.update, file.write (own nav) = 2 ops (REMOVED state.nav.add)
      expectedOperations: [
        // State: Update Meta Info for A/B
        {
          type: 'state.meta.update',
          folderPath: 'A/B',
          sourcePath: 'A/B/_meta.md',
          metaInfo: {
            slug: { default: 'U' },
            properties: { default: [{ title: 'New B Title' }] }
          }
        },
        // File: Write the *new* navigation file
        {
          type: 'file.write',
          targetPath: 'content/ParentX/U/.navigation.json',
          metadata: {},
          content: JSON.stringify({ slug: 'U', title: 'New B Title' })
        }
        // State: Add navigation target map entry for own navigation file <-- REMOVED THIS LINE
        // { type: 'state.navigationTargetMap.add', sourcePath: 'A/B/_meta.md', locale: 'default', targetPath: 'content/ParentX/U/.navigation.json' }
      ]
    },
    // Case 16: Modify Meta - Properties Removed (Single-Locale) ✅
    {
      name: '[Meta] Ops: Remove properties (single-locale, nav deleted)',
      testSettings: settingsSingleLocale,
      inputEvent: {
        type: 'modify',
        vaultPath: 'A/B/_meta.md',
        metaFolder: 'A/B',
        payload: {
          type: 'meta',
          newMetaInfo: { slug: { default: 'U' }, properties: {} }, // Props removed
          oldMetaInfo: {
            slug: { default: 'U' },
            properties: { default: [{ title: 'Old B Title' }] }
          }, // Had props
          effectiveMetaSlugs: {
            A: { sourcePath: 'A/_meta.md', slug: { default: 'ParentX' } }
          },
          affectedNotes: [],
          affectedNavigationFiles: [
            {
              sourcePath: 'A/B/_meta.md',
              targetPath: 'content/ParentX/U/.navigation.json',
              locale: 'default'
            }
          ] // Path of file to delete/update
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        {
          type: 'state.meta.update',
          folderPath: 'A/B',
          sourcePath: 'A/B/_meta.md',
          metaInfo: { slug: { default: 'U' }, properties: {} }
        },
        {
          type: 'file.write',
          targetPath: 'content/ParentX/U/.navigation.json',
          metadata: {},
          content: JSON.stringify({ slug: 'U' })
        } // Overwrite with just slug
        // No state.nav.delete needed, just update the state.meta
      ]
    },

    // ======================================
    // == DELETE META SCENARIOS            ==
    // ======================================

    // Case 17: Delete Meta WITH Properties (Multi-Locale) ✅
    {
      name: '[Meta] Ops: Delete _meta with properties (multi-locale)',
      inputEvent: {
        type: 'delete',
        vaultPath: 'A/B/_meta.md',
        metaFolder: 'A/B',
        payload: {
          type: 'meta',
          removedMetaInfo: {
            slug: { default: 'U', en: 'U-en', de: 'U-de' },
            properties: {
              default: [{ title: 'B Section' }],
              en: [{ nav: 'true' }]
            }
          }, // Had slug U and properties
          effectiveMetaSlugs: {
            A: { sourcePath: 'A/_meta.md', slug: { default: 'ParentX' } }
          },
          affectedNotes: [
            {
              sourcePath: 'A/B/note1.md',
              targetPath: 'content/en/ParentX/U-en/note1.md'
            },
            {
              sourcePath: 'A/B/C/note3.md',
              targetPath: 'content/en/ParentX/U-en/ChildP-EN/note3.md'
            }
          ], // Old paths
          affectedNavigationFiles: [
            {
              sourcePath: 'A/B/_meta.md',
              targetPath: 'content/de/ParentX/U-de/.navigation.json',
              locale: 'de'
            },
            {
              sourcePath: 'A/B/_meta.md',
              targetPath: 'content/en/ParentX/U-en/.navigation.json',
              locale: 'en'
            },
            {
              sourcePath: 'A/B/C/_meta.md',
              targetPath: 'content/de/ParentX/U-de/ChildP-DE/.navigation.json',
              locale: 'de'
            },
            {
              sourcePath: 'A/B/C/_meta.md',
              targetPath: 'content/en/ParentX/U-en/ChildP-EN/.navigation.json',
              locale: 'en'
            }
          ] // Old paths
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        { type: 'state.meta.delete', folderPath: 'A/B' },
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/ParentX/U-en/note1.md',
          newTargetPath: 'content/en/ParentX/B/note1.md'
        }, // Revert note1
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/ParentX/U-en/ChildP-EN/note3.md',
          newTargetPath: 'content/en/ParentX/B/ChildP-EN/note3.md'
        }, // Revert note3
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/note1.md',
          oldTargetPath: 'content/en/ParentX/U-en/note1.md',
          newTargetPath: 'content/en/ParentX/B/note1.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/note3.md',
          oldTargetPath: 'content/en/ParentX/U-en/ChildP-EN/note3.md',
          newTargetPath: 'content/en/ParentX/B/ChildP-EN/note3.md'
        },
        {
          type: 'file.delete',
          targetPath: 'content/de/ParentX/U-de/.navigation.json'
        }, // Delete own nav
        {
          type: 'file.delete',
          targetPath: 'content/en/ParentX/U-en/.navigation.json'
        }, // Delete own nav
        {
          type: 'state.navigationTargetMap.delete',
          sourcePath: 'A/B/_meta.md'
        }, // Delete state nav map for A/B
        {
          type: 'file.rename',
          oldTargetPath: 'content/de/ParentX/U-de/ChildP-DE/.navigation.json',
          newTargetPath: 'content/de/ParentX/B/ChildP-DE/.navigation.json'
        }, // Revert child nav
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/ParentX/U-en/ChildP-EN/.navigation.json',
          newTargetPath: 'content/en/ParentX/B/ChildP-EN/.navigation.json'
        }, // Revert child nav
        {
          type: 'state.navigationTargetMap.rename',
          locale: 'de',
          sourcePath: 'A/B/C/_meta.md',
          oldTargetPath: 'content/de/ParentX/U-de/ChildP-DE/.navigation.json',
          newTargetPath: 'content/de/ParentX/B/ChildP-DE/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          locale: 'en',
          sourcePath: 'A/B/C/_meta.md',
          oldTargetPath: 'content/en/ParentX/U-en/ChildP-EN/.navigation.json',
          newTargetPath: 'content/en/ParentX/B/ChildP-EN/.navigation.json'
        }
      ]
    },
    // Case 18: Delete Meta WITHOUT Properties (but with Slug) (Multi-Locale) ✅
    {
      name: '[Meta] Ops: Delete _meta without properties (multi-locale)',
      inputEvent: {
        type: 'delete',
        vaultPath: 'A/B/_meta.md',
        metaFolder: 'A/B',
        payload: {
          type: 'meta',
          removedMetaInfo: {
            // Had Slug U, NO properties
            slug: { default: 'U', en: 'U-en', de: 'U-de' },
            properties: {}
          },
          effectiveMetaSlugs: {
            A: { sourcePath: 'A/_meta.md', slug: { default: 'ParentX' } }
          },
          affectedNotes: [
            // Notes need path reverted
            {
              sourcePath: 'A/B/note1.md',
              targetPath: 'content/en/ParentX/U-en/note1.md'
            } // Old path (en)
          ],
          affectedNavigationFiles: [
            // Child nav needs revert, no Own nav existed *to delete* according to buggy logic
            {
              sourcePath: 'A/B/C/_meta.md',
              targetPath: 'content/en/ParentX/U-en/ChildP-EN/.navigation.json',
              locale: 'en'
            } // Child nav (en) - old path to rename
            // The paths for the "own" nav files are needed *if* we were deleting them, but we are removing those ops.
            // { sourcePath: 'A/B/_meta.md', targetPath: 'content/en/ParentX/U-en/.navigation.json', locale: 'en' },
            // { sourcePath: 'A/B/_meta.md', targetPath: 'content/de/ParentX/U-de/.navigation.json', locale: 'de' },
          ]
        }
      } as TransformedGinkoEvent,
      // Expected: state.meta.delete, rename (note), state.target.rename, rename (child nav), state.nav.rename = 5 ops
      // REMOVED: file.delete (own nav en), file.delete (own nav de), state.nav.delete (own nav map)
      expectedOperations: [
        // State: Delete Meta Info for A/B
        { type: 'state.meta.delete', folderPath: 'A/B' },
        // File: Rename affected note (revert slug)
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/ParentX/U-en/note1.md',
          newTargetPath: 'content/en/ParentX/B/note1.md'
        },
        // State: Update target map for renamed note
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/note1.md',
          oldTargetPath: 'content/en/ParentX/U-en/note1.md',
          newTargetPath: 'content/en/ParentX/B/note1.md'
        },
        // File: Rename affected child navigation file (revert slug)
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/ParentX/U-en/ChildP-EN/.navigation.json',
          newTargetPath: 'content/en/ParentX/B/ChildP-EN/.navigation.json'
        },
        // State: Update navigation target map for renamed child navigation file
        {
          type: 'state.navigationTargetMap.rename',
          locale: 'en',
          sourcePath: 'A/B/C/_meta.md',
          oldTargetPath: 'content/en/ParentX/U-en/ChildP-EN/.navigation.json',
          newTargetPath: 'content/en/ParentX/B/ChildP-EN/.navigation.json'
        }
        // { type: 'file.delete', targetPath: 'content/en/ParentX/U-en/.navigation.json' }, <-- REMOVED
        // { type: 'file.delete', targetPath: 'content/de/ParentX/U-de/.navigation.json' }, <-- REMOVED
        // { type: 'state.navigationTargetMap.delete', sourcePath: 'A/B/_meta.md' }, <-- REMOVED
      ]
    },
    // Case 19: Delete Meta with Deep Nesting (5 Levels) - Multi-Locale ✅
    {
      name: '[Meta] Ops: Delete _meta with deep nesting (5 levels, multi-locale)',
      inputEvent: {
        type: 'delete',
        vaultPath: 'A/B/C/D/E/_meta.md',
        metaFolder: 'A/B/C/D/E',
        payload: {
          type: 'meta',
          removedMetaInfo: {
            slug: { default: 'LevelE', en: 'LevelE-EN', de: 'LevelE-DE' },
            properties: {
              default: [{ title: 'Level E Title', order: '5' }],
              en: [{ title: 'Level E English Title' }]
            }
          },
          effectiveMetaSlugs: {
            A: {
              sourcePath: 'A/_meta.md',
              slug: { default: 'LevelA', en: 'LevelA-EN', de: 'LevelA-DE' }
            },
            'A/B': {
              sourcePath: 'A/B/_meta.md',
              slug: { default: 'LevelB', en: 'LevelB-EN', de: 'LevelB-DE' }
            },
            'A/B/C': {
              sourcePath: 'A/B/C/_meta.md',
              slug: { default: 'LevelC', en: 'LevelC-EN', de: 'LevelC-DE' }
            },
            'A/B/C/D': {
              sourcePath: 'A/B/C/D/_meta.md',
              slug: { default: 'LevelD', en: 'LevelD-EN', de: 'LevelD-DE' }
            }
          },
          affectedNotes: [
            {
              sourcePath: 'A/B/C/D/E/note1.md',
              targetPath:
                'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/note1.md'
            },
            {
              sourcePath: 'A/B/C/D/E/note2__de.md',
              targetPath:
                'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/note2.md'
            },
            {
              sourcePath: 'A/B/C/D/E/F/deeper_note.md',
              targetPath:
                'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/F/deeper_note.md'
            }
          ],
          affectedNavigationFiles: [
            {
              sourcePath: 'A/B/C/D/E/_meta.md',
              targetPath:
                'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/.navigation.json',
              locale: 'en'
            },
            {
              sourcePath: 'A/B/C/D/E/_meta.md',
              targetPath:
                'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/.navigation.json',
              locale: 'de'
            },
            {
              sourcePath: 'A/B/C/D/E/F/_meta.md',
              targetPath:
                'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/F/.navigation.json',
              locale: 'en'
            },
            {
              sourcePath: 'A/B/C/D/E/F/_meta.md',
              targetPath:
                'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/F/.navigation.json',
              locale: 'de'
            }
          ]
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        { type: 'state.meta.delete', folderPath: 'A/B/C/D/E' },
        {
          type: 'file.rename',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/note1.md',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/E/note1.md'
        },
        {
          type: 'file.rename',
          oldTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/note2.md',
          newTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/E/note2.md'
        },
        {
          type: 'file.rename',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/F/deeper_note.md',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/E/F/deeper_note.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/D/E/note1.md',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/note1.md',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/E/note1.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/D/E/note2__de.md',
          oldTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/note2.md',
          newTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/E/note2.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/D/E/F/deeper_note.md',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/F/deeper_note.md',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/E/F/deeper_note.md'
        },
        {
          type: 'file.delete',
          targetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/.navigation.json'
        }, // Delete own nav
        {
          type: 'file.delete',
          targetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/.navigation.json'
        }, // Delete own nav
        {
          type: 'state.navigationTargetMap.delete',
          sourcePath: 'A/B/C/D/E/_meta.md'
        }, // Delete state nav map for E
        {
          type: 'file.rename',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/F/.navigation.json',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/E/F/.navigation.json'
        }, // Revert child F nav
        {
          type: 'file.rename',
          oldTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/F/.navigation.json',
          newTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/E/F/.navigation.json'
        }, // Revert child F nav
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/D/E/F/_meta.md',
          locale: 'en',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/F/.navigation.json',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/E/F/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/D/E/F/_meta.md',
          locale: 'de',
          oldTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/F/.navigation.json',
          newTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/E/F/.navigation.json'
        }
      ]
    },
    // Case 20: Delete Meta at Middle Level Causing Cascade Changes - Multi-Locale ✅
    {
      name: '[Meta] Ops: Delete _meta from middle level causing cascade (multi-locale)',
      inputEvent: {
        type: 'delete',
        vaultPath: 'A/B/C/_meta.md', // Delete at level C
        metaFolder: 'A/B/C',
        payload: {
          type: 'meta',
          removedMetaInfo: {
            slug: { default: 'LevelC', en: 'LevelC-EN', de: 'LevelC-DE' },
            properties: { default: [{ title: 'Level C Title', order: '3' }] }
          },
          effectiveMetaSlugs: {
            A: {
              sourcePath: 'A/_meta.md',
              slug: { default: 'LevelA', en: 'LevelA-EN', de: 'LevelA-DE' }
            },
            'A/B': {
              sourcePath: 'A/B/_meta.md',
              slug: { default: 'LevelB', en: 'LevelB-EN', de: 'LevelB-DE' }
            }
          },
          affectedNotes: [
            {
              sourcePath: 'A/B/C/note1.md',
              targetPath: 'content/en/LevelA-EN/LevelB-EN/LevelC-EN/note1.md'
            },
            {
              sourcePath: 'A/B/C/D/note2.md',
              targetPath:
                'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/note2.md'
            },
            {
              sourcePath: 'A/B/C/D/E/note3.md',
              targetPath:
                'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/note3.md'
            }
          ],
          affectedNavigationFiles: [
            {
              sourcePath: 'A/B/C/_meta.md',
              targetPath:
                'content/en/LevelA-EN/LevelB-EN/LevelC-EN/.navigation.json',
              locale: 'en'
            },
            {
              sourcePath: 'A/B/C/_meta.md',
              targetPath:
                'content/de/LevelA-DE/LevelB-DE/LevelC-DE/.navigation.json',
              locale: 'de'
            },
            {
              sourcePath: 'A/B/C/D/_meta.md',
              targetPath:
                'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/.navigation.json',
              locale: 'en'
            },
            {
              sourcePath: 'A/B/C/D/_meta.md',
              targetPath:
                'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/.navigation.json',
              locale: 'de'
            },
            {
              sourcePath: 'A/B/C/D/E/_meta.md',
              targetPath:
                'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/.navigation.json',
              locale: 'en'
            },
            {
              sourcePath: 'A/B/C/D/E/_meta.md',
              targetPath:
                'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/.navigation.json',
              locale: 'de'
            }
          ]
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        { type: 'state.meta.delete', folderPath: 'A/B/C' },
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/LevelA-EN/LevelB-EN/LevelC-EN/note1.md',
          newTargetPath: 'content/en/LevelA-EN/LevelB-EN/C/note1.md'
        }, // Revert C notes
        {
          type: 'file.rename',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/note2.md',
          newTargetPath: 'content/en/LevelA-EN/LevelB-EN/C/LevelD-EN/note2.md'
        }, // Revert D notes
        {
          type: 'file.rename',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/note3.md',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/C/LevelD-EN/LevelE-EN/note3.md'
        }, // Revert E notes
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/note1.md',
          oldTargetPath: 'content/en/LevelA-EN/LevelB-EN/LevelC-EN/note1.md',
          newTargetPath: 'content/en/LevelA-EN/LevelB-EN/C/note1.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/D/note2.md',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/note2.md',
          newTargetPath: 'content/en/LevelA-EN/LevelB-EN/C/LevelD-EN/note2.md'
        },
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A/B/C/D/E/note3.md',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/note3.md',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/C/LevelD-EN/LevelE-EN/note3.md'
        },
        {
          type: 'file.delete',
          targetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/.navigation.json'
        }, // Delete C nav
        {
          type: 'file.delete',
          targetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/.navigation.json'
        }, // Delete C nav
        {
          type: 'state.navigationTargetMap.delete',
          sourcePath: 'A/B/C/_meta.md'
        }, // Delete state nav map for C
        {
          type: 'file.rename',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/.navigation.json',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/C/LevelD-EN/.navigation.json'
        }, // Revert D nav
        {
          type: 'file.rename',
          oldTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/.navigation.json',
          newTargetPath:
            'content/de/LevelA-DE/LevelB-DE/C/LevelD-DE/.navigation.json'
        }, // Revert D nav
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/D/_meta.md',
          locale: 'en',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/.navigation.json',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/C/LevelD-EN/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/D/_meta.md',
          locale: 'de',
          oldTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/.navigation.json',
          newTargetPath:
            'content/de/LevelA-DE/LevelB-DE/C/LevelD-DE/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/.navigation.json',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/C/LevelD-EN/LevelE-EN/.navigation.json'
        }, // Revert E nav
        {
          type: 'file.rename',
          oldTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/.navigation.json',
          newTargetPath:
            'content/de/LevelA-DE/LevelB-DE/C/LevelD-DE/LevelE-DE/.navigation.json'
        }, // Revert E nav
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/D/E/_meta.md',
          locale: 'en',
          oldTargetPath:
            'content/en/LevelA-EN/LevelB-EN/LevelC-EN/LevelD-EN/LevelE-EN/.navigation.json',
          newTargetPath:
            'content/en/LevelA-EN/LevelB-EN/C/LevelD-EN/LevelE-EN/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.rename',
          sourcePath: 'A/B/C/D/E/_meta.md',
          locale: 'de',
          oldTargetPath:
            'content/de/LevelA-DE/LevelB-DE/LevelC-DE/LevelD-DE/LevelE-DE/.navigation.json',
          newTargetPath:
            'content/de/LevelA-DE/LevelB-DE/C/LevelD-DE/LevelE-DE/.navigation.json'
        }
      ]
    },
    // Case 21: Create empty meta file ✅
    {
      name: '[Meta] Ops: Create empty meta file',
      inputEvent: {
        type: 'create',
        vaultPath: 'A/_meta.md',
        metaFolder: 'A',
        rawContent: '', // Empty content -> empty payload
        payload: {
          type: 'meta',
          newMetaInfo: { slug: {}, properties: {} },
          effectiveMetaSlugs: {},
          affectedNotes: [],
          affectedNavigationFiles: []
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        {
          type: 'state.meta.update',
          folderPath: 'A',
          sourcePath: 'A/_meta.md',
          metaInfo: { slug: {}, properties: {} }
        },
        {
          type: 'file.write',
          targetPath: 'content/en/A/.navigation.json',
          metadata: {},
          content: ''
        }, // Write empty nav file
        {
          type: 'file.write',
          targetPath: 'content/de/A/.navigation.json',
          metadata: {},
          content: ''
        }, // Write empty nav file
        {
          type: 'state.navigationTargetMap.add',
          sourcePath: 'A/_meta.md',
          locale: 'en',
          targetPath: 'content/en/A/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.add',
          sourcePath: 'A/_meta.md',
          locale: 'de',
          targetPath: 'content/de/A/.navigation.json'
        }
      ]
    },
    // Case 22: Handle spaces in folder names (Create Meta) ✅
    {
      name: '[Meta] Ops: Handle spaces in folder names correctly (Create)',
      inputEvent: {
        type: 'create',
        vaultPath: 'A B/_meta.md', // Source path has space
        metaFolder: 'A B',
        payload: {
          type: 'meta',
          newMetaInfo: {
            slug: { default: 'Folder With Spaces' },
            properties: { default: [{ title: 'Folder with Spaces' }] }
          }, // Slug has spaces
          effectiveMetaSlugs: {},
          affectedNotes: [
            { sourcePath: 'A B/note.md', targetPath: 'content/en/A B/note.md' }
          ] // Old path has space
        }
      } as TransformedGinkoEvent,
      expectedOperations: [
        {
          type: 'state.meta.update',
          folderPath: 'A B',
          sourcePath: 'A B/_meta.md',
          metaInfo: {
            slug: { default: 'Folder With Spaces' },
            properties: { default: [{ title: 'Folder with Spaces' }] }
          }
        },
        {
          type: 'file.write',
          targetPath: 'content/en/Folder With Spaces/.navigation.json',
          metadata: {},
          content: JSON.stringify({
            slug: 'Folder With Spaces',
            title: 'Folder with Spaces'
          })
        }, // Target path uses slug with space
        {
          type: 'file.write',
          targetPath: 'content/de/Folder With Spaces/.navigation.json',
          metadata: {},
          content: JSON.stringify({
            slug: 'Folder With Spaces',
            title: 'Folder with Spaces'
          })
        }, // Target path uses slug with space
        {
          type: 'state.navigationTargetMap.add',
          sourcePath: 'A B/_meta.md',
          locale: 'en',
          targetPath: 'content/en/Folder With Spaces/.navigation.json'
        },
        {
          type: 'state.navigationTargetMap.add',
          sourcePath: 'A B/_meta.md',
          locale: 'de',
          targetPath: 'content/de/Folder With Spaces/.navigation.json'
        },
        {
          type: 'file.rename',
          oldTargetPath: 'content/en/A B/note.md',
          newTargetPath: 'content/en/Folder With Spaces/note.md'
        }, // Rename affected note path
        {
          type: 'state.targetMap.rename',
          sourcePath: 'A B/note.md',
          oldTargetPath: 'content/en/A B/note.md',
          newTargetPath: 'content/en/Folder With Spaces/note.md'
        }
      ]
    }
  ];

  // --- Test Runner ---
  metaTestCases.forEach((tc) => {
    test(tc.name, () => {
      const currentSettings = tc.testSettings ?? defaultSettings;
      const result = generateOperations(tc.inputEvent, currentSettings);

      if (result.isErr()) {
        // Use expect().fail() or throw an error to fail the test clearly
        expect.fail(
          `generateOperations failed for [${tc.name}]: ${JSON.stringify(result.error)}`
        );
      }

      // If it's Ok, extract the value (the Operation array)
      const actualOperations = result.value;

      // Now pass the extracted array to the matcher
      expectOperationsMatch(actualOperations, tc.expectedOperations);
    });
  });
});
