// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

import { expect, it } from 'vitest';
import { group_voices, referee_voices, voice_id } from './Speech.ts';

function voice(lang: string, voiceURI: string, localService: boolean): SpeechSynthesisVoice {
  return { lang, voiceURI, localService, name: 'Test', default: false };
}

it('does not fall back to a remote default or a non-English local voice', () => {
  expect(referee_voices([
    { ...voice('en-US', 'remote', false), default: true },
    voice('fi-FI', 'local', true),
    voice('eng', 'local', true),
  ])).toEqual([]);
});

it('filters large Speech Dispatcher lists before offering English voices', () => {
  const other: SpeechSynthesisVoice = voice('de', 'urn:moz-tts:speechd:de', false);
  const dispatcher: SpeechSynthesisVoice = voice('en-GB', 'urn:moz-tts:speechd:gb', false);
  const local: SpeechSynthesisVoice = voice('en', 'local', true);
  const voices: SpeechSynthesisVoice[] = Array(14805).fill(other);
  voices.push(dispatcher, local);
  expect(referee_voices(voices)).toEqual([local, dispatcher]);
});

it('groups Speech Dispatcher variants only with a matching language and base name', () => {
  const base: SpeechSynthesisVoice = voice('en-GB', 'urn:moz-tts:speechd:gb', false);
  const adam: SpeechSynthesisVoice = { ...base, name: 'Test+Adam', voiceURI: 'urn:moz-tts:speechd:gb+Adam' };
  const alex: SpeechSynthesisVoice = { ...base, name: 'Test+Alex' };
  const other: SpeechSynthesisVoice = { ...adam, voiceURI: 'other', localService: true };
  const unmatched: SpeechSynthesisVoice = { ...adam, lang: 'en-US' };
  expect(group_voices([adam, base, alex, other, unmatched])).toEqual([
    { base, variants: [adam, alex] },
    { base: other, variants: [] },
    { base: unmatched, variants: [] },
  ]);
});

it('distinguishes voices sharing the same service URI', () => {
  const original: SpeechSynthesisVoice = voice('en-US', 'service', true);
  expect(voice_id(original)).toBe(voice_id({ ...original, default: true }));
  expect(voice_id(original)).not.toBe(voice_id({ ...original, name: 'Another' }));
  expect(voice_id(original)).not.toBe(voice_id({ ...original, lang: 'en-GB' }));
});
