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

function utterance(text: string, persona: string): SpeechSynthesisUtterance {
  const u = new SpeechSynthesisUtterance(clean(text))
  const voice = englishVoice()
  if (voice) u.voice = voice
  u.lang = voice?.lang ?? 'en-US'
  // OTTO: low and slow, like someone on their fourth coffee. Analyst: neutral.
  u.pitch = persona === 'otto' ? 0.75 : 1
  u.rate = persona === 'otto' ? 0.92 : 1
  return u
}

export function speak(text: string, persona: string, onStart: () => void, onEnd: () => void) {
  if (!('speechSynthesis' in window) || !text.trim()) return onEnd()
  window.speechSynthesis.cancel()
  const u = utterance(text, persona)
  u.onstart = onStart
  u.onend = onEnd
  u.onerror = onEnd
  window.speechSynthesis.speak(u)
}

/**
 * Speaks a streamed answer sentence by sentence while it is still being written,
 * instead of waiting for the whole text.
 */
export class LiveSpeaker {
  private buffer = ''
  private queued = 0
  private started = false
  private finished = false
  private stopped = false

  private persona: string
  private onStart: () => void
  private onEnd: () => void

  constructor(persona: string, onStart: () => void, onEnd: () => void) {
    this.persona = persona
    this.onStart = onStart
    this.onEnd = onEnd
  }

  push(text: string) {
    if (this.stopped) return
    this.buffer += text
    // Cut after . ! ? or a line break, but never inside a *stage direction* or a number like 4.97.
    const re = /[.!?](?=\s)|\n/g
    let cut = -1
    for (let m = re.exec(this.buffer); m; m = re.exec(this.buffer)) {
      const head = this.buffer.slice(0, m.index + 1)
      if ((head.match(/\*/g)?.length ?? 0) % 2 === 0) cut = m.index + 1
    }
    if (cut > 0) {
      this.say(this.buffer.slice(0, cut))
      this.buffer = this.buffer.slice(cut)
    }
  }

  /** The model called a tool: whatever was written so far is discarded by the interface too. */
  reset() {
    this.buffer = ''
  }

  finish() {
    this.say(this.buffer)
    this.buffer = ''
    this.finished = true
    if (this.queued === 0) this.onEnd()
  }

  stop() {
    this.stopped = true
    stopSpeaking()
  }

  private say(text: string) {
    if (!('speechSynthesis' in window) || !clean(text).trim() || this.stopped) return
    const u = utterance(text, this.persona)
    this.queued++
    u.onstart = () => {
      if (!this.started) { this.started = true; this.onStart() }
    }
    u.onend = u.onerror = () => {
      this.queued--
      if (this.queued === 0 && this.finished) this.onEnd()
    }
    window.speechSynthesis.speak(u)
  }
}

export function stopSpeaking() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
}
