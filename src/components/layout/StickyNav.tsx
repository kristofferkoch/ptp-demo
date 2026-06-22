interface NavItem {
  id: string
  label: string
  icon: string
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview',          label: 'Overview',          icon: '🌐' },
  { id: 'hierarchy',         label: 'Network Hierarchy', icon: '🌲' },
  { id: 'message-exchange',  label: 'Message Exchange',  icon: '↔' },
  { id: 'time-math',         label: 'Time Math',         icon: '∑' },
  { id: 'clock-adjustment',  label: 'Slew vs Step',      icon: '⏱' },
  { id: 'servo-loop',        label: 'Servo & PLL',       icon: '⚙' },
  { id: 'playground',        label: 'Playground',        icon: '🎛' },
]

interface Props {
  activeId: string
}

export function StickyNav({ activeId }: Props) {
  return (
    <nav
      className="fixed left-0 top-0 h-full w-52 bg-gray-900 border-r border-gray-800 flex flex-col py-8 px-3 z-50 hidden lg:flex"
      aria-label="Page sections"
    >
      <div className="mb-8 px-2">
        <span className="text-xs font-mono font-semibold text-ptp-blue uppercase tracking-widest">
          PTP Guide
        </span>
      </div>
      <ul className="space-y-1 flex-1">
        {NAV_ITEMS.map(item => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all duration-150 outline-none
                focus-visible:ring-2 focus-visible:ring-ptp-blue
                ${activeId === item.id
                  ? 'bg-ptp-blue/20 text-ptp-blue font-medium'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'
                }`}
            >
              <span className="w-5 text-center text-base leading-none">{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </a>
          </li>
        ))}
      </ul>
      <div className="px-2 mt-4">
        <span className="text-xs text-gray-600">IEEE 1588-2019</span>
      </div>
    </nav>
  )
}

export const SECTION_IDS = NAV_ITEMS.map(i => i.id)
