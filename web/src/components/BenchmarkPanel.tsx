import { useEffect, useState } from 'react'
import { fetchBenchmark } from '../api'
import type { BenchmarkRow } from '../types'

/** Results of benchmark.py: which local model is the best agent? */
export function BenchmarkPanel({ onClose }: { onClose: () => void }) {
  const [rows, setRows] = useState<BenchmarkRow[] | null>(null)
  const [date, setDate] = useState<string>()

  useEffect(() => {
    fetchBenchmark().then((b) => {
      setRows([...b.results].sort((a, z) => z.answer_accuracy - a.answer_accuracy))
      setDate(b.date)
    })
  }, [])

  const best = rows?.[0]?.model
  return (
    <div className="overlay" onClick={onClose}>
      <div className="panel" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>🏆 Model benchmark</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </header>
        {rows === null ? <p className="muted">Loading…</p> : rows.length === 0 ? (
          <p className="muted">No results yet. Run <code>python benchmark.py</code>.</p>
        ) : (
          <>
            <p className="muted">
              {rows[0].questions} questions with a known answer per model{date ? ` · ${date}` : ''}.
              Tool accuracy = calls the right tool; answer accuracy = the correct number appears in the answer.
            </p>
            <div className="bench">
              {rows.map((r) => (
                <div key={r.model} className={`bench-row ${r.model === best ? 'best' : ''}`}>
                  <div className="bench-model">{r.model === best && '👑 '}{r.model}</div>
                  <Meter label="Tool" value={r.tool_accuracy} />
                  <Meter label="Answer" value={r.answer_accuracy} />
                  <div className="bench-time">{r.avg_seconds.toFixed(1)} s<small>/question</small></div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div className="meter">
      <span>{label}</span>
      <div className="meter-track"><div className="meter-fill" style={{ width: `${value * 100}%` }} /></div>
      <b>{Math.round(value * 100)}%</b>
    </div>
  )
}
