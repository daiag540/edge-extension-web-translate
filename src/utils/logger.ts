/**
 * Lightweight logger with levels and extension-context awareness.
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error'

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
}

const currentLevel: LogLevel =
  (typeof process !== 'undefined' && (process as any).env?.NODE_ENV === 'production')
    ? 'warn'
    : 'debug'

const PREFIX = '[WebTranslator]'

export const logger = {
  debug(...args: unknown[]): void {
    if (LEVEL_PRIORITY[currentLevel] <= LEVEL_PRIORITY.debug) {
      console.debug(PREFIX, ...args)
    }
  },
  info(...args: unknown[]): void {
    if (LEVEL_PRIORITY[currentLevel] <= LEVEL_PRIORITY.info) {
      console.info(PREFIX, ...args)
    }
  },
  warn(...args: unknown[]): void {
    if (LEVEL_PRIORITY[currentLevel] <= LEVEL_PRIORITY.warn) {
      console.warn(PREFIX, ...args)
    }
  },
  error(...args: unknown[]): void {
    console.error(PREFIX, ...args)
  },
}
