import { useEffect, useRef, useState } from 'react'
import { fetchModels, fetchPersonas, fetchSnapshot, fetchStatus, resetSession, streamChat } from './api'
import { BenchmarkPanel } from './components/BenchmarkPanel'
import { HistoryPanel, sampleChats, type SavedChat } from './components/HistoryPanel'
import { ChatMessage, TOOL_INFO } from './components/ChatMessage'
import { Office } from './components/Office'
import { Robot } from './components/Robot'
import { Ticker } from './components/Ticker'
import { LiveSpeaker, stopSpeaking } from './speech'
import type { AgentEvent, BotState, Message, Persona, TickerItem } from './types'

const SUGGESTIONS = [
  'What does the yield curve look like today?',
  'When was the curve last inverted?',
  'Show me the 10-year yield since 2007',
  'Compare the curve of January 2022 with today',
  'What is a 10-year bond with a 3% coupon worth?',
  'What is bond duration?',
]

// Follow-up questions to dig deeper, chosen from the last tool OTTO used.
const FOLLOW_UPS: Record<string, string[]> = {
  get_rate: ['And the 2-year?', 'Show me its history since 2020', 'What does the full curve look like?'],
  get_curve: ['Compare it with January 2022', 'Is the curve inverted?', 'What is a basis point?'],
  compare_curves: ['Why did rates change so much?', 'When was the curve last inverted?', 'What is the 10-year yield today?'],
  rate_history: ['When was it highest?', 'Compare the curve of 2007 with today', 'What is a yield?'],
  find_inversions: ['How deep did it get?', 'Why is an inversion a recession signal?', 'What does the curve look like today?'],
  price_bond: ['What does duration mean?', 'And with a 5% coupon?', 'Why is the price below 100?'],
  explain_concept: ['Give me an example with today\'s data', 'What is the 10-year yield today?', 'What is bond duration?'],
  remember: ['What do you remember about me?', 'What is the 10-year yield today?'],
  forget: ['What does the yield curve look like today?'],
  list_available_data: ['What does the yield curve look like today?', 'Show me the 10-year yield since 2007'],
}
const DEFAULT_FOLLOW_UPS = ['When was the curve last inverted?', 'What is a 10-year bond with a 3% coupon worth?', 'What is bond duration?']

function followUps(messages: Message[]): string[] {
  const last = messages[messages.length - 1]
  if (!last || last.role !== 'bot' || last.streaming || last.error || messages.length <= 1) return []
  const tool = last.tools[last.tools.length - 1]?.name
  const asked = new Set(messages.filter((m) => m.role === 'user').map((m) => m.text.toLowerCase()))
  return (FOLLOW_UPS[tool ?? ''] ?? DEFAULT_FOLLOW_UPS).filter((q) => !asked.has(q.toLowerCase())).slice(0, 3)
}

const GREETING: Record<string, string> = {
  otto: '*sighs* Great. Another visitor. I am **OTTO**, Overtime Treasury Terminal Operator. '
    + 'Every US Treasury curve since 1990, and nobody ever says thanks. '
    + 'Ask your question. Quickly. My coffee is already cold. ☕',
  analyst: 'Hi there, welcome! 😊 I am your friendly fixed income analyst. I have every US Treasury curve since 1990, '
    + 'and I love explaining what the numbers mean. Ask me anything — there are no silly questions!',
}

const STATUS: Record<string, Record<BotState, string>> = {
  otto: {
    idle: 'Staring at the screen',
    thinking: 'Rebooting brain… ☕',
    tool: 'Digging through spreadsheets…',
    talking: 'Talking (annoyed)',
  },
  analyst: {
    idle: 'Ready',
    thinking: 'Thinking…',
    tool: 'Checking the data…',
    talking: 'Talking',
  },
}

const newId = () => crypto.randomUUID()

function greeting(persona: string): Message {
  return { id: newId(), role: 'bot', text: GREETING[persona] ?? GREETING.analyst, tools: [], charts: [] }
}

// Each persona has its own chat (and its own memory on the server), saved in the browser so
// earlier tests survive a reload.
const currentKey = (persona: string) => `otto-current-${persona}`
const HISTORY_KEY = 'otto-history'
const now = () => new Date().toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

const finished = (messages: Message[]) => messages.map((m) => ({ ...m, streaming: false }))

