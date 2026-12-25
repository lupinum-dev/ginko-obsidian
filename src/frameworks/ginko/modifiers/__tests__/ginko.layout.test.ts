import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { layoutModifier } from '../layout-modifier';

const layoutTestCases: ModifierTestCase[] = [
  {
    name: 'single column layout, no content',
    // 1 col -> type center
    input: {
      '01': '::layout',
      '02': '--col Center',
      '03': '::'
    },
    expected: {
      '01': '::ginko-layout{type="center" label="Center"}',
      '03': '::'
    }
  },
  {
    name: 'single column layout (col content)',
    input: {
      '01': '::layout',
      '02': '--col',
      '03': 'Center content',
      '04': '::'
    },
    expected: {
      '01': '::ginko-layout{type="center"}',
      '02': 'Center content',
      '03': '::'
    }
  },
  {
    name: 'two-column layout -> ginko-layout with columns',
    input: {
      '01': '::layout',
      '02': '--col First column',
      '03': '--col Second column',
      '04': '::'
    },
    expected: {
      '01': '::ginko-layout',
      '02': ':::ginko-column{label="First column"}',
      '03': ':::',
      '04': ':::ginko-column{label="Second column"}',
      '05': ':::',
      '06': '::'
    }
  },
  {
    name: 'two-column layout (col content)',
    input: {
      '01': '::layout',
      '02': '--col',
      '03': 'First column',
      '04': '--col',
      '05': 'Second column',
      '06': '::'
    },
    expected: {
      '01': '::ginko-layout',
      '02': ':::ginko-column',
      '03': 'First column',
      '04': ':::',
      '05': ':::ginko-column',
      '06': 'Second column',
      '07': ':::',
      '08': '::'
    }
  },
  {
    name: 'preserve layout properties',
    input: {
      '01': '::layout(type="border")',
      '02': '--col First column',
      '03': '--col Second column',
      '04': '::'
    },
    expected: {
      '01': '::ginko-layout{type="border"}',
      '02': ':::ginko-column{label="First column"}',
      '03': ':::',
      '04': ':::ginko-column{label="Second column"}',
      '05': ':::',
      '06': '::'
    }
  },
  {
    name: 'preserve column properties',
    input: {
      '01': '::layout',
      '02': '--col(size="lg") Label 1',
      '03': 'First column',
      '04': '--col Label 2',
      '05': 'Second column',
      '06': '::'
    },
    expected: {
      '01': '::ginko-layout',
      '02': ':::ginko-column{size="lg" label="Label 1"}',
      '03': 'First column',
      '04': ':::',
      '05': ':::ginko-column{label="Label 2"}',
      '06': 'Second column',
      '07': ':::',
      '08': '::'
    }
  },
  {
    name: 'handle complex content within columns',
    input: {
      '01': '::layout',
      '02': '--col',
      '03': '**First** column',
      '04': '`code` here',
      '05': '--col',
      '06': 'Second column',
      '07': '- list item',
      '08': '::'
    },
    expected: {
      '01': '::ginko-layout',
      '02': ':::ginko-column',
      '03': '**First** column',
      '04': '`code` here',
      '05': ':::',
      '06': ':::ginko-column',
      '07': 'Second column',
      '08': '- list item',
      '09': ':::',
      '10': '::'
    }
  }
];

runModifierTests('Layout Modifier', [layoutModifier], layoutTestCases);
