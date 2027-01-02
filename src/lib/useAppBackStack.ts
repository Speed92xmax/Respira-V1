import { useEffect, useRef } from 'react';

/**
 * PWAs in standalone mode treat the system back gesture as history.back().
 * Without pushed entries, that gesture leaves the app. This keeps history
 * depth aligned with in-app layers so back closes the top layer first.
 */
export function useAppBackStack(
  depth: number,
  onBack: () => void,
  enabled = true
) {
  const depthRef = useRef(0);
  const ignorePopRef = useRef(0);
  const fromPopRef = useRef(false);
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!enabled) return;
    window.history.replaceState({ respiraDepth: 0 }, '');
    depthRef.current = 0;
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;

    if (fromPopRef.current) {
      fromPopRef.current = false;
      depthRef.current = depth;
      return;
    }

    const current = depthRef.current;
    if (depth > current) {
      for (let next = current + 1; next <= depth; next += 1) {
        window.history.pushState({ respiraDepth: next }, '');
      }
      depthRef.current = depth;
      return;
    }

    if (depth < current) {
      const delta = current - depth;
      depthRef.current = depth;
      ignorePopRef.current += delta;
      window.history.go(-delta);
    }
  }, [depth, enabled]);

  useEffect(() => {
    if (!enabled) return;

    const onPopState = () => {
      if (ignorePopRef.current > 0) {
        ignorePopRef.current -= 1;
        return;
      }
      if (depthRef.current <= 0) return;
      fromPopRef.current = true;
      depthRef.current -= 1;
      onBackRef.current();
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [enabled]);
}
