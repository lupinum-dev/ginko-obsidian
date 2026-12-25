import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { nuxtUIFieldModifier } from '../nuxtui-field';

const fieldTestCases: ModifierTestCase[] = [
  {
    name: 'basic form field group',
    input: {
      '01': '::nuxtui-fields',
      '02': '--field(label="Name")',
      '03': 'Enter your full name',
      '04': '::'
    },
    expected: {
      '01': '::field-group',
      '02': ':::field{label="Name"}',
      '03': 'Enter your full name',
      '04': ':::',
      '05': '::'
    }
  },
  {
    name: 'multiple fields in group',
    input: {
      '01': '::nuxtui-fields',
      '02': '--field(label="Email" type="email" required)',
      '03': 'Your email address.',
      '04': 'Test',
      '05': '--field(label="Password" type="password" required)',
      '06': 'Choose a strong password.',
      '07': '::'
    },
    expected: {
      '01': '::field-group',
      '02': ':::field{label="Email" type="email" required}',
      '03': 'Your email address.',
      '04': 'Test',
      '05': ':::',
      '06': ':::field{label="Password" type="password" required}',
      '07': 'Choose a strong password.',
      '08': ':::',
      '09': '::'
    }
  },
  {
    name: 'field group with properties',
    input: {
      '01': '::nuxtui-fields{orientation="horizontal" class="my-group"}',
      '02': '--field(label="Username")',
      '03': 'Your public username',
      '04': '::'
    },
    expected: {
      '01': '::field-group{orientation="horizontal" class="my-group"}',
      '02': ':::field{label="Username"}',
      '03': 'Your public username',
      '04': ':::',
      '05': '::'
    }
  },
  {
    name: 'field with multi-line content',
    input: {
      '01': '::nuxtui-fields',
      '02': '--field(label="Bio" type="textarea")',
      '03': 'Tell us about yourself.',
      '04': 'Line 2.',
      '05': 'Line 3.',
      '06': '::'
    },
    expected: {
      '01': '::field-group',
      '02': ':::field{label="Bio" type="textarea"}',
      '03': 'Tell us about yourself.',
      '04': 'Line 2.',
      '05': 'Line 3.',
      '06': ':::',
      '07': '::'
    }
  },
  {
    name: 'empty field group',
    input: {
      '01': '::nuxtui-fields',
      '02': '::'
    },
    expected: {
      '01': '::field-group',
      '02': '::'
    }
  }
];

runModifierTests(
  'NuxtUI Field Modifier',
  [nuxtUIFieldModifier],
  fieldTestCases
);
