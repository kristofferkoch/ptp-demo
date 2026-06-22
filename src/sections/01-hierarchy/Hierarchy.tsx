import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { SectionWrapper } from '../../components/layout/SectionWrapper'

interface ClockNode {
  id: string
  label: string
  role: string
  color: string
  detail: string
  clockClass: number
}

const NODES: ClockNode[] = [
  {
    id: 'gm',
    label: 'Grandmaster Clock',
    role: 'GM',
    color: 'border-ptp-amber text-ptp-amber bg-ptp-amber/10',
    detail:
      'The root of the PTP hierarchy. Typically locked to a GPS/GNSS receiver, giving traceability to UTC. Has clockClass 6 (locked) or 7 (holdover). Broadcasts Announce messages; all other clocks choose the best GM via BMCA.',
    clockClass: 6,
  },
  {
    id: 'bc',
    label: 'Boundary Clock',
    role: 'BC',
    color: 'border-ptp-blue text-ptp-blue bg-ptp-blue/10',
    detail:
      'Has one slave port (synchronizes to upstream) and one or more master ports (serves downstream). Terminates and re-originates PTP messages, preventing delay accumulation across switch hops. Common in enterprise/telecom switches.',
    clockClass: 135,
  },
  {
    id: 'oc',
    label: 'Ordinary Clock',
    role: 'OC',
    color: 'border-ptp-green text-ptp-green bg-ptp-green/10',
    detail:
      'A single-port end device that acts only as slave. Examples: servers, NICs, instruments. Runs the PI servo to discipline its local oscillator to the master.',
    clockClass: 135,
  },
]

const BMCA_STEPS = [
  { label: 'priority1', desc: 'Lower wins. Manually configured. Use to force a specific GM.' },
  { label: 'clockClass', desc: 'Lower = better quality. Class 6 = GPS-locked, 135 = free-running.' },
  { label: 'clockAccuracy', desc: 'Enumerated accuracy class (0x20 = 25 ns, 0x21 = 100 ns…).' },
  { label: 'offsetScaledLogVariance', desc: 'Stability metric from Announce message.' },
  { label: 'priority2', desc: 'Secondary tie-breaker, also manually configured.' },
  { label: 'clockIdentity', desc: '8-byte EUI-64. Final tie-breaker — always unique.' },
]

export function Hierarchy() {
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [showBmca, setShowBmca] = useState(false)

  return (
    <SectionWrapper id="hierarchy">
      <div className="space-y-8">
        <div>
          <h2 className="text-2xl font-bold text-white mb-2">Network Hierarchy</h2>
          <p className="text-gray-400">
            PTP organizes clocks in a tree rooted at the Grandmaster. The hierarchy is automatically
            determined by the Best Master Clock Algorithm (BMCA).
          </p>
        </div>

        {/* Topology diagram */}
        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
          <div className="flex flex-col items-center gap-0">
            {NODES.map((node, i) => (
              <div key={node.id} className="flex flex-col items-center w-full max-w-lg">
                {i > 0 && (
                  <div className="flex flex-col items-center">
                    <div className="w-px h-6 bg-gray-600" />
                    <div className="text-xs text-gray-500 font-mono mb-1">PTP messages</div>
                    <div className="w-px h-4 bg-gray-600" />
                  </div>
                )}
                <button
                  onClick={() => setExpandedId(expandedId === node.id ? null : node.id)}
                  className={`w-full rounded-xl border-2 p-4 text-left transition-all ${node.color}
                    hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white`}
                  aria-expanded={expandedId === node.id}
                >
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="font-mono text-xs opacity-60 mr-2">[{node.role}]</span>
                      <span className="font-semibold">{node.label}</span>
                    </div>
                    <span className="text-xs opacity-60">clockClass {node.clockClass} {expandedId === node.id ? '▲' : '▼'}</span>
                  </div>
                </button>
                <AnimatePresence>
                  {expandedId === node.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden w-full"
                    >
                      <div className="bg-gray-800 rounded-b-xl px-4 py-3 text-sm text-gray-300">
                        {node.detail}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
          <p className="text-center text-xs text-gray-600 mt-4">Click a node to learn more</p>
        </div>

        {/* Transparent Clock callout */}
        <div className="bg-gray-900 rounded-xl p-4 border border-gray-800 flex gap-3">
          <span className="text-2xl">🔍</span>
          <div>
            <div className="font-semibold text-white">Transparent Clock</div>
            <div className="text-sm text-gray-400">
              A TC does not terminate PTP — it forwards messages while adding a <em className="text-gray-300">residence time correction</em> to
              the Correction Field. This accounts for time spent inside the switch, eliminating hop-by-hop delay accumulation
              without needing full BC overhead.
            </div>
          </div>
        </div>

        {/* BMCA */}
        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
          <button
            className="flex justify-between w-full text-left"
            onClick={() => setShowBmca(!showBmca)}
          >
            <h3 className="text-lg font-semibold text-white">Best Master Clock Algorithm (BMCA)</h3>
            <span className="text-gray-500">{showBmca ? '▲ collapse' : '▼ expand'}</span>
          </button>
          <p className="text-sm text-gray-400 mt-2">
            Every PTP port independently runs BMCA on received Announce messages to decide: am I master or slave?
          </p>
          <AnimatePresence>
            {showBmca && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="overflow-hidden"
              >
                <div className="mt-4 space-y-2">
                  <p className="text-sm text-gray-400 mb-3">
                    BMCA compares two Dataset records lexicographically, stopping at the first difference:
                  </p>
                  {BMCA_STEPS.map((step, i) => (
                    <div key={step.label} className="flex gap-3 items-start">
                      <span className="text-xs font-mono w-4 text-gray-600 mt-0.5">{i + 1}.</span>
                      <div>
                        <span className="font-mono text-sm text-ptp-blue">{step.label}</span>
                        <span className="text-sm text-gray-400"> — {step.desc}</span>
                      </div>
                    </div>
                  ))}
                  <div className="mt-3 bg-gray-800 rounded-lg p-3 font-mono text-xs text-gray-300">
                    <span className="text-gray-500"># Announce interval default: 1 message/2s</span><br />
                    <span className="text-gray-500"># announceReceiptTimeout: 3 intervals → 6s to detect GM loss</span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </SectionWrapper>
  )
}
