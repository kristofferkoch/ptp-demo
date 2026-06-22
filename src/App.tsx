import { StickyNav, SECTION_IDS } from './components/layout/StickyNav'
import { useScrollSpy } from './hooks/useScrollSpy'
import { Overview } from './sections/00-overview/Overview'
import { Hierarchy } from './sections/01-hierarchy/Hierarchy'
import { MessageExchange } from './sections/02-message-exchange/MessageExchange'
import { TimeMath } from './sections/03-time-math/TimeMath'
import { ClockAdjustment } from './sections/04-clock-adjustment/ClockAdjustment'
import { ServoLoop } from './sections/05-servo-loop/ServoLoop'
import { Playground } from './sections/06-playground/Playground'

export default function App() {
  const activeId = useScrollSpy(SECTION_IDS)

  return (
    <div className="min-h-screen bg-gray-950">
      <StickyNav activeId={activeId} />
      <main className="lg:ml-52">
        <Overview />
        <div className="border-t border-gray-900" />
        <Hierarchy />
        <div className="border-t border-gray-900" />
        <MessageExchange />
        <div className="border-t border-gray-900" />
        <TimeMath />
        <div className="border-t border-gray-900" />
        <ClockAdjustment />
        <div className="border-t border-gray-900" />
        <ServoLoop />
        <div className="border-t border-gray-900" />
        <Playground />
        <footer className="py-12 text-center text-xs text-gray-700 lg:ml-0">
          IEEE 1588-2019 Precision Time Protocol — Interactive Guide
        </footer>
      </main>
    </div>
  )
}
