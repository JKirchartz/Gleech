/**
 * @file debug.js
 * @module gleech-debug
 * @author J. Kirchartz <me@jkirchartz.com>
 * @license GPL-3.0
 * @description Frontend debug logging controller. Suppresses console.log, console.info,
 * and console.debug unless enabled via URL query param (?debug, ?debug=true, ?debug=1),
 * URL hash (#debug, #debug=true), localStorage ('debug'), or window.DEBUG.
 */

// Retain references to native console methods
const nativeConsole = {
  log: typeof console !== 'undefined' && console.log ? console.log.bind(console) : () => {},
  info: typeof console !== 'undefined' && console.info ? console.info.bind(console) : () => {},
  debug: typeof console !== 'undefined' && (console.debug || console.log) ? (console.debug || console.log).bind(console) : () => {},
  warn: typeof console !== 'undefined' && console.warn ? console.warn.bind(console) : () => {},
  error: typeof console !== 'undefined' && console.error ? console.error.bind(console) : () => {}
};

const noop = () => {};

/**
 * Checks whether debug mode is currently active based on:
 * 1. URL search parameters (?debug, ?debug=true, ?debug=1, etc.)
 *    JS can detect presence via URLSearchParams.has('debug').
 *    If present, any value other than 'false', '0', 'off', 'no' is treated as truthy.
 * 2. URL hash fragment (#debug, #debug=true, #/debug, etc.)
 * 3. window.DEBUG or window.__GLEECH_DEBUG__
 * 4. localStorage or sessionStorage ('debug')
 *
 * @returns {boolean} Whether debug logging is enabled
 */
export function isDebug() {
  if (typeof window === 'undefined') {
    return false;
  }

  // 1. Explicit window override
  if (typeof window.DEBUG === 'boolean') {
    return window.DEBUG;
  }
  if (typeof window.__GLEECH_DEBUG__ === 'boolean') {
    return window.__GLEECH_DEBUG__;
  }

  // 2. URL search parameters (?debug, ?debug=true, ?debug=1, etc.)
  if (window.location && window.location.search) {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      if (searchParams.has('debug')) {
        const val = searchParams.get('debug');
        if (typeof val === 'string') {
          const trimmed = val.trim().toLowerCase();
          if (trimmed === 'false' || trimmed === '0' || trimmed === 'off' || trimmed === 'no') {
            return false;
          }
        }
        // ?debug (val === "") or truthy values (?debug=true, ?debug=1, etc.)
        return true;
      }
    } catch (err) {
      nativeConsole.warn('[Gleech] Failed to parse URL search parameters for debug flag:', err);
    }
  }

  // 3. URL hash fragment (#debug, #debug=true, #/debug, etc.)
  if (window.location && window.location.hash) {
    const hash = window.location.hash.toLowerCase();
    if (hash.includes('debug')) {
      if (/#debug=(false|0|off|no)\b/.test(hash) || /[?&]debug=(false|0|off|no)\b/.test(hash)) {
        return false;
      }
      return true;
    }
  }

  // 4. Local / session storage ('debug')
  try {
    const stored = localStorage.getItem('debug') || sessionStorage.getItem('debug');
    if (stored !== null) {
      const s = stored.trim().toLowerCase();
      if (s === 'true' || s === '1' || s === 'on') return true;
      if (s === 'false' || s === '0' || s === 'off') return false;
    }
  } catch (err) {
    nativeConsole.warn('[Gleech] Unable to access web storage for debug flag:', err);
  }

  return false;
}

/**
 * Applies the debug logging state to the global console object.
 * Silences console.log, console.info, and console.debug when debug mode is false.
 * Restores original console methods when debug mode is true.
 *
 * @param {boolean} [forcedState] - Optional explicit boolean override
 */
export function applyDebugMode(forcedState) {
  if (typeof window === 'undefined' || typeof console === 'undefined') {
    return;
  }

  const enabled = typeof forcedState === 'boolean' ? forcedState : isDebug();
  window.__GLEECH_DEBUG__ = enabled;

  if (enabled) {
    console.log = nativeConsole.log;
    console.info = nativeConsole.info;
    console.debug = nativeConsole.debug;
    nativeConsole.info('[Gleech] Debug logging enabled (?debug or #debug detected).');
  } else {
    console.log = noop;
    console.info = noop;
    console.debug = noop;
  }
}

/**
 * Initializes frontend debug monitoring and attaches convenience helper `window.gleechDebug(boolean)`.
 */
export function initDebug() {
  if (typeof window === 'undefined') return;

  // Apply immediately upon module load
  applyDebugMode();

  // Listen to hash / navigation changes dynamically without needing reload
  window.addEventListener('hashchange', () => applyDebugMode());
  window.addEventListener('popstate', () => applyDebugMode());

  // Interactive console helper for developers
  window.gleechDebug = function(enabled) {
    if (typeof enabled !== 'boolean') {
      const active = isDebug();
      nativeConsole.info(`[Gleech] Current debug status: ${active ? 'ENABLED' : 'DISABLED'}. Call gleechDebug(true) or gleechDebug(false) to toggle.`);
      return active;
    }
    try {
      if (enabled) {
        localStorage.setItem('debug', 'true');
      } else {
        localStorage.removeItem('debug');
      }
    } catch (err) {
      nativeConsole.warn('[Gleech] Unable to persist debug flag to localStorage:', err);
    }
    window.DEBUG = enabled;
    applyDebugMode(enabled);
    return enabled;
  };
}

// Auto-initialize when loaded in browser
if (typeof window !== 'undefined') {
  initDebug();
}

export { nativeConsole };
