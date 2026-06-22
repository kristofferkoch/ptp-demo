import { useEffect } from 'react'
import { useAnimation } from '../../hooks/useAnimation'

// Frame definitions for the 4-message PTP exchange
// Each frame adds one more visual element
const TOTAL_FRAMES = 12

interface Message {
  id: string
  fromMaster: boolean
  label: string
  timestamp: string
  color: string
  frame: number       // first frame this arrow is visible
  labelFrame: number  // first frame the timestamp label appears
  y: number           // vertical position (0–1)
}

const MESSAGES: Message[] = [
  { id: 'sync',       fromMaster: true,  label: 'Sync',        timestamp: 't₁',        color: '#3B82F6', frame: 1, labelFrame: 2,  y: 0.15 },
  { id: 'followup',   fromMaster: true,  label: 'Follow_Up',   timestamp: 't₁ (embed)', color: '#6366F1', frame: 3, labelFrame: 4,  y: 0.35 },
  { id: 'delayreq',   fromMaster: false, label: 'Delay_Req',   timestamp: 't₃',        color: '#10B981', frame: 5, labelFrame: 6,  y: 0.55 },
  { id: 'delayresp',  fromMaster: true,  label: 'Delay_Resp',  timestamp: 't₄',        color: '#F59E0B', frame: 7, labelFrame: 8,  y: 0.75 },
]

const TS_LABELS: { label: string; side: 'master' | 'slave'; msgId: string; frame: number; yOffset: number }[] = [
  { label: 't₁', side: 'master', msgId: 'sync',      frame: 2,  yOffset: -0.03 },
  { label: 't₂', side: 'slave',  msgId: 'sync',      frame: 2,  yOffset: -0.03 },
  { label: 't₃', side: 'slave',  msgId: 'delayreq',  frame: 6,  yOffset: -0.03 },
  { label: 't₄', side: 'master', msgId: 'delayreq',  frame: 8,  yOffset: -0.03 },
]

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

interface Props {
  twoStep?: boolean
}

export function SequenceDiagram({ twoStep = true }: Props) {
  const anim = useAnimation({ totalFrames: TOTAL_FRAMES, fps: 1.2 })

  useEffect(() => {
    anim.play()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const W = 560
  const H = 340
  const masterX = 100
  const slaveX = 460
  const topY = 20
  const bottomY = H - 20

  const visibleMessages = MESSAGES.filter(m => {
    if (!twoStep && m.id === 'followup') return false
    return m.frame <= anim.frame
  })

  return (
    <div className="space-y-3">
      {/* Controls */}
      <div className="flex gap-2 items-center">
        <button
          onClick={anim.state === 'playing' ? anim.pause : anim.play}
          className="px-3 py-1 bg-ptp-blue/20 text-ptp-blue rounded-lg text-sm hover:bg-ptp-blue/30 transition-colors"
        >
          {anim.state === 'playing' ? '⏸ Pause' : '▶ Play'}
        </button>
        <button
          onClick={anim.reset}
          className="px-3 py-1 bg-gray-800 text-gray-400 rounded-lg text-sm hover:bg-gray-700 transition-colors"
        >
          ↺ Reset
        </button>
        <div className="flex-1 h-1 bg-gray-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-ptp-blue rounded-full transition-all duration-200"
            style={{ width: `${anim.progress * 100}%` }}
          />
        </div>
      </div>

      {/* SVG diagram */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full max-w-xl mx-auto"
        role="img"
        aria-label="PTP message exchange sequence diagram"
      >
        {/* Timeline lines */}
        <line x1={masterX} y1={topY} x2={masterX} y2={bottomY} stroke="#374151" strokeWidth="2" />
        <line x1={slaveX}  y1={topY} x2={slaveX}  y2={bottomY} stroke="#374151" strokeWidth="2" />

        {/* Clock labels */}
        <text x={masterX} y={12} textAnchor="middle" fill="#F59E0B" fontSize="13" fontWeight="600">Master</text>
        <text x={slaveX}  y={12} textAnchor="middle" fill="#10B981" fontSize="13" fontWeight="600">Slave</text>

        {/* Messages */}
        {visibleMessages.map(msg => {
          const y = lerp(topY + 20, bottomY - 10, msg.y)
          const x1 = msg.fromMaster ? masterX : slaveX
          const x2 = msg.fromMaster ? slaveX : masterX
          const arrowDir = msg.fromMaster ? 1 : -1
          const midX = (x1 + x2) / 2

          // Animate arrow drawing based on frame progress within the message
          const progress = Math.min(1, (anim.frame - msg.frame + 1))
          const currentX2 = lerp(x1, x2, progress)

          return (
            <g key={msg.id}>
              {/* Arrow line */}
              <line
                x1={x1} y1={y} x2={currentX2} y2={y}
                stroke={msg.color} strokeWidth="2"
              />
              {/* Arrowhead (only when arrow is complete) */}
              {progress >= 0.99 && (
                <polygon
                  points={`${x2},${y} ${x2 - arrowDir * 10},${y - 5} ${x2 - arrowDir * 10},${y + 5}`}
                  fill={msg.color}
                />
              )}
              {/* Message label */}
              {progress >= 0.5 && (
                <text
                  x={midX} y={y - 7}
                  textAnchor="middle" fill={msg.color}
                  fontSize="12" fontWeight="500"
                >
                  {msg.label}
                </text>
              )}
            </g>
          )
        })}

        {/* Timestamp labels */}
        {TS_LABELS.map(ts => {
          if (ts.frame > anim.frame) return null
          const msg = MESSAGES.find(m => m.id === ts.msgId)
          if (!msg) return null
          if (!twoStep && msg.id === 'followup') return null

          const y = lerp(topY + 20, bottomY - 10, msg.y + ts.yOffset)
          const x = ts.side === 'master' ? masterX - 16 : slaveX + 16
          const anchor = ts.side === 'master' ? 'end' : 'start'

          return (
            <text
              key={ts.label + ts.side}
              x={x} y={y + 4}
              textAnchor={anchor}
              fill="#9CA3AF"
              fontSize="11"
              fontFamily="monospace"
            >
              {ts.label}
            </text>
          )
        })}

        {/* Formula (appears at end) */}
        {anim.frame >= 9 && (
          <g>
            <rect x="120" y={H - 52} width="320" height="40" rx="6" fill="#111827" stroke="#374151" />
            <text x="280" y={H - 36} textAnchor="middle" fill="#9CA3AF" fontSize="11" fontFamily="monospace">
              OFM = ((t₂−t₁) − (t₄−t₃)) / 2
            </text>
            <text x="280" y={H - 20} textAnchor="middle" fill="#6B7280" fontSize="10" fontFamily="monospace">
              MPD = ((t₂−t₁) + (t₄−t₃)) / 2
            </text>
          </g>
        )}
      </svg>

      <p className="text-xs text-gray-500 text-center">
        {twoStep
          ? 'Two-step mode: Sync carries no timestamp; t₁ follows in Follow_Up'
          : 'One-step mode: t₁ is embedded directly in the Sync message'}
      </p>
    </div>
  )
}
