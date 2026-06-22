import { useState } from 'react'
import { InlineMath, BlockMath } from 'react-katex'
import { SectionWrapper } from '../../components/layout/SectionWrapper'
import { computePTPResult, formatNs, asymmetryError } from '../../lib/ptp'

function FormulaBlock({ children }: { children: string }) {
  return (
    <div className="bg-gray-900 rounded-xl p-4 border border-gray-800 font-mono text-sm text-gray-300 overflow-x-auto">
      <pre className="whitespace-pre-wrap">{children}</pre>
    </div>
  )
}

/** KaTeX block equation in a panel matching the FormulaBlock styling. */
function MathBlock({ math }: { math: string }) {
  return (
    <div className="bg-gray-900 rounded-xl p-4 border border-gray-800 text-gray-200 overflow-x-auto">
      <BlockMath math={math} />
    </div>
  )
}

function Field({ label, value, onChange, unit = 'ns' }: {
  label: string
  value: string
  onChange: (v: string) => void
  unit?: string
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-gray-500 font-mono">{label}</span>
      <div className="flex items-center gap-2">
        <input
          type="number"
          value={value}
          onChange={e => onChange(e.target.value)}
          className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm font-mono text-white w-32
                     focus:outline-none focus:ring-2 focus:ring-ptp-blue"
        />
        <span className="text-xs text-gray-600">{unit}</span>
      </div>
    </label>
  )
}

