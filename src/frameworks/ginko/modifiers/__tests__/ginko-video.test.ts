import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { videoModifier } from '../video-modifier';

const videoTestCases: ModifierTestCase[] = [
  {
    name: 'basic video file',
    input: {
      '01': 'Watch this: ![](videos/demo.mp4)'
    },
    expected: {
      '01': 'Watch this: :ginko-video{src="videos/demo.mp4"}'
    }
  },
  {
    name: 'video with label in alt text',
    input: {
      '01': 'Video example: ![Tutorial Video](tutorials/intro.mp4)'
    },
    expected: {
      '01': 'Video example: :ginko-video{src="tutorials/intro.mp4" label="Tutorial Video"}'
    }
  },
  {
    name: 'video with .webm extension',
    input: {
      '01': '![Web Video](videos/clip.webm)'
    },
    expected: {
      '01': ':ginko-video{src="videos/clip.webm" label="Web Video"}'
    }
  },
  {
    name: 'video with .mov extension',
    input: {
      '01': '![QuickTime Video](videos/qt.mov)'
    },
    expected: {
      '01': ':ginko-video{src="videos/qt.mov" label="QuickTime Video"}'
    }
  },
  {
    name: 'video with .avi extension',
    input: {
      '01': '![AVI Video](videos/old.avi)'
    },
    expected: {
      '01': ':ginko-video{src="videos/old.avi" label="AVI Video"}'
    }
  },
  {
    name: 'video with .mkv extension',
    input: {
      '01': '![MKV Video](videos/hq.mkv)'
    },
    expected: {
      '01': ':ginko-video{src="videos/hq.mkv" label="MKV Video"}'
    }
  },
  {
    name: 'video with .m4v extension',
    input: {
      '01': '![M4V Video](videos/apple.m4v)'
    },
    expected: {
      '01': ':ginko-video{src="videos/apple.m4v" label="M4V Video"}'
    }
  },
  {
    name: 'video with .ogv extension',
    input: {
      '01': '![OGG Video](videos/ogg.ogv)'
    },
    expected: {
      '01': ':ginko-video{src="videos/ogg.ogv" label="OGG Video"}'
    }
  },
  {
    name: 'video with boolean properties (autoplay, loop)',
    input: {
      '01': '![Video](clip.mp4){autoplay loop}'
    },
    expected: {
      '01': ':ginko-video{src="clip.mp4" label="Video" autoplay="true" loop="true"}'
    }
  },
  {
    name: 'video with controls property',
    input: {
      '01': '![Video Player](player.mp4){controls}'
    },
    expected: {
      '01': ':ginko-video{src="player.mp4" label="Video Player" controls="true"}'
    }
  },
  {
    name: 'video with muted property',
    input: {
      '01': '![Muted Video](muted.mp4){muted controls}'
    },
    expected: {
      '01': ':ginko-video{src="muted.mp4" label="Muted Video" muted="true" controls="true"}'
    }
  },
  {
    name: 'video with poster property',
    input: {
      '01': '![Video](video.mp4){poster="thumbnail.jpg"}'
    },
    expected: {
      '01': ':ginko-video{src="video.mp4" label="Video" poster="thumbnail.jpg"}'
    }
  },
  {
    name: 'video with prop mode (properties in alt text)',
    input: {
      '01': '![title="My Video" director="Jane Doe"](movie.mp4)'
    },
    expected: {
      '01': ':ginko-video{src="movie.mp4" label="My Video" director="Jane Doe"}'
    }
  },
  {
    name: 'video with label in prop mode',
    input: {
      '01': '![label="Lecture 1" duration="1:30:00"](lecture.mp4)'
    },
    expected: {
      '01': ':ginko-video{src="lecture.mp4" label="Lecture 1" duration="1:30:00"}'
    }
  },
  {
    name: 'video with title in prop mode',
    input: {
      '01': '![title="Demo Video"](demo.mp4)'
    },
    expected: {
      '01': ':ginko-video{src="demo.mp4" label="Demo Video"}'
    }
  },
  {
    name: 'video with poster in prop mode',
    input: {
      '01': '![poster="poster.jpg" title="Featured Video"](featured.mp4)'
    },
    expected: {
      '01': ':ginko-video{src="featured.mp4" label="Featured Video" poster="poster.jpg"}'
    }
  },
  {
    name: 'video with combined properties',
    input: {
      '01': '![Video](video.mp4){autoplay loop controls muted}'
    },
    expected: {
      '01': ':ginko-video{src="video.mp4" label="Video" autoplay="true" loop="true" controls="true" muted="true"}'
    }
  },
  {
    name: 'video with custom properties',
    input: {
      '01': '![Tutorial](tutorial.mp4){class="video-player" id="tutorial-1"}'
    },
    expected: {
      '01': ':ginko-video{src="tutorial.mp4" label="Tutorial" class="video-player" id="tutorial-1"}'
    }
  },
  {
    name: 'video with width and height',
    input: {
      '01': '![Video](video.mp4){width="1920" height="1080"}'
    },
    expected: {
      '01': ':ginko-video{src="video.mp4" label="Video" width="1920" height="1080"}'
    }
  },
  {
    name: 'multiple videos in one line',
    input: {
      '01': 'Videos: ![Video 1](v1.mp4) and ![Video 2](v2.webm){loop}'
    },
    expected: {
      '01': 'Videos: :ginko-video{src="v1.mp4" label="Video 1"} and :ginko-video{src="v2.webm" label="Video 2" loop="true"}'
    }
  },
  {
    name: 'video with complex path (spaces encoded)',
    input: {
      '01': '![](lectures/KT2025/01.Informationstheorie%20und%20Codierung/1.%20Geschichtliche%20Entwicklung%20-%2037137a6d+/_assets/opt_telegrafie.mp4)'
    },
    expected: {
      '01': ':ginko-video{src="lectures/KT2025/01.Informationstheorie%20und%20Codierung/1.%20Geschichtliche%20Entwicklung%20-%2037137a6d+/_assets/opt_telegrafie.mp4"}'
    }
  },
  {
    name: 'video with complex path and label',
    input: {
      '01': '![Telegraphy Demo](lectures/Video/_assets/telegraphy.mp4)'
    },
    expected: {
      '01': ':ginko-video{src="lectures/Video/_assets/telegraphy.mp4" label="Telegraphy Demo"}'
    }
  },
  {
    name: 'video mixed with text and other content',
    input: {
      '01': 'Here is some text before',
      '02': '',
      '03': '![Video Sample](sample.mp4){controls}',
      '04': '',
      '05': 'And some text after'
    },
    expected: {
      '01': 'Here is some text before',
      '02': '',
      '03': ':ginko-video{src="sample.mp4" label="Video Sample" controls="true"}',
      '04': '',
      '05': 'And some text after'
    }
  },
  {
    name: 'should not transform regular images',
    input: {
      '01': '![An image](photo.jpg)'
    },
    expected: {
      '01': '![An image](photo.jpg)'
    }
  },
  {
    name: 'should transform external video URLs to ginko-video syntax',
    input: {
      '01': '![External](https://example.com/video.mp4)'
    },
    expected: {
      '01': ':ginko-video{src="https://example.com/video.mp4" label="External"}'
    }
  },
  {
    name: 'video with mixed case extension',
    input: {
      '01': '![Video](clip.MP4)'
    },
    expected: {
      '01': ':ginko-video{src="clip.MP4" label="Video"}'
    }
  },
  {
    name: 'video with preload property',
    input: {
      '01': '![Video](video.mp4){preload="auto"}'
    },
    expected: {
      '01': ':ginko-video{src="video.mp4" label="Video" preload="auto"}'
    }
  },
  {
    name: 'video with playback rate',
    input: {
      '01': '![Video](video.mp4){playbackRate="1.5"}'
    },
    expected: {
      '01': ':ginko-video{src="video.mp4" label="Video" playbackRate="1.5"}'
    }
  },
  {
    name: 'video with double quotes in label',
    input: {
      '01': '![Video with "quotes"](video.mp4)'
    },
    expected: {
      '01': ':ginko-video{src="video.mp4" label="Video with \'quotes\'"}'
    }
  },
  {
    name: 'video with all common properties',
    input: {
      '01': '![Tutorial](tutorial.mp4){controls autoplay loop muted poster="poster.jpg" width="1280" height="720"}'
    },
    expected: {
      '01': ':ginko-video{src="tutorial.mp4" label="Tutorial" controls="true" autoplay="true" loop="true" muted="true" poster="poster.jpg" width="1280" height="720"}'
    }
  },
  {
    name: 'video with playsInline property for mobile',
    input: {
      '01': '![Mobile Video](mobile.mp4){playsInline controls}'
    },
    expected: {
      '01': ':ginko-video{src="mobile.mp4" label="Mobile Video" playsInline="true" controls="true"}'
    }
  },
  {
    name: 'should not transform audio files',
    input: {
      '01': '![Audio](sound.mp3)'
    },
    expected: {
      '01': '![Audio](sound.mp3)'
    }
  }
];

runModifierTests('VideoModifier', [videoModifier], videoTestCases);
