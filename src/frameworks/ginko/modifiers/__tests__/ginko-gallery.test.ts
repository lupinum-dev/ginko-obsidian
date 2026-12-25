import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
// Import the type
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { galleryModifier } from '../gallery-modifier';

const galleryTestCases = [
  {
    name: 'basic gallery callout',
    input: {
      '01': '::gallery',
      '02': '![Alt1](assets/image2.png){width=4032 height=3024}',
      '03': '![Alt2](assets/image3.png){width=768 height=1024}',
      '04': '::'
    },
    expected: {
      '01': '::ginko-gallery',
      '02': '---',
      '03': 'images:',
      '04': '  - src: /assets/image2.png',
      '05': '    alt: Alt1',
      '06': '    width: 4032',
      '07': '    height: 3024',
      '08': '  - src: /assets/image3.png',
      '09': '    alt: Alt2',
      '10': '    width: 768',
      '11': '    height: 1024',
      '12': '---',
      '13': '::'
    }
  },
  {
    name: 'gallery with images mixed with text',
    input: {
      '01': '::gallery',
      '02': 'Here are some photos:',
      '03': '',
      '04': '![Mountain view](photos/mountain.jpg){width=1920 height=1080}',
      '05': '',
      '06': 'This was taken last summer:',
      '07': '![Beach scene](photos/beach.jpg){width=1600 height=900}',
      '08': '::'
    },
    expected: {
      '01': '::ginko-gallery',
      '02': '---',
      '03': 'images:',
      '04': '  - src: /photos/mountain.jpg',
      '05': '    alt: Mountain view',
      '06': '    width: 1920',
      '07': '    height: 1080',
      '08': '  - src: /photos/beach.jpg',
      '09': '    alt: Beach scene',
      '10': '    width: 1600',
      '11': '    height: 900',
      '12': '---',
      '13': '::'
    }
  },
  {
    name: 'gallery with images without dimensions',
    input: {
      '01': '::gallery',
      '02': '![Simple image](images/simple.jpg)',
      '03': '![Another image](images/another.jpg)',
      '04': '::'
    },
    expected: {
      '01': '::ginko-gallery',
      '02': '---',
      '03': 'images:',
      '04': '  - src: /images/simple.jpg',
      '05': '    alt: Simple image',
      '06': '  - src: /images/another.jpg',
      '07': '    alt: Another image',
      '08': '---',
      '09': '::'
    }
  },
  {
    name: 'gallery with surrounding content',
    input: {
      '01': 'Some text before the gallery.',
      '02': '',
      '03': '::gallery',
      '04': '![Image 1](img/pic1.jpg){width=1200 height=800}',
      '05': '![Image 2](img/pic2.jpg){width=1200 height=800}',
      '06': '::',
      '07': '',
      '08': 'Some explanation after the gallery.'
    },
    expected: {
      '01': 'Some text before the gallery.',
      '02': '',
      '03': '::ginko-gallery',
      '04': '---',
      '05': 'images:',
      '06': '  - src: /img/pic1.jpg',
      '07': '    alt: Image 1',
      '08': '    width: 1200',
      '09': '    height: 800',
      '10': '  - src: /img/pic2.jpg',
      '11': '    alt: Image 2',
      '12': '    width: 1200',
      '13': '    height: 800',
      '14': '---',
      '15': '::',
      '16': '',
      '17': 'Some explanation after the gallery.'
    }
  },
  {
    name: 'gallery with mixed dimensions',
    input: {
      '01': '::gallery',
      '02': '![With dimensions](img1.jpg){width=800 height=600}',
      '03': '![No dimensions](img2.jpg)',
      '04': '![Only width](img3.jpg){width=1024}',
      '05': '::'
    },
    expected: {
      '01': '::ginko-gallery',
      '02': '---',
      '03': 'images:',
      '04': '  - src: /img1.jpg',
      '05': '    alt: With dimensions',
      '06': '    width: 800',
      '07': '    height: 600',
      '08': '  - src: /img2.jpg',
      '09': '    alt: No dimensions',
      '10': '  - src: /img3.jpg',
      '11': '    alt: Only width',
      '12': '    width: 1024',
      '13': '---',
      '14': '::'
    }
  }
];

// Now we can use the real test runner
// Explicitly cast to satisfy the type checker
runModifierTests(
  'Gallery Modifier',
  [galleryModifier],
  galleryTestCases as ModifierTestCase[]
);
