import { useSyncExternalStore } from 'react'

const query = '(max-width: 960px)'

function subscribe(onChange) {
  const media = window.matchMedia(query)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

function getSnapshot() {
  return window.matchMedia(query).matches
}

export function useRecordCards() {
  return useSyncExternalStore(subscribe, getSnapshot)
}
