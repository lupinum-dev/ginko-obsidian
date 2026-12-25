// src/frameworks/ginko/modifiers/__tests__/nuxtui-cards.test.ts
import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { nuxtUICardModifier } from '../nuxtui-card-modifier';

const nuxtCardTestCases: ModifierTestCase[] = [
  {
    name: 'basic nuxt cards with icons and links',
    input: {
      '01': '::nuxtui-cards',
      '02': '--card(icon="ph-minus" target="_blank") Card Title 1',
      '03': '[Link](https://github.com/nuxt-ui-pro/dashboard)',
      '04': 'Card content 1',
      '05': '--card(icon="ph-plus" target="_blank") Card Title 2',
      '06': '[Link](/test/test.md)',
      '07': 'Card content 2',
      '08': '::'
    },
    expected: {
      '01': '::card-group',
      '02': ':::card{icon="ph-minus" target="_blank" title="Card Title 1" to="https://github.com/nuxt-ui-pro/dashboard"}',
      '03': 'Card content 1',
      '04': ':::',
      '05': ':::card{icon="ph-plus" target="_blank" title="Card Title 2" to="/test/test.md"}',
      '06': 'Card content 2',
      '07': ':::',
      '08': '::'
    }
  },
  {
    name: 'nuxt card without link',
    input: {
      '01': '::nuxtui-cards',
      '02': '--card(icon="ph-star") No Link Card',
      '03': 'This card just has content.',
      '04': '::'
    },
    expected: {
      '01': '::card-group',
      '02': ':::card{icon="ph-star" title="No Link Card"}', // No 'to' property
      '03': 'This card just has content.',
      '04': ':::',
      '05': '::'
    }
  },
  {
    name: 'nuxt card with link not first',
    input: {
      '01': '::nuxtui-cards',
      '02': '--card(icon="ph-link") Link Not First',
      '03': 'Some text first.',
      '04': '[Link](should-be-ignored.com)',
      '05': '::'
    },
    expected: {
      '01': '::card-group',
      '02': ':::card{icon="ph-link" title="Link Not First"}', // No 'to' property
      '03': 'Some text first.',
      '04': '[Link](should-be-ignored.com)',
      '05': ':::',
      '06': '::'
    }
  },
  {
    name: 'nuxt card with link and text in same node',
    input: {
      '01': '::nuxtui-cards',
      '02': '--card Title',
      '03': '[Link](destination.html) rest of text',
      '04': '::'
    },
    expected: {
      '01': '::card-group',
      '02': ':::card{title="Title" to="destination.html"}',
      '03': 'rest of text',
      '04': ':::',
      '05': '::'
    }
  }
];

runModifierTests(
  'NuxtUI Card Modifier',
  [nuxtUICardModifier],
  nuxtCardTestCases
);
