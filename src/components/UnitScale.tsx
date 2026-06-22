import { driftSecondsPerDay, driftSecondsPerYear, formatDuration } from '../lib/units'
import { sampleSlipPerSec } from '../lib/audio'

const ROWS = [
  { label: '1%', ppb: 1e7, meaning: '1 part in 100' },
  { label: '100 ppm', ppb: 1e5, meaning: 'cheap quartz crystal' },
  { label: '1 ppm', ppb: 1e3, meaning: 'good TCXO' },
  { label: '1 ppb', ppb: 1, meaning: 'PTP-disciplined' },
]

function fmtSlip(v: number): string {
  if (v >= 1) return `${v.toFixed(1)}/s`
  if (v >= 1 / 60) return `${(v * 60).toFixed(1)}/min`
  if (v >= 1 / 3600) return `${(v * 3600).toFixed(1)}/h`
  return `${(v * 86_400).toFixed(1)}/day`
}

/** Explains the %, ppm, ppb ladder by relating a frequency error to real drift. */
export function UnitScale() {
  return (
    <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
      <h2 className="text-lg font-semibold text-white mb-1">Reading the units: %, ppm, ppb</h2>
      <p className="text-sm text-gray-400 mb-4 max-w-3xl">
        A clock&apos;s frequency error is a tiny fraction, quoted in parts-per-million (ppm) or
        parts-per-billion (ppb). The ladder is <span className="font-mono text-gray-300">1% = 10,000 ppm
        = 10,000,000 ppb</span> — each step is ×1000. The intuitive way to feel it: how far does a clock
        drift if left uncorrected?
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-gray-500 border-b border-gray-800">
              <th className="text-left py-2 pr-4">Error</th>
              <th className="text-left py-2 pr-4">Meaning</th>
              <th className="text-left py-2 pr-4">Drift / day</th>
              <th className="text-left py-2 pr-4">Drift / year</th>
              <th className="text-left py-2">Audio slip @ 48 kHz</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800 text-gray-300">
            {ROWS.map(r => (
              <tr key={r.label}>
                <td className="py-2 pr-4 font-mono text-ptp-blue">{r.label}</td>
                <td className="py-2 pr-4 text-gray-500">{r.meaning}</td>
                <td className="py-2 pr-4 font-mono">{formatDuration(driftSecondsPerDay(r.ppb))}</td>
                <td className="py-2 pr-4 font-mono">{formatDuration(driftSecondsPerYear(r.ppb))}</td>
                <td className="py-2 font-mono text-gray-400">{fmtSlip(sampleSlipPerSec(r.ppb))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500 mt-3">
        So a free-running cheap crystal (100 ppm) is already ~50 min/year off, while a PTP slave
        disciplined to ~1 ppb drifts only ~30 ms/year — and loses just a few audio samples per day.
      </p>
    </div>
  )
}
