const GRADES = [
  { type: 'XO', accuracy: '±10–100 ppm', fix: 'none — raw crystal', use: 'budget NICs, consumer gear', color: 'text-gray-300' },
  { type: 'TCXO', accuracy: '±0.5–2.5 ppm', fix: 'temperature-compensated', use: 'server NICs, switches', color: 'text-ptp-blue' },
  { type: 'OCXO', accuracy: '±1–100 ppb', fix: 'crystal kept in a heated oven', use: 'telecom, boundary clocks', color: 'text-ptp-purple' },
  { type: 'Rb / CSAC', accuracy: '±0.001–0.01 ppb', fix: 'atomic reference', use: 'grandmasters, holdover', color: 'text-ptp-green' },
]

const WEAKNESSES = [
  { name: 'Initial tolerance', desc: 'Manufacturing spread leaves a fixed error — often ±10–50 ppm straight out of the box.', maps: 'frequency error' },
  { name: 'Temperature', desc: 'The resonant frequency follows a curve with temperature: tens of ppm across the operating range, and the dominant error for a plain XO.', maps: 'frequency error + wander' },
  { name: 'Aging', desc: 'Frequency creeps ~1–5 ppm/year as the quartz and its mounting mechanically relax.', maps: 'wander' },
  { name: 'Vibration & shock', desc: 'Mechanical g-forces modulate the frequency (g-sensitivity), adding phase-noise spurs.', maps: 'wander' },
]

/** Explains how a quartz crystal works, why it's good, and its weaknesses —
 *  the disturbances the PTP servo exists to correct. */
export function CrystalPrimer() {
  return (
    <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800 space-y-5">
      <div>
        <h3 className="text-lg font-semibold text-white mb-2">Crystal Oscillators — the clock being disciplined</h3>
        <p className="text-sm text-gray-400">
          The oscillator in the loop is almost always a <span className="text-gray-300">quartz crystal</span>: a tiny
          slab of quartz that is <span className="text-gray-300">piezoelectric</span> — squeeze it and it produces a
          voltage; apply a voltage and it flexes. Drive it in a feedback circuit and it vibrates at a very precise
          mechanical resonant frequency (set by how the quartz is cut and sized, e.g. 10 or 25 MHz), which is divided
          down to clock the system.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-gray-800/60 rounded-xl p-4">
          <h4 className="font-semibold text-ptp-green mb-2 text-sm">Why quartz is good</h4>
          <ul className="space-y-1 text-sm text-gray-400 list-disc pl-4">
            <li>Very high <span className="font-mono">Q</span> → an extremely sharp, stable resonance</li>
            <li>Excellent short-term stability and low phase noise</li>
            <li>Cheap, tiny, and repeatable to mass-produce</li>
            <li>~10,000× better than an RC/LC oscillator (which is ~1%)</li>
          </ul>
        </div>
        <div className="bg-gray-800/60 rounded-xl p-4">
          <h4 className="font-semibold text-ptp-red mb-2 text-sm">Weaknesses the servo fights</h4>
          <ul className="space-y-2 text-sm text-gray-400">
            {WEAKNESSES.map(w => (
              <li key={w.name}>
                <span className="text-gray-200 font-medium">{w.name}.</span> {w.desc}{' '}
                <span className="text-purple-400 font-mono text-xs">→ {w.maps}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-gray-500 border-b border-gray-800">
              <th className="text-left py-2 pr-4">Grade</th>
              <th className="text-left py-2 pr-4">Accuracy</th>
              <th className="text-left py-2 pr-4">How it fixes temperature</th>
              <th className="text-left py-2">Typical use</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800 text-gray-300">
            {GRADES.map(g => (
              <tr key={g.type}>
                <td className={`py-2 pr-4 font-mono font-semibold ${g.color}`}>{g.type}</td>
                <td className="py-2 pr-4 font-mono">{g.accuracy}</td>
                <td className="py-2 pr-4 text-gray-400">{g.fix}</td>
                <td className="py-2 text-gray-500">{g.use}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-sm text-gray-400">
        This is the whole economic case for PTP: instead of an atomic clock at every node, put one good reference at the
        grandmaster and <span className="text-gray-300">discipline a modest local crystal</span> to it. The servo
        continuously cancels the crystal&apos;s frequency error and slow drift. In the Playground and Convergence
        Comparison the <span className="text-purple-400">Oscillator error</span> slider is the crystal&apos;s standing
        offset (tolerance + temperature) and <span className="text-purple-400">wander</span> is its instability (aging,
        temperature drift, vibration). The sliders span an OCXO (a few ppb) up to a cheap ±100 ppm XO; the servo
        disciplines them using the same ±500 ppm frequency-adjustment range real Linux exposes through
        <span className="font-mono"> adjtimex</span>.
      </p>
    </div>
  )
}
