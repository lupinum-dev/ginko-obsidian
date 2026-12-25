// src/frameworks/ginko/modifiers/__tests__/ginko-callout.test.ts
import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
// Import the type
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { textImageWrapModifier } from '../text-image-wrap-modifier';

// Helper function to trim but keep internal whitespace
function trimTemplate(str: string): string {
  return str.trim();
}

const textImageWrapTestCases: ModifierTestCase[] = [
  {
    name: 'basic text wrap image with default settings',
    input: {
      '01': '::text-wrap(size="sm" align="left")',
      '02': '![Unsere vulkanroten Bienenbehausungen](/_assets/867d31f9ee562504fbc201cb9bf20bed.webp){width=800 height=600}',
      '03': '::'
    },
    expected: {
      '01': '::ginko-text-wrap-image{src="/_assets/867d31f9ee562504fbc201cb9bf20bed.webp" alt="Unsere vulkanroten Bienenbehausungen" width="800" height="600"}',
      '02': '::'
    }
  },
  {
    name: 'image without dimensions',
    input: {
      '01': '::text-wrap',
      '02': '![Simple image](images/photo.jpg)',
      '03': '::'
    },
    expected: {
      '01': '::ginko-text-wrap-image{src="images/photo.jpg" alt="Simple image"}',
      '02': '::'
    }
  },
  {
    name: 'image with only width',
    input: {
      '01': '::text-wrap',
      '02': '![Photo with width](photos/sunset.png){width=400}',
      '03': '::'
    },
    expected: {
      '01': '::ginko-text-wrap-image{src="photos/sunset.png" alt="Photo with width" width="400"}',
      '02': '::'
    }
  },
  {
    name: 'image with additional text (should be ignored)',
    input: {
      '01': '::text-wrap',
      '02': '![Main image](image.jpg){width=300 height=200}',
      '03': 'This is some additional text that should be ignored.',
      '04': 'More text here.',
      '05': '::'
    },
    expected: {
      '01': '::ginko-text-wrap-image{src="image.jpg" alt="Main image" width="300" height="200"}',
      '05': '::'
    }
  },
  {
    name: 'multiple images - only first one is processed',
    input: {
      '01': '::text-wrap',
      '02': '![First image](first.jpg){width=200}',
      '03': '![Second image](second.jpg){width=300}',
      '04': 'Some text between images.',
      '05': '::'
    },
    expected: {
      '01': '::ginko-text-wrap-image{src="first.jpg" alt="First image" width="200"}',
      '05': '::'
    }
  },
  {
    name: 'text before image (image should still be found)',
    input: {
      '01': '::text-wrap',
      '02': 'Some introductory text.',
      '03': '![Image after text](after-text.jpg){width=500 height=300}',
      '04': 'More text after the image.',
      '05': '::'
    },
    expected: {
      '01': '::ginko-text-wrap-image{src="after-text.jpg" alt="Image after text" width="500" height="300"}',
      '05': '::'
    }
  },
  {
    name: 'image with empty alt text',
    input: {
      '01': '::text-wrap',
      '02': '![](no-alt-image.jpg){width=100 height=100}',
      '03': '::'
    },
    expected: {
      '01': '::ginko-text-wrap-image{src="no-alt-image.jpg" alt="" width="100" height="100"}',
      '02': '::'
    }
  },
  {
    name: 'no image in text-wrap block (should remain unchanged)',
    input: {
      '01': '::text-wrap',
      '02': 'Just some text without any image.',
      '03': 'More text here.',
      '04': '::'
    },
    expected: {
      '01': '::text-wrap',
      '02': 'Just some text without any image.',
      '03': 'More text here.',
      '04': '::'
    }
  },
  {
    name: 'complex alt text with special characters',
    input: {
      '01': '::text-wrap',
      '02': '![Complex "alt" text with \'quotes\' and symbols!](complex.jpg){width=600 height=400}',
      '03': '::'
    },
    expected: {
      '01': '::ginko-text-wrap-image{src="complex.jpg" alt="Complex \'alt\' text with \'quotes\' and symbols!" width="600" height="400"}',
      '02': '::'
    }
  },
  {
    name: 'image with relative path',
    input: {
      '01': '::text-wrap{class="custom-wrap"}',
      '02': '![Relative path image](./assets/relative.png){width=250}',
      '03': '::'
    },
    expected: {
      '01': '::ginko-text-wrap-image{src="./assets/relative.png" alt="Relative path image" width="250"}',
      '02': '::'
    }
  },
  {
    name: 'image mixed with other markdown elements',
    input: {
      '01': '::text-wrap',
      '02': '**Bold text** before image.',
      '03': '![Mixed content](mixed.jpg){width=400 height=300}',
      '04': '[Link after image](https://example.com)',
      '05': '*Italic text* at the end.',
      '06': '::'
    },
    expected: {
      '01': '::ginko-text-wrap-image{src="mixed.jpg" alt="Mixed content" width="400" height="300"}',
      '06': '::'
    }
  }
];

// Now we can use the real test runner
// Explicitly cast to satisfy the type checker
runModifierTests(
  'Ginko Text Wrap Image Modifier',
  [textImageWrapModifier],
  textImageWrapTestCases as ModifierTestCase[]
);
