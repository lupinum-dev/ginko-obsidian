import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { tabsModifier } from '../tabs-modifier';

const tabsTestCases: ModifierTestCase[] = [
  {
    name: 'basic tabs block',
    input: {
      '01': '::tabs',
      '02': '--tab Label 1',
      '03': 'Content 1',
      '04': '--tab(icon="server") Label 2',
      '05': 'Content 2',
      '06': '::'
    },
    expected: {
      '01': '::ginko-tabs',
      '02': ':::ginko-tab{label="Label 1"}',
      '03': 'Content 1',
      '04': ':::',
      '05': ':::ginko-tab{icon="server" label="Label 2"}',
      '06': 'Content 2',
      '07': ':::',
      '08': '::'
    }
  },
  {
    name: 'preserve tabs properties',
    input: {
      '01': '::tabs(type="code")',
      '02': '--tab Label 1',
      '03': 'Content 1',
      '04': '::'
    },
    expected: {
      '01': '::ginko-tabs{type="code"}',
      '02': ':::ginko-tab{label="Label 1"}',
      '03': 'Content 1',
      '04': ':::',
      '05': '::'
    }
  },
  {
    name: 'tab without label (uses properties only)',
    input: {
      '01': '::tabs',
      '02': '--tab(icon="server")',
      '03': 'Content 1',
      '04': '::'
    },
    expected: {
      '01': '::ginko-tabs',
      '02': ':::ginko-tab{icon="server"}',
      '03': 'Content 1',
      '04': ':::',
      '05': '::'
    }
  },
  {
    name: 'tabs with complex content',
    input: {
      '01': '::tabs',
      '02': '--tab First Tab',
      '03': 'Some **bold** text.',
      '04': '`inline code`',
      '05': '--tab Second Tab',
      '06': '- A list item',
      '07': '- Another item',
      '08': '::'
    },
    expected: {
      '01': '::ginko-tabs',
      '02': ':::ginko-tab{label="First Tab"}',
      '03': 'Some **bold** text.',
      '04': '`inline code`',
      '05': ':::',
      '06': ':::ginko-tab{label="Second Tab"}',
      '07': '- A list item',
      '08': '- Another item',
      '09': ':::',
      '10': '::'
    }
  }
];

runModifierTests('Tabs Modifier', [tabsModifier], tabsTestCases);
