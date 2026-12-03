/** Night-time office behind OTTO: city window, wall clock stuck at overtime, flickering light. */

const BUILDINGS = [
  [0, 70, 34], [36, 40, 26], [64, 86, 30], [96, 56, 22], [120, 100, 36], [158, 64, 28], [188, 90, 24],
  [214, 48, 30], [246, 78, 34],
] as const

export function Office() {
  return (
    <svg className="office" viewBox="0 0 420 680" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      <defs>
        <linearGradient id="night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1640" />
          <stop offset="1" stopColor="#2a2350" />
        </linearGradient>
        <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1c2742" />
          <stop offset="1" stopColor="#131b30" />
        </linearGradient>
      </defs>

      <rect width="420" height="680" fill="url(#wall)" />
      {/* Fluorescent tube */}
      <rect className="tube" x="130" y="10" width="160" height="8" rx="4" />
      <ellipse className="tube-glow" cx="210" cy="14" rx="200" ry="70" />

      {/* Window with the city at night */}
      <g transform="translate(36 60)">
        <rect width="282" height="170" rx="6" fill="url(#night)" stroke="#3a4766" strokeWidth="8" />
        <circle cx="236" cy="38" r="14" fill="#f4f1d0" opacity="0.85" />
        {BUILDINGS.map(([x, h, w], i) => (
          <g key={i}>
            <rect x={x + 4} y={170 - h} width={w} height={h} fill="#0a0f24" />
            {Array.from({ length: Math.floor(h / 14) }, (_, row) =>
              Array.from({ length: Math.floor(w / 10) }, (_, col) => (
                (row * 7 + col * 3 + i) % 4 === 0 && (
                  <rect key={`${row}-${col}`} className="lit" x={x + 8 + col * 10} y={176 - h + row * 14} width="4" height="6"
                    style={{ animationDelay: `${(row + col + i) % 7}s` }} />
                )
              )),
            )}
          </g>
        ))}
        <line x1="141" y1="0" x2="141" y2="170" stroke="#3a4766" strokeWidth="6" />
      </g>

      {/* Wall clock: always overtime */}
      <g transform="translate(362 96)">
        <circle r="30" fill="#e9eefb" stroke="#3a4766" strokeWidth="5" />
        {Array.from({ length: 12 }, (_, i) => (
          <line key={i} x1="0" y1="-24" x2="0" y2="-20" stroke="#1d2b4f" strokeWidth="2" transform={`rotate(${i * 30})`} />
        ))}
        <line x1="0" y1="0" x2="0" y2="-14" stroke="#1d2b4f" strokeWidth="4" strokeLinecap="round" transform="rotate(354)" />
        <line x1="0" y1="0" x2="0" y2="-22" stroke="#1d2b4f" strokeWidth="3" strokeLinecap="round" transform="rotate(282)">
          {/* Time flies when you are doing overtime */}
          <animateTransform attributeName="transform" type="rotate" from="282" to="642" dur="40s" repeatCount="indefinite" />
        </line>
        <circle r="3" fill="#ff4b55" />
      </g>

      {/* Motivational poster */}
      <g transform="translate(330 160) rotate(3)">
        <rect width="72" height="88" fill="#e9eefb" />
        <rect x="6" y="6" width="60" height="50" fill="#38507f" />
        <path d="M6 56 L28 30 L42 44 L52 34 L66 50 L66 56 Z" fill="#1d2b4f" />
        <text x="36" y="70" textAnchor="middle" fontSize="8" fontWeight="800" fill="#1d2b4f">SYNERGY</text>
        <text x="36" y="80" textAnchor="middle" fontSize="5" fill="#5d6a82">it's a bond thing</text>
      </g>

      {/* Office plant (thriving, unlike OTTO) */}
      <g transform="translate(28 330)">
        <path d="M20 0 C0 -30 10 -50 22 -60 M24 0 C30 -40 50 -50 58 -48 M22 0 C18 -30 -6 -34 -12 -30"
          stroke="#2f8f5b" strokeWidth="9" fill="none" strokeLinecap="round" />
        <path d="M2 0 h44 l-6 34 h-32 z" fill="#b8693a" />
      </g>
    </svg>
  )
}
