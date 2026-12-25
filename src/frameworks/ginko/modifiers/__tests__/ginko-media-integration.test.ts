import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { audioModifier } from '../audio-modifier';
import { imageModifier } from '../image-modifier';
import { videoModifier } from '../video-modifier';

/**
 * Integration tests to verify that ImageModifier, AudioModifier, and VideoModifier
 * work correctly together with proper file type separation
 */
const mediaIntegrationTestCases: ModifierTestCase[] = [
  {
    name: 'should transform only images when all three types are present',
    input: {
      '01': 'Content with multiple media types:',
      '02': '![Photo](image.jpg)',
      '03': '![Audio](sound.mp3)',
      '04': '![Video](clip.mp4)',
      '05': 'End of content'
    },
    expected: {
      '01': 'Content with multiple media types:',
      '02': ':ginko-image{alt="Photo" src="image.jpg"}',
      '03': ':ginko-audio{src="sound.mp3" label="Audio"}',
      '04': ':ginko-video{src="clip.mp4" label="Video"}',
      '05': 'End of content'
    }
  },
  {
    name: 'should transform all media types in a single line',
    input: {
      '01': 'Media: ![img](pic.png) ![aud](track.wav) ![vid](movie.webm)'
    },
    expected: {
      '01': 'Media: :ginko-image{alt="img" src="pic.png"} :ginko-audio{src="track.wav" label="aud"} :ginko-video{src="movie.webm" label="vid"}'
    }
  },
  {
    name: 'should handle complex paths for all media types',
    input: {
      '01': '![](lectures/path/_assets/image.jpg)',
      '02': '![](lectures/path/_assets/audio.mp3)',
      '03': '![](lectures/path/_assets/video.mp4)'
    },
    expected: {
      '01': ':ginko-image{src="lectures/path/_assets/image.jpg"}',
      '02': ':ginko-audio{src="lectures/path/_assets/audio.mp3"}',
      '03': ':ginko-video{src="lectures/path/_assets/video.mp4"}'
    }
  },
  {
    name: 'should handle URL-encoded paths for all media types',
    input: {
      '01': '![](lectures/KT2025/01.Info%20Tech/_assets/photo.webp)',
      '02': '![](lectures/KT2025/01.Info%20Tech/_assets/sound.ogg)',
      '03': '![](lectures/KT2025/01.Info%20Tech/_assets/video.mov)'
    },
    expected: {
      '01': ':ginko-image{src="lectures/KT2025/01.Info%20Tech/_assets/photo.webp"}',
      '02': ':ginko-audio{src="lectures/KT2025/01.Info%20Tech/_assets/sound.ogg"}',
      '03': ':ginko-video{src="lectures/KT2025/01.Info%20Tech/_assets/video.mov"}'
    }
  },
  {
    name: 'should handle real-world complex paths',
    input: {
      '01': '![](lectures/KT2025/01.Informationstheorie%20und%20Codierung/1.%20Geschichtliche%20Entwicklung%20-%2037137a6d+/_assets/image.jpg)',
      '02': '![](lectures/KT2025/01.Informationstheorie%20und%20Codierung/1.%20Geschichtliche%20Entwicklung%20-%2037137a6d+/_assets/psalm-231-morse-code-16447.mp3)',
      '03': '![](lectures/KT2025/01.Informationstheorie%20und%20Codierung/1.%20Geschichtliche%20Entwicklung%20-%2037137a6d+/_assets/opt_telegrafie.mp4)'
    },
    expected: {
      '01': ':ginko-image{src="lectures/KT2025/01.Informationstheorie%20und%20Codierung/1.%20Geschichtliche%20Entwicklung%20-%2037137a6d+/_assets/image.jpg"}',
      '02': ':ginko-audio{src="lectures/KT2025/01.Informationstheorie%20und%20Codierung/1.%20Geschichtliche%20Entwicklung%20-%2037137a6d+/_assets/psalm-231-morse-code-16447.mp3"}',
      '03': ':ginko-video{src="lectures/KT2025/01.Informationstheorie%20und%20Codierung/1.%20Geschichtliche%20Entwicklung%20-%2037137a6d+/_assets/opt_telegrafie.mp4"}'
    }
  },
  {
    name: 'should handle properties for all media types',
    input: {
      '01': '![Photo|300x200](image.jpg){width=1920 height=1080}',
      '02': '![Audio Track](sound.mp3){autoplay loop}',
      '03': '![Video Clip](video.mp4){controls muted}'
    },
    expected: {
      '01': ':ginko-image{alt="Photo" src="image.jpg" width="1920" height="1080" new-width="300" new-height="200"}',
      '02': ':ginko-audio{src="sound.mp3" label="Audio Track" autoplay="true" loop="true"}',
      '03': ':ginko-video{src="video.mp4" label="Video Clip" controls="true" muted="true"}'
    }
  },
  {
    name: 'should handle prop mode for all media types',
    input: {
      '01': '![alt="My Image" class="rounded"](image.png)',
      '02': '![title="My Audio" artist="John"](track.aac)',
      '03': '![title="My Video" poster="thumb.jpg"](clip.mkv)'
    },
    expected: {
      '01': ':ginko-image{alt="My Image" src="image.png" class="rounded"}',
      '02': ':ginko-audio{src="track.aac" label="My Audio" artist="John"}',
      '03': ':ginko-video{src="clip.mkv" label="My Video" poster="thumb.jpg"}'
    }
  },
  {
    name: 'should handle all video extensions correctly',
    input: {
      '01': '![](v1.mp4) ![](v2.webm) ![](v3.mov) ![](v4.avi) ![](v5.mkv) ![](v6.m4v) ![](v7.ogv)'
    },
    expected: {
      '01': ':ginko-video{src="v1.mp4"} :ginko-video{src="v2.webm"} :ginko-video{src="v3.mov"} :ginko-video{src="v4.avi"} :ginko-video{src="v5.mkv"} :ginko-video{src="v6.m4v"} :ginko-video{src="v7.ogv"}'
    }
  },
  {
    name: 'should handle all audio extensions correctly',
    input: {
      '01': '![](a1.mp3) ![](a2.wav) ![](a3.ogg) ![](a4.m4a) ![](a5.aac) ![](a6.flac)'
    },
    expected: {
      '01': ':ginko-audio{src="a1.mp3"} :ginko-audio{src="a2.wav"} :ginko-audio{src="a3.ogg"} :ginko-audio{src="a4.m4a"} :ginko-audio{src="a5.aac"} :ginko-audio{src="a6.flac"}'
    }
  },
  {
    name: 'should handle mixed case extensions',
    input: {
      '01': '![](image.JPG) ![](audio.MP3) ![](video.MP4)'
    },
    expected: {
      '01': ':ginko-image{src="image.JPG"} :ginko-audio{src="audio.MP3"} :ginko-video{src="video.MP4"}'
    }
  },
  {
    name: 'should transform external URLs to appropriate component syntax',
    input: {
      '01': '![](https://example.com/image.jpg)',
      '02': '![](https://example.com/audio.mp3)',
      '03': '![](https://example.com/video.mp4)'
    },
    expected: {
      '01': ':ginko-image{src="https://example.com/image.jpg"}',
      '02': ':ginko-audio{src="https://example.com/audio.mp3"}',
      '03': ':ginko-video{src="https://example.com/video.mp4"}'
    }
  },
  {
    name: 'should handle .webm as video format',
    input: {
      '01': '![Video Content](content.webm)'
    },
    expected: {
      '01': ':ginko-video{src="content.webm" label="Video Content"}'
    }
  }
];

runModifierTests(
  'Media Integration (Image + Audio + Video)',
  [imageModifier, audioModifier, videoModifier],
  mediaIntegrationTestCases
);
