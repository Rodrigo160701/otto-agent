export type Point = [number | string, number]

export interface Series {
  name: string
  points: Point[]
}

export type Chart =
  | { kind: 'curve'; title: string; series: Series[]; highlight?: [number, number] }
  | { kind: 'timeseries'; title: string; unit: string; zeroLine?: boolean; series: Series[] }
  | { kind: 'bar'; title: string; bars: { label: string; value: number }[] }

export type AgentEvent =
  | { type: 'tool_call'; name: string; args: Record<string, unknown> }
  | { type: 'tool_result'; name: string; text: string; chart: Chart | null }
  | { type: 'token'; content: string }
  | { type: 'done' }
  | { type: 'error'; message: string }

export interface ToolStep {
  name: string
  args: Record<string, unknown>
  result?: string
}

export interface Message {
  id: string
  role: 'user' | 'bot'
  text: string
  tools: ToolStep[]
  charts: Chart[]
  error?: string
  streaming?: boolean
}

export interface TickerItem {
  term: string
  rate: number
  change: number
  date: string
}

export interface Persona {
  id: string
  name: string
}

export type BotState = 'idle' | 'thinking' | 'tool' | 'talking'

export interface BenchmarkRow {
  model: string
  tool_accuracy: number
  answer_accuracy: number
  avg_seconds: number
  questions: number
}
