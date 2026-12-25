import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
// Import the type
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { beforeAfterModifier } from '../before-after-modifier';

const beforeAfterTestCases: ModifierTestCase[] = [
  {
    name: 'basic before-after',
    input: {
      '01': '::before-after(show-labels)',
      '02': '![My Image](image.jpg){width=800 height=600}',
      '03': '![My Image](image.jpg){width=800 height=600}',
      '04': '::'
    },
    expected: {
      '01': '::ginko-before-after',
      '02': '---',
      '03': 'src1: /image.jpg',
      '04': 'src2: /image.jpg',
      // Take from first image
      '05': 'width1: 800',
      '06': 'height1: 600',
      '07': 'width2: 800',
      '08': 'height2: 600',
      '09': 'show-labels: true',
      '10': '---',
      '11': '::'
    }
  },
  {
    name: 'before-after with different sized images',
    input: {
      '01': '::before-after',
      '02': '![Original](original.jpg){width=1920 height=1080}',
      '03': '![Enhanced](enhanced.jpg){width=800 height=600}',
      '04': '::'
    },
    expected: {
      '01': '::ginko-before-after',
      '02': '---',
      '03': 'src1: /original.jpg',
      '04': 'src2: /enhanced.jpg',
      // Takes dimensions from first image only
      '05': 'width1: 1920',
      '06': 'height1: 1080',
      '07': 'width2: 800',
      '08': 'height2: 600',
      '09': '---',
      '10': '::'
    }
  },
];

// Now we can use the real test runner
// Explicitly cast to satisfy the type checker
runModifierTests(
  'Ginko Before-After Modifier',
  [beforeAfterModifier],
  beforeAfterTestCases as ModifierTestCase[]
);
