declare module 'react-katex' {
  import type { ComponentType } from 'react'
  import type { KatexOptions } from 'katex'

  interface MathComponentProps {
    /** LaTeX source to render. */
    math?: string
    /** Alternatively, pass the LaTeX as a child string. */
    children?: string
    /** Rendered if KaTeX throws on invalid input. */
    errorColor?: string
    renderError?: (error: Error) => React.ReactNode
    settings?: KatexOptions
    as?: string | ComponentType<unknown>
  }

  export const InlineMath: ComponentType<MathComponentProps>
  export const BlockMath: ComponentType<MathComponentProps>
}
