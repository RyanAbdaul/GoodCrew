import { Client, type IMessage, type StompSubscription } from '@stomp/stompjs'
import SockJS from 'sockjs-client'
import { tokenStore } from '@/auth/tokenStore'
import type { ChatEventResponse } from '../types'

const CHAT_URL = ((import.meta.env.VITE_CHAT_URL as string | undefined) ?? '/chat').replace(
  /\/+$/,
  '',
)

export const CHAT_RECONNECT_MESSAGE = import.meta.env.DEV
  ? 'Lost the live connection. Reconnecting… Check that the backend is running.'
  : 'Lost the live connection. Reconnecting…'

export interface ChatSocketCallbacks {
  onConnect: () => void
  onClose: () => void
  onTransportError: () => void
  onStompError: (message: string) => void
  onEvent: (event: ChatEventResponse) => void
}

export interface ChatSocket {
  activate: () => void
  deactivate: () => void
  send: (message: string) => boolean
}

const topicFor = (workspaceId: string) => `/topic/workspaces/${workspaceId}/chat`
const sendDestinationFor = (workspaceId: string) => `/app/workspaces/${workspaceId}/chat`

export function createChatSocket(workspaceId: string, callbacks: ChatSocketCallbacks): ChatSocket {
  let subscription: StompSubscription | null = null

  const unsubscribe = () => {
    if (!subscription) return

    try {
      subscription.unsubscribe()
    } catch {
      // The session may already be gone; there is nothing left to unsubscribe.
    }

    subscription = null
  }

  const client = new Client({
    webSocketFactory: () => new SockJS(CHAT_URL),
    reconnectDelay: 4000,
    heartbeatIncoming: 10_000,
    heartbeatOutgoing: 10_000,
    debug: () => undefined,
  })

  client.beforeConnect = () => {
    const token = tokenStore.getAccess()
    if (token) {
      client.connectHeaders = { Authorization: `Bearer ${token}` }
    }
  }

  client.onConnect = () => {
    callbacks.onConnect()

    unsubscribe()
    subscription = client.subscribe(topicFor(workspaceId), (frame: IMessage) => {
      try {
        callbacks.onEvent(JSON.parse(frame.body) as ChatEventResponse)
      } catch {
        // A malformed frame should never take the transcript down.
      }
    })
  }

  client.onWebSocketClose = () => {
    subscription = null
    callbacks.onClose()
  }

  client.onWebSocketError = () => {
    callbacks.onTransportError()
  }

  client.onStompError = (frame) => {
    callbacks.onStompError(frame.headers['message'] ?? 'The chat server rejected the connection.')
  }

  return {
    activate: () => client.activate(),

    deactivate: () => {
      unsubscribe()
      void client.deactivate()
    },

    send: (message: string) => {
      if (!client.connected) return false

      try {
        client.publish({
          destination: sendDestinationFor(workspaceId),
          body: JSON.stringify({ message }),
          headers: { 'content-type': 'application/json' },
        })
        return true
      } catch {
        return false
      }
    },
  }
}
