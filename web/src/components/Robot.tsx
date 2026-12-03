import type { BotState } from '../types'

const MOUTH_BARS = 9

/**
 * OTTO, the Overtime Treasury Terminal Operator: an exhausted office robot with eye bags,
 * a loosened tie and a steaming coffee mug. All the motion lives in CSS, driven by `state`.
 */
export function Robot({ state, analyst }: { state: BotState; analyst: boolean }) {
  return (
    <svg className={`robot state-${state} ${analyst ? 'analyst' : ''}`} viewBox="0 0 320 400" role="img"
      aria-label="OTTO, a tired office robot holding a coffee mug">
      <defs>
        <linearGradient id="steel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e6ecf5" />
          <stop offset="0.55" stopColor="#a9b5c9" />
          <stop offset="1" stopColor="#6d7a92" />
        </linearGradient>
        <linearGradient id="shirt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6f8fc4" />
          <stop offset="1" stopColor="#3f5c91" />
        </linearGradient>
        <linearGradient id="tie" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff6b4a" />
          <stop offset="1" stopColor="#b8321b" />
        </linearGradient>
        <linearGradient id="mug" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c9d2e0" />
        </linearGradient>
        <radialGradient id="glow">
          <stop offset="0" stopColor="var(--eye)" stopOpacity="0.9" />
          <stop offset="1" stopColor="var(--eye)" stopOpacity="0" />
        </radialGradient>
        <clipPath id="visor">
          <rect x="92" y="142" width="136" height="48" rx="24" />
        </clipPath>
      </defs>

      {/* Body: wrinkled shirt, loosened tie, ID badge */}
      <g className="body">
        <path d="M40 400 C40 320 80 290 160 290 C240 290 280 320 280 400 Z" fill="url(#shirt)" />
        <path d="M130 290 L160 318 L190 290 L178 286 L160 302 L142 286 Z" fill="#dfe7f5" />
        <path d="M110 330 C120 345 118 360 112 372 M206 336 C198 350 202 362 208 374" stroke="#2f4775" strokeWidth="2.5"
          fill="none" opacity="0.6" />
        <g className="tie">
          <path d="M154 306 L170 306 L168 318 L156 318 Z" fill="#9a2814" />
          <path d="M156 318 L168 318 L182 384 L170 398 L160 384 Z" fill="url(#tie)" />
        </g>
        {/* Lanyard and badge */}
        <path d="M138 296 L120 352 M182 296 L120 352" stroke="#2bb3a3" strokeWidth="3" fill="none" />
        <g className="badge" transform="rotate(-8 120 368)">
          <rect x="100" y="352" width="42" height="30" rx="4" fill="#f4f6fb" stroke="#9aa7bd" />
          <rect x="104" y="357" width="12" height="14" rx="2" fill="#9aa7bd" />
          <text x="120" y="363" fontSize="6.5" fontWeight="800" fill="#1d2b4f">OTTO</text>
          <text x="120" y="371" fontSize="4.5" fill="#5d6a82">FIXED INC.</text>
          <rect x="104" y="375" width="34" height="3" fill="#2bb3a3" />
        </g>
      </g>

      {/* Neck */}
      <rect x="138" y="252" width="44" height="44" rx="8" fill="#7d8aa3" />
      <rect x="138" y="262" width="44" height="5" fill="#5d6a82" />
      <rect x="138" y="276" width="44" height="5" fill="#5d6a82" />

      <g className="head">
        {/* Bent antenna with a tired, flickering bulb */}
        <path d="M160 76 L160 56 L172 44" stroke="#7d8aa3" strokeWidth="5" fill="none" strokeLinecap="round" />
        <circle className="antenna-glow" cx="175" cy="40" r="18" fill="url(#glow)" />
        <circle className="antenna-bulb" cx="175" cy="40" r="8" />

        {/* Ears */}
        <rect x="56" y="140" width="22" height="58" rx="8" fill="#8a97ae" />
        <rect x="242" y="140" width="22" height="58" rx="8" fill="#8a97ae" />
        <circle className="ear-led" cx="67" cy="169" r="4" />
        <circle className="ear-led" cx="253" cy="169" r="4" />

        {/* Head */}
        <rect x="72" y="76" width="176" height="184" rx="44" fill="url(#steel)" stroke="#5d6a82" strokeWidth="3" />
        <circle cx="88" cy="236" r="3.5" fill="#5d6a82" />
        <circle cx="232" cy="236" r="3.5" fill="#5d6a82" />
        {/* A small dent from banging its head on the desk */}
        <path d="M206 98 q8 4 14 14" stroke="#7d8aa3" strokeWidth="3" fill="none" strokeLinecap="round" />

        {/* Sticky note */}
        <g className="sticky" transform="rotate(-10 112 104)">
          <rect x="86" y="84" width="50" height="40" fill="#ffe36e" />
          <path d="M86 84 h50 v6 h-50 z" fill="#f2cf3d" />
          <text x="91" y="102" fontSize="9" fontWeight="800" fill="#5a4600">TODO:</text>
          <text x="91" y="115" fontSize="9" fill="#5a4600">sleep</text>
        </g>

        {/* Tired eyebrows (outer ends drooping) */}
        <g className="brows">
          <rect x="100" y="128" width="44" height="8" rx="4" fill="#5d6a82" transform="rotate(10 122 132)" />
          <rect x="176" y="128" width="44" height="8" rx="4" fill="#5d6a82" transform="rotate(-10 198 132)" />
        </g>

        {/* Visor, LED eyes and heavy eyelids */}
        <rect x="92" y="142" width="136" height="48" rx="24" fill="#0b1222" />
        <g className="eyes">
          <circle cx="126" cy="168" r="20" fill="url(#glow)" />
          <circle cx="194" cy="168" r="20" fill="url(#glow)" />
          <ellipse className="eye" cx="126" cy="168" rx="11" ry="12" />
          <ellipse className="eye" cx="194" cy="168" rx="11" ry="12" />
        </g>
        <g clipPath="url(#visor)">
          <rect className="lids" x="92" y="120" width="136" height="44" fill="#1a2440" />
        </g>
        <rect x="92" y="142" width="136" height="48" rx="24" fill="none" stroke="#2a3552" strokeWidth="2" />

        {/* Eye bags */}
        <g className="bags">
          <path d="M106 198 q20 14 40 0" stroke="#7d5fa6" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M110 207 q16 9 32 0" stroke="#7d5fa6" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.6" />
          <path d="M174 198 q20 14 40 0" stroke="#7d5fa6" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M178 207 q16 9 32 0" stroke="#7d5fa6" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.6" />
        </g>

        {/* Glasses (analyst persona only) */}
        <g className="glasses">
          <rect x="98" y="144" width="56" height="44" rx="12" fill="none" stroke="#e6ecf5" strokeWidth="4" />
          <rect x="166" y="144" width="56" height="44" rx="12" fill="none" stroke="#e6ecf5" strokeWidth="4" />
          <line x1="154" y1="160" x2="166" y2="160" stroke="#e6ecf5" strokeWidth="4" />
        </g>

        {/* LED mouth grille */}
        <rect x="112" y="218" width="96" height="30" rx="12" fill="#0b1222" />
        <g className="mouth">
          {Array.from({ length: MOUTH_BARS }, (_, i) => (
            <rect key={i} className="mouth-bar" x={120 + i * 9.6} y="223" width="5.5" height="20" rx="2.75"
              style={{ animationDelay: `${(((i * 37) % 100) / 100) * -0.6}s` }} />
          ))}
        </g>
      </g>

      {/* Arm holding the coffee mug (sips now and then) */}
      <g className="arm">
        <path d="M258 356 C284 340 292 318 286 296" stroke="#3f5c91" strokeWidth="26" strokeLinecap="round" fill="none" />
        <g className="mug">
          <g className="steam">
            <path d="M262 236 c-6 -8 6 -14 0 -24" />
            <path d="M276 232 c-6 -8 6 -14 0 -24" />
            <path d="M290 236 c-6 -8 6 -14 0 -24" />
          </g>
          <path d="M302 254 h8 a12 12 0 0 1 0 24 h-8" stroke="#c9d2e0" strokeWidth="6" fill="none" />
          <rect x="252" y="244" width="52" height="54" rx="8" fill="url(#mug)" />
          <ellipse cx="278" cy="246" rx="25" ry="5" fill="#5a3418" />
          <text x="278" y="268" textAnchor="middle" fontSize="9" fontWeight="800" fill="#b8321b">I ♥</text>
          <text x="278" y="281" textAnchor="middle" fontSize="9" fontWeight="800" fill="#1d2b4f">BONDS</text>
          <circle cx="262" cy="292" r="12" fill="url(#steel)" />
        </g>
      </g>
    </svg>
  )
}
