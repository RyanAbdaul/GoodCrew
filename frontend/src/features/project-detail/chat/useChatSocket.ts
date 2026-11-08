import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { applyChatEvent } from '@/api/queries/chat'
import { CHAT_RECONNECT_MESSAGE, createChatSocket, type ChatSocket } from '@/api/chat/socket'
import { normalizeChatMessage } from '@/lib/chat'

export type ChatConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'error'

export interface SendMessageResult {
  ok: boolean
  error: string | null
}

export function useChatSocket(workspaceId: string | undefined, enabled = true) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<ChatConnectionStatus>('connecting')
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const socketRef = useRef<ChatSocket | null>(null)

  useEffect(() => {
    if (!enabled || !workspaceId) return

    let disposed = false

    const socket = createChatSocket(workspaceId, {
      onConnect: () => {
        if (disposed) return
        setStatus('connected')
        setError(null)
      },
      onClose: () => {
        if (disposed) return
        setStatus('reconnecting')
      },
      onTransportError: () => {
        if (disposed) return
        setStatus('reconnecting')
        setError(CHAT_RECONNECT_MESSAGE)
      },
      onStompError: (message) => {
        if (disposed) return
        setStatus('error')
        setError(message)
      },
      onEvent: (event) => {
        applyChatEvent(queryClient, workspaceId, event)
      },
    })

    socketRef.current = socket
    socket.activate()

    return () => {
      disposed = true
      socketRef.current = null
      socket.deactivate()
    }
  }, [attempt, enabled, queryClient, workspaceId])

  const sendMessage = useCallback(
    (value: string): SendMessageResult => {
      const { text, error: validationError } = normalizeChatMessage(value)

      if (validationError) return { ok: false, error: validationError }

      const socket = socketRef.current
      if (!workspaceId || !socket?.send(text)) {
        return { ok: false, error: 'Chat is reconnecting. Your message was not sent.' }
      }

      return { ok: true, error: null }
    },
    [workspaceId],
  )

  const retry = useCallback(() => {
    setStatus('connecting')
    setError(null)
    setAttempt((current) => current + 1)
  }, [])

  return { status, error, sendMessage, retry }
}
