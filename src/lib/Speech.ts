// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: Jani Nikula <jani@nikula.org>

export function voice_id(voice: SpeechSynthesisVoice): string {
  // Some engines share a service URI across multiple voices.
  return JSON.stringify([voice.voiceURI, voice.lang, voice.name]);
}

export type VoiceGroup = {
  base: SpeechSynthesisVoice;
  variants: SpeechSynthesisVoice[];
};

export function group_voices(voices: SpeechSynthesisVoice[]): VoiceGroup[] {
  const variants: Map<string, SpeechSynthesisVoice[]> = new Map();
  for (const voice of voices) {
    if (voice.voiceURI.startsWith('urn:moz-tts:speechd:') && !voice.name.includes('+'))
      variants.set(`${voice.lang}:${voice.name}`, []);
  }

  const groups: VoiceGroup[] = [];
  for (const base of voices) {
    if (base.voiceURI.startsWith('urn:moz-tts:speechd:')) {
      const [name, suffix] = base.name.split('+', 2);
      const matches: SpeechSynthesisVoice[] | undefined = variants.get(`${base.lang}:${name}`);
      if (matches && suffix) {
        matches.push(base);
        continue;
      }
      if (matches) {
        groups.push({ base, variants: matches });
        continue;
      }
    }
    // Keep unmatched variants selectable if the engine omits the base voice.
    groups.push({ base, variants: [] });
  }
  return groups;
}

function eligible(voice: SpeechSynthesisVoice): boolean {
  // Firefox cannot tell us whether Speech Dispatcher uses a local backend.
  return /^en(?:-|$)/i.test(voice.lang) && (voice.localService || voice.voiceURI.startsWith('urn:moz-tts:speechd:'));
}

export function referee_voices(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  return voices.filter(eligible).sort((a: SpeechSynthesisVoice, b: SpeechSynthesisVoice) =>
    a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
}

export function speak(id: string, text: string, done: () => void, failed: () => void = done): void {
  try {
    const voice: SpeechSynthesisVoice | undefined = window.speechSynthesis?.getVoices().find(
      (v: SpeechSynthesisVoice) => eligible(v) && voice_id(v) === id);
    if (!voice) {
      failed();
      return;
    }

    const call: SpeechSynthesisUtterance = new SpeechSynthesisUtterance(text);
    call.voice = voice;
    call.lang = voice.lang;
    call.onend = done;
    call.onerror = failed;
    window.speechSynthesis.speak(call);
  } catch {
    failed();
  }
}
