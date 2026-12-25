import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { nuxtUIAccordionModifier } from '../nuxtui-accordion';

const accordionTestCases: ModifierTestCase[] = [
  {
    name: 'single accordion item',
    input: {
      '01': '::nuxtui-accordion(type="single")',
      '02': '--accord(icon="plus") Center',
      '03': 'Text here',
      '04': '::'
    },
    expected: {
      '01': '::accordion{type="single"}',
      '02': ':::accordion-item{icon="plus" label="Center"}',
      '03': 'Text here',
      '04': ':::',
      '05': '::'
    }
  },
  {
    name: 'multiple accordion items',
    input: {
      '01': '::nuxtui-accordion(type="multiple")',
      '02': '--accord(icon="user") User Settings',
      '03': 'User content here',
      '04': '--accord(icon="settings") System Settings',
      '05': 'System content here',
      '06': '--accord(icon="help") Help',
      '07': 'Help content here',
      '08': '::'
    },
    expected: {
      '01': '::accordion{type="multiple"}',
      '02': ':::accordion-item{icon="user" label="User Settings"}',
      '03': 'User content here',
      '04': ':::',
      '05': ':::accordion-item{icon="settings" label="System Settings"}',
      '06': 'System content here',
      '07': ':::',
      '08': ':::accordion-item{icon="help" label="Help"}',
      '09': 'Help content here',
      '10': ':::',
      '11': '::'
    }
  }
];

runModifierTests(
  'NuxtUI Accordion Modifier',
  [nuxtUIAccordionModifier],
  accordionTestCases
);
