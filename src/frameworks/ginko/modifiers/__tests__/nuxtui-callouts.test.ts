// src/frameworks/ginko/modifiers/__tests__/nuxtui-callout.test.ts
import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
// Import the type
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { nuxtUICalloutModifier } from '../nuxtui-callout-modifier';

// Helper function to trim but keep internal whitespace
function trimTemplate(str: string): string {
  return str.trim();
}

// We have only note, tip, warning, caution
const calloutTestCases: ModifierTestCase[] = [
  {
    name: 'nuxt note callout',
    input: {
      '01': '::nuxtui-note',
      '02': 'Simple content',
      '03': '::'
    },
    expected: {
      '01': '::note',
      '02': 'Simple content',
      '03': '::'
    }
  },
  {
    name: 'nuxt tip callout',
    input: {
      '01': '::nuxtui-tip',
      '02': 'Simple content',
      '03': '::'
    },
    expected: {
      '01': '::tip',
      '02': 'Simple content',
      '03': '::'
    }
  },
  {
    name: 'nuxt warning callout',
    input: {
      '01': '::nuxtui-warning',
      '02': 'Simple content',
      '03': '::'
    },
    expected: {
      '01': '::warning',
      '02': 'Simple content',
      '03': '::'
    }
  },
  {
    name: 'nuxt caution callout',
    input: {
      '01': '::nuxtui-caution',
      '02': 'Simple content',
      '03': '::'
    },
    expected: {
      '01': '::caution',
      '02': 'Simple content',
      '03': '::'
    }
  }
];

// Now we can use the real test runner
// Use the new modifier
runModifierTests(
  'NuxtUI Callout Modifier',
  [nuxtUICalloutModifier],
  calloutTestCases
);
