# Plan: Interactive PTP Educational Web App

## Context

Greenfield project — the repo is empty. The goal is a polished, interactive educational webpage that explains how Precision Time Protocol (IEEE 1588) works: the message exchange, the mathematics, how the clock servo corrects time via slew or stepping, and how the whole thing is a discrete-time Phase-Locked Loop / control loop. The site should let readers start with a birds-eye overview and zoom into whichever concepts interest them.

## Approach

Single-page React + TypeScript app (Vite build) with a sticky sidebar nav and seven scroll-anchored sections. Pure math lives in framework-agnostic `src/lib/` modules (bigint arithmetic, PI servo, PLL frequency-domain analysis) so it can be unit-tested with Vitest independently of rendering. Visuals use D3 for data-driven charts, Framer Motion for animation, inline SVG for static block diagrams, and KaTeX for formulas. Playwright captures screenshot snapshots of key animated states for visual regression.

---

## File Changes

### Config / root

| Path | Status | Purpose |
|---|---|---|
| `package.json` | Create | React 18, TypeScript, Vite, Tailwind, D3, Framer Motion, KaTeX, Vitest, Playwright |
| `vite.config.ts` | Create | Vite + React plugin |
| `tsconfig.json` | Create | Strict TS |
| `vitest.config.ts` | Create | jsdom environment, coverage |
| `playwright.config.ts` | Create | webServer, screenshot dir, `maxDiffPixelRatio: 0.02` |
| `tailwind.config.ts` | Create | Content glob, dark mode `class` |
| `index.html` | Create | Entry point |

### Source — library (`src/lib/`)

All pure functions, no React, fully unit-testable.

| File | Purpose |
|---|---|
| `src/lib/ptp.ts` | Core timestamp math (bigint) |
| `src/lib/servo.ts` | PI controller, slew/step logic, simulation snapshots |
| `src/lib/simulation.ts` | Full PTP session simulation with seeded RNG |
| `src/lib/pll.ts` | Bode plot data, loop bandwidth, phase margin, stability |
| `src/lib/adjtimex.ts` | Linux adjtimex unit conversions (ppb ↔ scaled-ppm × 2¹⁶) |
| `src/lib/bmca.ts` | Best Master Clock Algorithm priority comparison |

### Source — types

| File | Purpose |
|---|---|
| `src/types/ptp.ts` | `PTPTimestamps`, `Nanoseconds`, `ServoState`, `SimConfig`, `SimSnapshot`, `ClockAdjustmentType`, `PLLParams` |

### Source — hooks

| File | Purpose |
|---|---|
| `src/hooks/useScrollSpy.ts` | `IntersectionObserver` → active section id |
| `src/hooks/useAnimation.ts` | play/pause/reset state machine for diagrams |
| `src/hooks/useSimulation.ts` | Runs `runSimulation()` reactively when config changes |

### Source — layout

| File | Purpose |
|---|---|
| `src/components/layout/StickyNav.tsx` | Fixed left sidebar, highlights active section |
| `src/components/layout/SectionWrapper.tsx` | Fade-in, `scroll-margin-top`, `id` anchor |
| `src/App.tsx` | Registers all 7 sections |
| `src/main.tsx` | React root mount |

### Source — sections

Each section folder contains an `index.tsx` orchestrator plus subcomponents.

```
src/sections/
  00-overview/          Overview.tsx          — What PTP is, why it matters, clickable concept map
  01-hierarchy/         Hierarchy.tsx         — GM → BC → OC topology, BMCA
  02-message-exchange/  MessageExchange.tsx   — Animated 4-message sequence diagram
  03-time-math/         TimeMath.tsx          — Offset/delay formulas, interactive calculator
  04-clock-adjustment/  ClockAdjustment.tsx   — Slew vs step animation + chart
  05-servo-loop/        ServoLoop.tsx         — PI block diagram, PLL analogy, Bode plot
  06-playground/        Playground.tsx        — Live simulation with tunable params
```

### Source — diagrams (`src/components/diagrams/`)

Static SVG illustrations (no library dependency):

