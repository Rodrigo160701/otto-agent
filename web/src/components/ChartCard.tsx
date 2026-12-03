import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceDot,
  ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import type { Chart } from '../types'

const COLORS = ['#f5c542', '#ff4b55', '#38e1ff', '#b48cff']
const TERM_TICKS = [1 / 12, 0.25, 0.5, 1, 2, 5, 10, 30]
const AXIS = { stroke: '#7d8aa3', fontSize: 11 }
const TOOLTIP = {
  contentStyle: { background: '#0b1222', border: '1px solid #f5c54255', borderRadius: 10, fontSize: 12 },
  labelStyle: { color: '#f5c542' },
}

const termLabel = (t: number) => (t < 1 ? `${Math.round(t * 12)}M` : `${t}Y`)
const pct = (v: number) => `${v.toFixed(2)}%`

function CurveChart({ chart }: { chart: Extract<Chart, { kind: 'curve' }> }) {
  return (
    <LineChart margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
      <CartesianGrid stroke="#ffffff10" />
      <XAxis dataKey="x" type="number" scale="log" domain={[1 / 12, 30]} ticks={TERM_TICKS}
        tickFormatter={termLabel} allowDuplicatedCategory={false} {...AXIS} />
      <YAxis tickFormatter={(v: number) => `${v}%`} domain={['auto', 'auto']} {...AXIS} />
      <Tooltip {...TOOLTIP} labelFormatter={(v) => `Maturity ${termLabel(Number(v))}`}
        formatter={(v) => pct(Number(v))} />
      {chart.series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
      {chart.series.map((s, i) => (
        <Line key={s.name} name={s.name} data={s.points.map(([x, y]) => ({ x, y }))} dataKey="y"
          stroke={COLORS[i % COLORS.length]} strokeWidth={3} dot={{ r: 3 }} isAnimationActive />
      ))}
      {chart.highlight && (
        <ReferenceDot x={chart.highlight[0]} y={chart.highlight[1]} r={7} fill="#ff4b55" stroke="#fff" strokeWidth={2} />
      )}
    </LineChart>
  )
}

function TimeseriesChart({ chart }: { chart: Extract<Chart, { kind: 'timeseries' }> }) {
  const data = chart.series[0].points.map(([d, y]) => ({ d: String(d), y }))
  const values = data.map((p) => p.y)
  const max = Math.max(...values)
  const min = Math.min(...values)
  // Gradient split at zero: gold above, red below (curve inversion).
  const zero = chart.zeroLine && max > 0 && min < 0 ? max / (max - min) : chart.zeroLine && max <= 0 ? 0 : 1
  const id = `grad-${chart.title.replace(/\W/g, '')}`
  return (
    <AreaChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset={0} stopColor="#f5c542" stopOpacity={0.55} />
          <stop offset={zero} stopColor="#f5c542" stopOpacity={0.08} />
          <stop offset={zero} stopColor="#ff4b55" stopOpacity={0.15} />
          <stop offset={1} stopColor="#ff4b55" stopOpacity={0.6} />
        </linearGradient>
        <linearGradient id={`${id}-line`} x1="0" y1="0" x2="0" y2="1">
          <stop offset={zero} stopColor="#f5c542" />
          <stop offset={zero} stopColor="#ff4b55" />
        </linearGradient>
      </defs>
      <CartesianGrid stroke="#ffffff10" />
      <XAxis dataKey="d" minTickGap={48} tickFormatter={(d: string) => d.slice(0, 7)} {...AXIS} />
      <YAxis domain={['auto', 'auto']} tickFormatter={(v: number) => `${v}${chart.unit === '%' ? '%' : ''}`} {...AXIS} />
      <Tooltip {...TOOLTIP} formatter={(v) => `${Number(v).toFixed(chart.unit === '%' ? 2 : 0)} ${chart.unit}`} />
      {chart.zeroLine && <ReferenceLine y={0} stroke="#ffffff88" strokeDasharray="4 4" />}
      <Area type="monotone" dataKey="y" name={chart.series[0].name} stroke={`url(#${id}-line)`} strokeWidth={2}
        fill={`url(#${id})`} />
    </AreaChart>
  )
}

function BondChart({ chart }: { chart: Extract<Chart, { kind: 'bar' }> }) {
  return (
    <BarChart data={chart.bars} margin={{ top: 8, right: 16, bottom: 0, left: -8 }}>
      <CartesianGrid stroke="#ffffff10" vertical={false} />
      <XAxis dataKey="label" minTickGap={12} {...AXIS} />
      <YAxis {...AXIS} />
      <Tooltip {...TOOLTIP} cursor={{ fill: '#ffffff0d' }} formatter={(v) => Number(v).toFixed(2)} />
      <Bar dataKey="value" name="Present value" radius={[4, 4, 0, 0]}>
        {chart.bars.map((b, i) => (
          <Cell key={b.label} fill={i === chart.bars.length - 1 ? '#ff4b55' : '#f5c542'} />
        ))}
      </Bar>
    </BarChart>
  )
}

export function ChartCard({ chart }: { chart: Chart }) {
  return (
    <figure className="chart-card">
      <figcaption>{chart.title}</figcaption>
      <div className="chart-body">
        <ResponsiveContainer width="100%" height="100%">
          {chart.kind === 'curve' ? <CurveChart chart={chart} />
            : chart.kind === 'timeseries' ? <TimeseriesChart chart={chart} />
              : <BondChart chart={chart} />}
        </ResponsiveContainer>
      </div>
    </figure>
  )
}
