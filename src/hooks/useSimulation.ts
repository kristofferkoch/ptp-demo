import { useMemo, useState } from 'react'
import { runSimulation } from '../lib/simulation'
import { DEFAULT_SIM_CONFIG } from '../types/ptp'
import type { SimConfig, SimSnapshot } from '../types/ptp'

export function useSimulation(initial: Partial<SimConfig> = {}) {
  const [config, setConfig] = useState<SimConfig>({ ...DEFAULT_SIM_CONFIG, ...initial })

  const snapshots: SimSnapshot[] = useMemo(() => runSimulation(config), [config])

  return { config, setConfig, snapshots }
}
