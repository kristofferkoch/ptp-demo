import { useState, useMemo } from 'react'
import { SectionWrapper } from '../../components/layout/SectionWrapper'
import { OffsetChart } from '../../components/charts/OffsetChart'
import { FrequencyChart } from '../../components/charts/FrequencyChart'
import { runSimulation } from '../../lib/simulation'
import { DEFAULT_SERVO_CONFIG, DEFAULT_SIM_CONFIG } from '../../types/ptp'
import { formatNs } from '../../lib/ptp'
import type { SimConfig } from '../../types/ptp'

function Slider({ label, min, max, step, value, onChange, format }: {
  label: string; min: number; max: number; step: number
  value: number; onChange: (v: number) => void; format: (v: number) => string
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between">
        <span className="text-xs text-gray-500">{label}</span>
        <span className="text-xs font-mono text-ptp-blue">{format(value)}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(Number(e.target.value))}
        className="w-full accent-ptp-blue"
      />
    </div>
  )
}

export function Playground() {
  const [config, setConfig] = useState<SimConfig>(DEFAULT_SIM_CONFIG)

  const snapshots = useMemo(() => runSimulation(config), [config])

  const set = <K extends keyof SimConfig>(key: K, value: SimConfig[K]) =>
    setConfig(c => ({ ...c, [key]: value }))

  const setServo = <K extends keyof typeof DEFAULT_SERVO_CONFIG>(key: K, value: number) =>
    setConfig(c => ({ ...c, servoConfig: { ...c.servoConfig, [key]: value } }))

  const lastSnap = snapshots[snapshots.length - 1]
  const stepCount = snapshots.filter(s => s.adjustmentType === 'step').length
  const maxOffset = Math.max(...snapshots.map(s => Math.abs(s.trueOffsetNs)))
  const finalOffset = lastSnap?.trueOffsetNs ?? 0

  return (
    <SectionWrapper id="playground">
      <div className="space-y-8">
        <div>
          <h2 className="text-2xl font-bold text-white mb-2">Interactive Playground</h2>
          <p className="text-gray-400">
            Tune the servo parameters and network conditions to see how they affect convergence.
            The simulation runs a full PTP session with measurement noise.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Controls */}
          <div className="lg:col-span-1 space-y-5">
            <div className="bg-gray-900 rounded-2xl p-5 border border-gray-800">
              <h3 className="text-sm font-semibold text-white mb-4 uppercase tracking-wide">Clock Conditions</h3>
              <div className="space-y-4">
                <Slider label="Initial offset" min={1000} max={5_000_000} step={1000}
                  value={config.initialOffsetNs} onChange={v => set('initialOffsetNs', v)}
                  format={formatNs} />
                <Slider label="Network delay" min={10_000} max={10_000_000} step={10_000}
                  value={config.networkDelayNs} onChange={v => set('networkDelayNs', v)}
                  format={formatNs} />
                <Slider label="Jitter (noise)" min={0} max={50_000} step={100}
                  value={config.jitterNs} onChange={v => set('jitterNs', v)}
                  format={formatNs} />
                <Slider label="Path asymmetry" min={-50_000} max={50_000} step={100}
                  value={config.asymmetryNs} onChange={v => set('asymmetryNs', v)}
                  format={v => v === 0 ? '0 ns (symmetric)' : formatNs(v)} />
              </div>
            </div>

            <div className="bg-gray-900 rounded-2xl p-5 border border-gray-800">
              <h3 className="text-sm font-semibold text-white mb-4 uppercase tracking-wide">Servo Gains</h3>
              <div className="space-y-4">
                <Slider label="Kp (proportional)" min={0.01} max={3} step={0.01}
                  value={config.servoConfig.kp} onChange={v => setServo('kp', v)}
                  format={v => v.toFixed(2)} />
                <Slider label="Ki (integral)" min={0.01} max={2} step={0.01}
                  value={config.servoConfig.ki} onChange={v => setServo('ki', v)}
                  format={v => v.toFixed(2)} />
                <Slider label="Step threshold" min={10_000} max={5_000_000} step={10_000}
                  value={config.servoConfig.stepThresholdNs} onChange={v => setServo('stepThresholdNs', v)}
                  format={formatNs} />
              </div>
            </div>

            <button
              onClick={() => setConfig(DEFAULT_SIM_CONFIG)}
              className="w-full py-2 rounded-lg bg-gray-800 text-gray-400 text-sm hover:bg-gray-700 transition-colors"
            >
              Reset to defaults
            </button>
          </div>

          {/* Charts + stats */}
          <div className="lg:col-span-2 space-y-4">
            {/* Summary stats */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'Final offset', value: formatNs(Math.abs(finalOffset)), color: Math.abs(finalOffset) < 1000 ? 'text-ptp-green' : 'text-ptp-amber' },
                { label: 'Steps taken', value: String(stepCount), color: stepCount > 0 ? 'text-ptp-red' : 'text-ptp-green' },
                { label: 'Peak offset', value: formatNs(maxOffset), color: 'text-gray-300' },
              ].map(s => (
                <div key={s.label} className="bg-gray-900 rounded-xl p-3 border border-gray-800">
                  <div className="text-xs text-gray-500">{s.label}</div>
                  <div className={`text-lg font-mono font-bold ${s.color}`}>{s.value}</div>
                </div>
              ))}
            </div>

            {/* Offset chart */}
            <div className="bg-gray-900 rounded-2xl p-4 border border-gray-800">
              <div className="text-sm font-semibold text-gray-400 mb-2">Clock Offset Over Time</div>
              <OffsetChart snapshots={snapshots} showMeasured={true} />
              <p className="text-xs text-gray-600 mt-1 text-center">
                Blue = true offset. Gray = measured (noisy). Red dashed verticals = step corrections.
              </p>
            </div>

            {/* Frequency chart */}
            <div className="bg-gray-900 rounded-2xl p-4 border border-gray-800">
              <div className="text-sm font-semibold text-gray-400 mb-2">Frequency Correction Over Time</div>
              <FrequencyChart snapshots={snapshots} syncIntervalSec={config.syncIntervalSec} />
              <p className="text-xs text-gray-600 mt-1 text-center">
                Purple = frequency offset (ppb) the servo applies via slew. Converges to ~0 as the clock locks.
              </p>
            </div>

            {/* Adjustment type timeline */}
            <div className="bg-gray-900 rounded-2xl p-4 border border-gray-800">
              <div className="text-sm font-semibold text-gray-400 mb-2">Adjustment Type per Tick</div>
              <div className="flex gap-0.5 flex-wrap">
                {snapshots.map(s => (
                  <div
                    key={s.tickIndex}
                    title={`t=${s.elapsedSec}s: ${s.adjustmentType} (${formatNs(s.correctionNs)})`}
                    className={`w-2 h-6 rounded-sm cursor-help ${
                      s.adjustmentType === 'step' ? 'bg-ptp-red' :
                      s.adjustmentType === 'slew' ? 'bg-ptp-green' : 'bg-gray-800'
                    }`}
                  />
                ))}
              </div>
              <div className="flex gap-4 mt-2 text-xs text-gray-600">
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-ptp-red inline-block" /> Step</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-ptp-green inline-block" /> Slew</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-gray-800 inline-block border border-gray-700" /> None</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </SectionWrapper>
  )
}
