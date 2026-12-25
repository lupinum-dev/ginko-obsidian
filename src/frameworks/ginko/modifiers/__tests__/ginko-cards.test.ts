// src/frameworks/ginko/modifiers/__tests__/ginko-callout.test.ts
import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
// Import the type
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { cardModifier } from '../card-modifier';

// Helper function to trim but keep internal whitespace
function trimTemplate(str: string): string {
  return str.trim();
}

const calloutTestCases: ModifierTestCase[] = [
  {
    name: 'basic cards with icons',
    input: {
      '01': '::cards',
      '02': '--card(icon="ph-minus") Card Title 1',
      '03': 'Card content 1',
      '04': '--card(icon="ph-plus") Card Title 2',
      '05': 'Card content 2',
      '06': '::'
    },
    expected: {
      '01': '::ginko-cards',
      '02': ':::ginko-card{icon="ph-minus" title="Card Title 1"}',
      '03': 'Card content 1',
      '04': ':::',
      '05': ':::ginko-card{icon="ph-plus" title="Card Title 2"}',
      '06': 'Card content 2',
      '07': ':::',
      '08': '::'
    }
  },
  {
    name: 'cards without icons',
    input: {
      '01': '::cards',
      '02': '--card Card A',
      '03': 'Content A',
      '04': '--card Card B',
      '05': 'Content B',
      '06': '::'
    },
    expected: {
      '01': '::ginko-cards',
      '02': ':::ginko-card{title="Card A"}',
      '03': 'Content A',
      '04': ':::',
      '05': ':::ginko-card{title="Card B"}',
      '06': 'Content B',
      '07': ':::',
      '08': '::'
    }
  },
  {
    name: 'cards with multiple properties and multi-line content',
    input: {
      '01': '::cards{class="custom-deck" columns=3}',
      '02': '--card(icon="ph-star" color="primary") Featured Card',
      '03': 'Line 1',
      '04': 'Line 2',
      '05': '--card(icon="ph-heart") Another Card',
      '06': 'Only one line',
      '07': '::'
    },
    expected: {
      '01': '::ginko-cards{class="custom-deck" columns="3"}',
      '02': ':::ginko-card{icon="ph-star" color="primary" title="Featured Card"}',
      '03': 'Line 1',
      '04': 'Line 2',
      '05': ':::',
      '06': ':::ginko-card{icon="ph-heart" title="Another Card"}',
      '07': 'Only one line',
      '08': ':::',
      '09': '::'
    }
  },
  {
    name: 'empty cards block',
    input: {
      '01': '::cards',
      '02': '::'
    },
    expected: {
      '01': '::ginko-cards',
      '02': '::'
    }
  },
  {
    name: 'cards block with ignored non-card content',
    input: {
      '01': '::cards',
      '02': 'Some introductory text - should be ignored by modifier.',
      '03': '--card Card 1',
      '04': 'Content 1',
      '05': 'Some text between cards - should be ignored by modifier.',
      '06': '--card Card 2',
      '07': 'Content 2',
      '08': '::'
    },
    expected: {
      '01': '::ginko-cards',
      // Note: Modifier ignores non--card elements at the top level,
      // but text between cards becomes content of the preceding card.
      '02': ':::ginko-card{title="Card 1"}',
      '03': 'Content 1',
      '04': 'Some text between cards - should be ignored by modifier.',
      '05': ':::',
      '06': ':::ginko-card{title="Card 2"}',
      '07': 'Content 2',
      '08': ':::',
      '09': '::'
    }
  },
  {
    name: 'ginko card with link',
    input: {
      '01': '::cards',
      '02': '--card(icon="ph-link") Link Card',
      '03': '[Nuxt UI Pro](https://ui.nuxt.com/pro)',
      '04': 'Other content.',
      '05': '::'
    },
    expected: {
      '01': '::ginko-cards',
      '02': ':::ginko-card{icon="ph-link" title="Link Card" to="https://ui.nuxt.com/pro"}',
      '03': 'Other content.',
      '04': ':::',
      '05': '::'
    }
  }
];

// Now we can use the real test runner
// Explicitly cast to satisfy the type checker
runModifierTests(
  'Ginko Cards Modifier',
  [cardModifier],
  calloutTestCases as ModifierTestCase[]
);
