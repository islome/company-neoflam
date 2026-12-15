"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * An inline <script> that only has to run while the first HTML document is parsed.
 *
 * It is in the server HTML (and kept while React hydrates it), so it runs exactly like a plain inline script.
 * Any later render in the browser skips it: switching languages re-renders the root layout on the client, and
 * React would create a new <script> tag that never runs and warns "Encountered a script tag while rendering
 * React component".
 */
export function FirstLoadScript({ html }: { html: string }) {
  // Server render and hydration see `true`; every later client render sees `false`.
  const firstLoad = useSyncExternalStore(
    subscribe,
    () => false,
    () => true,
  );
  return firstLoad ? <script dangerouslySetInnerHTML={{ __html: html }} /> : null;
}
