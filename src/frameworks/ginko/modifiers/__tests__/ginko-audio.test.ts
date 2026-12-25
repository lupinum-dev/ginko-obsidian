import { runModifierTests } from '@core/modifier/__tests__/modifier-test-runner';
import type { ModifierTestCase } from '@core/modifier/__tests__/modifier-test-runner';
import { audioModifier } from '../audio-modifier';

const audioTestCases: ModifierTestCase[] = [
  {
    name: 'basic audio file',
    input: {
      '01': 'Listen to this: ![](audio/sample.mp3)'
    },
    expected: {
      '01': 'Listen to this: :ginko-audio{src="audio/sample.mp3"}'
    }
  },
  {
    name: 'audio with label in alt text',
    input: {
      '01': 'Audio example: ![Background Music](sounds/bgm.mp3)'
    },
    expected: {
      '01': 'Audio example: :ginko-audio{src="sounds/bgm.mp3" label="Background Music"}'
    }
  },
  {
    name: 'audio with .wav extension',
    input: {
      '01': '![Sound Effect](effects/boom.wav)'
    },
    expected: {
      '01': ':ginko-audio{src="effects/boom.wav" label="Sound Effect"}'
    }
  },
  {
    name: 'audio with .ogg extension',
    input: {
      '01': '![Podcast Episode](podcasts/episode1.ogg)'
    },
    expected: {
      '01': ':ginko-audio{src="podcasts/episode1.ogg" label="Podcast Episode"}'
    }
  },
  {
    name: 'audio with .m4a extension',
    input: {
      '01': '![Interview](interviews/john-doe.m4a)'
    },
    expected: {
      '01': ':ginko-audio{src="interviews/john-doe.m4a" label="Interview"}'
    }
  },
  {
    name: 'audio with .aac extension',
    input: {
      '01': '![Music Track](music/track.aac)'
    },
    expected: {
      '01': ':ginko-audio{src="music/track.aac" label="Music Track"}'
    }
  },
  {
    name: 'audio with .flac extension',
    input: {
      '01': '![High Quality Audio](hq/lossless.flac)'
    },
    expected: {
      '01': ':ginko-audio{src="hq/lossless.flac" label="High Quality Audio"}'
    }
  },
  {
    name: 'audio with boolean properties (autoplay, loop)',
    input: {
      '01': '![Audio](sound.mp3){autoplay loop}'
    },
    expected: {
      '01': ':ginko-audio{src="sound.mp3" label="Audio" autoplay="true" loop="true"}'
    }
  },
  {
    name: 'audio with controls property',
    input: {
      '01': '![Audio Player](player.mp3){controls}'
    },
    expected: {
      '01': ':ginko-audio{src="player.mp3" label="Audio Player" controls="true"}'
    }
  },
  {
    name: 'audio with muted property',
    input: {
      '01': '![Muted Audio](muted.mp3){muted controls}'
    },
    expected: {
      '01': ':ginko-audio{src="muted.mp3" label="Muted Audio" muted="true" controls="true"}'
    }
  },
  {
    name: 'audio with prop mode (properties in alt text)',
    input: {
      '01': '![title="My Audio Track" artist="John Doe"](track.mp3)'
    },
    expected: {
      '01': ':ginko-audio{src="track.mp3" label="My Audio Track" artist="John Doe"}'
    }
  },
  {
    name: 'audio with label in prop mode',
    input: {
      '01': '![label="Episode 1" duration="45:30"](podcast.mp3)'
    },
    expected: {
      '01': ':ginko-audio{src="podcast.mp3" label="Episode 1" duration="45:30"}'
    }
  },
  {
    name: 'audio with title in prop mode',
    input: {
      '01': '![title="Background Music"](bgm.mp3)'
    },
    expected: {
      '01': ':ginko-audio{src="bgm.mp3" label="Background Music"}'
    }
  },
  {
    name: 'audio with combined properties',
    input: {
      '01': '![Audio Track](track.mp3){autoplay loop controls muted}'
    },
    expected: {
      '01': ':ginko-audio{src="track.mp3" label="Audio Track" autoplay="true" loop="true" controls="true" muted="true"}'
    }
  },
  {
    name: 'audio with custom properties',
    input: {
      '01': '![Narration](narration.mp3){class="audio-player" id="narrator-1"}'
    },
    expected: {
      '01': ':ginko-audio{src="narration.mp3" label="Narration" class="audio-player" id="narrator-1"}'
    }
  },
  {
    name: 'multiple audio files in one line',
    input: {
      '01': 'Sounds: ![Sound 1](s1.mp3) and ![Sound 2](s2.wav){loop}'
    },
    expected: {
      '01': 'Sounds: :ginko-audio{src="s1.mp3" label="Sound 1"} and :ginko-audio{src="s2.wav" label="Sound 2" loop="true"}'
    }
  },
  {
    name: 'audio with complex path (spaces encoded)',
    input: {
      '01': '![](lectures/KT2025/01.Informationstheorie%20und%20Codierung/1.%20Geschichtliche%20Entwicklung%20-%2037137a6d+/_assets/psalm-231-morse-code-16447.mp3)'
    },
    expected: {
      '01': ':ginko-audio{src="lectures/KT2025/01.Informationstheorie%20und%20Codierung/1.%20Geschichtliche%20Entwicklung%20-%2037137a6d+/_assets/psalm-231-morse-code-16447.mp3"}'
    }
  },
  {
    name: 'audio with complex path and label',
    input: {
      '01': '![Morse Code Example](lectures/Audio/_assets/morse-code.mp3)'
    },
    expected: {
      '01': ':ginko-audio{src="lectures/Audio/_assets/morse-code.mp3" label="Morse Code Example"}'
    }
  },
  {
    name: 'audio mixed with text and other content',
    input: {
      '01': 'Here is some text before',
      '02': '',
      '03': '![Audio Sample](sample.mp3){controls}',
      '04': '',
      '05': 'And some text after'
    },
    expected: {
      '01': 'Here is some text before',
      '02': '',
      '03': ':ginko-audio{src="sample.mp3" label="Audio Sample" controls="true"}',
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
    name: 'should transform external audio URLs to ginko-audio syntax',
    input: {
      '01': '![External](https://example.com/audio.mp3)'
    },
    expected: {
      '01': ':ginko-audio{src="https://example.com/audio.mp3" label="External"}'
    }
  },
  {
    name: 'audio with mixed case extension',
    input: {
      '01': '![Audio](sound.MP3)'
    },
    expected: {
      '01': ':ginko-audio{src="sound.MP3" label="Audio"}'
    }
  },
  {
    name: 'audio with preload property',
    input: {
      '01': '![Audio](audio.mp3){preload="auto"}'
    },
    expected: {
      '01': ':ginko-audio{src="audio.mp3" label="Audio" preload="auto"}'
    }
  },
  {
    name: 'audio with volume property',
    input: {
      '01': '![Audio](audio.mp3){volume="0.5"}'
    },
    expected: {
      '01': ':ginko-audio{src="audio.mp3" label="Audio" volume="0.5"}'
    }
  },
  {
    name: 'audio with double quotes in label',
    input: {
      '01': '![Audio with "quotes"](audio.mp3)'
    },
    expected: {
      '01': ':ginko-audio{src="audio.mp3" label="Audio with \'quotes\'"}'
    }
  }
];

runModifierTests('AudioModifier', [audioModifier], audioTestCases);