| File | Renders |
|---|---|
| `SequenceDiagram.tsx` | Animated arrows: Sync → Follow_Up → Delay_Req → Delay_Resp; timestamp callouts t1–t4 |
| `NetworkTopology.tsx` | GM → BC → OC tree, expandable nodes |
| `PIBlockDiagram.tsx` | Classic block diagram: error → integrator → plant → output → feedback |
| `PLLDiagram.tsx` | Phase detector / loop filter / VCO blocks with PTP labels overlaid |
| `BMCAFlowchart.tsx` | Priority1 → clockClass → clockAccuracy → … decision tree |

### Source — charts (`src/components/charts/`)

D3-powered, responsive:

| File | Shows |
|---|---|
| `OffsetChart.tsx` | OFM over time — convergence to zero |
| `SlewVsStepChart.tsx` | Two traces: step (instant jump) vs slew (linear ramp); difference shaded |
| `FrequencyChart.tsx` | ppb frequency offset during lock-in |
| `BodePlot.tsx` | Open-loop gain/phase vs frequency for the PI servo |
| `AsymmetryErrorChart.tsx` | Residual OFM vs path delay asymmetry |

### Tests

| File | Tests |
|---|---|
| `tests/unit/ptp.test.ts` | `computeOffsetFromMaster`: zero-offset identity, known values, bigint overflow; `computeMeanPathDelay`: symmetry; `asymmetryError`: linear relationship |
| `tests/unit/servo.test.ts` | `tickServo`: step threshold boundary (just under/over), slew rate limit, PI integrator wind-up clamp; `simulateServo`: convergence within N ticks |
| `tests/unit/pll.test.ts` | `phaseMarginDeg` > 0 for stable params; `isStable` edge cases |
| `tests/unit/adjtimex.test.ts` | Round-trip ppb ↔ scaled-ppm; known values from Linux docs |
| `tests/unit/bmca.test.ts` | Priority ordering; tie-breaking by clockIdentity |
| `tests/visual/sections.spec.ts` | Screenshot snapshot per section at 1280×720, mid-animation state; seeded RNG ensures determinism |

---

## Key Function Signatures

```typescript
// src/lib/ptp.ts
type Nanoseconds = bigint;
interface PTPTimestamps { t1: Nanoseconds; t2: Nanoseconds; t3: Nanoseconds; t4: Nanoseconds; }

function computeOffsetFromMaster(ts: PTPTimestamps): Nanoseconds   // ((t2-t1) - (t4-t3)) / 2n
function computeMeanPathDelay(ts: PTPTimestamps): Nanoseconds       // ((t2-t1) + (t4-t3)) / 2n
function asymmetryError(ts: PTPTimestamps, actualAsymmetryNs: Nanoseconds): Nanoseconds

// src/lib/servo.ts
interface ServoConfig {
  kp: number; ki: number;
  stepThresholdNs: number;      // default 1_000_000 (1 ms)
  maxSlewRateNsPerSec: number;  // default 500
  maxIntegral: number;
}
interface ServoState { integral: number; lastOffsetNs: number; }
type AdjustmentType = 'step' | 'slew' | 'none';
interface ServoOutput { type: AdjustmentType; correctionNs: number; nextState: ServoState; }

function tickServo(offsetNs: number, state: ServoState, config: ServoConfig, dtSec: number): ServoOutput
function simulateServo(initialOffsetNs: number, ticks: number, config: ServoConfig): SimSnapshot[]

// src/lib/simulation.ts
interface SimConfig {
  initialOffsetNs: number; networkDelayNs: number; jitterNs: number;
  asymmetryNs: number; syncIntervalSec: number; ticks: number;
  servoConfig: ServoConfig; seed: number;
}
function runSimulation(config: SimConfig): SimSnapshot[]
function createRng(seed: number): () => number  // seeded LCG for deterministic Playwright snapshots

// src/lib/pll.ts
interface PLLParams { kp: number; ki: number; syncIntervalSec: number; }
interface BodePoint { freqHz: number; gainDb: number; phaseDeg: number; }
function bodePlotData(params: PLLParams, points?: number): BodePoint[]
function loopBandwidthHz(params: PLLParams): number
function phaseMarginDeg(params: PLLParams): number
function isStable(params: PLLParams): boolean
```

---

## Implementation Steps

