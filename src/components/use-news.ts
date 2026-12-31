// Whether there is something new for the signed-in user (openspec: whats-new,
// "The dot for what is new"). `SignedInFrame` provides it from the user; the
// navigations and the account page's row read it, so no page passes it on.
import { createContext, use } from 'react'

export const NewsContext = createContext(false)

export function useHasNews(): boolean {
  return use(NewsContext)
}
