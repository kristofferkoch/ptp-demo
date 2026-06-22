import { useEffect, useRef, useState } from 'react'

export function useScrollSpy(ids: string[], rootMargin = '-20% 0px -70% 0px'): string {
  const [activeId, setActiveId] = useState(ids[0] ?? '')
  const observerRef = useRef<IntersectionObserver | null>(null)

  useEffect(() => {
    observerRef.current?.disconnect()

    observerRef.current = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id)
          }
        }
      },
      { rootMargin },
    )

    for (const id of ids) {
      const el = document.getElementById(id)
      if (el) observerRef.current.observe(el)
    }

    return () => observerRef.current?.disconnect()
  }, [ids, rootMargin])

  return activeId
}