### Phase 1: Pure math + tests (no React yet)
1. Create project scaffolding: `package.json`, `vite.config.ts`, `tsconfig.json`, `vitest.config.ts`, `tailwind.config.ts`
2. Implement `src/lib/ptp.ts` — all bigint timestamp functions
3. Implement `src/lib/servo.ts` — `tickServo`, `simulateServo`, slew/step decision
4. Implement `src/lib/simulation.ts` — `runSimulation`, seeded LCG RNG
5. Implement `src/lib/pll.ts` — bilinear-transform Bode data, stability analysis
6. Implement `src/lib/adjtimex.ts` and `src/lib/bmca.ts`
7. Write all unit tests in `tests/unit/` — run `vitest` until green

### Phase 2: App shell
8. `index.html`, `src/main.tsx`, `src/App.tsx`
9. `src/components/layout/StickyNav.tsx` + `useScrollSpy.ts`
10. `src/components/layout/SectionWrapper.tsx` with fade-in

### Phase 3: Section content (static first, animate second)

**Section 0 — Overview**: brief copy + SVG concept map with clickable nodes navigating to sections

**Section 1 — Network Hierarchy**: `NetworkTopology.tsx` SVG (GM→BC→OC), `BMCAFlowchart.tsx`, collapsible BMCA deep-dive

**Section 2 — Message Exchange**: `SequenceDiagram.tsx` with play/pause; two-step vs one-step toggle; timestamp labels appear on animation tick

**Section 3 — Time Math**: KaTeX formula blocks for OFM and MPD derivation; `TimestampCalculator.tsx` (enter t1–t4, see live results); `AsymmetryErrorChart.tsx`

**Section 4 — Clock Adjustment**: `SlewVsStepChart.tsx` animated; side-by-side clock faces (Framer Motion); Linux `adjtimex` code snippet

**Section 5 — Servo Loop**: `PIBlockDiagram.tsx` with animated signal flow; `PLLDiagram.tsx` with PTP labels; `BodePlot.tsx`; prose on stability/bandwidth/lock time

**Section 6 — Playground**: sliders for kp, ki, initialOffset, jitter, asymmetry; `OffsetChart.tsx` + `FrequencyChart.tsx` update reactively via `useSimulation` (debounced 100 ms)

### Phase 4: Visual tests
11. Configure `playwright.config.ts` with `webServer: { command: 'vite', port: 5173 }`
12. Write `tests/visual/sections.spec.ts` — snapshot each section at known animation frame
13. Run `playwright test --update-snapshots` to seed baselines; commit snapshots

---

## Acceptance Criteria

- `vitest run` green: offset math exact to bigint; PI controller converges 100 000 ns offset to < 100 ns in 60 ticks at default gains; slew never exceeds `maxSlewRateNsPerSec × dt`; step fires exactly when `|offset| > stepThresholdNs`; PLL phase margin > 45° for default gains
- `playwright test` green: all section snapshots within 2% pixel diff
- Playground sliders update charts within one render cycle
- Keyboard navigable (Tab + Enter on sidebar links)

---

## Verification Steps

```bash
npm run test          # vitest run — all unit tests green
npm run dev &
npm run test:e2e      # playwright test

# Manual golden path:
# 1. Open localhost:5173 — overview loads, nav sidebar visible
# 2. Click "Message Exchange" in nav → section 2 in view
# 3. Press Play → 4 messages animate, timestamps t1–t4 appear
# 4. In calculator: t1=0, t2=100, t3=150, t4=200 → OFM = -25 ns, MPD = 125 ns
# 5. Section 4: toggle Slew — chart shows gradual ramp vs instant jump
# 6. Playground: initialOffset = 500 000 ns → first tick 'step', subsequent 'slew'
# 7. Playground: increase jitter → noisy OFM chart, PI smooths it
```

---

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| D3 + React DOM conflict | Use D3 only for scales/math; render SVG elements in React JSX; D3 animate via `useEffect` + refs |
| Playwright snapshots brittle across OS | Seed RNG for animated tests; use `--ignore-animations` for static diagrams; run snapshots in CI Docker |
| Bode plot math wrong for discrete-time PI | Unit-test `phaseMarginDeg` against hand-calculated known values |
| Playground performance on fast slider drag | Debounce `onChange` 100 ms; `useMemo` on simulation output |
