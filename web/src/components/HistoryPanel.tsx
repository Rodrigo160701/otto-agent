import type { Message } from '../types'

export interface SavedChat {
  id: string
  started: string
  messages: Message[]
}

/** Past conversations, saved in the browser, so earlier tests can be shown again. */
export function HistoryPanel({ chats, onOpen, onClose }: {
  chats: SavedChat[]
  onOpen: (chat: SavedChat) => void
  onClose: () => void
}) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="panel" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>🕘 Conversation history</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </header>
        {chats.length === 0 ? <p className="muted">No earlier conversations yet.</p> : (
          <div className="history">
            {[...chats].reverse().map((c) => {
              const questions = c.messages.filter((m) => m.role === 'user')
              return (
                <button key={c.id} className="history-row" onClick={() => onOpen(c)}>
                  <span className="history-date">{c.started} · {questions.length} question{questions.length === 1 ? '' : 's'}</span>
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
