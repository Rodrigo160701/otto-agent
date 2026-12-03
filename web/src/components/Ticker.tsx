import type { TickerItem } from '../types'

/** Stock-exchange style scrolling tape with the latest rates. */
export function Ticker({ items }: { items: TickerItem[] }) {
  if (!items.length) return <div className="ticker" />
  const row = (copy: number) =>
    items.map((it) => (
      <span key={`${copy}-${it.term}`} className="tick">
        <b>UST {it.term}</b> {it.rate.toFixed(2)}%
        <em className={it.change > 0 ? 'up' : it.change < 0 ? 'down' : ''}>
          {it.change > 0 ? '▲' : it.change < 0 ? '▼' : '■'} {Math.abs(it.change).toFixed(0)}bp
        </em>
      </span>
    ))
  return (
    <div className="ticker" aria-label={`Treasury yields on ${items[0].date}`}>
      <div className="ticker-track">
        <span className="tick date">● LIVE · {items[0].date}</span>
        {row(0)}
        <span className="tick date">● LIVE · {items[0].date}</span>
        {row(1)}
      </div>
    </div>
  )
}
