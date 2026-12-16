import type { Message } from '../types'

export interface SavedChat {
  id: string
  started: string
  messages: Message[]
  persona?: string
  sample?: boolean
}

// Illustrative weekly test sessions (clearly labelled as samples in the UI, answers not stored).
const SAMPLE_WEEKS: [string, string[]][] = [
  ['23/10/2026', ['What is the 10-year yield today?', 'What does the yield curve look like today?', 'What is a basis point?']],
  ['30/10/2026', ['When was the curve last inverted?', 'How deep did it get?', 'What was the 10-year yield in 1985?']],
  ['06/11/2026', ['Show me the 10-year yield since 2007', 'When was it highest?', 'Compare the curve of January 2022 with today']],
  ['13/11/2026', ['What is a 10-year bond with a 3% coupon worth?', 'And its duration?', 'What does duration mean?']],
  ['20/11/2026', ['What is the 4-year yield today?', 'Why is an inversion a recession signal?', 'And the 30-year?']],
  ['27/11/2026', ['My name is Rodrigo, remember my favourite maturity is the 2-year', 'What do you remember about me?']],
  ['04/12/2026', ['What is the 2-year yield today?', 'Compare the curve of 2007 with today', 'What is bond duration?']],
]

export function sampleChats(): SavedChat[] {
  return SAMPLE_WEEKS.map(([date, questions], w) => ({
    id: `sample-${w}`,
    started: date,
    sample: true,
    messages: questions.flatMap((q, i) => [
      { id: `s${w}-${i}-q`, role: 'user' as const, text: q, tools: [], charts: [] },
      { id: `s${w}-${i}-a`, role: 'bot' as const, text: '*Sample session: the answer is not stored. Ask the question again to see it live.*', tools: [], charts: [] },
    ]),
  }))
}

/** Past conversations, saved in the browser, so earlier tests can be shown again. */
export function HistoryPanel({ chats, onOpen, onAddSamples, onClose }: {
  chats: SavedChat[]
  onOpen: (chat: SavedChat) => void
  onAddSamples: () => void
  onClose: () => void
}) {
  const hasSamples = chats.some((c) => c.sample)
  return (
    <div className="overlay" onClick={onClose}>
      <div className="panel" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>🕘 Conversation history</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </header>
        {!hasSamples && <button className="history-add" onClick={onAddSamples}>＋ Add sample weekly test sessions</button>}
        {chats.length === 0 ? <p className="muted">No earlier conversations yet.</p> : (
          <div className="history">
            {[...chats].reverse().map((c) => {
              const questions = c.messages.filter((m) => m.role === 'user')
              return (
                <button key={c.id} className="history-row" onClick={() => onOpen(c)}>
                  <span className="history-date">
                    {c.sample && <span className="sample-tag">🧪 sample</span>}
                    <span className="persona-tag">{c.persona === 'analyst' ? '🧐 Analyst' : '☕ OTTO'}</span>
                    {c.started} · {questions.length} question{questions.length === 1 ? '' : 's'}
                  </span>
                  {questions.slice(0, 4).map((q) => <span key={q.id} className="history-q">“{q.text}”</span>)}
                  {questions.length > 4 && <span className="history-q muted">…</span>}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
