import { useEffect, useState } from 'react'
import type { ToolStep } from '../types'

const THINKING = [
  'BOOTING OTTO-OS v1.990 ...',
  'LOADING COFFEE.EXE ......... OK',
  'READING YOUR QUESTION ......',
  'CHOOSING THE RIGHT TOOL ....',
  'ASKING GARY FOR APPROVAL ... DENIED',
  'DOING IT ANYWAY ............',
]

const SEARCHING: Record<string, string[]> = {
  get_rate: ['OPENING TREASURY ARCHIVE 1990-TODAY', 'LOCATING DATE ROW .........', 'INTERPOLATING MATURITIES ...'],
  get_curve: ['PULLING 14 MATURITIES .....', 'PLOTTING THE CURVE ........'],
  compare_curves: ['LOADING TWO CURVES ........', 'SUBTRACTING ... IN BASIS POINTS'],
  rate_history: ['SCANNING ~9,200 DAILY ROWS .', 'COMPUTING MAX / MIN / AVG ..'],
  find_inversions: ['SCANNING 10Y - 2Y SPREAD ...', 'HUNTING FOR INVERSIONS ....', 'RECESSION ALARM CHECK ......'],
  price_bond: ['BOOTSTRAPPING ZERO CURVE ..', 'DISCOUNTING CASH FLOWS .....', 'SOLVING FOR YTM ............'],
  explain_concept: ['EMBEDDING YOUR QUESTION ...', 'SEARCHING GLOSSARY (RAG) ...', 'RANKING BY COSINE SIMILARITY'],
  remember: ['OPENING MEMORY.JSON ........', 'WRITING IT DOWN ............'],
  forget: ['OPENING MEMORY.JSON ........', 'SHREDDING ..................'],
  list_available_data: ['LISTING THE ARCHIVE ........'],
}

/** Old green-phosphor computer that "works" while OTTO is thinking or running a tool. */
export function RetroTerminal({ tools }: { tools: ToolStep[] }) {
  const running = tools.length > 0 ? tools[tools.length - 1] : undefined
  const script = running
    ? [`> RUN ${running.name.toUpperCase()}(${Object.values(running.args ?? {}).map(String).join(', ')})`,
       ...(SEARCHING[running.name] ?? ['WORKING ...']).map((l) => '> ' + l),
       '> CROSS-CHECKING NUMBERS ....', '> WRITING THE ANSWER ........']
    : THINKING.map((l) => '> ' + l)

  const [shown, setShown] = useState(0)     // characters typed so far over the whole script
  const full = script.join('\n')
  useEffect(() => setShown(0), [running?.name])
  useEffect(() => {
    // Type the script, pause a moment at the end, then loop.
    const t = window.setInterval(() => setShown((n) => (n >= full.length + 50 ? 0 : n + 2)), 35)
    return () => window.clearInterval(t)
  }, [full])

  const typed = Math.min(shown, full.length)
  const lines = full.slice(0, typed).split('\n').slice(-5)
  const progress = Math.round((typed / full.length) * 16)

  return (
    <div className="retro" aria-label="OTTO is working">
      <div className="retro-screen">
        {lines.map((l, i) => <div key={i}>{l}{i === lines.length - 1 && <span className="retro-cursor">█</span>}</div>)}
        <div className="retro-bar">[{'■'.repeat(progress)}{'·'.repeat(16 - progress)}]</div>
      </div>
      <div className="retro-base">
        <span className="retro-led" /> <span className="retro-led disk" /> <span className="retro-label">OTTO-PC 486</span>
        <span className="retro-floppy" />
      </div>
    </div>
  )
}
