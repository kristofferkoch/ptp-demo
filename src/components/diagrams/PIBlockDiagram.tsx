import { motion } from 'framer-motion'

interface Props {
  animate?: boolean
}

export function PIBlockDiagram({ animate = true }: Props) {
  const W = 700
  const H = 184
  const cy = 96 // signal-chain centre line

  const blocks = [
    { id: 'ref',   x: 12,  y: 79, w: 66, h: 34, label: 'PTP\nMaster',        color: '#F59E0B' },
    { id: 'diff',  x: 125, y: 79, w: 38, h: 34, label: '−',                  color: '#9CA3AF' },
    { id: 'pi',    x: 210, y: 70, w: 84, h: 52, label: 'PI\nFilter',         color: '#3B82F6' },
    { id: 'vco',   x: 341, y: 70, w: 92, h: 52, label: 'Oscillator\n(TCXO)', color: '#8B5CF6' },
    { id: 'clock', x: 480, y: 70, w: 76, h: 52, label: 'Local\nClock',       color: '#10B981' },
    { id: 'ts',    x: 603, y: 79, w: 86, h: 34, label: 'Timestamps\nt1–t4',  color: '#6B7280' },
  ]

  // Connector arrows between block edges (label drawn above the blocks).
  const arrows = [
    { x1: 78,  x2: 125, label: 'reference' },
    { x1: 163, x2: 210, label: 'error (OFM)' },
    { x1: 294, x2: 341, label: 'freq adj (ppb)' },
    { x1: 433, x2: 480, label: '' },
    { x1: 556, x2: 603, label: '' },
  ]

  // Feedback: from Timestamps down, back along the bottom, up into the summing junction.
  const feedbackPath = 'M 646 113 L 646 152 L 144 152 L 144 113'

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-2xl mx-auto" style={{ minWidth: 520 }}
        role="img" aria-label="PTP PI servo control loop block diagram">

        <defs>
          <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
            <path d="M 0 0 L 8 4 L 0 8 z" fill="#6B7280" />
          </marker>
          <marker id="arrowFb" markerWidth="9" markerHeight="9" refX="6" refY="4.5" orient="auto">
            <path d="M 0 0 L 9 4.5 L 0 9 z" fill="#9CA3AF" />
          </marker>
        </defs>

        {/* Feedback path with a visible arrowhead into the summing junction */}
        <path d={feedbackPath} fill="none" stroke="#6B7280" strokeWidth="1.5" strokeDasharray="4,2"
          markerEnd="url(#arrowFb)" />
        <text x={395} y={168} textAnchor="middle" fill="#9CA3AF" fontSize="9.5" fontFamily="monospace">
          feedback (phase measurement)
        </text>

        {/* Arrow lines */}
        {arrows.map((a, i) => (
          <line key={i} x1={a.x1} y1={cy} x2={a.x2} y2={cy} stroke="#6B7280" strokeWidth="1.5" markerEnd="url(#arrow)" />
        ))}

        {/* Blocks */}
        {blocks.map(b => (
          <g key={b.id}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="6" fill="#111827" stroke={b.color} strokeWidth="1.5" />
            {b.label.split('\n').map((line, i, arr) => (
              <text key={i} x={b.x + b.w / 2} y={b.y + b.h / 2 + (i - (arr.length - 1) / 2) * 12 + 1}
                textAnchor="middle" fill={b.color} fontSize="10" fontWeight="500" fontFamily="monospace">
                {line}
              </text>
            ))}
          </g>
        ))}

        {/* Animated signal dot */}
        {animate && (
          <motion.circle
            cy={cy} r={4} fill="#3B82F6"
            initial={{ cx: 80 }}
            animate={{ cx: [80, 590, 590] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
          />
        )}

        {/* Arrow labels — drawn last, above the blocks, so nothing covers them */}
        {arrows.filter(a => a.label).map((a, i) => (
          <text key={i} x={(a.x1 + a.x2) / 2} y={60} textAnchor="middle"
            fill="#9CA3AF" fontSize="9" fontFamily="monospace">
            {a.label}
          </text>
        ))}
      </svg>
    </div>
  )
}
