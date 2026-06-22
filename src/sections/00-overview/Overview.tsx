import { SectionWrapper } from '../../components/layout/SectionWrapper'
import { UnitScale } from '../../components/UnitScale'

const USE_CASES = [
  { icon: '📡', title: '5G Networks', desc: 'Phase synchronization to ±1.5 µs across base stations' },
  { icon: '💹', title: 'High-Frequency Trading', desc: 'Audit trails and order sequencing need <100 ns accuracy' },
  { icon: '⚡', title: 'Power Grids', desc: 'Synchrophasors for grid stability monitoring (IEEE C37.118)' },
  { icon: '🏭', title: 'Industrial Automation', desc: 'Deterministic motion control over Ethernet (IEC 61588)' },
]

export function Overview() {
  return (
    <SectionWrapper id="overview">
      <div className="space-y-8">
        <div>
          <div className="flex items-center gap-3 mb-4">
            <span className="text-4xl">🕰</span>
            <div>
              <h1 className="text-3xl font-bold text-white">Precision Time Protocol</h1>
              <p className="text-gray-400 text-sm font-mono">IEEE 1588-2019</p>
            </div>
          </div>
          <p className="text-lg text-gray-300 leading-relaxed max-w-3xl">
            PTP synchronizes clocks across an Ethernet network to sub-microsecond accuracy —
            orders of magnitude better than NTP. It achieves this by measuring and compensating
            for network path delay, then running a closed-loop servo to continuously steer the
            local oscillator toward the master clock.
          </p>
        </div>

        {/* Quick stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { value: '~1 ns', label: 'Accuracy (hardware TS)' },
            { value: '~1 µs', label: 'Accuracy (software TS)' },
            { value: '1 s', label: 'Typical sync interval' },
            { value: '±500 ppm', label: 'Kernel freq range (adjtimex)' },
          ].map(s => (
            <div key={s.label} className="bg-gray-900 rounded-xl p-4 border border-gray-800">
              <div className="text-2xl font-mono font-bold text-ptp-blue">{s.value}</div>
              <div className="text-xs text-gray-500 mt-1">{s.label}</div>
            </div>
          ))}
        </div>

        {/* Units explainer */}
        <UnitScale />

        {/* Use cases */}
        <div>
          <h2 className="text-xl font-semibold text-white mb-4">Why does this matter?</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {USE_CASES.map(uc => (
              <div key={uc.title} className="flex gap-4 bg-gray-900 rounded-xl p-4 border border-gray-800">
                <span className="text-3xl">{uc.icon}</span>
                <div>
                  <div className="font-semibold text-white">{uc.title}</div>
                  <div className="text-sm text-gray-400">{uc.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Topic map */}
        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
          <h2 className="text-lg font-semibold text-white mb-4">What this guide covers</h2>
          <div className="flex flex-wrap gap-3">
            {[
              { href: '#hierarchy',        label: 'Network Hierarchy',      color: 'border-ptp-green text-ptp-green' },
              { href: '#message-exchange', label: 'Message Exchange',       color: 'border-ptp-blue text-ptp-blue' },
              { href: '#time-math',        label: 'Offset & Delay Math',    color: 'border-ptp-amber text-ptp-amber' },
              { href: '#clock-adjustment', label: 'Slew vs Step',           color: 'border-ptp-red text-ptp-red' },
              { href: '#servo-loop',       label: 'PI Servo & PLL',         color: 'border-ptp-purple text-ptp-purple' },
              { href: '#playground',       label: 'Interactive Playground', color: 'border-gray-500 text-gray-300' },
            ].map(t => (
              <a
                key={t.href}
                href={t.href}
                className={`px-4 py-2 rounded-full border text-sm font-medium transition-opacity hover:opacity-80 ${t.color}`}
              >
                {t.label} →
              </a>
            ))}
          </div>
        </div>

        {/* PTP vs NTP */}
        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
          <h2 className="text-lg font-semibold text-white mb-4">PTP vs NTP</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-gray-500 border-b border-gray-800">
                  <th className="text-left py-2 pr-4">Property</th>
                  <th className="text-left py-2 pr-4 text-ptp-blue">PTP (IEEE 1588)</th>
                  <th className="text-left py-2">NTP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800 text-gray-300">
                <tr><td className="py-2 pr-4 text-gray-500">Accuracy</td><td className="pr-4 text-ptp-blue">1 ns – 1 µs</td><td>1 – 10 ms</td></tr>
                <tr><td className="py-2 pr-4 text-gray-500">Transport</td><td className="pr-4 text-ptp-blue">Ethernet L2 / UDP</td><td>UDP</td></tr>
                <tr><td className="py-2 pr-4 text-gray-500">Timestamping</td><td className="pr-4 text-ptp-blue">Hardware (PHY/MAC)</td><td>Software (kernel)</td></tr>
                <tr><td className="py-2 pr-4 text-gray-500">Topology</td><td className="pr-4 text-ptp-blue">Hierarchical (BMCA)</td><td>Client/server pool</td></tr>
                <tr><td className="py-2 pr-4 text-gray-500">Standard</td><td className="pr-4 text-ptp-blue">IEEE 1588-2019</td><td>RFC 5905</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </SectionWrapper>
  )
}
