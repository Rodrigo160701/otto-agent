import type { AgentEvent, BenchmarkRow, Persona, TickerItem } from './types'

async function getJson<T>(url: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(url)
    return res.ok ? ((await res.json()) as T) : fallback
  } catch {
    return fallback
  }
}

export const fetchModels = () =>
  getJson<{ models: string[]; default: string }>('/api/models', { models: [], default: 'qwen2.5:3b' })

export const fetchStatus = () => getJson<{ ready: boolean }>('/api/status', { ready: false })

export const fetchPersonas = () => getJson<Persona[]>('/api/personas', [])

export const fetchSnapshot = () => getJson<TickerItem[]>('/api/snapshot', [])

export const fetchBenchmark = () =>
  getJson<{ results: BenchmarkRow[]; date?: string }>('/api/benchmark', { results: [] })

export async function resetSession(session: string) {
  await fetch('/api/reset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session }),
  }).catch(() => undefined)
}

/** Send a message and call onEvent for every event the agent streams back (NDJSON). */
export async function streamChat(
  body: { session: string; message: string; model: string; persona: string },
  onEvent: (event: AgentEvent) => void,
) {
  let res: Response
  try {
    res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    onEvent({ type: 'error', message: 'Cannot reach the server. Is python server.py running?' })
    return
  }
  if (!res.ok || !res.body) {
    onEvent({ type: 'error', message: `The server answered ${res.status}.` })
    return
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      if (line.trim()) onEvent(JSON.parse(line) as AgentEvent)
    }
  }
}
