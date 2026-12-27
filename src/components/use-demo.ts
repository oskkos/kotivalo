// Whether the app runs as the open demo, and in which role, for the few things
// that differ there (openspec: public-demo). The root route provides it.
import { createContext, use } from 'react'
import type { DemoRole } from '#/lib/demo'

export interface Demo {
  /** Undefined until the visitor has chosen one. */
  role: DemoRole | undefined
}

/** Undefined outside the demo, and where no root route provides it. */
export const DemoContext = createContext<Demo | undefined>(undefined)

export function useDemo(): Demo | undefined {
  return use(DemoContext)
}