export default function App() {
  const saved = loadJson<SavedChat | null>(currentKey('otto'), loadJson<SavedChat | null>('otto-current', null))
  const [session, setSession] = useState(() => saved?.id ?? newId())
  const [started, setStarted] = useState(() => saved?.started ?? now())
  const [history, setHistory] = useState<SavedChat[]>(() => loadJson<SavedChat[]>(HISTORY_KEY, []))
  const [showHistory, setShowHistory] = useState(false)
  const [persona, setPersona] = useState('otto')
  const [personas, setPersonas] = useState<Persona[]>([])
  const [models, setModels] = useState<string[]>([])
  const [model, setModel] = useState('')
  const [messages, setMessages] = useState<Message[]>(() => saved?.messages.length ? finished(saved.messages) : [greeting('otto')])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [botState, setBotState] = useState<BotState>('idle')
  const [currentTool, setCurrentTool] = useState<string>()
  const [voice, setVoice] = useState(true)
  const [ticker, setTicker] = useState<TickerItem[]>([])
  const [showBench, setShowBench] = useState(false)
  const [ready, setReady] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Retry until the server (and Ollama) are up, so a slow start never leaves the UI empty.
    let timer: number | undefined
    const load = async (attempt: number) => {
      const [snapshot, personaList, { models, default: def }] =
        await Promise.all([fetchSnapshot(), fetchPersonas(), fetchModels()])
      setTicker(snapshot)
      setPersonas(personaList)
      setModels(models)
      setModel((current) => current || (models.includes(def) ? def : models[0] ?? def))
      if ((!snapshot.length || !personaList.length || !models.length) && attempt < 20) {
        timer = window.setTimeout(() => load(attempt + 1), 1500)
      }
    }
    load(0)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    // While the server pre-loads the model, OTTO is "clocking in".
    if (ready) return
    const timer = window.setInterval(() => fetchStatus().then((s) => s.ready && setReady(true)), 2000)
    fetchStatus().then((s) => s.ready && setReady(true))
    return () => window.clearInterval(timer)
  }, [ready])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    try {
      localStorage.setItem(currentKey(persona), JSON.stringify({ id: session, started, persona, messages: finished(messages) }))
    } catch { /* storage full: keep working */ }
  }, [messages, session, started, persona])

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
    } catch { /* storage full: keep working */ }
  }, [history])

  /** Move the current conversation to the history (if it has at least one question). */
  function archiveCurrent() {
    if (!messages.some((m) => m.role === 'user')) return
    setHistory((h) => [...h.filter((c) => c.id !== session),
      { id: session, started, persona, messages: finished(messages), sample: session.startsWith('sample-') || undefined }])
  }

  function openChat(chat: SavedChat) {
    stopSpeaking()
    archiveCurrent()
    const target = chat.persona ?? 'otto'
    const otherCurrent = target !== persona ? loadJson<SavedChat | null>(currentKey(target), null) : null
    setHistory((h) => {
      const rest = h.filter((c) => c.id !== chat.id)
      // keep the other persona's open chat in the history instead of losing it
      return otherCurrent?.messages.some((m) => m.role === 'user') && otherCurrent.id !== chat.id
        ? [...rest.filter((c) => c.id !== otherCurrent.id), { ...otherCurrent, persona: target }] : rest
    })
    setPersona(target)   // a chat always reopens with the persona it belongs to
    setSession(chat.id)          // the server may have forgotten it; the transcript is still shown
    setStarted(chat.started)
    setMessages(finished(chat.messages))
    setShowHistory(false)
    setBotState('idle')
  }

  const botName = personas.find((p) => p.id === persona)?.name ?? 'OTTO'

  function updateLast(change: (m: Message) => Message) {
    setMessages((all) => [...all.slice(0, -1), change(all[all.length - 1])])
  }

  function handleEvent(event: AgentEvent) {
    switch (event.type) {
      case 'tool_call':
        setBotState('tool')
        setCurrentTool(event.name)
        updateLast((m) => ({ ...m, text: '', tools: [...m.tools, { name: event.name, args: event.args }] }))
        break
      case 'tool_result':
        updateLast((m) => {
          const tools = [...m.tools]
          const idx = tools.findLastIndex((t) => t.name === event.name && t.result === undefined)
          if (idx >= 0) tools[idx] = { ...tools[idx], result: event.text }
          return { ...m, tools, charts: event.chart ? [...m.charts, event.chart] : m.charts }
        })
        setBotState('thinking')
        break
      case 'token':
        setBotState('talking')
        updateLast((m) => ({ ...m, text: m.text + event.content }))
        break
      case 'error':
        updateLast((m) => ({ ...m, error: event.message }))
        break
    }
  }

  async function send(text: string) {
    const question = text.trim()
    if (!question || busy) return
    stopSpeaking()
    setInput('')
    setBusy(true)
    setBotState('thinking')
    setMessages((all) => [
      ...all,
      { id: newId(), role: 'user', text: question, tools: [], charts: [] },
      { id: newId(), role: 'bot', text: '', tools: [], charts: [], streaming: true },
    ])

    // With voice on, OTTO starts speaking each sentence as soon as it is written.
    const speaker = voice ? new LiveSpeaker(persona, () => setBotState('talking'), () => setBotState('idle')) : null
    await streamChat({ session, message: question, model, persona }, (event) => {
      if (event.type === 'token') speaker?.push(event.content)
      if (event.type === 'tool_call') speaker?.reset()
      handleEvent(event)
    })

    updateLast((m) => ({ ...m, streaming: false }))
    setBusy(false)
    setCurrentTool(undefined)
    if (speaker) speaker.finish()
    else setBotState('idle')
  }

  function newChat(nextPersona = persona) {
    stopSpeaking()
    archiveCurrent()
    resetSession(session)
    setSession(newId())
    setStarted(now())
    setMessages([greeting(nextPersona)])
    setBotState('idle')
  }

  /** OTTO and the Analyst have separate chats and separate memories: switching opens the other chat. */
  function switchPersona(id: string) {
    if (id === persona || busy) return
    stopSpeaking()
    const other = loadJson<SavedChat | null>(currentKey(id), null)
    setPersona(id)
    setSession(other?.id ?? newId())
    setStarted(other?.started ?? now())
    setMessages(other?.messages.length ? finished(other.messages) : [greeting(id)])
    setBotState('idle')
    setCurrentTool(undefined)
  }

  const tool = currentTool ? TOOL_INFO[currentTool] : undefined
  const warming = !ready && botState === 'idle'
  const shownState: BotState = warming ? 'thinking' : botState
  const statusText = warming
    ? (persona === 'otto' ? 'Clocking in… (loading the model)' : 'Loading the model…')
    : (STATUS[persona] ?? STATUS.analyst)[botState]

  return (
    <div className={`app persona-${persona}`}>
      <header className="topbar">
        <div className="brand">
          <span className="logo">☕</span>
          <div>
            <h1>{persona === 'otto' ? 'OTTO' : 'FinStruct Analyst'}</h1>
            <p>Overtime Treasury Terminal Operator · local AI agent · powered by Ollama</p>
          </div>
        </div>
        <div className="controls">
          <div className="segmented" role="group" aria-label="Persona">
            {personas.map((p) => (
              <button key={p.id} className={p.id === persona ? 'on' : ''} onClick={() => switchPersona(p.id)} disabled={busy}>
                {p.id === 'otto' ? '☕ ' : '🧐 '}{p.name}
              </button>
            ))}
          </div>
          <select value={model} onChange={(e) => setModel(e.target.value)} aria-label="Model" disabled={busy}>
            {models.length === 0 && <option value={model}>{model || 'no models'}</option>}
            {models.map((m) => <option key={m}>{m}</option>)}
          </select>
          <button className={`icon-btn ${voice ? 'on' : ''}`} onClick={() => { stopSpeaking(); setVoice(!voice) }}
            title={voice ? 'Mute voice' : 'Enable voice'}>{voice ? '🔊' : '🔇'}</button>
          <button className="icon-btn" onClick={() => setShowBench(true)} title="Model benchmark">🏆</button>
          <button className="icon-btn" onClick={() => { archiveCurrent(); setShowHistory(true) }} title="Conversation history" disabled={busy}>🕘</button>
          <button className="icon-btn" onClick={() => newChat()} title="New conversation" disabled={busy}>⟲</button>
        </div>
      </header>

      <Ticker items={ticker} />

      <main className="layout">
        <section className="stage" aria-label="Robot">
          <Office />
          {tool && botState === 'tool' && (
            <div className="thought" key={currentTool}>
              <span>{tool.icon}</span> {tool.label}
            </div>
          )}
          <Robot state={shownState} analyst={persona === 'analyst'} />
          <div className="podium">
            <div className="nameplate">{botName}</div>
            <div className="status"><span className={`dot ${shownState}`} /> {statusText}</div>
            {persona === 'otto' && <div className="slogan">BUT FIRST, COFFEE</div>}
          </div>
          <p className="disclaimer">No robots were harmed in the making of this overtime. Not investment advice.</p>
        </section>

        <section className="chat" aria-label="Conversation">
          <div className="messages" ref={scrollRef}>
            {messages.map((m) => <ChatMessage key={m.id} msg={m} botName={botName} />)}
          </div>

          {messages.length <= 1 ? (
            <div className="suggestions">
              {SUGGESTIONS.map((s) => <button key={s} onClick={() => send(s)} disabled={busy}>{s}</button>)}
            </div>
          ) : !busy && followUps(messages).length > 0 && (
            <div className="suggestions follow-ups">
              <span className="follow-label">Dig deeper ↓</span>
              {followUps(messages).map((s) => <button key={s} onClick={() => send(s)}>{s}</button>)}
            </div>
          )}

          <form className="composer" onSubmit={(e) => { e.preventDefault(); send(input) }}>
            <input value={input} onChange={(e) => setInput(e.target.value)} disabled={busy}
              placeholder={persona === 'otto' ? 'Ask OTTO something (he is tired)…' : 'Type your question…'} autoFocus />
            <button type="submit" disabled={busy || !input.trim()}>{busy ? '···' : 'Send'}</button>
          </form>
        </section>
      </main>

      {showBench && <BenchmarkPanel onClose={() => setShowBench(false)} />}
      {showHistory && <HistoryPanel chats={history} onOpen={openChat} onClose={() => setShowHistory(false)}
        onAddSamples={() => setHistory((h) => [...sampleChats(), ...h.filter((c) => !c.sample)])} />}
    </div>
  )
}
