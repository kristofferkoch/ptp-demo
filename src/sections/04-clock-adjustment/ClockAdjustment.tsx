import { useState } from 'react'
import { motion } from 'framer-motion'
import { SectionWrapper } from '../../components/layout/SectionWrapper'
import { SlewVsStepChart } from '../../components/charts/SlewVsStepChart'
import { formatNs } from '../../lib/ptp'
import { symlogToValue, valueToSymlogPos } from '../../lib/units'

const POS = 1000
const fmtPpb = (v: number) => Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(2)} ppm` : `${Math.round(v)} ppb`

function ClockFace({ offsetNs, label, color }: { offsetNs: number; label: string; color: string }) {
  const normalizedAngle = (offsetNs / 1_000_000) * 0.5 // exaggerate for visibility
  return (
    <div className="flex flex-col items-center gap-2">
      <span className="text-xs text-gray-500">{label}</span>
      <div className="relative w-24 h-24">
        <svg viewBox="0 0 100 100" className="w-full h-full">
          <circle cx="50" cy="50" r="46" fill="#111827" stroke="#374151" strokeWidth="2" />
          {/* Hour markers */}
          {Array.from({ length: 12 }).map((_, i) => {
            const a = (i / 12) * 2 * Math.PI - Math.PI / 2
            const r1 = 38, r2 = 44
            return (
              <line
                key={i}
                x1={50 + r1 * Math.cos(a)} y1={50 + r1 * Math.sin(a)}
                x2={50 + r2 * Math.cos(a)} y2={50 + r2 * Math.sin(a)}
                stroke="#374151" strokeWidth="1.5"
              />
            )
          })}
          {/* Minute hand */}
          <motion.line
            x1="50" y1="50" x2="50" y2="18"
            stroke={color} strokeWidth="2.5" strokeLinecap="round"
            style={{ transformOrigin: '50px 50px' }}
            animate={{ rotate: normalizedAngle }}
            transition={{ type: 'spring', damping: 20 }}
          />
          {/* Hour hand */}
          <line x1="50" y1="50" x2="50" y2="28" stroke="#9CA3AF" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="50" cy="50" r="3" fill={color} />
        </svg>
      </div>
      <div className={`font-mono text-xs`} style={{ color }}>
        {formatNs(offsetNs)}
      </div>
    </div>
  )
}

export function ClockAdjustment() {
  const [initialOffset, setInitialOffset] = useState(10_000_000) // 10 ms — large enough to slew visibly
  const [stepThreshold, setStepThreshold] = useState(1_000_000)  // classic 1 ms step threshold
  const [oscPpb, setOscPpb] = useState(0)
  const [oscWander, setOscWander] = useState(0)
  const willStep = Math.abs(initialOffset) > stepThreshold

  return (
    <SectionWrapper id="clock-adjustment">
      <div className="space-y-8">
        <div>
          <h2 className="text-2xl font-bold text-white mb-2">Slew vs Step</h2>
          <p className="text-gray-400">
            When the servo computes an offset correction, it must decide: jump immediately (step) or
            drift gradually (slew)? The choice has significant implications for applications.
          </p>
        </div>

        {/* Side-by-side comparison */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-gray-900 rounded-2xl p-5 border border-gray-800">
            <div className="flex items-center gap-3 mb-3">
              <span className="text-2xl">⚡</span>
              <div>
                <h3 className="font-semibold text-ptp-red">Step (Instantaneous)</h3>
                <p className="text-xs text-gray-500">Also: settimeofday, clock_settime</p>
              </div>
            </div>
            <ul className="space-y-1 text-sm text-gray-400">
              <li>✓ Immediately corrects large offsets</li>
              <li>✓ Fast initial lock</li>
              <li>✗ Time jumps backward — dangerous for timestamps</li>
              <li>✗ Breaks monotonic clocks (CLOCK_MONOTONIC unaffected)</li>
              <li>✗ Can corrupt timeouts, leases, kerberos tickets</li>
              <li>🔊 Audio: drops or repeats samples → audible click/pop</li>
            </ul>
            <div className="mt-3 bg-gray-800 rounded-lg p-3 font-mono text-xs text-gray-300">
              <span className="text-gray-500"># Typical threshold: &gt;1 ms → step</span><br />
              <span className="text-gray-500"># Linux: clock_settime(CLOCK_REALTIME)</span>
            </div>
          </div>

          <div className="bg-gray-900 rounded-2xl p-5 border border-gray-800">
            <div className="flex items-center gap-3 mb-3">
              <span className="text-2xl">🌊</span>
              <div>
                <h3 className="font-semibold text-ptp-green">Slew (Frequency Adjustment)</h3>
                <p className="text-xs text-gray-500">Also: adjtimex, clock_adjtime</p>
              </div>
            </div>
            <ul className="space-y-1 text-sm text-gray-400">
              <li>✓ Time is always monotonically increasing</li>
              <li>✓ Applications see smooth, continuous time</li>
              <li>✓ Safe for logs, databases, certificates</li>
              <li>✗ Slow to converge for large offsets</li>
              <li>✗ Bounded rate: Linux max ±500 ppm (±500 ns/ms)</li>
              <li>🔊 Audio: smooth, but the slew itself is a rate error while converging</li>
            </ul>
            <div className="mt-3 bg-gray-800 rounded-lg p-3 font-mono text-xs text-gray-300">
              <span className="text-gray-500"># Adjust oscillator frequency via adjtimex()</span><br />
              <span className="text-gray-500"># Units: scaled-ppm × 2¹⁶ (see Servo section)</span>
            </div>
          </div>
        </div>

        {/* Chart */}
        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
          <h3 className="text-lg font-semibold text-white mb-4">Convergence Comparison</h3>
          <div className="mb-4 flex items-start gap-6 flex-wrap">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs text-gray-500">
                  Initial offset <span className="text-gray-600">(log, ±)</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="range" min={-POS} max={POS} step={1}
                    value={Math.round(valueToSymlogPos(initialOffset, POS, 200_000_000, 10_000))}
                    onChange={e => setInitialOffset(Math.round(symlogToValue(Number(e.target.value), POS, 200_000_000, 10_000) / 1000) * 1000)}
                    className="w-40 accent-ptp-blue"
                  />
                  <span className="font-mono text-sm text-ptp-blue w-24">{formatNs(initialOffset)}</span>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-gray-500">Step threshold <span className="text-gray-600">(log)</span></label>
                <div className="flex items-center gap-2">
                  <input
                    type="range" min={0} max={POS} step={1}
                    value={Math.round(valueToSymlogPos(stepThreshold, POS, 100_000_000, 10_000))}
                    onChange={e => setStepThreshold(Math.max(10_000, Math.round(symlogToValue(Number(e.target.value), POS, 100_000_000, 10_000) / 1000) * 1000))}
                    className="w-40 accent-ptp-amber"
                  />
                  <span className="font-mono text-sm text-ptp-amber w-24">{formatNs(stepThreshold)}</span>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-gray-500">Oscillator error <span className="text-gray-600">(log, ±)</span></label>
                <div className="flex items-center gap-2">
                  <input
                    type="range" min={-POS} max={POS} step={1}
                    value={Math.round(valueToSymlogPos(oscPpb, POS, 100_000, 100))}
                    onChange={e => setOscPpb(Math.round(symlogToValue(Number(e.target.value), POS, 100_000, 100)))}
                    className="w-40 accent-purple-400"
                  />
                  <span className="font-mono text-sm text-purple-400 w-24">{fmtPpb(oscPpb)}</span>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-gray-500">Oscillator wander</label>
                <div className="flex items-center gap-2">
                  <input
                    type="range" min="0" max="1000" step="10"
                    value={oscWander}
                    onChange={e => setOscWander(Number(e.target.value))}
                    className="w-40 accent-purple-400"
                  />
                  <span className="font-mono text-sm text-purple-400 w-24">{oscWander === 0 ? 'stable' : fmtPpb(oscWander)}</span>
                </div>
              </div>
              <p className="text-xs text-gray-600">Oscillator spans OCXO (ppb) → cheap XO (±100 ppm); the servo uses its ±500 ppm range to discipline it. See Servo &amp; PLL → Crystal Oscillators.</p>
              <div className={`text-sm rounded-lg px-3 py-2 border ${
                willStep
                  ? 'bg-ptp-red/10 border-ptp-red/30 text-ptp-red'
                  : 'bg-ptp-green/10 border-ptp-green/30 text-ptp-green'
              }`}>
                |offset| {willStep ? '>' : '≤'} threshold → servo will{' '}
                <span className="font-semibold">{willStep ? 'STEP' : 'SLEW'}</span>
              </div>
            </div>

            {/* Animated clock faces showing slew vs step */}
            <div className="flex gap-8 ml-auto">
              <ClockFace offsetNs={0} label="Master" color="#F59E0B" />
              <ClockFace offsetNs={initialOffset} label="Slave (initial)" color="#EF4444" />
              <ClockFace offsetNs={0} label="After correction" color="#10B981" />
            </div>
          </div>
          <SlewVsStepChart initialOffsetNs={initialOffset} slewRateNsPerSec={500_000} stepThresholdNs={stepThreshold}
            oscillatorPpb={oscPpb} oscillatorWanderPpb={oscWander} />
          <p className="text-xs text-gray-600 mt-2 text-center">
            Red dashed = step once (open loop). Green = continuous slew. Blue = the closed-loop servo. With a bad
            oscillator the one-shot step drifts away while the servo holds lock. The axis auto-extends to convergence
            (and splits with a “//” break when that is far out).
          </p>
        </div>

        {/* How long to slew? */}
        <div className="bg-gray-900 rounded-xl p-5 border border-gray-800">
          <h3 className="font-semibold text-white mb-2">How long does slewing take?</h3>
          <p className="text-sm text-gray-400 mb-3">
            At the Linux max slew rate of ±500 ppm (0.5 ms per second):
          </p>
          <div className="font-mono text-sm space-y-1 text-gray-300">
            <div>1 µs offset → <span className="text-ptp-green">2 ms</span> to converge</div>
            <div>1 ms offset → <span className="text-ptp-green">2 s</span> to converge</div>
            <div>1 s&nbsp; offset → <span className="text-ptp-amber">33 minutes</span> to converge</div>
            <div>1 min offset → <span className="text-ptp-red">~1.4 years</span> to converge</div>
          </div>
          <p className="text-xs text-gray-500 mt-3">
            Sub-millisecond offsets slew away in seconds, but a one-second offset would take half an hour —
            which is why PTP daemons (ptp4l, phc2sys) step the clock when the offset is large, then slew once
            within range.
          </p>
          <p className="text-xs text-gray-500 mt-2">
            <span className="text-gray-300">For 48 kHz audio:</span> a step drops/duplicates samples (a click).
            Slewing at the full 500 ppm is a 24 samples/s rate error — large, so you only do it briefly to catch
            up; once locked, the small residual rate error is what determines how long the buffer survives.
          </p>
        </div>
      </div>
    </SectionWrapper>
  )
}
