import { useState } from 'react'
import { SectionWrapper } from '../../components/layout/SectionWrapper'
import { PIBlockDiagram } from '../../components/diagrams/PIBlockDiagram'
import { BodePlot } from '../../components/charts/BodePlot'
import { phaseMarginDeg, loopBandwidthHz, isStable } from '../../lib/pll'
import type { PLLParams } from '../../types/ptp'

function Code({ children }: { children: string }) {
  return (
    <pre className="bg-gray-800 rounded-lg p-3 font-mono text-xs text-gray-300 overflow-x-auto whitespace-pre">
      {children}
    </pre>
  )
}

export function ServoLoop() {
  const [params, setParams] = useState<PLLParams>({ kp: 0.7, ki: 0.3, syncIntervalSec: 1 })

  const pm = phaseMarginDeg(params)
  const bw = loopBandwidthHz(params)
  const stable = isStable(params)

  return (
    <SectionWrapper id="servo-loop">
      <div className="space-y-8">
        <div>
          <h2 className="text-2xl font-bold text-white mb-2">Servo Control Loop & PLL</h2>
          <p className="text-gray-400">
            The PTP slave runs a closed-loop control system to steer its local oscillator.
            This is mathematically equivalent to a Phase-Locked Loop.
          </p>
        </div>

        {/* Block diagram */}
        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
          <h3 className="text-lg font-semibold text-white mb-4">Control Loop Block Diagram</h3>
          <PIBlockDiagram animate={true} />
          <p className="text-xs text-gray-600 mt-3 text-center">
            Blue dot = signal flowing through the loop. Dashed = feedback path.
          </p>
        </div>

        {/* PLL analogy */}
        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
          <h3 className="text-lg font-semibold text-white mb-4">The PLL Analogy</h3>
          <p className="text-sm text-gray-400 mb-4">
            A classical Phase-Locked Loop and a PTP servo implement the same feedback structure:
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-gray-500 border-b border-gray-800">
                  <th className="text-left py-2 pr-4">PLL Component</th>
                  <th className="text-left py-2 pr-4 text-ptp-blue">PTP Equivalent</th>
                  <th className="text-left py-2 text-gray-400">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800 text-gray-300">
                <tr><td className="py-2 pr-4 text-gray-400">Phase Detector</td>     <td className="pr-4 text-ptp-blue font-mono">computeOffsetFromMaster()</td> <td>Measure phase error (time difference)</td></tr>
                <tr><td className="py-2 pr-4 text-gray-400">Loop Filter</td>         <td className="pr-4 text-ptp-blue font-mono">PI controller</td>             <td>Smooth noise, set bandwidth</td></tr>
                <tr><td className="py-2 pr-4 text-gray-400">VCO (voltage-ctrl osc)</td><td className="pr-4 text-ptp-blue font-mono">TCXO/OCXO + adjtimex</td>  <td>Adjustable oscillator</td></tr>
                <tr><td className="py-2 pr-4 text-gray-400">Reference signal</td>    <td className="pr-4 text-ptp-blue font-mono">Sync messages from master</td>  <td>Target to lock onto</td></tr>
                <tr><td className="py-2 pr-4 text-gray-400">Feedback divider</td>    <td className="pr-4 text-ptp-blue font-mono">Local clock timestamps</td>    <td>Compare current phase to reference</td></tr>
              </tbody>
            </table>
          </div>
          <p className="text-sm text-gray-400 mt-4">
            The key difference: a classical PLL operates on a continuous RF signal at megahertz rates.
            The PTP servo operates on discrete timestamp samples at 1 Hz — making it a
            <em className="text-gray-300"> discrete-time, sampled-data PLL</em>. The same stability and bandwidth theory
            applies via the Z-transform instead of the Laplace transform.
          </p>
        </div>

        {/* PI controller detail */}
        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
          <h3 className="text-lg font-semibold text-white mb-3">PI Controller</h3>
          <p className="text-sm text-gray-400 mb-3">
            The PI (Proportional-Integral) controller converts an OFM measurement into a frequency correction:
          </p>
          <Code>{`correction(t) = Kp × offset(t) + Ki × ∫offset(t) dt

Discretized (Euler):
  integral[n] = integral[n-1] + offset[n] × Δt
  correction[n] = Kp × offset[n] + Ki × integral[n]

Output → adjtimex(freq) → oscillator speed adjustment (ppb)`}</Code>
          <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
            <div className="bg-gray-800 rounded-lg p-3">
              <div className="font-semibold text-ptp-blue mb-1">Kp (Proportional)</div>
              <div className="text-gray-400">React to current offset. Higher Kp → faster response, but more noise sensitivity and risk of oscillation.</div>
            </div>
            <div className="bg-gray-800 rounded-lg p-3">
              <div className="font-semibold text-ptp-green mb-1">Ki (Integral)</div>
              <div className="text-gray-400">Accumulate error to eliminate steady-state offset. Too high → instability. Too low → slow convergence.</div>
            </div>
          </div>
        </div>

        {/* Bode plot interactive */}
        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
          <h3 className="text-lg font-semibold text-white mb-4">Bode Plot — Interactive</h3>
          <div className="flex flex-wrap gap-6 mb-4">
            {(['kp', 'ki'] as const).map(key => (
              <div key={key} className="flex flex-col gap-1">
                <label className="text-xs text-gray-500 font-mono">{key === 'kp' ? 'Kp (proportional)' : 'Ki (integral)'}</label>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="0.01"
                    max={key === 'kp' ? '5' : '3'}
                    step="0.01"
                    value={params[key]}
                    onChange={e => setParams(p => ({ ...p, [key]: parseFloat(e.target.value) }))}
                    className="w-28 accent-ptp-blue"
                  />
                  <span className="font-mono text-sm text-ptp-blue w-12">{params[key].toFixed(2)}</span>
                </div>
              </div>
            ))}
            <div className="flex items-end gap-4 ml-auto">
              <div className="text-center">
                <div className="text-xs text-gray-500">Phase Margin</div>
                <div className={`text-lg font-mono font-bold ${pm > 45 ? 'text-ptp-green' : pm > 20 ? 'text-ptp-amber' : 'text-ptp-red'}`}>
                  {pm.toFixed(1)}°
                </div>
              </div>
              <div className="text-center">
                <div className="text-xs text-gray-500">Loop BW</div>
                <div className="text-lg font-mono font-bold text-ptp-blue">
                  {bw > 0 ? `${(bw * 1000).toFixed(2)} mHz` : '—'}
                </div>
              </div>
              <div className={`px-3 py-1 rounded-full text-xs font-medium ${stable ? 'bg-ptp-green/20 text-ptp-green' : 'bg-ptp-red/20 text-ptp-red'}`}>
                {stable ? '✓ Stable' : '✗ Unstable'}
              </div>
            </div>
          </div>
          <BodePlot params={params} />
        </div>

        {/* Hardware oscillator */}
        <div className="bg-gray-900 rounded-xl p-5 border border-gray-800">
          <h3 className="font-semibold text-white mb-2">Hardware Oscillators</h3>
          <p className="text-sm text-gray-400 mb-3">
            The VCO in the PLL is the system's physical clock source. The better the oscillator, the less work the servo has to do:
          </p>
          <div className="grid grid-cols-3 gap-3 text-sm">
            {[
              { type: 'XTAL',  accuracy: '±100 ppm', holdover: 'seconds',  use: 'Budget NICs' },
              { type: 'TCXO',  accuracy: '±2 ppm',   holdover: 'minutes',  use: 'Server NICs, switches' },
              { type: 'OCXO',  accuracy: '±10 ppb',  holdover: 'hours',    use: 'Telecom, Grandmaster' },
            ].map(osc => (
              <div key={osc.type} className="bg-gray-800 rounded-lg p-3">
                <div className="font-mono font-semibold text-ptp-purple">{osc.type}</div>
                <div className="text-xs text-gray-500 mt-1">Accuracy: {osc.accuracy}</div>
                <div className="text-xs text-gray-500">Holdover: {osc.holdover}</div>
                <div className="text-xs text-gray-600 mt-1">{osc.use}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </SectionWrapper>
  )
}