export function TimeMath() {
  const [t1, setT1] = useState('0')
  const [t2, setT2] = useState('150')
  const [t3, setT3] = useState('200')
  const [t4, setT4] = useState('250')
  const [asymNs, setAsymNs] = useState('0')

  const ts = {
    t1: BigInt(Math.round(parseFloat(t1) || 0)),
    t2: BigInt(Math.round(parseFloat(t2) || 0)),
    t3: BigInt(Math.round(parseFloat(t3) || 0)),
    t4: BigInt(Math.round(parseFloat(t4) || 0)),
  }

  const result = computePTPResult(ts)
  const asymErr = asymmetryError(BigInt(Math.round(parseFloat(asymNs) || 0)))

  return (
    <SectionWrapper id="time-math">
      <div className="space-y-8">
        <div>
          <h2 className="text-2xl font-bold text-white mb-2">Time Mathematics</h2>
          <p className="text-gray-400">
            With four timestamps, a slave can compute both its offset from the master and the network path delay.
          </p>
        </div>

        {/* Derivation */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-white">Derivation</h3>
          <p className="text-sm text-gray-400">
            Let <InlineMath math="d" /> = one-way propagation delay,{' '}
            <InlineMath math="\mathrm{OFM}" /> = offset of slave ahead of master.
          </p>
          <MathBlock math={String.raw`\begin{aligned}
t_2 &= t_1 + d + \mathrm{OFM} && \text{(Sync: master} \rightarrow \text{slave)} \\
t_4 &= t_3 + d - \mathrm{OFM} && \text{(Delay\_Req: slave} \rightarrow \text{master)} \\[6pt]
\mathrm{OFM} &= \frac{(t_2 - t_1) - (t_4 - t_3)}{2} \\[6pt]
\mathrm{MPD} &= \frac{(t_2 - t_1) + (t_4 - t_3)}{2}
\end{aligned}`} />

          <div className="bg-ptp-blue/10 border border-ptp-blue/30 rounded-xl p-4 text-sm">
            <span className="font-semibold text-ptp-blue">Key assumption:</span>
            <span className="text-gray-300"> the formula is only exact if the forward and reverse path delays are equal (symmetric).
            Any asymmetry introduces a residual offset error of <InlineMath math="\text{asymmetry}/2" />.</span>
          </div>
        </div>

        {/* Interactive calculator */}
        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
          <h3 className="text-lg font-semibold text-white mb-4">Interactive Calculator</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <Field label="t₁ (master sends Sync)"    value={t1} onChange={setT1} />
            <Field label="t₂ (slave receives Sync)"  value={t2} onChange={setT2} />
            <Field label="t₃ (slave sends Delay_Req)" value={t3} onChange={setT3} />
            <Field label="t₄ (master receives Delay_Req)" value={t4} onChange={setT4} />
          </div>

          {result.valid ? (
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-gray-800 rounded-xl p-4">
                <div className="text-xs text-gray-500 mb-1">Offset from Master (OFM)</div>
                <div className="text-2xl font-mono font-bold text-ptp-blue">
                  {formatNs(result.offsetNs)}
                </div>
                <div className="text-xs text-gray-600 mt-1 font-mono">
                  = {result.offsetNs.toString()} ns
                </div>
                <div className="text-xs text-gray-500 mt-2">
                  {result.offsetNs > 0n
                    ? 'Slave is ahead of master → slow down'
                    : result.offsetNs < 0n
                    ? 'Slave is behind master → speed up'
                    : 'Clocks are in sync'}
                </div>
              </div>
              <div className="bg-gray-800 rounded-xl p-4">
                <div className="text-xs text-gray-500 mb-1">Mean Path Delay (MPD)</div>
                <div className="text-2xl font-mono font-bold text-ptp-green">
                  {formatNs(result.meanPathDelayNs)}
                </div>
                <div className="text-xs text-gray-600 mt-1 font-mono">
                  = {result.meanPathDelayNs.toString()} ns
                </div>
                <div className="text-xs text-gray-500 mt-2">Average one-way propagation delay</div>
              </div>
            </div>
          ) : (
            <div className="bg-red-900/20 border border-red-800 rounded-xl p-4 text-sm text-red-400">
              Invalid timestamps — mean path delay must be positive
            </div>
          )}
        </div>

        {/* Asymmetry */}
        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
          <h3 className="text-lg font-semibold text-white mb-2">Delay Asymmetry</h3>
          <p className="text-sm text-gray-400 mb-4">
            If the cable or switch introduces different delays in each direction (e.g. different fiber lengths,
            different transceiver latency), the measured OFM will be systematically wrong by half the asymmetry.
          </p>
          <div className="flex items-end gap-4 flex-wrap">
            <Field label="Path asymmetry (forward − reverse)" value={asymNs} onChange={setAsymNs} />
            <div className="bg-gray-800 rounded-xl p-4">
              <div className="text-xs text-gray-500 mb-1">Residual OFM error</div>
              <div className="text-xl font-mono font-bold text-ptp-red">
                {formatNs(asymErr)}
              </div>
            </div>
          </div>
          <p className="text-xs text-gray-600 mt-3">
            IEEE 1588 defines an <span className="font-mono">asymmetry</span> correction parameter you can configure
            manually when the asymmetry is known and constant.
          </p>
        </div>

        {/* Worked example */}
        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
          <h3 className="text-lg font-semibold text-white mb-3">Worked Example</h3>
          <p className="text-sm text-gray-400 mb-3">
            Master and slave are 500 µs apart over a 1 ms path.
          </p>
          <FormulaBlock>{`t₁ = 1 000 000 000 ns   (master sends at 1.000 s)
t₂ = 1 000 001 500 ns   (slave receives: 1 ms delay + 500 ns ahead)
t₃ = 2 000 000 000 ns   (slave sends Delay_Req)
t₄ = 2 000 001 000 ns   (master receives: 1 ms delay − 500 ns)`}</FormulaBlock>
          <div className="mt-4">
            <MathBlock math={String.raw`\begin{aligned}
\mathrm{OFM} &= \frac{1500 - 1000}{2} = \frac{500}{2} = 250\ \text{ns} \\[6pt]
\mathrm{MPD} &= \frac{1500 + 1000}{2} = \frac{2500}{2} = 1250\ \text{ns}
\end{aligned}`} />
          </div>
        </div>
      </div>
    </SectionWrapper>
  )
}
