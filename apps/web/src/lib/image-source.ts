'use client';
import { useEffect, useState } from 'react';

const PAUSE = 4000;

/** What to load after `failures` failed attempts: every address once, and the first one again. */
export function imageAttempt(sources: string[], failures: number) {
  if (failures < sources.length) return { url: sources[failures]!, wait: false };
  const last = sources.length > 0 && failures === sources.length;
  return { url: last ? sources[0]! : null, wait: last };
}

/**
 * Address for an image from another server, which now and then does not answer. A failed one gives
 * way to the next (another size of the same picture), and after a pause the first gets a second
 * chance, so that one hiccup does not hide the picture for the whole visit. `url` is null while
 * there is nothing to show.
 */
export function useImageSource(candidates: (string | null)[]) {
  const sources = [...new Set(candidates.filter((url) => url !== null))];
  const key = sources.join(' ');
  const [state, setState] = useState({ key, failures: 0, rested: false });
  // Another picture in the same place starts from the beginning.
  const { failures, rested } = state.key === key ? state : { failures: 0, rested: false };
  const { url, wait } = imageAttempt(sources, failures);
  const resting = wait && !rested;
  useEffect(() => {
    if (!resting) return;
    const timer = window.setTimeout(() => setState({ key, failures, rested: true }), PAUSE);
    return () => window.clearTimeout(timer);
  }, [resting, key, failures]);
  return {
    url: resting ? null : url,
    onError: () => setState({ key, failures: failures + 1, rested: false }),
  };
}
