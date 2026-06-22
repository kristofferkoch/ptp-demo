import { motion } from 'framer-motion'
import type { ReactNode } from 'react'

interface Props {
  id: string
  children: ReactNode
  className?: string
}

export function SectionWrapper({ id, children, className = '' }: Props) {
  return (
    <motion.section
      id={id}
      className={`section-scroll-margin py-16 px-4 max-w-5xl mx-auto ${className}`}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-10% 0px' }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
    >
      {children}
    </motion.section>
  )
}
