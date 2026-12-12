import { useSyncExternalStore } from 'react';

/** Grenze der Spec (AW-1, AW-42): unter 768 px ist es „Handy“. */
const QUERY = '(max-width: 767px)';

function subscribe(onChange: () => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const mql = window.matchMedia(QUERY);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}

function getSnapshot(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(QUERY).matches;
}

export function useIstHandy(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
