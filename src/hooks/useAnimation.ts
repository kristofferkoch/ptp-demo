import { useCallback, useEffect, useRef, useState } from 'react'

type AnimState = 'idle' | 'playing' | 'paused' | 'done'

interface UseAnimationOptions {
  totalFrames: number
  fps?: number
  loop?: boolean
}

interface UseAnimationResult {
  frame: number
  state: AnimState
  play: () => void
  pause: () => void
  reset: () => void
  progress: number // 0–1
}

export function useAnimation({
  totalFrames,
  fps = 2,
  loop = false,
}: UseAnimationOptions): UseAnimationResult {
  const [frame, setFrame] = useState(0)
  const [animState, setAnimState] = useState<AnimState>('idle')
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const clear = () => {
    if (intervalRef.current) clearInterval(intervalRef.current)
    intervalRef.current = null
  }

  const play = useCallback(() => {
    setAnimState('playing')
    clear()
    // Auto-reset: replaying after the animation finished starts from the top.
    setFrame(f => (f >= totalFrames - 1 ? 0 : f))
    intervalRef.current = setInterval(() => {
      setFrame(f => {
        if (f >= totalFrames - 1) {
          if (loop) return 0
          clear()
          setAnimState('done')
          return f
        }
        return f + 1
      })
    }, 1000 / fps)
  }, [fps, totalFrames, loop])

  const pause = useCallback(() => {
    clear()
    setAnimState(s => (s === 'playing' ? 'paused' : s))
  }, [])

  const reset = useCallback(() => {
    clear()
    setFrame(0)
    setAnimState('idle')
  }, [])

  useEffect(() => () => clear(), [])

  return {
    frame,
    state: animState,
    play,
    pause,
    reset,
    progress: totalFrames > 1 ? frame / (totalFrames - 1) : 0,
  }
}
