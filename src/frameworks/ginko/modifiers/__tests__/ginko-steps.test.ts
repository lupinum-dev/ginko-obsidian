import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { stepsModifier } from '../steps-modifier';

const stepsTestCases: ModifierTestCase[] = [
  {
    name: 'basic steps block',
    input: {
      '01': '::steps',
      '02': '--step Step 1',
      '03': 'Content of Step 1',
      '04': '--step Step 2',
      '05': 'Content of Step 2',
      '06': '::'
    },
    expected: {
      '01': '::ginko-steps',
      '02': ':::ginko-step{label="Step 1"}',
      '03': 'Content of Step 1',
      '04': ':::',
      '05': ':::ginko-step{label="Step 2"}',
      '06': 'Content of Step 2',
      '07': ':::',
      '08': '::'
    }
  },
  {
    name: 'preserve steps properties',
    input: {
      '01': '::steps(level="h3")',
      '02': '--step Step 1',
      '03': 'Content of Step 1',
      '04': '::'
    },
    expected: {
      '01': '::ginko-steps{level="h3"}',
      '02': ':::ginko-step{label="Step 1"}',
      '03': 'Content of Step 1',
      '04': ':::',
      '05': '::'
    }
  },
  {
    name: 'steps with additional properties',
    input: {
      '01': '::steps',
      '02': '--step(icon="check") Step 1',
      '03': 'Content of Step 1',
      '04': '::'
    },
    expected: {
      '01': '::ginko-steps',
      '02': ':::ginko-step{icon="check" label="Step 1"}',
      '03': 'Content of Step 1',
      '04': ':::',
      '05': '::'
    }
  },
  {
    name: 'steps with complex content',
    input: {
      '01': '::steps',
      '02': '--step Step 1',
      '03': 'First paragraph',
      '04': '',
      '05': 'Second paragraph with `code`',
      '06': '--step Step 2',
      '07': 'Content of Step 2',
      '08': '::'
    },
    expected: {
      '01': '::ginko-steps',
      '02': ':::ginko-step{label="Step 1"}',
      '03': 'First paragraph',
      '04': '',
      '05': 'Second paragraph with `code`',
      '06': ':::',
      '07': ':::ginko-step{label="Step 2"}',
      '08': 'Content of Step 2',
      '09': ':::',
      '10': '::'
    }
  },
  {
    name: 'steps with in fenced code block - 4 backticks',
    input: {
      '00': '````markdown',
      '01': '::steps',
      '02': '--step(icon="file-text") Create your configuration file',
      '03': 'Create a new file named `config.json` with the following structure:',
      '04': '```json',
      '05': '{',
      '06': '  "apiKey": "your-key-here",',
      '07': '  "endpoint": "https://api.example.com"',
      '08': '}',
      '09': '	```',
      '10': '--step(icon="terminal") Run the installation command',
      '11': 'Execute the following in your terminal:',
      '12': '```bash',
      '13': 'npm install @ginko/client',
      '14': '```',
      '15': '--step(icon="check") Verify your installation',
      '16': 'Run the verification command to ensure everything is working correctly:',
      '17': '```bash',
      '18': 'ginko verify --config ./config.json',
      '19': '```',
      '20': '::',
      '21': '````'
    },
    expected: {
      '00': '````markdown',
      '01': '::steps',
      '02': '--step(icon="file-text") Create your configuration file',
      '03': 'Create a new file named `config.json` with the following structure:',
      '04': '```json',
      '05': '{',
      '06': '  "apiKey": "your-key-here",',
      '07': '  "endpoint": "https://api.example.com"',
      '08': '}',
      '09': '	```',
      '10': '--step(icon="terminal") Run the installation command',
      '11': 'Execute the following in your terminal:',
      '12': '```bash',
      '13': 'npm install @ginko/client',
      '14': '```',
      '15': '--step(icon="check") Verify your installation',
      '16': 'Run the verification command to ensure everything is working correctly:',
      '17': '```bash',
      '18': 'ginko verify --config ./config.json',
      '19': '```',
      '20': '::',
      '21': '````'
    }
  }
];

runModifierTests('Steps Modifier', [stepsModifier], stepsTestCases);
