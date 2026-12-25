// src/frameworks/ginko/modifiers/__tests__/nuxtui-steps.test.ts
import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
// Import the type
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { nuxtUIStepsModifier } from '../nuxtui-steps-modifier';

// Helper function to trim but keep internal whitespace
function trimTemplate(str: string): string {
  return str.trim();
}

// We have only note, tip, warning, caution
const nuxtStepsTestCases: ModifierTestCase[] = [
  {
    // This is the primary transformation NuxtUIStepsModifier should handle
    name: 'nuxt steps with dash elements to markdown headings',
    input: {
      '01': '::nuxtui-steps{level="3"}', // Keep properties
      '02': '--step Step 1',
      '03': 'Step 1 content',
      '04': '--step Step 2',
      '05': 'Step 2 content',
      '06': '--step Step 3',
      '07': 'Step 3 content',
      '08': '::'
    },
    expected: {
      '01': '::steps{level="3"}', // Expect properties to be preserved
      '02': '### Step 1',
      '03': 'Step 1 content',
      '04': '### Step 2',
      '05': 'Step 2 content',
      '06': '### Step 3',
      '07': 'Step 3 content',
      '08': '::'
    }
  },
  {
    // This is the primary transformation NuxtUIStepsModifier should handle
    name: 'nuxt steps with dash elements to markdown headings',
    input: {
      '01': '::nuxtui-steps{level="4"}', // Keep properties
      '02': '--step Step 1',
      '03': 'Step 1 content',
      '04': '--step Step 2',
      '05': 'Step 2 content',
      '06': '--step Step 3',
      '07': 'Step 3 content',
      '08': '::'
    },
    expected: {
      '01': '::steps{level="4"}',
      '02': '#### Step 1',
      '03': 'Step 1 content',
      '04': '#### Step 2',
      '05': 'Step 2 content',
      '06': '#### Step 3',
      '07': 'Step 3 content',
      '08': '::'
    }
  },
  {
    // Test default heading level (should be 3)
    name: 'nuxt steps with default heading level (no level property)',
    input: {
      '01': '::nuxtui-steps',
      '02': '--step First Step',
      '03': 'Content 1',
      '04': '--step Second Step',
      '05': 'Content 2',
      '06': '::'
    },
    expected: {
      '01': '::steps',
      '02': '### First Step',
      '03': 'Content 1',
      '04': '### Second Step',
      '05': 'Content 2',
      '06': '::'
    }
  },
  {
    // Test invalid level property (non-numeric)
    name: 'nuxt steps with invalid level property (non-numeric)',
    input: {
      '01': '::nuxtui-steps{level="abc"}',
      '02': '--step Step A',
      '03': 'Content A',
      '04': '::'
    },
    expected: {
      '01': '::steps{level="abc"}', // Property preserved
      '02': '### Step A', // Defaults to level 3
      '03': 'Content A',
      '04': '::'
    }
  },
  {
    // Test invalid level property (zero)
    name: 'nuxt steps with invalid level property (zero)',
    input: {
      '01': '::nuxtui-steps{level="0"}',
      '02': '--step Step B',
      '03': 'Content B',
      '04': '::'
    },
    expected: {
      '01': '::steps{level="0"}', // Property preserved
      '02': '### Step B', // Defaults to level 3
      '03': 'Content B',
      '04': '::'
    }
  },
  {
    // Test case with no --step elements (should just rename the block)
    name: 'nuxt steps block with no --step elements',
    input: {
      '01': '::nuxtui-steps{level="2"}',
      '02': 'Some introductory text.',
      '03': '### Already a heading',
      '04': 'More content.',
      '05': '::'
    },
    expected: {
      // Modifier should rename but not change content if no --step found
      '01': '::steps{level="2"}',
      '02': 'Some introductory text.',
      '03': '### Already a heading',
      '04': 'More content.',
      '05': '::'
    }
  },
  {
    // Test case with empty step labels
    name: 'nuxt steps with empty step labels',
    input: {
      '01': '::nuxtui-steps{level="5"}',
      '02': '--step ',
      '03': 'Content for empty step 1',
      '04': '--step',
      '05': 'Content for empty step 2',
      '06': '::'
    },
    expected: {
      '01': '::steps{level="5"}',
      '02': '#####', // Just the hashes
      '03': 'Content for empty step 1',
      '04': '#####', // Just the hashes
      '05': 'Content for empty step 2',
      '06': '::'
    }
  },
  {
    // Test empty block
    name: 'empty nuxt steps block',
    input: {
      '01': '::nuxtui-steps{attr="val"}',
      '02': '::'
    },
    expected: {
      '01': '::steps{attr="val"}', // Renamed, property preserved
      '02': '::'
    }
  }
];

// Now we can use the real test runner
// Use the new modifier
runModifierTests(
  'NuxtUI Steps Modifier',
  [nuxtUIStepsModifier],
  nuxtStepsTestCases
);
