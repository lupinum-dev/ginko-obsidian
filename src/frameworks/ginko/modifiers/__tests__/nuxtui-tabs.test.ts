import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { nuxtUITabsModifier } from '../nuxtui-tabs-modifier';

const nuxtTabsTestCases: ModifierTestCase[] = [
  {
    name: 'basic nuxt tab',
    input: {
      '01': '::nuxtui-tabs',
      '02': '--tab(prop="tab1") Tab 1',
      '03': 'Tab 1 content',
      '04': '::'
    },
    expected: {
      '01': '::tabs',
      '02': ':::tab{prop="tab1" label="Tab 1"}',
      '03': 'Tab 1 content',
      '04': ':::',
      '05': '::'
    }
  },
  {
    name: 'multiple nuxt tabs',
    input: {
      '01': '::nuxtui-tabs{class="my-tabs"}',
      '02': '--tab(key="first") First',
      '03': 'Content for the first tab.',
      '04': '--tab(key="second") Second Tab',
      '05': 'Content for the second tab.',
      '06': '::'
    },
    expected: {
      '01': '::tabs{class="my-tabs"}',
      '02': ':::tab{key="first" label="First"}',
      '03': 'Content for the first tab.',
      '04': ':::',
      '05': ':::tab{key="second" label="Second Tab"}',
      '06': 'Content for the second tab.',
      '07': ':::',
      '08': '::'
    }
  },
  {
    name: 'empty nuxt tabs block',
    input: {
      '01': '::nuxtui-tabs',
      '02': '::'
    },
    expected: {
      '01': '::tabs',
      '02': '::'
    }
  },
  {
    name: 'nuxt tab with no label',
    input: {
      '01': '::nuxtui-tabs',
      '02': '--tab(key="no-label")',
      '03': 'Content for tab without explicit label.',
      '04': '::'
    },
    expected: {
      '01': '::tabs',
      '02': ':::tab{key="no-label"}',
      '03': 'Content for tab without explicit label.',
      '04': ':::',
      '05': '::'
    }
  },
  {
    name: 'nuxt tab with multiple content nodes',
    input: {
      '01': '::nuxtui-tabs',
      '02': '--tab MultiContent',
      '03': 'Line 1.',
      '04': '',
      '05': 'Line 3 with `inline code`.',
      '06': '::'
    },
    expected: {
      '01': '::tabs',
      '02': ':::tab{label="MultiContent"}',
      '03': 'Line 1.',
      '04': '',
      '05': 'Line 3 with `inline code`.',
      '06': ':::',
      '07': '::'
    }
  }
];

runModifierTests(
  'NuxtUI Tabs Modifier',
  [nuxtUITabsModifier],
  nuxtTabsTestCases
);
