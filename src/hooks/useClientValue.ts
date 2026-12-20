import { useCallback, useSyncExternalStore } from 'react';

const never = () => () => {};

/**
 * A value only the browser knows. The pre-rendered HTML (and React's first pass over it) uses `server`, so both match;
 * the real value follows before the first paint. `get` must return the same value every time (cache it).
 */
export const useClientValue = <T>(get: () => T, server: T) => useSyncExternalStore(never, get, () => server);

/** Whether a media query matches, kept up to date. false in the pre-rendered HTML. */
export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (changed: () => void) => {
      const mq = window.matchMedia(query);
      mq.addEventListener('change', changed);
      return () => mq.removeEventListener('change', changed);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
