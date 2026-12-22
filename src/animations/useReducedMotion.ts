import { useSyncExternalStore } from 'react'

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
function subscribe(notify: () => void) {
  reduced.addEventListener('change', notify)
  return () => reduced.removeEventListener('change', notify)
}
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, () => reduced.matches)
}
