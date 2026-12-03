/** Text-to-speech with the browser's built-in voices (works offline on Windows). */

let voices: SpeechSynthesisVoice[] = []
if ('speechSynthesis' in window) {
  const load = () => (voices = window.speechSynthesis.getVoices())
  load()
  window.speechSynthesis.onvoiceschanged = load
}

function englishVoice(): SpeechSynthesisVoice | undefined {
  return voices.find((v) => v.lang === 'en-US' && /david|guy|male|mark|christopher|eric/i.test(v.name))
    ?? voices.find((v) => v.lang === 'en-US')
    ?? voices.find((v) => v.lang.startsWith('en'))
}

function clean(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*[^*]+\*/g, '')   // stage directions like *sips coffee* are acted, not read
    .replace(/[#>`_]/g, '')
    .replace(/\b(\d+)Y\b/g, '$1 year')
    .replace(/\b(\d+)M\b/g, '$1 month')
    .replace(/\bbp\b/g, 'basis points')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
}

export function speak(text: string, persona: string, onStart: () => void, onEnd: () => void) {
  if (!('speechSynthesis' in window) || !text.trim()) return onEnd()
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(clean(text))
  const voice = englishVoice()
  if (voice) utterance.voice = voice
  utterance.lang = voice?.lang ?? 'en-US'
  // OTTO: low and slow, like someone on their fourth coffee. Analyst: neutral.
  utterance.pitch = persona === 'otto' ? 0.75 : 1
  utterance.rate = persona === 'otto' ? 0.92 : 1
  utterance.onstart = onStart
  utterance.onend = onEnd
  utterance.onerror = onEnd
  window.speechSynthesis.speak(utterance)
}

export function stopSpeaking() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
}
