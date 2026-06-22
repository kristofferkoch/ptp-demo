import { motion } from 'framer-motion'

interface Props {
  animate?: boolean
}

export function PIBlockDiagram({ animate = true }: Props) {
  const W = 580
  const H = 160

  const blocks = [
    { id: 'ref',   x: 10,  y: 65, w: 60,  h: 30, label: 'PTP\nMaster', color: '#F59E0B' },
    { id: 'diff',  x: 90,  y: 65, w: 40,  h: 30, label: '−',           color: '#9CA3AF' },
    { id: 'pi',    x: 160, y: 55, w: 80,  h: 50, label: 'PI\nFilter',  color: '#3B82F6' },
    { id: 'vco',   x: 270, y: 55, w: 80,  h: 50, label: 'Oscillator\n(TCXO)',  color: '#8B5CF6' },
    { id: 'clock', x: 380, y: 55, w: 80,  h: 50, label: 'Local\nClock',color: '#10B981' },
    { id: 'ts',    x: 490, y: 65, w: 70,  h: 30, label: 'Timestamps\nt1–t4', color: '#6B7280' },
  ]

  const arrows = [
    { x1: 70,  y1: 80, x2: 90,  y2: 80, label: 'reference time' },
    { x1: 130, y1: 80, x2: 160, y2: 80, label: 'error (OFM)' },
    { x1: 240, y1: 80, x2: 270, y2: 80, label: 'freq adj (ppb)' },
    { x1: 350, y1: 80, x2: 380, y2: 80, label: '' },
    { x1: 460, y1: 80, x2: 490, y2: 80, label: '' },
  ]

  const feedbackPath = 'M 525 95 L 525 130 L 110 130 L 110 95'

  const dotVariants = {
    animate: {
      x: [0, 430, 430, 430, -415],
      transition: { duration: 4, repeat: Infinity, ease: 'linear' },
    },
  }

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-xl mx-auto" style={{ minWidth: 400 }}
        role="img" aria-label="PTP PI servo control loop block diagram">

        {/* Feedback arc */}
        <path d={feedbackPath} fill="none" stroke="#374151" strokeWidth="1.5" strokeDasharray="4,2" />
        <text x="310" y="145" textAnchor="middle" fill="#4B5563" fontSize="9" fontFamily="monospace">feedback (phase measurement)</text>

        {/* Arrows */}
        {arrows.map((a, i) => (
          <g key={i}>
            <line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} stroke="#4B5563" strokeWidth="1.5" markerEnd="url(#arrow)" />
            {a.label && (
              <text x={(a.x1 + a.x2) / 2} y={a.y1 - 6} textAnchor="middle" fill="#4B5563" fontSize="9" fontFamily="monospace">
                {a.label}
              </text>
            )}
          </g>
        ))}

        {/* Blocks */}
        {blocks.map(b => (
          <g key={b.id}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="6"
              fill="#111827" stroke={b.color} strokeWidth="1.5" />
            {b.label.split('\n').map((line, i) => (
              <text key={i} x={b.x + b.w / 2} y={b.y + b.h / 2 + (i - (b.label.split('\n').length - 1) / 2) * 13}
                textAnchor="middle" fill={b.color} fontSize="10" fontWeight="500" fontFamily="monospace">
                {line}
              </text>
            ))}
          </g>
        ))}

        {/* Animated signal dot */}
        {animate && (
          <motion.circle
            cx={70} cy={80} r={4} fill="#3B82F6" opacity={0.9}
            variants={dotVariants}
            animate="animate"
          />
        )}

        {/* Arrow marker */}
        <defs>
          <marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
            <path d="M 0 0 L 8 4 L 0 8 z" fill="#4B5563" />
          </marker>
        </defs>
      </svg>
    </div>
  )
}
