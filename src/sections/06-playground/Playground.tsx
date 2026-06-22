import { useState, useMemo } from 'react'
import { SectionWrapper } from '../../components/layout/SectionWrapper'
import { OffsetChart } from '../../components/charts/OffsetChart'
import { FrequencyChart } from '../../components/charts/FrequencyChart'
import { runSimulation } from '../../lib/simulation'
import { DEFAULT_SERVO_CONFIG, DEFAULT_SIM_CONFIG } from '../../types/ptp'
import { formatNs } from '../../lib/ptp'
import { sampleSlipPerSec, bufferSamplesForMs, secondsToBufferUnderrun } from '../../lib/audio'
import { settleIndex, chooseSegments } from '../../lib/timeaxis'
import { symlogToValue, valueToSymlogPos } from '../../lib/units'
import type { SimConfig } from '../../types/ptp'

function fmtPpb(v: number): string {
  return Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(2)} ppm` : `${Math.round(v)} ppb`
}

const BUFFER_MS = 10 // assumed audio ring-buffer depth
const RUN_TICKS = 600 // run long enough to capture slow convergence
const MAX_SINGLE_SEC = 200 // beyond this, split the time axis
const HEAD_SEC = 40 // transient window when split
const TAIL_SEC = 60 // convergence window when split

function fmtRate(ppb: number): string {
  const a = Math.abs(ppb)
  if (a < 1000) return `${ppb.toFixed(0)} ppb`
  return `${(ppb / 1000).toFixed(2)} ppm`
}

function fmtSlip(samplesPerSec: number): string {
  const a = Math.abs(samplesPerSec)
  if (a < 1) return `${(samplesPerSec * 60).toFixed(2)} smp/min`
  return `${samplesPerSec.toFixed(2)} smp/s`
}

function fmtDuration(sec: number): string {
  if (!isFinite(sec)) return 'never'
  if (sec < 1) return `${(sec * 1000).toFixed(0)} ms`
  if (sec < 60) return `${sec.toFixed(1)} s`
  if (sec < 3600) return `${(sec / 60).toFixed(1)} min`
  if (sec < 86_400) return `${(sec / 3600).toFixed(1)} h`
  return `${(sec / 86_400).toFixed(1)} days`
}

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

/** Symmetric-log slider — fine resolution near zero, used for the wide ± oscillator range. */
function LogSlider({ label, maxAbs, constant, value, onChange, format }: {
  label: string; maxAbs: number; constant: number
  value: number; onChange: (v: number) => void; format: (v: number) => string
}) {
  const POS = 1000
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between">
        <span className="text-xs text-gray-500">{label}</span>
        <span className="text-xs font-mono text-purple-400">{format(value)}</span>
      </div>
      <input
        type="range" min={-POS} max={POS} step={1}
        value={Math.round(valueToSymlogPos(value, POS, maxAbs, constant))}
        onChange={e => onChange(Math.round(symlogToValue(Number(e.target.value), POS, maxAbs, constant)))}
        className="w-full accent-purple-400"
      />
    </div>
  )
}

export function Playground() {
  const [config, setConfig] = useState<SimConfig>(DEFAULT_SIM_CONFIG)

  // Run long enough to reach convergence, then trim the view to it.
  const full = useMemo(() => runSimulation({ ...config, ticks: RUN_TICKS }), [config])
  const { displayed, segments } = useMemo(() => {
    const band = Math.max(2000, config.jitterNs * 3)
    const settle = settleIndex(full.map(s => s.trueOffsetNs), band)
    const margin = Math.ceil(full.length * 0.04) + 5
    const endIdx = Math.min(settle + margin, full.length - 1)
    const view = full.slice(0, endIdx + 1)
    const endSec = view[view.length - 1].elapsedSec
    return { displayed: view, segments: chooseSegments(endSec, MAX_SINGLE_SEC, HEAD_SEC, TAIL_SEC) }
  }, [full, config.jitterNs])

  // Adjustment timeline gets crowded over a long run — downsample to ~160 cells.
  const timelineCells = displayed.length > 160
    ? displayed.filter((_, i) => i % Math.ceil(displayed.length / 160) === 0)
    : displayed

  const set = <K extends keyof SimConfig>(key: K, value: SimConfig[K]) =>
    setConfig(c => ({ ...c, [key]: value }))

  const setServo = <K extends keyof typeof DEFAULT_SERVO_CONFIG>(key: K, value: number) =>
    setConfig(c => ({ ...c, servoConfig: { ...c.servoConfig, [key]: value } }))

  const lastSnap = displayed[displayed.length - 1]
  const stepCount = displayed.filter(s => s.adjustmentType === 'step').length
  const finalOffset = lastSnap?.trueOffsetNs ?? 0

  // Rate-error metrics — what actually matters for 48 kHz audio.
  // Net rate error per tick = how fast the true offset is still drifting (ppb).
  const netRatePpb = displayed.map((s, i) =>
    i === 0 || s.adjustmentType === 'step'
      ? 0
      : (s.trueOffsetNs - displayed[i - 1].trueOffsetNs) / config.syncIntervalSec)
  const peakRatePpb = Math.max(...netRatePpb.map(Math.abs), 0)
  // Residual rate error = net drift of the true offset over the final window.
  // (Per-tick corrections jitter and cancel; the buffer integrates the net drift.)
  const tailN = Math.min(20, displayed.length - 1)
  const tailStart = displayed[displayed.length - 1 - tailN] ?? displayed[0]
  const tailElapsed = (lastSnap?.elapsedSec ?? 0) - tailStart.elapsedSec || config.syncIntervalSec
  const residualRatePpb = Math.abs(((lastSnap?.trueOffsetNs ?? 0) - tailStart.trueOffsetNs) / tailElapsed)
  const bufSamples = bufferSamplesForMs(BUFFER_MS)
  const residualSlip = sampleSlipPerSec(residualRatePpb)
  const underrunSec = secondsToBufferUnderrun(residualRatePpb, bufSamples)
  const rateOk = underrunSec > 3600 // buffer survives at least an hour

  return (
    <SectionWrapper id="playground">
      <div className="space-y-8">
        <div>
          <h2 className="text-2xl font-bold text-white mb-2">Interactive Playground</h2>
          <p className="text-gray-400">
            Tune the servo parameters and network conditions to see how they affect convergence.
            The simulation runs a full PTP session with measurement noise. For audio sync the metric
            that matters is the slave&apos;s <span className="text-ptp-blue">rate error</span> — a clock running
            even slightly fast or slow drifts samples until the soundcard buffer over- or under-runs.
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
              <h3 className="text-sm font-semibold text-white mb-1 uppercase tracking-wide">Slave Oscillator</h3>
              <p className="text-xs text-gray-600 mb-4">
                How bad is the slave&apos;s local crystal? Spans OCXO (ppb) → cheap XO (±100 ppm). Log scale near zero.
                See the crystal primer in Servo &amp; PLL.
              </p>
              <div className="space-y-4">
                <LogSlider label="Frequency error" maxAbs={100_000} constant={100}
                  value={config.oscillatorPpb} onChange={v => set('oscillatorPpb', v)}
                  format={fmtPpb} />
                <Slider label="Instability (wander)" min={0} max={1000} step={10}
                  value={config.oscillatorWanderPpb} onChange={v => set('oscillatorWanderPpb', v)}
                  format={v => v === 0 ? 'stable' : `${fmtPpb(v)}/tick`} />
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
            {/* Summary stats — rate error leads, since that is what audio cares about */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Residual rate error', value: fmtRate(residualRatePpb), color: rateOk ? 'text-ptp-green' : 'text-ptp-red' },
                { label: 'Sample slip', value: fmtSlip(residualSlip), color: rateOk ? 'text-ptp-green' : 'text-ptp-amber' },
                { label: 'Final offset', value: formatNs(Math.abs(finalOffset)), color: 'text-gray-300' },
                { label: 'Steps taken', value: String(stepCount), color: stepCount > 0 ? 'text-ptp-red' : 'text-gray-300' },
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
              <OffsetChart snapshots={displayed} showMeasured={true} segments={segments} />
              <p className="text-xs text-gray-600 mt-1 text-center">
                Blue = true offset. Gray = measured (noisy). Red dashed verticals = step corrections.
              </p>
            </div>

            {/* Rate-error chart — the audio-critical view */}
            <div className="bg-gray-900 rounded-2xl p-4 border border-gray-800">
              <div className="text-sm font-semibold text-gray-400 mb-2">Slave Rate Error Over Time</div>
              <FrequencyChart snapshots={displayed} syncIntervalSec={config.syncIntervalSec} segments={segments} />
              <p className="text-xs text-gray-600 mt-1 text-center">
                Faint = per-tick correction; bold = effective (averaged) rate error in ppb. The bold line settling
                to ~0 means the soundcard is running at the right rate — that&apos;s what keeps the buffer stable.
              </p>
            </div>

            {/* Audio impact panel */}
            <div className="bg-gray-900 rounded-2xl p-4 border border-gray-800">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-lg">🔊</span>
                <div className="text-sm font-semibold text-white">Audio impact — 48 kHz, {BUFFER_MS} ms ring buffer</div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <div className="bg-gray-800 rounded-lg p-3">
                  <div className="text-xs text-gray-500">Steady-state rate error</div>
                  <div className={`text-base font-mono font-bold ${rateOk ? 'text-ptp-green' : 'text-ptp-red'}`}>{fmtRate(residualRatePpb)}</div>
                </div>
                <div className="bg-gray-800 rounded-lg p-3">
                  <div className="text-xs text-gray-500">Buffer ({bufSamples} smp) drifts out in</div>
                  <div className={`text-base font-mono font-bold ${rateOk ? 'text-ptp-green' : 'text-ptp-red'}`}>{fmtDuration(underrunSec)}</div>
                </div>
                <div className="bg-gray-800 rounded-lg p-3">
                  <div className="text-xs text-gray-500">Peak rate error (converging)</div>
                  <div className="text-base font-mono font-bold text-ptp-amber">{fmtRate(peakRatePpb)}</div>
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-3">
                The absolute offset can be large and the audio still plays fine — what causes dropouts is a
                <span className="text-gray-300"> sustained rate error</span> slowly emptying or overflowing the buffer.
                Raise <span className="font-mono">Jitter</span> or detune the gains and watch the buffer drift-out
                time collapse even while the offset looks small.
              </p>
            </div>

            {/* Adjustment type timeline */}
            <div className="bg-gray-900 rounded-2xl p-4 border border-gray-800">
              <div className="text-sm font-semibold text-gray-400 mb-2">Adjustment Type per Tick</div>
              <div className="flex gap-0.5 flex-wrap">
                {timelineCells.map(s => (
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
