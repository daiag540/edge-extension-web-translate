/**
 * Type-safe messaging utilities for communication between
 * background service worker, content scripts, popup, and options pages.
 */
import type { Message, MessageAction, MessageResponse } from '@/types'
import { logger } from '@/utils/logger'

type MessageHandler<TReturn = unknown> = (payload: unknown) => Promise<MessageResponse<TReturn>>

const handlers = new Map<MessageAction, MessageHandler<any>>()

/**
 * Register a handler for a specific message action.
 * Only used in the background service worker.
 * TReturn describes the shape of data in the MessageResponse, not the incoming payload.
 */
export function registerHandler<TReturn>(
  action: MessageAction,
  handler: (payload: unknown) => Promise<MessageResponse<TReturn>>,
): void {
  handlers.set(action, handler as MessageHandler)
  logger.debug(`Handler registered for: ${action}`)
}

/**
 * Listen for messages and dispatch to registered handlers.
 * Call this once in the background service worker.
 */
export function startMessageListener(): void {
  chrome.runtime.onMessage.addListener((message: Message, _sender, sendResponse) => {
    const handler = handlers.get(message.action)
    if (!handler) {
      logger.warn(`No handler for action: ${message.action}`)
      sendResponse({ success: false, error: `Unknown action: ${message.action}` })
      return false
    }

    handler(message.payload)
      .then((response) => sendResponse(response))
      .catch((err) => {
        logger.error(`Handler error for ${message.action}:`, err)
        sendResponse({ success: false, error: err.message || String(err) })
      })

    // Return true to indicate async response
    return true
  })

  logger.info('Message listener started')
}

/**
 * Send a message to the background service worker.
 * Used by content scripts, popup, and options pages.
 */
export async function sendMessage<T = unknown, R = unknown>(
  action: MessageAction,
  payload?: T,
): Promise<MessageResponse<R>> {
  const message: Message<T> = { action, payload }
  try {
    const response = (await chrome.runtime.sendMessage(message)) as MessageResponse<R>
    return response
  } catch (err) {
    logger.error(`Failed to send message ${action}:`, err)
    return { success: false, error: (err as Error).message }
  }
}

/**
 * Send a message to a specific tab's content script.
 * Used by the background service worker or popup.
 */
export async function sendMessageToTab<T = unknown>(
  tabId: number,
  action: MessageAction,
  payload?: T,
): Promise<void> {
  try {
    await chrome.tabs.sendMessage(tabId, { action, payload } as Message<T>)
  } catch (err) {
    logger.error(`Failed to send message to tab ${tabId}:`, err)
  }
}
