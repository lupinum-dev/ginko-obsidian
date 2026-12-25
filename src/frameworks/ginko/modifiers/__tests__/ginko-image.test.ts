import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { imageModifier } from '../image-modifier';

const imageTestCases: ModifierTestCase[] = [
  {
    name: 'basic image with alt text',
    input: {
      '01': 'Here is an image: ![An example image](path/to/image.jpg)'
    },
    expected: {
      '01': 'Here is an image: :ginko-image{alt="An example image" src="path/to/image.jpg"}'
    }
  },
  {
    name: 'image with dimensions in braces',
    input: {
      '01': 'Check this out: ![Image with dimensions](photo.jpg){width=640 height=480}'
    },
    expected: {
      '01': 'Check this out: :ginko-image{alt="Image with dimensions" src="photo.jpg" width="640" height="480"}'
    }
  },
  {
    name: 'image with alt containing display dimensions',
    input: {
      '01': 'Resized image: ![Alt text|300x200](large-image.png)'
    },
    expected: {
      '01': 'Resized image: :ginko-image{alt="Alt text" src="large-image.png" new-width="300" new-height="200"}'
    }
  },
  {
    name: 'image with both types of dimensions',
    input: {
      '01': 'Complete image: ![Full example|400x300](sample.jpg){width=1200 height=900}'
    },
    expected: {
      '01': 'Complete image: :ginko-image{alt="Full example" src="sample.jpg" width="1200" height="900" new-width="400" new-height="300"}'
    }
  },
  {
    name: 'image with additional properties',
    input: {
      '01': '![Properties test](img.jpg){width=800 height=600 class="bordered" id="main-img"}'
    },
    expected: {
      '01': ':ginko-image{alt="Properties test" src="img.jpg" width="800" height="600" class="bordered" id="main-img"}'
    }
  },
  {
    name: 'image with boolean properties',
    input: {
      '01': '![Boolean props](test.jpg){width=300 height=200 bool wtf="yes"}'
    },
    expected: {
      '01': ':ginko-image{alt="Boolean props" src="test.jpg" width="300" height="200" bool="true" wtf="yes"}'
    }
  },
  {
    name: 'multiple images in one line',
    input: {
      '01': 'Two images: ![First](img1.jpg) and ![Second|200x150](img2.jpg){width=600 height=450}'
    },
    expected: {
      '01': 'Two images: :ginko-image{alt="First" src="img1.jpg"} and :ginko-image{alt="Second" src="img2.jpg" width="600" height="450" new-width="200" new-height="150"}'
    }
  },
  {
    name: 'complex example from requirements',
    input: {
      '01': '![ALT|400x500](_assets/d9fa5627b8d22dd8a32a84ad3dd37560.jpg){width=6000 height=4000 bool wtf="yes"}'
    },
    expected: {
      '01': ':ginko-image{alt="ALT" src="_assets/d9fa5627b8d22dd8a32a84ad3dd37560.jpg" width="6000" height="4000" new-width="400" new-height="500" bool="true" wtf="yes"}'
    }
  },
  {
    name: 'non prop mode',
    input: {
      '01': '![ALT|400x500](_assets/d9fa5627b8d22dd8a32a84ad3dd37560.jpg)'
    },
    expected: {
      '01': ':ginko-image{alt="ALT" src="_assets/d9fa5627b8d22dd8a32a84ad3dd37560.jpg" new-width="400" new-height="500"}'
    }
  },
  {
    // check for **="**" when in markdown "alt text" => prop mode
    name: 'prop mode',
    input: {
      '01': '![alt="ALT TEXT" bool="true" property="here"|400x500](_assets/d9fa5627b8d22dd8a32a84ad3dd37560.jpg)'
    },
    expected: {
      '01': ':ginko-image{alt="ALT TEXT" src="_assets/d9fa5627b8d22dd8a32a84ad3dd37560.jpg" new-width="400" new-height="500" bool="true" property="here"}'
    }
  },
  {
    // prop mode without display dimensions
    name: 'prop mode without display dimensions',
    input: {
      '01': '![alt="Profile Picture a long alt      text" class="rounded" id="avatar"](user-avatar.jpg)'
    },
    expected: {
      '01': ':ginko-image{alt="Profile Picture a long alt      text" src="user-avatar.jpg" class="rounded" id="avatar"}'
    }
  },
  {
    // prop mode combined with brace properties
    name: 'prop mode with brace properties',
    input: {
      '01': '![alt="Hero Image" featured="true"|800x600](hero.jpg){width=1920 height=1080 lazy}'
    },
    expected: {
      '01': ':ginko-image{alt="Hero Image" src="hero.jpg" width="1920" height="1080" new-width="800" new-height="600" featured="true" lazy="true"}'
    }
  },
  {
    // prop mode with boolean flags and mixed property types
    name: 'prop mode with boolean flags',
    input: {
      '01': '![alt="Gallery Item" responsive border priority="high"](gallery-item.png)'
    },
    expected: {
      '01': ':ginko-image{alt="Gallery Item" src="gallery-item.png" responsive="true" border="true" priority="high"}'
    }
  },
  {
    name: 'prop mode with boolean flags and mixed property types',
    input: {
      '01': '![Person montiert das Schild "Honig aus eigener Imkerei"](wiki/3.annual-review/2.our-beginning%20-%2093fa080a+/_assets/IMG_7037.webp)'
    },
    expected: {
      '01': ':ginko-image{alt="Person montiert das Schild \'Honig aus eigener Imkerei\'" src="wiki/3.annual-review/2.our-beginning%20-%2093fa080a+/_assets/IMG_7037.webp"}'
    }
  },
  {
    name: 'should NOT transform audio files (handled by AudioModifier)',
    input: {
      '01': '![Audio Sample](audio/sample.mp3)'
    },
    expected: {
      '01': '![Audio Sample](audio/sample.mp3)'
    }
  },
  {
    name: 'should NOT transform video files (handled by VideoModifier)',
    input: {
      '01': '![Video Demo](videos/demo.mp4)'
    },
    expected: {
      '01': '![Video Demo](videos/demo.mp4)'
    }
  },
  {
    name: 'should NOT transform .wav audio files',
    input: {
      '01': '![](sound.wav)'
    },
    expected: {
      '01': '![](sound.wav)'
    }
  },
  {
    name: 'should NOT transform .webm video files',
    input: {
      '01': '![](video.webm)'
    },
    expected: {
      '01': '![](video.webm)'
    }
  },
  {
    name: 'should NOT transform complex path audio file',
    input: {
      '01': '![](lectures/KT2025/01.Informationstheorie%20und%20Codierung/1.%20Geschichtliche%20Entwicklung%20-%2037137a6d+/_assets/psalm-231-morse-code-16447.mp3)'
    },
    expected: {
      '01': '![](lectures/KT2025/01.Informationstheorie%20und%20Codierung/1.%20Geschichtliche%20Entwicklung%20-%2037137a6d+/_assets/psalm-231-morse-code-16447.mp3)'
    }
  },
  {
    name: 'should NOT transform complex path video file',
    input: {
      '01': '![](lectures/KT2025/01.Informationstheorie%20und%20Codierung/1.%20Geschichtliche%20Entwicklung%20-%2037137a6d+/_assets/opt_telegrafie.mp4)'
    },
    expected: {
      '01': '![](lectures/KT2025/01.Informationstheorie%20und%20Codierung/1.%20Geschichtliche%20Entwicklung%20-%2037137a6d+/_assets/opt_telegrafie.mp4)'
    }
  },
  {
    name: 'should handle mixed content: images, audio, and video',
    input: {
      '01': 'Image: ![Photo](photo.jpg) Audio: ![Sound](sound.mp3) Video: ![Clip](clip.mp4)'
    },
    expected: {
      '01': 'Image: :ginko-image{alt="Photo" src="photo.jpg"} Audio: ![Sound](sound.mp3) Video: ![Clip](clip.mp4)'
    }
  },
  {
    name: 'should transform external image URLs to ginko-image syntax',
    input: {
      '01': '![External Image](https://example.com/image.jpg)'
    },
    expected: {
      '01': ':ginko-image{alt="External Image" src="https://example.com/image.jpg"}'
    }
  },
  {
    name: 'should transform http external image URLs',
    input: {
      '01': '![External](http://example.com/photo.png)'
    },
    expected: {
      '01': ':ginko-image{alt="External" src="http://example.com/photo.png"}'
    }
  },
  {
    name: 'should transform external CDN images with query parameters',
    input: {
      '01': '![](https://cdn.example.com/cropped/image-05.jpg?height=775&width=1187&top_left_y=824&top_left_x=184)'
    },
    expected: {
      '01': ':ginko-image{src="https://cdn.example.com/cropped/image-05.jpg?height=775&width=1187&top_left_y=824&top_left_x=184"}'
    }
  }
];

runModifierTests(
  'Image Modifier',
  [imageModifier],
  imageTestCases as ModifierTestCase[]
);
