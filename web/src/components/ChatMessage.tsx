import { RetroTerminal } from './RetroTerminal'
import { Fragment, useState, type ReactNode } from 'react'
import type { Message, ToolStep } from '../types'
import { ChartCard } from './ChartCard'

export const TOOL_INFO: Record<string, { icon: string; label: string }> = {
  list_available_data: { icon: '🗂️', label: 'Available data' },
  get_rate: { icon: '🎯', label: 'Single rate' },
  get_curve: { icon: '📈', label: 'Yield curve' },
  compare_curves: { icon: '⚖️', label: 'Compare curves' },
  rate_history: { icon: '🕰️', label: 'History' },
  find_inversions: { icon: '🚨', label: 'Inversions' },
  price_bond: { icon: '💵', label: 'Price bond' },
  explain_concept: { icon: '📚', label: 'Glossary (RAG)' },
  remember: { icon: '🧠', label: 'Remember' },
  forget: { icon: '🧹', label: 'Forget' },
}

/** Tiny markdown: **bold**, *italic* and "- " bullet lists. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong>
      : part.startsWith('*') && part.endsWith('*') && part.length > 2 ? <em key={i}>{part.slice(1, -1)}</em>
        : <Fragment key={i}>{part}</Fragment>,
  )
}

function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = []
  let bullets: string[] = []
  const flush = () => {
    if (bullets.length) blocks.push(<ul key={blocks.length}>{bullets.map((b, i) => <li key={i}>{inline(b)}</li>)}</ul>)
    bullets = []
  }
  for (const line of text.split('\n')) {
    const bullet = line.match(/^\s*(?:[-•]|\d+\.)\s+(.*)/)
    if (bullet) bullets.push(bullet[1])
    else {
      flush()
      if (line.trim()) blocks.push(<p key={blocks.length}>{inline(line.replace(/^#+\s*/, ''))}</p>)
    }
  }
  flush()
  return <>{blocks}</>
}

function ToolChip({ step }: { step: ToolStep }) {
  const [open, setOpen] = useState(false)
  const info = TOOL_INFO[step.name] ?? { icon: '🛠️', label: step.name }
  const args = Object.values(step.args).map(String).filter(Boolean).join(' · ')
  return (
    <div className={`tool-chip ${step.result === undefined ? 'running' : ''} ${step.result?.startsWith('Error') ? 'failed' : ''}`}>
      <button onClick={() => setOpen(!open)} title="See what the tool did">
        <span>{info.icon}</span> <b>{info.label}</b>
        {args && <code>{args}</code>}
        <i>{step.result === undefined ? '…' : open ? '▴' : '▾'}</i>
      </button>
      {open && step.result && (
        <pre>
          <span className="fn">{step.name}</span>({JSON.stringify(step.args)}){'\n\n'}{step.result}
        </pre>
      )}
    </div>
  )
}

export function ChatMessage({ msg, botName }: { msg: Message; botName: string }) {
  if (msg.role === 'user') {
    return <div className="msg user"><div className="bubble">{msg.text}</div></div>
  }
  return (
    <div className="msg bot">
      <div className="msg-author">{botName}</div>
      {msg.tools.length > 0 && <div className="tools">{msg.tools.map((t, i) => <ToolChip key={i} step={t} />)}</div>}
      {msg.charts.map((c, i) => <ChartCard key={i} chart={c} />)}
      {msg.streaming && !msg.text && <RetroTerminal tools={msg.tools} />}
      {msg.text && (
        <div className="bubble">
          <Markdown text={msg.text} />
          {msg.streaming && <span className="caret" />}
        </div>
      )}
      {msg.error && <div className="bubble error">⚠️ {msg.error}</div>}
    </div>
  )
}
