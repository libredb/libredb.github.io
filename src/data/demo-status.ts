/**
 * The status line of the homepage's SQL demo. It is a file of its own because a browser script
 * imports it: from home.ts it would take every engine of the site into the bundle.
 */
export const demoStatus = {
  typing: '⌘⏎ to run',
  typed: '⌘⏎ to run',
  running: 'running…',
  done: '50 rows · 14 ms',
} as const;
