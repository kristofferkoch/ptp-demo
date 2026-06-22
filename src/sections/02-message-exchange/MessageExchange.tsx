import { useState } from 'react'
import { SectionWrapper } from '../../components/layout/SectionWrapper'
import { SequenceDiagram } from '../../components/diagrams/SequenceDiagram'

const MSG_DETAILS = [
  {
    name: 'Sync', color: 'text-ptp-blue', type: 'Event',
    desc: 'Sent by master at regular intervals (default: 1/s). In one-step mode, carries t₁ in the originTimestamp field. In two-step mode, t₁ is sent separately in Follow_Up.',
  },
  {
    name: 'Follow_Up', color: 'text-indigo-400', type: 'General',
    desc: 'Two-step only. Carries the precise t₁ hardware timestamp that was latched after the Sync was sent. Allows hardware to timestamp the Sync while software delivers the value out-of-band.',
  },
  {
    name: 'Delay_Req', color: 'text-ptp-green', type: 'Event',
    desc: 'Sent by slave to master (unicast or multicast) to measure the reverse path delay. The slave records t₃ at the moment of transmission.',
  },
  {
    name: 'Delay_Resp', color: 'text-ptp-amber', type: 'General',
    desc: 'Master replies with t₄ — the time it received the Delay_Req. The slave now has all four timestamps needed to compute offset and path delay.',
  },
]

export function MessageExchange() {
  const [twoStep, setTwoStep] = useState(true)

  return (
    <SectionWrapper id="message-exchange">
      <div className="space-y-8">
        <div>
          <h2 className="text-2xl font-bold text-white mb-2">Message Exchange</h2>
          <p className="text-gray-400">
            PTP measures offset and path delay using four timestamped messages.
            The key insight: by sending in both directions and averaging, asymmetric
            noise cancels and path delay is isolated.
          </p>
        </div>

        {/* Mode toggle */}
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-400">Mode:</span>
          <div className="flex rounded-lg overflow-hidden border border-gray-700">
            <button
              onClick={() => setTwoStep(true)}
              className={`px-4 py-1.5 text-sm transition-colors ${twoStep ? 'bg-ptp-blue text-white' : 'text-gray-400 hover:bg-gray-800'}`}
            >
              Two-step
            </button>
            <button
              onClick={() => setTwoStep(false)}
              className={`px-4 py-1.5 text-sm transition-colors ${!twoStep ? 'bg-ptp-blue text-white' : 'text-gray-400 hover:bg-gray-800'}`}
            >
              One-step
            </button>
          </div>
        </div>

        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
          <SequenceDiagram twoStep={twoStep} />
        </div>

        {/* Message breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {MSG_DETAILS.filter(m => twoStep || m.name !== 'Follow_Up').map(msg => (
            <div key={msg.name} className="bg-gray-900 rounded-xl p-4 border border-gray-800">
              <div className="flex gap-2 items-baseline mb-2">
                <span className={`font-mono font-semibold ${msg.color}`}>{msg.name}</span>
                <span className="text-xs text-gray-600">{msg.type} message</span>
              </div>
              <p className="text-sm text-gray-400">{msg.desc}</p>
            </div>
          ))}
        </div>

        {/* Hardware timestamping callout */}
        <div className="bg-gray-900 rounded-xl p-5 border border-gray-800 flex gap-4">
          <span className="text-3xl mt-0.5">⚡</span>
          <div>
            <h3 className="font-semibold text-white mb-1">Why hardware timestamping shapes the protocol</h3>
            <p className="text-sm text-gray-400">
              Software timestamps are taken in the kernel TCP/IP stack — after the interrupt handler, scheduler,
              and DMA transfers introduce jitter of 1–100 µs. A hardware timestamp is latched by the NIC PHY at
              the precise moment the Start-of-Frame delimiter hits the wire, giving sub-100 ns repeatability.
            </p>
            <p className="text-sm text-gray-400 mt-2">
              But the catch is on <span className="text-white font-medium">transmit</span>: software queues the Sync,
              yet the exact egress time t₁ isn&apos;t known until the frame is already on the wire. Two designs handle this:
            </p>
            <ul className="text-sm text-gray-400 mt-2 space-y-1 list-disc pl-5">
              <li><span className="text-indigo-400 font-medium">Two-step</span> — the MAC latches t₁ and hands it
                back up to software, which sends it in a follow-up message (works on any NIC that can report egress times).</li>
              <li><span className="text-ptp-blue font-medium">One-step</span> — the MAC rewrites the outgoing Sync
                on the fly to embed t₁ as it leaves (needs a NIC that can edit frames in hardware).</li>
            </ul>
          </div>
        </div>
      </div>
    </SectionWrapper>
  )
}
