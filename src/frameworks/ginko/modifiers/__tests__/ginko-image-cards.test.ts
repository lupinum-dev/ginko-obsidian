// src/frameworks/ginko/modifiers/__tests__/ginko-callout.test.ts
import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
// Import the type
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { cardImageModifier } from '../card-image-modifier';

// Helper function to trim but keep internal whitespace
function trimTemplate(str: string): string {
  return str.trim();
}

const calloutTestCases: ModifierTestCase[] = [
  {
    name: 'basic image cards',
    input: {
      '01': '::cards-image',
      '02': '--card Card Title 1',
      '03': '![Card Image 1](https://via.placeholder.com/150)',
      '04': 'Card Description 1,...',
      '05': 'more description',
      '06': '--card Card Title 2',
      '07': '![Card Image 2](/img/image1.png)',
      '08': 'Card Description 2,...',
      '09': '::'
    },
    expected: {
      '01': '::ginko-cards-image',
      '02': ':::ginko-card-image{title="Card Title 1" image="https://via.placeholder.com/150" description="Card Description 1,... more description"}',
      '05': ':::',
      '06': ':::ginko-card-image{title="Card Title 2" image="/img/image1.png" description="Card Description 2,..."}',
      '08': ':::',
      '09': '::'
    }
  },
  {
    name: 'image cards with properties and multi-line description',
    input: {
      '01': '::cards-image{class="photo-grid"}',
      '02': '--card Sunset View',
      '03': '![Sunset Image](images/sunset.jpg)',
      '04': 'A beautiful sunset over the mountains.',
      '05': 'Photographed last evening.',
      '06': '--card Forest Trail',
      '07': '![Forest Path](/img/forest.png)',
      '08': 'A peaceful trail through the woods.',
      '09': '::'
    },
    expected: {
      '01': '::ginko-cards-image{class="photo-grid"}',
      '02': ':::ginko-card-image{title="Sunset View" image="images/sunset.jpg" description="A beautiful sunset over the mountains. Photographed last evening."}',
      '05': ':::',
      '06': ':::ginko-card-image{title="Forest Trail" image="/img/forest.png" description="A peaceful trail through the woods."}',
      '08': ':::',
      '09': '::'
    }
  },
  {
    name: 'image card with no image provided',
    input: {
      '01': '::cards-image',
      '02': '--card Text Only Card',
      '03': 'This card has no image.',
      '04': '::'
    },
    expected: {
      '01': '::ginko-cards-image',
      '02': ':::ginko-card-image{title="Text Only Card" description="This card has no image."}', // No image property
      '04': ':::',
      '05': '::'
    }
  },
  {
    name: 'image card with leading text before image (image ignored)',
    input: {
      '01': '::cards-image',
      '02': '--card Leading Text Card',
      '03': 'Some text here.',
      '04': '![Image After Text](ignored.jpg)',
      '05': 'More description.',
      '06': '::'
    },
    expected: {
      // Current modifier only finds image if it's the *first* node after --card
      '01': '::ginko-cards-image',
      // Description includes the leading text and the unprocessed image markdown
      '02': ':::ginko-card-image{title="Leading Text Card" description="Some text here. ![Image After Text](ignored.jpg) More description."}',
      '06': ':::',
      '07': '::'
    }
  },
  {
    name: 'empty image cards block',
    input: {
      '01': '::cards-image',
      '02': '::'
    },
    expected: {
      '01': '::ginko-cards-image',
      '02': '::'
    }
  },
  {
    name: 'image card with image and subsequent link',
    input: {
      '01': '::cards-image',
      '02': '--card Image Then Link',
      '03': '![My Image](image.png)',
      '04': '[The Link](page.html)',
      '05': 'Final description.',
      '06': '::'
    },
    expected: {
      '01': '::ginko-cards-image',
      '02': ':::ginko-card-image{title="Image Then Link" image="image.png" to="page.html" description="Final description."}',
      '05': ':::',
      '06': '::'
    }
  },
  {
    name: 'image card with dimensions and link in content',
    input: {
      '01': '::cards-image',
      '02': '--card Card With Dimensions',
      '03': '![My Image](image.jpg){width=800 height=600}', // Image with dimensions
      '04': '[The Link](page.html)', // Link follows image
      '05': 'Description after link.',
      '06': '--card Second Card',
      '07': '![Another Image](image2.png)', // Image without dimensions
      '08': '[Another Link](page2.html)', // Link follows image
      '09': 'More description.',
      '10': '::'
    },
    expected: {
      '01': '::ginko-cards-image',
      '02': ':::ginko-card-image{title="Card With Dimensions" image="image.jpg" to="page.html" description="Description after link."}',
      '05': ':::',
      '06': ':::ginko-card-image{title="Second Card" image="image2.png" to="page2.html" description="More description."}',
      '09': ':::',
      '10': '::'
    }
  }
];

// Now we can use the real test runner
// Explicitly cast to satisfy the type checker
runModifierTests(
  'Ginko Image Cards Modifier',
  [cardImageModifier],
  calloutTestCases as ModifierTestCase[]
);
