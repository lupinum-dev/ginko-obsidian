// src/frameworks/ginko/modifiers/__tests__/ginko-callout.test.ts
import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
// Import the type
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { calloutModifier } from '../callout-modifier';

// Helper function to trim but keep internal whitespace
function trimTemplate(str: string): string {
  return str.trim();
}

const calloutTestCases = [
  {
    name: 'basic note callout',
    input: {
      '01': '::note',
      '02': 'Simple content',
      '03': '::'
    },
    expected: {
      '01': '::ginko-callout{type="note"}',
      '02': 'Simple content',
      '03': '::'
    }
  },
  {
    name: 'collapsed warning with title',
    input: {
      '01': '::warning-',
      '02': '--title Important Warning',
      '03': 'Content here',
      '04': '::'
    },
    expected: {
      '01': '::ginko-callout{type="warning" collapsed title="Important Warning"}',
      '02': 'Content here',
      '03': '::'
    }
  },
  {
    name: 'callout with title from properties',
    input: {
      '01': '::info(title="Information")',
      '02': 'Useful info content',
      '03': '::'
    },
    expected: {
      '01': '::ginko-callout{type="info" title="Information"}',
      '02': 'Useful info content',
      '03': '::'
    }
  },
  {
    name: 'callout with complex content',
    input: {
      '01': '::tip',
      '02': 'This tip has `inline code` and a list:',
      '03': '- Item 1',
      '04': '- Item 2',
      '05': '::'
    },
    expected: {
      '01': '::ginko-callout{type="tip"}',
      '02': 'This tip has `inline code` and a list:',
      '03': '- Item 1',
      '04': '- Item 2',
      '05': '::'
    }
  },
  {
    name: 'callout keep empty lines',
    input: {
      '01': '::tip',
      '02': 'This tip has `inline code` and a list:',
      '03': '',
      '04': '',
      '05': '- Item 1',
      '06': '',
      '07': '- Item 2',
      '08': '::'
    },
    expected: {
      '01': '::ginko-callout{type="tip"}',
      '02': 'This tip has `inline code` and a list:',
      '03': '',
      '04': '',
      '05': '- Item 1',
      '06': '',
      '07': '- Item 2',
      '08': '::'
    }
  },
  {
    name: 'In codeblock',
    input: {
      '01': '```',
      '02': '::tip',
      '03': '- Item 1',
      '04': '- Item 2',
      '05': '::',
      '06': '```'
    },
    expected: {
      '01': '```',
      '02': '::tip',
      '03': '- Item 1',
      '04': '- Item 2',
      '05': '::',
      '06': '```'
    }
  },
  {
    name: 'In codeblock with text',
    input: {
      '01': 'test',
      '02': '',
      '03': '```md',
      '04': '',
      '05': '::tip',
      '06': '- Item 1',
      '07': '',
      '08': '- Item 2',
      '09': '',
      '10': '::',
      '11': '```',
      '12': '',
      '13': 'abc'
    },
    expected: {
      '01': 'test',
      '02': '',
      '03': '```md',
      '04': '',
      '05': '::tip',
      '06': '- Item 1',
      '07': '',
      '08': '- Item 2',
      '09': '',
      '10': '::',
      '11': '```',
      '12': '',
      '13': 'abc'
    }
  },
  // New test cases from documentation
  {
    name: 'info callout with markdown and image',
    input: {
      '01': '::info',
      '02': "Here's a callout block.",
      '03': 'It supports **Markdown**, ==highlighting==',
      '04': '![](lectures/Ginko/Callouts%20-%208b81bfc5+/_assets/Pasted%20image%2020250302110257.png)',
      '05': '::'
    },
    expected: {
      '01': '::ginko-callout{type="info"}',
      '02': "Here's a callout block.",
      '03': 'It supports **Markdown**, ==highlighting==',
      '04': '![](lectures/Ginko/Callouts%20-%208b81bfc5+/_assets/Pasted%20image%2020250302110257.png)',
      '05': '::'
    }
  },
  {
    name: 'info callout with --title',
    input: {
      '01': '::info',
      '02': '--title Custom Title for Your Callout',
      '03': "Here's a callout block with a title.",
      '04': '::'
    },
    expected: {
      '01': '::ginko-callout{type="info" title="Custom Title for Your Callout"}',
      '02': "Here's a callout block with a title.",
      '03': '::'
    }
  },
  {
    name: 'collapsible info callout',
    input: {
      '01': '::info-',
      '02': 'This callout can be collapsed.',
      '03': 'It supports **Markdown**, ==highlighting==',
      '04': '![](lectures/Ginko/Callouts%20-%208b81bfc5+/_assets/Pasted%20image%2020250302110257.png)',
      '05': '::'
    },
    expected: {
      '01': '::ginko-callout{type="info" collapsed}',
      '02': 'This callout can be collapsed.',
      '03': 'It supports **Markdown**, ==highlighting==',
      '04': '![](lectures/Ginko/Callouts%20-%208b81bfc5+/_assets/Pasted%20image%2020250302110257.png)',
      '05': '::'
    }
  },
  {
    name: 'danger callout with title',
    input: {
      '01': '::danger',
      '02': '--title Optional Title Goes Here',
      '03': 'Your callout content goes here.',
      '04': '::'
    },
    expected: {
      '01': '::ginko-callout{type="danger" title="Optional Title Goes Here"}',
      '02': 'Your callout content goes here.',
      '03': '::'
    }
  },
  {
    name: 'nested callouts 3 levels',
    input: {
      '01': '::note',
      '02': 'Level 1 content',
      '03': '::warning',
      '04': 'Level 2 content',
      '05': '::danger',
      '06': 'Level 3 content',
      '07': '::',
      '08': '::',
      '09': '::'
    },
    expected: {
      '01': '::ginko-callout{type="note"}',
      '02': 'Level 1 content',
      '03': ':::ginko-callout{type="warning"}',
      '04': 'Level 2 content',
      '05': '::::ginko-callout{type="danger"}',
      '06': 'Level 3 content',
      '07': '::::',
      '08': ':::',
      '09': '::'
    }
  }
];

// Now we can use the real test runner
// Explicitly cast to satisfy the type checker
runModifierTests(
  'Callout Modifier',
  [calloutModifier],
  calloutTestCases as ModifierTestCase[]
);
